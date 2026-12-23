/**
 * Super Admin API — manage all Creative Director users + linked site data.
 * Gated to Sanket's admin emails on EVERY action; service-role reads
 * across users. Destructive/edit actions are audit-logged into
 * cd_login_logs (event "superadmin:…") with the admin's IP/device.
 */
import { requireDashboardUser, USER_FACING } from '@/lib/dashboard/server';
import { isSuperAdminEmail, superAdminGateFailure } from '@/lib/dashboard/super-admin';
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
  findNewsletter,
  isValidEmail,
  listPushSubscriptions,
  listSubscribedNewsletter,
  normalizeEmail,
} from '@/lib/subscriptions';
import { pushConfigStatus, sendPush } from '@/lib/push-send';
import { assertSmtpHost } from '@/lib/security/ssrf';
import { parsePlanRequest, PLAN_RANK } from '@/lib/dashboard/plan-request';
import {
  brandedEmailHtml,
  emailButton,
  emailParagraphs,
  emailStatusPill,
  escEmailAttr,
  EMAIL,
} from '@/lib/email-design';

export const dynamic = 'force-dynamic';

async function requireAdmin(req: Request) {
  const { email, userId, emailConfirmedAt } = await requireDashboardUser(req);
  // Gate logic lives in src/lib/dashboard/super-admin.ts, shared
  // with /api/me/is-admin so sidebar visibility can never drift
  // from this server gate. Distinct reasons (caller's own email is
  // safe to echo back) so the panel can tell the user exactly what
  // to fix instead of a generic "sign in with your admin account"
  // for every failure.
  const failure = superAdminGateFailure({ email, userId, emailConfirmedAt });
  if (failure === 'not-admin') throw new Error(`FORBIDDEN_NOT_ADMIN:${email}`);
  if (failure === 'unconfirmed') throw new Error(`FORBIDDEN_UNCONFIRMED:${email}`);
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

/** Exact row count that never breaks the payload (null = unknown). */
async function optionalCount(db: Db, table: string): Promise<number | null> {
  try {
    const { count, error } = await db
      .from(table).select('*', { count: 'exact', head: true });
    return error ? null : count ?? null;
  } catch {
    return null;
  }
}

/* ── Payments (Razorpay) ─────────────────────────────────────────────
   cd_payments / cd_subscriptions + profile extra_branches/extra_users
   arrive with the payments migration. Everything here is tolerant
   pre-migration: lists come back empty with ready=false instead of
   500ing the whole panel, and writes fail with a clear message.
   Razorpay secrets never leave the server — only booleans + mode. */
function razorpayStatus() {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  return {
    configured: Boolean(keyId && keySecret),
    keyIdConfigured: Boolean(keyId),
    keySecretConfigured: Boolean(keySecret),
    webhookConfigured: Boolean(webhookSecret),
    mode: keyId.startsWith('rzp_test_') ? 'test'
      : keyId.startsWith('rzp_live_') ? 'live'
      : keyId ? 'unknown' : null,
  };
}

const PAYMENT_STRIP = /secret|signature|card|vpa|token|password/i;
function stripPaymentRow(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (!PAYMENT_STRIP.test(k)) out[k] = v;
  }
  return out;
}

/** Optional payments table: [] + ready=false when not migrated yet. */
async function optionalPaymentsTable(db: Db, table: string) {
  try {
    let res = await db.from(table).select('*')
      .order('created_at', { ascending: false }).limit(200);
    if (res.error) {
      // Maybe no created_at column — retry plain before giving up.
      res = await db.from(table).select('*').limit(200);
    }
    if (res.error) return { rows: [] as Record<string, unknown>[], ready: false };
    return {
      rows: ((res.data ?? []) as Record<string, unknown>[]).map(stripPaymentRow),
      ready: true,
    };
  } catch {
    return { rows: [] as Record<string, unknown>[], ready: false };
  }
}

async function paymentsOverview(db: Db) {
  const [payments, subscriptions] = await Promise.all([
    optionalPaymentsTable(db, 'cd_payments'),
    optionalPaymentsTable(db, 'cd_subscriptions'),
  ]);
  return {
    payments: payments.rows,
    paymentsReady: payments.ready,
    subscriptions: subscriptions.rows,
    subscriptionsReady: subscriptions.ready,
    razorpay: razorpayStatus(),
  };
}

