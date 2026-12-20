/**
 * Super Admin API — manage all Creative Director users + linked site data.
 * Gated to Sanket's admin emails on EVERY action; service-role reads
 * across users. Destructive/edit actions are audit-logged into
 * cd_login_logs (event "superadmin:…") with the admin's IP/device.
 */
import { requireDashboardUser, USER_FACING } from '@/lib/dashboard/server';
import { getSupabaseServer } from '@/lib/supabase-server';
import { insertLoginLog } from '@/lib/dashboard/request-meta';
import {
  createNewsletterTransport,
  describeSmtpError,
  newsletterHtml,
  resolveSmtpConfig,
  unsubscribeHeaders,
} from '@/lib/newsletter-sender';
import {
  deletePushSubscription,
  isValidEmail,
  listPushSubscriptions,
  listSubscribedNewsletter,
  normalizeEmail,
} from '@/lib/subscriptions';
import { pushConfigStatus, sendPush } from '@/lib/push-send';
import { assertSmtpHost } from '@/lib/security/ssrf';
import { parsePlanRequest, PLAN_RANK } from '@/lib/dashboard/plan-request';

export const dynamic = 'force-dynamic';

const ADMIN_EMAILS = new Set([
  'admin@swt.com',
  'advsanket01@gmail.com',
  'teamsanketwanve@gmail.com',
  'sanketwanveinfosystems@gmail.com',
]);

async function requireAdmin(req: Request) {
  const { email, userId, emailConfirmedAt } = await requireDashboardUser(req);
  // Distinct reasons (caller's own email is safe to echo back) so the
  // panel can tell the user exactly what to fix instead of a generic
  // "sign in with your admin account" for every failure.
  if (!ADMIN_EMAILS.has(email.toLowerCase())) {
    throw new Error(`FORBIDDEN_NOT_ADMIN:${email}`);
  }
  // The admin gate is an email allowlist, so the email must be
  // proven owned: an unconfirmed account that merely typed an
  // admin address at signup must not pass. (If this locks Sanket
  // out, the admin account's email needs confirming in Supabase
  // Auth — see the security report. Fail closed on purpose.)
  if (!emailConfirmedAt) throw new Error(`FORBIDDEN_UNCONFIRMED:${email}`);
  // Optional stronger gate: SUPER_ADMIN_USER_IDS (comma-separated
  // auth user UUIDs). When set, the user ID must also be listed.
  const allowedIds = (process.env.SUPER_ADMIN_USER_IDS || '')
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
  if (allowedIds.length && !allowedIds.includes(userId.toLowerCase())) {
    throw new Error(`FORBIDDEN_NOT_ADMIN:${email}`);
  }
  return { email, userId };
}

