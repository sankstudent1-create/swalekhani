/**
 * Super Admin API — manage all Creative Director users + linked site data.
 * Gated to Sanket's admin emails on EVERY action; service-role reads
 * across users. Destructive/edit actions are audit-logged into
 * cd_login_logs (event "superadmin:…") with the admin's IP/device.
 */
import { requireDashboardUser } from '@/lib/dashboard/server';
import { getSupabaseServer } from '@/lib/supabase-server';
import { insertLoginLog } from '@/lib/dashboard/request-meta';

export const dynamic = 'force-dynamic';

const ADMIN_EMAILS = new Set([
  'admin@swt.com',
  'advsanket01@gmail.com',
  'teamsanketwanve@gmail.com',
  'sanketwanveinfosystems@gmail.com',
]);

async function requireAdmin(req: Request) {
  const { email, userId } = await requireDashboardUser(req);
  if (!ADMIN_EMAILS.has(email.toLowerCase())) throw new Error('FORBIDDEN');
  return { email, userId };
}

type Db = ReturnType<typeof getSupabaseServer>;

async function audit(db: Db, adminId: string, req: Request, what: string) {
  await insertLoginLog(db, adminId, `superadmin:${what}`.slice(0, 180), req);
}

/** Optional table read that never breaks the whole payload. */
async function optionalRows(
  run: () => PromiseLike<{ data: Record<string, unknown>[] | null; error: unknown }>
): Promise<Record<string, unknown>[]> {
  try {
    const { data, error } = await run();
    return error ? [] : data ?? [];
  } catch {
    return [];
  }
}

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
    const db = getSupabaseServer();
    const [profiles, campaigns, databases, tickets, emails, usage, logins, templates, commProfiles] =
      await Promise.all([
        db.from('cd_profiles').select('*').order('created_at', { ascending: false }).limit(500),
        db.from('cd_campaigns')
          .select('id,user_id,name,subject,status,recipient_count,comm_profile_id,database_id,created_at,updated_at')
          .order('updated_at', { ascending: false }).limit(300),
        db.from('cd_databases').select('id,user_id,name,row_count,source,created_at,updated_at')
          .order('created_at', { ascending: false }).limit(300),
        db.from('cd_support_tickets').select('*').order('created_at', { ascending: false }).limit(300),
        db.from('cd_email_sends')
          .select('id,user_id,campaign_id,to_email:recipient_email,to_name:recipient_name,subject,status,error,created_at')
          .order('created_at', { ascending: false }).limit(1000),
        db.from('cd_usage_events').select('id,user_id,event_type:kind,count,created_at')
          .order('created_at', { ascending: false }).limit(1000),
        // select('*') so IP/device/geo columns flow through once the
        // activity migration has been run; harmless before it.
        db.from('cd_login_logs').select('*').order('created_at', { ascending: false }).limit(500),
        db.from('cd_templates').select('id,owner_id,name,category,lang,created_at,updated_at')
          .order('created_at', { ascending: false }).limit(300),
        db.from('cd_communication_profiles')
          .select('id,user_id,name,organisation,designation,email,phone,is_default,created_at')
          .limit(500),
      ]);
    const { data: authList } = await db.auth.admin.listUsers({ perPage: 500 });
    const authUsers = (authList?.users ?? []).map((u) => ({
      id: u.id,
      email: u.email || '',
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at || null,
      email_confirmed_at: u.email_confirmed_at || null,
      banned_until: (u as { banned_until?: string | null }).banned_until || null,
      provider: (u.app_metadata?.provider as string) || 'email',
    }));

    // Linked site data (same Supabase). Optional: missing tables or
    // columns return [] instead of failing the whole panel. Push
    // endpoint/key material is never sent to the browser.
    const [newsletterRaw, pushRaw, peopleNotes, smtpMeta] = await Promise.all([
      optionalRows(() =>
        db.from('swalekhani_newsletter').select('*').order('created_at', { ascending: false }).limit(500)
      ),
      optionalRows(() =>
        db.from('swalekhani_push_subscriptions').select('*').order('created_at', { ascending: false }).limit(500)
      ),
      optionalRows(() =>
        db.from('cd_people_notes').select('id,user_id,database_id,person_name,created_at')
          .order('created_at', { ascending: false }).limit(200)
      ),
      optionalRows(() =>
        db.from('cd_smtp_credentials')
          .select('id,user_id,name,from_name,from_email,host,is_default,last_tested_at,last_test_ok,created_at')
          .limit(300)
      ),
    ]);
    const newsletter = newsletterRaw.map((r) => ({
      email: String(r.email || ''),
      status: String(r.status || 'subscribed'),
      source: String(r.source || ''),
      created_at: r.created_at ?? null,
    }));
    const pushSubscriptions = pushRaw.map((r) => ({
      created_at: r.created_at ?? null,
      user_agent: String(r.user_agent || ''),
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
      newsletter,
      pushSubscriptions,
      peopleNotes,
      smtpMeta,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error';
    return Response.json(
      { error: msg === 'FORBIDDEN' ? 'This panel is only for the Swinfosystems admin.' : msg },
      { status: msg === 'UNAUTHORIZED' ? 401 : msg === 'FORBIDDEN' ? 403 : 400 }
    );
  }
}

/* Tables a superadmin may delete rows from, with the label used in
   messages/audit. FK behaviour (schema): campaigns keep email-send
   history (campaign_id → set null); deleting a database cascades its
   people-notes and nulls campaign database_id; comm-profile delete
   nulls campaign comm_profile_id. No orphan rows are left behind. */
const DELETABLE: Record<string, string> = {
  cd_databases: 'database',
  cd_campaigns: 'campaign',
  cd_support_tickets: 'ticket',
  cd_templates: 'template',
  cd_communication_profiles: 'sender profile',
};

/* Editable fields per table (whitelist — nothing else can be written). */
const EDITABLE: Record<string, string[]> = {
  cd_databases: ['name'],
  cd_campaigns: ['name', 'subject', 'status'],
  cd_templates: ['name', 'category', 'lang'],
  cd_communication_profiles: ['name', 'organisation', 'designation', 'email', 'phone'],
  cd_support_tickets: ['status', 'admin_reply', 'category'],
};
const PROFILE_FIELDS = ['full_name', 'organisation', 'phone', 'role_title', 'city'];

function pickFields(input: Record<string, unknown> | undefined, allowed: string[]) {
  const out: Record<string, unknown> = {};
  if (!input) return out;
  for (const key of allowed) {
    if (key in input) out[key] = typeof input[key] === 'string' ? String(input[key]).slice(0, 500) : input[key];
  }
  return out;
}

async function setTicketStatus(db: Db, ticketId: string, status: string) {
  const { data: ticket, error } = await db
    .from('cd_support_tickets')
    .update({ status })
    .eq('id', ticketId)
    .select('*')
    .single();
  if (error) throw error;
  let upgraded = '';
  if (
    status === 'approved' &&
    ticket &&
    /upgrade|plan/i.test(`${ticket.category} ${ticket.subject} ${ticket.message}`)
  ) {
    const plan = /business/i.test(`${ticket.subject} ${ticket.message}`) ? 'business' : 'pro';
    await db.from('cd_profiles').update({ plan }).eq('id', ticket.user_id);
    upgraded = ` User upgraded to ${plan}.`;
  }
  return { ticket, upgraded };
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin(req);
    const body = (await req.json()) as {
      action?: string;
      userId?: string;
      plan?: string;
      ticketId?: string;
      ticketIds?: string[];
      status?: string;
      table?: string;
      id?: string;
      fields?: Record<string, unknown>;
      label?: string;
    };
    const db = getSupabaseServer();

    if (body.action === 'set-plan' && body.userId && body.plan) {
      if (!['free', 'pro', 'business'].includes(body.plan)) throw new Error('Invalid plan');
      const { error } = await db.from('cd_profiles').update({ plan: body.plan }).eq('id', body.userId);
      if (error) throw error;
      await audit(db, admin.userId, req, `set-plan user=${body.userId} plan=${body.plan}`);
      return Response.json({ ok: true, message: `Plan changed to ${body.plan}.` });
    }

    if (body.action === 'ticket-status' && body.ticketId && body.status) {
      if (!['open', 'approved', 'rejected', 'closed'].includes(body.status))
        throw new Error('Invalid status');
      const { upgraded } = await setTicketStatus(db, body.ticketId, body.status);
      await audit(db, admin.userId, req, `ticket-status id=${body.ticketId} status=${body.status}`);
      return Response.json({ ok: true, message: `Ticket ${body.status}.${upgraded}` });
    }

    if (body.action === 'bulk-ticket-status' && Array.isArray(body.ticketIds) && body.status) {
      if (!['approved', 'rejected', 'closed'].includes(body.status))
        throw new Error('Invalid status');
      let done = 0;
      const failures: string[] = [];
      for (const id of body.ticketIds.slice(0, 100)) {
        try {
          await setTicketStatus(db, String(id), body.status);
          done += 1;
        } catch {
          failures.push(String(id));
        }
      }
      await audit(db, admin.userId, req, `bulk-ticket-status status=${body.status} count=${done}`);
      return Response.json({
        ok: true,
        message: `${done} ticket(s) ${body.status}.${failures.length ? ` ${failures.length} failed.` : ''}`,
      });
    }

    if (body.action === 'update-profile' && body.userId) {
      const fields = pickFields(body.fields, PROFILE_FIELDS);
      if (!Object.keys(fields).length) throw new Error('Nothing to update.');
      const { error } = await db
        .from('cd_profiles')
        .upsert({ id: body.userId, ...fields }, { onConflict: 'id' });
      if (error) throw error;
      await audit(db, admin.userId, req, `update-profile user=${body.userId} fields=${Object.keys(fields).join(',')}`);
      return Response.json({ ok: true, message: 'User profile updated.' });
    }

    if ((body.action === 'suspend-user' || body.action === 'reactivate-user') && body.userId) {
      const { data: target } = await db.auth.admin.getUserById(body.userId);
      const targetEmail = (target?.user?.email || '').toLowerCase();
      if (ADMIN_EMAILS.has(targetEmail)) throw new Error('Admin accounts cannot be suspended.');
      const ban = body.action === 'suspend-user' ? '876000h' : 'none';
      const { error } = await db.auth.admin.updateUserById(body.userId, { ban_duration: ban });
      if (error) throw error;
      await audit(db, admin.userId, req, `${body.action} user=${body.userId} email=${targetEmail}`);
      return Response.json({
        ok: true,
        message: body.action === 'suspend-user'
          ? 'User suspended — they can no longer sign in.'
          : 'User reactivated — they can sign in again.',
      });
    }

    if (body.action === 'update-row' && body.table && body.id) {
      const allowed = EDITABLE[body.table];
      if (!allowed) throw new Error('This table cannot be edited here.');
      const fields = pickFields(body.fields, allowed);
      if (!Object.keys(fields).length) throw new Error('Nothing to update.');
      const { error } = await db.from(body.table).update(fields).eq('id', body.id);
      if (error) throw error;
      await audit(db, admin.userId, req, `update-row table=${body.table} id=${body.id} fields=${Object.keys(fields).join(',')}`);
      return Response.json({ ok: true, message: 'Saved.' });
    }

    if (body.action === 'delete-row' && body.table && body.id) {
      const label = DELETABLE[body.table];
      if (!label) throw new Error('This table cannot be deleted from here.');
      const { error } = await db.from(body.table).delete().eq('id', body.id);
      if (error) throw error;
      await audit(db, admin.userId, req, `delete-row table=${body.table} id=${body.id} label=${(body.label || '').slice(0, 80)}`);
      return Response.json({ ok: true, message: `${label[0].toUpperCase()}${label.slice(1)} deleted.` });
    }

    throw new Error('Unknown action');
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error';
    return Response.json({ error: msg }, { status: msg === 'FORBIDDEN' ? 403 : 400 });
  }
}