export async function GET(req: Request) {
  try {
    await requireAdmin(req);
    const db = getSupabaseServer();
    // Optional paging for the two biggest lists: ?limit=&offset=
    // applies to profiles + tickets only. Omitted = the historical
    // caps (500 profiles / 300 tickets), so the payload shape and
    // every existing consumer are unchanged. Totals + caps are
    // always included so the panel can say honestly when it is
    // showing only the newest slice of a bigger table.
    const params = new URL(req.url).searchParams;
    const rawLimit = Number(params.get('limit'));
    const rawOffset = Number(params.get('offset'));
    const pageLimit = Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(1000, Math.trunc(rawLimit)) : null;
    const pageOffset = pageLimit !== null && Number.isFinite(rawOffset) && rawOffset > 0
      ? Math.trunc(rawOffset) : 0;
    const [profiles, campaigns, databases, tickets, emails, usage, logins, templates, commProfiles] =
      await Promise.all([
        pageLimit !== null
          ? db.from('cd_profiles').select('*').order('created_at', { ascending: false })
              .range(pageOffset, pageOffset + pageLimit - 1)
          : db.from('cd_profiles').select('*').order('created_at', { ascending: false }).limit(500),
        db.from('cd_campaigns')
          .select('id,user_id,name,subject,status,recipient_count,comm_profile_id,database_id,created_at,updated_at')
          .order('updated_at', { ascending: false }).limit(300),
        db.from('cd_databases').select('id,user_id,name,row_count,source,created_at,updated_at')
          .order('created_at', { ascending: false }).limit(300),
        pageLimit !== null
          ? db.from('cd_support_tickets').select('*').order('created_at', { ascending: false })
              .range(pageOffset, pageOffset + pageLimit - 1)
          : db.from('cd_support_tickets').select('*').order('created_at', { ascending: false }).limit(300),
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
    const marketingSends = await optionalRows(() =>
      db.from('cd_marketing_sends').select('*').order('created_at', { ascending: false }).limit(100)
    );
    // Phase 10 public notices/press (moderation list; image data excluded).
    const publicNotices = await optionalRows(() =>
      db.from('cd_public_notices')
        .select('id,user_id,type,title,category,organisation,slug,status,notice_date,published_at,created_at')
        .order('created_at', { ascending: false }).limit(300)
    );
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

    const [ticketMessagesRes, alertDismissalsRes, ticketAttachmentsRes] = await Promise.all([
      db.from('cd_ticket_messages').select('*')
        .order('created_at', { ascending: true }).limit(2000),
      db.from('cd_admin_alert_dismissals').select('*').limit(500),
      // Phase 7 attachments (base64 in-table, <=512 KB each). Newest
      // first so the payload cap below keeps recent files downloadable.
      db.from('cd_ticket_attachments').select('*')
        .order('created_at', { ascending: false }).limit(200),
    ]);
    // Cap total base64 shipped to the panel (~8 MB of chars): older
    // attachments keep their metadata with data_omitted=true instead
    // of bloating every Super Admin load. Service role reads bypass
    // RLS; this route is admin-email gated (requireAdmin above).
    let attachmentBudget = 8 * 1024 * 1024;
    const ticketAttachments = (ticketAttachmentsRes.error
      ? []
      : ticketAttachmentsRes.data ?? []
    ).map((a) => {
      const data = typeof a.data_base64 === 'string' ? a.data_base64 : '';
      if (data.length <= attachmentBudget) {
        attachmentBudget -= data.length;
        return a;
      }
      return { ...a, data_base64: '', data_omitted: true };
    });

    const paymentsData = await paymentsOverview(db);
    return Response.json({
      ...paymentsData,
      profiles: profiles.data ?? [],
      campaigns: campaigns.data ?? [],
      databases: databases.data ?? [],
      // priority defaults to 'normal' until phase-7/overhaul migration runs
      tickets: (tickets.data ?? []).map((t) => ({ priority: 'normal', ...t })),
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
      ticketAttachments,
      ticketAttachmentsReady: !ticketAttachmentsRes.error,
      alertDismissals: alertDismissalsRes.error ? [] : alertDismissalsRes.data ?? [],
      alertDismissalsReady: !alertDismissalsRes.error,
      changeRequests,
      marketingSends,
      publicNotices,
      teamMembers,
      letterLedger,
      auditLog,
      // Additive (11b): real totals vs the loaded caps, so lists can
      // show "Showing X of Y" honestly instead of implying the cap
      // is the whole table. null total = count unavailable.
      totals: await (async () => {
        const [profilesTotal, ticketsTotal, newsletterTotal, pushTotal] = await Promise.all([
          optionalCount(db, 'cd_profiles'),
          optionalCount(db, 'cd_support_tickets'),
          optionalCount(db, 'swalekhani_newsletter'),
          optionalCount(db, 'swalekhani_push_subscriptions'),
        ]);
        return {
          profiles: profilesTotal,
          tickets: ticketsTotal,
          newsletter: newsletterTotal,
          pushSubscriptions: pushTotal,
          authUsersLoaded: authUsers.length,
        };
      })(),
      caps: { profiles: 500, tickets: 300, newsletter: 500, pushSubscriptions: 500, authUsers: 500 },
      pagination: pageLimit !== null ? { limit: pageLimit, offset: pageOffset } : null,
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
  cd_public_notices: 'public notice',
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
          const subjectLine = String(before.subject || 'your request');
          await createNewsletterTransport(smtp).sendMail({
            from: smtp.from,
            to,
            subject: `Swalekhani: ${status} — ${subjectLine}`.slice(0, 200),
            text: `${lines[status]}\n\nOpen your dashboard to reply: https://swalekhani.swinfosystems.tech/dashboard/support\n\nSwalekhani — Letters that get answers.\nSwinfosystems LLP`,
            html: brandedEmailHtml({
              subject: subjectLine,
              preheader: lines[status],
              pillHtml: emailStatusPill(
                status,
                status === 'approved' ? 'good' : status === 'rejected' ? 'bad' : 'neutral',
              ),
              innerHtml:
                emailParagraphs(lines[status]) +
                emailButton('Open Support to reply', 'https://swalekhani.swinfosystems.tech/dashboard/support'),
              reasonHtml: 'You are getting this because you raised a request in your Swalekhani dashboard.',
            }),
          });
        }
      }
    } catch { /* decision already saved + in thread; email is bonus */ }
  }
  return { ticket, upgraded };
}


/* ── Email maker: markdown-ish body + sanitized HTML ──────────────
   The compose editor writes a small markdown dialect (**bold**,
   *italic*, ## heading, - list, [text](url), [[Button]](url),
   ![alt](image-url), --- divider). It is rendered to email-safe
   HTML here on the server — raw HTML from the client is never
   trusted: an explicit `html` body goes through the allowlist
   sanitizer below, and everything else is escaped first. */
const escEmail = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeEmailUrl = (u: string, image = false) =>
  (image ? /^https?:\/\/[^\s"'<>]+$/i : /^(https?:\/\/|mailto:)[^\s"'<>]+$/i).test(u.trim())
    ? u.trim() : '';

function emailInline(escaped: string): string {
  return escaped
    .replace(/\[\[([^\]]+)\]\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
      const href = safeEmailUrl(url.replace(/&amp;/g, '&'));
      return href
        ? `<a href="${escEmail(href)}" style="display:inline-block;background:#bc4309;color:#ffffff;font-weight:bold;text-decoration:none;padding:13px 30px;border-radius:999px">${label}</a>`
        : label;
    })
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, url: string) => {
      const src = safeEmailUrl(url.replace(/&amp;/g, '&'), true);
      return src
        ? `<img src="${escEmail(src)}" alt="${alt}" style="max-width:100%;height:auto;border-radius:12px">`
        : alt;
    })
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
      const href = safeEmailUrl(url.replace(/&amp;/g, '&'));
      return href
        ? `<a href="${escEmail(href)}" style="color:#bc4309;font-weight:bold">${label}</a>`
        : label;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
}

function markdownEmailHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flushPara = () => {
    if (para.length) out.push(`<p style="margin:0 0 14px">${para.map((l) => emailInline(escEmail(l))).join('<br>')}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list.length) out.push(`<ul style="margin:0 0 14px;padding-left:22px">${list.map((l) => `<li style="margin:0 0 6px">${emailInline(escEmail(l))}</li>`).join('')}</ul>`);
    list = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    if (/^-{3,}$/.test(line)) {
      flushPara(); flushList();
      out.push('<hr style="border:none;border-top:1px solid #e7d9bf;margin:22px 0">');
    } else if (/^#{1,3}\s+/.test(line)) {
      flushPara(); flushList();
      out.push(`<h2 style="font-family:Georgia,'Times New Roman',serif;font-size:20px;line-height:1.35;margin:24px 0 10px;color:#2b2118">${emailInline(escEmail(line.replace(/^#{1,3}\s+/, '')))}</h2>`);
    } else if (/^[-*]\s+/.test(line)) {
      flushPara();
      list.push(line.replace(/^[-*]\s+/, ''));
    } else if (/^\[\[[^\]]+\]\]\([^)\s]+\)$/.test(line) || /^!\[[^\]]*\]\([^)\s]+\)$/.test(line)) {
      flushPara(); flushList();
      out.push(`<p style="margin:18px 0;text-align:center">${emailInline(escEmail(line))}</p>`);
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara(); flushList();
  return out.join('');
}

function markdownEmailText(md: string): string {
  return md
    .replace(/\[\[([^\]]+)\]\]\(([^)\s]+)\)/g, '$1: $2')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '[Image: $1]')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .trim();
}

/** Allowlist sanitizer for an explicit HTML body: known tags are
    rebuilt with no attributes except safe href/src/alt; every other
    tag is dropped and all text is escaped. */
function sanitizeEmailHtml(html: string): string {
  const allowed = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'h2', 'h3', 'h4',
    'ul', 'ol', 'li', 'a', 'img', 'hr', 'div', 'span', 'blockquote']);
  const withoutDangerous = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|textarea|select|svg|math)[\s\S]*?<\/\1\s*>/gi, '');
  return withoutDangerous.split(/(<[^>]*>)/g).map((part) => {
    if (!part.startsWith('<')) return escEmail(part);
    const m = part.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)([^>]*)>$/);
    if (!m) return '';
    const [, closing, rawTag, attrs] = m;
    const tag = rawTag.toLowerCase();
    if (!allowed.has(tag)) return '';
    if (closing) return ['br', 'img', 'hr'].includes(tag) ? '' : `</${tag}>`;
    const attr = (name: string) => {
      const a = attrs.match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
      return (a?.[1] ?? a?.[2] ?? a?.[3] ?? '').replace(/&amp;/g, '&');
    };
    if (tag === 'a') {
      const href = safeEmailUrl(attr('href'));
      return href ? `<a href="${escEmail(href)}" style="color:#bc4309;font-weight:bold">` : '<a>';
    }
    if (tag === 'img') {
      const src = safeEmailUrl(attr('src'), true);
      return src
        ? `<img src="${escEmail(src)}" alt="${escEmail(attr('alt').slice(0, 200))}" style="max-width:100%;height:auto;border-radius:12px">`
        : '';
    }
    if (tag === 'p') return '<p style="margin:0 0 14px">';
    if (tag === 'h2' || tag === 'h3' || tag === 'h4')
      return `<${tag} style="font-family:Georgia,'Times New Roman',serif;margin:24px 0 10px;color:#2b2118">`;
    if (tag === 'hr') return '<hr style="border:none;border-top:1px solid #e7d9bf;margin:22px 0">';
    return `<${tag}>`;
  }).join('');
}

