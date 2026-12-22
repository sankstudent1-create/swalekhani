/** AI writing for the six publication types (public notice, press
 *  release, advisory, statement, circular, announcement). Signed-in
 *  dashboard users only (same auth as campaigns AI). Each type gets
 *  its official structure (bank / MEA patterns); generates,
 *  improves or translates title+subject+body.
 *  Never invents facts: unknown details become ______ blanks. */
import { requireDashboardUser, apiError } from '@/lib/dashboard/server';
import { rateLimit } from '@/lib/security/rate-limit';

export const maxDuration = 60;

const MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.6-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];

type AiNoticeType =
  'notice' | 'press' | 'advisory' | 'statement' | 'circular' | 'announcement';

const KIND_NAMES: Record<AiNoticeType, string> = {
  notice: 'public notice', press: 'press release', advisory: 'advisory',
  statement: 'official statement', circular: 'circular',
  announcement: 'announcement',
};

/** Per-type structure. The layout (NoticeSheet) adds letterhead,
 *  heading, number/date/place, signatory and contact block — the
 *  model writes only title, subject and body (plus quote/boilerplate
 *  where the type uses them), so it must not repeat that chrome. */
const STRUCTURE: Record<AiNoticeType, string> = {
  notice:
    'Notice style (Indian bank public notice): clear subject line in "subject", legal basis or "whereas" recital only where relevant (auction/tender), who it applies to, what to do, action/deadline/venue/EMD/reserve price where relevant, terms and conditions as - list points, where to contact. Respectful official tone. Leave "quote", "quote_by" and "boilerplate" empty.',
  press:
    'Press style (bank press release): headline of 8-15 words, one-line sub-headline in "subject", lead paragraph answers who/what/when/where/why (dateline is added by the layout, do not repeat it), then details in inverted-pyramid order. Put a quote ONLY if the brief gives one, in "quote" with the named person in "quote_by"; otherwise leave both empty. "boilerplate" is a 2-3 line About-the-organisation paragraph using only given facts, else empty. Do not add FOR IMMEDIATE RELEASE, media contact or ### — the layout adds them.',
  advisory:
    'Advisory style (bank / MEA advisory): subject in "subject" says who it applies to. IMPORTANT RENDERING RULE: the layout auto-numbers every body line as a numbered point (headings stay unnumbered and restart the numbering), so write ONE instruction per line and NEVER write your own numbers or "- " bullets. Structure: a "## What to do" heading, then one clear instruction per line in order; a "## Please do not" heading with one point per line only if the brief supports it; one line stating the period the advisory applies to (given date or ______); finally a "## For help, contact" heading with contact lines ONLY from given details, otherwise "**Helpline:** ______" and "**Email:** ______" blank lines — never invent a number. No introductory paragraph (it would become point 1). Clear, reassuring, non-alarmist tone; no blame. Leave "quote", "quote_by" and "boilerplate" empty.',
  statement:
    'Statement style (MEA official statement): subject in "subject" is a one-line summary of the position. First paragraph states the organisation\'s position plainly and completely, so it can be quoted alone. Then the verified facts in chronological order, what the organisation is doing about it, and the next step or assurance. Measured, dignified tone: no blame, no speculation, no comment on matters not in the brief, no legal conclusions. A quote only if the brief gives one ("quote" + named person in "quote_by"); "boilerplate" only from given facts, else empty. Do not add a release line or contact block — the layout adds them.',
  circular:
    'Circular style (bank head-office circular): short title, subject in "subject" naming the change and who must act. Body MUST start with two lines: "**To:** ______" (all branches / departments / members — use the brief\'s audience, else ______ blank) and "**Effective from:** ______" (given date, else ______). Then a brief background paragraph, the instructions as NUMBERED points "- **1.** ...", "- **2.** ..." in order of action, who must do what by when, and what happens to the previous practice/form. Mention a previous circular being superseded ONLY if the brief gives its reference. Formal internal tone, no marketing language. End with one line naming the issuing office/department to contact for clarification (given, else ______). Leave "quote", "quote_by" and "boilerplate" empty.',
  announcement:
    'Announcement style: benefit-first headline of 8-15 words, one-line sub-headline in "subject". First paragraph: what is new, for whom, from when. Then "## Who can avail" / eligibility, "## How to avail" with simple steps as - list points, timings/venue/last date where given (else ______). Warm, clear tone — no hype, no superlatives, and never invent rates, offers, discounts or benefits not in the brief. End with where to contact (given details, else ______). Leave "quote", "quote_by" and "boilerplate" empty.',
};

const LANG_NAMES: Record<string, string> = {
  en: 'English', hi: 'Hindi (हिंदी, Devanagari)', mr: 'Marathi (मराठी, Devanagari)',
  gu: 'Gujarati', bn: 'Bengali', ta: 'Tamil', te: 'Telugu',
  kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi',
};

