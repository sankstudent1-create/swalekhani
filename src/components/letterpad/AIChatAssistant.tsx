'use client';
import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import type { AppState, LetterForm, AILetterData } from '@/types/letterpad';
import { MISSING_FIELD_LABELS, LANG_META, ALL_LANGS, type AILang } from '@/lib/letterpad/typeProtocols';
import { AI_LETTER_TYPES } from '@/lib/letterpad/constants';
import { liveMissing, isRetryableAiError, AI_MAX_ATTEMPTS, AI_AUTO_RETRY_DELAY_MS, plainErrorText } from '@/lib/letterpad/generationGuards';
import { uiStrings, uiLangFor } from '@/lib/letterpad/uiStrings';
import styles from './AIChatAssistant.module.css';

// ── Message model ─────────────────────────────────────────────
// prompt/kind remember WHICH prompt produced an assistant message,
// so Copy / Retry / Edit & resend act per-message. Error messages
// carry retryPrompt/retryKind so a failed send can be retried
// without retyping. Question messages (ask-back flow) carry no
// prompt and therefore get no action row.
interface Message {
  role: 'user' | 'assistant' | 'error';
  text: string;
  prompt?: string;
  kind?: 'generate' | 'edit';
  retryPrompt?: string;
  retryKind?: 'generate' | 'edit';
}

// A pending clarification question: set when a generation returns
// missing required fields. While it is set, sending a message is
// treated as the ANSWER by default (see send()).
interface PendingQuestion {
  fields: string[];
  originalPrompt: string;
}

interface AIChatAssistantProps {
  state: AppState;
  onSetForm: (form: Partial<LetterForm>, bumpTick?: boolean) => void;
  onFillAI: (data: AILetterData, isFull: boolean, model?: string, brief?: string) => void;
  onAiType?: (t: string) => void;
  onAiLang?: (l: string) => void;
  onAiMode?: (mode: 'content' | 'full') => void;
}

const QUICK_CHIPS = [
  { label: '🚩 मराठी ग्राहक तक्रार', text: 'दोषपूर्ण उत्पादनाबाबत कंपनीकडे मराठीत औपचारिक ग्राहक तक्रार पत्र लिहा — बदली किंवा परताव्याची मागणी करा' },
  { label: '🏢 Corporate Circular', text: 'Draft a formal corporate circular to all department heads regarding office attendance and compliance' },
  { label: '📜 मराठी ना-हरकत (NOC)', text: 'कर्मचाऱ्यास पारपत्र (पासपोर्ट) काढण्यासाठी कंपनीचे मराठीत ना-हरकत प्रमाणपत्र (NOC)' },
  { label: '🎓 मराठी रजेचा अर्ज', text: 'शाळेच्या / महाविद्यालयाच्या प्राचार्यांना आजारपणाच्या रजेसाठी विद्यार्थ्याचा सविनय विनंती अर्ज मराठीत' },
  { label: '💌 मराठी भावस्पर्शी पत्र', text: 'वडिलांना / आईस / आप्तस्वकीयांना सस्नेह नमस्कार करणारे मराठीतील आपुलकीचे पत्र' },
  { label: '🇮🇳 हिंदी शिकायत पत्र', text: 'दोषपूर्ण उत्पाद के संबंध में कंपनी को औपचारिक हिंदी शिकायत पत्र लिखें — प्रतिस्थापन या धनवापसी का अनुरोध करें' },
  { label: '🏢 Formal Business Tone', text: 'Polite and strict formal corporate business tone' },
  { label: '📝 Citizen Application', text: 'Write a formal citizen application to an authority (e.g. Bank Manager, Municipal Officer, Collector)' },
  { label: '📜 Employee NOC', text: 'Issue a No Objection Certificate (NOC) for an employee applying for passport or higher education' },
  { label: '💌 Romantic Love Letter', text: 'Write a deeply romantic, emotional love letter for my sweetheart (remove all headers)' },
  { label: '📢 Corporate Circular', text: 'Issue a corporate circular regarding office attendance and compliance to all department heads' },
  { label: '🤝 Semi-Official Letter', text: 'Convert to a warm semi-official format with personal salutation ("Dear Mr./Ms. ...") and subscription ("Yours sincerely")' },
  { label: '⚠️ Show Cause Notice', text: 'Restructure into a formal Show Cause Notice with WHEREAS and NOW THEREFORE clauses' },
  { label: '⏳ Urgent Reminder', text: 'Add an expedited reminder paragraph referencing previous communication awaiting reply' },
  { label: '🎓 Student Application', text: 'Format as respectful student application to Principal with Class, Roll No., and "Yours obediently"' },
];