function htmlEmailText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h2|h3|h4|li|blockquote)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n').trim();
}

/** Branded shell around maker HTML — shared email design system
    (lib/email-design), same sheet as newsletterHtml. */
function brandedMakerHtml(subject: string, innerHtml: string, unsubscribeUrl: string, footerKind: 'newsletter' | 'direct' | 'marketing' = 'newsletter'): string {
  const reasonHtml =
    footerKind === 'direct'
      ? 'You are getting this because you have a Swalekhani account.'
      : footerKind === 'marketing'
        ? 'You are getting this because you have a Swalekhani account.<br>' +
          (unsubscribeUrl
            ? `<a href="${escEmailAttr(unsubscribeUrl)}" style="color:${EMAIL.accent}">Unsubscribe in one click</a>`
            : 'Reply STOP or write to advsanket01@gmail.com to stop marketing emails.')
        : 'You are getting this because you asked for one short email a month from Swalekhani.<br>' +
          `<a href="${escEmailAttr(unsubscribeUrl)}" style="color:${EMAIL.accent}">Unsubscribe in one click</a>`;
  return brandedEmailHtml({ subject: subject.trim(), innerHtml, reasonHtml });
}

/* ── AI email draft (Groq, same pattern as generate-letter) ─────── */
const AI_EMAIL_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.6-27b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];

