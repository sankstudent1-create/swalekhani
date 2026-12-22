import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, clientIp } from '@/lib/security/rate-limit';
import {
  TYPE_PROTOCOLS,
  resolveLetterType,
  inferRecipient,
  salutationFor,
  salutationForRecipient,
  stripListMarkers,
  closingFor,
  synthesizeSubject,
  briefMatchesSubject,
  isDevanagari,
  buildFallbackBody,
  buildOfflineLetter,
  computeMissingFields,
  protocolPrompt,
  stripPlaceholders,
  extractSenderFromBrief,
  extractRecipientFromBrief,
  isPlaceholderValue,
  looksLikeDateFragment,
  localiseRecipient,
  localiseDate,
  detectBriefLang,
  isLegalNotice,
  stripInventedLegalGrounds,
  stripTrailingClosing,
  tokensOf,
  isUngroundedValue,
  LANG_META,
  langNeedsRepair,
  isTargetScript,
  type AILang,
  type KnownLetterType,
} from '@/lib/letterpad/typeProtocols';
import {
  valuesIdentical,
  groundedInBrief as guardsGroundedInBrief,
  pickFullValue,
} from '@/lib/letterpad/generationGuards';

interface GroqMessage {
  role: 'user' | 'system' | 'assistant';
  content: string;
}

interface LetterGenerationRequest {
  description: string;
  letterType?: string;
  language?: string;
  templatePreset?: string;
  generationMode?: 'content' | 'full';
  currentForm?: Record<string, unknown>;
  userEditedFields?: string[];
  presetFields?: string[];
  currentContext?: {
    department?: string;
    office?: string;
    city?: string;
    officeType?: string;
    template?: string;
    tpl?: string;
    mode?: 'content' | 'full';
    form?: Record<string, unknown>;
    userEditedFields?: string[];
    presetFields?: string[];
  };
}

// ── Groq model fallback chain (order unchanged) ──────────
const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',              // Best quality — try first
  'openai/gpt-oss-20b',               // Fast fallback
  'qwen/qwen3.6-27b',                 // Secondary fallback
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];
// Audit F1: a hung Groq call used to hang until the Vercel
// function timeout killed it. Each model attempt now has its own
// 40s timeout, and the timeout error says so (the client's retry
// matcher already treats 'timed out' as retryable).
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
        temperature: 0.4,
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
    let errorMsg = `HTTP ${response.status}`;
    try {
      const errorJson = JSON.parse(errorText);
      errorMsg = errorJson.error?.message || errorText;
    } catch { errorMsg = errorText; }

    const isRateLimit = response.status === 429 ||
      errorMsg.toLowerCase().includes('rate_limit') ||
      errorMsg.toLowerCase().includes('rate limit') ||
      errorMsg.toLowerCase().includes('tokens per') ||
      errorMsg.toLowerCase().includes('exceeded');
    const isAuth = response.status === 401 || response.status === 403;

    const err = new Error(errorMsg) as Error & { isRateLimit?: boolean; isAuth?: boolean; statusCode?: number };
    err.isRateLimit = isRateLimit;
    err.isAuth = isAuth;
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
  const preferredModel = process.env.GROQ_MODEL;

  const models = preferredModel && !GROQ_FALLBACK_MODELS.includes(preferredModel)
    ? [preferredModel, ...GROQ_FALLBACK_MODELS]
    : preferredModel
      ? [preferredModel, ...GROQ_FALLBACK_MODELS.filter(m => m !== preferredModel)]
      : GROQ_FALLBACK_MODELS;

  let lastError: Error | null = null;
  // Audit F3: after the chain fails, only the last error used to
  // survive. Keep every model's failure, so the final error can
  // say which models failed and how.
  const modelFailures: { model: string; error: string }[] = [];

  for (const model of models) {
    try {
      const result = await callGroqModel(messages, model, maxTokens, apiKey);
      return result;
    } catch (err) {
      const e = err as Error & { isAuth?: boolean };
      lastError = e;
      modelFailures.push({ model, error: e.message });
      // Auth / config errors stop immediately; every other failure
      // (429, 5xx, model-not-found, network) moves to the next model,
      // and only throws after the whole chain is exhausted.
      if (e.isAuth) throw e;
      continue;
    }
  }

  const summary = modelFailures.map(f => `${f.model.split('/').pop()} (${f.error})`).join('; ');
  const err = new Error(`All Groq models failed: ${summary}`) as Error & { modelFailures?: { model: string; error: string }[] };
  err.modelFailures = modelFailures;
  throw err;
}

