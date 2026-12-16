import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, clientIp } from '@/lib/security/rate-limit';

interface GroqMessage {
  role: 'user' | 'system' | 'assistant';
  content: string;
}

interface EditLetterRequest {
  instruction: string;
  currentForm: Record<string, any>;
}

const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.6-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];

// Audit F1: a hung Groq call used to hang until the Vercel
// function timeout killed it. Each model attempt now has its own
// 40s timeout.
const GROQ_MODEL_TIMEOUT_MS = 40_000;

async function callGroqModel(
  messages: GroqMessage[],
  model: string,
  maxTokens: number,
  apiKey: string
): Promise<{ content: string; model: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GROQ_MODEL_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        temperature: 0.3, // Lower temperature for more precise edits
        top_p: 0.95,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (controller.signal.aborted) {
      throw new Error(`Request to ${model} timed out after ${GROQ_MODEL_TIMEOUT_MS / 1000}s`);
    }
    throw err;
  }
  clearTimeout(timer);

  if (!response.ok) {
    const errorText = await response.text();
    const err = new Error(`HTTP ${response.status}: ${errorText}`) as Error & { isAuth?: boolean; statusCode?: number };
    err.isAuth = response.status === 401 || response.status === 403;
    err.statusCode = response.status;
    throw err;
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('No content in Groq API response');
  return { content, model };
}

async function callGroqWithFallback(
  messages: GroqMessage[],
  maxTokens: number = 3000
): Promise<{ content: string; model: string }> {
  const apiKey = process.env.GROQ_API_KEY!;
  let lastError: Error | null = null;
  // Audit F3: keep every model's failure, so the final error can
  // say which models failed and how.
  const modelFailures: { model: string; error: string }[] = [];

  for (const model of GROQ_FALLBACK_MODELS) {
    try {
      return await callGroqModel(messages, model, maxTokens, apiKey);
    } catch (err: any) {
      lastError = err;
      modelFailures.push({ model, error: err.message });
      // Auth / config errors stop immediately; every other failure
      // moves to the next model (the old code only continued on 429
      // and threw on everything else, so a single 5xx killed the
      // whole chain).
      if (err.isAuth) throw err;
      continue;
    }
  }
  const summary = modelFailures.map(f => `${f.model.split('/').pop()} (${f.error})`).join('; ');
  const err = new Error(`All Groq models failed: ${summary}`) as Error & { modelFailures?: { model: string; error: string }[] };
  err.modelFailures = modelFailures;
  throw err;
}