async function aiEmailDraft(prompt: string, subject: string, draft: string) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null; // caller reports not-configured honestly
  const preferred = process.env.GROQ_MODEL;
  const models = preferred
    ? [preferred, ...AI_EMAIL_MODELS.filter((m) => m !== preferred)]
    : AI_EMAIL_MODELS;
  const messages = [
    {
      role: 'system',
      content:
        'You write short, warm newsletter emails for Swalekhani (swalekhani.swinfosystems.tech), ' +
        'a free letter-writing site by Swinfosystems LLP. Reply with ONLY a JSON object: ' +
        '{"subject": "...", "body": "..."}. Subject under 70 characters. Body 80-220 words, simple ' +
        'clear English, greeting first, short paragraphs separated by blank lines. You may use ' +
        '**bold**, ## for one heading, "- " list lines, and [text](url) links ONLY for URLs the ' +
        'admin gave you — never invent links, prices, dates or offers. End with a friendly sign-off ' +
        'from the Swalekhani team. No unsubscribe footer (added automatically).',
    },
    {
      role: 'user',
      content:
        `Admin request: ${prompt}` +
        (subject ? `\nCurrent subject: ${subject}` : '') +
        (draft ? `\nCurrent draft to improve/keep in spirit:\n${draft}` : ''),
    },
  ];
  const failures: string[] = [];
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens: 1200, temperature: 0.6, top_p: 0.95 }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        failures.push(`${model.split('/').pop()} (HTTP ${response.status})`);
        if (response.status === 401 || response.status === 403) {
          throw new Error('AI returned an authentication error — check GROQ_API_KEY in Vercel. Nothing was inserted.');
        }
        void errText;
        continue;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = data.choices?.[0]?.message?.content || '';
      const jsonText = content.replace(/```(?:json)?/gi, '').trim();
      const start = jsonText.indexOf('{');
      const end = jsonText.lastIndexOf('}');
      if (start < 0 || end <= start) { failures.push(`${model.split('/').pop()} (no JSON)`); continue; }
      const parsed = JSON.parse(jsonText.slice(start, end + 1)) as {
        subject?: unknown; body?: unknown;
      };
      const outSubject = String(parsed.subject || '').trim().slice(0, 200);
      const outBody = String(parsed.body || '').trim().slice(0, 20_000);
      if (!outSubject || !outBody) { failures.push(`${model.split('/').pop()} (empty draft)`); continue; }
      return { subject: outSubject, body: outBody, model };
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('AI returned')) throw err;
      failures.push(`${model.split('/').pop()} (${controller.signal.aborted ? 'timed out' : 'failed'})`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`AI returned no usable draft — all models failed: ${failures.join('; ')}. Nothing was inserted; try again.`);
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
      prompt?: string;
      html?: string;
      format?: string;
      segment?: string;
      userIds?: string[];
      extraBranches?: number;
      extraUsers?: number;
      subscriptionId?: string;
    };
    const db = getSupabaseServer();

    if (body.action === 'ai-email') {
      const prompt = String(body.prompt || '').trim();
      if (!prompt || prompt.length > 2000) throw new Error('Give the AI a short instruction (1–2,000 characters), e.g. “announce new RTI templates”.');
      const draft = await aiEmailDraft(
        prompt,
        String(body.subject || '').trim().slice(0, 200),
        String(body.text || '').trim().slice(0, 8000)
      );
      if (!draft) {
        return Response.json({
          ok: false,
          notConfigured: true,
          message: 'AI is not configured yet — GROQ_API_KEY is missing in Vercel, so no draft was generated. The editor still works fully by hand.',
        });
      }
      await audit(db, admin.userId, req, `ai-email model=${draft.model} promptChars=${prompt.length}`);
      return Response.json({
        ok: true,
        subject: draft.subject,
        body: draft.body,
        message: 'AI draft ready — review it in the preview before sending.',
      });
    }

    if (body.action === 'set-plan' && body.userId && body.plan) {
      if (!['free', 'pro', 'business', 'multi_branch', 'custom'].includes(body.plan)) throw new Error('Invalid plan');
      const { data: updated, error } = await db
        .from('cd_profiles')
        .update({ plan: body.plan, updated_at: new Date().toISOString() })
        .eq('id', body.userId)
        .select('id');
      if (error) throw error;
      if (!updated?.length) throw new Error('User profile not found — plan was NOT changed.');
      await audit(db, admin.userId, req, `set-plan user=${body.userId} plan=${body.plan}`);
      const planLabel = body.plan === 'multi_branch' ? 'Multi-Branch'
        : body.plan.charAt(0).toUpperCase() + body.plan.slice(1);
      return Response.json({ ok: true, message: `Plan changed to ${planLabel}.` });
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

    /* ── Payments: overview refresh, per-user add-ons, cancel ────── */

    if (body.action === 'payments-overview') {
      const overview = await paymentsOverview(db);
      return Response.json({
        ok: true,
        message: overview.paymentsReady || overview.subscriptionsReady
          ? 'Payments refreshed.'
          : 'Payments tables are not set up yet — run the payments migration in Supabase.',
        ...overview,
      });
    }

    if (body.action === 'set-user-addons' && body.userId) {
      const clamp = (v: unknown) => {
        const n = Math.trunc(Number(v));
        return Number.isFinite(n) ? Math.min(10000, Math.max(0, n)) : 0;
      };
      const extraBranches = clamp(body.extraBranches);
      const extraUsers = clamp(body.extraUsers);
      // Manual grants live in manual_extra_* (phase16) so the
      // add-on recompute never wipes them; fall back to the
      // materialised totals pre-migration.
      let { data: updated, error } = await db
        .from('cd_profiles')
        .update({
          manual_extra_branches: extraBranches,
          manual_extra_users: extraUsers,
          updated_at: new Date().toISOString(),
        })
        .eq('id', body.userId)
        .select('id');
      if (error) {
        const legacy = await db
          .from('cd_profiles')
          .update({
            extra_branches: extraBranches,
            extra_users: extraUsers,
            updated_at: new Date().toISOString(),
          })
          .eq('id', body.userId)
          .select('id');
        updated = legacy.data;
        error = legacy.error;
      } else if (updated?.length) {
        const { syncAddonLimits } = await import('@/lib/razorpay');
        await syncAddonLimits(db, body.userId).catch(() => {});
      }
      if (error) {
        throw new Error('Please run the payments migration first — extra branch / extra user columns are not set up yet, so nothing was saved.');
      }
      if (!updated?.length) throw new Error('No user profile found — add-ons were NOT saved.');
      await audit(db, admin.userId, req,
        `set-user-addons user=${body.userId} branches=${extraBranches} users=${extraUsers}`);
      const monthly = extraBranches * 199 + extraUsers * 49;
      return Response.json({
        ok: true,
        message: `Add-ons saved: ${extraBranches} extra branch${extraBranches === 1 ? '' : 'es'} + ${extraUsers} extra user${extraUsers === 1 ? '' : 's'} (₹${monthly.toLocaleString('en-IN')}/month).`,
      });
    }

    if (body.action === 'cancel-subscription' && body.subscriptionId) {
      const subId = String(body.subscriptionId).slice(0, 200);
      let { data: sub, error: readErr } = await db
        .from('cd_subscriptions').select('*').eq('id', subId).maybeSingle();
      if (!readErr && !sub) {
        const byRazorpay = await db.from('cd_subscriptions').select('*')
          .eq('razorpay_subscription_id', subId).maybeSingle();
        if (!byRazorpay.error) sub = byRazorpay.data;
      }
      if (readErr) {
        throw new Error('Please run the payments migration first — subscriptions are not set up yet, so nothing was cancelled.');
      }
      if (!sub) throw new Error('No subscription found with that id — nothing was cancelled.');
      const row = sub as Record<string, unknown>;
      const currentStatus = String(row.status || '');
      if (['cancelled', 'canceled', 'completed', 'expired'].includes(currentStatus)) {
        return Response.json({ ok: true, message: `Subscription is already ${currentStatus}. Nothing changed.` });
      }
      const razorpaySubId = String(
        row.razorpay_subscription_id || row.subscription_id || row.razorpay_id || ''
      );
      const status = razorpayStatus();
      let newStatus = 'cancelled';
      let viaRazorpay = false;
      if (razorpaySubId.startsWith('sub_')) {
        if (!status.configured) {
          throw new Error('Please configure Razorpay keys first — this subscription lives in Razorpay, so it was NOT cancelled.');
        }
        const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
        const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
        let res: Response;
        try {
          res = await fetch(
            `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(razorpaySubId)}/cancel`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
              },
              // Honour the period already paid for.
              body: JSON.stringify({ cancel_at_cycle_end: 1 }),
            }
          );
        } catch {
          throw new Error('Could not reach Razorpay — subscription was NOT cancelled. Try again.');
        }
        const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        if (!res.ok) {
          const desc = String(
            (payload.error as Record<string, unknown> | undefined)?.description || ''
          ).slice(0, 160);
          throw new Error(`Could not cancel in Razorpay${desc ? `: ${desc}` : ''} — subscription was NOT cancelled.`);
        }
        viaRazorpay = true;
        newStatus = String(payload.status || 'cancelled');
      }
      // Reflect locally; tolerate a missing cancel_at_period_end column.
      let upd = await db.from('cd_subscriptions')
        .update({ status: newStatus, cancel_at_period_end: true })
        .eq('id', String(row.id)).select('id');
      if (upd.error) {
        upd = await db.from('cd_subscriptions')
          .update({ status: newStatus })
          .eq('id', String(row.id)).select('id');
      }
      if (upd.error) {
        throw new Error(viaRazorpay
          ? 'Cancelled in Razorpay, but the local record could not be updated — refresh Payments to check.'
          : 'Could not update the subscription record — nothing was cancelled.');
      }
      // Like the customer cancel API: access runs to period end.
      if (row.current_end && row.user_id) {
        await db.from('cd_profiles')
          .update({ plan_expires_at: String(row.current_end) })
          .eq('id', String(row.user_id))
          .then(() => undefined, () => undefined);
      }
      await audit(db, admin.userId, req,
        `cancel-subscription id=${String(row.id)} razorpay=${razorpaySubId || 'local'} status=${newStatus}`);
      return Response.json({
        ok: true,
        message: viaRazorpay
          ? 'Subscription will cancel at the end of the current paid period (Razorpay confirmed).'
          : 'Subscription marked cancelled.',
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
      if (isSuperAdminEmail(targetEmail)) throw new Error('Admin accounts cannot be suspended.');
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

    /* ── Delete user + password reset (11c) ─────────────────────────
       Both admin-gated above like every action. Delete is audited
       BEFORE anything is removed (login-log under the admin, which
       survives, + cd_audit_log when that table exists). */

    if (body.action === 'delete-user' && body.userId) {
      if (body.userId === admin.userId) {
        throw new Error('Admin accounts cannot be deleted here — this is your own signed-in account. Nothing was deleted.');
      }
      const { data: target } = await db.auth.admin.getUserById(body.userId);
      if (!target?.user) throw new Error('That account was not found — nothing was deleted.');
      const targetEmail = (target.user.email || '').toLowerCase();
      if (isSuperAdminEmail(targetEmail)) {
        throw new Error('Admin accounts cannot be deleted here. Nothing was deleted.');
      }
      await audit(db, admin.userId, req, `delete-user user=${body.userId} email=${targetEmail}`);
      await db.from('cd_audit_log').insert({
        owner_id: admin.userId,
        actor_id: admin.userId,
        actor_email: admin.email,
        action: 'superadmin_delete_user',
        target_type: 'user',
        target_id: body.userId,
        detail: { email: targetEmail },
      }).then(() => undefined, () => undefined);

      // Every cd_* table holding this user's rows. Most FK-cascade
      // from auth.users, but the Phase 4 tables (team members,
      // change requests, letter ledger, audit log) have no FK, so
      // explicit deletes are the only way they are cleaned up.
      // Children first, profile last. A missing table (migration
      // not run) is skipped, not a failure; anything else is
      // collected and reported — never silently swallowed.
      const userRows: [string, string][] = [
        ['cd_ticket_messages', 'user_id'],
        ['cd_support_tickets', 'user_id'],
        ['cd_email_sends', 'user_id'],
        ['cd_campaigns', 'user_id'],
        ['cd_people_notes', 'user_id'],
        ['cd_databases', 'user_id'],
        ['cd_communication_profiles', 'user_id'],
        ['cd_smtp_credentials', 'user_id'],
        ['cd_templates', 'owner_id'],
        ['cd_usage_events', 'user_id'],
        ['cd_login_logs', 'user_id'],
        ['cd_change_requests', 'owner_id'],
        ['cd_letter_ledger', 'owner_id'],
        ['cd_audit_log', 'owner_id'],
        ['cd_team_members', 'owner_id'],
        ['cd_team_members', 'user_id'],
        ['cd_profiles', 'id'],
      ];
      let removedRows = 0;
      const failures: string[] = [];
      for (const [table, column] of userRows) {
        const { data: gone, error } = await db
          .from(table).delete().eq(column, body.userId).select('id');
        if (!error) { removedRows += gone?.length ?? 0; continue; }
        const code = String((error as { code?: string }).code || '');
        const msg = String((error as { message?: string }).message || '');
        if (code === 'PGRST205' || code === '42P01' ||
            /does not exist|could not find the table/i.test(msg)) continue;
        failures.push(`${table} (${msg.slice(0, 120) || 'delete failed'})`);
      }
      const { error: authErr } = await db.auth.admin.deleteUser(body.userId);
      if (authErr) failures.push(`auth account (${authErr.message.slice(0, 120)})`);
      if (failures.length) {
        return Response.json({
          ok: false,
          partial: true,
          message:
            `Partially deleted ${targetEmail || body.userId}: ${removedRows} data row(s) removed, ` +
            `but ${failures.join('; ')} failed. ` +
            (authErr
              ? 'The sign-in account still exists — refresh and try again, or delete it in Supabase Auth.'
              : 'The sign-in account is gone, but some orphan data rows remain — check the tables named above.'),
        });
      }
      return Response.json({
        ok: true,
        message: `Deleted ${targetEmail || 'the account'} permanently — sign-in account and ${removedRows} data row(s) removed. This cannot be undone.`,
      });
    }

    if (body.action === 'reset-password' && body.userId) {
      const { data: target } = await db.auth.admin.getUserById(body.userId);
      if (!target?.user) throw new Error('That account was not found — no reset email was sent.');
      const targetEmail = (target.user.email || '').toLowerCase();
      if (!targetEmail || !isValidEmail(targetEmail)) {
        throw new Error('That account has no valid email address — no reset email was sent.');
      }
      // Supabase sends the branded recovery template (custom SMTP)
      // itself; the link never passes through this panel, so it
      // cannot leak into the UI, logs or a screenshot. Canonical
      // production redirect — same Supabase project on preview, and
      // the production URL is the one allowlisted for redirects.
      const { error } = await db.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: 'https://swalekhani.swinfosystems.tech/dashboard/reset-password',
      });
      if (error) {
        if (/rate limit|too many/i.test(error.message)) {
          throw new Error('Please wait a minute before sending another reset email — Supabase rate-limited this one. Nothing was sent.');
        }
        throw new Error(`Please try again — the reset email could not be sent (${error.message.slice(0, 120)}).`);
      }
      await audit(db, admin.userId, req, `reset-password user=${body.userId} email=${targetEmail}`);
      const bannedUntil = (target.user as { banned_until?: string | null }).banned_until;
      const suspended = Boolean(bannedUntil && new Date(bannedUntil).getTime() > Date.now());
      return Response.json({
        ok: true,
        message:
          `Password reset email sent to ${targetEmail}. The link works once and expires — ` +
          'ask them to check spam if it does not arrive in a few minutes.' +
          (suspended ? ' Note: this account is suspended, so they still cannot sign in until you reactivate it.' : ''),
      });
    }

    if (body.action === 'notice-unpublish' && body.id) {
      const { data, error } = await db.from('cd_public_notices')
        .update({ status: 'draft', published_at: null, updated_at: new Date().toISOString() })
        .eq('id', body.id).select('id,title');
      if (error) throw error;
      if (!data?.length) throw new Error('Notice not found.');
      await audit(db, admin.userId, req, `notice-unpublish id=${body.id}`);
      return Response.json({ ok: true, message: 'Unpublished — hidden from the public page.' });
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


    /* ── Direct user email + Marketing segment send ───────────────
       Both go through the site's own SMTP (resolveSmtpConfig, the
       noreply/hq Zoho sender). Recipient emails are resolved
       server-side from auth — the client sends user IDs only, so a
       tampered request cannot mail arbitrary addresses. Marketing
       excludes suspended accounts and anyone who unsubscribed from
       the newsletter; subscribed readers keep their one-click
       unsubscribe link, others get a reply-STOP footer. Every send
       is audit-logged and recorded in cd_marketing_sends (phase 9
       migration; best-effort until it runs). */
    if (body.action === 'send-user-email' || body.action === 'marketing-send') {
      const subject = String(body.subject || '').trim();
      const text = String(body.text || '').trim();
      if (!subject || subject.length > 200) throw new Error('Give a subject of 1–200 characters.');
      if (!text || text.length > 20_000) throw new Error('Give a body of 1–20,000 characters.');
      const direct = body.action === 'send-user-email';
      const segment = direct ? 'direct' : String(body.segment || 'all').slice(0, 60);
      const wantedIds = direct
        ? (body.userId ? [String(body.userId)] : [])
        : Array.isArray(body.userIds) ? [...new Set(body.userIds.map(String))] : [];
      if (!wantedIds.length) throw new Error(direct ? 'No user selected.' : 'This segment has no users — nothing to send.');
      if (wantedIds.length > 500) throw new Error(`Too many recipients in one send (${wantedIds.length}, max 500). Split the segment.`);
      const { config: smtpConfig, missing } = resolveSmtpConfig();
      if (!smtpConfig) {
        return Response.json({
          ok: false, notConfigured: true,
          message: `Email sender is not configured yet — nothing was sent. Missing env var(s): ${missing.join(', ')}. Set SMTP_HOST, SMTP_USER and SMTP_PASS in Vercel, then try again.`,
        });
      }
      // Resolve recipients from auth (email + suspension), never client.
      const { data: authList } = await db.auth.admin.listUsers({ perPage: 1000 });
      const byId = new Map((authList?.users ?? []).map((u) => [u.id, u]));
      let skippedSuspended = 0;
      let skippedUnsubscribed = 0;
      const recipients: { id: string; email: string; unsubscribeUrl: string; oneClickUrl: string }[] = [];
      for (const id of wantedIds) {
        const u = byId.get(id);
        const email = normalizeEmail(u?.email || '');
        if (!u || !isValidEmail(email)) continue;
        const banned = (u as { banned_until?: string | null }).banned_until;
        if (!direct && banned && new Date(banned).getTime() > Date.now()) { skippedSuspended += 1; continue; }
        let unsubscribeUrl = '';
        let oneClickUrl = '';
        if (!direct) {
          const record = await findNewsletter(email).catch(() => undefined);
          if (record?.status === 'unsubscribed') { skippedUnsubscribed += 1; continue; }
          if (record?.status === 'subscribed' && record.token) {
            unsubscribeUrl = `https://swalekhani.swinfosystems.tech/unsubscribe?email=${encodeURIComponent(email)}&token=${record.token}`;
            oneClickUrl = `https://swalekhani.swinfosystems.tech/api/newsletter/unsubscribe?email=${encodeURIComponent(email)}&token=${record.token}`;
          }
        }
        recipients.push({ id, email, unsubscribeUrl, oneClickUrl });
      }
      if (!recipients.length) {
        throw new Error(direct
          ? 'That user has no valid email on their account — nothing was sent.'
          : 'No reachable users in this segment (suspended/unsubscribed/invalid skipped) — nothing was sent.');
      }
      await assertSmtpHost(smtpConfig.host, smtpConfig.port);
      const transporter = createNewsletterTransport(smtpConfig);
      try { await transporter.verify(); } catch (err) { throw new Error(describeSmtpError(err)); }
      const innerHtml = markdownEmailHtml(text);
      const textBody = markdownEmailText(text);
      let sent = 0;
      const failedEmails: string[] = [];
      for (const r of recipients) {
        const footer = direct
          ? ['---', 'Swalekhani — Letters that get answers.',
             'You are getting this because you have a Swalekhani account.',
             'Questions? Write to advsanket01@gmail.com — Swinfosystems LLP.'].join('\n')
          : ['---', 'Swalekhani — Letters that get answers.',
             'You are getting this because you have a Swalekhani account.',
             r.unsubscribeUrl
               ? `Unsubscribe in one click: ${r.unsubscribeUrl}`
               : 'Reply STOP or write to advsanket01@gmail.com to stop marketing emails.',
             'Swinfosystems LLP'].join('\n');
        try {
          await transporter.sendMail({
            from: smtpConfig.from,
            to: r.email,
            subject,
            text: `${textBody}\n\n${footer}`,
            html: brandedMakerHtml(subject, innerHtml, r.unsubscribeUrl, direct ? 'direct' : 'marketing'),
            headers: r.oneClickUrl ? unsubscribeHeaders(r.oneClickUrl) : undefined,
          });
          sent += 1;
        } catch { failedEmails.push(r.email); }
      }
      // Send-history row (best-effort until phase-9 migration runs).
      const { error: logError } = await db.from('cd_marketing_sends').insert({
        kind: direct ? 'direct' : 'marketing',
        segment,
        subject: subject.slice(0, 200),
        recipient_count: recipients.length,
        sent_count: sent,
        failed_count: failedEmails.length,
        created_by: admin.email,
      });
      await audit(db, admin.userId, req,
        `${body.action} segment=${segment} subject=${subject.slice(0, 60)} sent=${sent} failed=${failedEmails.length}`);
      const skippedNote = [
        skippedSuspended ? `${skippedSuspended} suspended skipped` : '',
        skippedUnsubscribed ? `${skippedUnsubscribed} unsubscribed skipped` : '',
        logError ? 'send history table not ready yet — run dashboard-phase9-marketing.sql' : '',
      ].filter(Boolean).join(' · ');
      return Response.json({
        ok: failedEmails.length === 0,
        sent, failed: failedEmails.length, recipients: recipients.length,
        message: (direct
          ? (sent ? `Email sent to ${recipients[0].email} via ${smtpConfig.from}.` : `Email to ${recipients[0].email} failed — check the SMTP sender and try again.`)
          : failedEmails.length === 0
            ? `Marketing email sent to ${sent} user(s) in segment “${segment}”.`
            : `Sent to ${sent} of ${recipients.length} — ${failedEmails.length} failed: ${failedEmails.slice(0, 5).join(', ')}`)
          + (skippedNote ? ` (${skippedNote})` : ''),
      });
    }

    if (body.action === 'newsletter-send') {
      const subject = String(body.subject || '').trim();
      const text = String(body.text || '').trim();
      const rawHtml = String(body.html || '').trim();
      if (!subject || subject.length > 200) throw new Error('Give a subject of 1–200 characters.');
      if (rawHtml.length > 60_000) throw new Error('Give an HTML body under 60,000 characters.');
      if (!text && !rawHtml) throw new Error('Give a body of 1–20,000 characters.');
      if (text.length > 20_000) throw new Error('Give a body of 1–20,000 characters.');
      // Email maker formats: explicit HTML is allowlist-sanitized;
      // format:'markdown' renders the editor dialect server-side.
      // Plain text keeps the original newsletterHtml path unchanged.
      const makerInner = rawHtml
        ? sanitizeEmailHtml(rawHtml)
        : body.format === 'markdown' ? markdownEmailHtml(text) : null;
      const textBody = rawHtml && !text
        ? htmlEmailText(rawHtml)
        : body.format === 'markdown' ? markdownEmailText(text) : text;
      if (!textBody) throw new Error('Give a body with readable text — the HTML had no text in it.');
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
            text: `${textBody}\n\n${footer}`,
            html: makerInner !== null
              ? brandedMakerHtml(subject, makerInner, unsubscribeUrl)
              : newsletterHtml(subject, text, unsubscribeUrl),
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
