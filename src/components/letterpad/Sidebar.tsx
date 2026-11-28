// ─────────────────────────────────────────────
// components/letterpad/Sidebar.tsx
// Converted from Claude API key to Groq (server-side, no client key needed)
// ─────────────────────────────────────────────
'use client';
import React, { useEffect, useRef, useState } from 'react';
import type { AppState, LetterForm, TemplateType, FontClass, LogoSide, AILetterData } from '@/types/letterpad';
import {
 OFFICE_PRESETS, TEMPLATE_INFO, FONT_OPTIONS,
 SALUTATION_OPTIONS, CLOSING_OPTIONS, AI_LETTER_TYPES
} from '@/lib/letterpad/constants';
import { generateLetterWithAI } from '@/lib/letterpad/aiService';
import { uiStrings, uiLangFor } from '@/lib/letterpad/uiStrings';
import { MISSING_FIELD_LABELS, LANG_META, ALL_LANGS } from '@/lib/letterpad/typeProtocols';
import { liveMissing, isRetryableAiError, AI_MAX_ATTEMPTS, AI_AUTO_RETRY_DELAY_MS, plainErrorText } from '@/lib/letterpad/generationGuards';
import SignaturePad from './SignaturePad';
import styles from './Sidebar.module.css';

const QUICK_PROMPTS = [
  'Sick leave application for 2 days',
  'Complaint about defective product, seeking refund',
  'Follow-up on pending invoice payment',
  'RTI application for road repair status',
  'Job application for accountant post',
  'Request for bank statement',
];

interface SidebarProps {
 state: AppState;
 onUpdateForm: <K extends keyof LetterForm>(key: K, val: LetterForm[K]) => void;
 onTemplate: (t: TemplateType) => void;
 onFont: (f: FontClass) => void;
 onOffice: (type: string) => void;
 onLogo: (side: LogoSide, src: string | null) => void;
 onSigApply: (url: string) => void;
 onFillAI: (data: AILetterData, isFull: boolean, model?: string, brief?: string) => void;
 onAiMode?: (mode: 'content' | 'full') => void;
 onAiType?: (t: string) => void;
 onAiLang?: (l: string) => void;
 onToggleEncl: () => void;
 onToggleCopy: () => void;
 onToggleEndorse: () => void;
 onToggleFooter?: () => void;
 onFooterDesign?: (design: AppState['footerDesign']) => void;
}

// Section title doubles as the collapse toggle (live 2026-11-28,
// simple studio): the sidebar had ten always-open sections, so the
// functions were buried in a long scroll. Each section now starts
// collapsed and opens on tap; the AI section above stays open.
const SectionTitle: React.FC<{
  children: React.ReactNode; open?: boolean; onToggle?: () => void;
}> = ({ children, open, onToggle }) => (
  <button
    type="button"
    className={`${styles.sectionTitle} ${styles.sectionToggle}`}
    aria-expanded={open}
    onClick={onToggle}
  >
    <span aria-hidden="true">{open ? '▾' : '▸'}</span> {children}
  </button>
);

const Field: React.FC<{ label: string; children: React.ReactNode; half?: boolean }> = ({ label, children, half }) => (
 <div className={`${styles.field} ${half ? styles.fieldHalf : ''}`}>
 <label className={styles.label}>{label}</label>
 {children}
 </div>
);