export async function POST(request: NextRequest) {
  if (!rateLimit(`ai-edit:${clientIp(request)}`, 30, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: 'Too many AI requests from this address. Please wait a few minutes and try again.' },
      { status: 429 }
    );
  }
  if (Number(request.headers.get('content-length') || 0) > 65_536) {
    return NextResponse.json({ error: 'That request is too large.' }, { status: 413 });
  }
  if (!process.env.GROQ_API_KEY) {
    // Audit F2: a missing API key carries a distinct code and a
    // message the retry matcher recognises as non-retryable.
    return NextResponse.json(
      { error: 'AI_NOT_CONFIGURED: The AI service is not configured on this deployment.', code: 'AI_NOT_CONFIGURED' },
      { status: 503 }
    );
  }

  const body = (await request.json()) as EditLetterRequest;
  const { instruction, currentForm } = body;

  if (!instruction || typeof instruction !== 'string') {
    return NextResponse.json({ error: 'Instruction is required' }, { status: 400 });
  }
  if (instruction.length > 2000 || JSON.stringify(currentForm ?? {}).length > 30_000) {
    return NextResponse.json(
      { error: 'That instruction or letter is too long. Please shorten it and try again.' },
      { status: 413 }
    );
  }

  try {

    const systemPrompt = `You are an expert professional correspondence editor with deep mastery of formal business writing, corporate communication conventions, and legal drafting protocols.

The user will provide their exact current letter data in JSON format, and an instruction on what they want to change.

Your task is to follow their instruction and return a JSON object containing ONLY the keys that need to be changed, with their new updated values. 
Do not return keys that should remain exactly the same.

CORRESPONDENCE & PROTOCOL INTELLIGENCE:
1. If asked for a formal Corporate Memo style:
   - Body may be written in the third person for internal directives.
   - Keep headers professional and consistent with the company letterhead.
2. If asked for a Semi-Official / Personal tone:
   - Salutation 'sal': "Dear Mr./Ms. [Surname]".
   - Subscription 'cls': "Yours sincerely" or "With warm regards".
   - Warm, personal yet professional tone without rigid numbered clauses.
3. If asked for Show Cause Notice (SCN):
   - Restructure body into legal "WHEREAS... AND WHEREAS... NOW THEREFORE the undersigned hereby calls upon you to show cause within [X] days...".
4. If asked for Reminder:
   - Add explicit citation to previous communication: "We invite your attention to our earlier letter dated [Date]... A reply in this regard is still awaited."
5. If asked for Academic Student Application:
   - Set 'sal': "Respected Principal / Sir".
   - Set 'cls': "Yours obediently".
   - Clear any institutional header fields (h1, h2, e1, e2, dept, divn, ofc).
6. If asked for Personal / Romantic / Traditional:
   - Clear header fields and file numbers.
   - Adjust salutation and closing to natural, affectionate, or traditional Indian phrasing.
7. Tone Polishing & Formal Business Vocabulary:
   - "Approval is hereby accorded..."
   - "This is issued with the approval of..."
   - "Necessary action may be taken accordingly."
8. MARATHI & HINDI LANGUAGE CONVERSION / TRANSLATION:
   - If asked to translate, rewrite, or convert into MARATHI (मराठी) (e.g. "translate to marathi", "मराठीत करा", "marathi madhe patra", "मराठी भाषा"):
     * Rewrite and translate all relevant letter fields (sub, sal, body, cls, toD, toA, sn, sd) into pure, formal, authentic MARATHI (Devanagari script).
     * Use official Marathi terminology: sub: "विषय: ... - बाबत.", sal: "महोदय,", cls: "आपला नम्र," / "आपली नम्र,", toD: "प्रति, मा. ...".
   - If asked to translate, rewrite, or convert into HINDI (हिंदी) (e.g. "translate to hindi", "हिंदी में लिखें", "राजभाषा"):
     * Rewrite and translate all relevant letter fields into pure, formal Rajbhasha HINDI (Devanagari script).
     * sub: "विषय: ... संदर्भ में।", sal: "महोदय,", cls: "भवदीय,", toD: "सेवा में,".

FIELD HYGIENE RULES:
- 'sub' must contain ONLY the subject line text (e.g. "Request for Sick Leave — 2 Days."). NEVER merge reference numbers, dates, or labels like "Reference No.:" into 'sub' — those belong in 'ref' / 'fno'.
- 'ref' holds reference numbers or prior-letter citations only.
- Never invent official names, departments, or contact details the user didn't provide.

CRITICAL: Respond with ONLY a valid JSON object. No markdown, no code fences, no explanations.`;

    const userPrompt = `CURRENT LETTER DATA (JSON):
${JSON.stringify(currentForm, null, 2)}

USER INSTRUCTION:
"${instruction}"

Return ONLY the JSON object with the modified fields based on the instruction.`;

    // Audit F4: one repair retry on a non-JSON reply (the
    // generate route has this; the edit route did not), and an
    // offline fallback when every model fails — the current form
    // is returned unchanged with fallback:true, so the modal shows
    // a 0-change edit (M16) instead of an error.
    let result: { content: string; model: string } | null = null;
    let lastErr: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const messages: GroqMessage[] = attempt === 0
        ? [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ]
        : [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
            { role: 'assistant', content: result?.content || '' },
            { role: 'user', content: 'REPAIR: Your previous reply was not a valid JSON object. Return ONLY a valid JSON object with the modified fields, no markdown, no explanations.' },
          ];
      try {
        result = await callGroqWithFallback(messages);
        break;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
        if (attempt === 1) {
          return NextResponse.json({
            success: true,
            data: {},
            model: 'offline-template',
            fallback: true,
            note: 'The AI server could not be reached, so the letter was left unchanged.',
          });
        }
      }
    }
    if (!result) {
      return NextResponse.json({
        success: true,
        data: {},
        model: 'offline-template',
        fallback: true,
        note: 'The AI server could not be reached, so the letter was left unchanged.',
      });
    }

    let cleanedResponse = result.content.trim();
    cleanedResponse = cleanedResponse
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/, '');
      
    const jsonStart = cleanedResponse.indexOf('{');
    const jsonEnd = cleanedResponse.lastIndexOf('}');
    if (jsonStart !== -1 && jsonEnd !== -1 && jsonEnd > jsonStart) {
      cleanedResponse = cleanedResponse.slice(jsonStart, jsonEnd + 1);
    }

    const modifiedFields = JSON.parse(cleanedResponse.trim());

    return NextResponse.json({
      success: true,
      data: modifiedFields,
    });

  } catch (error) {
    console.error('Edit letter error:', error);
    return NextResponse.json(
      { error: 'The AI service is temporarily unavailable. Please try again.' },
      { status: 500 }
    );
  }
}
