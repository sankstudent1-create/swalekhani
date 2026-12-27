'use client';

/**
 * Create Campaign: write/AI letter → attach database → merge fields →
 * conditions/filters → per-person preview → print / download all PDFs.
 */
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  applyFilters,
  cleanLetterHtml,
  dashboardApi,
  getDashboardClient,
  fetchLetterBalance,
  isMissingColumnError,
  logUsage,
  type LetterBalance,
  mergeFields,
  resolveWorkspace,
  deptAllowed,
  pickSenderProfile,
  rememberSenderProfile,
  suggestFilters,
  type Campaign,
  type CampaignFilter,
  type CommProfile,
  type DbRow as DbRowLike,
  type PeopleDatabase,
  type LetterTemplate,
} from '@/lib/dashboard/client';
import { resolveClosing } from '@/lib/dashboard/closing';
import styles from '../dashboard.module.css';
import {
  IconSparkles, IconPrinter, IconDownload, IconPlus, IconX,
  IconArrowLeft, IconArrowRight, IconLandmark, IconCake, IconGradCap, IconSend, IconChat, IconUsers, IconCheck,
  IconSearch, IconChevronDown, IconX as IconClose, IconTrash, IconLayers, IconPencil,
} from '../icons';
import { ConfirmDialog, toast, humanError, PageSkeleton, type ConfirmRequest, useMessageToasts } from '../ui';
import { BrandLogo } from '../logo';
import { Mascot } from '../mascot';
import { fmtDate, fmtDateTime, statusPill, peopleLabel, humanSendError } from '../format';

const STARTERS: { label: string; Icon: typeof IconLandmark; subject: string; body: string }[] = [
  {
    label: 'Loan reminder', Icon: IconLandmark,
    subject: 'Reminder: Loan repayment of ₹{loan_amount}',
    body: 'Dear {name},\n\nThis is a gentle reminder that your loan repayment of ₹{loan_amount} was due on {due_date} and is still pending. We request you to clear the outstanding amount at the earliest to avoid additional charges and to keep your credit record clean.\n\nIf you have already made the payment, please ignore this letter. If you are facing any difficulty, please visit our office — we will be glad to help you with a suitable repayment plan.\n\nThank you for banking with us.',
  },
  {
    label: 'Birthday wishes', Icon: IconCake,
    subject: 'Happy Birthday, {name}!',
    body: 'Dear {name},\n\nWishing you a very happy birthday! May the year ahead bring you good health, happiness and success in everything you do.\n\nThank you for being a valued member of our family. We look forward to serving you, today and always.',
  },
  {
    label: 'Fee reminder', Icon: IconGradCap,
    subject: 'Fee reminder for {name}',
    body: 'Dear Parent,\n\nThis is a gentle reminder that the school fee for {name} is still pending. Kindly make the payment at the school office on or before the due date to avoid late fees.\n\nIf the fee has already been paid, please ignore this letter. Thank you for your cooperation and continued support.',
  },
  {
    label: 'Meeting invitation', Icon: IconUsers,
    subject: 'Invitation: Meeting on {meeting_date}',
    body: 'Dear {name},\n\nYou are cordially invited to a meeting on {meeting_date}. Your presence and valuable suggestions will help us serve you better.\n\nKindly confirm your attendance by replying to this letter or visiting our office. We look forward to meeting you.',
  },
  {
    label: 'Welcome letter', Icon: IconSparkles,
    subject: 'Welcome to our family, {name}!',
    body: 'Dear {name},\n\nWelcome aboard! We are delighted to have you with us and thank you for choosing us.\n\nOur team is always ready to help you. Please do not hesitate to visit our office or contact us whenever you need assistance.',
  },
  {
    label: 'Thank you', Icon: IconCheck,
    subject: 'Thank you, {name}',
    body: 'Dear {name},\n\nThank you for your trust and continued support. Customers like you inspire us to serve better every day.\n\nWe look forward to a long and happy association with you.',
  },
];

const OPS: { value: CampaignFilter['op']; label: string }[] = [
  { value: 'eq', label: 'is' },
  { value: 'neq', label: 'is not' },
  { value: 'contains', label: 'contains' },
  { value: 'gt', label: 'greater than' },
  { value: 'lt', label: 'less than' },
  { value: 'empty', label: 'is empty' },
  { value: 'notempty', label: 'is not empty' },
  { value: 'birthday_today', label: 'birthday is today' },
];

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
  subjectPreview: string;
  minimised: boolean;
  stopped: boolean;
  remaining: number;
}

/** ISO timestamp → value for <input type="datetime-local"> (local time). */
function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const scheduleChannelLabel = (c: Campaign) =>
  c.schedule_channel === 'print' ? 'Print' : 'Email';

