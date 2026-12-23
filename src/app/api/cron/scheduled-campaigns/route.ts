/**
 * Daily cron (Phase 8, 12b + 12c) — scheduled campaigns and
 * birthday auto-send.
 *
 * Registered in vercel.json: "30 3 * * *" (03:30 UTC = 09:00 IST),
 * the once-a-day limit of the Vercel Hobby plan. So a campaign
 * scheduled for 6 pm is emailed at the NEXT 09:00 IST run, not at
 * 6 pm — the scheduling UI says this plainly. Birthdays are
 * checked for "today" in Asia/Kolkata at that morning run.
 *
 * Auth: fails closed. CRON_SECRET must be set in Vercel env;
 * Vercel sends it as "Authorization: Bearer <CRON_SECRET>" and an
 * x-cron-secret header is also accepted for manual triggers.
 * Without a matching secret nothing is read or sent.
 *
 * All data access is service-role (there is no signed-in user in a
 * cron run), so every query is scoped by the row's owner id.
 * Letters are merged server-side with the exact client merge
 * (applyFilters + mergeFields from lib/dashboard/client) and sent
 * through the owner's own default SMTP credential, logged in
 * cd_email_sends + cd_usage_events like a manual email send.
 *
 * Tolerant until supabase/dashboard-phase8-features.sql runs: a
 * missing column/table skips that section and sends nothing.
 */
import { timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  letterHtml,
  lettersUsedThisMonth,
  limitsForUser,
  makeTransporter,
  serviceClient,
  type LetterProfile,
  type SmtpRow,
} from '@/lib/dashboard/server';
import {
  applyFilters,
  isUnlimited,
  mergeFields,
  type CampaignFilter,
  type DbRow,
  type PeopleDatabase,
} from '@/lib/dashboard/client';
import {
  BIRTHDAY_TEMPLATES,
  collectBirthdays,
  istToday,
  type BirthdayLang,
} from '@/lib/dashboard/birthdays';
import { resolveClosing, type LetterLang } from '@/lib/dashboard/closing';
import { assertSmtpHost, validateProfileImageUrl } from '@/lib/security/ssrf';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const MAX_CAMPAIGNS_PER_RUN = 20;
const MAX_EMAILS_PER_CAMPAIGN = 200; // same cap as one manual send request
const MAX_BIRTHDAYS_PER_OWNER = 100;
const RUN_DEADLINE_MS = 240_000; // leave headroom inside maxDuration

interface CampaignRow {
  id: string;
  user_id: string;
  name: string;
  subject: string;
  body: string;
  comm_profile_id: string | null;
  database_id: string | null;
  filters: CampaignFilter[] | null;
  status: string;
  recipient_count: number;
  scheduled_at: string | null;
  schedule_channel: string | null;
  schedule_lang: string | null;
}

interface CommProfileRow extends LetterProfile {
  id: string;
  user_id: string;
  is_default?: boolean;
  outward_prefix?: string;
  outward_next?: number;
  closing_style?: string;
  closing_text?: string;
}

interface OwnerBirthdayRow {
  id: string;
  birthday_profile_id: string | null;
  birthday_subject: string | null;
  birthday_body: string | null;
  birthday_lang: string | null;
}

interface OutLetter {
  email: string;
  name: string;
  subject: string;
  body: string;
  toAddress: string;
  outwardNo: string;
  lang: string;
  closing: { topLines: string[]; bottomLines: { text: string; bold?: boolean }[] } | null;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function isMissingSchema(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err ?? '');
  return /column .* does not exist|relation .* does not exist|Could not find the .* (column|table)|schema cache/i.test(msg);
}

function friendlySmtpError(msg: string): string {
  if (/auth|credentials|EAUTH|535/i.test(msg))
    return 'SMTP login was rejected. Check the credential password in Manage Credentials.';
  if (/ECONN|ETIMEDOUT|ENOTFOUND|ESOCKET|greeting|timeout/i.test(msg))
    return 'Could not reach the SMTP server. Check the host/port in Manage Credentials.';
  return 'The mail server refused this email.';
}

