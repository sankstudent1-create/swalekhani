'use client';

/**
 * Birthdays: real upcoming birthdays from date-of-birth columns in
 * the user's databases (Asia/Kolkata today). Send birthday letters
 * by email, print/download bulk PDF, or WhatsApp — for today, next
 * 7/30 days, a chosen month, or a custom date range.
 */
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  dashboardApi,
  fetchLetterBalance,
  getDashboardClient,
  isMissingColumnError,
  logUsage,
  mergeFields,
  resolveWorkspace,
  pickSenderProfile,
  rememberSenderProfile,
  type CommProfile,
  type LetterTemplate,
  type PeopleDatabase,
} from '@/lib/dashboard/client';
import {
  BIRTHDAY_TEMPLATES,
  collectBirthdays,
  dateKey,
  istToday,
  occurrenceInRange,
  type BirthdayEntry,
  type BirthdayLang,
} from '@/lib/dashboard/birthdays';
import { resolveClosing } from '@/lib/dashboard/closing';
import styles from '../dashboard.module.css';
import { SectionScene } from '../mascot';
import { useMessageToasts, humanError, toast } from '../ui';
import { fmtDateTime, humanSendError } from '../format';
import { BrandLogo } from '../logo';
import {
  IconCake, IconPrinter, IconDownload, IconSend, IconChat,
  IconCheck, IconDatabase, IconMail, IconUsers,
} from '../icons';

type Period = 'today' | 'week' | 'month30' | 'month' | 'custom';

interface ShownEntry {
  entry: BirthdayEntry;
  occ: { year: number; month: number; day: number };
  daysLeft: number;
  turningAge: number | null;
}

interface EmailLetter {
  email: string;
  name: string;
  subject: string;
  body: string;
  toAddress: string;
  outwardNo: string;
  lang: string;
  closing: { topLines: string[]; bottomLines: { text: string; bold?: boolean }[] } | null;
}
interface EmailJob {
  phase: 'confirm' | 'sending' | 'done';
  letters: EmailLetter[];
  skipped: number;
  sent: number;
  failed: number;
  failures: { email: string; error: string }[];
  failedLetters: EmailLetter[];
  from: string;
  minimised: boolean;
  stopped: boolean;
  remaining: number;
}

const fmtOcc = (o: { year: number; month: number; day: number }) =>
  new Date(Date.UTC(o.year, o.month - 1, o.day)).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });

function BirthdaysInner() {
  const params = useSearchParams();
  const [databases, setDatabases] = useState<PeopleDatabase[]>([]);
  const [profiles, setProfiles] = useState<CommProfile[]>([]);
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>(
    params.get('period') === 'today' ? 'today' : 'week'
  );
  const today = istToday();
  const [monthPick, setMonthPick] = useState(
    `${today.year}-${String(today.month).padStart(2, '0')}`
  );
  const [fromDate, setFromDate] = useState(dateKey(today.year, today.month, today.day));
  const [toDate, setToDate] = useState(() => {
    const d = new Date(Date.UTC(today.year, today.month - 1, today.day) + 30 * 86400000);
    return dateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [lang, setLang] = useState<BirthdayLang>('en');
  const [subject, setSubject] = useState(BIRTHDAY_TEMPLATES.en.subject);
  const [body, setBody] = useState(BIRTHDAY_TEMPLATES.en.body);
  const [profileId, setProfileId] = useState('');
  const [busy, setBusy] = useState('');
  const [emailWhatsappLocked, setEmailWhatsappLocked] = useState(false);
  useEffect(() => {
    fetchLetterBalance()
      .then((r) => { if (r) setEmailWhatsappLocked(!r.balance.plan.emailWhatsapp); })
      .catch(() => {});
  }, []);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useMessageToasts(error, notice);
  const [emailJob, setEmailJob] = useState<EmailJob | null>(null);
  const runRef = useRef<{ running: boolean; stop: boolean }>({ running: false, stop: false });
  // Phase 8 birthday auto-send (12c). Settings live on cd_profiles;
  // the letter editor below is the template that gets saved.
  const [autoSend, setAutoSend] = useState(false);
  const [savedAuto, setSavedAuto] = useState<{
    on: boolean; profileId: string; subject: string;
  } | null>(null);
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoMissing, setAutoMissing] = useState(false);
  const [ownerId, setOwnerId] = useState('');
  const [birthdayLog, setBirthdayLog] = useState<
    { id: number; person_name: string; recipient_email: string; status: string; error: string; created_at: string }[]
  >([]);

  useEffect(() => {
    (async () => {
      const supabase = getDashboardClient();
      const ws = await resolveWorkspace().catch(() => null);
      const { data: auth } = await supabase.auth.getUser();
      const oid = ws?.ownerId ?? auth.user?.id ?? '';
      setOwnerId(oid);
      const [d, p, t] = await Promise.all([
        supabase.from('cd_databases').select('*').order('created_at', { ascending: false }),
        supabase.from('cd_communication_profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('cd_templates').select('*').order('updated_at', { ascending: false }),
      ]);
      setDatabases((d.data as PeopleDatabase[]) ?? []);
      const ps = (p.data as CommProfile[]) ?? [];
      setProfiles(ps);
      const def = pickSenderProfile(ps, oid);
      if (def) setProfileId(def.id);
      setTemplates((t.data as LetterTemplate[]) ?? []);
      // Auto-send settings (tolerant until phase-8 migration runs).
      if (oid) {
        const { data: prof, error: profErr } = await supabase
          .from('cd_profiles')
          .select('birthday_auto_send,birthday_profile_id,birthday_subject,birthday_body,birthday_lang')
          .eq('id', oid)
          .maybeSingle();
        if (profErr) {
          if (isMissingColumnError(profErr)) setAutoMissing(true);
        } else if (prof) {
          const on = Boolean(prof.birthday_auto_send);
          setAutoSend(on);
          setSavedAuto({
            on,
            profileId: (prof.birthday_profile_id as string) || '',
            subject: (prof.birthday_subject as string) || '',
          });
          // Show the saved auto-send letter in the editor, so what
          // you see is what the daily check will send.
          if (prof.birthday_subject) setSubject(prof.birthday_subject as string);
          if (prof.birthday_body) setBody(prof.birthday_body as string);
          if (prof.birthday_lang === 'hi' || prof.birthday_lang === 'mr' || prof.birthday_lang === 'en')
            setLang(prof.birthday_lang);
          if (prof.birthday_profile_id && ps.some((x) => x.id === prof.birthday_profile_id))
            setProfileId(prof.birthday_profile_id as string);
        }
        // Last auto-sends (table may not exist yet — then no log shown).
        const { data: log } = await supabase
          .from('cd_birthday_sends')
          .select('id,person_name,recipient_email,status,error,created_at')
          .eq('user_id', oid)
          .order('created_at', { ascending: false })
          .limit(10);
        if (log) setBirthdayLog(log as typeof birthdayLog);
      }
      setLoading(false);
    })();
  }, []);

  /** Save auto-send on/off + the current sender profile, language,
   *  subject and letter as the auto-send template. */
  async function saveAutoSettings() {
    if (autoSend && (!subject.trim() || !body.trim())) {
      toast('Write the birthday subject and letter below first, then save auto-send.', true);
      return;
    }
    setAutoBusy(true);
    try {
      const { data, error: err } = await getDashboardClient()
        .from('cd_profiles')
        .update({
          birthday_auto_send: autoSend,
          birthday_profile_id: profileId || null,
          birthday_subject: subject,
          birthday_body: body,
          birthday_lang: lang,
        })
        .eq('id', ownerId)
        .select('id');
      if (err) throw err;
      if (!data?.length) {
        toast('Only the account owner can change birthday auto-send settings.', true);
        return;
      }
      setSavedAuto({ on: autoSend, profileId, subject });
      setAutoMissing(false);
      toast(
        autoSend
          ? 'Birthday auto-send is ON. Today’s birthdays are emailed at the daily 9:00 am IST check, once per person per year.'
          : 'Birthday auto-send is OFF. No birthday emails will be sent automatically.'
      );
    } catch (err) {
      toast(
        isMissingColumnError(err)
          ? 'Birthday auto-send needs the one-time database update (dashboard-phase8-features.sql) — ask the admin to run it, then save again.'
          : humanError(err, 'Could not save birthday auto-send settings.'),
        true
      );
      if (isMissingColumnError(err)) setAutoMissing(true);
    } finally {
      setAutoBusy(false);
    }
  }

  const all = useMemo(() => collectBirthdays(databases), [databases]);
  const profile = profiles.find((p) => p.id === profileId) ?? null;

  const shown: ShownEntry[] = useMemo(() => {
    const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
    const withOcc = (entry: BirthdayEntry, occ: ShownEntry['occ']): ShownEntry => ({
      entry,
      occ,
      daysLeft: Math.round((Date.UTC(occ.year, occ.month - 1, occ.day) - todayUtc) / 86400000),
      turningAge:
        entry.dob.year !== null && occ.year - entry.dob.year >= 1 && occ.year - entry.dob.year <= 120
          ? occ.year - entry.dob.year
          : null,
    });
    let list: ShownEntry[] = [];
    if (period === 'today') list = all.filter((e) => e.daysLeft === 0).map((e) => withOcc(e, e.next));
    else if (period === 'week') list = all.filter((e) => e.daysLeft < 7).map((e) => withOcc(e, e.next));
    else if (period === 'month30') list = all.filter((e) => e.daysLeft < 30).map((e) => withOcc(e, e.next));
    else {
      let from = fromDate;
      let to = toDate;
      if (period === 'month') {
        const [y, m] = monthPick.split('-').map(Number);
        if (!y || !m) return [];
        from = dateKey(y, m, 1);
        to = dateKey(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate());
      }
      if (!from || !to || from > to) return [];
      list = all.flatMap((e) => {
        const occ = occurrenceInRange(e, from, to);
        return occ ? [withOcc(e, occ)] : [];
      });
    }
    return list.sort(
      (a, b) =>
        dateKey(a.occ.year, a.occ.month, a.occ.day).localeCompare(
          dateKey(b.occ.year, b.occ.month, b.occ.day)
        ) || a.entry.name.localeCompare(b.entry.name)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, period, monthPick, fromDate, toDate]);

  // Default: everyone in the shown period selected.
  const shownKey = shown.map((s) => s.entry.id).join(',');
  useEffect(() => {
    setSelected(new Set(shown.map((s) => s.entry.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownKey]);

  const chosen = shown.filter((s) => selected.has(s.entry.id));
  const groups = useMemo(() => {
    const map = new Map<string, ShownEntry[]>();
    for (const s of shown) {
      const k = dateKey(s.occ.year, s.occ.month, s.occ.day);
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()];
  }, [shown]);

  const counts = {
    today: all.filter((e) => e.daysLeft === 0).length,
    week: all.filter((e) => e.daysLeft < 7).length,
    month30: all.filter((e) => e.daysLeft < 30).length,
  };

  function rowForMerge(s: ShownEntry) {
    return {
      ...s.entry.row,
      name: s.entry.name,
      birthday_date: fmtOcc(s.occ),
      age: s.turningAge ? String(s.turningAge) : '',
    };
  }

  function pickLang(next: BirthdayLang) {
    setLang(next);
    setSubject(BIRTHDAY_TEMPLATES[next].subject);
    setBody(BIRTHDAY_TEMPLATES[next].body);
  }

  function waLink(s: ShownEntry): string {
    const digits = s.entry.phone.replace(/\D/g, '');
    const intl = digits.length === 10 ? `91${digits}` : digits;
    return `https://wa.me/${intl}?text=${encodeURIComponent(mergeFields(body, rowForMerge(s)))}`;
  }

  async function bumpOutward(count: number) {
    if (!profile?.id || !count) return;
    const next = (profile.outward_next || 1) + count;
    await getDashboardClient()
      .from('cd_communication_profiles')
      .update({ outward_next: next })
      .eq('id', profile.id);
    setProfiles((cur) => cur.map((p) => (p.id === profile.id ? { ...p, outward_next: next } : p)));
  }

  async function outputPdf(mode: 'print' | 'download') {
    if (!chosen.length) {
      setError('Select at least one person first.');
      return;
    }
    if (!body.trim()) {
      setError('Write the birthday letter first.');
      return;
    }
    // Monthly letter limit (print/PDF/email all count), checked
    // fresh. Unlimited/postpaid never block; unknown balance
    // (offline/pre-migration) never blocks either.
    const fresh = await fetchLetterBalance().catch(() => null);
    const bal = fresh?.balance ?? null;
    if (bal && !bal.unlimited && !bal.postpaid && chosen.length > bal.balance) {
      const msg =
        `This needs ${chosen.length.toLocaleString('en-IN')} letters, but your balance is ` +
        `${bal.balance.toLocaleString('en-IN')} on the ${bal.plan.name} plan. ` +
        'Add the ₹199 pack (500 letters) or upgrade on the Plan page — nothing was printed and no outward number was used.';
      setError(msg);
      toast(msg, true);
      return;
    }
    setBusy(mode);
    setError('');
    try {
      const { buildCampaignPdf } = await import('@/lib/dashboard/pdf');
      const blob = await buildCampaignPdf({
        subject,
        body,
        profile,
        recipients: chosen.map(rowForMerge),
        outwardStart: profile?.outward_next || undefined,
        lang,
      });
      const url = URL.createObjectURL(blob);
      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = url;
        a.download = 'birthday-letters.pdf';
        a.click();
        // Outward numbers burn only after the output succeeded.
        await bumpOutward(chosen.length);
        await logUsage('letters_downloaded', chosen.length);
        setNotice(`Downloaded ${chosen.length} birthday letter${chosen.length === 1 ? '' : 's'} in one PDF.`);
      } else {
        const win = window.open(url, '_blank');
        if (!win) {
          setError('Your browser blocked the print popup. Allow popups for this site, then tap Print again — or use Download PDF. No outward number was used.');
          toast('Print popup blocked — allow popups or download the PDF', true);
          return;
        }
        await bumpOutward(chosen.length);
        await logUsage('letters_printed', chosen.length);
        setNotice(`Opened ${chosen.length} birthday letters as a PDF — press Print there.`);
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(humanError(err, 'Could not create the PDF.'));
    } finally {
      setBusy('');
    }
  }

  async function openEmailPopup() {
    if (busy) return;
    setBusy('email-open'); // instant spinner while balance/SMTP load
    try {
    const emailable = chosen.filter((s) =>
      /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.entry.email.trim())
    );
    if (!emailable.length) {
      setError('No selected person has a valid email address. Add an email column in your database, or use Print / WhatsApp.');
      return;
    }
    if (!body.trim()) {
      setError('Write the birthday letter first.');
      return;
    }
    const fresh = await fetchLetterBalance().catch(() => null);
    const bal = fresh?.balance ?? null;
    if (bal && !bal.plan.emailWhatsapp) {
      const msg = 'Email sending is locked on the Free Trial plan. Upgrade to Pro (₹499/month) to unlock email and WhatsApp.';
      setError(msg);
      toast(msg, true);
      return;
    }
    if (bal && !bal.unlimited && !bal.postpaid && emailable.length > bal.balance) {
      const msg =
        `This email send needs ${emailable.length.toLocaleString('en-IN')} letters, but your balance is ` +
        `${bal.balance.toLocaleString('en-IN')} on the ${bal.plan.name} plan. ` +
        'Add the ₹199 pack (500 letters) or upgrade on the Plan page — nothing was sent.';
      setError(msg);
      toast(msg, true);
      return;
    }
    setError('');
    const closing = resolveClosing(profile, lang);
    const letters: EmailLetter[] = emailable.map((s, i) => ({
      email: s.entry.email.trim(),
      name: s.entry.name,
      subject: mergeFields(subject, rowForMerge(s)),
      body: mergeFields(body, rowForMerge(s)),
      toAddress: [s.entry.row.address, s.entry.row.city].filter(Boolean).join(', '),
      outwardNo: profile?.outward_next
        ? `${profile.outward_prefix || ''}${profile.outward_next + i}`
        : '',
      lang,
      closing,
    }));
    let from = '';
    try {
      const { data } = await getDashboardClient()
        .from('cd_smtp_credentials')
        .select('from_email,from_name,is_default')
        .order('created_at', { ascending: true });
      const rows = (data as { from_email: string; from_name: string; is_default: boolean }[]) ?? [];
      const cred = rows.find((r) => r.is_default) ?? rows[0];
      if (cred) from = cred.from_name ? `${cred.from_name} <${cred.from_email}>` : cred.from_email;
    } catch {
      /* popup explains and blocks sending */
    }
    setEmailJob({
      phase: 'confirm', letters, skipped: chosen.length - emailable.length,
      sent: 0, failed: 0, failures: [], failedLetters: [], from,
      minimised: false, stopped: false, remaining: letters.length,
    });
    } finally {
      setBusy((cur) => (cur === 'email-open' ? '' : cur));
    }
  }

  async function runEmailChunks(job: EmailJob) {
    if (runRef.current.running) return;
    runRef.current = { running: true, stop: false };
    setBusy('email');
    setError('');
    const CHUNK = 10;
    const chunks: EmailLetter[][] = [];
    for (let i = 0; i < job.letters.length; i += CHUNK) chunks.push(job.letters.slice(i, i + CHUNK));
    let sent = 0;
    let failed = 0;
    const failures: { email: string; error: string }[] = [];
    const failedLetters: EmailLetter[] = [];
    let stopped = false;
    setEmailJob((j) => (j ? { ...j, phase: 'sending', minimised: false } : j));
    try {
      for (let ci = 0; ci < chunks.length; ci++) {
        const chunk = chunks[ci];
        try {
          const result = await dashboardApi<{
            sent: number; failed: number; from: string;
            failures?: { email: string; error: string }[];
          }>('/api/dashboard/send-campaign', {
            method: 'POST',
            body: JSON.stringify({ letters: chunk, attachPdf: false, profile: profile ?? null }),
          });
          sent += result.sent;
          failed += Math.max(result.failed, chunk.length - result.sent);
          const cf = result.failures ?? [];
          failures.push(...cf);
          const failedEmails = new Set(cf.map((f) => f.email.toLowerCase()));
          const accounted = result.sent + result.failed;
          chunk.forEach((letter, li) => {
            if (failedEmails.has(letter.email.toLowerCase()) || li >= accounted) failedLetters.push(letter);
          });
          if (result.sent > 0) {
            await logUsage('emails_sent', result.sent);
            await bumpOutward(result.sent);
          }
          if (result.from) setEmailJob((j) => (j ? { ...j, from: result.from } : j));
        } catch (chunkErr) {
          // Ambiguous failure: stop, never auto-retry (no duplicates).
          const msg = chunkErr instanceof Error ? chunkErr.message : 'Send failed.';
          failed += chunk.length;
          failures.push({ email: chunk[0]?.email || '', error: msg });
          failedLetters.push(...chunk);
          stopped = true;
          setError(`Sending stopped after a connection problem (${msg}). Letters already sent were not re-sent. Check Analytics → Email log before retrying.`);
          break;
        }
        setEmailJob((j) =>
          j ? { ...j, sent, failed, failures: [...failures], failedLetters: [...failedLetters], remaining: job.letters.length - sent - failed } : j
        );
        if (runRef.current.stop && ci < chunks.length - 1) {
          stopped = true;
          break;
        }
      }
    } finally {
      runRef.current.running = false;
      setBusy('');
      setEmailJob((j) =>
        j
          ? { ...j, phase: 'done', sent, failed, failures, failedLetters, stopped, remaining: Math.max(0, job.letters.length - sent - failed), minimised: false }
          : j
      );
      if (sent > 0)
        setNotice(`Emailed ${sent} birthday letter${sent === 1 ? '' : 's'}${failed ? ` — ${failed} failed (see popup).` : '. All delivered to SMTP.'}`);
    }
  }

  const periodBtn = (value: Period, label: string) => (
    <button
      type="button"
      className={`${styles.categoryChip} ${period === value ? styles.categoryChipActive : ''}`}
      onClick={() => setPeriod(value)}
    >
      {label}
    </button>
  );

  const preview = chosen[0] ?? shown[0];

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>Birthdays</h1>
        <p className={styles.sub}>
          Real birthdays from date-of-birth columns in your databases (India time). Pick a
          period, select people, then email, print or WhatsApp their birthday letters.
        </p>
        </div>
        <SectionScene scene="birthdays" />
      </div>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className={styles.statGrid} style={{ marginBottom: 18 }}>
        <button type="button" className={`${styles.bigStat} ${period === 'today' ? styles.bigStatFilled : ''}`} onClick={() => setPeriod('today')} style={{ textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
          <span className={styles.bigStatLabel}>Today</span>
          <div className={styles.bigStatNum}>{counts.today}</div>
          <span className={styles.bigStatSub}>birthday{counts.today === 1 ? '' : 's'} today</span>
        </button>
        <button type="button" className={`${styles.bigStat} ${period === 'week' ? styles.bigStatFilled : ''}`} onClick={() => setPeriod('week')} style={{ textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
          <span className={styles.bigStatLabel}>Next 7 days</span>
          <div className={styles.bigStatNum}>{counts.week}</div>
          <span className={styles.bigStatSub}>including today</span>
        </button>
        <button type="button" className={`${styles.bigStat} ${period === 'month30' ? styles.bigStatFilled : ''}`} onClick={() => setPeriod('month30')} style={{ textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}>
          <span className={styles.bigStatLabel}>Next 30 days</span>
          <div className={styles.bigStatNum}>{counts.month30}</div>
          <span className={styles.bigStatSub}>including today</span>
        </button>
        <div className={styles.bigStat}>
          <span className={styles.bigStatLabel}>People with birthdays</span>
          <div className={styles.bigStatNum}>{all.length}</div>
          <span className={styles.bigStatSub}>across {databases.length} database{databases.length === 1 ? '' : 's'}</span>
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 18 }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 17, display: 'flex', gap: 9, alignItems: 'center' }}>
          <IconCake size={19} /> Birthday auto-send
          {savedAuto && (
            <span className={`${styles.pill} ${savedAuto.on ? styles.pillSuccess : styles.pillNeutral}`}>
              {savedAuto.on ? 'On' : 'Off'}
            </span>
          )}
        </h3>
        <p className={styles.muted} style={{ margin: '0 0 12px' }}>
          When on, the server checks once a day at 9:00 am IST and emails that day’s
          birthday people through your own SMTP — once per person per year, never twice.
          It uses the sender profile, subject and letter saved from the birthday letter
          editor on this page. Editing the letter does not change auto-send until you save here.
          People without a valid email are skipped. Email needs a Pro/Business plan
          and a saved SMTP credential.{' '}
          <Link href="/dashboard/credentials">Manage Credentials</Link>
        </p>
        {autoMissing && (
          <p className={styles.muted} style={{ margin: '0 0 12px' }}>
            Auto-send needs the one-time database update
            (dashboard-phase8-features.sql) before it can be saved.
          </p>
        )}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <label
            style={{
              display: 'flex', gap: 9, alignItems: 'center',
              fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={autoSend}
              onChange={(e) => setAutoSend(e.target.checked)}
              aria-label="Turn birthday auto-send on or off"
              style={{ width: 19, height: 19, accentColor: '#ea580c' }}
            />
            Email birthday letters automatically
          </label>
          <button
            type="button"
            className={styles.btn}
            disabled={autoBusy || !ownerId}
            onClick={saveAutoSettings}
          >
            {autoBusy ? 'Saving…' : 'Save auto-send settings'}
          </button>
          {savedAuto?.on && (
            <span className={styles.muted} style={{ fontSize: 13 }}>
              Saved: sender{' '}
              {profiles.find((p) => p.id === savedAuto.profileId)?.name || 'default profile'}
              {savedAuto.subject ? ` · “${savedAuto.subject}”` : ''}
            </span>
          )}
        </div>
        {birthdayLog.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <strong style={{ fontSize: 13.5 }}>Last auto-sends</strong>
            <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
              {birthdayLog.map((row) => (
                <div
                  key={row.id}
                  style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}
                >
                  <span
                    className={`${styles.pill} ${
                      row.status === 'sent'
                        ? styles.pillSuccess
                        : row.status === 'failed'
                          ? styles.pillDanger
                          : styles.pillWarning
                    }`}
                  >
                    {row.status}
                  </span>
                  <span style={{ overflowWrap: 'anywhere' }}>
                    {row.person_name || row.recipient_email}
                    {row.person_name && row.recipient_email ? ` · ${row.recipient_email}` : ''}
                  </span>
                  <span className={styles.muted}>{fmtDateTime(row.created_at)}</span>
                  {row.error && <span className={styles.muted}>{row.error}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={styles.card} style={{ marginBottom: 18 }}>
        <div className={styles.categoryChips} style={{ marginBottom: 14 }}>
          {periodBtn('today', 'Today')}
          {periodBtn('week', 'Next 7 days')}
          {periodBtn('month30', 'Next 30 days')}
          {periodBtn('month', 'Specific month')}
          {periodBtn('custom', 'Custom period')}
        </div>
        {period === 'month' && (
          <div className={styles.field} style={{ maxWidth: 260 }}>
            <label className={styles.label}>Month</label>
            <input type="month" className={styles.input} value={monthPick} onChange={(e) => setMonthPick(e.target.value)} />
          </div>
        )}
        {period === 'custom' && (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div className={styles.field} style={{ minWidth: 'min(200px, 100%)' }}>
              <label className={styles.label}>From</label>
              <input type="date" className={styles.input} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className={styles.field} style={{ minWidth: 'min(200px, 100%)' }}>
              <label className={styles.label}>To</label>
              <input type="date" className={styles.input} value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
          </div>
        )}

        {loading ? (
          <div className={styles.skeleton} />
        ) : databases.length === 0 ? (
          <div className={styles.emptyState}>
            <BrandLogo size={84} />
            <h3 style={{ margin: '10px 0 4px' }}>No databases yet</h3>
            <p style={{ margin: '0 0 14px' }}>Import people with a date-of-birth column and birthdays will appear here.</p>
            <Link href="/dashboard/databases" className={styles.btn}><IconDatabase size={15} /> Import people</Link>
          </div>
        ) : all.length === 0 ? (
          <div className={styles.emptyState}>
            <BrandLogo size={84} />
            <h3 style={{ margin: '10px 0 4px' }}>No birthdays found</h3>
            <p style={{ margin: '0 0 14px' }}>
              None of your databases has a readable date-of-birth column yet. Add a column
              named Date of Birth / DOB with dates like 15-06-1990.
            </p>
            <Link href="/dashboard/databases" className={styles.btn}><IconDatabase size={15} /> Manage databases</Link>
          </div>
        ) : shown.length === 0 ? (
          <div className={styles.emptyState}>
            <BrandLogo size={84} />
            <h3 style={{ margin: '10px 0 4px' }}>No birthdays in this period</h3>
            <p style={{ margin: 0 }}>Try Next 30 days or a specific month.</p>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 15 }}>
                {shown.length} birthday{shown.length === 1 ? '' : 's'} · {chosen.length} selected
              </strong>
              <div className={styles.spacer} />
              <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => setSelected(new Set(shown.map((s) => s.entry.id)))}>
                Select all
              </button>
              <button type="button" className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>
            {groups.map(([key, items]) => (
              <div key={key} style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14 }}>{fmtOcc(items[0].occ)}</strong>
                  {items[0].daysLeft === 0 && <span className={`${styles.pill} ${styles.pillSuccess}`}>Today</span>}
                  {items[0].daysLeft > 0 && (
                    <span className={`${styles.pill} ${styles.pillInfo}`}>
                      in {items[0].daysLeft} day{items[0].daysLeft === 1 ? '' : 's'}
                    </span>
                  )}
                  {items[0].daysLeft < 0 && <span className={`${styles.pill} ${styles.pillNeutral}`}>{-items[0].daysLeft} day{items[0].daysLeft === -1 ? '' : 's'} ago</span>}
                </div>
                <div style={{ display: 'grid', gap: 8, marginTop: 9 }}>
                  {items.map((s) => (
                    <div
                      key={s.entry.id}
                      className={`${styles.campaignRow} ${selected.has(s.entry.id) ? styles.campaignRowActive : ''}`}
                      style={{ cursor: 'default' }}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(s.entry.id)}
                        aria-label={`Select ${s.entry.name}`}
                        onChange={(e) =>
                          setSelected((cur) => {
                            const next = new Set(cur);
                            if (e.target.checked) next.add(s.entry.id);
                            else next.delete(s.entry.id);
                            return next;
                          })
                        }
                        style={{ width: 17, height: 17, accentColor: '#ea580c' }}
                      />
                      <span className={styles.chatAvatar} aria-hidden="true">{s.entry.name.charAt(0).toUpperCase()}</span>
                      <span style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: 14, overflowWrap: 'anywhere' }}>{s.entry.name}</strong>
                        <span className={styles.muted} style={{ fontSize: 12 }}>
                          {s.entry.databaseName}
                          {s.turningAge ? ` · turning ${s.turningAge}` : ''}
                          {s.entry.email ? ` · ${s.entry.email}` : ' · no email'}
                          {s.entry.phone ? ` · ${s.entry.phone}` : ''}
                        </span>
                      </span>
                      <div className={styles.spacer} />
                      {s.entry.phone.replace(/\D/g, '').length >= 10 && (
                        emailWhatsappLocked ? (
                          <button
                            type="button"
                            className={`${styles.btnGhost} ${styles.btnSmall}`}
                            onClick={() => toast('WhatsApp sending is locked on the Free Trial plan. Upgrade to Pro (₹499/month) to unlock email and WhatsApp.', true)}
                          >
                            <IconChat size={14} /> WhatsApp · Pro
                          </button>
                        ) : (
                          <a href={waLink(s)} target="_blank" rel="noreferrer" className={`${styles.btnGhost} ${styles.btnSmall}`}>
                            <IconChat size={14} /> WhatsApp
                          </a>
                        )
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {all.length > 0 && (
        <div className={styles.card}>
          <h3 style={{ margin: '0 0 4px', fontSize: 17, display: 'flex', gap: 9, alignItems: 'center' }}>
            <IconCake size={19} /> Birthday letter
          </h3>
          <p className={styles.muted} style={{ margin: '0 0 16px' }}>
            Edit before sending or printing. Merge fields like {'{name}'}, {'{age}'} and {'{birthday_date}'} fill per person.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 14 }}>
            <div className={styles.field}>
              <label className={styles.label}>Language</label>
              <select className={styles.select} value={lang} onChange={(e) => pickLang(e.target.value as BirthdayLang)}>
                <option value="en">English</option>
                <option value="hi">हिंदी (Poppins)</option>
                <option value="mr">मराठी (Poppins)</option>
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Sender profile</label>
              <select className={styles.select} value={profileId} onChange={(e) => { setProfileId(e.target.value); rememberSenderProfile(ownerId, e.target.value); }}>
                {profiles.length === 0 && <option value="">No profile yet</option>}
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}{p.organisation ? ` — ${p.organisation}` : ''}</option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Saved template</label>
              <select
                className={styles.select}
                value=""
                onChange={(e) => {
                  const tpl = templates.find((t) => t.id === e.target.value);
                  if (!tpl) return;
                  setSubject(tpl.subject);
                  setBody(tpl.body);
                  if (tpl.lang === 'hi' || tpl.lang === 'mr' || tpl.lang === 'en') setLang(tpl.lang);
                  setNotice(`Template “${tpl.name}” loaded.`);
                }}
              >
                <option value="">Default birthday letter</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.category})</option>
                ))}
              </select>
            </div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Subject</label>
            <input className={`${styles.input} ${lang !== 'en' ? styles.letterDeva : ''}`} value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Letter</label>
            <textarea
              className={`${styles.textarea} ${lang !== 'en' ? styles.letterDeva : ''}`}
              rows={7}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          {preview && (
            <div style={{ border: '1px solid var(--cd-border)', borderRadius: 16, padding: '16px 18px', background: 'var(--cd-surface-2)', marginBottom: 16 }}>
              <div className={styles.muted} style={{ fontWeight: 700, marginBottom: 8 }}>
                Preview for {preview.entry.name}
              </div>
              <div className={lang !== 'en' ? styles.letterDeva : ''} style={{ whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.65 }}>
                <strong>{mergeFields(subject, rowForMerge(preview))}</strong>
                {'\n\n'}
                {mergeFields(body, rowForMerge(preview))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className={styles.btn} disabled={!chosen.length || !!busy} aria-busy={busy === 'email-open' || busy === 'email'} onClick={openEmailPopup}>
              {busy === 'email-open'
                ? <><span className={styles.spinner} aria-hidden="true" /> Preparing email…</>
                : busy === 'email'
                  ? <><span className={styles.spinner} aria-hidden="true" /> Emailing…</>
                  : <><IconSend size={15} /> Email {chosen.length} selected</>}
            </button>
            <button type="button" className={styles.btnGhost} disabled={!chosen.length || !!busy} onClick={() => outputPdf('print')}>
              <IconPrinter size={15} /> {busy === 'print' ? 'Preparing…' : `Print ${chosen.length} letters`}
            </button>
            <button type="button" className={styles.btnGhost} disabled={!chosen.length || !!busy} onClick={() => outputPdf('download')}>
              <IconDownload size={15} /> {busy === 'download' ? 'Preparing…' : 'Download PDF'}
            </button>
            <span className={styles.muted} style={{ alignSelf: 'center' }}>
              <IconUsers size={14} /> {chosen.filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.entry.email.trim())).length} with email ·{' '}
              <IconMail size={14} /> sends via your SMTP
            </span>
          </div>
        </div>
      )}

      {emailJob?.minimised && (
        <button type="button" className={styles.sendPill} onClick={() => setEmailJob((j) => (j ? { ...j, minimised: false } : j))}>
          <span className={styles.pulseDot} />
          Sending birthday letters… {emailJob.sent + emailJob.failed} of {emailJob.letters.length}
        </button>
      )}

      {emailJob && !emailJob.minimised && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true" aria-label="Email birthday letters">
          <div className={styles.modalCard}>
            <h2>
              {emailJob.phase === 'confirm' && 'Email birthday letters?'}
              {emailJob.phase === 'sending' && 'Sending birthday letters…'}
              {emailJob.phase === 'done' && (emailJob.failed ? 'Sending finished with failures' : 'All birthday letters sent')}
            </h2>
            <p className={styles.muted} style={{ marginTop: 0 }}>
              {emailJob.phase === 'confirm' &&
                `${emailJob.letters.length} letter${emailJob.letters.length === 1 ? '' : 's'} will be emailed${emailJob.from ? ` from ${emailJob.from}` : ''}.${emailJob.skipped ? ` ${emailJob.skipped} selected person(s) have no valid email and will be skipped.` : ''}`}
              {emailJob.phase === 'sending' && 'Keep this tab open. Closing this popup keeps sending in the background.'}
              {emailJob.phase === 'done' && 'Summary below. Failed letters can be retried without re-sending the successful ones.'}
            </p>

            {emailJob.phase === 'confirm' && !emailJob.from && (
              <div className={styles.error}>
                No SMTP credential saved yet. Add one in <Link href="/dashboard/credentials">Manage Credentials</Link> first.
              </div>
            )}

            {emailJob.phase !== 'confirm' && (
              <>
                <div className={styles.progressTrack} style={{ margin: '14px 0 10px' }}>
                  <div
                    className={styles.progressFill}
                    style={{ width: `${emailJob.letters.length ? Math.min(100, ((emailJob.sent + emailJob.failed) / emailJob.letters.length) * 100) : 0}%` }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`${styles.pill} ${styles.pillSuccess}`}>{emailJob.sent} sent</span>
                  <span className={`${styles.pill} ${styles.pillDanger}`}>{emailJob.failed} failed</span>
                  <span className={`${styles.pill} ${styles.pillNeutral}`}>{emailJob.remaining} remaining</span>
                  {emailJob.skipped > 0 && <span className={`${styles.pill} ${styles.pillWarning}`}>{emailJob.skipped} skipped (no email)</span>}
                </div>
                {emailJob.failures.length > 0 && (
                  <div style={{ marginTop: 12, fontSize: 13, maxHeight: 140, overflowY: 'auto' }}>
                    {emailJob.failures.slice(0, 10).map((f, i) => (
                      <div key={i} className={styles.muted}>{f.email}: {humanSendError(f.error)}</div>
                    ))}
                  </div>
                )}
              </>
            )}

            <div className={styles.modalActions}>
              {emailJob.phase === 'confirm' && (
                <>
                  <button type="button" className={styles.btn} disabled={!emailJob.from} onClick={() => runEmailChunks(emailJob)}>
                    <IconSend size={15} /> Send {emailJob.letters.length} now
                  </button>
                  <button type="button" className={styles.btnGhost} onClick={() => setEmailJob(null)}>Cancel</button>
                </>
              )}
              {emailJob.phase === 'sending' && (
                <>
                  <button type="button" className={styles.btnGhost} onClick={() => setEmailJob((j) => (j ? { ...j, minimised: true } : j))}>
                    Close popup (keeps sending)
                  </button>
                  <button
                    type="button"
                    className={styles.btnGhost}
                    onClick={() => { runRef.current.stop = true; setNotice('Sending will stop after the current batch.'); }}
                  >
                    Stop after this batch
                  </button>
                </>
              )}
              {emailJob.phase === 'done' && (
                <>
                  {emailJob.failedLetters.length > 0 && (
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={() =>
                        runEmailChunks({
                          ...emailJob, phase: 'confirm', letters: emailJob.failedLetters,
                          sent: 0, failed: 0, failures: [], failedLetters: [],
                          remaining: emailJob.failedLetters.length, stopped: false,
                        })
                      }
                    >
                      Retry {emailJob.failedLetters.length} failed only
                    </button>
                  )}
                  <button type="button" className={styles.btnGhost} onClick={() => setEmailJob(null)}>Done — close</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function BirthdaysPage() {
  return (
    <Suspense fallback={null}>
      <BirthdaysInner />
    </Suspense>
  );
}