function CampaignBuilder() {
  const params = useSearchParams();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [profiles, setProfiles] = useState<CommProfile[]>([]);
  const [databases, setDatabases] = useState<PeopleDatabase[]>([]);
  const [campaignId, setCampaignId] = useState<string | null>(params.get('id'));
  const [name, setName] = useState('Untitled campaign');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [profileId, setProfileId] = useState('');
  const [databaseId, setDatabaseId] = useState(params.get('db') ?? '');
  const [filters, setFilters] = useState<CampaignFilter[]>([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewTab, setPreviewTab] = useState<'pdf' | 'email' | 'whatsapp'>('pdf');
  const [step, setStep] = useState(1);
  const [attachPdf, setAttachPdf] = useState(false);
  // Phase 8 scheduling (12b): datetime-local value + channel.
  const [scheduleAt, setScheduleAt] = useState('');
  const [scheduleChannel, setScheduleChannel] = useState<'email' | 'print'>('email');
  const [letterLang, setLetterLang] = useState<'en' | 'hi' | 'mr'>('en');
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [templateCategory, setTemplateCategory] = useState('General');
  // Set when a saved template is loaded for editing: Save then
  // UPDATEs that template in place instead of inserting a copy.
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useMessageToasts(error, notice);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [campaignSearch, setCampaignSearch] = useState('');
  const [campaignStatus, setCampaignStatus] = useState('all');
  // Month groups: null = default (all open when few campaigns, only
  // newest month when many; filtering opens matches). Once the user
  // toggles, the explicit set is honoured exactly.
  const [openGroups, setOpenGroups] = useState<Set<string> | null>(null);
  // Show-more pagination: latest campaigns first, older revealed in
  // batches so nothing looks missing behind collapsed months.
  const [visibleCampaignCount, setVisibleCampaignCount] = useState(5);
  // Campaign accordion: one campaign expanded at a time.
  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);
  // Saved campaigns stay collapsed behind a picker — the wizard is
  // the job, the list is only opened when the user asks for it.
  const [showCampaignList, setShowCampaignList] = useState(false);
  const [emailJob, setEmailJob] = useState<EmailJob | null>(null);
  const emailRunRef = useRef<{ running: boolean; stop: boolean; doneChunks: Set<number> }>({
    running: false, stop: false, doneChunks: new Set(),
  });
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  // Letter credits (Phase 4): null = unknown (never blocks work).
  const [letterBal, setLetterBal] = useState<LetterBalance | null>(null);
  // Team member (not owner): empty database/sender lists usually mean
  // the owner has not allotted that department — say so clearly.
  const [isMember, setIsMember] = useState(false);
  const ownerIdRef = useRef('');
  const [dataLoaded, setDataLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [aiInsights, setAiInsights] = useState<string[]>([]);
  const [aiSuggestions, setAiSuggestions] = useState<
    { label: string; reason: string; filter: CampaignFilter }[]
  >([]);

  useEffect(() => {
    (async () => {
     try {
      const supabase = getDashboardClient();
      const ws = await resolveWorkspace();
      const ownerId = ws?.ownerId ?? '';
      ownerIdRef.current = ownerId;
      setIsMember(Boolean(ws?.isMember));
      const [c, p, d, t] = await Promise.all([
        supabase.from('cd_campaigns').select('*').eq('user_id', ownerId).order('updated_at', { ascending: false }),
        supabase.from('cd_communication_profiles').select('*').eq('user_id', ownerId).order('created_at', { ascending: false }),
        supabase.from('cd_databases').select('*').eq('user_id', ownerId).order('created_at', { ascending: false }),
        supabase.from('cd_templates').select('*').eq('owner_id', ownerId).order('updated_at', { ascending: false }),
      ]);
      const loadErr = c.error || p.error || d.error;
      if (loadErr) {
        setLoadFailed(true);
        setError(humanError(loadErr, 'Could not load your campaigns. Please reload the page.'));
      }
      fetchLetterBalance().then((r) => { if (r) setLetterBal(r.balance); }).catch(() => {});
      const cs = ((c.data as Campaign[]) ?? []).filter((x) => deptAllowed(ws, x.department));
      const ps = ((p.data as CommProfile[]) ?? []).filter((x) => deptAllowed(ws, x.department));
      setCampaigns(cs);
      setProfiles(ps);
      setDatabases(((d.data as PeopleDatabase[]) ?? []).filter((x) => deptAllowed(ws, x.department)));
      setDataLoaded(true);
      const ts = (t.data as LetterTemplate[]) ?? [];
      setTemplates(ts);
      const tpl = ts.find((x) => x.id === params.get('template'));
      if (tpl) {
        setName(tpl.name);
        setSubject(tpl.subject);
        setBody(tpl.body);
        setEditingTemplateId(tpl.id);
        setTemplateName(tpl.name);
        setTemplateCategory(tpl.category || 'General');
        if (tpl.lang === 'hi' || tpl.lang === 'mr' || tpl.lang === 'en') setLetterLang(tpl.lang);
        setStep(1);
      }
      // Default sender: last used → most recent campaign's profile
      // → marked Default → oldest (own organisation). Never simply
      // the first/newest row in query order.
      const def = pickSenderProfile(ps, ownerId, cs.map((c) => c.comm_profile_id));
      if (def) setProfileId((cur) => cur || def.id);
      const existing = cs.find((x) => x.id === params.get('id'));
      if (existing) loadCampaign(existing);
      if (params.get('starter') === 'birthday' && !existing) {
        const st = STARTERS[1];
        setName("Today's birthday letters");
        setSubject(st.subject);
        setBody(st.body);
      }
      if (params.get('birthday') === '1') {
        const target = ((d.data as PeopleDatabase[]) ?? []).find(
          (x) => x.id === params.get('db')
        );
        const dobCol = target?.columns.find((c) => /birth|dob/i.test(c.label + c.key));
        if (dobCol) setFilters([{ column: dobCol.key, op: 'birthday_today', value: '' }]);
      }
     } catch (err) {
      setLoadFailed(true);
      setError(humanError(err, 'Could not load your campaigns. Please reload the page.'));
     } finally {
      setDataLoaded(true);
     }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function loadCampaign(c: Campaign) {
    setEditingTemplateId(null);
    setCampaignId(c.id);
    setName(c.name);
    setSubject(c.subject);
    setBody(c.body);
    setProfileId(c.comm_profile_id ?? '');
    if (c.comm_profile_id) rememberSenderProfile(ownerIdRef.current, c.comm_profile_id);
    setDatabaseId(c.database_id ?? '');
    setFilters(c.filters ?? []);
    setScheduleAt(toLocalInputValue(c.scheduled_at));
    setScheduleChannel(c.schedule_channel === 'print' ? 'print' : 'email');
    if (c.schedule_lang === 'hi' || c.schedule_lang === 'mr' || c.schedule_lang === 'en')
      setLetterLang(c.schedule_lang);
    setPreviewIdx(0);
    setStep(1); // opening a campaign always shows Step 1 first
  }

  function newCampaign() {
    setEditingTemplateId(null);
    setTemplateName('');
    setCampaignId(null);
    setName('Untitled campaign');
    setSubject('');
    setBody('');
    setFilters([]);
    const def = pickSenderProfile(profiles, ownerIdRef.current, campaigns.map((c) => c.comm_profile_id));
    if (def) setProfileId(def.id);
    setScheduleAt('');
    setScheduleChannel('email');
    setPreviewIdx(0);
    setNotice('');
    setStep(1);
    setExpandedCampaignId(null);
  }

  const db = databases.find((d) => d.id === databaseId) ?? null;
  const profile = profiles.find((p) => p.id === profileId) ?? null;
  const recipients = useMemo(
    () => (db ? applyFilters(db.rows, filters) : []),
    [db, filters]
  );
  const previewRow = recipients[Math.min(previewIdx, Math.max(recipients.length - 1, 0))];
  const L =
    letterLang === 'hi'
      ? { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.', closing: 'भवदीय,' }
      : letterLang === 'mr'
        ? { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.', closing: 'आपला विश्वासू,' }
        : { to: 'To,', subject: 'Subject', date: 'Date', outward: 'Outward No.', closing: 'Yours faithfully,' };
  const dataIssues: string[] = (() => {
    if (!db) return [];
    const issues: string[] = [];
    for (const col of db.columns) {
      const missing = db.rows.filter((r) => !String(r[col.key] ?? '').trim()).length;
      if (missing > 0) {
        issues.push(
          `${missing} of ${db.row_count} people have no ${col.label} — keep this record complete${
            /email/i.test(col.key) ? ' or they cannot receive email' : /phone|mobile/i.test(col.key) ? ' or they cannot receive WhatsApp' : ''
          }.`
        );
      }
    }
    const emailCol = db.columns.find((c) => /email/i.test(c.key));
    if (emailCol) {
      const seen = new Map<string, number>();
      for (const r of db.rows) {
        const e = String(r[emailCol.key] ?? '').trim().toLowerCase();
        if (e) seen.set(e, (seen.get(e) ?? 0) + 1);
      }
      const dupes = [...seen.values()].filter((n) => n > 1).length;
      if (dupes) issues.push(`${dupes} email address(es) repeat for multiple people — each person still gets their own letter, but check these are correct.`);
      const invalid = db.rows.filter(
        (r) => r[emailCol.key] && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(r[emailCol.key]).trim())
      ).length;
      if (invalid) issues.push(`${invalid} email address(es) look invalid — fix them or those emails will bounce.`);
    }
    return issues.slice(0, 6);
  })();
  const suggestions = useMemo(() => (db ? suggestFilters(db) : []), [db]);

  function insertField(key: string) {
    const ta = bodyRef.current;
    const tag = `{${key}}`;
    if (!ta) {
      setBody((b) => b + tag);
      return;
    }
    const start = ta.selectionStart ?? body.length;
    const next = body.slice(0, start) + tag + body.slice(ta.selectionEnd ?? start);
    setBody(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(start + tag.length, start + tag.length);
    });
  }

  /** Save the wizard. `extra` carries phase-8 schedule fields.
   *  Tolerant until dashboard-phase8-features.sql runs: clearing a
   *  schedule (extra with scheduled_at null) retries without the new
   *  columns, but SETTING a schedule fails loudly — silently saving
   *  it as a plain draft would promise a send that never happens. */
  async function save(
    status = 'draft',
    extra?: Record<string, unknown>
  ): Promise<string | null> {
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error('Please log in again.');
    const payload: Record<string, unknown> = {
      user_id: (await resolveWorkspace())?.ownerId ?? auth.user.id,
      name: name.trim() || 'Untitled campaign',
      subject,
      body,
      comm_profile_id: profileId || null,
      database_id: databaseId || null,
      filters,
      status,
      recipient_count: recipients.length,
      updated_at: new Date().toISOString(),
      ...(extra ?? {}),
    };
    async function attempt(body: Record<string, unknown>): Promise<string> {
      if (campaignId) {
        const { data: updated, error: err } = await supabase
          .from('cd_campaigns')
          .update(body)
          .eq('id', campaignId)
          .select('id');
        if (err) throw err;
        if (!updated?.length) throw new Error('Campaign not found — it may have been deleted.');
        return campaignId;
      }
      const { data, error: err } = await supabase
        .from('cd_campaigns')
        .insert(body)
        .select('id')
        .single();
      if (err) throw err;
      setCampaignId(data.id);
      await logUsage('campaign_created');
      return data.id;
    }
    try {
      return await attempt(payload);
    } catch (err) {
      if (!isMissingColumnError(err) || !extra) throw err;
      if (extra.scheduled_at) {
        throw new Error(
          'Scheduling needs the one-time database update (dashboard-phase8-features.sql) — ask the admin to run it, then schedule again. Nothing was scheduled.'
        );
      }
      const retry = { ...payload };
      for (const col of ['scheduled_at', 'schedule_channel', 'schedule_note', 'schedule_lang'])
        delete retry[col];
      return attempt(retry);
    }
  }

  async function onSave() {
    setBusy('save');
    setError('');
    try {
      // Saving a scheduled campaign must not silently un-schedule it:
      // keep status + schedule (with any date/channel edits from
      // Step 3). Cancel schedule is the explicit way out.
      const current = campaigns.find((c) => c.id === campaignId);
      if (current?.status === 'scheduled') {
        await save('scheduled', {
          scheduled_at: scheduleAt
            ? new Date(scheduleAt).toISOString()
            : current.scheduled_at ?? null,
          schedule_channel: scheduleChannel,
          schedule_lang: letterLang,
        });
        setNotice('Campaign saved — it stays scheduled. Use “Cancel schedule” in My campaigns to stop it.');
        toast('Campaign saved — still scheduled');
      } else {
        await save();
        setNotice('Campaign saved.');
        toast('Campaign saved');
      }
      await refreshCampaigns();
    } catch (err) {
      setError(humanError(err, 'Could not save the campaign.'));
      toast(humanError(err, 'Could not save the campaign.'), true);
    } finally {
      setBusy('');
    }
  }

  /** Phase 8 (12b): schedule this campaign. The daily server cron
   *  (09:00 IST, Vercel Hobby limit) emails it at the first run
   *  after the chosen time, or marks it ready_to_print. */
  async function scheduleCampaign() {
    if (!db || recipients.length === 0) {
      setError('Choose a database and make sure at least one person matches your filters.');
      toast('Choose a database with matching people first', true);
      return;
    }
    if (!body.trim()) {
      setError('Write the letter first.');
      toast('Write the letter first', true);
      return;
    }
    const when = scheduleAt ? new Date(scheduleAt) : null;
    if (!when || Number.isNaN(when.getTime())) {
      setError('Pick the date and time for this campaign.');
      toast('Pick a date and time first', true);
      return;
    }
    if (when.getTime() <= Date.now()) {
      setError('That time is already past. Pick a future date and time.');
      toast('Pick a future date and time', true);
      return;
    }
    if (scheduleChannel === 'email') {
      if (emailWhatsappLocked) { lockedFeature('Scheduled email'); return; }
      if (!emailColumn || emailable.length === 0) {
        setError('No selected person has a valid email address, so an email schedule would send nothing. Check the email column, or schedule for Print.');
        toast('No valid email addresses in the selected people', true);
        return;
      }
    }
    setBusy('schedule');
    setError('');
    try {
      await save('scheduled', {
        scheduled_at: when.toISOString(),
        schedule_channel: scheduleChannel,
        schedule_lang: letterLang,
        schedule_note: '',
      });
      await refreshCampaigns();
      const label =
        scheduleChannel === 'email'
          ? `Scheduled: ${emailable.length} email letter${emailable.length === 1 ? '' : 's'} for ${fmtDateTime(when)} — sent at the next daily server run (9:00 am IST) after that time.`
          : `Scheduled for print on ${fmtDateTime(when)} — it will be marked “Ready to print” at the next daily server run (9:00 am IST) after that time. Open it here and print.`;
      setNotice(label);
      toast('Campaign scheduled');
    } catch (err) {
      setError(humanError(err, 'Could not schedule the campaign.'));
      toast(humanError(err, 'Could not schedule the campaign.'), true);
    } finally {
      setBusy('');
    }
  }

  /** Cancel a schedule: back to draft, schedule fields cleared. */
  async function cancelSchedule(c: Campaign) {
    if (busy) return;
    setBusy(`cancel-schedule-${c.id}`);
    try {
      let { data: updated, error: err } = await getDashboardClient()
        .from('cd_campaigns')
        .update({
          status: 'draft',
          scheduled_at: null,
          schedule_channel: null,
          schedule_note: '',
          updated_at: new Date().toISOString(),
        })
        .eq('id', c.id)
        .select('id');
      if (err && isMissingColumnError(err)) {
        ({ data: updated, error: err } = await getDashboardClient()
          .from('cd_campaigns')
          .update({ status: 'draft', updated_at: new Date().toISOString() })
          .eq('id', c.id)
          .select('id'));
      }
      if (err) throw err;
      if (!updated?.length)
        throw new Error('Your role does not allow changing this campaign — the schedule is still active.');
      if (campaignId === c.id) setScheduleAt('');
      toast(`Schedule cancelled — “${c.name}” is a draft again. Nothing will be sent.`);
      await refreshCampaigns();
    } catch (err) {
      toast(humanError(err, 'Could not cancel the schedule.'), true);
    } finally {
      setBusy('');
    }
  }

  async function aiWrite() {
    if (!aiPrompt.trim()) {
      setError('Tell the AI what letter to write, e.g. “loan reminder for defaulters, polite but firm”.');
      toast('Describe the letter for AI first', true);
      return;
    }
    setBusy('ai');
    setError('');
    try {
      // Recipient contact columns are NOT offered as merge fields:
      // the model copied a recipient phone as the sender contact
      // (2026-12-22). Sender contact comes only from the profile.
      const CONTACT_COL = /^(phone|mobile|email|e_mail|address|city|pin|pincode)$/i;
      const fields = db
        ? db.columns.filter((c) => !CONTACT_COL.test(c.key)).map((c) => `{${c.key}}`).join(', ')
        : '{name}';
      const senderContact = profile
        ? [profile.phone && `phone ${profile.phone}`, profile.email && `email ${profile.email}`].filter(Boolean).join(', ')
        : '';
      const profileCtx = profile
        ? ` Sender profile (ONLY source for sender details): organisation ${profile.organisation || profile.name}${profile.designation ? `, designation ${profile.designation}` : ''}${senderContact ? `, sender contact ${senderContact}` : ', no sender phone/email on profile — do not state any phone or email'}. Signatory name stays blank for the sender to fill; the system adds letterhead, outward number, date, To, Subject and closing.`
        : ' No sender profile selected: do not state any sender phone, email or signatory name.';
      const statusCol = db?.columns.find((c) => /status|type|category/i.test(c.key));
      const statusCounts = statusCol
        ? Object.entries(
            db!.rows.reduce<Record<string, number>>((acc, r) => {
              const v = r[statusCol.key] || '(blank)';
              acc[v] = (acc[v] || 0) + 1;
              return acc;
            }, {})
          )
            .map(([v, n]) => `${v}: ${n}`)
            .join(', ')
        : '';
      const dbCtx = db
        ? ` Database "${db.name}" has ${db.row_count} people${statusCounts ? ` (${statusCol!.key} — ${statusCounts})` : ''}. The letter goes to the selected group; write correctly for them (e.g. defaulter tone vs HNI/valued-customer tone as the request says).`
        : '';
      const res = await fetch('/api/generate-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: `${aiPrompt.trim()}.${profileCtx}${dbCtx} This is a bulk campaign letter sent to many people. Use these merge fields exactly as written where personal data belongs: ${fields}. STRICT FORMAT: return subject separately and BODY PARAGRAPHS ONLY — never include letterhead, Outward No., Date, To, Subject, salutation, closing, sign-off or signatory in the body; the system renders letterhead -> Outward No. + Date -> To -> Subject -> salutation -> body -> closing (right side). NEVER use ______ blanks or incomplete sentences: if a fact (date, price, phone) is not given, omit that clause completely. Pricing: include prices ONLY if the request above states them, exactly as stated; never invent or drop stated pricing. Contact: state ONLY the sender contact from the sender profile; never use a recipient phone/email/address as sender contact.`,
          language: letterLang,
          generationMode: 'content',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'AI generation failed.');
      const data = json.data ?? json;
      if (data.subject || data.sub) setSubject(String(data.subject || data.sub).replace(/^(subject|विषय)\s*:\s*/i, ''));
      // Campaign paper adds letterhead/outward/date/To/subject/
      // salutation/closing itself, so strip any structure the AI
      // still put in the body (Subject-before-To seen 2026-12-22).
      const STRUCT_LINE = /^(subject|विषय|to|प्रति|outward( no\.?)?|जावक( क्र\.?)?|date|दिनांक|reference|संदर्भ)\s*[:,]/i;
      const cleaned = String(data.body || '')
        .split(/\n{2,}/)
        .map((para) => para.trim())
        .map((para) => para.split('\n').filter((line) => !STRUCT_LINE.test(line.trim())).join('\n').trim())
        .filter((para) => {
          if (!para) return false;
          if (/^(dear|respected|sir|madam|माननीय|आदरणीय|महोदय)\b[^.]{0,80},?$/i.test(para)) return false;
          if (/^(yours (faithfully|sincerely|truly)|regards|with regards|आपला विश्वासू|भवदीय),?$/i.test(para)) return false;
          if (/^for\s+.+(llp|ltd\.?|limited|society|bank)\.?$/i.test(para)) return false;
          return true;
        })
        .map((para) =>
          para
            // Drop any sentence still carrying a ______ blank instead
            // of deleting the blank and leaving "operational from ,".
            .split(/(?<=[.!?])\s+/)
            .filter((sentence) => !/_{3,}/.test(sentence))
            .join(' ')
            .replace(/\(\s*reference\s*(no\.?|number)?\s*[:.]?\s*\)/gi, '')
            .replace(/\bdated\s+(concerning|regarding|about)\b/gi, '$1')
            .replace(/\bearlier communication\s+(concerning|regarding)\b/gi, 'loan account communication $1')
            // ₹ before amount-like merge fields, always
            .replace(/(?<!₹)\{(amount_due|loan_amount|amount_paid|balance|outstanding|fee|salary|price)\}/gi, '₹{$1}')
            .replace(/\s+([.,])/g, '$1')
            .replace(/\s{2,}/g, ' ')
            .trim()
        )
        .filter(Boolean);
      // Drop leading recipient name/address lines the AI copied into
      // the body (short lines with no sentence) — system renders To.
      while (cleaned.length > 1 && cleaned[0].length < 90 && !/[.!?]/.test(cleaned[0])) cleaned.shift();
      const cleanedBody = cleaned.join('\n\n');
      // Salutation from recipient role/name columns, generic only as
      // last fallback.
      const roleCol = db?.columns.find((c) => /^(designation|role|title|post|chairman|manager)$/i.test(c.key));
      const hasName = db?.columns.some((c) => c.key === 'name');
      const salutation =
        letterLang === 'mr'
          ? roleCol ? `माननीय {${roleCol.key}} साहेब,` : hasName ? 'माननीय {name},' : 'माननीय महोदय,'
          : letterLang === 'hi'
            ? roleCol ? `माननीय {${roleCol.key}},` : hasName ? 'माननीय {name},' : 'माननीय महोदय,'
            : roleCol ? `Respected {${roleCol.key}},` : hasName ? 'Dear {name},' : 'Dear Sir/Madam,';
      setBody([salutation, cleanedBody].filter(Boolean).join('\n\n'));
      // Pricing guard: warn if the brief stated a price the AI dropped.
      const briefPrices = aiPrompt.match(/₹\s?[\d,]+/g) || [];
      const droppedPrice = briefPrices.some((price) => !cleanedBody.includes(price.replace(/\s/g, '')) && !cleanedBody.includes(price));
      setNotice(droppedPrice ? 'AI letter ready — a price from your brief is missing in the letter, please add it before sending.' : 'AI letter ready — check the merge fields, then preview.');
      toast('AI letter ready');
    } catch (err) {
      setError(humanError(err, 'AI generation failed. Please try again.'));
      toast(humanError(err, 'AI generation failed.'), true);
    } finally {
      setBusy('');
    }
  }

  async function saveTemplate(asNew = false) {
    const tplName = templateName.trim() || name.trim() || 'My template';
    if (!subject.trim() && !body.trim()) {
      setError('Write the letter first, then save it as a template.');
      toast('Write the letter first, then save it as a template', true);
      return;
    }
    setBusy('template');
    setError('');
    try {
      const supabase = getDashboardClient();
      const fields = {
        name: tplName,
        category: templateCategory,
        subject,
        body,
        lang: letterLang,
        updated_at: new Date().toISOString(),
      };
      if (editingTemplateId && !asNew) {
        // Editing a loaded template: update that row in place.
        const { data, error: err } = await supabase
          .from('cd_templates')
          .update(fields)
          .eq('id', editingTemplateId)
          .select('*')
          .single();
        if (err) throw err;
        setTemplates((cur) =>
          cur.map((x) => (x.id === editingTemplateId ? (data as LetterTemplate) : x))
        );
        setTemplateName(tplName);
        setNotice(`Template “${tplName}” updated in your library.`);
        toast('Template updated');
        return;
      }
      const { data: userData, error: authErr } = await supabase.auth.getUser();
      if (authErr || !userData.user) throw new Error('Please log in again.');
      const { data, error: err } = await supabase
        .from('cd_templates')
        .insert({ owner_id: (await resolveWorkspace())?.ownerId ?? userData.user.id, ...fields })
        .select('*')
        .single();
      if (err) throw err;
      setTemplates((cur) => [data as LetterTemplate, ...cur]);
      // Further saves now update this template instead of copying it.
      setEditingTemplateId((data as LetterTemplate).id);
      setTemplateName(tplName);
      setNotice(`Template “${tplName}” saved to your library. Reuse it anytime from My templates.`);
      toast('Template saved');
      await logUsage('template_saved', 1);
    } catch (err) {
      setError(humanError(err, 'Could not save the template. Please try again.'));
      toast(humanError(err, 'Could not save the template.'), true);
    } finally {
      setBusy('');
    }
  }

  function deleteTemplate(t: LetterTemplate) {
    setConfirmReq({
      title: 'Delete this template?',
      body: `“${t.name}” will be removed from your template library. Campaigns already created from it stay as they are.`,
      confirmLabel: 'Delete template',
      danger: true,
      onConfirm: async () => {
        const { error: err } = await getDashboardClient()
          .from('cd_templates')
          .delete()
          .eq('id', t.id);
        if (err) {
          toast(humanError(err, 'Could not delete the template.'), true);
          return;
        }
        setTemplates((cur) => cur.filter((x) => x.id !== t.id));
        if (editingTemplateId === t.id) {
          setEditingTemplateId(null);
          setTemplateName('');
        }
        toast('Template deleted');
      },
    });
  }

  async function refreshCampaigns() {
    const { data, error: err } = await getDashboardClient()
      .from('cd_campaigns')
      .select('*')
      .order('updated_at', { ascending: false });
    if (err) {
      toast(humanError(err, 'Could not refresh your campaigns.'), true);
      return;
    }
    setCampaigns((data as Campaign[]) ?? []);
  }

  function deleteCampaign(c: Campaign) {
    setConfirmReq({
      title: 'Delete this campaign?',
      body: `“${c.name}” and its letter, filters and settings will be permanently deleted. Your databases and people are not touched.`,
      confirmLabel: 'Delete campaign',
      danger: true,
      onConfirm: async () => {
        const { error: err } = await getDashboardClient()
          .from('cd_campaigns')
          .delete()
          .eq('id', c.id);
        if (err) {
          toast(humanError(err, 'Could not delete the campaign.'), true);
          return;
        }
        setCampaigns((cur) => cur.filter((x) => x.id !== c.id));
        if (expandedCampaignId === c.id) setExpandedCampaignId(null);
        if (campaignId === c.id) newCampaign();
        toast('Campaign deleted');
        await refreshCampaigns();
      },
    });
  }

  async function duplicateCampaign(c: Campaign) {
    if (busy) return;
    setBusy(`duplicate-${c.id}`);
    try {
      const { data, error: err } = await getDashboardClient()
        .from('cd_campaigns')
        .insert({
          user_id: c.user_id,
          name: `${c.name} (copy)`,
          subject: c.subject,
          body: c.body,
          comm_profile_id: c.comm_profile_id,
          database_id: c.database_id,
          filters: c.filters ?? [],
          status: 'draft',
          recipient_count: c.recipient_count ?? 0,
          updated_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (err) throw err;
      setCampaigns((cur) => [data as Campaign, ...cur]);
      toast(`Campaign duplicated as “${(data as Campaign).name}”`);
      await logUsage('campaign_created');
    } catch (err) {
      toast(humanError(err, 'Could not duplicate the campaign.'), true);
    } finally {
      setBusy('');
    }
  }

  async function bumpOutward(count: number) {
    if (!profile?.id || !count) return;
    const next = (profile.outward_next || 1) + count;
    const { error } = await getDashboardClient()
      .from('cd_communication_profiles')
      .update({ outward_next: next })
      .eq('id', profile.id);
    if (error) {
      toast('Outward number could not be saved — check it before the next batch so numbers do not repeat.', true);
      return;
    }
    setProfiles((cur) =>
      cur.map((p) => (p.id === profile.id ? { ...p, outward_next: next } : p))
    );
  }

  const emailWhatsappLocked = letterBal !== null && !letterBal.plan.emailWhatsapp;

  function upgradePopup(title: string, body: string) {
    toast(title, true);
    setConfirmReq({
      title,
      body,
      confirmLabel: 'See plans & letter packs',
      onConfirm: () => { window.location.href = '/dashboard/plan'; },
    });
  }

  function lockedFeature(feature: string) {
    upgradePopup(
      `${feature} is locked on the Free Trial`,
      `${feature} unlocks on the Pro plan (₹499/month, 5,000 letters and 2,000 emails a month). ` +
        'Your letters and data stay safe — upgrade when you are ready.'
    );
  }

  async function output(mode: 'print' | 'download') {
    if (!db || recipients.length === 0) {
      setError('Choose a database and make sure at least one person matches your filters.');
      toast('Choose a database with matching people first', true);
      return;
    }
    if (!body.trim()) {
      setError('Write the letter first.');
      toast('Write the letter first', true);
      return;
    }
    // Letter limit: 1 letter per recipient (print/PDF/email all
    // count). Re-checked fresh here — the balance pill may be
    // stale. Unlimited plans and postpaid/contract accounts are
    // never blocked; an unknown balance (offline/pre-migration)
    // never blocks either. The outward number is only bumped
    // after the PDF/print actually succeeds (below).
    const fresh = await fetchLetterBalance().catch(() => null);
    const bal = fresh?.balance ?? letterBal;
    if (fresh) setLetterBal(fresh.balance);
    if (bal && !bal.unlimited && !bal.postpaid && recipients.length > bal.balance) {
      upgradePopup(
        'Not enough letter balance',
        `This ${mode === 'print' ? 'print' : 'PDF'} needs ${recipients.length.toLocaleString('en-IN')} letters, ` +
          `but your balance is ${bal.balance.toLocaleString('en-IN')} on the ${bal.plan.name} plan. ` +
          'Add the ₹199 pack (500 letters) or upgrade your plan — nothing was printed, no outward number was used, and your data is safe.'
      );
      return;
    }
    setBusy(mode);
    setError('');
    try {
      // Printing/emailing now supersedes any schedule.
      await save('ready', { scheduled_at: null, schedule_channel: null, schedule_note: '' });
      const { buildCampaignPdf } = await import('@/lib/dashboard/pdf');
      const blob = await buildCampaignPdf({
        subject, body, profile, recipients,
        outwardStart: profile?.outward_next || undefined,
        lang: letterLang,
      });
      const url = URL.createObjectURL(blob);
      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(name || 'campaign').replace(/[^\w-]+/g, '-')}-letters.pdf`;
        a.click();
        await bumpOutward(recipients.length);
        await logUsage('letters_downloaded', recipients.length);
        setLetterBal((b) => (b ? { ...b, used: b.used + recipients.length, balance: b.unlimited ? b.balance : Math.max(0, b.balance - recipients.length) } : b));
        setNotice(`Downloaded ${recipients.length} personalised letters in one PDF.`);
        toast(`PDF downloaded — ${recipients.length} letters`);
      } else {
        const win = window.open(url, '_blank');
        if (!win) {
          setError(
            'Your browser blocked the print popup. Allow popups for this site, then tap Print again — or use Download PDF.'
          );
          toast('Print popup blocked — allow popups or download the PDF', true);
          return;
        }
        await bumpOutward(recipients.length);
        await logUsage('letters_printed', recipients.length);
        setLetterBal((b) => (b ? { ...b, used: b.used + recipients.length, balance: b.unlimited ? b.balance : Math.max(0, b.balance - recipients.length) } : b));
        setNotice(
          `Opened ${recipients.length} letters as a PDF — press Print there for one-click printing of all.`
        );
        toast(`Print PDF opened — ${recipients.length} letters`);
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(humanError(err, 'Could not create the PDF.'));
      toast(humanError(err, 'Could not create the PDF.'), true);
    } finally {
      setBusy('');
    }
  }

  const emailColumn = db?.columns.find((c) => c.type === 'email' || /email/i.test(c.key));
  const nameColumn = db?.columns.find((c) => /^(name|full_name|customer_name)$/i.test(c.key));
  const emailable = emailColumn
    ? recipients.filter((r) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((r[emailColumn.key] || '').trim()))
    : [];
  const phoneColumn = db?.columns.find((c) => c.type === 'phone' || /phone|mobile|whatsapp/i.test(c.key));
  const whatsappable = phoneColumn
    ? recipients.filter((r) => (r[phoneColumn.key] || '').replace(/\D/g, '').length >= 10)
    : [];
  function waLink(row: DbRowLike): string {
    const digits = (row[phoneColumn!.key] || '').replace(/\D/g, '');
    const intl = digits.length === 10 ? `91${digits}` : digits;
    const text = mergeFields(body, row);
    return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
  }

  /** Email-all (batch B): confirmation + live progress in a popup.
   *  Sends are client-driven in chunks of 10 through the existing
   *  send-campaign API, so progress is real. Minimising (or closing
   *  the popup while sending) keeps sending in the background of this
   *  page; "Stop after this batch" ends it cleanly. Completed chunks
   *  are never re-sent: a running guard + completed-chunk set block
   *  double-clicks and retries, and "Retry failed" only re-sends
   *  letters that actually failed. */
  async function openEmailPopup() {
    if (busy) return;
    // Instant feedback: the balance + SMTP lookups below can take
    // seconds — the button must never look dead after a click.
    setBusy('email-open');
    try {
    const fresh = await fetchLetterBalance().catch(() => null);
    if (fresh) setLetterBal(fresh.balance);
    const bal = fresh?.balance ?? letterBal;
    if (bal && !bal.plan.emailWhatsapp) { lockedFeature('Email sending'); return; }
    if (emailWhatsappLocked && !bal) { lockedFeature('Email sending'); return; }
    if (!db || !emailColumn || emailable.length === 0) {
      setError('No selected person has a valid email address. Check the email column in your database.');
      toast('No valid email addresses in the selected people', true);
      return;
    }
    if (!body.trim()) {
      setError('Write the letter first.');
      toast('Write the letter first', true);
      return;
    }
    if (bal && !bal.unlimited && !bal.postpaid && emailable.length > bal.balance) {
      upgradePopup(
        'Not enough letter balance',
        `This email send needs ${emailable.length.toLocaleString('en-IN')} letters, ` +
          `but your balance is ${bal.balance.toLocaleString('en-IN')} on the ${bal.plan.name} plan. ` +
          'Add the ₹199 pack (500 letters) or upgrade your plan — nothing was sent and your data is safe.'
      );
      return;
    }
    setError('');
    const closing = resolveClosing(profile, letterLang);
    const letters: EmailLetter[] = emailable.map((r, i) => ({
      email: r[emailColumn.key].trim(),
      name: nameColumn ? r[nameColumn.key] : '',
      subject: mergeFields(subject, r),
      body: mergeFields(body, r),
      toAddress: [r.address, r.city].filter(Boolean).join(', '),
      outwardNo: profile?.outward_next
        ? `${profile.outward_prefix || ''}${profile.outward_next + i}`
        : '',
      lang: letterLang,
      closing,
    }));
    let from = '';
    try {
      const { data } = await getDashboardClient()
        .from('cd_smtp_credentials')
        .select('from_email,from_name,is_default')
        .order('created_at', { ascending: true });
      const rows = (data as { from_email: string; from_name: string; is_default: boolean }[]) ?? [];
      const chosen = rows.find((r) => r.is_default) ?? rows[0];
      if (chosen)
        from = chosen.from_name ? `${chosen.from_name} <${chosen.from_email}>` : chosen.from_email;
    } catch {
      /* from stays blank; the popup explains and blocks sending */
    }
    setEmailJob({
      phase: 'confirm',
      letters,
      skipped: recipients.length - emailable.length,
      sent: 0,
      failed: 0,
      failures: [],
      failedLetters: [],
      from,
      subjectPreview: letters[0]?.subject || '(no subject)',
      minimised: false,
      stopped: false,
      remaining: letters.length,
    });
    } finally {
      setBusy((cur) => (cur === 'email-open' ? '' : cur));
    }
  }

  async function runEmailChunks(job: EmailJob) {
    if (emailRunRef.current.running) return; // double-click / retry guard
    emailRunRef.current = { running: true, stop: false, doneChunks: new Set() };
    setBusy('email');
    setError('');
    // Show progress at once — saving the campaign first must not
    // leave the confirm popup looking frozen.
    setEmailJob((j) => (j ? { ...j, phase: 'sending', minimised: false } : j));
    const CHUNK = 10;
    const chunks: EmailLetter[][] = [];
    for (let i = 0; i < job.letters.length; i += CHUNK)
      chunks.push(job.letters.slice(i, i + CHUNK));
    let sent = 0;
    let failed = 0;
    const failures: { email: string; error: string }[] = [];
    const failedLetters: EmailLetter[] = [];
    let stopped = false;
    try {
      const id = await save('ready', { scheduled_at: null, schedule_channel: null, schedule_note: '' });
      for (let ci = 0; ci < chunks.length; ci++) {
        if (emailRunRef.current.doneChunks.has(ci)) continue;
        const chunk = chunks[ci];
        try {
          const result = await dashboardApi<{
            sent: number; failed: number; from: string;
            failures?: { email: string; error: string }[];
          }>('/api/dashboard/send-campaign', {
            method: 'POST',
            body: JSON.stringify({ campaignId: id, letters: chunk, attachPdf, profile: profile ?? null }),
          });
          emailRunRef.current.doneChunks.add(ci);
          sent += result.sent;
          failed += Math.max(result.failed, chunk.length - result.sent);
          const chunkFailures = result.failures ?? [];
          failures.push(...chunkFailures);
          const failedEmails = new Set(chunkFailures.map((f) => f.email.toLowerCase()));
          // Letters the server did not report as sent count as failed
          // for retry purposes only when named in failures; a short
          // count (early auth stop) marks the rest of the chunk failed.
          const accounted = result.sent + result.failed;
          chunk.forEach((letter, li) => {
            if (failedEmails.has(letter.email.toLowerCase()) || li >= accounted) {
              if (!failedLetters.includes(letter)) failedLetters.push(letter);
            }
          });
          if (result.sent > 0) {
            await logUsage('emails_sent', result.sent);
            await bumpOutward(result.sent);
          }
          if (result.from)
            setEmailJob((j) => (j ? { ...j, from: result.from } : j));
        } catch (chunkErr) {
          // Ambiguous failure (network/timeout): do NOT auto-retry —
          // some letters in this chunk may already have gone. Mark
          // the chunk failed and stop, so nothing is duplicated.
          emailRunRef.current.doneChunks.add(ci);
          const msg = chunkErr instanceof Error ? chunkErr.message : 'Send failed.';
          failed += chunk.length;
          failures.push({ email: chunk[0]?.email || '', error: msg });
          failedLetters.push(...chunk);
          stopped = true;
          setError(
            `Sending stopped after a connection problem (${msg}). Letters already sent were not re-sent. Check Analytics → Email log before retrying the failed ones.`
          );
          break;
        }
        const remaining = job.letters.length - sent - failed;
        setEmailJob((j) =>
          j ? { ...j, sent, failed, failures: [...failures], failedLetters: [...failedLetters], remaining } : j
        );
        if (emailRunRef.current.stop && ci < chunks.length - 1) {
          stopped = true;
          break;
        }
      }
    } catch (err) {
      setError(humanError(err, 'Email sending failed.'));
      toast(humanError(err, 'Email sending failed.'), true);
      stopped = true;
    } finally {
      emailRunRef.current.running = false;
      setBusy('');
      const remaining = Math.max(0, job.letters.length - sent - failed);
      setEmailJob((j) =>
        j
          ? {
              ...j, phase: 'done', sent, failed,
              failures, failedLetters, stopped, remaining, minimised: false,
            }
          : j
      );
      if (sent > 0) {
        setNotice(
          `Emailed ${sent} personalised letter${sent === 1 ? '' : 's'}` +
            (failed ? ` — ${failed} failed (see the popup / Analytics email log).` : '. All delivered to SMTP.')
        );
        toast(
          failed ? `Emailed ${sent} letters — ${failed} failed` : `Emailed ${sent} letters successfully`,
          failed > 0
        );
      } else if (failed > 0) {
        toast(`Email failed for ${failed} letter${failed === 1 ? '' : 's'} — see the popup`, true);
      }
    }
  }

  async function aiAnalyse() {
    if (!db) return;
    setBusy('analyse');
    setError('');
    try {
      const result = await dashboardApi<{
        insights: string[];
        suggestions: { label: string; reason: string; filter: CampaignFilter }[];
      }>('/api/dashboard/ai-analyze', {
        method: 'POST',
        body: JSON.stringify({
          columns: db.columns,
          rows: db.rows.slice(0, 40),
          rowCount: db.row_count,
          profile: profile
            ? {
                organisation: profile.organisation,
                name: profile.name,
                designation: profile.designation,
              }
            : null,
        }),
      });
      setAiInsights(result.insights);
      setAiSuggestions(result.suggestions);
      if (!result.insights.length && !result.suggestions.length) {
        setNotice('AI found no strong patterns in this data yet.');
        toast('AI analysis done — no strong patterns yet');
      }
    } catch (err) {
      setError(humanError(err, 'AI analysis failed.'));
      toast(humanError(err, 'AI analysis failed.'), true);
    } finally {
      setBusy('');
    }
  }

  return (
    <>
      <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
      <h1 className={styles.h1}>Create Campaign</h1>
      <p className={styles.sub}>
        Write once with merge fields like <code>{'{name}'}</code>, attach your data, filter people,
        then print, download or email every personalised letter in one click.
      </p>
      {letterBal && (
        <p style={{ margin: '0 0 14px' }}>
          <Link
            href="/dashboard/plan"
            className={`${styles.pill} ${!letterBal.unlimited && !letterBal.postpaid && letterBal.balance <= Math.max(10, letterBal.included * 0.1) ? styles.pillDanger : styles.pillSuccess}`}
            style={{ textDecoration: 'none', fontSize: 13.5, padding: '7px 14px' }}
          >
            {letterBal.plan.name} ·{' '}
            {letterBal.unlimited
              ? 'Unlimited print / PDF letters'
              : `${letterBal.balance.toLocaleString('en-IN')} letters left${letterBal.overLimit > 0 ? ` · ${letterBal.overLimit.toLocaleString('en-IN')} over this month's limit` : ''}`}
            {letterBal.postpaid ? ' · postpaid billing' : ''}
          </Link>
        </p>
      )}
      {error && <div className={styles.error}>{error}</div>}
      {notice && <div className={styles.notice}>{notice}</div>}

      {!dataLoaded && (
        <div style={{ marginBottom: 16 }}><PageSkeleton label="Loading your campaigns, databases and sender profiles…" cards={3} /></div>
      )}
      {dataLoaded && campaigns.length > 0 && (() => {
        const q = campaignSearch.trim().toLowerCase();
        const filtered = campaigns.filter(
          (c) =>
            (campaignStatus === 'all' || c.status === campaignStatus) &&
            (!q || c.name.toLowerCase().includes(q) || (c.subject || '').toLowerCase().includes(q))
        );
        const statuses = [...new Set(campaigns.map((c) => c.status))];
        // Show-more: latest campaigns first (list is sorted by last
        // update). Searching/filtering shows every match; otherwise
        // reveal in batches. The campaign open in the wizard is
        // always included so it never disappears from the list.
        const filtering = Boolean(q) || campaignStatus !== 'all';
        let visible = filtering ? filtered : filtered.slice(0, visibleCampaignCount);
        if (!filtering && campaignId && !visible.some((c) => c.id === campaignId)) {
          const openIdx = filtered.findIndex((c) => c.id === campaignId);
          if (openIdx >= 0) visible = filtered.slice(0, openIdx + 1);
        }
        // Group the visible campaigns by month of last update,
        // newest first. Visible groups start open — Show more, not
        // month collapse, controls how many campaigns are listed.
        const groups = new Map<string, Campaign[]>();
        for (const c of visible) {
          const d = new Date(c.updated_at || c.created_at);
          const key = Number.isNaN(d.getTime())
            ? 'Earlier'
            : d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
          groups.set(key, [...(groups.get(key) ?? []), c]);
        }
        const groupKeys = [...groups.keys()];
        const isOpen = (key: string) => {
          if (openGroups !== null) return openGroups.has(key);
          return true;
        };
        const toggleGroup = (key: string) => {
          const current = new Set(groupKeys.filter((k) => isOpen(k)));
          if (current.has(key)) current.delete(key);
          else current.add(key);
          setOpenGroups(current);
        };
        return (
          <div className={styles.card} style={{ marginBottom: 18, padding: '14px 16px' }}>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className={styles.select}
                style={{ flex: '1 1 220px', minHeight: 48 }}
                value={campaignId ?? ''}
                aria-label="Choose an older campaign"
                onChange={(e) => {
                  const chosen = campaigns.find((c) => c.id === e.target.value);
                  if (chosen) {
                    loadCampaign(chosen);
                    setExpandedCampaignId(chosen.id);
                    toast(`Campaign “${chosen.name}” opened`);
                  }
                }}
              >
                <option value="">Choose an older campaign…</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.status} · {fmtDate(c.updated_at || c.created_at)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={styles.btnGhost}
                style={{ minHeight: 48 }}
                aria-expanded={showCampaignList}
                onClick={() => setShowCampaignList((v) => !v)}
              >
                My campaigns ({campaigns.length}) {showCampaignList ? '▴' : '▾'}
              </button>
              <button type="button" className={styles.btn} style={{ minHeight: 48 }} onClick={() => { newCampaign(); toast('New campaign started'); }}>
                <IconPlus size={15} /> New campaign
              </button>
            </div>
            {showCampaignList && (
            <>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', margin: '14px 0 12px' }}>
              <strong style={{ fontSize: 15 }}>All my campaigns</strong>
              <div className={styles.spacer} />
              <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 320 }}>
                <input
                  className={styles.input}
                  style={{ paddingLeft: 38, paddingTop: 9, paddingBottom: 9 }}
                  value={campaignSearch}
                  onChange={(e) => { setCampaignSearch(e.target.value); setOpenGroups(null); setVisibleCampaignCount(5); }}
                  placeholder="Search campaigns…" aria-label="Search campaigns by name or subject"
                />
                <span style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', color: 'var(--cd-faint)', display: 'grid' }}>
                  <IconSearch size={15} />
                </span>
              </div>
              <select
                className={styles.select}
                style={{ flex: '0 1 160px', width: 'auto', paddingTop: 9, paddingBottom: 9 }}
                value={campaignStatus}
                onChange={(e) => { setCampaignStatus(e.target.value); setOpenGroups(null); setVisibleCampaignCount(5); }}
                aria-label="Filter by status"
              >
                <option value="all">All statuses</option>
                {statuses.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={newCampaign}>
                <IconPlus size={14} /> New campaign
              </button>
              {groupKeys.length > 1 && (
                <>
                  <button
                    className={`${styles.btnGhost} ${styles.btnSmall}`}
                    onClick={() => setOpenGroups(new Set(groupKeys))}
                  >
                    Expand all
                  </button>
                  <button
                    className={`${styles.btnGhost} ${styles.btnSmall}`}
                    onClick={() => setOpenGroups(new Set())}
                  >
                    Collapse all
                  </button>
                </>
              )}
            </div>
            {filtered.length === 0 ? (
              <div className={styles.emptyState} style={{ padding: '14px 10px' }}>
                <Mascot pose="writing" height={110} />
                <p style={{ margin: '8px 0 0' }}>No campaign matches your search/filter.</p>
              </div>
            ) : (
              groupKeys.map((key, gi) => {
                const open = isOpen(key);
                const items = groups.get(key) ?? [];
                return (
                  <div key={key} style={{ marginTop: gi ? 14 : 0 }}>
                    <button
                      type="button"
                      className={`${styles.groupHead} ${open ? '' : styles.groupHeadClosed}`}
                      onClick={() => toggleGroup(key)}
                      aria-expanded={open}
                    >
                      <IconChevronDown size={17} />
                      <strong style={{ fontSize: 13.5 }}>{key}</strong>
                      <span className={`${styles.pill} ${styles.pillNeutral}`}>
                        {items.length} campaign{items.length === 1 ? '' : 's'}
                      </span>
                    </button>
                    {open && (
                      <div style={{ display: 'grid', gap: 8, marginTop: 9 }}>
                        {items.map((c) => {
                          const expanded = expandedCampaignId === c.id;
                          const cdb = databases.find((d) => d.id === c.database_id);
                          const cprofile = profiles.find((x) => x.id === c.comm_profile_id);
                          return (
                            <div key={c.id}>
                              <button
                                type="button"
                                aria-expanded={expanded}
                                className={`${styles.campaignRow} ${campaignId === c.id ? styles.campaignRowActive : ''}`}
                                onClick={() => {
                                  if (expanded) {
                                    setExpandedCampaignId(null);
                                  } else {
                                    // Accordion: opening one collapses all others,
                                    // and the wizard below starts at Step 1.
                                    setExpandedCampaignId(c.id);
                                    loadCampaign(c);
                                  }
                                }}
                              >
                                <span style={{ display: 'inline-grid', transform: expanded ? 'none' : 'rotate(-90deg)', transition: 'transform .2s', color: 'var(--cd-faint)' }}>
                                  <IconChevronDown size={16} />
                                </span>
                                <strong style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{c.name}</strong>
                                <span className={`${styles.pill} ${styles[statusPill(c.status)]}`}>
                                  {c.status === 'ready_to_print' ? 'ready to print' : c.status}
                                </span>
                                {c.status === 'scheduled' && c.scheduled_at && (
                                  <span className={`${styles.pill} ${styles.pillInfo}`}>
                                    {scheduleChannelLabel(c)} · {fmtDateTime(c.scheduled_at)}
                                  </span>
                                )}
                                <span className={styles.muted} style={{ fontSize: 12 }}>
                                  {c.recipient_count} recipient{c.recipient_count === 1 ? '' : 's'} · {fmtDate(c.updated_at || c.created_at)}
                                </span>
                                {campaignId === c.id && (
                                  <span className={`${styles.pill} ${styles.pillSuccess}`}>open now</span>
                                )}
                              </button>
                              {expanded && (
                                <div style={{ margin: '8px 0 4px 26px', padding: '13px 16px', border: '1px solid var(--cd-border)', borderRadius: 14, background: 'var(--cd-surface-2)' }}>
                                  <p style={{ margin: '0 0 6px', fontSize: 13.5 }}>
                                    <strong>Subject:</strong> {c.subject || '(no subject)'}
                                  </p>
                                  <p className={styles.muted} style={{ margin: '0 0 10px', fontSize: 12.5 }}>
                                    Database: {cdb ? cdb.name : 'not attached'} · Sender: {cprofile ? cprofile.name : 'not chosen'} ·{' '}
                                    {(c.filters ?? []).length} filter{(c.filters ?? []).length === 1 ? '' : 's'} · Updated {fmtDate(c.updated_at || c.created_at)}
                                  </p>
                                  {c.status === 'scheduled' && c.scheduled_at && (
                                    <p style={{ margin: '0 0 10px', fontSize: 13 }}>
                                      <strong>Scheduled</strong> for {fmtDateTime(c.scheduled_at)} ({scheduleChannelLabel(c).toLowerCase()}).
                                      The server checks once a day at 9:00 am IST, so it runs at the first check after that time.
                                    </p>
                                  )}
                                  {c.schedule_note && (
                                    <p
                                      style={{
                                        margin: '0 0 10px', fontSize: 13,
                                        color: c.status === 'failed' ? 'var(--cd-danger, #b91c1c)' : undefined,
                                      }}
                                    >
                                      {c.schedule_note}
                                    </p>
                                  )}
                                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      className={`${styles.btn} ${styles.btnSmall}`}
                                      onClick={() => { loadCampaign(c); setStep(1); }}
                                    >
                                      Open at Step 1: Data &amp; sender
                                    </button>
                                    {c.status === 'scheduled' && (
                                      <button
                                        type="button"
                                        className={`${styles.btnGhost} ${styles.btnSmall}`}
                                        onClick={() => cancelSchedule(c)}
                                        disabled={busy === `cancel-schedule-${c.id}`}
                                      >
                                        <IconX size={14} /> {busy === `cancel-schedule-${c.id}` ? 'Cancelling…' : 'Cancel schedule'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className={`${styles.btnGhost} ${styles.btnSmall}`}
                                      onClick={() => duplicateCampaign(c)}
                                      disabled={busy === `duplicate-${c.id}`}
                                    >
                                      <IconLayers size={14} /> {busy === `duplicate-${c.id}` ? 'Duplicating…' : 'Duplicate'}
                                    </button>
                                    <button
                                      type="button"
                                      className={`${styles.btnDanger} ${styles.btnSmall}`}
                                      onClick={() => deleteCampaign(c)}
                                    >
                                      <IconTrash size={14} /> Delete
                                    </button>
                                    <button
                                      type="button"
                                      className={`${styles.btnGhost} ${styles.btnSmall}`}
                                      onClick={() => setExpandedCampaignId(null)}
                                    >
                                      Collapse
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {filtered.length > 0 && (
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 14 }}>
                <span className={styles.muted} style={{ fontSize: 12.5 }}>
                  Showing {visible.length} of {filtered.length} campaign{filtered.length === 1 ? '' : 's'}
                  {filtering && filtered.length !== campaigns.length
                    ? ` matching your search/filter (${campaigns.length} total)`
                    : ''}
                </span>
                <div className={styles.spacer} />
                {!filtering && visible.length < filtered.length && (
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnSmall}`}
                    onClick={() => setVisibleCampaignCount((n) => n + 10)}
                  >
                    Show more campaigns ({filtered.length - visible.length} older)
                  </button>
                )}
                {!filtering && visibleCampaignCount > 5 && (
                  <button
                    type="button"
                    className={`${styles.btnGhost} ${styles.btnSmall}`}
                    onClick={() => setVisibleCampaignCount(5)}
                  >
                    Show less
                  </button>
                )}
              </div>
            )}
            </>
            )}
          </div>
        );
      })()}

      <div className={styles.stepper}>
        {['Data & sender', 'Letter', 'Preview & output'].map((label, i) => (
          <button
            key={label}
            className={`${styles.stepPill} ${step === i + 1 ? styles.stepPillActive : ''} ${step > i + 1 ? styles.stepPillDone : ''}`}
            onClick={() => {
              if (!dataLoaded) return;
              const target = i + 1;
              if (target <= step) setStep(target);
              else if (target === step + 1 && (target !== 2 || db)) setStep(target);
              else if (target === 2 && !db) setError('Choose a database in Step 1 first.');
              else setError('Complete this step first — steps go in order: Data & sender, Letter, Preview & output.');
            }}
          >
            <span className={styles.stepPillNum}>{step > i + 1 ? <IconCheck size={14} /> : i + 1}</span> {label}
          </button>
        ))}
      </div>

      {step === 2 && (
      <>
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div className={styles.stepHead}>
          <span className={styles.stepNum}>2</span>
          <div>
            <h2>Letter</h2>
            <p>Write it yourself, start from a template, or let AI write it.</p>
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Campaign name</label>
          <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {STARTERS.map((s) => (
            <button
              key={s.label}
              className={styles.chip}
              onClick={() => {
                setEditingTemplateId(null);
                setTemplateName('');
                setSubject(s.subject);
                setBody(s.body);
              }}
            >
              <s.Icon size={15} /> {s.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
          <span className={styles.muted} style={{ fontWeight: 650 }}>Letter language:</span>
          {(
            [
              ['en', 'English'],
              ['hi', 'हिंदी'],
              ['mr', 'मराठी'],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              className={letterLang === code ? styles.btn : styles.btnGhost}
              style={{ borderRadius: 999 }}
              onClick={() => setLetterLang(code)}
            >
              {label}
            </button>
          ))}
          <span className={styles.muted}>AI writes in this language; To/Subject/closing labels follow it.</span>
        </div>
        <div className={styles.row}>
          <div className={styles.field} style={{ flex: 3 }}>
            <label className={styles.label}>AI write — describe the letter</label>
            <input
              className={styles.input}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. Loan reminder for defaulters, polite but firm, in English"
            />
          </div>
          <div className={styles.field} style={{ flex: 1, alignSelf: 'end' }}>
            <button className={styles.btn} disabled={busy === 'ai'} onClick={aiWrite}>
              {busy === 'ai' ? 'Writing…' : <><IconSparkles size={16} /> AI write letter</>}
            </button>
          </div>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Subject</label>
          <input className={styles.input} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject — merge fields work here too" />
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Letter body</label>
          <textarea
            ref={bodyRef}
            className={styles.textarea}
            rows={9}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={'Dear {name},\n\nWrite your letter here. Tap a field below to insert personal data.'}
          />
        </div>
        {db && (
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <span className={styles.muted} style={{ alignSelf: 'center' }}>Insert field:</span>
            {db.columns.map((c) => (
              <button key={c.key} className={`${styles.chip} ${styles.chipMono}`} onClick={() => insertField(c.key)}>
                {`{${c.key}}`}
              </button>
            ))}
          </div>
        )}
        <details
          style={{
            marginTop: 16, border: '1px solid var(--cd-border)', borderRadius: 16,
            padding: '4px 16px 14px', background: 'var(--cd-surface-2)',
          }}
        >
          <summary
            style={{
              cursor: 'pointer', fontWeight: 750, fontSize: 14.5,
              minHeight: 48, display: 'flex', alignItems: 'center',
            }}
          >
            Save / reuse this letter{templates.length ? ` · ${templates.length} saved template${templates.length === 1 ? '' : 's'}` : ''}
          </summary>
          <p className={styles.muted} style={{ margin: '0 0 12px', fontSize: 13 }}>
            Save this letter as a template to reuse it, or load one of your saved templates.
          </p>
        {templates.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className={styles.muted} style={{ fontWeight: 650, marginBottom: 8 }}>
              My templates library
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {templates.map((t) => (
                <span key={t.id} style={{ display: 'inline-flex', gap: 2, alignItems: 'center' }}>
                  <button
                    className={styles.chip}
                    title={`${t.category} · ${t.lang.toUpperCase()}`}
                    onClick={() => {
                      setSubject(t.subject);
                      setBody(t.body);
                      if (t.lang === 'hi' || t.lang === 'mr' || t.lang === 'en') setLetterLang(t.lang);
                      setEditingTemplateId(t.id);
                      setTemplateName(t.name);
                      setTemplateCategory(t.category || 'General');
                      setNotice(`Template “${t.name}” loaded. Saving updates this template.`);
                      toast(`Template “${t.name}” loaded`);
                    }}
                  >
                    {t.name} · {t.category}
                  </button>
                  <button
                    className={styles.btnGhost}
                    style={{ padding: '4px 8px', borderRadius: 999 }}
                    title="Delete template"
                    aria-label={`Delete template ${t.name}`}
                    onClick={() => deleteTemplate(t)}
                  >
                    <IconX size={13} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
        <div className={styles.row} style={{ alignItems: 'end', marginBottom: 14 }}>
          <div className={styles.field} style={{ marginBottom: 0 }}>
            <label className={styles.label}>{editingTemplateId ? 'Editing saved template' : 'Save this letter as template'}</label>
            <input
              className={styles.input}
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Template name, e.g. Loan reminder — final"
            />
          </div>
          <div className={styles.field} style={{ marginBottom: 0, maxWidth: 190 }}>
            <label className={styles.label}>Category</label>
            <select
              className={styles.select}
              value={templateCategory}
              onChange={(e) => setTemplateCategory(e.target.value)}
            >
              {[...new Set(['General', 'Loan & Bank', 'Birthday', 'Fees', 'Invitation', 'Welcome', 'Thank You', 'Notice', templateCategory])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <button className={styles.btnGhost} onClick={() => saveTemplate()} disabled={busy === 'template'}>
            {busy === 'template' ? 'Saving…' : editingTemplateId ? <><IconPencil size={14} /> Update template</> : 'Save template'}
          </button>
          {editingTemplateId && (
            <button className={styles.btnGhost} onClick={() => saveTemplate(true)} disabled={busy === 'template'}>
              Save as new copy
            </button>
          )}
        </div>
        </details>
      </div>

      <div className={styles.wizardNav}>
        <button className={styles.btnGhost} onClick={() => setStep(1)}>← Back: Data &amp; sender</button>
        <button className={styles.btn} onClick={() => setStep(3)}>Next: Preview &amp; output →</button>
      </div>
      </>
      )}

      {step === 1 && (
      <>
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div className={styles.stepHead}>
          <span className={styles.stepNum}>1</span>
          <div>
            <h2>Data &amp; sender</h2>
            <p>Attach your people and choose who the letter comes from.</p>
          </div>
        </div>
        {isMember && dataLoaded && (databases.length === 0 || profiles.length === 0) && (
          <p
            role="note"
            style={{
              margin: '0 0 14px', padding: '12px 14px', borderRadius: 14,
              border: '1.5px solid var(--cd-accent)', background: 'var(--cd-accent-soft)',
              color: '#9a3412', fontSize: 14, lineHeight: 1.55, fontWeight: 600,
            }}
          >
            No {databases.length === 0 && profiles.length === 0
              ? 'database/sender profile'
              : databases.length === 0
                ? 'database'
                : 'sender profile'}{' '}
            shared with your department yet — ask your owner to check your department
            and permissions in User Management.
          </p>
        )}
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Database</label>
            <select className={styles.select} value={databaseId} disabled={!dataLoaded} onChange={(e) => { setDatabaseId(e.target.value); setFilters([]); setPreviewIdx(0); }}>
              <option value="">{dataLoaded ? '— Choose database —' : 'Loading databases…'}</option>
              {databases.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({peopleLabel(d.row_count)})
                </option>
              ))}
            </select>
            {dataLoaded && !loadFailed && databases.length === 0 && !isMember && (
              <div style={{ textAlign: 'center', padding: '10px 6px 2px' }}>
                <BrandLogo size={64} />
                <p className={styles.muted} style={{ margin: '6px 0 0' }}>
                  No databases yet — <Link href="/dashboard/databases">import CSV / Excel first</Link>.
                </p>
              </div>
            )}
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Communication profile (sender)</label>
            <select className={styles.select} value={profileId} disabled={!dataLoaded} onChange={(e) => { setProfileId(e.target.value); rememberSenderProfile(ownerIdRef.current, e.target.value); }}>
              <option value="">{dataLoaded ? '— No sender profile —' : 'Loading sender profiles…'}</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.organisation || p.name || 'Profile'}
                  {p.is_default ? ' (default)' : ''}
                </option>
              ))}
            </select>
            {dataLoaded && !loadFailed && profiles.length === 0 && !isMember && (
              <p className={styles.muted}>
                <Link href="/dashboard/profiles">Create a sender profile</Link> for header, footer and signature.
              </p>
            )}
          </div>
        </div>

        {db && (
          <>
            <details
              open={filters.length > 0}
              style={{
                marginTop: 10, border: '1px solid var(--cd-border)', borderRadius: 16,
                padding: '4px 16px 14px', background: 'var(--cd-surface-2)',
              }}
            >
              <summary
                style={{
                  cursor: 'pointer', fontWeight: 750, fontSize: 14.5,
                  minHeight: 48, display: 'flex', alignItems: 'center',
                }}
              >
                Filters &amp; conditions — {recipients.length} of {peopleLabel(db.row_count)} selected
                {filters.length ? ` · ${filters.length} filter${filters.length === 1 ? '' : 's'} on` : ' · tap to narrow the list'}
              </summary>
            {suggestions.length > 0 && (
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 12 }}>
                <span className={styles.muted} style={{ alignSelf: 'center', display: 'inline-flex', gap: 5, alignItems: 'center' }}><IconSparkles size={14} /> Smart suggestions:</span>
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    className={styles.chip}
                    onClick={() => setFilters((f) => [...f, s.filter])}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} disabled={busy === 'analyse'} onClick={aiAnalyse}>
                <IconSparkles size={14} /> {busy === 'analyse' ? 'AI is analysing…' : 'AI analyse this data'}
              </button>
              <span className={styles.muted}>AI reads patterns (defaulters, dues, birthdays) and suggests groups — you approve.</span>
            </div>
            {dataIssues.length > 0 && (
              <div
                style={{
                  background: 'var(--cd-warning-bg)', border: '1px solid var(--cd-warning)', borderRadius: 14,
                  padding: '14px 16px', marginBottom: 14, fontSize: 13.5, lineHeight: 1.6,
                }}
              >
                <strong>Suggestion box — records to complete</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {dataIssues.map((issue, i) => (
                    <li key={i}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}
            {aiInsights.length > 0 && (
              <div className={styles.notice} style={{ display: 'block' }}>
                <strong>AI insights</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {aiInsights.map((ins, i) => (
                    <li key={i}>{ins}</li>
                  ))}
                </ul>
              </div>
            )}
            {aiSuggestions.length > 0 && (
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 12 }}>
                {aiSuggestions.map((sug, i) => (
                  <button
                    key={i}
                    className={styles.chip}
                    title={sug.reason}
                    onClick={() => setFilters((f) => [...f, sug.filter])}
                  >
                    <IconSparkles size={13} /> {sug.label}
                  </button>
                ))}
              </div>
            )}
            {filters.map((f, i) => (
              <div key={i} className={styles.row} style={{ marginBottom: 10 }}>
                <select
                  className={styles.select}
                  value={f.column}
                  onChange={(e) =>
                    setFilters((all) => all.map((x, j) => (j === i ? { ...x, column: e.target.value } : x)))
                  }
                >
                  {db.columns.map((c) => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
                <select
                  className={styles.select}
                  value={f.op}
                  onChange={(e) =>
                    setFilters((all) =>
                      all.map((x, j) => (j === i ? { ...x, op: e.target.value as CampaignFilter['op'] } : x))
                    )
                  }
                >
                  {OPS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                {f.op !== 'empty' && f.op !== 'notempty' && f.op !== 'birthday_today' && (
                  <input
                    className={styles.input}
                    value={f.value}
                    placeholder="Value, e.g. male / Example Village / 10000"
                    onChange={(e) =>
                      setFilters((all) => all.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))
                    }
                  />
                )}
                <button
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  style={{ flex: '0 0 auto' }}
                  onClick={() => setFilters((all) => all.filter((_, j) => j !== i))}
                >
                  <IconX size={13} /> Remove
                </button>
              </div>
            ))}
            <button
              className={`${styles.btnGhost} ${styles.btnSmall}`}
              style={{ minHeight: 44 }}
              onClick={() =>
                setFilters((f) => [...f, { column: db.columns[0]?.key ?? '', op: 'eq', value: '' }])
              }
            >
              <IconPlus size={14} /> Add condition
            </button>
            </details>
          </>
        )}
      </div>

      <div className={styles.wizardNav}>
        <span className={styles.muted}>
          {db ? `${peopleLabel(recipients.length)} selected` : dataLoaded ? 'Choose a database to continue' : 'Loading…'}
        </span>
        <button className={styles.btn} disabled={!db} onClick={() => setStep(2)}>
          Next: Write letter →
        </button>
      </div>
      </>
      )}

      {step === 3 && (
      <>
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div className={styles.stepHead}>
          <span className={styles.stepNum}>3</span>
          <div>
            <h2>Preview &amp; output</h2>
            <p>Check real personalised letters, then print or download all.</p>
          </div>
        </div>
        {db && previewRow ? (
          <>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14, flexWrap: 'wrap' }}>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} disabled={previewIdx <= 0} onClick={() => setPreviewIdx((i) => i - 1)}>
                <IconArrowLeft /> Previous
              </button>
              <strong>
                Letter {Math.min(previewIdx + 1, recipients.length)} of {recipients.length}
              </strong>
              <button
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                disabled={previewIdx >= recipients.length - 1}
                onClick={() => setPreviewIdx((i) => i + 1)}
              >
                Next <IconArrowRight />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              {(
                [
                  ['pdf', 'PDF / Print look'],
                  ['email', 'Email look'],
                  ['whatsapp', 'WhatsApp look'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  className={previewTab === tab ? styles.btn : styles.btnGhost}
                  style={{ borderRadius: 999 }}
                  onClick={() => setPreviewTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>
            {previewTab === 'email' && (
              <div className={styles.emailPreview}>
                <div className={styles.emailHead}>
                  <span className={styles.avatar}>
                    {(profile?.name || profile?.organisation || 'S').charAt(0).toUpperCase()}
                  </span>
                  <div style={{ minWidth: 0, lineHeight: 1.45 }}>
                    <strong>{profile?.name || profile?.organisation || 'Your Name'}</strong>
                    <div className={styles.muted} style={{ fontSize: 12, marginTop: 2, overflowWrap: 'anywhere' }}>
                      to {nameColumn ? previewRow[nameColumn.key] : 'recipient'}
                      {emailColumn ? ` <${previewRow[emailColumn.key] || ''}>` : ''}
                    </div>
                  </div>
                  <span className={styles.muted} style={{ marginLeft: 'auto', fontSize: 12 }}>now</span>
                </div>
                <div className={styles.emailSubject}>{mergeFields(subject || '(no subject)', previewRow)}</div>
                <div className={`${styles.emailBody} ${letterLang !== 'en' ? styles.letterDeva : ''}`}>
                  {profile?.header_mode === 'image' && profile.header_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.header_image_url} alt="Header" style={{ width: '100%', objectFit: 'contain', display: 'block', marginBottom: 12 }} />
                  ) : profile?.header_mode === 'html' && profile.header_html ? (
                    <div style={{ marginBottom: 12 }} dangerouslySetInnerHTML={{ __html: cleanLetterHtml(profile.header_html) }} />
                  ) : profile && (profile.organisation || profile.logo_url) ? (
                    <div
                      style={{
                        display: profile.header_layout && profile.header_layout !== 'stacked' ? 'flex' : 'block',
                        alignItems: 'center', gap: 16, marginBottom: 12,
                        flexDirection: profile.header_layout === 'logo-right-data-left' ? 'row-reverse' : 'row',
                        textAlign:
                          profile.header_layout === 'logo-left-data-centre' ? 'center'
                          : profile.header_layout === 'logo-left-data-right' ? 'right'
                          : profile.header_layout && profile.header_layout !== 'stacked' ? 'left'
                          : profile.logo_position === 'left' ? 'left'
                          : profile.logo_position === 'right' ? 'right' : 'center',
                      }}
                    >
                      {profile.header_layout !== 'data-only' && profile.logo_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={profile.logo_url} alt="Logo" style={{ height: profile.logo_size === 'small' ? 40 : profile.logo_size === 'large' ? 84 : 58, objectFit: 'contain', display: 'block', flexShrink: 0, marginLeft: profile.header_layout && profile.header_layout !== 'stacked' ? 0 : profile.logo_position === 'left' ? 0 : 'auto', marginRight: profile.header_layout && profile.header_layout !== 'stacked' ? 0 : profile.logo_position === 'right' ? 0 : 'auto' }} />
                      )}
                      <div style={{ flex: profile.header_layout && profile.header_layout !== 'stacked' ? 1 : undefined }}>
                        {profile.organisation && <div style={{ fontWeight: 700, fontSize: 19, color: '#7c2d12' }}>{profile.organisation}</div>}
                        {profile.header_text && <div style={{ color: '#57534e', fontSize: 12.5 }}>{profile.header_text}</div>}
                        {(profile.address || profile.phone || profile.email) && (
                          <div style={{ color: '#57534e', fontSize: 12.5 }}>{[profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')}</div>
                        )}
                      </div>
                    </div>
                  ) : null}
                  {mergeFields(body || '(letter body is empty)', previewRow)
                    .split(/\n{2,}/)
                    .filter((p) => p.trim())
                    .map((p, i) => (
                      <p key={i} style={{ margin: '0 0 12px', whiteSpace: 'pre-wrap' }}>{p}</p>
                    ))}
                  {(() => {
                    const closing = resolveClosing(profile, letterLang);
                    if (!closing) return null;
                    return (
                      <div className={styles.closingBlock}>
                        {closing.topLines.map((line, i) => (
                          <div key={i}>{line}</div>
                        ))}
                        {profile?.signature_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={profile.signature_url} alt="Signature" style={{ height: 52, objectFit: 'contain' }} />
                        ) : (
                          <div style={{ height: 38 }} />
                        )}
                        {closing.bottomLines.map((line, i) => (
                          <div key={i} style={{ fontWeight: line.bold ? 700 : 400 }}>{line.text}</div>
                        ))}
                      </div>
                    );
                  })()}
                  {profile?.footer_mode === 'image' && profile.footer_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.footer_image_url} alt="Footer" style={{ width: '100%', objectFit: 'contain', display: 'block', marginTop: 24 }} />
                  ) : profile?.footer_mode === 'html' && profile.footer_html ? (
                    <div style={{ marginTop: 24 }} dangerouslySetInnerHTML={{ __html: cleanLetterHtml(profile.footer_html) }} />
                  ) : profile?.footer_text ? (
                    <div style={{ marginTop: 24, paddingTop: 8, borderTop: '1px solid #e7e5e4', textAlign: 'center', color: '#78716c', fontSize: 11 }}>{profile.footer_text}</div>
                  ) : null}
                </div>
                <p className={styles.muted} style={{ fontSize: 12, margin: '10px 2px 0' }}>
                  This is how the email appears in the recipient inbox.
                </p>
              </div>
            )}
            {previewTab === 'whatsapp' && (
              <div className={styles.waPreview}>
                <div className={styles.waHead}>
                  <span className={styles.avatar} style={{ background: '#25d366' }}>
                    {(nameColumn ? previewRow[nameColumn.key] : 'R').charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <strong style={{ color: '#fff' }}>
                      {nameColumn ? previewRow[nameColumn.key] : 'Recipient'}
                    </strong>
                    <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,.85)' }}>online</div>
                  </div>
                </div>
                <div className={styles.waChat}>
                  <div className={styles.waBubble}>
                    <div style={{ whiteSpace: 'pre-wrap' }}>
                      {mergeFields(body || '(letter body is empty)', previewRow)}
                    </div>
                    <div className={styles.waMeta}>
                      {new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} ✓✓
                    </div>
                  </div>
                </div>
                <p className={styles.muted} style={{ fontSize: 12, margin: '10px 2px 0' }}>
                  This is how the WhatsApp message appears to the recipient.
                </p>
              </div>
            )}
            {previewTab === 'pdf' && (
              <>
            <p className={styles.muted} style={{ margin: '0 0 10px', fontSize: 12.5 }}>
              {profile?.header_mode === 'html' || profile?.footer_mode === 'html'
                ? 'Preview — note: a pasted ready header/footer is simplified to clean text lines in the PDF/print, so colours and layout of that part may differ.'
                : 'Preview — this is how the PDF and print will look.'}
              {profile?.outward_next
                ? ' The outward number shown is provisional — the final number is allotted when the letter is sent/printed, so it can differ if other letters go first.'
                : ''}
            </p>
            <div className={`${styles.letterPreview} ${letterLang !== 'en' ? styles.letterDeva : ''}`}>
              {profile?.header_mode === 'image' && profile.header_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.header_image_url} alt="Header" style={{ width: '100%', objectFit: 'contain', display: 'block' }} />
              ) : profile?.header_mode === 'html' && profile.header_html ? (
                <div dangerouslySetInnerHTML={{ __html: cleanLetterHtml(profile.header_html) }} />
              ) : profile && (profile.organisation || profile.header_text || profile.logo_url) ? (
                <div
                  style={{
                    display: profile.header_layout && profile.header_layout !== 'stacked' ? 'flex' : 'block',
                    alignItems: 'center',
                    gap: 16,
                    flexDirection: profile.header_layout === 'logo-right-data-left' ? 'row-reverse' : 'row',
                    textAlign:
                      profile.header_layout === 'logo-left-data-centre'
                        ? 'center'
                        : profile.header_layout === 'logo-left-data-right'
                          ? 'right'
                          : profile.header_layout && profile.header_layout !== 'stacked'
                            ? 'left'
                            : profile.logo_position === 'left'
                              ? 'left'
                              : profile.logo_position === 'right'
                                ? 'right'
                                : 'center',
                  }}
                >
                  {profile.header_layout !== 'data-only' && profile.logo_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={profile.logo_url}
                      alt="Logo"
                      style={{
                        height: profile.logo_size === 'small' ? 40 : profile.logo_size === 'large' ? 84 : 58,
                        objectFit: 'contain',
                        marginBottom: profile.header_layout && profile.header_layout !== 'stacked' ? 0 : 6,
                        display: 'block',
                        flexShrink: 0,
                        marginLeft:
                          profile.header_layout && profile.header_layout !== 'stacked'
                            ? profile.header_layout === 'logo-centre-data-left' ? 'auto' : 0
                            : profile.logo_position === 'left' ? 0 : 'auto',
                        marginRight:
                          profile.header_layout && profile.header_layout !== 'stacked'
                            ? profile.header_layout === 'logo-centre-data-left' ? 'auto' : 0
                            : profile.logo_position === 'right' ? 0 : 'auto',
                      }}
                    />
                  )}
                  <div style={{ flex: profile.header_layout && profile.header_layout !== 'stacked' ? 1 : undefined }}>
                    {profile.organisation && (
                      <div style={{ fontWeight: 700, fontSize: 19, letterSpacing: 0.4, color: '#7c2d12' }}>
                        {profile.organisation}
                      </div>
                    )}
                    {profile.header_text && (
                      <div style={{ color: '#57534e', fontSize: 12.5, marginTop: 2 }}>{profile.header_text}</div>
                    )}
                    {(profile.address || profile.phone || profile.email) && (
                      <div style={{ color: '#57534e', fontSize: 12.5, marginTop: 2 }}>
                        {[profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
              <div style={{ borderTop: '2.2px solid #ea580c', marginTop: 12 }} />
              <div style={{ borderTop: '0.7px solid #fdba74', marginTop: 2.5, marginBottom: 16 }} />
              <div
                style={{
                  display: 'flex', justifyContent: 'space-between', gap: 12,
                  fontSize: 13, marginBottom: 18, color: '#44403c', lineHeight: 1.55,
                }}
              >
                <span title="Provisional — final outward number is allotted when sent/printed">
                  {profile?.outward_next
                    ? `${L.outward}: ${profile.outward_prefix || ''}${profile.outward_next + Math.min(previewIdx, Math.max(recipients.length - 1, 0))} (provisional)`
                    : ''}
                </span>
                <span>
                  {L.date}:{' '}
                  {new Date().toLocaleDateString('en-IN', {
                    day: 'numeric', month: 'long', year: 'numeric',
                  })}
                </span>
              </div>
              {(previewRow.name || previewRow.address) && (
                <div style={{ marginBottom: 18, lineHeight: 1.55 }}>
                  <div style={{ marginBottom: 2 }}>{L.to}</div>
                  {previewRow.name && <div style={{ fontWeight: 700 }}>{previewRow.name}</div>}
                  {previewRow.address && <div>{previewRow.address}</div>}
                  {previewRow.city && !String(previewRow.address || '').includes(previewRow.city) && (
                    <div>{previewRow.city}</div>
                  )}
                </div>
              )}
              {subject && (
                <div
                  style={{
                    fontWeight: 700, fontSize: 14.5, marginBottom: 16,
                    textDecoration: 'underline', textDecorationColor: '#fdba74',
                  }}
                >
                  {`${L.subject}: ${mergeFields(subject, previewRow)}`}
                </div>
              )}
              {mergeFields(body || '(letter body is empty)', previewRow)
                .split(/\n{2,}/)
                .filter((p) => p.trim())
                .map((p, i) => (
                  <p
                    key={i}
                    style={{
                      margin: '0 0 14px',
                      textAlign: i === 0 && p.length < 60 ? 'left' : 'justify',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {p}
                  </p>
                ))}
              {(() => {
                const closing = resolveClosing(profile, letterLang);
                if (!closing) return null;
                return (
                  <div className={styles.closingBlock}>
                    {closing.topLines.map((line, i) => (
                      <div key={i}>{line}</div>
                    ))}
                    {profile?.signature_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profile.signature_url} alt="Signature" style={{ height: 54, objectFit: 'contain' }} />
                    ) : (
                      <div style={{ height: 40 }} />
                    )}
                    {closing.bottomLines.map((line, i) => (
                      <div key={i} style={{ fontWeight: line.bold ? 700 : 400 }}>{line.text}</div>
                    ))}
                  </div>
                );
              })()}
              {profile?.footer_mode === 'image' && profile.footer_image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.footer_image_url} alt="Footer" style={{ width: '100%', objectFit: 'contain', display: 'block', marginTop: 44 }} />
              ) : profile?.footer_mode === 'html' && profile.footer_html ? (
                <div style={{ marginTop: 44 }} dangerouslySetInnerHTML={{ __html: cleanLetterHtml(profile.footer_html) }} />
              ) : (profile?.footer_text || recipients.length > 1) ? (
                <div
                  style={{
                    marginTop: 44, paddingTop: 8, borderTop: '1px solid #e7e5e4',
                    textAlign: 'center', color: '#78716c', fontSize: 11,
                  }}
                >
                  {[
                    profile?.footer_text,
                    recipients.length > 1
                      ? `Page ${Math.min(previewIdx + 1, recipients.length)} of ${recipients.length}`
                      : '',
                  ]
                    .filter(Boolean)
                    .join('  ·  ')}
                </div>
              ) : null}
            </div>
              </>
            )}
          </>
        ) : (
          <p className={styles.muted}>
            Choose a database above to preview real personalised letters here.
          </p>
        )}
        <div className={styles.outputBar}>
          <div className={styles.outputMeta}>
            <strong style={{ fontSize: 14 }}>
              {recipients.length} letter{recipients.length === 1 ? '' : 's'} ready
            </strong>
            <div className={styles.spacer} />
            {!emailWhatsappLocked && (
              <label style={{ display: 'flex', gap: 7, alignItems: 'center', fontSize: 13.5, fontWeight: 600 }}>
                <input type="checkbox" checked={attachPdf} onChange={(e) => setAttachPdf(e.target.checked)} />
                Attach PDF in email
              </label>
            )}
          </div>
          <div className={styles.outputActions}>
          <button className={styles.btn} disabled={!!busy} onClick={() => output('print')} aria-label={`Print all ${recipients.length} letters`}>
            {busy === 'print' ? 'Preparing…' : <><IconPrinter size={16} /> <span className={styles.outputLong}>Print all ({recipients.length})</span><span className={styles.outputShort}>Print ({recipients.length})</span></>}
          </button>
          <button className={styles.btn} disabled={!!busy} onClick={() => output('download')} aria-label={`Download PDF of ${recipients.length} letters`}>
            {busy === 'download' ? 'Preparing…' : <><IconDownload size={16} /> <span className={styles.outputLong}>Download PDF ({recipients.length})</span><span className={styles.outputShort}>PDF ({recipients.length})</span></>}
          </button>
          <button className={styles.btn} disabled={!!busy} aria-busy={busy === 'email-open' || busy === 'email'} onClick={openEmailPopup} aria-label={`Email all ${emailable.length} letters`}>
            {busy === 'email-open'
              ? <><span className={styles.spinner} aria-hidden="true" /> Preparing email…</>
              : busy === 'email'
                ? <><span className={styles.spinner} aria-hidden="true" /> Emailing…</>
                : <><IconSend size={16} /> <span className={styles.outputLong}>Email all ({emailable.length}){emailWhatsappLocked ? ' · Pro' : ''}</span><span className={styles.outputShort}>Email ({emailable.length}){emailWhatsappLocked ? ' · Pro' : ''}</span></>}
          </button>
          <button
            className={styles.btnGhost}
            disabled={!!busy}
            aria-label={`WhatsApp ${whatsappable.length} people`}
            onClick={() => {
              if (emailWhatsappLocked) { lockedFeature('WhatsApp sending'); return; }
              setShowWhatsApp((v) => !v);
            }}
          >
            <IconChat size={16} /> <span className={styles.outputLong}>WhatsApp ({whatsappable.length}){emailWhatsappLocked ? ' · Pro' : ''}</span><span className={styles.outputShort}>WhatsApp ({whatsappable.length})</span>
          </button>
          <button className={`${styles.btnGhost} ${styles.outputSave}`} disabled={!!busy} onClick={onSave}>
            {busy === 'save' ? 'Saving…' : <><span className={styles.outputLong}>Save campaign</span><span className={styles.outputShort}>Save</span></>}
          </button>
          </div>
        </div>

        <div
          style={{
            marginTop: 16, padding: '14px 16px', borderRadius: 16,
            border: '1px solid var(--cd-border)', background: 'var(--cd-surface-2)',
          }}
        >
          <strong style={{ fontSize: 14.5 }}>Schedule for later</strong>
          <p className={styles.muted} style={{ margin: '4px 0 12px', fontSize: 13 }}>
            Pick a date and time. The server checks once a day at 9:00 am IST, so an email
            schedule sends at the first check <em>after</em> your chosen time — for example,
            choosing today 6:00 pm sends tomorrow 9:00 am. A print schedule is marked
            “Ready to print” then; open the campaign here and print it.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
            <div className={styles.field} style={{ flex: '1 1 210px', minWidth: 0, marginBottom: 0 }}>
              <label className={styles.label}>Date &amp; time</label>
              <input
                type="datetime-local"
                className={styles.input}
                value={scheduleAt}
                min={toLocalInputValue(new Date().toISOString())}
                onChange={(e) => setScheduleAt(e.target.value)}
              />
            </div>
            <div className={styles.field} style={{ flex: '1 1 180px', minWidth: 0, marginBottom: 0 }}>
              <label className={styles.label}>Channel</label>
              <select
                className={styles.select}
                value={scheduleChannel}
                onChange={(e) => setScheduleChannel(e.target.value as 'email' | 'print')}
              >
                <option value="email">Email automatically ({emailable.length} with email)</option>
                <option value="print">Print — mark ready to print</option>
              </select>
            </div>
            <button
              type="button"
              className={styles.btn}
              disabled={!!busy || !scheduleAt}
              onClick={scheduleCampaign}
              style={{ flex: '0 1 auto' }}
            >
              <IconSend size={15} /> {busy === 'schedule' ? 'Scheduling…' : 'Schedule campaign'}
            </button>
          </div>
          {campaigns.find((c) => c.id === campaignId)?.status === 'scheduled' && (
            <p className={styles.muted} style={{ margin: '10px 0 0', fontSize: 13 }}>
              This campaign is currently scheduled
              {scheduleAt ? ` for ${fmtDateTime(new Date(scheduleAt))}` : ''}. Scheduling
              again updates the time; “Cancel schedule” in My campaigns stops it.
            </p>
          )}
        </div>
        {showWhatsApp && (
          <div style={{ marginTop: 16 }}>
            <p className={styles.muted} style={{ marginTop: 0 }}>
              WhatsApp opens a chat with the personalised letter ready — tap send for each person.
              (Bulk WhatsApp API sending needs a WhatsApp Business account, coming in a later phase.)
            </p>
            {whatsappable.length === 0 ? (
              <p className={styles.muted}>No selected person has a valid phone number.</p>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {whatsappable.slice(0, 100).map((r, i) => (
                  <a
                    key={i}
                    className={styles.chip}
                    href={body.trim() ? waLink(r) : undefined}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => {
                      if (!body.trim()) {
                        e.preventDefault();
                        setError('Write the letter first.');
                        toast('Write the letter first', true);
                      } else {
                        toast('Opening WhatsApp with the letter ready');
                      }
                    }}
                  >
                    <IconChat size={13} /> {nameColumn ? r[nameColumn.key] : r[phoneColumn!.key]}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
        <p className={styles.muted} style={{ marginBottom: 0 }}>
          Email goes through your own SMTP — set it up once in{' '}
          <Link href="/dashboard/credentials">Manage Credentials</Link>. Emails send in batches of 10 with live progress in a popup.
        </p>
      </div>
      <div className={styles.wizardNav}>
        <button className={styles.btnGhost} onClick={() => setStep(2)}>← Back: Letter</button>
        <button className={styles.btnGhost} onClick={() => setStep(1)}>Back: Data &amp; sender</button>
      </div>
      </>
      )}
      {emailJob?.minimised && emailJob.phase === 'sending' && (
        <button
          type="button"
          className={styles.sendPill}
          onClick={() => setEmailJob((j) => (j ? { ...j, minimised: false } : j))}
          aria-label="Show email sending progress"
        >
          <span className={styles.pulseDot} />
          Sending emails… {emailJob.sent + emailJob.failed} of {emailJob.letters.length}
          {emailJob.failed > 0 ? ` · ${emailJob.failed} failed` : ''}
        </button>
      )}
      {emailJob && !emailJob.minimised && (
        <div
          className={styles.modalOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="Email campaign"
          onClick={() => {
            if (emailJob.phase === 'sending')
              setEmailJob((j) => (j ? { ...j, minimised: true } : j));
            else if (emailJob.phase === 'confirm') setEmailJob(null);
          }}
        >
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <span className={`${styles.iconBadge} ${styles.iconTeal}`} style={{ marginBottom: 0, flexShrink: 0 }}>
                <IconSend size={22} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2>
                  {emailJob.phase === 'confirm'
                    ? 'Send this campaign by email?'
                    : emailJob.phase === 'sending'
                      ? 'Sending emails…'
                      : emailJob.stopped
                        ? 'Sending stopped'
                        : 'Email sending complete'}
                </h2>
                <p className={styles.muted} style={{ margin: 0, overflowWrap: 'anywhere' }}>
                  Subject: <strong>{emailJob.subjectPreview}</strong>
                </p>
              </div>
              <button
                type="button"
                className={styles.btnGhost}
                style={{ padding: '7px 10px', borderRadius: 999 }}
                aria-label={emailJob.phase === 'sending' ? 'Minimise — sending continues' : 'Close'}
                onClick={() => {
                  if (emailJob.phase === 'sending')
                    setEmailJob((j) => (j ? { ...j, minimised: true } : j));
                  else setEmailJob(null);
                }}
              >
                <IconClose size={15} />
              </button>
            </div>

            {emailJob.phase === 'confirm' && (
              <>
                <div style={{ display: 'grid', gap: 9, margin: '18px 0', fontSize: 14.5 }}>
                  <div>
                    <strong>{emailJob.letters.length}</strong> personalised email
                    {emailJob.letters.length === 1 ? '' : 's'} will be sent, in batches of 10
                    with live progress here.
                  </div>
                  <div>
                    From:{' '}
                    {emailJob.from ? (
                      <strong style={{ overflowWrap: 'anywhere' }}>{emailJob.from}</strong>
                    ) : (
                      <span style={{ color: 'var(--cd-danger)', fontWeight: 700 }}>
                        no SMTP credential saved yet
                      </span>
                    )}
                  </div>
                  {emailJob.skipped > 0 && (
                    <div>
                      <strong>{emailJob.skipped}</strong> selected person
                      {emailJob.skipped === 1 ? '' : 's'} will be skipped (no valid email address).
                    </div>
                  )}
                  <div className={styles.muted}>
                    Closing: {profile?.closing_style === 'notice' ? 'Notice (For organisation + Authorised Signatory)' : profile?.closing_style === 'custom' ? 'Custom closing from your profile' : 'Letter (Yours faithfully)'}
                    {attachPdf ? ' · PDF attached to each email' : ' · no PDF attachment'}
                  </div>
                  {profile?.outward_next ? (
                    <div className={styles.muted}>
                      Outward numbers in the preview are provisional — final numbers are
                      allotted as each letter is sent, so they can differ if other letters go first.
                    </div>
                  ) : null}
                </div>
                {!emailJob.from && (
                  <p className={styles.muted}>
                    Add your email account in{' '}
                    <Link href="/dashboard/credentials">Manage Credentials</Link> first, then
                    come back and send.
                  </p>
                )}
                <div className={styles.modalActions}>
                  <button
                    className={styles.btn}
                    disabled={!emailJob.from || !!busy}
                    onClick={() => runEmailChunks(emailJob)}
                  >
                    {busy === 'email'
                      ? <><span className={styles.spinner} aria-hidden="true" /> Sending…</>
                      : <><IconSend size={16} /> Send {emailJob.letters.length} email{emailJob.letters.length === 1 ? '' : 's'}</>}
                  </button>
                  <button className={styles.btnGhost} onClick={() => setEmailJob(null)}>
                    Cancel
                  </button>
                </div>
              </>
            )}

            {emailJob.phase !== 'confirm' && (
              <>
                <div style={{ margin: '18px 0 8px' }}>
                  <div className={styles.progressTrack} role="progressbar" aria-valuemin={0} aria-valuemax={emailJob.letters.length} aria-valuenow={emailJob.sent + emailJob.failed}>
                    <div
                      className={styles.progressFill}
                      style={{
                        width: `${emailJob.letters.length ? ((emailJob.sent + emailJob.failed) / emailJob.letters.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <p style={{ margin: '10px 0 0', fontSize: 14.5 }}>
                    <strong>
                      {emailJob.sent + emailJob.failed} of {emailJob.letters.length}
                    </strong>{' '}
                    done · <strong style={{ color: 'var(--cd-success)' }}>{emailJob.sent} sent</strong>
                    {emailJob.failed > 0 && (
                      <>
                        {' '}· <strong style={{ color: 'var(--cd-danger)' }}>{emailJob.failed} failed</strong>
                      </>
                    )}
                    {emailJob.phase === 'sending' && emailJob.remaining > 0
                      ? ` · ${emailJob.remaining} to go`
                      : ''}
                    {' '}· {emailJob.letters.length
                      ? Math.round(((emailJob.sent + emailJob.failed) / emailJob.letters.length) * 100)
                      : 100}%
                  </p>
                </div>
                {emailJob.phase === 'sending' && (
                  <>
                    <p className={styles.muted}>
                      You can minimise this popup — sending continues on this page. Please keep
                      this tab open until it finishes. Closing the popup does not stop sending;
                      use “Stop after this batch” if you want to end it.
                    </p>
                    <div className={styles.modalActions}>
                      <button
                        className={styles.btnGhost}
                        onClick={() => setEmailJob((j) => (j ? { ...j, minimised: true } : j))}
                      >
                        Minimise (keep sending)
                      </button>
                      <button
                        className={styles.btnGhost}
                        onClick={() => {
                          emailRunRef.current.stop = true;
                          setNotice('Sending will stop after the current batch of 10 finishes.');
                          toast('Sending will stop after this batch');
                        }}
                      >
                        Stop after this batch
                      </button>
                    </div>
                  </>
                )}
                {emailJob.phase === 'done' && (
                  <>
                    <Mascot pose={emailJob.failed ? 'thinking' : 'delivering'} height={120} />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '6px 0 14px' }}>
                      <span className={`${styles.pill} ${styles.pillSuccess}`}>{emailJob.sent} sent</span>
                      <span className={`${styles.pill} ${emailJob.failed ? styles.pillDanger : styles.pillNeutral}`}>
                        {emailJob.failed} failed
                      </span>
                      <span className={`${styles.pill} ${styles.pillNeutral}`}>{emailJob.skipped} skipped (no email)</span>
                      {emailJob.remaining > 0 && (
                        <span className={`${styles.pill} ${styles.pillWarning}`}>{emailJob.remaining} not attempted</span>
                      )}
                    </div>
                    {emailJob.failures.length > 0 && (
                      <div
                        style={{
                          background: 'var(--cd-danger-bg)', border: '1px solid var(--cd-danger)', borderRadius: 12,
                          padding: '10px 13px', marginBottom: 14, fontSize: 13, lineHeight: 1.55,
                          color: '#991b1b', maxHeight: 150, overflowY: 'auto',
                        }}
                      >
                        {emailJob.failures.slice(0, 8).map((f, i) => (
                          <div key={i} style={{ overflowWrap: 'anywhere' }}>
                            {f.email ? `${f.email}: ` : ''}{humanSendError(f.error)}
                          </div>
                        ))}
                        {emailJob.failures.length > 8 && (
                          <div>…and {emailJob.failures.length - 8} more in Analytics → Email log.</div>
                        )}
                      </div>
                    )}
                    <div className={styles.modalActions}>
                      <button className={styles.btn} onClick={() => setEmailJob(null)}>
                        <IconCheck size={16} /> Done
                      </button>
                      {emailJob.failedLetters.length > 0 && (
                        <button
                          className={styles.btnGhost}
                          disabled={!!busy}
                          onClick={() =>
                            runEmailChunks({
                              ...emailJob,
                              letters: emailJob.failedLetters,
                              sent: 0, failed: 0, failures: [], failedLetters: [],
                              skipped: 0, stopped: false,
                              remaining: emailJob.failedLetters.length,
                              phase: 'sending',
                            })
                          }
                        >
                          Retry {emailJob.failedLetters.length} failed only
                        </button>
                      )}
                      <Link href="/dashboard/analytics" className={styles.btnGhost}>
                        View email log
                      </Link>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function CampaignsPage() {
  return (
    <Suspense fallback={<p className={styles.muted}>Loading campaign builder…</p>}>
      <CampaignBuilder />
    </Suspense>
  );
}
