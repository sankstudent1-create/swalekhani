/**
 * GET /api/me/is-admin — should the dashboard sidebar show the
 * Super Admin item for the signed-in user?
 *
 * Visibility only: the real gate stays in /api/super-admin, which
 * re-checks on every action. Uses the exact same check
 * (src/lib/dashboard/super-admin.ts): ADMIN_EMAILS allowlist +
 * confirmed email + optional SUPER_ADMIN_USER_IDS.
 *
 * Fail closed and leak nothing: unauthenticated, banned, or any
 * error all answer { isAdmin: false } with 200, so the client
 * simply keeps the item hidden.
 */
import { requireDashboardUser } from '@/lib/dashboard/server';
import { isSuperAdminUser } from '@/lib/dashboard/super-admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const user = await requireDashboardUser(req);
    return Response.json({ isAdmin: isSuperAdminUser(user) });
  } catch {
    return Response.json({ isAdmin: false });
  }
}
