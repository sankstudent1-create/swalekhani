/** AI data analysis for campaigns: given columns + a sample of rows,
 *  Groq returns plain-language insights and structured filter
 *  suggestions the UI can apply in one tap. Suggestions are validated
 *  against the real columns before returning. Human approves — AI
 *  never sends anything itself. */
import { requireDashboardUser, apiError } from '@/lib/dashboard/server';
import { rateLimit } from '@/lib/security/rate-limit';

export const maxDuration = 60;

// Same fallback chain as the working AI-write routes
// (generate-letter / edit-letter). The shorter chain here died with
// "AI service error (404)" on 13 Dec 2026 while AI write kept working
// through its extra fallbacks.
const MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.6-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];
const OPS = ['eq', 'neq', 'contains', 'gt', 'lt', 'empty', 'notempty', 'birthday_today'];

interface Column {
  key: string;
  label: string;
  type: string;
}

export async function POST(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    if (!rateLimit(`ai-analyze:${userId}`, 30, 60 * 60 * 1000)) {
      throw new Error('Too many AI analyses in the last hour. Please wait a little and try again.');
    }
    const b = (await req.json()) as {
      columns?: Column[];
      rows?: Record<string, string>[];
      rowCount?: number;
      question?: string;
      profile?: { organisation?: string; name?: string; designation?: string } | null;
    };
    const columns = (b.columns || []).slice(0, 60);
    const rows = (b.rows || []).slice(0, 40);
    if (
      JSON.stringify(rows).length > 30_000 ||
      (b.question || '').length > 1000 ||
      columns.some((c) => String(c.key).length > 80 || String(c.label).length > 120)
    ) {
      throw new Error('That analysis request is too large. Please try a smaller database sample.');
    }
    if (!columns.length || !rows.length) throw new Error('Attach a database with people first.');
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('AI analysis is not available right now. Please try again later.');

    const prompt = [
      'You analyse a people database for a letter campaign tool (bank, school, business use).',
      b.profile?.organisation
        ? `Sender profile: ${b.profile.organisation}${b.profile.designation ? ` (sender ${b.profile.name || ''}, ${b.profile.designation})` : ''}. These people are this organisation's customers/members. Judge groups accordingly: defaulters vs fully-paid vs high-value (HNI) customers, overdue risk, who should get reminder vs appreciation letters.`
        : '',
      'Also flag data problems in insights: missing email/phone/address/DOB, duplicate emails, invalid values — tell the user which records to keep complete.',
      `Columns: ${columns.map((c) => `${c.key} (${c.label}, ${c.type})`).join(', ')}`,
      `Total people: ${b.rowCount ?? rows.length}. Sample rows (JSON):`,
      JSON.stringify(rows).slice(0, 6000),
      b.question ? `User question: ${b.question}` : '',
      '',
      'Reply with ONLY valid JSON, no markdown fences:',
      '{"insights":["short factual insight about this data", "..."],',
      ' "suggestions":[{"label":"Only male candidates","column":"gender","op":"eq","value":"male","reason":"why this group matters"}]}',
      `Rules: op must be one of ${OPS.join(', ')}. column must be an exact column key above.`,
      'value is a string (empty for empty/notempty/birthday_today). Give 3-5 insights and 3-6 suggestions.',
      'Think like an officer: defaulters/overdue amounts, due dates passed, missing email/phone,',
      'birthdays today, city/gender groups, high-value customers. Never invent columns or values',
      'that do not appear in the sample. Amounts in Indian format.',
    ]
      .filter(Boolean)
      .join('\n');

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
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 1400,
            temperature: 0.3,
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) {
          // Server log only — names the failing model so a future
          // 404 is diagnosable; the user still sees the plain error.
          console.error(`ai-analyze: model ${model} failed with ${res.status}`);
          throw new Error('AI analysis is temporarily unavailable. Please try again.');
        }
        const data = await res.json();
        content = data.choices?.[0]?.message?.content || '';
        // Only accept content that parses as the required JSON;
        // otherwise fall through to the next model automatically.
        const t = content.replace(/```json|```/g, '').trim();
        try {
          JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
          break;
        } catch {
          lastError = new Error('AI returned an unreadable analysis. Please try again.');
          content = '';
        }
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('AI failed.');
      }
    }
    if (!content) throw lastError || new Error('AI analysis failed. Please try again.');

    const jsonText = content.replace(/```json|```/g, '').trim();
    const start = jsonText.indexOf('{');
    const end = jsonText.lastIndexOf('}');
    let parsed: { insights?: unknown; suggestions?: unknown } = {};
    try {
      parsed = JSON.parse(jsonText.slice(start, end + 1));
    } catch {
      throw new Error('AI returned an unreadable analysis. Please try again.');
    }
    const keys = new Set(columns.map((c) => c.key));
    const insights = Array.isArray(parsed.insights)
      ? parsed.insights.filter((i): i is string => typeof i === 'string').slice(0, 5)
      : [];
    const suggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
      .filter(
        (s): s is { label: string; column: string; op: string; value?: unknown; reason?: unknown } =>
          !!s &&
          typeof s === 'object' &&
          keys.has((s as { column?: string }).column || '') &&
          OPS.includes((s as { op?: string }).op || '')
      )
      .slice(0, 6)
      .map((s) => ({
        label: String(s.label || 'Suggested filter').slice(0, 90),
        reason: String(s.reason || '').slice(0, 200),
        filter: { column: s.column, op: s.op, value: String(s.value ?? '') },
      }));
    return Response.json({ insights, suggestions });
  } catch (err) {
    return apiError(err);
  }
}