function adminError(err: unknown): Response {
  const msg = err instanceof Error ? err.message : '';
  if (msg === 'UNAUTHORIZED') {
    return Response.json({ error: 'Please log in again.' }, { status: 401 });
  }
  if (msg.startsWith('FORBIDDEN_NOT_ADMIN:')) {
    const email = msg.slice('FORBIDDEN_NOT_ADMIN:'.length);
    return Response.json(
      { error: `Signed in as ${email}, which is not an admin account.` },
      { status: 403 }
    );
  }
  if (msg.startsWith('FORBIDDEN_UNCONFIRMED:')) {
    const email = msg.slice('FORBIDDEN_UNCONFIRMED:'.length);
    return Response.json(
      {
        error: `Admin email ${email} is not confirmed yet. Confirm it, then sign in again.`,
      },
      { status: 403 }
    );
  }
  if (msg === 'FORBIDDEN') {
    return Response.json(
      { error: 'This panel is only for the Swinfosystems admin.' },
      { status: 403 }
    );
  }
  if (msg && USER_FACING.test(msg)) {
    return Response.json({ error: msg }, { status: 400 });
  }
  console.error('[super-admin api]', err);
  return Response.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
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
      consent_at: r.consent_at ?? null,
      unsubscribed_at: r.unsubscribed_at ?? null,
      created_at: r.created_at ?? null,
    }));
    const pushSubscriptions = pushRaw.map((r) => {
      let host = '';
      try { host = new URL(String(r.endpoint || '')).host; } catch { host = ''; }
      return {
        id: String(r.id || ''),
        endpoint_host: host, // host only — endpoint/keys never leave the server
        created_at: r.created_at ?? null,
        user_agent: String(r.user_agent || ''),
      };
    });
    // Audience sender configuration, so the panel can say honestly
    // whether a send will actually work before Sanket presses Send.
    const smtp = resolveSmtpConfig();
    const vapid = pushConfigStatus();
    const audienceConfig = {
      smtpConfigured: Boolean(smtp.config),
      smtpMissing: smtp.missing,
      smtpFrom: smtp.config?.from ?? '',
      vapidConfigured: vapid.configured,
      vapidMissing: vapid.missing,
    };

    // Batch 2: ticket conversation + alert dismissals. Readiness is
    // reported so the panel can show a clear "run migration" state
    // instead of silently pretending the feature works.
    // Phase 4: change requests, team members, letter ledger, audit log.
    // Optional — [] until supabase/dashboard-phase4-schema.sql runs.
    const [changeRequests, teamMembers, letterLedger, auditLog] = await Promise.all([
      optionalRows(() =>
        db.from('cd_change_requests').select('*').order('created_at', { ascending: false }).limit(300)
      ),
      optionalRows(() =>
        db.from('cd_team_members').select('*').order('invited_at', { ascending: false }).limit(500)
      ),
      optionalRows(() =>
        db.from('cd_letter_ledger').select('*').order('created_at', { ascending: false }).limit(500)
      ),
      optionalRows(() =>
        db.from('cd_audit_log').select('*').order('created_at', { ascending: false }).limit(500)
      ),
    ]);

    const [ticketMessagesRes, alertDismissalsRes] = await Promise.all([
      db.from('cd_ticket_messages').select('*')
        .order('created_at', { ascending: true }).limit(2000),
      db.from('cd_admin_alert_dismissals').select('*').limit(500),
    ]);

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
      audienceConfig,
      peopleNotes,
      smtpMeta,
      ticketMessages: ticketMessagesRes.error ? [] : ticketMessagesRes.data ?? [],
      ticketMessagesReady: !ticketMessagesRes.error,
      alertDismissals: alertDismissalsRes.error ? [] : alertDismissalsRes.data ?? [],
      alertDismissalsReady: !alertDismissalsRes.error,
      changeRequests,
      teamMembers,
      letterLedger,
      auditLog,
    });
  } catch (err) {
    return adminError(err);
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

async function setTicketStatus(
  db: Db,
  ticketId: string,
  status: string,
  adminEmail = '',
  reason = ''
) {
  const { data: before, error: readErr } = await db
    .from('cd_support_tickets')
    .select('*')
    .eq('id', ticketId)
    .single();
  if (readErr || !before) throw new Error('Ticket not found.');

  // Structured upgrade requests only — never guess a plan from free
  // text (a bug ticket saying "problem" used to match "pro").
  const request = parsePlanRequest(before);
  let upgraded = '';
  if (status === 'approved' && request) {
    const { data: profile } = await db
      .from('cd_profiles')
      .select('plan')
      .eq('id', before.user_id)
      .maybeSingle();
    const currentPlan = String(profile?.plan ?? 'free');
    if ((PLAN_RANK[request.planId] ?? 0) > (PLAN_RANK[currentPlan] ?? 0)) {
      const { data: updated, error: planErr } = await db
        .from('cd_profiles')
        .update({ plan: request.planId, updated_at: new Date().toISOString() })
        .eq('id', before.user_id)
        .select('id');
      if (planErr) throw planErr;
      if (!updated?.length)
        throw new Error('User profile not found — plan was NOT changed. Ticket left unchanged.');
      upgraded = ` User upgraded from ${currentPlan} to ${request.planId}.`;
    } else {
      upgraded = ` User is already on ${currentPlan} — no plan change needed.`;
    }
  }

  const { data: ticket, error } = await db
    .from('cd_support_tickets')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', ticketId)
    .select('*')
    .single();
  if (error) throw error;

  // Tell the user in the thread — decisions are never silent.
  if (['approved', 'rejected', 'closed'].includes(status)) {
    const planName = request
      ? request.planId.charAt(0).toUpperCase() + request.planId.slice(1)
      : '';
    const lines: Record<string, string> = {
      approved: request
        ? `Good news — your ${planName} upgrade is approved and active now.${request.months ? ` Duration requested: ${request.months} month${request.months === 1 ? '' : 's'}.` : ''} Your new limits apply immediately. Thank you for choosing Swalekhani!`
        : 'Your request is approved. Thank you!',
      rejected: request
        ? `We could not approve your ${planName} upgrade request this time.${reason ? ` Reason: ${reason}` : ''} Reply here if you would like to discuss it — your current plan continues unchanged.`
        : `We could not approve this request.${reason ? ` Reason: ${reason}` : ''} Reply here if you need anything else.`,
      closed: `This ticket is closed.${reason ? ` ${reason}` : ''} Reply any time to reopen it.`,
    };
    await db.from('cd_ticket_messages').insert({
      ticket_id: ticketId,
      user_id: before.user_id,
      sender_type: 'admin',
      sender_email: adminEmail,
      body: lines[status],
    }).then(() => undefined, () => undefined);
    await db
      .from('cd_support_tickets')
      .update({ admin_reply: lines[status] })
      .eq('id', ticketId)
      .then(() => undefined, () => undefined);
    // Best-effort branded decision email — a user who does not log
    // in still learns the outcome. Never blocks the decision: no
    // SMTP configured or any failure is silently skipped.
    try {
      const { config: smtp } = resolveSmtpConfig();
      if (smtp) {
        const { data: authUser } = await db.auth.admin.getUserById(before.user_id);
        const to = authUser?.user?.email || '';
        if (to && isValidEmail(to)) {
          await assertSmtpHost(smtp.host, smtp.port);
          const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          const subjectLine = String(before.subject || 'your request');
          await createNewsletterTransport(smtp).sendMail({
            from: smtp.from,
            to,
            subject: `Swalekhani: ${status} — ${subjectLine}`.slice(0, 200),
            text: `${lines[status]}\n\nOpen your dashboard to reply: https://swalekhani.swinfosystems.tech/dashboard/support\n\nSwalekhani — Letters that get answers.\nSwinfosystems LLP`,
            html:
              `<meta name="viewport" content="width=device-width,initial-scale=1">` +
              `<div style="background:#faf8f3;padding:28px 14px"><div style="font-family:Poppins,'Segoe UI',system-ui,sans-serif;font-size:15px;line-height:1.68;color:#1c1917;max-width:640px;margin:0 auto;background:#ffffff;padding:34px 36px;border:1px solid #e9e1d2;border-radius:8px">` +
              `<div style="text-align:center"><img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="64" height="64" style="max-width:100%;object-fit:contain">` +
              `<div style="font-weight:bold;font-size:20px;color:#7c2d12;margin-top:6px">Swalekhani</div>` +
              `<div style="color:#57534e;font-size:12.5px;letter-spacing:.14em;text-transform:uppercase">Letters that get answers</div></div>` +
              `<div style="border-top:2.2px solid #ea580c;margin-top:14px"></div>` +
              `<div style="border-top:.7px solid #fdba74;margin-top:2.5px;margin-bottom:18px"></div>` +
              `<p style="margin:0 0 14px">${esc(lines[status])}</p>` +
              `<p style="margin:0 0 14px"><a href="https://swalekhani.swinfosystems.tech/dashboard/support" style="color:#ea580c;font-weight:bold">Open Support in your dashboard to reply</a></p>` +
              `<div style="margin-top:36px;padding-top:12px;border-top:1px solid #e7e5e4;text-align:center;color:#78716c;font-size:11.5px">Swalekhani — Letters that get answers.<br>Swinfosystems LLP</div>` +
              `</div></div>`,
          });
        }
      }
    } catch { /* decision already saved + in thread; email is bonus */ }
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
      email?: string;
      subject?: string;
      text?: string;
      dryRun?: boolean;
      only?: string;
      title?: string;
      url?: string;
      alertKey?: string;
      reason?: string;
      mode?: string;
      count?: number;
      requestId?: string;
      decision?: string;
      note?: string;
      letters?: number;
      amountPaise?: number;
      billingType?: string;
      customDatabases?: number;
      customPeoplePerDb?: number;
      customLettersPerMonth?: number;
      letterRatePaise?: number;
      planExpiresAt?: string;
      paymentDueDate?: string;
      planNote?: string;
    };
    const db = getSupabaseServer();

    if (body.action === 'set-plan' && body.userId && body.plan) {
      if (!['free', 'pro', 'business', 'custom'].includes(body.plan)) throw new Error('Invalid plan');
      const { data: updated, error } = await db
        .from('cd_profiles')
        .update({ plan: body.plan, updated_at: new Date().toISOString() })
        .eq('id', body.userId)
        .select('id');
      if (error) throw error;
      if (!updated?.length) throw new Error('User profile not found — plan was NOT changed.');
      await audit(db, admin.userId, req, `set-plan user=${body.userId} plan=${body.plan}`);
      return Response.json({ ok: true, message: `Plan changed to ${body.plan}.` });
    }

    /* ── Phase 4: change requests, letter credits, custom plans ──── */

    if (body.action === 'review-change-request' && body.requestId) {
      if (body.decision !== 'approved' && body.decision !== 'rejected') {
        throw new Error('Decision must be exactly "approved" or "rejected". Nothing was changed.');
      }
      const decision = body.decision;
      const note = String(body.note || body.reason || '').slice(0, 500);
      const { data: cr, error: crErr } = await db
        .from('cd_change_requests').select('*').eq('id', body.requestId).maybeSingle();
      if (crErr) {
        throw new Error('Change requests are not set up yet — run supabase/dashboard-phase4-schema.sql once in Supabase. Nothing was changed.');
      }
      if (!cr) throw new Error('Change request not found.');
      if (String(cr.status) !== 'pending') throw new Error('This change request was already reviewed.');

      let applied = '';
      if (decision === 'approved') {
        const field = String(cr.field || '');
        const value = String(cr.new_value ?? '').slice(0, 2000);
        const commFields = ['name', 'organisation', 'designation', 'email', 'phone',
          'address', 'header_text', 'footer_text', 'signature_name', 'department'];
        const accountFields = ['full_name', 'organisation', 'phone', 'role_title', 'city'];
        const databaseFields = ['name', 'department'];
        let table = ''; let targetId = ''; let allowed: string[] = [];
        if (cr.target_type === 'comm_profile') {
          table = 'cd_communication_profiles'; targetId = String(cr.target_id || ''); allowed = commFields;
        } else if (cr.target_type === 'account') {
          table = 'cd_profiles'; targetId = String(cr.owner_id || ''); allowed = accountFields;
        } else if (cr.target_type === 'database') {
          table = 'cd_databases'; targetId = String(cr.target_id || ''); allowed = databaseFields;
        }
        if (!table || !targetId || !allowed.includes(field)) {
          throw new Error(`Cannot apply this change automatically (${String(cr.target_type)}.${field}). Apply it manually, then reject this request with a note.`);
        }
        // Verify the target row belongs to the request's owner
        // account before applying anything (no cross-account writes).
        const ownerCol = table === 'cd_profiles' ? 'id' : 'user_id';
        const { data: target, error: targetErr } = await db
          .from(table).select(`id, ${ownerCol}`).eq('id', targetId).maybeSingle();
        if (targetErr) throw targetErr;
        if (!target) throw new Error('Target record not found — change was NOT applied.');
        if (String((target as Record<string, unknown>)[ownerCol]) !== String(cr.owner_id)) {
          throw new Error('Target record does not belong to the requesting account — change was NOT applied.');
        }
        const { data: updated, error: upErr } = await db
          .from(table).update({ [field]: value }).eq('id', targetId)
          .eq(ownerCol, String(cr.owner_id)).select('id');
        if (upErr) throw upErr;
        if (!updated?.length) throw new Error('Target record not found — change was NOT applied.');
        applied = ` ${field} updated.`;
      }
      const { error: markErr } = await db.from('cd_change_requests').update({
        status: decision,
        reviewed_by: admin.email,
        review_note: note,
        reviewed_at: new Date().toISOString(),
      }).eq('id', body.requestId);
      if (markErr) throw markErr;
      await audit(db, admin.userId, req, `review-change-request id=${body.requestId} decision=${decision}`);
      return Response.json({
        ok: true,
        message: decision === 'approved'
          ? `Change request approved.${applied}`
          : 'Change request rejected. Nothing was changed.',
      });
    }

    if (body.action === 'grant-letters' && body.userId) {
      const letters = Math.trunc(Number(body.letters) || 0);
      if (!letters || Math.abs(letters) > 1000000) throw new Error('Give a letter count between -1,000,000 and 1,000,000 (not zero).');
      const { data: profile, error: readErr } = await db
        .from('cd_profiles').select('letter_credits').eq('id', body.userId).maybeSingle();
      if (readErr) {
        throw new Error('Letter credits are not set up yet — run supabase/dashboard-phase4-schema.sql once in Supabase. Nothing was granted.');
      }
      if (!profile) throw new Error('User profile not found — no letters granted.');
      const balance = Math.max(0, Number(profile.letter_credits || 0) + letters);
      const { data: updated, error: upErr } = await db
        .from('cd_profiles').update({ letter_credits: balance }).eq('id', body.userId).select('id');
      if (upErr) throw upErr;
      if (!updated?.length) throw new Error('User profile not found — no letters granted.');
      // Ledger row is best-effort (table may not exist pre-migration).
      await db.from('cd_letter_ledger').insert({
        owner_id: body.userId,
        kind: letters > 0 ? 'grant' : 'adjustment',
        letters,
        amount_paise: Math.max(0, Math.trunc(Number(body.amountPaise) || 0)),
        note: String(body.note || '').slice(0, 300),
        created_by: admin.email,
      }).then(() => undefined, () => undefined);
      await audit(db, admin.userId, req, `grant-letters user=${body.userId} letters=${letters} balance=${balance}`);
      return Response.json({
        ok: true,
        message: `${letters > 0 ? 'Granted' : 'Adjusted'} ${Math.abs(letters).toLocaleString('en-IN')} letters. Top-up balance now ${balance.toLocaleString('en-IN')}.`,
      });
    }

    if (body.action === 'set-custom-plan' && body.userId) {
      const billing = ['prepaid', 'postpaid', 'contract'].includes(String(body.billingType))
        ? String(body.billingType) : 'prepaid';
      const intOrNull = (v: unknown, max: number) => {
        const n = Math.trunc(Number(v));
        return Number.isFinite(n) && n > 0 ? Math.min(n, max) : null;
      };
      const fields: Record<string, unknown> = {
        plan: 'custom',
        billing_type: billing,
        custom_databases: intOrNull(body.customDatabases, 10000),
        custom_people_per_db: intOrNull(body.customPeoplePerDb, 1000000),
        custom_letters_per_month: intOrNull(body.customLettersPerMonth, 1000000),
        letter_rate_paise: intOrNull(body.letterRatePaise, 100000),
        plan_expires_at: body.planExpiresAt ? String(body.planExpiresAt).slice(0, 40) : null,
        payment_due_date: body.paymentDueDate ? String(body.paymentDueDate).slice(0, 10) : null,
        plan_note: String(body.planNote || '').slice(0, 500) || null,
        plan_started_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const { data: updated, error } = await db
        .from('cd_profiles').update(fields).eq('id', body.userId).select('id');
      if (error) {
        throw new Error('Custom plan fields are not set up yet — run supabase/dashboard-phase4-schema.sql once in Supabase. Plan was NOT changed.');
      }
      if (!updated?.length) throw new Error('User profile not found — plan was NOT changed.');
      await audit(db, admin.userId, req, `set-custom-plan user=${body.userId} billing=${billing}`);
      return Response.json({
        ok: true,
        message: `Custom ${billing} plan saved. Their custom limits apply now.`,
      });
    }

    if (body.action === 'ticket-status' && body.ticketId && body.status) {
      if (!['open', 'answered', 'approved', 'rejected', 'closed'].includes(body.status))
        throw new Error('Invalid status');
      const { upgraded } = await setTicketStatus(db, body.ticketId, body.status, admin.email, String(body.reason || '').slice(0, 500));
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
          await setTicketStatus(db, String(id), body.status, admin.email, String(body.reason || '').slice(0, 500));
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

    /* ── Ticket conversation (admin side) ─────────────────────────── */

    if (body.action === 'ticket-reply' && body.ticketId) {
      const text = String(body.text || '').trim();
      if (!text || text.length > 5000) throw new Error('Write a reply of 1–5,000 characters.');
      const { data: ticket, error: tErr } = await db
        .from('cd_support_tickets').select('id,user_id,status')
        .eq('id', body.ticketId).single();
      if (tErr || !ticket) throw new Error('Ticket not found.');
      const { error: mErr } = await db.from('cd_ticket_messages').insert({
        ticket_id: ticket.id,
        user_id: ticket.user_id,
        sender_type: 'admin',
        sender_email: admin.email,
        body: text,
      });
      if (mErr) {
        throw new Error(
          'Conversation table is not set up yet — run supabase/super-admin-batch2-schema.sql once in Supabase, then reply again. Nothing was sent.'
        );
      }
      // Keep the legacy single-reply field in sync and mark the ticket
      // answered (waiting on client) unless it is already decided.
      const nextStatus = ['open', 'answered'].includes(String(ticket.status))
        ? 'answered' : String(ticket.status);
      await db.from('cd_support_tickets')
        .update({ admin_reply: text, status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', ticket.id);
      await audit(db, admin.userId, req, `ticket-reply id=${ticket.id}`);
      return Response.json({ ok: true, message: 'Reply sent to the client.' });
    }

    /* ── Alert dismissal / snooze ─────────────────────────────────── */

    if (body.action === 'alert-dismiss' && body.alertKey) {
      const mode = body.mode === 'snoozed' ? 'snoozed' : 'dismissed';
      const snoozeUntil = mode === 'snoozed'
        ? new Date(Date.now() + 7 * 86400000).toISOString() : null;
      const { error } = await db.from('cd_admin_alert_dismissals').upsert({
        alert_key: String(body.alertKey).slice(0, 200),
        mode,
        snooze_until: snoozeUntil,
        count_snapshot: Math.max(0, Math.floor(Number(body.count) || 0)),
        dismissed_by: admin.email,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'alert_key' });
      if (error) {
        throw new Error(
          'Alert dismissal is not set up yet — run supabase/super-admin-batch2-schema.sql once in Supabase. The alert was not dismissed.'
        );
      }
      await audit(db, admin.userId, req, `alert-${mode} key=${String(body.alertKey).slice(0, 80)}`);
      return Response.json({
        ok: true,
        message: mode === 'snoozed'
          ? 'Alert snoozed for 7 days.'
          : 'Alert dismissed. It returns only if the problem doubles.',
      });
    }

    if (body.action === 'alert-restore' && body.alertKey) {
      const { error } = await db.from('cd_admin_alert_dismissals')
        .delete().eq('alert_key', String(body.alertKey).slice(0, 200));
      if (error) throw new Error('Could not restore the alert.');
      await audit(db, admin.userId, req, `alert-restore key=${String(body.alertKey).slice(0, 80)}`);
      return Response.json({ ok: true, message: 'Alert restored.' });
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

    /* ── Audience: newsletter ─────────────────────────────────────── */

    if (body.action === 'newsletter-delete' && body.email) {
      const email = normalizeEmail(body.email);
      const { data, error } = await db
        .from('swalekhani_newsletter')
        .delete()
        .eq('email', email)
        .select('email');
      if (error) throw error;
      if (!data?.length) throw new Error('No subscriber with that email.');
      await audit(db, admin.userId, req, `newsletter-delete email=${email}`);
      return Response.json({ ok: true, message: `Subscriber ${email} deleted.` });
    }

    if (body.action === 'newsletter-send') {
      const subject = String(body.subject || '').trim();
      const text = String(body.text || '').trim();
      if (!subject || subject.length > 200) throw new Error('Give a subject of 1–200 characters.');
      if (!text || text.length > 20_000) throw new Error('Give a body of 1–20,000 characters.');
      const onlyEmail = body.only ? normalizeEmail(body.only) : undefined;
      if (onlyEmail && !isValidEmail(onlyEmail)) throw new Error('Test address is not a valid email.');

      const { config: smtpConfig, missing } = resolveSmtpConfig();
      if (!smtpConfig && body.dryRun !== true) {
        // Honest not-configured state — nothing is sent, nothing faked.
        return Response.json({
          ok: false,
          notConfigured: true,
          message:
            `Email sender is not configured yet — nothing was sent. Missing env var(s): ${missing.join(', ')}. ` +
            'Set SMTP_HOST=smtp.zoho.in, SMTP_USER=hq@swinfosystems.tech and SMTP_PASS to the Zoho ' +
            'application-specific password in Vercel, then try again.',
        });
      }
      let recipients = await listSubscribedNewsletter();
      if (onlyEmail) {
        recipients = recipients.filter((r) => r.email === onlyEmail);
        if (!recipients.length) throw new Error('That address is not subscribed.');
      }
      if (recipients.length > 500) {
        throw new Error(`Too many recipients in one call (${recipients.length} subscribed, max 500).`);
      }
      if (body.dryRun === true) {
        return Response.json({
          ok: true,
          message: `Dry run — nothing sent. ${recipients.length} subscribed reader(s) would get “${subject}”.` +
            (smtpConfig ? '' : ` Note: the email sender is not configured yet (missing ${missing.join(', ')}), so a real send would not go out.`),
        });
      }
      await assertSmtpHost(smtpConfig!.host, smtpConfig!.port);
      const transporter = createNewsletterTransport(smtpConfig!);
      try {
        await transporter.verify();
      } catch (err) {
        throw new Error(describeSmtpError(err));
      }
      let sent = 0;
      const failedEmails: string[] = [];
      for (const reader of recipients) {
        const footer = [
          '---',
          'Swalekhani — Letters that get answers.',
          'You are getting this because you asked for one short email a month from Swalekhani.',
          `Unsubscribe in one click: https://swalekhani.swinfosystems.tech/unsubscribe?email=${encodeURIComponent(reader.email)}&token=${reader.token}`,
          'Questions? Write to advsanket01@gmail.com — Swinfosystems LLP.',
        ].join('\n');
        try {
          const unsubscribeUrl = `https://swalekhani.swinfosystems.tech/unsubscribe?email=${encodeURIComponent(reader.email)}&token=${reader.token}`;
          const oneClickUrl = `https://swalekhani.swinfosystems.tech/api/newsletter/unsubscribe?email=${encodeURIComponent(reader.email)}&token=${reader.token}`;
          await transporter.sendMail({
            from: smtpConfig!.from,
            to: reader.email,
            subject,
            text: `${text}\n\n${footer}`,
            html: newsletterHtml(subject, text, unsubscribeUrl),
            headers: unsubscribeHeaders(oneClickUrl),
          });
          sent += 1;
        } catch {
          failedEmails.push(reader.email);
        }
      }
      await audit(db, admin.userId, req,
        `newsletter-send subject=${subject.slice(0, 60)} sent=${sent} failed=${failedEmails.length}${onlyEmail ? ` only=${onlyEmail}` : ''}`);
      return Response.json({
        ok: failedEmails.length === 0,
        message: failedEmails.length === 0
          ? `Newsletter sent to ${sent} subscribed reader(s).`
          : `Sent to ${sent} of ${recipients.length} — ${failedEmails.length} failed: ${failedEmails.slice(0, 5).join(', ')}`,
      });
    }

    /* ── Audience: push ───────────────────────────────────────────── */

    if (body.action === 'push-delete' && body.id) {
      const removed = await deletePushSubscription({ id: body.id });
      if (!removed) throw new Error('No push subscription with that ID.');
      await audit(db, admin.userId, req, `push-delete id=${body.id}`);
      return Response.json({ ok: true, message: 'Push subscription deleted.' });
    }

    if (body.action === 'push-broadcast' || body.action === 'push-test') {
      const title = String(body.title || '').trim().slice(0, 120);
      const text = String(body.text || '').trim().slice(0, 300);
      const url = String(body.url || '/').trim();
      if (!title) throw new Error('Give the notification a title.');
      if (!url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\') || /[\s\u0000-\u001f]/.test(url))
        throw new Error('Notification URL must be a site path starting with a single /.');
      const vapid = pushConfigStatus();
      if (!vapid.configured) {
        return Response.json({
          ok: false,
          notConfigured: true,
          message:
            `Push is not configured yet — nothing was sent. Missing env var(s): ${vapid.missing.join(', ')}. ` +
            'Add the VAPID keys in Vercel (see docs/push-newsletter-setup.md), then try again.',
        });
      }
      const all = await listPushSubscriptions();
      const targets = body.action === 'push-test'
        ? all.filter((r) => r.id === body.id)
        : all;
      if (body.action === 'push-test' && !targets.length) {
        throw new Error('No push subscription with that ID.');
      }
      if (!targets.length) {
        return Response.json({ ok: true, message: 'No push subscriptions yet — nothing to send to.' });
      }
      let sent = 0;
      let gone = 0;
      const failures: string[] = [];
      for (const record of targets.slice(0, 500)) {
        const result = await sendPush(record, { title, body: text, url });
        if (result.ok) sent += 1;
        else if (result.gone) {
          gone += 1;
          await deletePushSubscription({ id: record.id }).catch(() => false);
        } else failures.push(result.error || `HTTP ${result.status}`);
      }
      await audit(db, admin.userId, req,
        `${body.action} title=${title.slice(0, 60)} sent=${sent} gone=${gone} failed=${failures.length}`);
      return Response.json({
        ok: failures.length === 0,
        message:
          `Push accepted for ${sent} of ${targets.length} subscription(s).` +
          (gone ? ` ${gone} dead subscription(s) removed.` : '') +
          (failures.length ? ` ${failures.length} failed — first error: ${failures[0]}` : ''),
      });
    }

    throw new Error('Unknown action');
  } catch (err) {
    return adminError(err);
  }
}