// ── Repair non-JSON model output ─────────────────────────
// Strips markdown fences, extracts the first balanced JSON object
// (brace-counting, string-aware), and retries trailing-comma fixes.
function extractJsonObject(text: string): Record<string, unknown> {
  let cleaned = (text || '').trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/, '');
  const start = cleaned.indexOf('{');
  if (start === -1) throw new Error('Model response contained no JSON object');
  // Balanced-brace scan, respecting quoted strings and escapes.
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) { end = i; break; }
      }
    }
  }
  if (end !== -1) cleaned = cleaned.slice(start, end + 1);
  else cleaned = cleaned.slice(start);
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    // Trailing-comma repair, then one more parse attempt.
    const repaired = cleaned.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(repaired) as Record<string, unknown>;
  }
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export async function POST(request: NextRequest) {
  try {
    // Public route: per-IP rate limit + input caps so it cannot be
    // used to burn the AI quota or push oversized prompts.
    if (!rateLimit(`ai-generate:${clientIp(request)}`, 30, 10 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'Too many AI requests from this address. Please wait a few minutes and try again.' },
        { status: 429 }
      );
    }
    if (Number(request.headers.get('content-length') || 0) > 65_536) {
      return NextResponse.json({ error: 'That request is too large.' }, { status: 413 });
    }
    const body = (await request.json()) as LetterGenerationRequest;
    const {
      description,
      letterType = 'corporate',
      language,
      templatePreset = '',
      currentForm = {},
      currentContext = {},
    } = body;
    const generationMode: 'content' | 'full' =
      body.generationMode || currentContext.mode || 'content';

    if (!description || typeof description !== 'string' || description.trim().length === 0) {
      return NextResponse.json(
        { error: 'Description is required' },
        { status: 400 }
      );
    }
    if (
      description.length > 8000 ||
      JSON.stringify(currentForm ?? {}).length > 30_000 ||
      JSON.stringify(currentContext ?? {}).length > 30_000
    ) {
      return NextResponse.json(
        { error: 'That brief is too long. Please shorten it and try again.' },
        { status: 413 }
      );
    }

    if (!process.env.GROQ_API_KEY) {
      console.error('[letterpad] GROQ_API_KEY is not set in environment variables');
      // Audit F2: a missing API key used to return a plain 500,
      // which the clients auto-retry once even though it can never
      // succeed. It now carries a distinct code and a message the
      // retry matcher recognises as non-retryable (see
      // isRetryableAiError in generationGuards.ts).
      return NextResponse.json(
        { error: 'AI_NOT_CONFIGURED: The AI service is not configured on this deployment.', code: 'AI_NOT_CONFIGURED' },
        { status: 503 }
      );
    }

    // Full form context: the mode-adjusted form (headers blanked in
    // Full mode) plus, when the client sends it, the original form as
    // ground truth for recipient inference and contact protection.
    const modeForm = currentForm && Object.keys(currentForm).length > 0
      ? currentForm
      : (currentContext.form || {});
    const originalForm = currentContext.form && Object.keys(currentContext.form).length > 0
      ? currentContext.form
      : modeForm;
    const gt = stripPlaceholders(originalForm);
    // Fields the user explicitly typed in this session (sidebar/paper
    // inputs), sent by the client. This is what resolves the old
    // preserve-vs-replace conflict: a typed header is ground truth and
    // is never overwritten, while every other AI-owned field in Full
    // mode is replaced (model value, brief sender, preset, or blank)
    // instead of silently keeping a previous letter's value.
    // Preset fields (Defect 6) are a distinct, lower tier than typed
    // fields: clicking a Company/Doctor/Legal preset is an explicit
    // user choice, so a preset value survives a Fully-AI generation
    // when the model gives nothing for that field — but a model value
    // or a brief-named sender still beats it, and previous AI output
    // (not typed, not preset) is still replaced, never preserved.
    const userEdited = new Set<string>([
      ...(Array.isArray(body.userEditedFields) ? body.userEditedFields : []),
      ...(Array.isArray(currentContext.userEditedFields) ? currentContext.userEditedFields : []),
    ].map((f) => String(f)));
    const presetFields = new Set<string>([
      ...(Array.isArray(body.presetFields) ? body.presetFields : []),
      ...(Array.isArray(currentContext.presetFields) ? currentContext.presetFields : []),
    ].map((f) => String(f)));
    const officeType = currentContext.officeType || templatePreset || '';
    const template = currentContext.template || currentContext.tpl || '';
    const targetPreset = templatePreset || (currentContext as { template?: string }).template || '';

    // Language detection — Devanagari script aware. 'bi' is explicit:
    // it is never dropped to plain English. The scoring lives in
    // typeProtocols.detectBriefLang (audit L3) so it is unit-testable.
    const { targetLang, secondLang } = detectBriefLang(description || '', language);

    // Type resolution: 'auto'/unknown never silently becomes corporate.
    let { resolved, detected } = resolveLetterType(letterType, description, officeType);
    // Legal-notice override (Defects 1/2): a legal notice is not only
    // the 'notice' letter type. A Custom letter under the Legal
    // preset, or any legal-notice prompt, gets the notice protocol,
    // its grounds ban, and its Dear Sir/Madam + Yours faithfully
    // enforcement — otherwise the previous letterType-keyed checks
    // missed it entirely. SCN/RTI and explicitly chosen non-notice
    // types (appreciation, complaint, etc.) are never overridden.
    const legalNotice = isLegalNotice(description, officeType, letterType);
    if (legalNotice && (resolved === 'custom' || resolved === 'corporate' || resolved === 'notice')) {
      resolved = 'notice';
      detected = 'notice';
    }
    const protocol = TYPE_PROTOCOLS[resolved];
    const recipientFallback = inferRecipient(resolved, {
      toD: gt.toD,
      officeType,
      dept: gt.dept,
      e1: gt.e1,
      ofc: gt.ofc,
    });

    const systemPrompt = `You are an expert official letter drafting specialist for professional, statutory, and administrative correspondence across India (English, Marathi, and Hindi).

CRITICAL GROUND TRUTH & ANTI-HALLUCINATION RULES:
1. SENDER & SIGNATORY GROUND TRUTH:
   - If user-filled signatory fields (Name 'sn', Designation 'sd', Department 'dept', Office 'ofc', City 'city') are provided in the prompt, treat them as IMMUTABLE GROUND TRUTH.
   - Subject and recipient are TOPIC-DEPENDENT and are NOT ground truth from a previous letter: a previous subject/recipient belongs to an earlier, possibly different letter. Generate both fresh from the NEW brief; copy the previous subject or recipient only if the new brief is about the same topic and names the same recipient.
   - NEVER overwrite or invent fake government officials (e.g. NEVER generate invented officials or bureaucrats).
   - NEVER invent fictional ministries, departments, or fake government email addresses (@nic.in, @gov.in). Empty contact fields MUST remain empty — DO NOT hallucinate phone numbers or emails.
   - NEVER invent a person, company, ministry, phone number, email, date, amount, or page count to fill a gap. Use ______ blanks for genuinely unknown details.
   - NEVER derive an office, department, or designation from a date, month, or ordinal in the brief ("from 1st November" is a DATE, not an office — it must never become "Office of the St November" or any designation).
   - NEVER state a diagnosis, medical condition, treatment, legal ground, allegation, date, amount, or deadline the brief does not give. A medical certificate is flowing prose unless the brief asks for numbered points, and must never state a diagnosis the brief does not give. Office timings in a circular are stated exactly as given in the brief, or as ______ if not given — never vague prose in place of timings.
   - NEVER invent a department or designation: use only words from the brief or from user-filled/preset fields. Do NOT invent "Corporate Office", "HR Department", or any similar office when the brief names none — leave it blank.
   - LEGAL NOTICES: if the brief states no grounds, state the grounds as ______ — NEVER list example grounds ("e.g. non-payment of rent, unauthorised sub-letting, damage"). An example list is still an invented allegation.
   - DATES: reproduce every date EXACTLY as given in the brief — never append a year, month, or day the brief does not give ("1st November" stays "1st November", never "1st November 2026").
   - BODY STRUCTURE: the body is paragraphs ONLY. Never put letterhead, Outward No., Date, To, Subject, salutation, closing, sign-off ("For ... LLP") or signatory lines inside the body — the paper renders letterhead -> Outward No. + Date -> To -> Subject -> salutation -> body -> closing (right side). Subject goes in "sub", recipient in "toD"/"toA", salutation in "sal", closing in "cls".
   - NO BLANK CLAUSES: never write an incomplete sentence around a ______ blank (never "operational from ______," or "dated ______"). If a date, price, phone or fact is not given, omit that clause completely so every sentence is complete. Pricing appears only when the brief states it, exactly as stated.
   - CONTACT OWNERSHIP: a phone/email in the brief or recipient data belongs to the RECIPIENT unless the brief clearly says it is the sender's. Never present recipient contact as sender contact; sender contact comes only from sender ground-truth fields.
   - CLOSING: the body must NOT end with a closing phrase — the paper renders the Closing field separately, so a body ending in "Yours faithfully," would print two closings.
2. PROFESSION-AUTHENTIC VOICE:
   - Advocate / Legal: Write in rigorous legal tone (statutory notices, Section 138 NI Act, demand notices, caveat intimations, counsel representations).
   - Clinic / Doctor: Write in authentic medical clinical tone (patient clinical history, diagnosis, treatment recommendation, medical fitness / leave certificates).
   - CA / Tax / Auditor: Write in strict ICAI auditing and financial certification tone.
   - Non-Profit / NGO: Write in formal charitable, CSR funding, or 80G acknowledgment tone.
   - Company / Commercial: Write in crisp executive corporate tone.
3. BILINGUAL & LANGUAGE ACCURACY:
   - If language is Marathi ('mr'):
     * ALL fields (e1, e2, e3, dept, ofc, city, sub, sal, body, cls, toD, toA, sn, sd, sh) MUST be in authentic, grammatically flawless formal MARATHI (मराठी). This includes the letterhead: the organisation lines (e1/e2/e3), department (dept), office (ofc), city, and the signatory designation (sd) are transliterated into Devanagari from the brief — never left in English (e.g. "Example Municipal Corporation" becomes "बीड महानगरपालिका", "Member, Environment Committee" becomes "पर्यावरण समिती सदस्य"). A Marathi body with an English letterhead is a mixed-language letter, not a Marathi letter. (User-typed signatory fields are ground truth per rule 1 and stay exactly as typed; this rule covers the fields YOU generate.)
     * Salutation: "महोदय," or "आदरणीय महोदय,".
     * Closing: "आपला नम्र," or "आपली नम्र," (NEVER Hindi "भवदीय").
     * Subject: "विषय: ... - बाबत."
   - If language is Hindi ('hi'):
     * ALL fields (e1, e2, e3, dept, ofc, city, sub, sal, body, cls, toD, toA, sn, sd, sh) MUST be in formal Rajbhasha HINDI (हिंदी). This includes the letterhead: the organisation lines (e1/e2/e3), department (dept), office (ofc), city, and the signatory designation (sd) are transliterated into Devanagari from the brief — never left in English. (User-typed signatory fields are ground truth per rule 1 and stay exactly as typed; this rule covers the fields YOU generate.)
     * Salutation: "महोदय," / "सेवा में,".
     * Closing: "भवदीय," / "भवदीया,".
   - If language is Bilingual ('bi'):
     * Body: every English paragraph followed immediately by its ${secondLang === 'mr' ? 'Marathi (मराठी)' : 'Hindi (हिन्दी)'} equivalent, in the same order.
     * Salutation and closing stay in English ("Sir/Madam", "Yours faithfully").
   - If language is English ('en'):
     * Closing: "Yours faithfully," or "Yours sincerely,".
   - If language is any other supported language (Bengali, Tamil, Telugu, Gujarati, Punjabi, Kannada, Malayalam, Urdu, Odia, Assamese, Spanish, French, German, Portuguese, Arabic, Russian, Chinese, Japanese, Korean, Italian, Turkish, Dutch):
     * ALL fields (e1, e2, e3, dept, ofc, city, sub, sal, body, cls, toD, toA, sn, sd, sh) MUST be in that language — the letterhead (organisation, department, office, city, signatory name and designation) is transliterated into that language from the brief, never left in English. A body in the target language with an English letterhead is a mixed-language letter, not a letter in that language. (User-typed signatory fields are ground truth per rule 1 and stay exactly as typed; this rule covers the fields YOU generate.)
4. BODY PARAGRAPHS:
   - Generate a single, coherent, professionally phrased letter body. DO NOT repeat or duplicate paragraphs.
   - Use double newlines (\\n\\n) between paragraphs.
   - NEVER write the body as bullet points, a numbered list, or numbered paragraphs (no "1. ", "• ", "- " markers). A formal letter is flowing prose paragraphs, not a list of points.
5. FORMAT PROTOCOL:
   - Return ONLY a valid JSON object matching the required schema. No markdown backticks, no conversational preamble.

${protocolPrompt(resolved, targetLang, secondLang, description)}

MANDATORY FIELD RULES (never skip):
- "sub": ALWAYS generate a concise formal subject line derived from the user's request (e.g. "Request for Sick Leave — 2 Days.", "Complaint Regarding Defective Smartphone — Refund Request."). NEVER leave empty. If the user already typed a subject, keep or polish it — never blank it.
- "toD": ALWAYS infer the most likely recipient designation from the request and sender context (fallback: "${recipientFallback}"). NEVER leave empty for a formal letter, and NEVER invent a fake person or company to fill it — use the fallback placeholder when the recipient is genuinely unknown.
- "sal" and "cls" must strictly match the target language and letter type (see rules 3 and the type protocol above).
- "body": no [bracket] placeholders for core facts the user already gave (dates, names, amounts they mentioned must appear as real text). Only use ______ blanks for genuinely unknown details like order numbers.

JSON SCHEMA (return header/contact fields when the ground truth gives them; in Body-Only mode return them exactly as ground truth, never invented; in Entire Letterhead mode derive e1/dept/sd from the SENDER named in the brief itself when the form is empty — never invent phone, email, city, PIN, address, or an emblem/seal):
LANGUAGE OVERRIDE FOR EVERY FIELD BELOW: the labels (e.g. "English heading line", "use user-provided designation") describe the FIELD's role, NOT its language. EVERY field value — including e1/e2/e3, dept, ofc, city, sd, sn — MUST be in the TARGET LANGUAGE (${targetLang === 'bi' ? `Bilingual English + ${secondLang === 'mr' ? 'मराठी' : 'हिन्दी'}` : `${LANG_META[targetLang]?.name || 'English'} (${LANG_META[targetLang]?.nativeName || 'English'})`}). For a non-Latin script, transliterate EVERY value into that script, including the designation (sd) and the department (dept) — never return them in English even when the brief or the user-provided designation is in English. (A field the user typed stays as typed — the route keeps it; this rule covers the values YOU generate.)
{
  "detected_type": "string",
  "is_personal": false,
  "h1": "Hindi heading line 1 (or empty)",
  "h2": "Hindi heading line 2 (or empty)",
  "e1": "English heading line 1 (or empty)",
  "e2": "English heading line 2 (or empty)",
  "e3": "English heading line 3, e.g. the parent ministry when line 1 is a department and line 2 is the government (or empty)",
  "dept": "Department / office line in the TARGET LANGUAGE (e.g. for Marathi 'पर्यावरण समिती सदस्यांचे कार्यालय') — never repeat the government/organisation name from e1, and never repeat the bare signatory designation from sd (or empty)",
  "divn": "Division / Section (or empty)",
  "ofc": "Office / Building (or empty)",
  "city": "City (or empty)",
  "pin": "PIN (or empty)",
  "ph": "Phone (or empty — never invent)",
  "em": "Email (or empty — never invent)",
  "wb": "Website / Reg info (or empty)",
  "sp": "Signatory phone / extn (or empty)",
  "sc": "Constituency / Circle (or empty)",
  "dt": "Date (or empty)",
  "enrolmentNo": "Statutory / enrolment number (or empty)",
  "fno": "File or Reference Number (or empty)",
  "toD": "Recipient Name & Designation ONLY, one line (e.g. 'Hon Shri Sample Minister, Chief Minister of Maharashtra') — do NOT put the office address here",
  "toA": "Recipient Address, ONE PART PER LINE separated by \\n (e.g. 'Mantralaya\\nMumbai, Maharashtra') — never the whole address as one comma-joined line (or empty)",
  "sub": "Clear formal subject line (ALWAYS generate, never empty)",
  "ref": "Reference line if applicable (or empty)",
  "sal": "Salutation matching language and type",
  "body": "Single complete letter body with distinct paragraphs separated by \\n\\n",
  "cls": "Closing phrase strictly matching language and type",
  "sn": "Signatory Name (use user-provided name as ground truth)",
  "sh": "Devanagari / Hindi transliteration of signatory name if applicable",
  "sd": "Signatory Designation in the TARGET LANGUAGE (for Marathi/Hindi, transliterate the user-provided designation into Devanagari — e.g. 'Member, Environment Committee' becomes 'पर्यावरण समिती सदस्य' — never return it in English)",
  "enclList": ["Enclosure 1"] or [],
  "copyList": ["Copy recipient 1"] or []
}`;

    // Context hygiene for Full mode: the context lines below are
    // presented to the model as ground truth, so showing it a previous
    // letter's header invites it to copy stale values (the other half
    // of Defect 2). In Full mode the model is therefore shown only
    // fields the user explicitly typed; every other AI-owned field
    // is shown blank, and the model must derive it fresh from the
    // brief or leave it blank. Body-Only mode shows full ground
    // truth, as its promise requires. (dt is system-seeded today, not
    // a previous letter's value, so it is always shown.)
    const AI_OWNED_CTX_FIELDS = [
      'h1', 'h2', 'e1', 'e2', 'e3', 'dept', 'divn', 'ofc', 'city', 'pin',
      'ph', 'em', 'wb', 'enrolmentNo', 'sn', 'sd', 'sp', 'sh', 'sc',
      'fno', 'ref',
    ];
    const ctx: Record<string, string> = { ...gt };
    if (generationMode === 'full') {
      for (const f of AI_OWNED_CTX_FIELDS) {
        if (!userEdited.has(f)) ctx[f] = '';
      }
    }

    // Previous-letter context hygiene (Defect 1): in Full mode the
    // model must not be shown the previous letter's recipient,
    // address, subject, salutation, or closing unless the user
    // explicitly typed them — showing the exact previous recipient
    // (notably the unlabelled toA line) invites the model to copy
    // it into the new letter, and the topic gate below only rejects
    // an exact copy when the subject also changed. Body-Only mode
    // keeps full ground truth, as its promise requires. The
    // recipient fallback line below stays: it is a fallback, not a
    // previous letter's value.
    const prevShown = (f: string, v: string) =>
      (generationMode === 'full' && !userEdited.has(f) ? '' : v);

    const fullContextLines = [
      `Active Template / Profession: ${targetPreset || officeType || 'General Letter'}`,
      `Office Type: ${officeType || '(not set)'}`,
      `Letter Layout Template: ${template || '(not set)'}`,
      `Generation Mode: ${generationMode === 'full' ? 'Entire Letterhead (headers may be completed from context)' : 'Body & Content Only (header/contact fields are ground truth — return them unchanged, never invented)'}`,
      `Target Language: ${targetLang} (${targetLang === 'bi' ? `Bilingual English + ${secondLang === 'mr' ? 'मराठी' : 'हिन्दी'}` : `${LANG_META[targetLang]?.name || 'English'} (${LANG_META[targetLang]?.nativeName || 'English'})`})`,
      `Hindi Line 1 (h1): "${ctx.h1 || ''}"`,
      `Hindi Line 2 (h2): "${ctx.h2 || ''}"`,
      `English Line 1 (e1): "${ctx.e1 || ''}"`,
      `English Line 2 (e2): "${ctx.e2 || ''}"`,
      `English Line 3 (e3): "${ctx.e3 || ''}"`,
      `Department (dept): "${ctx.dept || ''}"`,
      `Division / Section (divn): "${ctx.divn || ''}"`,
      `Office / Building (ofc): "${ctx.ofc || ''}"`,
      `City: "${ctx.city || ''}"`,
      `PIN: "${ctx.pin || ''}"`,
      `Phone (ph): "${ctx.ph || ''}"`,
      `Email (em): "${ctx.em || ''}"`,
      `Website / Reg (wb): "${ctx.wb || ''}"`,
      `Enrolment / Statutory No.: "${ctx.enrolmentNo || ''}"`,
      `Signatory Name (sn): "${ctx.sn || ''}"`,
      `Signatory Designation (sd): "${ctx.sd || ''}"`,
      `Signatory Phone / Extn (sp): "${ctx.sp || ''}"`,
      `Signatory Hindi Name (sh): "${ctx.sh || ''}"`,
      `Constituency / Circle (sc): "${ctx.sc || ''}"`,
      `File No. (fno): "${ctx.fno || ''}"`,
      `Date (dt): "${gt.dt || ''}"`,
      `Previous recipient from an earlier letter (NOT ground truth for this generation — do NOT copy it unless the new brief names the same recipient; generate a fresh recipient from the new brief): "${prevShown('toD', gt.toD || '')}"`,
      `Recipient Address (toA): "${prevShown('toA', gt.toA || '')}"`,
      `Previous subject from an earlier letter (NOT ground truth for this generation — do NOT copy it unless the new brief is about the same topic; generate a fresh subject from the new brief): "${prevShown('sub', gt.sub || '')}"`,
      `Reference (ref): "${ctx.ref || ''}"`,
      `Salutation (sal): "${prevShown('sal', gt.sal || '')}"`,
      `Closing (cls): "${prevShown('cls', gt.cls || '')}"`,
      `Recipient fallback if the brief does not name one: "${recipientFallback}"`,
    ].join('\n- ');

    const userPrompt = `USER REQUEST & BRIEF:
"${description}"

CONTEXT & GROUND TRUTH FIELDS:
- ${fullContextLines}

INSTRUCTIONS:
- Draft a complete, realistic letter body tailored strictly to this context.
${generationMode === 'full' ? '- ENTIRE LETTERHEAD MODE: Fill header fields (e1, dept) and signatory designation (sd) from the SENDER named in the brief itself, even if the form fields are empty. Do not leave sd/e1/dept blank when the brief names a sender office/designation (for example, a brief saying "from Deputy Chief Minister, Government of Maharashtra" must produce that designation and that government as the letterhead). dept must be the OFFICE (e.g. "Office of the Deputy Chief Minister") — never the government name alone (that is e1) and never the bare designation alone (that is sd). LANGUAGE: when the letter language is Marathi or Hindi, the e1/dept/sd derived from the brief MUST be transliterated into Devanagari (e.g. "Member, Environment Committee" becomes "पर्यावरण समिती सदस्य", "Office of the Member, Environment Committee" becomes "पर्यावरण समिती सदस्यांचे कार्यालय") — "from the brief itself" names the sender, it does not keep the brief\'s English words. Leave phone, email, city, PIN, and street address blank if not given — never invent them, and never add an emblem/seal.' : ''}
- Use the typed name "${ctx.sn || ''}" directly without hallucinating different officials.
- Do NOT copy the previous subject or previous recipient above into this letter unless the new brief is about the same topic and names the same recipient. Generate a fresh subject and a fresh recipient from the new brief.
- Do NOT generate fake @nic.in or @gov.in emails.
- Return ONLY the JSON object.`;

    // Generation with one repair retry: a non-JSON reply, or a body
    // too short to be a letter, gets one stricter retry before we
    // fall back to deterministic server-side completions.
    let letterData: Record<string, unknown> | null = null;
    let resultModel = '';
    let lastContent = '';
    let lastParseError: Error | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const messages: GroqMessage[] = attempt === 0
        ? [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ]
        : [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
            { role: 'assistant', content: lastContent },
            {
              role: 'user',
              content: 'REPAIR: Your previous reply was not usable as a complete letter (it was not valid JSON, or its body was too short). Return ONLY a valid JSON object matching the schema above, with a complete body of several paragraphs, a subject, a recipient, a salutation, and a closing. Do not invent names, companies, phone numbers, emails, dates, amounts, or page counts; use ______ for unknown details.',
            },
          ];
      const result = await (async () => {
        try {
          return await callGroqWithFallback(messages, 3500);
        } catch (err) {
          // Audit F6: every Groq model failed (network down, all
          // models exhausted). Return a complete offline letter
          // built from the type protocol instead of a 500 — the
          // post-processing below runs on it exactly like a model
          // reply, and the caller labels it offline-template.
          const offline = buildOfflineLetter(resolved, description, targetLang, secondLang, recipientFallback);
          return { content: JSON.stringify(offline), model: 'offline-template' };
        }
      })();
      resultModel = result.model;
      lastContent = result.content;
      try {
        const parsed = extractJsonObject(result.content);
        const parsedBody = str(parsed.body).trim();
        if (parsedBody.length < 150 && attempt === 0) {
          // Parsed, but too short to be a letter — retry once.
          letterData = parsed;
          continue;
        }
        letterData = parsed;
        break;
      } catch (err) {
        lastParseError = err instanceof Error ? err : new Error(String(err));
        letterData = null;
        continue;
      }
    }
    if (!letterData) {
      throw lastParseError ?? new Error('Model returned an invalid JSON response after a retry');
    }

    // Header/contact pick — Full mode now REPLACES instead of
    // patching (Defect 2). The old rule fell back to the original
    // form whenever the model returned nothing, so a previous
    // letter's Deputy Chief Minister, doctor's name, or city (Pune)
    // survived into the next, unrelated letter — even though Entire
    // Letterhead mode promises to replace headers. New order in Full
    // mode, per field: a field the user explicitly typed this session
    // (userEdited) is ground truth and always wins; otherwise the
    // model value wins; otherwise the brief-derived sender (header
    // fields only); otherwise a PRESET value for that field (Defect 6:
    // clicking a preset is an explicit user choice, so it survives
    // when the model gives nothing — but it sits BELOW model and
    // brief-sender, so a new brief's sender still beats an old
    // preset); otherwise BLANK — never the previous letter's value.
    // Body-Only mode is unchanged: ground truth wins exactly,
    // because its promise is "keep my headers".
    // Brief-derived sender (see extractSenderFromBrief): if neither
    // the model nor a typed form value gives a header, designation,
    // signatory name, office, city or PIN, the sender named in the
    // brief itself fills it — that is how Entire Letterhead mode
    // keeps its promise without inventing anything, and how a
    // Body-Only generation from a blank form still gets a signature
    // ("Write letter from Shri Ramesh S Kumar, Branch Postmaster,
    // Example Branch Post Office 400001 …" used to leave sn/sd
    // blank and the paper showed "Your Name"). It is used only as
    // the lowest tier, after a typed value and a model value, so it
    // never overwrites anything the user or the model supplied.
    // Phone/email are never brief-derived.
    const briefSender = extractSenderFromBrief(description);
    // Sender-change rule (live 2026-11-27 retest): a new letter
    // from a DIFFERENT sender must not inherit the previous
    // letter's identity header — the Apex test kept "Department of
    // Posts / Government of India / Example Branch Post Office /
    // Example Nagar / 400001 / Shri Ramesh S. Kumar" because content
    // mode returned the form (gt) for every header field. A value
    // the user typed or a preset set still wins; anything else
    // drops when the brief names a different sender, and the new
    // brief's sender (or blank) fills it. A brief naming no sender,
    // or the same sender, changes nothing.
    const normId = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '');
    const senderChanged = Boolean(
      (briefSender.sn && gt.sn && normId(briefSender.sn) !== normId(gt.sn))
      || (briefSender.ofc && gt.ofc && normId(briefSender.ofc) !== normId(gt.ofc)),
    );
    const IDENTITY_HEADER_FIELDS = new Set(['e1', 'e2', 'e3', 'dept', 'divn', 'ofc', 'city', 'pin', 'sn', 'sd', 'sh']);
    // A draft value is stale when the sender changed and the user
    // neither typed it nor got it from a preset (pickHeader and the
    // inline sn/sd/sh computations below share this one check).
    const staleGt = (field: string) => senderChanged && !userEdited.has(field) && !presetFields.has(field);

    // Language repair (live 2026-11-28): the model — especially the
    // gpt-oss-20b fallback — still returns the designation (sd),
    // department (dept), office (ofc) and sometimes the name (sn)
    // in English for a Marathi/Hindi letter, even after four
    // prompt-level fixes. And the FIRST repair (on letterData only)
    // missed the real gap: when the model returns an EMPTY sd/dept/
    // ofc, the route falls back to the ENGLISH briefSender, so the
    // header/signature/footer stay English even though the model
    // values were fixed. So this repair runs AFTER briefSender is
    // built (and after senderChanged, which compares the ORIGINAL
    // English brief sender against the form) and transliterates
    // the Latin-script values in BOTH letterData and briefSender,
    // in ONE focused call — a simple task the small model handles.
    // Then every downstream pick, duplicate-check and dedup works
    // on Devanagari values. User-typed fields are ground truth and
    // are never transliterated; bilingual keeps English by design;
    // the offline template is already localised, so no call is made
    // for it. A failed repair keeps the English values rather than
    // failing the whole letter.
    if (langNeedsRepair(targetLang) && resultModel !== 'offline-template') {
      // toD/toA/sub added 2026-11-28 (browser test): a Tamil letter
      // left the recipient "Municipal Commissioner" in English and
      // "Anna Nagar" in Latin in the subject — the repair only
      // covered header/signatory fields, not the recipient or the
      // subject. All three are now transliterated the same way.
      const TRANSLITERATE_FIELDS = ['e1', 'e2', 'e3', 'dept', 'ofc', 'city', 'sd', 'sn', 'toD', 'toA', 'sub'] as const;
      const toTransliterate: Record<string, string> = {};
      const collect = (src: Record<string, unknown>, prefix: string) => {
        for (const f of TRANSLITERATE_FIELDS) {
          const v = str(src[f]).trim();
          if (v && /[A-Za-z]/.test(v) && !userEdited.has(f) && !presetFields.has(f)) {
            toTransliterate[`${prefix}:${f}`] = v;
          }
        }
      };
      collect(letterData, 'ld');
      collect(briefSender as unknown as Record<string, unknown>, 'bs');
      if (Object.keys(toTransliterate).length > 0) {
        try {
          const repairResult = await callGroqWithFallback([
            { role: 'system', content: `You transliterate English official titles, organisation names and place names into ${LANG_META[targetLang]?.name || 'Marathi'} (${LANG_META[targetLang]?.nativeName || 'मराठी'}). Transliterate each value faithfully — a designation becomes the same role in that language, an office becomes the same office in that language, a person's name becomes the same name in that language. Return ONLY a JSON object with the same keys and the transliterated values, nothing else.` },
            { role: 'user', content: JSON.stringify(toTransliterate) },
          ], 800);
          const fixed = extractJsonObject(repairResult.content) as Record<string, unknown>;
          for (const [k, v] of Object.entries(fixed)) {
            const s = str(v).trim();
            if (!s || /[A-Za-z]/.test(s)) continue;
            const [prefix, field] = k.split(':');
            if (prefix === 'ld') letterData[field] = s;
            else if (prefix === 'bs') (briefSender as unknown as Record<string, unknown>)[field] = s;
          }
        } catch {
          // Repair failed — keep the English values.
        }
      }
    }

    const pickHeader = (field: string, aiVal: unknown, gtVal: string, isContact: boolean, senderVal?: string): string => {
      let ai = str(aiVal).trim();
      if (generationMode === 'full') {
        // Copy guard for headers (48cfd0b live failure): the old
        // code returned ANY non-placeholder model value, so a model
        // value identical to the previous letter's value sailed
        // through — the guard only covered To/address. pickFullValue
        // drops such a copy unless typed, preset, or named in the
        // brief, and falls through to sender/preset/blank. A
        // placeholder model value still never wins (but a typed
        // value always wins first, even over a placeholder model
        // value — the edited check inside pickFullValue handles
        // that, so route placeholder values through it too by
        // passing '' as the model value).
        if (ai && isPlaceholderValue(ai)) ai = '';
        return pickFullValue({
          ai, gt: gtVal,
          edited: userEdited.has(field),
          preset: presetFields.has(field),
          sender: senderVal, isContact, brief: description,
        });
      }
      // A stale draft identity never wins over a new sender (see
      // senderChanged above): fall through to the model / brief
      // sender / blank instead of returning the previous letter's
      // header. Contact fields (phone/email/website) are not
      // identity fields — the user's own contact persists.
      const gtStale = IDENTITY_HEADER_FIELDS.has(field) && staleGt(field);
      // The model copies too (live 2026-11-27 retest, round 5b):
      // the route hands the old form to the model as ground truth,
      // so for a new sender the model returns the old header as its
      // own value — the Apex letter kept "Department of Posts /
      // Example Nagar / Shri Ramesh S Kumar" through ai, not through
      // gt, and the round-5 gt guard never saw it. When the sender
      // changed, a model value that is just the old value again, or
      // is not grounded in the new brief at all, is dropped the
      // same way gt is: the brief sender / blank fills it.
      // (groundedInBrief is defined below but called only after it
      // is initialised — the same closure pattern as normDup.)
      if (gtStale && ai && (valuesIdentical(ai, gtVal) || !groundedInBrief(ai, description))) ai = '';
      if (isContact && gtVal && !gtStale) return gtVal;
      if (ai && !isPlaceholderValue(ai)) return ai;
      if (gtVal && !gtStale) return gtVal;
      // Blank form + a sender named in the brief: the brief-derived
      // value fills the gap (see briefSender note above). A typed or
      // model value above always wins, so this never overwrites.
      return senderVal || '';
    };

    // Strip trailing commas from sal/cls — the paper renderer appends its own comma
    const cleanSal = str(letterData.sal).trim().replace(/,+\s*$/, '');
    const cleanCls = str(letterData.cls).trim().replace(/,+\s*$/, '');
    // Language enforcement (Defect 5): for an explicit Marathi/Hindi
    // generation, an English form value must NOT win over the language
    // protocol. Order: AI-supplied language-correct value, then a
    // form value already in that language (an explicit Devanagari
    // dropdown choice still wins over a default), then the language
    // default. English generation keeps the old behaviour. Marathi
    // closing is never Hindi भवदीय; a Hindi generation never keeps
    // an English closing.
    const isNonEnglishGen = targetLang !== 'en' && targetLang !== 'bi';
    // A female recipient (Smt/Mrs/Ms/Madam in the model's recipient
    // line or the brief) is addressed "Respected Madam", never "Sir".
    const langSal = salutationForRecipient(resolved, targetLang, `${str(letterData.toD)} ${description}`);
    const langCls = closingFor(resolved, targetLang);
    // Route-level salutation/closing enforcement (Defect 5). The old
    // English fallback was `ai || gt.sal || langSal`, so a previous
    // letter's salutation/closing leaked into the next letter
    // (a legal notice inherited "Respected Sir / With warm regards"
    // from an appreciation letter; a circular to "All Staff" kept
    // "Sir / Yours faithfully"). Salutation and closing are
    // per-letter, type-dependent values — not identity — so the
    // previous letter's values never win: only a value the user
    // explicitly picked (userEdited) survives; otherwise the type
    // protocol wins where it defines one, else the model value
    // (with the warm pair normalised away for non-appreciation
    // types), else the language default.
    const protocolSalOverride = TYPE_PROTOCOLS[resolved].salutation[targetLang] !== undefined;
    const protocolClsOverride = TYPE_PROTOCOLS[resolved].closing[targetLang] !== undefined;
    const WARM_CLOSINGS = ['with warm regards', 'warm regards', 'with warmest regards'];
    const enforceSal = (ai: string): string => {
      if (isNonEnglishGen) {
        if (ai && isTargetScript(ai, targetLang)) return ai;
        if (userEdited.has('sal') && gt.sal && isTargetScript(gt.sal, targetLang)) return gt.sal.replace(/,+\s*$/, '');
        return langSal;
      }
      if (userEdited.has('sal') && gt.sal) return gt.sal.replace(/,+\s*$/, '');
      // Legal notice to a specific recipient: the formal pair, never
      // the warm appreciation pair. (Announcement notices, whose
      // recipient is generic, take the protocol "All Concerned".)
      if (resolved === 'notice' && recipientIsSpecific) return 'Dear Sir/Madam';
      if (protocolSalOverride) return langSal;
      if (resolved === 'appreciation') {
        if (ai && ai !== 'Sir' && ai !== 'Sir/Madam') return ai;
        return langSal;
      }
      return ai || langSal;
    };
    const enforceCls = (ai: string): string => {
      if (targetLang === 'mr' && (ai === 'भवदीय' || ai === 'भवदीया')) return langCls;
      if (isNonEnglishGen) {
        if (ai && isTargetScript(ai, targetLang)) return ai;
        if (userEdited.has('cls') && gt.cls && isTargetScript(gt.cls, targetLang)) return gt.cls.replace(/,+\s*$/, '');
        return langCls;
      }
      if (userEdited.has('cls') && gt.cls) return gt.cls.replace(/,+\s*$/, '');
      if (resolved === 'notice' && recipientIsSpecific) return 'Yours faithfully';
      if (protocolClsOverride) return langCls;
      if (resolved === 'appreciation') {
        if (ai && ai !== 'Yours faithfully') return ai;
        return langCls;
      }
      // The warm pair is reserved for appreciation/congratulatory
      // letters: a formal letter carrying it (stale value or model
      // drift) falls back to the standard formal closing.
      if (ai && WARM_CLOSINGS.includes(ai.toLowerCase())) return langCls;
      return ai || langCls;
    };
    const rawBody = str(letterData.body).trim();
    let bodyVal = rawBody.length >= 150
      ? rawBody
      : buildFallbackBody(resolved, description, targetLang, secondLang);
    // Numbering consistency (Defect 9, extended 2026-11-28): a
    // formal letter body is flowing prose, not a list of points —
    // but the model nondeterministically numbers paragraphs
    // ("1. I am writing…") or bullets them. The prompt now bans
    // lists; this deterministic backstop strips the markers from
    // every paragraph, for every type (it used to run only for
    // appreciation letters, so a corporate letter kept its "1. … 2. …"
    // body). The paragraph text is kept verbatim.
    bodyVal = stripListMarkers(bodyVal);
    // Legal-notice grounds sanitizer (Defect 1): prompt bans alone
    // did not bite — a Custom + Legal-preset notice still asserted
    // breaches as "e.g." examples. Deterministic backstop, applied
    // ONLY to legal notices (not announcement notices): allegation
    // sentences whose trigger words are absent from the brief become
    // a ______ grounds blank (first per paragraph) or are dropped.
    // Grounds the brief DOES state survive untouched.
    if (legalNotice) {
      bodyVal = stripInventedLegalGrounds(bodyVal, description);
    }
    // RTI-reply guarantee (Defect 4a): the appeal paragraph MUST cite
    // "Section 19(1)" by number, whatever model generated the body
    // (including a fallback model that paraphrased it away). Append a
    // standard paragraph only if the citation is absent, using the
    // First Appellate Authority designation from the brief when given.
    if (resolved === 'rti_reply' && !/19\s*\(\s*1\s*\)/.test(bodyVal)) {
      const faaMatch = description.match(/(?:first appellate authority|FAA)\s*:\s*([^.;\n]+)/i);
      const faa = faaMatch ? faaMatch[1].trim() : '______ (First Appellate Authority)';
      bodyVal += `\n\nYou are entitled to file a first appeal under Section 19(1) of the Right to Information Act, 2005, within thirty (30) days from the receipt of this reply, before the First Appellate Authority, ${faa}.`;
    }
    // Subject (Defect 2): the AI subject for THIS brief wins; otherwise
    // synthesize from the brief. synthesizeSubject reuses the previous
    // subject only when the brief matches it — a stale subject from a
    // different topic is never carried over. Office/header fields keep
    // the preserve rule; subject (and recipient below) are the
    // documented exception because they are topic-dependent.
    // Subject copy guard (48cfd0b live failure): the old code took
    // ANY model subject, so a model subject identical to the
    // previous letter's survived even though the topic changed.
    // A copied subject for an unrelated brief is dropped and the
    // subject is synthesised fresh from the new brief instead. A
    // typed subject still wins downstream (client fullVal), and a
    // subject the new brief actually matches is kept.
    const modelSub = str(letterData.sub).trim();
    const subVal = (modelSub && valuesIdentical(modelSub, gt.sub)
      && !userEdited.has('sub') && !briefMatchesSubject(description, gt.sub))
      ? synthesizeSubject(resolved, description, '')
      : (modelSub || synthesizeSubject(resolved, description, gt.sub));
    // Recipient: same topic rule. If the topic changed and the model
    // merely copied the previous recipient, use the type fallback
    // instead of the stale recipient.
    // Job A3: in Full mode To follows the SAME replace rule as every
    // other AI-owned field (typed > model > preset > blank/fallback),
    // never a previous letter's value. The old code fell back to
    // gt.toD / gt.toA whenever the model returned nothing and the
    // topic had not changed — that is how "Branch Manager" from one
    // letter carried into the next Fully-AI letter. In Full mode a
    // missing model recipient becomes the type fallback (toD) or
    // blank (toA), unless the user typed it or a preset set it.
    // Body-Only mode keeps the old preserve rule exactly.
    // Copy-rejection guard (Defect 1): in Full mode, a model value
    // identical to the previous letter's recipient/address is only
    // kept if the new brief itself names that recipient (shares a
    // substantive token with it) or the user typed/preset it. This
    // closes the hole the topic gate left: the gate only rejected an
    // exact copy when the previous SUBJECT also changed, so a copied
    // recipient survived whenever the subject was empty or loosely
    // matched. A genuine follow-up to the same recipient is safe:
    // its brief names the recipient ("follow up with the manager"),
    // so the grounding check passes and the value is kept.
    const GROUND_STOPWORDS = new Set(['the', 'and', 'for', 'from', 'with', 'this', 'that', 'about', 'regarding', 'please', 'write', 'dear', 'sir', 'madam', 'respected', 'into', 'upon', 'under', 'over', 'your', 'yours', 'kindly', 'to', 'of', 'a', 'an', 'in', 'on', 'at', 'by', 'is', 'are', 'be']);
    const groundedInBrief = (value: string, brief: string): boolean => {
      const briefToks = new Set(tokensOf(brief).filter((t) => t.length >= 3 && !GROUND_STOPWORDS.has(t)));
      return tokensOf(value).filter((t) => t.length >= 3 && !GROUND_STOPWORDS.has(t)).some((t) => briefToks.has(t));
    };
    // Same stale-copy guard for the inline sn/sd/sh computations
    // below (they bypass pickHeader): when the sender changed, a
    // model value that copies the previous letter's value, or is
    // not grounded in the new brief, is dropped so the brief
    // sender / blank fills it.
    const staleModelVal = (ai: string | undefined, gtVal: string, field: string): boolean =>
      Boolean(ai) && staleGt(field) && (valuesIdentical(ai as string, gtVal) || !groundedInBrief(ai as string, description));
    const aiToDRaw = str(letterData.toD).trim();
    // Normalised (not byte) equality: a case/punctuation/whitespace
    // variant of the previous recipient is the same copy.
    const aiToD = (generationMode === 'full' && aiToDRaw && valuesIdentical(aiToDRaw, gt.toD)
      && !userEdited.has('toD') && !presetFields.has('toD') && !groundedInBrief(aiToDRaw, description))
      ? '' : aiToDRaw;
    const topicChanged = Boolean(gt.sub) && !briefMatchesSubject(description, gt.sub);
    // The recipient fallback is the previous letter's recipient
    // whenever one exists (inferRecipient returns ctx.toD first) —
    // so a new topic inherits the old recipient unless the guard
    // below replaces it: the Apex catalogue letter got the Chief
    // Minister as its To through this fallback even though the
    // aiToD guard had caught the model's copy. On a topic change
    // the fallback is blank (the user fills the To, or the model
    // supplies one grounded in the new brief); a follow-up on the
    // same topic keeps the previous recipient, which is correct.
    const recipientFallbackSafe = topicChanged ? '' : recipientFallback;
    const toDVal = generationMode === 'full'
      ? (userEdited.has('toD') ? gt.toD
        : (aiToD && !(topicChanged && (valuesIdentical(aiToD, gt.toD) || !groundedInBrief(aiToD, description))) ? aiToD
          : (presetFields.has('toD') && gt.toD ? gt.toD : recipientFallbackSafe)))
      : (aiToD && !(topicChanged && (valuesIdentical(aiToD, gt.toD) || !groundedInBrief(aiToD, description)))
        ? aiToD
        : topicChanged
          ? recipientFallbackSafe
          : aiToD || gt.toD || recipientFallbackSafe);
    // Recipient address follows the same topic rule as the recipient:
    // a changed topic never inherits the previous letter's address.
    const aiToARaw = str(letterData.toA).trim();
    const aiToA = (generationMode === 'full' && aiToARaw && valuesIdentical(aiToARaw, gt.toA)
      && !userEdited.has('toA') && !presetFields.has('toA') && !groundedInBrief(aiToARaw, description))
      ? '' : aiToARaw;
    const toAVal = generationMode === 'full'
      ? (userEdited.has('toA') ? gt.toA
        : (aiToA && !(topicChanged && (valuesIdentical(aiToA, gt.toA) || !groundedInBrief(aiToA, description))) ? aiToA
          : (presetFields.has('toA') && gt.toA ? gt.toA : '')))
      : (aiToA && !(topicChanged && (valuesIdentical(aiToA, gt.toA) || !groundedInBrief(aiToA, description)))
        ? aiToA
        : topicChanged
          ? ''
          : aiToA || gt.toA);
    // Recipient-address backstop (live 2026-11-27 retest): the model
    // put the whole recipient into toD and left toA empty, so
    // "Mantralay Mumbai" vanished from the letter entirely. When
    // neither the model nor the form gives an address, recover it
    // from the brief's own "to <recipient>" segment — lowest tier
    // only, never overwriting a model/form address.
    const toAValResolved = toAVal || extractRecipientFromBrief(description).toA || '';
    // Whether the recipient is a specific person/office (legal-notice
    // branch of salutation enforcement) as opposed to a group address.
    const GENERIC_RECIPIENTS = new Set([
      'all concerned', 'all department heads', 'all staff',
      'all readers', 'to whom it may concern',
    ]);
    const recipientIsSpecific = Boolean(toDVal)
      && !GENERIC_RECIPIENTS.has(toDVal.trim().toLowerCase())
      && !toDVal.includes('______');
    const salVal = enforceSal(cleanSal);
    const clsVal = enforceCls(cleanCls);
    // Enclosure contradiction (Defect 4, minor): an RTI reply that
    // withholds an item must not also list that same item as an
    // enclosure. Drop enclosure entries matching the withheld phrase
    // from the brief (e.g. "withhold file notings" drops an entry
    // containing "notings").
    let enclListVal: unknown[] = Array.isArray(letterData.enclList)
      ? (letterData.enclList as unknown[])
      : [];
    if (resolved === 'rti_reply') {
      const withholdMatch = description.match(/withhold(?:ing|ed)?\s+(?:the\s+)?([^.;\n]+)/i);
      if (withholdMatch) {
        const keywords = withholdMatch[1].toLowerCase().split(/[^a-z]+/)
          .filter((w) => w.length >= 4 && !['under', 'section', 'with', 'from'].includes(w));
        if (keywords.length) {
          enclListVal = enclListVal.filter((e) => {
            const t = String(e).toLowerCase();
            return !keywords.some((k) => t.includes(k));
          });
        }
      }
    }

    // Header-duplication normalisation (Full mode only; Body-Only
    // keeps ground truth exactly). The model is unreliable about
    // which header slot a sender phrase belongs in: one run put the
    // government name in dept (header printed it twice), another
    // put the bare designation in dept (it then printed twice under
    // the signature, next to the sd line). dept is a single field
    // used in BOTH the header and the signature block, so it must
    // differ from every other line it could duplicate: the heading
    // lines, the signatory designation, and the designation-only
    // part of sd. A duplicated dept is replaced with the
    // brief-derived office ("Office of the …") when one exists,
    // otherwise dropped — never left duplicating another line.
    // Devanagari-aware (live 2026-11-28): the old ASCII-only class
    // [^a-z0-9] stripped every Devanagari character, so ANY two
    // Marathi strings both normalised to "" and compared "equal".
    // That made the dept duplicates-check fire on every Marathi
    // letter and replace a correct Marathi dept with the English
    // briefSender.dept — the real reason the dept stayed English
    // through three prompt fixes. The shared guards already keep
    // U+0900–U+097F; this local copy now does the same.
    const normDup = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g, '');
    // Designation follows the same Full-mode replace rule as headers:
    // a typed designation wins, otherwise the model, otherwise the
    // brief sender, otherwise a preset value — never the previous
    // letter's designation.
    // Designation copy guard (same live failure): a model
    // designation identical to the previous letter's is dropped
    // unless typed, preset, or named in the brief.
    const modelSd = str(letterData.sd).trim();
    const sdCopy = generationMode === 'full' && modelSd && valuesIdentical(modelSd, gt.sd)
      && !userEdited.has('sd') && !presetFields.has('sd') && !guardsGroundedInBrief(modelSd, description);
    let sdVal = generationMode === 'full'
      ? (userEdited.has('sd') ? gt.sd : (sdCopy ? (briefSender.sd || (presetFields.has('sd') ? gt.sd : '')) : (modelSd || briefSender.sd || (presetFields.has('sd') ? gt.sd : ''))))
      : ((gt.sd && !staleGt('sd')) ? gt.sd : ((modelSd && !staleModelVal(modelSd, gt.sd, 'sd')) ? modelSd : (briefSender.sd || '')));
    const e1Val = pickHeader('e1', letterData.e1, gt.e1, false, briefSender.e1);
    const e2Val = pickHeader('e2', letterData.e2, gt.e2, false, briefSender.e2);
    const e3Val = pickHeader('e3', letterData.e3, gt.e3, false, briefSender.e3);
    const h1Val = pickHeader('h1', letterData.h1, gt.h1, false);
    const h2Val = pickHeader('h2', letterData.h2, gt.h2, false);
    const deptRaw = pickHeader('dept', letterData.dept, gt.dept, false, briefSender.dept);
    let deptVal = deptRaw;
    if (generationMode === 'full' && deptRaw) {
      const designationOnly = sdVal.split(',')[0].trim();
      const duplicates = [e1Val, e2Val, e3Val, h1Val, h2Val, sdVal, designationOnly, briefSender.e1 || '']
        .some((other) => other.trim() && normDup(deptRaw) === normDup(other));
      if (duplicates) {
        deptVal = (briefSender.dept
          && normDup(briefSender.dept) !== normDup(e1Val)
          && normDup(briefSender.dept) !== normDup(designationOnly))
          ? briefSender.dept
          : '';
      }
    }
    // Date-fragment guard, backstop to the extractSender guard: a dept
    // or designation that looks like a date is dropped, never
    // rendered as an official office. A value the user literally
    // typed is exempt — the guard targets model/brief-derived values.
    if (!userEdited.has('dept') && looksLikeDateFragment(deptVal)) deptVal = '';
    if (!userEdited.has('sd') && looksLikeDateFragment(sdVal)) sdVal = '';
    // Office/e1 dedup (live 2026-11-28): the header printed the
    // organisation twice — the heading and the office in the
    // address line ("Example Municipal Corporation" as a heading and
    // "Example Municipal Corporation Office" in the address line).
    // When the office is just a heading line's name (with an
    // optional trailing "Office"), the heading already names the
    // organisation, so the office line is dropped and the address
    // shows only city + PIN. It is checked against ALL heading
    // lines (e1/e2/e3), because the model puts the organisation
    // name in e1 on one run and e2 on the next — checking e1 alone
    // let the repeat through when the name landed in e2. A typed
    // office always survives.
    const ofcRaw = pickHeader('ofc', letterData.ofc, gt.ofc, false, briefSender.ofc);
    // Strip a trailing "office" in either script before comparing,
    // so a transliterated office ("बीड महानगरपालिका कार्यालय")
    // still dedups against its heading ("बीड महानगरपालिका").
    const ofcBase = ofcRaw.replace(/\s+(office|कार्यालय)$/i, '');
    const ofcVal = (!userEdited.has('ofc') && ofcRaw
      && [e1Val, e2Val, e3Val].some((h) => h && normDup(ofcBase) === normDup(h)))
      ? '' : ofcRaw;
    // Signatory name, file number, and reference follow the Full-mode
    // replace rule too (a previous letter's file number must not leak
    // into a new letter); the date is system-seeded today, so it is
    // always model-or-current, then localised for Hindi/Marathi.
    // Signatory copy guard (the live failure's core: the previous
    // letter's student signatory survived, and sn previously had
    // NO guard at all — any model value was taken). A model
    // signatory identical to the previous letter's is dropped
    // unless typed, preset, or named in the brief; a preset
    // signatory still survives as the lowest tier.
    const modelSn = str(letterData.sn).trim();
    const snCopy = generationMode === 'full' && modelSn && valuesIdentical(modelSn, gt.sn)
      && !userEdited.has('sn') && !presetFields.has('sn') && !guardsGroundedInBrief(modelSn, description);
    const snVal = generationMode === 'full'
      ? (userEdited.has('sn') ? gt.sn
        : (snCopy ? (briefSender.sn || (presetFields.has('sn') ? gt.sn : ''))
          : (modelSn && !isPlaceholderValue(modelSn) ? modelSn : (briefSender.sn || (presetFields.has('sn') ? gt.sn : '')))))
      : ((gt.sn && !staleGt('sn')) ? gt.sn : (((modelSn && !isPlaceholderValue(modelSn) && !staleModelVal(modelSn, gt.sn, 'sn')) ? modelSn : '') || briefSender.sn || ''));
    const shVal = generationMode === 'full'
      ? (userEdited.has('sh') ? gt.sh : str(letterData.sh))
      : (staleModelVal(str(letterData.sh), gt.sh, 'sh') ? '' : (str(letterData.sh) || (staleGt('sh') ? '' : gt.sh)));
    const fnoVal = generationMode === 'full'
      ? (userEdited.has('fno') ? gt.fno : str(letterData.fno))
      : (str(letterData.fno) || gt.fno);
    const refVal = generationMode === 'full'
      ? (userEdited.has('ref') ? gt.ref : str(letterData.ref))
      : (str(letterData.ref) || gt.ref);
    // Date: a model date wins; a date the user typed wins; otherwise
    // TODAY wins — never a stale date restored from an old draft
    // (live 2026-11-27 case: a 28 October draft date survived a
    // 27 November generation because the model returned no date and
    // the code fell back to the form's date). The brief's own date
    // (e.g. an event date) is the event's date, never the letter's.
    const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
    const dtVal = localiseDate(str(letterData.dt) || (userEdited.has('dt') ? gt.dt : todayStr), targetLang);
    // Ungrounded dept/designation guard (Defect 7): a model-supplied
    // dept/sd whose substantive words appear nowhere in the brief,
    // in typed fields, or in preset fields is dropped (or replaced
    // with the brief-derived sender office/designation where one
    // exists). Typed, preset, and brief-sender values are exempt —
    // the guard targets model inventions only ("Corporate Office",
    // "HR Department" for a product-launch brief naming neither).
    // TRADEOFF, documented: this also drops legitimate model
    // inferences whose words happen to appear nowhere in the brief /
    // typed / preset fields (e.g. inferring "Legal Department" from
    // an "advocate" brief that never says "legal"). That is the
    // intended price of the no-invention rule: a department the user
    // wants can be typed or preset, and then it survives. The
    // birthday sender case is unaffected — its dept/sd come from the
    // brief sender (or from a model value whose words ARE in the
    // brief), never from an ungrounded invention.
    {
      const allowed = new Set<string>(tokensOf(description));
      for (const f of new Set([...userEdited, ...presetFields])) {
        for (const t of tokensOf(gt[f] || '')) allowed.add(t);
      }
      const aiDept = str(letterData.dept).trim();
      const aiSd = str(letterData.sd).trim();
      if (!userEdited.has('dept') && aiDept && !isPlaceholderValue(aiDept) && deptVal === aiDept
        && isUngroundedValue(deptVal, allowed)) {
        deptVal = (briefSender.dept && normDup(briefSender.dept) !== normDup(e1Val)) ? briefSender.dept : '';
      }
      if (!userEdited.has('sd') && aiSd && sdVal === aiSd
        && isUngroundedValue(sdVal, allowed)) {
        sdVal = briefSender.sd || '';
      }
    }
    // sd is the designation only: the model pads it with the office
    // name and PIN ("Branch Postmaster, Example Branch Post
    // Office, 400001") — every word is in the brief, so the
    // ungrounded guard above cannot catch it. Cut at the office
    // name, and strip a trailing PIN. A user-typed sd is never
    // touched.
    if (!userEdited.has('sd') && sdVal) {
      const ofcCore = (briefSender.ofc || str(letterData.ofc).trim() || '').trim();
      if (ofcCore) {
        const idx = sdVal.toLowerCase().indexOf(ofcCore.toLowerCase());
        if (idx > 0) sdVal = sdVal.slice(0, idx).replace(/,\s*$/, '');
      }
      sdVal = sdVal.replace(/,?\s*\b\d{6}\b\s*$/, '');
    }
    // Duplicated closing (Defect 3): the paper always renders the
    // Closing field, so a body ending in a closing phrase printed
    // two closings (sidebar Fully-AI path). Strip trailing closing
    // lines/paragraphs from the body — and trailing signature lines,
    // which the paper also renders separately — in BOTH paths, for
    // all types. A closing inside the body is untouched.
    bodyVal = stripTrailingClosing(bodyVal, [snVal, sdVal]);

    // Recipient address, one part per line (live 2026-11-27 case):
    // the model returns "Mantralaya, Mumbai" as one comma-joined
    // line and both renderers only break on \n, so the whole
    // address printed on a single line. The prompt now asks for \n,
    // and this deterministic backstop splits a comma-joined address
    // into lines when the model still returns one line. A value
    // that already has newlines, or has only one part, is left
    // untouched. With three or more parts, the final line keeps
    // city + state/PIN together ("Mumbai, Maharashtra" stays one
    // line); with exactly two parts each part gets its own line.
    const multilineAddress = (v: string): string => {
      const t = (v || '').trim();
      if (!t || t.includes('\n')) return t;
      const parts = t.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length < 2) return t;
      if (parts.length === 2) return parts.join('\n');
      return [...parts.slice(0, -2), parts.slice(-2).join(', ')].join('\n');
    };
    const toAOut = multilineAddress(toAValResolved);

    const finalData = {
      ...letterData,
      detected_type: detected,
      letter_type: resolved,
      is_personal: protocol.isPersonal,
      h1: h1Val,
      h2: h2Val,
      e1: e1Val,
      e2: e2Val,
      e3: e3Val,
      dept: deptVal,
      divn: pickHeader('divn', letterData.divn, gt.divn, false),
      ofc: ofcVal,
      city: pickHeader('city', letterData.city, gt.city, false, briefSender.city),
      pin: pickHeader('pin', letterData.pin, gt.pin, false, briefSender.pin),
      ph: pickHeader('ph', letterData.ph, gt.ph, true),
      em: pickHeader('em', letterData.em, gt.em, true),
      wb: pickHeader('wb', letterData.wb, gt.wb, false),
      sp: pickHeader('sp', letterData.sp, gt.sp, true),
      sc: pickHeader('sc', letterData.sc, gt.sc, false),
      dt: dtVal,
      enrolmentNo: pickHeader('enrolmentNo', letterData.enrolmentNo, gt.enrolmentNo, false),
      sub: subVal,
      sal: salVal,
      cls: clsVal,
      sn: snVal,
      // Designation (sdVal, computed above): in Full mode a typed
      // designation wins, otherwise the model, otherwise the brief
      // sender — so the sidebar Full path and the chat-modal Full
      // path agree, instead of the modal filling a designation the
      // sidebar left blank. Dept normalisation above compares dept
      // against sdVal, and the date-fragment guard has already
      // dropped any date-like designation.
      sd: sdVal,
      sh: shVal,
      toD: localiseRecipient(toDVal, targetLang),
      toA: toAOut,
      fno: fnoVal,
      ref: refVal,
      body: bodyVal,
      encl: enclListVal.length
        ? enclListVal.join(', ')
        : Array.isArray(letterData.enclList)
          ? '' // List existed but was filtered (e.g. withheld item) — do not resurrect it via the string field.
          : (str(letterData.encl) || ''),
      copy_to: Array.isArray(letterData.copyList) ? (letterData.copyList as unknown[]) : (letterData.copy_to || []),
    };

    const missingFields = computeMissingFields({
      type: resolved,
      toD: finalData.toD,
      sn: finalData.sn,
      sd: finalData.sd,
      sal: finalData.sal,
      body: finalData.body,
      brief: description,
    });

    return NextResponse.json({
      success: true,
      data: { ...finalData, missing_fields: missingFields },
      // Model names are server-side detail; clients get a generic label.
      model: resultModel === 'offline-template' ? 'offline-template' : 'Swalekhani AI',
      missing_fields: missingFields,
      detected_type: detected,
      letter_type: resolved,
      // Audit L8: the client stores the language the letter was
      // actually generated in, so the paper and PDF use it for
      // labels/fonts instead of guessing from text markers.
      language: targetLang,
    });
  } catch (error) {
    // Provider/model detail stays in server logs only.
    console.error('Letter generation error:', error);
    return NextResponse.json(
      { error: 'The AI service is temporarily unavailable. Please try again.' },
      { status: 500 }
    );
  }
}