// One-tap example prompts for a first-time user (design clarity:
// the modal must explain itself, not just show a sparkle icon).
const EXAMPLE_PROMPTS = [
  { label: '📜 NOC request', text: 'Write a letter to the District Collector requesting an NOC for our high-tech project' },
  { label: '🎓 Leave application', text: 'Write a leave application to my school principal for 3 days of sick leave' },
  { label: '🏦 Bank complaint', text: 'Write a complaint to the bank manager about a wrongly charged fee on my account' },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function AIChatAssistant({ state, onSetForm, onFillAI, onAiType, onAiLang, onAiMode }: AIChatAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  // Collapsible options (2026-11-28, 15% rule 2026-12-11): the
  // chips + language bar + mode/type dropdowns collapse behind
  // one "Options" toggle. The modal is now at most half the
  // screen tall, so on open the options are measured: if they
  // would take more than 15% of the modal's height they start
  // hidden (the toggle still shows the current language and
  // mode). The user can always expand them by hand — that
  // choice is respected until the modal is reopened.
  const [optionsOpen, setOptionsOpen] = useState(true);
  const modalRef = useRef<HTMLDivElement>(null);
  const optionsBodyRef = useRef<HTMLDivElement>(null);
  const userToggledOptionsRef = useRef(false);
  const openModal = () => {
    userToggledOptionsRef.current = false;
    setOptionsOpen(true); // measured pre-paint below; auto-collapses if >15%
    setIsOpen(true);
  };
  useLayoutEffect(() => {
    if (!isOpen || !optionsOpen || userToggledOptionsRef.current) return;
    const modal = modalRef.current;
    const body = optionsBodyRef.current;
    if (!modal || !body) return;
    if (body.scrollHeight > modal.clientHeight * 0.15) setOptionsOpen(false);
  }, [isOpen, optionsOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => {
      if (userToggledOptionsRef.current) return;
      const modal = modalRef.current;
      const body = optionsBodyRef.current;
      if (!modal || !body) return;
      // Re-measure from the natural height even while collapsed.
      const prev = body.style.display;
      body.style.display = 'flex';
      const h = body.scrollHeight;
      body.style.display = prev;
      setOptionsOpen(h <= modal.clientHeight * 0.15);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isOpen]);
  const [selectedLang, setSelectedLang] = useState<'auto' | AILang>('auto');
  // The modal's language follows the site language (state.aiLang),
  // the same way selectedMode follows state.aiMode above. Without
  // this the modal kept its own 'auto' forever: a user who picked
  // Hindi in the header opened the modal to find it still on
  // "Auto — detect from prompt", and the generation came out in
  // English and then reset the header to English (the Sidebar
  // syncs aiLang from the result's language). The header is the
  // master — the modal follows it, and the user can still pick a
  // different language inside the modal for one generation.
  useEffect(() => {
    if (state.aiLang && (state.aiLang as AILang) in LANG_META) setSelectedLang(state.aiLang as AILang);
  }, [state.aiLang, isOpen]);
  // Audit M2/M3: the modal was hardcoded to generationMode 'full'
  // and letterType 'auto' with no controls. Mode defaults to
  // Content-Only, matching the modal's "edit this letter" greeting;
  // type defaults to Auto-detect. Both are generation settings, not
  // synced from a generation (the Sidebar's type dropdown is the
  // one that shows the current letter's type).
  // Mode DOES follow the Sidebar, though: state.aiMode is the one
  // generation mode, and the modal used to keep its own default
  // ('content') — so a user who set "Entire Letterhead" in the
  // Sidebar opened the modal to find it still on Body & Content
  // Only, and the header/signature were silently not generated.
  // The modal reads state.aiMode on open and whenever it changes,
  // and writes back through onAiMode so the two stay in sync.
  const [selectedMode, setSelectedMode] = useState<'content' | 'full'>(state.aiMode || 'full');
  const [selectedType, setSelectedType] = useState<string>('auto');
  useEffect(() => {
    if (state.aiMode) setSelectedMode(state.aiMode);
  }, [state.aiMode, isOpen]);
  // Audit L1: the modal chrome renders in the chosen language.
  // 'auto' follows the stored aiLang; an explicit choice uses it.
  const ui = uiStrings(uiLangFor(selectedLang === 'auto' ? state.aiLang : selectedLang));
  // Audit M7: the chat history used to live only in useState, so a
  // reload lost everything and there was no way to clear it. It now
  // persists to localStorage (same pattern as the draft autosave)
  // and the header has a Clear chat button. The greeting is restored
  // as stored; the language-change effect below refreshes it when
  // it is still the only message.
  const CHAT_KEY = 'swalekhani-ai-chat-v1';
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const raw = window.localStorage.getItem(CHAT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(-50) as Message[];
      }
    } catch { /* corrupted entry — fall through to the greeting */ }
    return [{ role: 'assistant', text: uiStrings(uiLangFor(state.aiLang)).greeting }];
  });
  useEffect(() => {
    try { window.localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-50))); } catch { /* storage full or unavailable */ }
  }, [messages]);
  const clearChat = () => {
    try { window.localStorage.removeItem(CHAT_KEY); } catch { /* noop */ }
    setMessages([{ role: 'assistant', text: ui.greeting }]);
    setPendingQ(null);
  };
  // When the language changes before any real exchange, the
  // greeting follows it (it is the only message so far).
  useEffect(() => {
    setMessages(prev => {
      if (prev.length === 1 && prev[0].role === 'assistant') {
        return [{ role: 'assistant', text: ui.greeting }];
      }
      return prev;
    });
  }, [ui.greeting]);
  const [isLoading, setIsLoading] = useState(false);
  // Set once a modal generation succeeds: gates the live missing
  // line below (before any generation there is nothing to warn
  // about yet — a fresh blank letter is not "missing" anything).
  const [hasGenerated, setHasGenerated] = useState(false);
  const [pendingQ, setPendingQ] = useState<PendingQuestion | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Audit M12: the form on the paper BEFORE the last generation, so
  // Undo can restore it. A generation used to write straight to the
  // paper with no way back; now the modal offers Undo after each
  // generation (one level — the most recent generation).
  const [lastGenPrevForm, setLastGenPrevForm] = useState<LetterForm | null>(null);
  // Audit M13: the in-flight fetch, so Cancel and closing the modal
  // mid-flight can abort it — the fetch used to keep running and
  // onFillAI still fired after the modal closed.
  const abortRef = useRef<AbortController | null>(null);
  const cancelGeneration = () => abortRef.current?.abort();
  const closeModal = () => { cancelGeneration(); setIsOpen(false); };
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Audit U2/U4: Escape closes the panel; opening focuses the
  // textarea, and closing returns focus to the trigger pill.
  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeModal(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  // Adaptive modal (2026-12-12): track the visual viewport while
  // open so the dialog centres in the space actually visible —
  // phone keyboard open, split screen, small laptop window.
  useEffect(() => {
    if (!isOpen) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      document.documentElement.style.setProperty('--ai-vvh', `${vv.height}px`);
      document.documentElement.style.setProperty('--ai-vv-top', `${vv.offsetTop}px`);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      document.documentElement.style.removeProperty('--ai-vvh');
      document.documentElement.style.removeProperty('--ai-vv-top');
    };
  }, [isOpen]);

  // Return focus to the trigger when the panel closes — but not on
  // first mount, when it was never open (that would steal focus
  // from the page on load).
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen) { wasOpenRef.current = true; return; }
    if (wasOpenRef.current) triggerRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // ── POST with exactly ONE automatic retry ─────────────────────
  // Retry policy (see generationGuards.isRetryableAiError): at
  // most AI_MAX_ATTEMPTS attempts total, a short delay between
  // them, only for retryable failures (network / 5xx / 429 /
  // model-availability). Never a loop, never after a validation
  // error. The caller still shows a manual Retry button on final
  // failure, so the user is never stuck retyping.
  async function postAi(url: string, body: unknown, signal?: AbortSignal): Promise<{ json: any; status: number }> {
    let lastErr: any = null;
    for (let attempt = 1; attempt <= AI_MAX_ATTEMPTS; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && !json.error) return { json, status: res.status };
        const msg = json.error || `Server error: HTTP ${res.status}`;
        const err: any = new Error(msg);
        err.status = res.status;
        err.__aiFinal = true;
        if (attempt < AI_MAX_ATTEMPTS && isRetryableAiError(msg, res.status)) {
          lastErr = err;
          await sleep(AI_AUTO_RETRY_DELAY_MS);
          continue;
        }
        throw err;
      } catch (e: any) {
        if (e?.__aiFinal) throw e;
        if (attempt < AI_MAX_ATTEMPTS && isRetryableAiError(e?.message || '')) {
          lastErr = e;
          await sleep(AI_AUTO_RETRY_DELAY_MS);
          continue;
        }
        throw e;
      }
    }
    throw lastErr || new Error('AI request failed');
  }

  // ── Edit current letter ───────────────────────────────────────
  // brief = the instruction text. Does NOT append the user message
  // itself — the caller does that (Retry re-runs without duplicating
  // the prompt in the transcript).
  async function doEdit(userText: string) {
    if (isLoading) return;
    setIsLoading(true);
    // Audit M13: the in-flight fetch is abortable (Cancel button /
    // closing the modal). An abort is reported as a cancellation,
    // not an error, and onFillAI never fires for it.
    const controller = new AbortController();
    abortRef.current = controller;
    // Audit F1: a hung request aborts after 60s (the same bound as
    // the Sidebar's route fetch), so it never hangs forever.
    const timeoutId = setTimeout(() => controller.abort(), 60_000);
    try {
      const { json } = await postAi('/api/edit-letter', {
        instruction: userText,
        currentForm: state.form,
        language: selectedLang === 'auto' ? undefined : selectedLang,
      }, controller.signal);

      if (json.data) {
        const changes: Partial<LetterForm> = {};
        const changedKeys: string[] = [];
        let changedCount = 0;
        for (const [key, value] of Object.entries(json.data)) {
          if (key in state.form && value !== state.form[key as keyof LetterForm]) {
            (changes as any)[key] = value;
            changedKeys.push(key);
            changedCount++;
          }
        }

        if (changedCount > 0) {
          onSetForm(changes, true); // true = bump aiTick so UI updates
        }

        // Audit M14: the header-removal decision comes from the
        // selected letter TYPE, not substring matching on the
        // instruction. The old keyword hack ('love' / 'personal' /
        // 'remove header' in the text) forced a romantic/personal
        // letter from any instruction that happened to contain those
        // words. The type dropdown (M3) is the source of truth:
        // pick Romantic or Personal there and the edit makes the
        // letter personal; a formal type stays formal.
        if (selectedType === 'romantic' || selectedType === 'personal') {
          onFillAI({
            ...json.data,
            detected_type: selectedType,
            is_personal: true,
            body: json.data.body || state.form.body,
            salutation: json.data.sal || state.form.sal,
            closing: json.data.cls || state.form.cls,
            signatory_name: json.data.sn || state.form.sn,
          }, true);
        }

        // Audit M16: echo what the model returned, so a 0-field
        // edit is not a silent "nothing changed" — the user sees
        // which fields the AI looked at.
        const returnedKeys = Object.keys(json.data).filter(k => k in state.form);
        setMessages(prev => [...prev, {
          role: 'assistant',
          text: changedCount > 0
            ? `I've updated the letter based on your request. (${changedCount} fields changed: ${changedKeys.join(', ')})`
            : `I processed your request but no fields needed changing. The AI returned: ${returnedKeys.join(', ') || 'nothing'}.`,
          prompt: userText,
          kind: 'edit',
        }]);
      } else {
        throw new Error('No data returned from AI');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        setMessages(prev => [...prev, { role: 'assistant', text: 'Edit cancelled.' }]);
      } else {
        const raw = err.message || 'An error occurred';
        setMessages(prev => [...prev, { role: 'error', text: plainErrorText(raw), retryPrompt: userText, retryKind: 'edit' }]);
      }
    } finally {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) abortRef.current = null;
      setIsLoading(false);
    }
  }

  // ── Generate a completely new letter ──────────────────────────
  // brief = the text sent to the route (for an answer, the original
  // prompt + the user's clarification). On success with missing
  // required fields, posts a clarification question and tracks it
  // as pendingQ instead of silently leaving blanks.
  async function doGenerate(brief: string, opts?: { wasAnswer?: boolean }) {
    if (isLoading) return;
    // Captured BEFORE the fetch: the signatory on the paper right now,
    // so the post-generation warning can tell a genuine signatory from
    // one carried over from a previous letter (Defect 2).
    const prevSn = (state.form.sn || '').trim();
    const prevSnTyped = (state.userEditedFields || []).includes('sn');
    setIsLoading(true);
    // Audit M13: the in-flight fetch is abortable (Cancel button /
    // closing the modal). An abort is reported as a cancellation,
    // not an error, and onFillAI never fires for it.
    const controller = new AbortController();
    abortRef.current = controller;
    // Audit F1: a hung request aborts after 60s (the same bound as
    // the Sidebar's route fetch), so it never hangs forever.
    const timeoutId = setTimeout(() => controller.abort(), 60_000);
    try {
      const { json } = await postAi('/api/generate-letter', {
        description: brief,
        letterType: selectedType,
        language: selectedLang === 'auto' ? undefined : selectedLang,
        // Previously {}: the route then had no sender/office context to
        // infer a recipient from. Send the full current form as ground
        // truth; the route's preserve rule keeps filled fields intact.
        currentContext: {
          officeType: state.officeType, template: state.tpl, mode: selectedMode, form: state.form,
          userEditedFields: state.userEditedFields || [],
          presetFields: state.presetFields || [],
        },
        currentForm: state.form,
        generationMode: selectedMode,
      }, controller.signal);

      if (json.data) {
        // Brief travels with the fill for the client-side scrub (see
        // Sidebar), and the detected type syncs the sidebar Letter
        // Type dropdown (Catch (c)) when it is a real sidebar option —
        // 'citizen_app' has no sidebar option, so it is left alone
        // rather than faked into another type.
        // Audit M12: snapshot the paper's form BEFORE the fill, so
        // Undo can restore it.
        setLastGenPrevForm(state.form);
        // The fill follows the selected mode: Content-Only keeps the
        // current headers/logos, Entire Letterhead replaces them
        // (audit M2 — the modal used to force Full always).
        onFillAI(json.data, selectedMode === 'full', json.model, brief);
        setHasGenerated(true);
        const _detectedForSync = json.detected_type || json.data.detected_type;
        if (onAiType && AI_LETTER_TYPES.some(t => t.value === _detectedForSync)) {
          onAiType(_detectedForSync);
        }
        // Sync the language the route actually generated in (audit
        // L8) — this is the case that matters: the modal's Auto
        // choice means the client never knew the detected language,
        // so the paper/PDF guessed it from text markers. The stored
        // aiLang now drives labels/fonts instead.
        if (onAiLang && json.language && ['en', 'mr', 'hi', 'bi'].includes(json.language)) {
          onAiLang(json.language);
        }
        const typeNameMap: Record<string, string> = {
          citizen_app: 'Citizen Application to Authority (Formal Request)',
          noc: 'No Objection Certificate (NOC)',
          circular: 'Administrative Circular',
          corporate: 'Corporate Business Letter',
          invitation: 'Official Invitation Letter',
          complaint: 'Complaint Letter',
          rti: 'RTI Application',
          rti_reply: 'RTI Reply / PIO Response',
          notice: 'Notice Announcement',
          advisory: 'Advisory / Guidelines',
          forwarding: 'Forwarding / Endorsement Note',
          romantic: 'Heartfelt Love Letter (Headers removed)',
          student_app: 'Student Application to Principal',
          heritage_personal: 'Traditional Family Letter',
          scn: 'Show Cause Notice',
          reminder: 'Urgent Reminder Letter',
          appreciation: 'Letter of Appreciation',
          personal: 'Personal Letter',
          custom: 'Custom Letter'
        };
        const detected = json.detected_type || json.data.detected_type;
        const label = typeNameMap[detected] || 'complete letter';
        // Job A5: align the modal warning with the sidebar's post-fill
        // warning. The route's missing_fields list is computed from the
        // generation, but the modal previously showed it verbatim — so a
        // run could list "signatory designation" even though the filled
        // letter on the paper HAS a designation (the sidebar path, which
        // re-derives its warning from the filled result, listed name
        // only for the same prompt). Filter the route list against the
        // values that actually landed (json.data): a field that is
        // filled in the generated letter can never be listed as missing.
        const _d = json.data as Record<string, unknown>;
        const _filled = (v: unknown) => Boolean(String(v ?? '').trim());
        const missing = (Array.isArray(json.missing_fields) ? json.missing_fields as string[] : []).filter((f: string) => {
          if (f === 'sn') return !_filled(_d.sn ?? _d.signatory_name);
          if (f === 'sd') return !_filled(_d.sd ?? _d.signatory_designation);
          if (f === 'toD') return !_filled(_d.toD ?? _d.to_designation) || String(_d.toD ?? _d.to_designation ?? '').includes('______');
          if (f === 'sal') return !_filled(_d.sal ?? _d.salutation) || String(_d.sal ?? _d.salutation ?? '').includes('______');
          if (f === 'body') return !_filled(_d.body) || String(_d.body ?? '').trim().length < 150;
          if (f === 'details') return String(_d.body ?? '').includes('______');
          return true;
        });
        // Belt-and-braces, as in the Sidebar: blanks in the body warn even
        // if missing_fields came back empty for this model.
        if (String(json.data.body || '').includes('______') && !missing.includes('details')) {
          missing.push('details');
        }
        // Stale-signatory safety net (Defect 2): the route's missing list
        // can only warn about a BLANK signatory. If the generated letter's
        // signatory is byte-identical to the previous letter's, was NOT
        // typed by the user, and the new brief does not name that person,
        // it is a carry-over — it must not silently pass. This is a
        // check-note, not a missing entry: the field is filled, but with
        // the wrong letter's signatory. (A user-typed signatory is theirs
        // by definition, so it never triggers this note.)
        const genSn = String(_d.sn ?? _d.signatory_name ?? '').trim();
        const snTokens = prevSn.toLowerCase().replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3);
        const briefNamesPrevSn = snTokens.some((t) => brief.toLowerCase().includes(t));
        const staleSn = Boolean(prevSn) && !prevSnTyped && genSn === prevSn && !briefNamesPrevSn;
        setMessages(prev => [...prev, {
          role: 'assistant',
          text: `✨ I have generated a complete ${label} with all necessary sections and authentic formatting!` +
            // Audit M1: the modal never showed which model generated
            // the letter (the Sidebar prints it). Short form, like
            // the Sidebar's status line.
            ` (via ${String(json.model || '').split('/').pop() || 'Groq AI'})` +
            (missing.length ? ` Please fill in: ${missing.map((f: string) => MISSING_FIELD_LABELS[f] || f).join(', ')}.` : '') +
            (staleSn ? ' Note: the signatory carried over from the previous letter — please check it.' : ''),
          prompt: brief,
          kind: 'generate',
        }]);
        // ── Clarification ask-back ─────────────────────────────
        // Never invent a missing required field: when the generation
        // still needs an identity field (recipient / signatory /
        // signatory designation) or the body carries ______ blanks
        // (purpose, dates, validity, reference details the brief
        // never gave), ASK BACK instead of silently leaving blanks.
        // The question stays pending until answered or skipped; the
        // answer re-runs generation with the clarification appended
        // to the original prompt (see send()). Audit M5: 'sd' joins
        // the list — a missing signatory designation is an identity
        // gap like 'sn', not just a live-line warning.
        const CLARIFY_FIELDS = ['sn', 'sd', 'toD', 'details'];
        const needAsk = missing.filter((f: string) => CLARIFY_FIELDS.includes(f));
        if (needAsk.length > 0) {
          const fields = needAsk;
          setPendingQ({ fields, originalPrompt: brief });
          setMessages(prev => [...prev, {
            role: 'assistant',
            text: `To finish this letter I still need: ${fields.map((f: string) => MISSING_FIELD_LABELS[f] || f).join(', ')}. Reply with those details below, or tap Skip to leave them blank.`,
          }]);
        } else if (opts?.wasAnswer) {
          // An answered question whose fields are now filled: the
          // question is resolved, so it must not linger.
          setPendingQ(null);
        }
      } else {
        throw new Error('No data returned from AI');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        setMessages(prev => [...prev, { role: 'assistant', text: 'Generation cancelled.' }]);
      } else {
        const raw = err.message || 'An error occurred';
        setMessages(prev => [...prev, { role: 'error', text: plainErrorText(raw), retryPrompt: brief, retryKind: 'generate' }]);
      }
      // A failed answer does NOT clear the pending question: the
      // user can retry the same answer (Retry button) or answer
      // again, instead of losing the question.
    } finally {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) abortRef.current = null;
      setIsLoading(false);
    }
  }

  // ── Send routing ──────────────────────────────────────────────
  // DEFAULT while a question is pending: the message is the ANSWER
  // to that question, not a fresh prompt — it re-runs generation
  // with the clarification appended to the original prompt. Skip /
  // New prompt (in the indicator) clear the question first, so the
  // next send is a fresh prompt again. Audit M6: that hijack applies
  // only to the Edit/Enter path. An explicit ✨ New (kind 'generate')
  // is a fresh letter by definition, so it clears the pending
  // question and generates instead of being reinterpreted as the
  // answer — a second generation while one is pending used to be
  // silently swallowed as an answer.
  // Audit M8/M9: a chip tap (textOverride) sends immediately as a
  // new generation; Enter (no override) sends as New when the input
  // reads like a fresh brief, Edit otherwise — the old default was
  // always Edit, which surprised users who typed a full brief and
  // got an edit of the current letter instead of a new one.
  const looksLikeFreshBrief = (t: string) => {
    if (t.length > 60) return true;
    return /write|draft|letter|application|complaint|request|notice|circular|noc|invitation|to (the|my|our|a)\b/i.test(t);
  };
  async function send(kind: 'edit' | 'generate', textOverride?: string) {
    const userText = (textOverride ?? input).trim();
    if (!userText || isLoading) return;
    if (!textOverride) setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userText }]);
    if (pendingQ && kind === 'edit') {
      const q = pendingQ;
      await doGenerate(`${q.originalPrompt}\n\nUser clarification: ${userText}`, { wasAnswer: true });
      return;
    }
    if (pendingQ) setPendingQ(null);
    if (kind === 'edit') await doEdit(userText);
    else await doGenerate(userText);
  }

  async function copyMessage(idx: number, text: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1500);
    } catch {
      // Clipboard unavailable (e.g. insecure context): the text
      // stays visible in the message for manual selection.
    }
  }

  function retryMessage(m: Message) {
    if (!m.retryPrompt && !m.prompt) return;
    const prompt = m.retryPrompt || m.prompt || '';
    const kind = m.retryKind || m.kind || 'generate';
    if (kind === 'edit') void doEdit(prompt);
    else void doGenerate(prompt);
  }

  // ── Smart suggestions (2026-12-11, intelligence) ─────────────
  // The chip row reads the paper: with no letter yet it offers
  // starters; once a letter exists it offers the edits a user
  // actually wants next — formal tone, shorten, grammar, the
  // missing subject, the missing details (as [bracket]
  // placeholders, never invented facts), and translation into
  // the current language. One tap sends the edit.
  const bodyText = (state.form.body || '').trim();
  const hasBody = bodyText.length >= 40;
  const smartMissing = hasBody ? liveMissing(state.form) : [];
  const targetLangCode = uiLangFor(selectedLang === 'auto' ? state.aiLang : selectedLang);
  const smartChips: { label: string; kind: 'edit' | 'generate'; text: string }[] = hasBody
    ? [
        { label: '✨ Make formal', kind: 'edit', text: 'Rewrite this letter in a more formal, professional tone. Keep all facts, names, dates and numbers exactly the same.' },
        { label: '✂️ Shorten', kind: 'edit', text: 'Shorten this letter — keep every important point, name, date and number, but make it crisp and to the point.' },
        { label: '📝 Fix grammar', kind: 'edit', text: 'Fix grammar, spelling and punctuation in this letter. Do not change the meaning, facts, names, dates or numbers.' },
        ...(!(state.form.sub || '').trim()
          ? [{ label: '📌 Add subject', kind: 'edit' as const, text: 'Write a clear one-line subject for this letter and put it in the subject field.' }]
          : []),
        ...(smartMissing.length
          ? [{ label: '🧩 Fill missing details', kind: 'edit' as const, text: `This letter is missing: ${smartMissing.map((f: string) => MISSING_FIELD_LABELS[f] || f).join(', ')}. Add clearly marked [bracket] placeholders for exactly those missing details in the right places, so I can replace them. Do not invent real names, dates or numbers.` }]
          : []),
        { label: `🌐 ${LANG_META[targetLangCode].nativeName}`, kind: 'edit', text: `Translate the whole letter into ${LANG_META[targetLangCode].name}, keeping the same format, names, dates and numbers.` },
      ]
    : EXAMPLE_PROMPTS.map((c) => ({ ...c, kind: 'generate' as const }));

  if (!isOpen) {
    // Labelled trigger (design clarity): the old trigger was a bare
    // ✨ symbol, which a new user could not be expected to
    // understand. It now says what it does.
    return (
      <button
        type="button"
        ref={triggerRef}
        className={`${styles.chatContainer} ${styles.closed}`}
        data-ask-ai-trigger
        onClick={openModal}
        aria-label={ui.askAi}
      >
        <span className={styles.closedIcon}>✨</span>
        <span className={styles.closedLabel}>{ui.askAi}</span>
      </button>
    );
  }

  return (
    <div
      className={styles.backdrop}
      onMouseDown={e => { if (e.target === e.currentTarget) closeModal(); }}
    >
    <div ref={modalRef} className={styles.modalPanel} role="dialog" aria-modal="true" aria-label={ui.askAi}>
      <div className={styles.chatHeader}>
        <div>
          <div className={styles.chatTitle}>✨ {ui.askAi}</div>
          <div className={styles.chatSubtitle}>{ui.aiSubtitle}</div>
          <div className={styles.chatSubtitle}>{ui.aiWarning}</div>
        </div>
        <span style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          <button
            type="button"
            className={styles.iconBtn}
            title="Clear chat history"
            aria-label="Clear chat history"
            onClick={e => { e.stopPropagation(); clearChat(); }}
            disabled={isLoading}
          >🗑</button>
          <button type="button" className={styles.closeBtn} aria-label="Close" onClick={closeModal}>✕</button>
        </span>
      </div>

      <div className={styles.chatBody} aria-live="polite">
        {messages.map((m, i) => (
          <div key={i}>
            <div className={`${styles.message} ${m.role === 'user' ? styles.userMsg : m.role === 'error' ? styles.errorMsg : styles.assistantMsg}`}>
              {m.text}
            </div>
            {/* Per-message actions (assistant messages only, each
                remembering its own prompt): Copy / Retry /
                Edit & resend. Error messages get a Retry button
                instead, resending the failed prompt as-is. Audit
                M12: Copy copies the letter body (what the user
                actually wants), not the assistant's status text. */}
            {m.role === 'assistant' && m.prompt && (
              <div className={styles.msgActions}>
                <button type="button" className={styles.msgActionBtn} onClick={() => copyMessage(i, (state.form.body || m.text))} disabled={isLoading}>
                  {copiedIdx === i ? '✓ Copied' : '📋 Copy letter'}
                </button>
                <button type="button" className={styles.msgActionBtn} onClick={() => retryMessage(m)} disabled={isLoading}>
                  ↻ Retry
                </button>
                <button
                  type="button"
                  className={styles.msgActionBtn}
                  disabled={isLoading}
                  onClick={() => {
                    // Edit & resend is a FRESH prompt, not an answer:
                    // it clears any pending question first.
                    setPendingQ(null);
                    setInput(m.prompt || '');
                    inputRef.current?.focus();
                  }}
                >
                  ✏️ Edit &amp; resend
                </button>
              </div>
            )}
            {m.role === 'error' && (m.retryPrompt || m.prompt) && (
              <div className={styles.msgActions}>
                <button type="button" className={styles.msgActionBtn} onClick={() => retryMessage(m)} disabled={isLoading}>
                  ↻ Retry
                </button>
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className={`${styles.message} ${styles.assistantMsg}`}>
            <div className={styles.typingIndicator}>
              <div className={styles.dot}></div>
              <div className={styles.dot}></div>
              <div className={styles.dot}></div>
            </div>
            {/* Audit M13: Cancel aborts the in-flight fetch. */}
            <button type="button" className={styles.msgActionBtn} onClick={cancelGeneration}>
              ✕ Cancel
            </button>
          </div>
        )}
        {/* Live missing-fields line (FAIL 2): the generation message
            above is history — its "please fill" text is frozen at
            generation time and can never clear when you fill the
            field, which is exactly the stale badge the live retest
            caught. This line is derived from the CURRENT paper on
            every render: it clears the moment the named field is
            filled and reappears if it is emptied. */}
        {hasGenerated && (() => {
          const live = liveMissing(state.form);
          return (
            <div className={`${styles.message} ${styles.assistantMsg}`}>
              {live.length
                ? `Live check — still to fill: ${live.map((f: string) => MISSING_FIELD_LABELS[f] || f).join(', ')}.`
                : 'Live check — all required fields filled ✓'}
            </div>
          );
        })()}
        <div ref={endRef} />
      </div>

      <div className={styles.chatInputArea}>
        {/* Options toggle (2026-11-28): the chips + language bar +
            mode/type dropdowns collapse behind this on a very small
            screen, so the input stays visible. The summary names the
            current language and mode, so the settings are visible
            even while the options are collapsed. */}
        <button
          type="button"
          className={styles.optionsToggle}
          onClick={() => { userToggledOptionsRef.current = true; setOptionsOpen(o => !o); }}
          aria-expanded={optionsOpen}
          title={optionsOpen ? 'Hide options' : 'Show options'}
        >
          <span>{optionsOpen ? '▾' : '▸'} Options</span>
          <span className={styles.optionsSummary}>
            {selectedLang === 'auto' ? 'Auto' : (LANG_META[selectedLang]?.nativeName ?? selectedLang)}
            {' · '}
            {selectedMode === 'full' ? 'Entire Letterhead' : 'Body & Content Only'}
          </span>
        </button>
        <div ref={optionsBodyRef} className={optionsOpen ? styles.optionsBody : `${styles.optionsBody} ${styles.optionsCollapsed}`}>
        {/* Audit M8: one prompt row, not two. The 15 quick chips and
            the 3 "try it" examples used to sit in separate rows and
            only filled the input. Now they are a single row and a
            tap sends immediately as a new generation. */}
        <div className={styles.chipsBar}>
          {[...EXAMPLE_PROMPTS, ...QUICK_CHIPS].map((chip, idx) => (
            <button
              key={idx}
              type="button"
              className={styles.chip}
              onClick={() => void send('generate', chip.text)}
              title={chip.text}
              disabled={isLoading}
            >
              {chip.label}
            </button>
          ))}
        </div>
        {/* Language selector — a dropdown, grouped (live 2026-11-28):
            25 languages no longer fit as a row of buttons. Auto detects
            the language from the prompt; English is the default site
            language. */}
        <div className={styles.langBar}>
          <span className={styles.langLabel}>{ui.langLabel}</span>
          <select
            className={styles.langSelect}
            value={selectedLang}
            onChange={e => setSelectedLang(e.target.value as 'auto' | AILang)}
            disabled={isLoading}
            aria-label={ui.language}
          >
            <option value="auto">Auto — detect from prompt</option>
            <option value="en">English</option>
            <optgroup label="Indian languages">
              {ALL_LANGS.filter(c => ['hi', 'mr', 'bn', 'ta', 'te', 'gu', 'pa', 'kn', 'ml', 'ur', 'or', 'as'].includes(c)).map(c => (
                <option key={c} value={c}>{LANG_META[c].nativeName} ({LANG_META[c].name})</option>
              ))}
            </optgroup>
            <optgroup label="World languages">
              {ALL_LANGS.filter(c => ['es', 'fr', 'de', 'pt', 'ar', 'ru', 'zh', 'ja', 'ko', 'it', 'tr', 'nl'].includes(c)).map(c => (
                <option key={c} value={c}>{LANG_META[c].nativeName} ({LANG_META[c].name})</option>
              ))}
            </optgroup>
            <option value="bi">🌐 Bilingual (English + मराठी / हिन्दी)</option>
          </select>
        </div>

        {/* Mode + type controls (audit M2/M3): the modal used to
            hardcode Entire Letterhead + Auto-detect with no way to
            change them. Mode defaults to Content-Only. */}
        <div className={styles.controlsRow}>
          <select
            value={selectedMode}
            onChange={e => { const m = e.target.value as 'content' | 'full'; setSelectedMode(m); if (onAiMode) onAiMode(m); }}
            title="What the generation may replace"
            disabled={isLoading}
          >
            <option value="content">Body & Content Only</option>
            <option value="full">Entire Letterhead</option>
          </select>
          <select
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
            title="Letter type (Auto-detect lets the AI decide)"
            disabled={isLoading}
          >
            <option value="auto">Auto-detect type</option>
            {AI_LETTER_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        </div>{/* optionsBody — the chips + language + mode/type collapse together */}

        {/* Smart suggestions: context-aware one-tap actions that
            read the paper (starters when empty, edits when a
            letter exists). Always visible, one row, scrolls
            sideways on a phone. */}
        <div className={styles.smartChips} aria-label="AI suggestions">
          {smartChips.map((chip, idx) => (
            <button
              key={idx}
              type="button"
              className={`${styles.chip} ${styles.smartChip}`}
              onClick={() => void send(chip.kind, chip.text)}
              title={chip.text}
              disabled={isLoading}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Pending-question indicator: while a question is pending,
            sending is an ANSWER by default. Skip leaves the fields
            blank (live line keeps warning); New prompt discards
            the question and starts fresh. */}
        {pendingQ && (
          <div className={styles.pendingBox}>
            <span>
              Answering: still need {pendingQ.fields.map((f: string) => MISSING_FIELD_LABELS[f] || f).join(', ')} — your next message will be sent as the answer. (A fresh brief, or ✨ New, starts a new letter instead.)
            </span>
            <span className={styles.pendingActions}>
              <button type="button" className={styles.pendingBtn} onClick={() => setPendingQ(null)} disabled={isLoading}>
                Skip
              </button>
              <button
                type="button"
                className={styles.pendingBtn}
                disabled={isLoading}
                onClick={() => { setPendingQ(null); setInput(''); inputRef.current?.focus(); }}
              >
                New prompt
              </button>
            </span>
          </div>
        )}

        <textarea
          ref={inputRef}
          className={styles.chatInput}
          rows={3}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              // Audit M9: Enter sends as New when the input reads
              // like a fresh brief, Edit otherwise — it used to
              // always Edit, which surprised users who typed a
              // full brief and got an edit instead of a new letter.
              void send(looksLikeFreshBrief(input.trim()) ? 'generate' : 'edit');
            }
          }}
          placeholder={hasBody ? ui.editPlaceholder : ui.inputPlaceholder}
          disabled={isLoading}
        />
        <div className={styles.actionButtons}>
          <button className={`${styles.actionBtn} ${styles.editBtn}`} onClick={() => void send('edit')} disabled={isLoading || !input.trim()} title="Edit current letter">
            {ui.editBtn}
          </button>
          <button className={`${styles.actionBtn} ${styles.newBtn}`} onClick={() => void send('generate')} disabled={isLoading || !input.trim()} title={ui.newBtnTitle}>
            {ui.newBtn}
          </button>
          {/* Audit M12: Undo restores the paper to how it was
              before the last generation — and clears the pending
              question, which referred to the generation just
              undone (a stale question would hijack the next
              message as its answer). */}
          {lastGenPrevForm && !isLoading && (
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.editBtn}`}
              title="Restore the letter as it was before the last generation"
              onClick={() => { onSetForm(lastGenPrevForm, true); setLastGenPrevForm(null); setPendingQ(null); }}
            >
              ↩ Undo
            </button>
          )}
        </div>
      </div>
    </div>
    </div>
  );
}
