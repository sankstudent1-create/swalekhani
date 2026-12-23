/** Structured plan-upgrade requests (overhaul 2026-12-20).
 *
 *  Before: an upgrade was a support ticket and the requested plan was
 *  guessed from free text by regex — a bug ticket saying "problem"
 *  matched "pro", and "Request Free upgrade" from Business approved
 *  into Pro. Now the request is encoded in the ticket category:
 *    plan-upgrade:<planId>:<months>   e.g. plan-upgrade:pro:12
 *  Legacy tickets (category 'plan', subject 'Upgrade request: Pro
 *  plan') are still recognised exactly, nothing else is guessed. */

export const PLAN_RANK: Record<string, number> = { free: 0, pro: 1, business: 2, multi_branch: 3, custom: 4 };

export function planUpgradeCategory(planId: string, months: number): string {
  return `plan-upgrade:${planId}:${months}`;
}

export interface PlanRequestInfo {
  planId: string;
  months: number | null;
}

export function parsePlanRequest(ticket: {
  category?: string | null;
  subject?: string | null;
}): PlanRequestInfo | null {
  const cat = String(ticket.category ?? '');
  const m = cat.match(/^plan-upgrade:(pro|business|multi_branch):(\d{1,2})$/);
  if (m) return { planId: m[1], months: Number(m[2]) };
  // Legacy exact format written by the old Plan page.
  if (cat === 'plan') {
    const s = String(ticket.subject ?? '').match(/^Upgrade request: (Pro|Business) plan$/);
    if (s) return { planId: s[1].toLowerCase(), months: null };
  }
  return null;
}

export function isPlanRequest(ticket: { category?: string | null; subject?: string | null }): boolean {
  return parsePlanRequest(ticket) !== null;
}