export async function POST(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    if (!rateLimit(`notice-ai:${userId}`, 40, 60 * 60 * 1000)) {
      throw new Error('Too many AI requests in the last hour. Please wait a little and try again.');
    }
    const b = (await req.json()) as {
      prompt?: string; mode?: string; type?: string; category?: string;
      lang?: string; targetLang?: string; organisation?: string;
      title?: string; subject?: string; body?: string; date?: string;
    };
    const prompt = String(b.prompt || '').slice(0, 2000).trim();
    const title = String(b.title || '').slice(0, 300).trim();
    const subject = String(b.subject || '').slice(0, 400).trim();
    const body = String(b.body || '').slice(0, 8000).trim();
    const mode = b.mode === 'improve' ? 'improve'
      : b.mode === 'translate' ? 'translate' : 'generate';
    if (mode === 'translate' && !body && !title) {
      throw new Error('Write the notice in one language first, then translate it.');
    }
    if (!prompt && !body && !title) {
      throw new Error('Tell AI what the notice is about, or write a rough draft first.');
    }
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('AI writing is not available right now. Please try again later.');
    const type: AiNoticeType =
      (Object.keys(KIND_NAMES) as AiNoticeType[]).includes(b.type as AiNoticeType)
        ? (b.type as AiNoticeType) : 'notice';
    const kind = KIND_NAMES[type];
    const lang = LANG_NAMES[String(b.lang || 'en')] || 'English';
    const targetLang = LANG_NAMES[String(b.targetLang || 'en')] || 'English';

    const instruction = mode === 'translate' ? [
      `You translate ${kind}s for Indian cooperative banks, credit societies, schools and businesses.`,
      `Translate the title, subject and body below from ${lang} into ${targetLang}, ENTIRELY in ${targetLang} (proper names, numbers, dates, amounts, phone numbers and ______ blanks stay exactly as they are).`,
      'Faithful translation only: do not add, remove or change any fact. Keep the same light markdown (## heading, **bold**, - list points) and paragraph breaks.',
      '',
      title ? `Title: ${title}` : '',
      subject ? `Subject: ${subject}` : '',
      body ? `Body:\n${body}` : '',
      '',
      'Reply with ONLY valid JSON, no markdown fences:',
      '{"title":"translated title","subject":"translated subject","body":"translated body with \\n\\n between paragraphs"}',
    ].filter(Boolean).join('\n') : [
      `You write ${kind}s for Indian cooperative banks, credit societies, schools and businesses.`,
      `Write ENTIRELY in ${lang}. Category: ${String(b.category || 'General').slice(0, 60)}.`,
      b.organisation ? `Organisation: ${String(b.organisation).slice(0, 160)}.` : '',
      b.date ? `Notice date: ${String(b.date).slice(0, 20)}.` : '',
      mode === 'improve'
        ? 'Improve and expand the rough draft below into a clear, formal, publish-ready text. Keep every fact, date, amount and name exactly as given.'
        : 'Write a complete, formal, publish-ready text from the brief below.',
      'NEVER invent names, dates, amounts, account numbers, venues or phone numbers. Use ______ for unknown details.',
      'Format body with light markdown only: ## heading, **bold**, - list points. Short paragraphs.',
      STRUCTURE[type],
      'Do not repeat the organisation letterhead, document heading (PUBLIC NOTICE / ADVISORY / etc.), notice number, date, place or signatory block in the body — the layout adds all of them.',
      '',
      prompt ? `Brief from user: ${prompt}` : '',
      title ? `Current title: ${title}` : '',
      subject ? `Current subject: ${subject}` : '',
      body ? `Current draft:\n${body}` : '',
      '',
      'Reply with ONLY valid JSON, no markdown fences:',
      '{"title":"clear title in the same language","subject":"subject line or sub-headline","body":"full text with \\n\\n between paragraphs","quote":"","quote_by":"","boilerplate":""}',
    ].filter(Boolean).join('\n');

    let content = '';
    let lastError: Error | null = null;
    for (const model of MODELS) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 35_000);
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: instruction }],
            max_tokens: 1800,
            temperature: 0.4,
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) {
          console.error(`notice-ai: model ${model} failed with ${res.status}`);
          throw new Error('AI writing is temporarily unavailable. Please try again.');
        }
        const data = await res.json();
        content = data.choices?.[0]?.message?.content || '';
        const t = content.replace(/```json|```/g, '').trim();
        try {
          JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
          break;
        } catch {
          lastError = new Error('AI returned unreadable text. Please try again.');
          content = '';
        }
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('AI failed.');
      }
    }
    if (!content) throw lastError || new Error('AI writing failed. Please try again.');
    const t = content.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) as {
      title?: unknown; subject?: unknown; body?: unknown;
      quote?: unknown; quote_by?: unknown; boilerplate?: unknown;
    };
    const outTitle = String(parsed.title || '').trim().slice(0, 300);
    const outBody = String(parsed.body || '').trim().slice(0, 12000);
    if (!outBody && !outTitle) throw new Error('AI returned empty text. Please try again.');
    return Response.json({
      title: outTitle,
      subject: String(parsed.subject || '').trim().slice(0, 400),
      body: outBody,
      quote: String(parsed.quote || '').trim().slice(0, 800),
      quoteBy: String(parsed.quote_by || '').trim().slice(0, 200),
      boilerplate: String(parsed.boilerplate || '').trim().slice(0, 1200),
    });
  } catch (err) {
    return apiError(err);
  }
}