export default function Sidebar({
 state, onUpdateForm, onTemplate, onFont, onOffice, onLogo, onSigApply,
 onFillAI, onAiMode, onAiType, onAiLang, onToggleEncl, onToggleCopy, onToggleEndorse, onToggleFooter, onFooterDesign,
}: SidebarProps) {
 const { form, tpl, font, officeType, logoL, logoR } = state;

 // AI state
 // Letter Type, Language and Generation Mode all live in AppState
 // (state.aiType / aiLang / aiMode), not in local state, so the
 // draft autosave/restore keeps them across a reload instead of
 // resetting to Corporate/English/Body-Only while the draft content
 // (e.g. a Marathi student application) is restored (Defect 3).
 // Old drafts without them fall back to the same defaults.
 const aiType: string = state.aiType || 'corporate';
 const setAiType = (t: string) => { if (onAiType) onAiType(t); };
 const aiLang: string = state.aiLang || 'en';

 // Simple-studio collapsible sections: every detail section starts
 // collapsed; tapping its title opens it. The AI section above is
 // always visible, so the main action is never hidden.
 const [openSections, setOpenSections] = useState<Set<string>>(new Set());
 const toggleSection = (id: string) => {
   setOpenSections(prev => {
     const next = new Set(prev);
     if (next.has(id)) next.delete(id); else next.add(id);
     return next;
   });
 };
 const sectionOpen = (id: string) => openSections.has(id);
 const setAiLang = (l: string) => { if (onAiLang) onAiLang(l); };
 // Audit L1: the AI chrome renders in the user's chosen language.
 const ui = uiStrings(uiLangFor(aiLang));
 const [aiPrompt, setAiPrompt] = useState('');
 // Whether the user explicitly picked the Letter Type since the
 // last generation (live 2026-11-27 retest): the dropdown syncs to
 // the resolved type after every generation, so sending the
 // dropdown value verbatim makes the NEXT letter inherit the
 // previous letter's type — an Apex catalogue letter generated as
 // an "Official Invitation Letter" to the Chief Minister. Only an
 // explicit pick since the last generation counts as the user's
 // choice; otherwise the route auto-detects from the new brief,
 // like the AI modal already does.
 const [typeTouched, setTypeTouched] = useState(false);
 const aiMode: 'content' | 'full' = state.aiMode || 'full';
 const setAiMode = (m: 'content' | 'full') => { if (onAiMode) onAiMode(m); };
 const [aiLoading, setAiLoading] = useState(false);
 const [aiStatus, setAiStatus] = useState('');
 // True after a failed generation: renders a Retry button that
 // resends the SAME prompt (aiPrompt is never cleared on failure),
 // so a transient "load failed" never forces retyping.
 const [aiFailed, setAiFailed] = useState(false);
 // Audit M10: the values the failed attempt actually used, so Retry
 // re-runs exactly that attempt — the dropdowns may have changed
 // since the failure, and silently applying the new values would
 // retry a different letter. Set in the catch below, cleared on a
 // fresh Generate.
 const [retrySnapshot, setRetrySnapshot] = useState<{ brief: string; type: string; lang: string; mode: 'content' | 'full' } | null>(null);
 // Audit M15: true after a successful generation. The live
 // missing-fields line is gated on this, not on aiStatus, so it
 // survives a status clear (the modal gates its equivalent on
 // hasGenerated the same way).
 const [hasGenerated, setHasGenerated] = useState(false);
 // Audit F8: a prompt that failed because the network was down is
 // queued in localStorage, so it is not lost on reload and can be
 // retried when the connection returns.
 const QUEUED_PROMPT_KEY = 'swalekhani-ai-queued-prompt';
 const [queuedPrompt, setQueuedPrompt] = useState<{ brief: string; type: string; lang: string; mode: 'content' | 'full' } | null>(null);
 useEffect(() => {
   const load = () => {
     try {
       const raw = localStorage.getItem(QUEUED_PROMPT_KEY);
       if (raw) setQueuedPrompt(JSON.parse(raw));
     } catch { /* corrupt queue — ignore */ }
   };
   load();
   window.addEventListener('online', load);
   return () => window.removeEventListener('online', load);
 }, []);

 // Defect 8: the "Describe what you need" box lives in this
 // component's local state, so resetLetter ("New") in the page
 // cleared the letter but left the prompt text behind. The page
 // bumps state.promptClearTick on every confirmed New; clearing
 // here on that tick (and only on that tick — never after a
 // generation, where the prompt is still useful) closes the gap.
 useEffect(() => {
   if ((state.promptClearTick || 0) > 0) setAiPrompt('');
   // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [state.promptClearTick]);

 const upLRef = useRef<HTMLInputElement>(null);
 const upRRef = useRef<HTMLInputElement>(null);
 const upSigRef = useRef<HTMLInputElement>(null);

 // ── Logo upload ──────────────────────────────
 // Uploaded logos are converted to PNG before they reach state:
 // the vector PDF can only draw PNG/JPEG, so an SVG/WebP/GIF
 // upload used to show on the paper and vanish from the download.
 async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>, side: LogoSide) {
 const file = e.target.files?.[0];
 if (!file) return;
 const reader = new FileReader();
 const dataUrl = await new Promise<string | null>((resolve) => {
 reader.onload = () => resolve(reader.result as string);
 reader.onerror = () => resolve(null);
 reader.readAsDataURL(file);
 });
 if (!dataUrl) return;
 const { toPngDataUrl } = await import('@/lib/letterpad/imageConvert');
 onLogo(side, await toPngDataUrl(dataUrl));
 }

 // ── AI generate (uses Groq server-side) ──────
 // Retry policy (same as the modal): exactly ONE automatic retry
 // of the same prompt for retryable failures (network / 5xx /
 // 429 / model-availability), then a manual Retry button below.
 // Never a loop, never after a validation error.
 // Audit M10: handleGenerate accepts the failed attempt's snapshot
 // (from the Retry button); a fresh Generate uses the current
 // dropdown values and clears the snapshot.
 async function handleGenerate(snapshot?: { brief: string; type: string; lang: string; mode: 'content' | 'full' }) {
 setAiLoading(true);
 setAiStatus('');
 setAiFailed(false);
 if (!snapshot) setRetrySnapshot(null);
 // Hoisted above the try: the catch snapshots these values, and
 // block-scoped consts declared inside try are invisible there.
 const mode = snapshot?.mode ?? aiMode;
 const briefText = snapshot?.brief ?? (aiPrompt.trim() || form.sub || 'Draft a complete formal letter');
 try {
 // Full mode blanks headers in the *fill* form so AI-completed headers
 // can win, but the ORIGINAL form is always sent as ground truth in
 // currentContext.form — previously Full mode sent currentContext={}
 // and the route lost all profession/office context.
 const contextForm = mode === 'full'
 ? { ...form, dept: '', divn: '', ofc: '', city: '', pin: '', ph: '', em: '', wb: '', h1: '', h2: '', e1: '', e2: '', e3: '' }
 : form;

 // One automatic retry on retryable failures (see policy above);
 // the prompt is unchanged between attempts.
 let result: Awaited<ReturnType<typeof generateLetterWithAI>> | null = null;
 let lastErr: unknown = null;
 for (let attempt = 1; attempt <= AI_MAX_ATTEMPTS; attempt++) {
   try {
     result = await generateLetterWithAI(
       briefText,
       snapshot?.type ?? (typeTouched ? aiType : 'auto'),
       snapshot?.lang ?? aiLang,
       {
         department: form.dept, office: form.ofc, city: form.city,
         officeType: state.officeType, template: tpl, mode, form,
         // Fields the user explicitly typed: the route preserves exactly
         // these in Full mode and replaces everything else AI-owned, so a
         // previous letter's header cannot leak into this one. Preset
         // fields are sent too: the route preserves them only when the
         // model gives nothing (Defect 6).
         userEditedFields: state.userEditedFields || [],
         presetFields: state.presetFields || [],
       },
       setAiStatus,
       contextForm,
       state.officeType
     );
     break;
   } catch (e) {
     lastErr = e;
     const msg = e instanceof Error ? e.message : String(e);
     if (attempt < AI_MAX_ATTEMPTS && isRetryableAiError(msg)) {
       setAiStatus('↻ First attempt failed — retrying…');
       await new Promise((r) => setTimeout(r, AI_AUTO_RETRY_DELAY_MS));
       continue;
     }
     throw e;
   }
 }
 if (!result) throw lastErr || new Error('AI generation failed');
 // The brief travels with the fill so fillFromAI can run its
 // client-side final-state scrub (a generated value identical to
 // the previous letter's is dropped unless typed/preset/named in
 // the brief) — the route guards alone did not hold live.
 onFillAI(result.data, mode === 'full', result.model, briefText);
 // Sync the Letter Type dropdown to what the route actually resolved
 // — the same sync the AI modal already does. A generation under the
 // generic Corporate default that the brief resolves as an Invitation
 // must show "Official Invitation Letter" afterwards, not keep
 // saying Corporate while the paper is an invitation.
 const detectedSync = (result.data.detected_type || result.data.letter_type || '') as string;
 if (onAiType && AI_LETTER_TYPES.some(t => t.value === detectedSync)) onAiType(detectedSync);
 // The synced type is the route's choice, not the user's — the
 // next generation auto-detects again unless the user picks a type.
 setTypeTouched(false);
 // Sync the language the route actually generated in (audit L8) —
 // the paper and PDF use the stored aiLang for labels/fonts
 // instead of guessing from text markers. The route's language
 // equals the dropdown's choice here (the sidebar has no Auto),
 // so this is a no-op unless the route resolved it differently.
 if (onAiLang && result.language && (result.language in LANG_META)) onAiLang(result.language);
 // Show the exact model the server returned — no lossy shortening
 // (the old code turned e.g. llama-3.3-70b-versatile into "L-3.3-70b").
 // Surface missing fields as a warning, not a silent partial letter.
 // Belt-and-braces: a body that still contains ______ blanks warns
 // even if the server's missing_fields list came back empty (e.g. a
 // fallback-model generation) — the warning must not depend on the
 // model that generated the letter.
 const missing = (result.missingFields || []).filter(Boolean);
 if (String(result.data.body || '').includes('______') && !missing.includes('details')) {
   missing.push('details');
 }
 setAiStatus(missing.length
   ? `✓ Generated via ${result.model} — please fill: ${missing.map(f => MISSING_FIELD_LABELS[f] || f).join(', ')}`
   : `✓ Generated via ${result.model}`);
 setHasGenerated(true);
 // Audit F8: a successful generation clears any queued prompt.
 try { localStorage.removeItem(QUEUED_PROMPT_KEY); } catch { /* ignore */ }
 setQueuedPrompt(null);
 } catch (err) {
 const msg = err instanceof Error ? err.message : String(err);
 // Audit M11: friendly text, never a raw server message cut
 // mid-word at 100 chars. Audit M10: snapshot the values this
 // attempt used, so Retry re-runs exactly this attempt.
 setAiStatus('✗ ' + plainErrorText(msg));
 setRetrySnapshot({ brief: briefText, type: snapshot?.type ?? (typeTouched ? aiType : 'auto'), lang: snapshot?.lang ?? aiLang, mode });
 setAiFailed(true);
 // Audit F8: a network failure queues the prompt, so it survives
 // a reload and can be retried when the connection returns.
 if (/failed to fetch|network|load failed|timed? ?out/i.test(msg)) {
   const queued = { brief: briefText, type: snapshot?.type ?? (typeTouched ? aiType : 'auto'), lang: snapshot?.lang ?? aiLang, mode };
   try { localStorage.setItem(QUEUED_PROMPT_KEY, JSON.stringify(queued)); } catch { /* storage full — ignore */ }
   setQueuedPrompt(queued);
 }
 } finally {
 setAiLoading(false);
 }
 }

 const inp = (val: string, key: keyof LetterForm, ph?: string) => (
 <input
 className={styles.input}
 value={val}
 placeholder={ph}
 onChange={e => onUpdateForm(key, e.target.value)}
 />
 );
 const ta = (val: string, key: keyof LetterForm, rows = 2) => (
 <textarea
 className={styles.textarea}
 rows={rows}
 value={val}
 onChange={e => onUpdateForm(key, e.target.value)}
 />
 );

 return (
 <aside className={styles.sidebar}>

 {/* ── AI GENERATOR (Groq-powered, no client key needed) ── */}
 <div className={styles.aiSection}>
 <div className={styles.aiHeader}>✨ AI — Letter Assistant</div>
 <div className={styles.aiInfo}>
 Drafts complete, professional letter bodies tailored to your <strong>filled fields, selected profession, and language</strong> with authentic administrative and legal formatting.
 </div>

 <Field label={ui.letterType}>
 <select className={styles.select} value={aiType} disabled={aiLoading} onChange={e => { setAiType(e.target.value); setTypeTouched(true); }}>
 {AI_LETTER_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
 </select>
 </Field>

 <Field label={ui.generationMode}>
 <select className={styles.select} value={aiMode} disabled={aiLoading} onChange={e => setAiMode(e.target.value as 'content'|'full')}>
 <option value="content">{ui.modeContent}</option>
 <option value="full">{ui.modeFull}</option>
 </select>
 </Field>

 <div className={styles.presets} style={{ marginBottom: 8 }}>
   {QUICK_PROMPTS.map((q) => (
     <button key={q} type="button" className={styles.presetBtn} disabled={aiLoading} onClick={() => setAiPrompt(q)}>
       {q}
     </button>
   ))}
 </div>
 <Field label={ui.describe}>
 <textarea
 className={styles.textarea}
 rows={4}
 value={aiPrompt}
 placeholder={ui.describePlaceholder}
 disabled={aiLoading}
 onChange={e => setAiPrompt(e.target.value)}
 />
 </Field>

 <Field label={ui.language}>
 <select className={styles.select} value={aiLang} disabled={aiLoading} onChange={e => setAiLang(e.target.value)}>
 <option value="en">English (Formal Business)</option>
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
 <option value="bi">Bilingual (English + मराठी / हिन्दी)</option>
 </select>
 </Field>

 <button
 className={styles.aiBtn}
 disabled={aiLoading}
 onClick={() => handleGenerate()}
 >
 {aiLoading ? <span className={styles.spinner} /> : '✦'}
 {aiLoading ? ui.generating : ui.generate}
 </button>

 {aiStatus && (
 <div aria-live="polite" className={`${styles.aiStatus} ${aiStatus.startsWith('✓') ? styles.aiStatusOk : aiStatus.startsWith('✗') ? styles.aiStatusErr : ''}`}>
 {aiStatus}
 </div>
 )}
 {/* Manual Retry after a failed generation: resends the same
     prompt (aiPrompt is kept on failure) — no retyping. Audit
     M10: the snapshot re-runs the failed attempt's exact
     prompt/type/language/mode, not the current dropdown values. */}
 {aiFailed && (
 <button type="button" className={styles.aiRetryBtn} onClick={() => handleGenerate(retrySnapshot ?? undefined)} disabled={aiLoading}>
 ↻ Retry last prompt
 </button>
 )}
 {/* Audit F8: a prompt queued while offline. It survives a
     reload; Retry runs it, Dismiss drops it. */}
 {queuedPrompt && !aiFailed && (
 <div className={styles.aiStatus} aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
 <span style={{ flex: 1 }}>📥 Queued while offline: “{queuedPrompt.brief.length > 60 ? queuedPrompt.brief.slice(0, 60) + '…' : queuedPrompt.brief}”</span>
 <button type="button" className={styles.aiRetryBtn} onClick={() => handleGenerate(queuedPrompt)} disabled={aiLoading} style={{ flexShrink: 0 }}>↻ Retry</button>
 <button type="button" className={styles.aiRetryBtn} onClick={() => { try { localStorage.removeItem(QUEUED_PROMPT_KEY); } catch { /* ignore */ } setQueuedPrompt(null); }} disabled={aiLoading} style={{ flexShrink: 0 }}>✕</button>
 </div>
 )}
 {/* Live missing-fields line (FAIL 2): the generation-time
     status above is a frozen snapshot — it can never clear when
     a field is filled. This line is derived from the CURRENT
     form on every render, so it clears the moment the named
     field is filled and reappears if it is emptied. Audit M15:
     gated on hasGenerated, not on aiStatus, so it survives a
     status clear. */}
 {hasGenerated && (() => {
   const live = liveMissing(form);
   return (
     <div className={styles.aiStatus}>
       {live.length
         ? `Live check — still to fill: ${live.map(f => MISSING_FIELD_LABELS[f] || f).join(', ')}`
         : 'Live check — all required fields filled ✓'}
     </div>
   );
 })()}

 {/* Groq-powered badge — no API key input needed */}
 <div className={styles.groqBadge}>
 <strong>⚡ Groq AI</strong> — Server-side · No API key needed · <strong>Auto-fallback chain</strong>: GPT-OSS 120B → GPT-OSS 20B → Qwen 27B → Llama 3.3 70B → Llama 3.1 8B (the badge after each generation shows the exact model actually used)
 </div>
 </div>

 {/* ── OFFICE TYPE ── */}
 <div className={styles.section + (sectionOpen("office") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("office")} onToggle={() => toggleSection("office")}>Office / Authority</SectionTitle>
 <div className={styles.officeGrid}>
 {[
 ['corporate','🏢','Corporate'], ['startup','🚀','Startup'], ['personal','👤','Personal'],
 ['legal','⚖️','Legal'], ['healthcare','🏥','Healthcare'], ['complaint','📢','Complaint'],
 ['rti','📄','RTI'], ['company','🏭','Company'], ['school','🎓','School'],
 ['doctor','🩺','Doctor'], ['shop','🏪','Shop']
 ].map(([key, icon, label]) => (
 <button
 key={key}
 className={`${styles.officeBtn} ${officeType === key ? styles.officeBtnActive : ''}`}
 onClick={() => onOffice(key)}
 >
 <span className={styles.officeIcon}>{icon}</span>
 <span className={styles.officeLabel}>{label}</span>
 </button>
 ))}
 </div>
 </div>

 {/* ── TEMPLATE ── */}
 <div className={styles.section + (sectionOpen("layout") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("layout")} onToggle={() => toggleSection("layout")}>Letter Layout</SectionTitle>
 <div className={styles.tplList}>
 {(Object.keys(TEMPLATE_INFO) as TemplateType[]).map(t => (
 <button
 key={t}
 className={`${styles.tplItem} ${tpl === t ? styles.tplItemActive : ''}`}
 onClick={() => onTemplate(t)}
 >
 <div className={`${styles.tplDot} ${tpl === t ? styles.tplDotActive : ''}`} />
 <div>
 <div className={styles.tplName}>{TEMPLATE_INFO[t].label}</div>
 <div className={styles.tplDesc}>{TEMPLATE_INFO[t].desc}</div>
 </div>
 </button>
 ))}
 </div>
 </div>

 {/* ── LOGOS ── */}
 <div className={styles.section + (sectionOpen("logos-amp-emblems") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("logos-amp-emblems")} onToggle={() => toggleSection("logos-amp-emblems")}>Logos &amp; Emblems <small className={styles.dragHint}>(drag on paper)</small></SectionTitle>
 <div className={styles.logoRow}>
 {(['L','R'] as LogoSide[]).map(side => {
 const src = side === 'L' ? logoL : logoR;
 const ref = side === 'L' ? upLRef : upRRef;
 return (
 <div key={side} className={styles.logoSlot} onClick={() => ref.current?.click()}>
 <div className={styles.logoSlotLabel}>{side === 'L' ? 'Left Logo' : 'Right Logo'}</div>
 {src
 ? <img src={src} className={styles.logoPrev} alt="logo" />
 : <div className={styles.logoPh}>{side === 'L' ? '🏛' : '🔏'}<small>No {side === 'L' ? 'logo' : 'seal'}</small></div>
 }
 <div className={styles.logoHint}>📎 Upload</div>
 <input ref={ref} type="file" accept="image/*" hidden onChange={e => handleLogoUpload(e, side)} />
 </div>
 );
 })}
 </div>
 <label className={styles.label}>Quick Presets</label>
 <div className={styles.presets}>
 <button className={styles.presetBtn} onClick={() => onLogo('L', null)}>✕ Clear L</button>
 <button className={styles.presetBtn} onClick={() => onLogo('R', null)}>✕ Clear R</button>
 </div>
 </div>

 {/* ── COMPANY/OFFICE ── */}
 <div className={styles.section + (sectionOpen("details") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("details")} onToggle={() => toggleSection("details")}>Company / Office Details</SectionTitle>
 <Field label="Hindi Line 1">{inp(form.h1,'h1')}</Field>
 <Field label="Hindi Line 2">{inp(form.h2,'h2')}</Field>
 <Field label="English Line 1">{inp(form.e1,'e1')}</Field>
 <Field label="English Line 2">{inp(form.e2,'e2')}</Field>
 <Field label="English Line 3">{inp(form.e3,'e3')}</Field>
 <Field label="Department">{inp(form.dept,'dept')}</Field>
 <Field label="Division / Section">{inp(form.divn,'divn')}</Field>
 <Field label="Office / Building">{inp(form.ofc,'ofc')}</Field>
 <div className={styles.fieldRow}>
 <Field label="City" half>{inp(form.city,'city')}</Field>
 <Field label="PIN" half>{inp(form.pin,'pin')}</Field>
 </div>
 <Field label="Phone">{inp(form.ph,'ph')}</Field>
 <Field label="Email">{inp(form.em,'em')}</Field>
 <Field label="Website / Reg Info">{inp(form.wb,'wb')}</Field>
 <Field label="Enrolment / Statutory Reg No.">{inp(form.enrolmentNo || '','enrolmentNo','e.g. MAH/0000/2012 or MMC-0000-00-0000')}</Field>
 </div>

 {/* ── SIGNATORY ── */}
 <div className={styles.section + (sectionOpen("signatory") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("signatory")} onToggle={() => toggleSection("signatory")}>Signatory Officer / Professional</SectionTitle>
 <Field label="Name (with title)">{inp(form.sn,'sn','e.g. Adv. Kiran R. Patil / Dr. Neha Patil')}</Field>
 <Field label="Designation">{inp(form.sd,'sd','Designation / Council')}</Field>
 <Field label="Direct Phone / Extn.">{inp(form.sp,'sp','Extn. 2345')}</Field>
 <Field label="Hindi / Regional Name">{inp(form.sh,'sh','हिन्दी / मराठी नाव')}</Field>
 <Field label="Constituency / Circle / Bar">{inp(form.sc,'sc','e.g. High Court / Pune Constituency')}</Field>
 </div>

 {/* ── LETTER REFERENCE ── */}
 <div className={styles.section + (sectionOpen("reference") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("reference")} onToggle={() => toggleSection("reference")}>Letter Reference</SectionTitle>
 <Field label="File / Letter No.">{inp(form.fno,'fno')}</Field>
 <Field label="Date">{inp(form.dt,'dt')}</Field>
 <Field label="To — Designation">{inp(form.toD,'toD')}</Field>
 <Field label="To — Office / Address">{ta(form.toA,'toA')}</Field>
 <Field label="Subject">{ta(form.sub,'sub')}</Field>
 <Field label="Reference">{inp(form.ref,'ref','OM No. … dated …')}</Field>
 <div className={styles.fieldRow}>
 <Field label="Salutation" half>
 <select className={styles.select} value={form.sal} onChange={e => onUpdateForm('sal', e.target.value)}>
 {SALUTATION_OPTIONS.map(o => <option key={o}>{o}</option>)}
 </select>
 </Field>
 <Field label="Closing" half>
 <select className={styles.select} value={form.cls} onChange={e => onUpdateForm('cls', e.target.value)}>
 {CLOSING_OPTIONS.map(o => <option key={o}>{o}</option>)}
 </select>
 </Field>
 </div>
 </div>

 {/* ── FONT ── */}
 <div className={styles.section + (sectionOpen("font") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("font")} onToggle={() => toggleSection("font")}>Body Font</SectionTitle>
 <div className={styles.fontGrid}>
 {FONT_OPTIONS.map(f => (
 <button key={f.key}
 className={`${styles.fontChip} ${font === f.key ? styles.fontChipActive : ''}`}
 style={f.style}
 onClick={() => onFont(f.key as FontClass)}>
 {f.label}
 </button>
 ))}
 </div>
 </div>

 {/* ── DIGITAL SIGNATURE ── */}
 <div className={styles.section + (sectionOpen("signature") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("signature")} onToggle={() => toggleSection("signature")}>Digital Signature</SectionTitle>
 <SignaturePad
 onApply={onSigApply}
 upRef={upSigRef}
 />
 </div>

 {/* ── EXTRAS ── */}
 <div className={styles.section + (sectionOpen("sections") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("sections")} onToggle={() => toggleSection("sections")}>Letter Sections</SectionTitle>
 <div className={styles.sectionToggles}>
 <button className={`${styles.toggleBtn} ${state.showEncl ? styles.toggleBtnOn : ''}`} onClick={onToggleEncl}>📎 Enclosure</button>
 <button className={`${styles.toggleBtn} ${state.showCopy ? styles.toggleBtnOn : ''}`} onClick={onToggleCopy}>📋 Copy To</button>
 <button className={`${styles.toggleBtn} ${state.showEndorse ? styles.toggleBtnOn : ''}`} onClick={onToggleEndorse}>📝 Endorsement</button>
 </div>
 {/* These sidebar rows are toggles only — there is deliberately no
     text input here. After turning a section on, type in that block
     on the paper itself (Copy To: one recipient per line, Enter for
     the next; the paper numbers the list automatically). */}
 <div style={{ marginTop: 8, fontSize: 12, opacity: 0.75 }}>
 Tip: turn a section on, then type in its block on the paper.
 </div>
 </div>

 {/* ── FOOTER SETTINGS ── */}
 <div className={styles.section + (sectionOpen("footer") ? "" : " " + styles.sectionCollapsed)}>
 <SectionTitle open={sectionOpen("footer")} onToggle={() => toggleSection("footer")}>Footer & Bottom Design</SectionTitle>
 <div className={styles.sectionToggles}>
 <button 
 className={`${styles.toggleBtn} ${state.showFooter !== false ? styles.toggleBtnOn : ''}`} 
 onClick={onToggleFooter}
 >
 {state.showFooter !== false ? '✓ Footer Active' : '✕ Footer Removed'}
 </button>
 </div>
 {state.showFooter !== false && onFooterDesign && (
 <div style={{ marginTop: 10 }}>
 <label className={styles.label}>Design Style</label>
 <div className={styles.fontGrid}>
 {[
 { key: 'classic', label: 'Classic Bar' },
 { key: 'tricolor', label: '🇮🇳 Tricolor' },
 { key: 'modern', label: 'Modern Minimal' },
 { key: 'executive', label: 'Executive' },
 ].map(d => (
 <button
 key={d.key}
 className={`${styles.fontChip} ${(state.footerDesign || 'classic') === d.key ? styles.fontChipActive : ''}`}
 onClick={() => onFooterDesign(d.key as any)}
 >
 {d.label}
 </button>
 ))}
 </div>
 </div>
 )}
 </div>

 </aside>
 );
}
