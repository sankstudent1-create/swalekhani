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
      lang?: string; organisation?: string; title?: string; body?: string; date?: string;
    };
    const prompt = String(b.prompt || '').slice(0, 2000).trim();
    const title = String(b.title || '').slice(0, 300).trim();
    const body = String(b.body || '').slice(0, 8000).trim();
    if (!prompt && !body && !title) {
      throw new Error('Tell AI what the notice is about, or write a rough draft first.');
    }
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('AI writing is not available right now. Please try again later.');
    const kind = b.type === 'press' ? 'press release' : 'public notice';
    const lang = LANG_NAMES[String(b.lang || 'en')] || 'English';
    const mode = b.mode === 'improve' ? 'improve' : 'generate';

    const instruction = [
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
        ? 'Press style: strong headline, first paragraph answers what/when/where, quote placeholder only if brief gives one, end with contact line placeholder.'
        : 'Notice style: clear subject heading, who it applies to, what to do, last date, where to contact. Respectful official tone.',
      '',
      prompt ? `Brief from user: ${prompt}` : '',
      title ? `Current title: ${title}` : '',
      body ? `Current draft:\n${body}` : '',
      '',
      'Reply with ONLY valid JSON, no markdown fences:',
      '{"title":"clear title in the same language","body":"full text with \\n\\n between paragraphs"}',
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
      title?: unknown; body?: unknown;
    };
    const outTitle = String(parsed.title || '').trim().slice(0, 300);
    const outBody = String(parsed.body || '').trim().slice(0, 12000);
    if (!outBody) throw new Error('AI returned empty text. Please try again.');
    return Response.json({ title: outTitle, body: outBody });
  } catch (err) {
    return apiError(err);
  }
}
