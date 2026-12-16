/**
 * POST /api/dashboard/login-log — record a dashboard login with IP,
 * device/browser/OS and Vercel geo headers, for Super Admin activity
 * analysis. Called once per browser session by the dashboard layout.
 * Falls back to the old (user_id, event) insert until the activity
 * migration (supabase/super-admin-activity-schema.sql) is run.
 */
import { requireDashboardUser } from '@/lib/dashboard/server';
import { getSupabaseServer } from '@/lib/supabase-server';
import { insertLoginLog } from '@/lib/dashboard/request-meta';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { userId } = await requireDashboardUser(req);
    await insertLoginLog(getSupabaseServer(), userId, 'login', req);
    return Response.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error';
    return Response.json({ error: msg }, { status: msg === 'UNAUTHORIZED' ? 401 : 400 });
  }
}
