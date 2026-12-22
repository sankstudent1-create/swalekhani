/** AI writing for Public Notices / Press Releases. Signed-in
 *  dashboard users only (same auth as campaigns AI). Generates or
 *  improves title+body in the selected language/category.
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
    const kind = b.type === 'press' ? 'press release' : 'public notice';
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
      kind === 'press release'
        ? 'Press style: headline of 8-15 words, one-line sub-headline in "subject", lead paragraph answers who/what/when/where/why (dateline is added by the layout, do not repeat it), then details in inverted-pyramid order. Put a quote ONLY if the brief gives one, in "quote" with the named person in "quote_by"; otherwise leave both empty. "boilerplate" is a 2-3 line About-the-organisation paragraph using only given facts, else empty. Do not add FOR IMMEDIATE RELEASE, media contact or ### — the layout adds them.'
        : 'Notice style: clear subject line in "subject", legal basis or "whereas" recital only where relevant (auction/tender), who it applies to, what to do, action/deadline/venue/EMD/reserve price where relevant, terms and conditions, where to contact. Respectful official tone. Leave "quote", "quote_by" and "boilerplate" empty.',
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
