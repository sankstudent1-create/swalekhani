/**
 * Super Admin API — manage all Creative Director users.
 * Gated to Sanket's admin emails; service-role reads across users.
 */
import { requireDashboardUser } from '@/lib/dashboard/server';
import { getSupabaseServer } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

const ADMIN_EMAILS = new Set([
  'admin@swt.com',
  'advsanket01@gmail.com',
  'teamsanketwanve@gmail.com',
  'sanketwanveinfosystems@gmail.com',
]);

async function requireAdmin(req: Request) {
  const { email } = await requireDashboardUser(req);
  if (!ADMIN_EMAILS.has(email.toLowerCase())) throw new Error('FORBIDDEN');
  return email;
}

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
    const db = getSupabaseServer();
    const [profiles, campaigns, databases, tickets, emails, usage, logins, templates, commProfiles] =
      await Promise.all([
        db.from('cd_profiles').select('*').order('created_at', { ascending: false }).limit(500),
        db.from('cd_campaigns').select('id,user_id,name,subject,status,created_at,updated_at').order('updated_at', { ascending: false }).limit(200),
        db.from('cd_databases').select('id,user_id,name,row_count,source,created_at').order('created_at', { ascending: false }).limit(200),
        db.from('cd_support_tickets').select('*').order('created_at', { ascending: false }).limit(200),
        db.from('cd_email_sends').select('id,user_id,to_email:recipient_email,to_name:recipient_name,subject,status,error,created_at').order('created_at', { ascending: false }).limit(300),
        db.from('cd_usage_events').select('id,user_id,event_type:kind,count,created_at').order('created_at', { ascending: false }).limit(1000),
        db.from('cd_login_logs').select('id,user_id,event,created_at').order('created_at', { ascending: false }).limit(200),
        db.from('cd_templates').select('id,owner_id,name,category,lang,created_at').order('created_at', { ascending: false }).limit(200),
        db.from('cd_communication_profiles').select('id,user_id,organisation,name,is_default,created_at').limit(500),
      ]);
    const { data: authList } = await db.auth.admin.listUsers({ perPage: 500 });
    const authUsers = (authList?.users ?? []).map((u) => ({
      id: u.id,
      email: u.email || '',
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at || null,
    }));
    return Response.json({
      profiles: profiles.data ?? [],
      campaigns: campaigns.data ?? [],
      databases: databases.data ?? [],
      tickets: tickets.data ?? [],
      emails: emails.data ?? [],
      usage: usage.data ?? [],
      logins: logins.data ?? [],
      templates: templates.data ?? [],
      commProfiles: commProfiles.data ?? [],
      authUsers,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error';
    return Response.json(
      { error: msg === 'FORBIDDEN' ? 'This panel is only for the Swinfosystems admin.' : msg },
      { status: msg === 'UNAUTHORIZED' ? 401 : msg === 'FORBIDDEN' ? 403 : 400 }
    );
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(req);
    const body = (await req.json()) as {
      action?: string;
      userId?: string;
      plan?: string;
      ticketId?: string;
      status?: string;
    };
    const db = getSupabaseServer();
    if (body.action === 'set-plan' && body.userId && body.plan) {
      if (!['free', 'pro', 'business'].includes(body.plan)) throw new Error('Invalid plan');
      const { error } = await db
        .from('cd_profiles')
        .update({ plan: body.plan })
        .eq('id', body.userId);
      if (error) throw error;
      return Response.json({ ok: true, message: `Plan changed to ${body.plan}.` });
    }
    if (body.action === 'ticket-status' && body.ticketId && body.status) {
      if (!['open', 'approved', 'rejected', 'closed'].includes(body.status))
        throw new Error('Invalid status');
      const { data: ticket, error } = await db
        .from('cd_support_tickets')
        .update({ status: body.status })
        .eq('id', body.ticketId)
        .select('*')
        .single();
      if (error) throw error;
      // Approving a plan-upgrade ticket upgrades the user automatically.
      let upgraded = '';
      if (
        body.status === 'approved' &&
        ticket &&
        /upgrade|plan/i.test(`${ticket.category} ${ticket.subject} ${ticket.message}`)
      ) {
        const plan = /business/i.test(`${ticket.subject} ${ticket.message}`) ? 'business' : 'pro';
        await db.from('cd_profiles').update({ plan }).eq('id', ticket.user_id);
        upgraded = ` User upgraded to ${plan}.`;
      }
      return Response.json({ ok: true, message: `Ticket ${body.status}.${upgraded}` });
    }
    throw new Error('Unknown action');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error';
    return Response.json({ error: msg }, { status: msg === 'FORBIDDEN' ? 403 : 400 });
  }
}