function secretOk(req: Request): boolean {
  const secret = process.env.CRON_SECRET || '';
  if (!secret) return false; // fail closed: unconfigured = never runs
  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const provided = bearer || req.headers.get('x-cron-secret') || '';
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function defaultSmtp(db: SupabaseClient, ownerId: string): Promise<SmtpRow | null> {
  const { data, error } = await db
    .from('cd_smtp_credentials')
    .select('*')
    .eq('user_id', ownerId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  const all = (data ?? []) as SmtpRow[];
  return all.find((r) => r.is_default) ?? all[0] ?? null;
}

async function commProfiles(db: SupabaseClient, ownerId: string): Promise<CommProfileRow[]> {
  const { data, error } = await db
    .from('cd_communication_profiles')
    .select('*')
    .eq('user_id', ownerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as CommProfileRow[];
}

/** Profile with image URLs validated exactly like the manual
 *  send-campaign route (https public host or capped data URL). */
async function validatedProfile(
  profile: CommProfileRow | null
): Promise<CommProfileRow | null> {
  if (!profile) return null;
  return {
    ...profile,
    logo_url: await validateProfileImageUrl(profile.logo_url, 'logo'),
    signature_url: await validateProfileImageUrl(profile.signature_url, 'signature'),
    header_image_url: await validateProfileImageUrl(profile.header_image_url, 'header'),
    footer_image_url: await validateProfileImageUrl(profile.footer_image_url, 'footer'),
  };
}

/** Emails this owner may still send this calendar month: the
 *  smaller of the email cap and the remaining monthly letter
 *  allowance (same counting as /api/dashboard/send-campaign).
 *  Free (email locked) = 0; unlimited/postpaid letters don't cap. */
async function emailRemaining(db: SupabaseClient, ownerId: string): Promise<number> {
  const { profile, limits } = await limitsForUser(db, ownerId);
  if (!limits.emailWhatsapp || limits.emailsPerMonth <= 0) return 0;
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const { count, error } = await db
    .from('cd_email_sends')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', ownerId)
    .eq('status', 'sent')
    .gte('created_at', monthStart.toISOString());
  if (error) throw error;
  const byEmailCap = Math.max(0, limits.emailsPerMonth - (count ?? 0));
  if (
    isUnlimited(limits.lettersPerMonth) ||
    limits.billingType === 'postpaid' ||
    limits.billingType === 'contract'
  )
    return byEmailCap;
  const topUp = Math.max(0, Number(profile?.letter_credits) || 0);
  const used = await lettersUsedThisMonth(db, ownerId);
  const byLetters = Math.max(0, limits.lettersPerMonth + topUp - used);
  return Math.min(byEmailCap, byLetters);
}

/** Send merged letters via the owner's SMTP, log every result in
 *  cd_email_sends and the sent count in cd_usage_events. Mirrors
 *  the manual send-campaign route, including stopping early when
 *  auth/host failure would repeat for everyone. */
async function sendLetters(
  db: SupabaseClient,
  ownerId: string,
  campaignId: string | null,
  letters: OutLetter[],
  profile: CommProfileRow | null,
  smtp: SmtpRow
): Promise<{ sent: number; failed: number; attempted: number; firstError: string }> {
  await assertSmtpHost(smtp.host, smtp.port);
  const transporter = makeTransporter(smtp);
  const fromName = (smtp.from_name || '').replace(/[\r\n"]/g, '').trim();
  const from = fromName ? `"${fromName}" <${smtp.from_email}>` : smtp.from_email;
  let sent = 0;
  let failed = 0;
  let firstError = '';
  const logRows: Record<string, unknown>[] = [];

  for (const letter of letters) {
    try {
      await transporter.sendMail({
        from,
        to: letter.name
          ? `"${letter.name.replace(/[\r\n"]/g, '')}" <${letter.email.trim()}>`
          : letter.email.trim(),
        subject: letter.subject || '(no subject)',
        text:
          letter.body +
          (letter.closing
            ? `\n\n${[...letter.closing.topLines, ...letter.closing.bottomLines.map((l) => l.text)].join('\n')}`
            : ''),
        html: letterHtml(letter.body, profile, letter.subject, {
          toName: letter.name,
          toAddress: letter.toAddress,
          outwardNo: letter.outwardNo,
          lang: letter.lang,
          closing: letter.closing,
        }),
      });
      sent++;
      logRows.push({
        user_id: ownerId,
        campaign_id: campaignId,
        recipient_email: letter.email.trim(),
        recipient_name: letter.name || '',
        subject: letter.subject || '',
        status: 'sent',
      });
    } catch (sendErr) {
      const msg = sendErr instanceof Error ? sendErr.message : 'Send failed.';
      console.error('[cron scheduled-campaigns]', msg);
      const friendly = friendlySmtpError(msg);
      if (!firstError) firstError = friendly;
      failed++;
      logRows.push({
        user_id: ownerId,
        campaign_id: campaignId,
        recipient_email: letter.email.trim(),
        recipient_name: letter.name || '',
        subject: letter.subject || '',
        status: 'failed',
        error: friendly,
      });
      if (/auth|credentials|EAUTH|ECONN|ETIMEDOUT|ENOTFOUND/i.test(msg) && sent === 0) break;
    }
  }
  if (logRows.length) {
    const { error } = await db.from('cd_email_sends').insert(logRows);
    if (error) console.error('[cron] email log insert failed', error.message);
  }
  if (sent > 0) {
    const { error } = await db
      .from('cd_usage_events')
      .insert({ user_id: ownerId, kind: 'emails_sent', count: sent });
    if (error) console.error('[cron] usage insert failed', error.message);
    if (profile?.id) {
      // Outward numbers were printed on the sent letters — advance
      // the counter so the next batch does not repeat them.
      const { error: bumpErr } = await db
        .from('cd_communication_profiles')
        .update({ outward_next: (profile.outward_next || 1) + sent })
        .eq('id', profile.id)
        .eq('user_id', ownerId);
      if (bumpErr) console.error('[cron] outward bump failed', bumpErr.message);
    }
  }
  return { sent, failed, attempted: sent + failed, firstError };
}

function lettersForRows(
  rows: DbRow[],
  database: PeopleDatabase,
  subject: string,
  body: string,
  profile: CommProfileRow | null,
  lang: LetterLang
): OutLetter[] {
  const emailCol = database.columns.find((c) => c.type === 'email' || /email/i.test(c.key));
  const nameCol = database.columns.find((c) =>
    /^(name|full_name|customer_name)$/i.test(c.key)
  );
  const closing = resolveClosing(profile, lang);
  if (!emailCol) return [];
  return rows
    .filter((r) => EMAIL_RE.test((r[emailCol.key] || '').trim()))
    .map((r, i) => ({
      email: r[emailCol.key].trim(),
      name: nameCol ? r[nameCol.key] : '',
      subject: mergeFields(subject, r),
      body: mergeFields(body, r),
      toAddress: [r.address, r.city].filter(Boolean).join(', '),
      outwardNo: profile?.outward_next
        ? `${profile.outward_prefix || ''}${profile.outward_next + i}`
        : '',
      lang,
      closing,
    }));
}

async function setCampaignOutcome(
  db: SupabaseClient,
  id: string,
  status: string,
  note: string
): Promise<void> {
  const { error } = await db
    .from('cd_campaigns')
    .update({ status, schedule_note: note, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) console.error('[cron] campaign outcome update failed', error.message);
}

const istDateLabel = () =>
  new Date().toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
  });

/** One due scheduled campaign. Returns its outcome bucket. */
async function processCampaign(
  db: SupabaseClient,
  campaign: CampaignRow
): Promise<'sent' | 'failed' | 'ready_to_print' | 'skipped'> {
  // Claim it first: only the run that flips scheduled → sending
  // may act, so an overlapping manual trigger cannot double-send.
  const { data: claimed, error: claimErr } = await db
    .from('cd_campaigns')
    .update({ status: 'sending', updated_at: new Date().toISOString() })
    .eq('id', campaign.id)
    .eq('status', 'scheduled')
    .select('id');
  if (claimErr) throw claimErr;
  if (!claimed?.length) return 'skipped';

  const ownerId = campaign.user_id;
  const lang: LetterLang =
    campaign.schedule_lang === 'hi' || campaign.schedule_lang === 'mr'
      ? campaign.schedule_lang
      : 'en';
  try {
    if (!campaign.database_id) {
      await setCampaignOutcome(db, campaign.id, 'failed',
        'Scheduled run failed: no database is attached to this campaign. Attach one and schedule again.');
      return 'failed';
    }
    const { data: database, error: dbErr } = await db
      .from('cd_databases')
      .select('*')
      .eq('id', campaign.database_id)
      .eq('user_id', ownerId)
      .maybeSingle();
    if (dbErr) throw dbErr;
    if (!database) {
      await setCampaignOutcome(db, campaign.id, 'failed',
        'Scheduled run failed: the attached database was deleted. Attach a database and schedule again.');
      return 'failed';
    }
    const people = database as PeopleDatabase;
    const recipients = applyFilters(people.rows ?? [], campaign.filters ?? []);

    if (campaign.schedule_channel === 'print') {
      // Print channel: the server cannot print. Mark it ready and
      // leave a plain note — the owner opens it and prints. (No
      // support ticket: that queue is for users writing to admin,
      // a system-written ticket would look like the user wrote it.)
      await setCampaignOutcome(db, campaign.id, 'ready_to_print',
        `Ready to print since ${istDateLabel()} — ${recipients.length} letter${recipients.length === 1 ? '' : 's'}. Open this campaign and tap Print all.`);
      return 'ready_to_print';
    }

    // Email channel.
    const profiles = await commProfiles(db, ownerId);
    const profile = await validatedProfile(
      profiles.find((p) => p.id === campaign.comm_profile_id) ??
        profiles.find((p) => p.is_default) ??
        profiles[0] ??
        null
    );
    const allLetters = lettersForRows(
      recipients, people, campaign.subject, campaign.body, profile, lang
    );
    if (!allLetters.length) {
      await setCampaignOutcome(db, campaign.id, 'failed',
        'Scheduled run failed: no selected person has a valid email address. Check the email column and schedule again.');
      return 'failed';
    }
    const letters = allLetters.slice(0, MAX_EMAILS_PER_CAMPAIGN);
    const remaining = await emailRemaining(db, ownerId);
    if (remaining < letters.length) {
      // A campaign is all-or-nothing: partial emailing would leave
      // no clean way to send the rest. It can be rescheduled intact.
      await setCampaignOutcome(db, campaign.id, 'failed',
        remaining <= 0
          ? 'Scheduled run failed: your plan has no email allowance left this month (email needs Pro/Business). Upgrade or schedule again next month.'
          : `Scheduled run failed: only ${remaining} email(s) left on your plan this month, but this campaign needs ${letters.length}. Upgrade or schedule again next month.`);
      return 'failed';
    }
    const smtp = await defaultSmtp(db, ownerId);
    if (!smtp) {
      await setCampaignOutcome(db, campaign.id, 'failed',
        'Scheduled run failed: no SMTP credential saved. Add one in Manage Credentials and schedule again.');
      return 'failed';
    }
    const result = await sendLetters(db, ownerId, campaign.id, letters, profile, smtp);
    const truncated =
      allLetters.length > letters.length
        ? ` Only the first ${letters.length} of ${allLetters.length} people were emailed (per-run cap) — send the rest manually with a filter.`
        : '';
    if (result.sent > 0) {
      await setCampaignOutcome(db, campaign.id, 'sent',
        `Emailed ${result.sent} of ${letters.length} letter${letters.length === 1 ? '' : 's'} on ${istDateLabel()}` +
          (result.failed ? ` — ${result.failed} failed (${result.firstError})` : '.') +
          truncated);
      return 'sent';
    }
    await setCampaignOutcome(db, campaign.id, 'failed',
      `Scheduled run failed: no email could be sent. ${result.firstError || 'Check Manage Credentials and schedule again.'}`);
    return 'failed';
  } catch (err) {
    console.error('[cron] campaign failed', campaign.id, err);
    await setCampaignOutcome(db, campaign.id, 'failed',
      'Scheduled run failed unexpectedly. Check the campaign, then schedule it again.');
    return 'failed';
  }
}

interface BirthdaySummary {
  owners: number;
  sent: number;
  failed: number;
  skippedDuplicate: number;
  skippedNoSmtp: number;
  skippedPlanLimit: number;
  skipped?: string;
}

/** Birthday auto-send for every owner who turned it on. */
async function processBirthdays(
  db: SupabaseClient,
  deadline: number
): Promise<BirthdaySummary> {
  const summary: BirthdaySummary = {
    owners: 0, sent: 0, failed: 0,
    skippedDuplicate: 0, skippedNoSmtp: 0, skippedPlanLimit: 0,
  };
  const { data: owners, error } = await db
    .from('cd_profiles')
    .select('id,birthday_profile_id,birthday_subject,birthday_body,birthday_lang')
    .eq('birthday_auto_send', true)
    .limit(500);
  if (error) {
    if (isMissingSchema(error)) return { ...summary, skipped: 'migration-not-run' };
    throw error;
  }
  const today = istToday();
  const fmtOcc = (o: { year: number; month: number; day: number }) =>
    new Date(Date.UTC(o.year, o.month - 1, o.day)).toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    });

  for (const owner of (owners ?? []) as OwnerBirthdayRow[]) {
    if (Date.now() > deadline) break;
    summary.owners++;
    const ownerId = owner.id;
    try {
      const { data: dbs, error: dbErr } = await db
        .from('cd_databases')
        .select('*')
        .eq('user_id', ownerId);
      if (dbErr) throw dbErr;
      const todays = collectBirthdays((dbs ?? []) as PeopleDatabase[])
        .filter((e) => e.daysLeft === 0 && EMAIL_RE.test(e.email.trim()))
        .slice(0, MAX_BIRTHDAYS_PER_OWNER);
      if (!todays.length) continue;

      const smtp = await defaultSmtp(db, ownerId);
      if (!smtp) {
        // No claim rows written: if they add SMTP and the cron is
        // re-triggered today, the letters can still go.
        summary.skippedNoSmtp += todays.length;
        continue;
      }
      // Birthdays cannot wait for next month, so send as many as
      // the plan allowance covers instead of failing the whole day.
      const remaining = await emailRemaining(db, ownerId);
      if (remaining <= 0) {
        summary.skippedPlanLimit += todays.length;
        continue;
      }
      const due = todays.slice(0, remaining);
      summary.skippedPlanLimit += todays.length - due.length;

      const profiles = await commProfiles(db, ownerId);
      const profile = await validatedProfile(
        profiles.find((p) => p.id === owner.birthday_profile_id) ??
          profiles.find((p) => p.is_default) ??
          profiles[0] ??
          null
      );
      const lang: BirthdayLang =
        owner.birthday_lang === 'hi' || owner.birthday_lang === 'mr'
          ? owner.birthday_lang
          : 'en';
      const subjectTpl = owner.birthday_subject?.trim()
        ? owner.birthday_subject
        : BIRTHDAY_TEMPLATES[lang].subject;
      const bodyTpl = owner.birthday_body?.trim()
        ? owner.birthday_body
        : BIRTHDAY_TEMPLATES[lang].body;
      const closing = resolveClosing(profile, lang);
      let outwardUsed = 0;

      for (const entry of due) {
        if (Date.now() > deadline) break;
        const personKey = `${entry.email.trim().toLowerCase()}|${entry.dob.month}-${entry.dob.day}`;
        // Claim BEFORE sending. The unique (owner, person, year)
        // key is the duplicate wall: a second run today, or an
        // overlapping run, skips this person. A previously failed
        // row may be re-claimed by a later run the same day.
        let claimId: number | null = null;
        const { data: inserted, error: insErr } = await db
          .from('cd_birthday_sends')
          .insert({
            user_id: ownerId,
            person_key: personKey,
            person_name: entry.name,
            recipient_email: entry.email.trim(),
            send_year: today.year,
            status: 'sending',
          })
          .select('id')
          .single();
        if (!insErr && inserted) {
          claimId = inserted.id as number;
        } else if (insErr && (insErr as { code?: string }).code === '23505') {
          const { data: existing } = await db
            .from('cd_birthday_sends')
            .select('id,status')
            .eq('user_id', ownerId)
            .eq('person_key', personKey)
            .eq('send_year', today.year)
            .maybeSingle();
          if (existing?.status === 'failed') {
            const { data: reclaimed } = await db
              .from('cd_birthday_sends')
              .update({ status: 'sending', error: '', updated_at: new Date().toISOString() })
              .eq('id', existing.id)
              .eq('status', 'failed')
              .select('id');
            if (reclaimed?.length) claimId = existing.id as number;
          }
          if (claimId === null) {
            summary.skippedDuplicate++;
            continue;
          }
        } else if (insErr) {
          if (isMissingSchema(insErr)) return { ...summary, skipped: 'migration-not-run' };
          throw insErr;
        }
        if (claimId === null) {
          summary.skippedDuplicate++;
          continue;
        }

        const mergeRow: DbRow = {
          ...entry.row,
          name: entry.name,
          birthday_date: fmtOcc(entry.next),
          age: entry.turningAge ? String(entry.turningAge) : '',
        };
        const letter: OutLetter = {
          email: entry.email.trim(),
          name: entry.name,
          subject: mergeFields(subjectTpl, mergeRow),
          body: mergeFields(bodyTpl, mergeRow),
          toAddress: [entry.row.address, entry.row.city].filter(Boolean).join(', '),
          outwardNo: profile?.outward_next
            ? `${profile.outward_prefix || ''}${profile.outward_next + outwardUsed}`
            : '',
          lang,
          closing,
        };
        // One letter at a time so the claim row records this
        // person's own outcome. sendLetters also writes the
        // cd_email_sends log + usage + outward bump per send; the
        // profile copy is advanced locally to match.
        const result = await sendLetters(db, ownerId, null, [letter], profile, smtp);
        if (result.sent > 0) {
          summary.sent++;
          outwardUsed++;
          if (profile) profile.outward_next = (profile.outward_next || 1) + 1;
          await db
            .from('cd_birthday_sends')
            .update({ status: 'sent', error: '', updated_at: new Date().toISOString() })
            .eq('id', claimId);
        } else {
          summary.failed++;
          await db
            .from('cd_birthday_sends')
            .update({
              status: 'failed',
              error: result.firstError || 'Send failed.',
              updated_at: new Date().toISOString(),
            })
            .eq('id', claimId);
          // Auth/host failure will repeat for everyone — stop this
          // owner. Unclaimed people stay claimable on a re-trigger.
          if (/SMTP login|Could not reach/.test(result.firstError)) break;
        }
      }
    } catch (err) {
      console.error('[cron] birthday owner failed', ownerId, err);
      summary.failed++;
    }
  }
  return summary;
}

async function handler(req: Request): Promise<Response> {
  if (!process.env.CRON_SECRET) {
    console.error('[cron] CRON_SECRET is not set — refusing to run.');
    return Response.json(
      { ok: false, error: 'Cron is not configured (CRON_SECRET missing).' },
      { status: 503 }
    );
  }
  if (!secretOk(req)) {
    return Response.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }
  const deadline = Date.now() + RUN_DEADLINE_MS;
  try {
    const db = serviceClient();
    const campaigns = { due: 0, sent: 0, failed: 0, readyToPrint: 0, skipped: 0 } as {
      due: number; sent: number; failed: number; readyToPrint: number;
      skipped: number; skippedReason?: string;
    };
    const { data: due, error: dueErr } = await db
      .from('cd_campaigns')
      .select('*')
      .eq('status', 'scheduled')
      .lte('scheduled_at', new Date().toISOString())
      .order('scheduled_at', { ascending: true })
      .limit(MAX_CAMPAIGNS_PER_RUN);
    if (dueErr) {
      if (!isMissingSchema(dueErr)) throw dueErr;
      campaigns.skippedReason = 'migration-not-run';
    } else {
      campaigns.due = due?.length ?? 0;
      for (const campaign of (due ?? []) as CampaignRow[]) {
        if (Date.now() > deadline) {
          campaigns.skipped++;
          continue;
        }
        const outcome = await processCampaign(db, campaign);
        if (outcome === 'sent') campaigns.sent++;
        else if (outcome === 'failed') campaigns.failed++;
        else if (outcome === 'ready_to_print') campaigns.readyToPrint++;
        else campaigns.skipped++;
      }
    }
    const birthdays = await processBirthdays(db, deadline);
    // Counts only — no names/emails in cron logs or responses.
    return Response.json({ ok: true, campaigns, birthdays });
  } catch (err) {
    console.error('[cron scheduled-campaigns]', err);
    return Response.json(
      { ok: false, error: 'Cron run failed. See server logs.' },
      { status: 500 }
    );
  }
}

export const GET = handler;
export const POST = handler;
