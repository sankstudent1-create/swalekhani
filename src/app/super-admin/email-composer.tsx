'use client';

/**
 * Reusable Super Admin email composer.
 *
 * EmailEditorFields  — AI box + subject + markdown toolbar + body +
 *                      live branded preview (the editor half).
 * EmailComposerModal — bottom-sheet / centred modal shell around the
 *                      editor, with an optional inline confirm step.
 * BrandedEmailPreview / EmailPreviewBody — the branded sheet and the
 *                      markdown-dialect renderer, copied from page.tsx
 *                      so previews match the newsletter email maker.
 *
 * Styling reuses the sa-* classes defined in page.tsx; the only CSS
 * added here is the mkc- modal shell. Markdown dialect: **bold**,
 * *italic*, ## heading, - list, [text](url), [[Button]](url),
 * ![alt](url), --- divider.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';

const FONT_HEAD = "var(--font-sora), var(--font-manrope), system-ui, -apple-system, 'Segoe UI', sans-serif";

/* ── Icons (inline SVG, stroke, currentColor — same set as page.tsx) ── */
function icon(children: ReactNode, size = 19) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const I = {
  mail: icon(<><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m3.5 7 8.5 6 8.5-6" /></>, 16),
  send: icon(<><path d="M21 3 10.5 13.5" /><path d="M21 3 14 21l-3.5-7.5L3 10z" /></>, 18),
  x: icon(<path d="M6 6l12 12M18 6 6 18" />, 15),
  alert: icon(<><path d="M12 3 2.5 20h19z" /><path d="M12 9.5V14" /><circle cx="12" cy="17.2" r="0.6" fill="currentColor" /></>, 17),
  sparkle: icon(<><path d="M12 3l1.7 4.6L18 9.3l-4.3 1.7L12 15.6l-1.7-4.6L6 9.3l4.3-1.7z" /><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></>, 17),
  bold: icon(<><path d="M6 4h7a4 4 0 0 1 0 8H6z" /><path d="M6 12h8a4 4 0 0 1 0 8H6z" /></>, 16),
  italic: icon(<><path d="M19 4h-9M14 20H5M15 4 9 20" /></>, 16),
  heading: icon(<><path d="M5 5v14M15 5v14M5 12h10" /><path d="M19 9.5 21 8v7" /></>, 16),
  list: icon(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" /></>, 16),
  link: icon(<><path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 5.9" /><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7.1 7.1L13 18.1" /></>, 16),
  button: icon(<><rect x="2.5" y="8" width="19" height="8" rx="4" /><circle cx="12" cy="12" r="1.1" fill="currentColor" /></>, 16),
  divider: icon(<path d="M3 12h18" strokeDasharray="3.5 3.5" />, 16),
  image: icon(<><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m4 17 5-4 4 3 3-2.4L20 17" /></>, 16),
};

/* ── Preview renderer (copied from page.tsx) ────────────────────────────
   Renders the same markdown dialect the API renders server-side as
   React nodes — no raw HTML ever reaches the DOM. */
function emailInlineNodes(text: string, keyPrefix: string): ReactNode[] {
  const re = /\[\[([^\]]+)\]\]\(([^)\s]+)\)|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\n]+)\*/g;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  const safe = (u: string) => (/^(https?:\/\/|mailto:)/i.test(u) ? u : '');
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${keyPrefix}-${i++}`;
    if (m[1] !== undefined) {
      const href = safe(m[2]);
      out.push(href
        ? <a key={key} href={href} target="_blank" rel="noreferrer" className="sa-email-btn" style={{ background: '#bc4309', padding: '13px 30px', borderRadius: 999 }}>{m[1]}</a>
        : <span key={key}>{m[1]}</span>);
    } else if (m[3] !== undefined) {
      const src = /^https?:\/\//i.test(m[4]) ? m[4] : '';
      out.push(src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img key={key} src={src} alt={m[3]} className="sa-email-img" style={{ borderRadius: 12 }} />
        : <span key={key}>{m[3]}</span>);
    } else if (m[5] !== undefined) {
      const href = safe(m[6]);
      out.push(href
        ? <a key={key} href={href} target="_blank" rel="noreferrer" className="sa-email-link" style={{ color: '#bc4309' }}>{m[5]}</a>
        : <span key={key}>{m[5]}</span>);
    } else if (m[7] !== undefined) {
      out.push(<strong key={key}>{m[7]}</strong>);
    } else {
      out.push(<em key={key}>{m[8]}</em>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function EmailPreviewBody({ body }: { body: string }) {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flushPara = () => {
    if (para.length) {
      const ls = para;
      blocks.push(
        <p key={`p${blocks.length}`} className="sa-email-p">
          {ls.map((l, j) => (
            <span key={j}>{j > 0 && <br />}{emailInlineNodes(l, `p${blocks.length}-${j}`)}</span>
          ))}
        </p>
      );
    }
    para = [];
  };
  const flushList = () => {
    if (list.length) {
      const ls = list;
      blocks.push(
        <ul key={`u${blocks.length}`} className="sa-email-ul">
          {ls.map((l, j) => <li key={j}>{emailInlineNodes(l, `u${blocks.length}-${j}`)}</li>)}
        </ul>
      );
    }
    list = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    if (/^-{3,}$/.test(line)) {
      flushPara(); flushList();
      blocks.push(<hr key={`h${blocks.length}`} className="sa-email-hr" style={{ borderTop: '1px solid #e7d9bf', margin: '22px 0' }} />);
    } else if (/^#{1,3}\s+/.test(line)) {
      flushPara(); flushList();
      blocks.push(
        <h4 key={`h${blocks.length}`} className="sa-email-h" style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 20, color: '#2b2118', margin: '24px 0 10px' }}>
          {emailInlineNodes(line.replace(/^#{1,3}\s+/, ''), `h${blocks.length}`)}
        </h4>
      );
    } else if (/^[-*]\s+/.test(line)) {
      flushPara();
      list.push(line.replace(/^[-*]\s+/, ''));
    } else if (/^\[\[[^\]]+\]\]\([^)\s]+\)$/.test(line) || /^!\[[^\]]*\]\([^)\s]+\)$/.test(line)) {
      flushPara(); flushList();
      blocks.push(
        <p key={`c${blocks.length}`} className="sa-email-p" style={{ textAlign: 'center', margin: '18px 0' }}>
          {emailInlineNodes(line, `c${blocks.length}`)}
        </p>
      );
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara(); flushList();
  if (!blocks.length) {
    return <p className="sa-email-p" style={{ color: '#8a97ab' }}>Your email preview will appear here as you write.</p>;
  }
  return <>{blocks}</>;
}

export interface BrandedEmailPreviewProps {
  subject: string;
  body: string;
  /**
   * Footer under the body. A string keeps its line breaks.
   * Omit for the default Swalekhani footer; pass an empty string
   * (or null) to hide the footer entirely.
   */
  footerNote?: ReactNode;
}

export function BrandedEmailPreview({ subject, body, footerNote }: BrandedEmailPreviewProps) {
  // Inline styles mirror lib/email-design (the sent-email system):
  // cream page, white sheet, Georgia wordmark/heading, one deep-
  // saffron accent, hairline rule with diamond. Keep in sync.
  return (
    <div className="sa-email-preview" aria-label="Email preview" style={{ background: '#f4eee1', borderRadius: 18, padding: '22px 14px' }}>
      <div className="sa-email-sheet" style={{ background: '#fffdf8', border: '1px solid #e7d9bf', borderRadius: 18, padding: '34px 36px', color: '#3f362c', fontSize: 15.5, lineHeight: 1.68 }}>
        <div className="sa-email-brand" style={{ textAlign: 'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo4-icon.png" alt="Swalekhani" width={58} height={58} style={{ border: 'none', background: 'transparent', objectFit: 'contain' }} />
          <b style={{ display: 'block', fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 27, color: '#2b2118', marginTop: 10 }}>Swalekhani</b>
          <span style={{ display: 'block', color: '#7c6f60', fontSize: 10.5, letterSpacing: '.32em', textTransform: 'uppercase', marginTop: 5 }}>Letters that get answers</span>
        </div>
        <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '22px 0' }}>
          <span style={{ flex: 1, borderTop: '1px solid #e7d9bf' }} />
          <span style={{ color: '#b98a2f', fontSize: 9 }}>◆</span>
          <span style={{ flex: 1, borderTop: '1px solid #e7d9bf' }} />
        </div>
        <h3 className="sa-email-subject" style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 25, lineHeight: 1.3, color: '#2b2118', margin: '0 0 16px' }}>
          {subject.trim() || 'Your subject line'}
        </h3>
        <EmailPreviewBody body={body} />
        {footerNote === undefined ? (
          <div className="sa-email-foot" style={{ borderTop: '1px solid #e7d9bf', color: '#7c6f60', fontSize: 12, lineHeight: 1.75 }}>
            <b style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 14, color: '#2b2118' }}>Swalekhani</b> · Letters that get answers<br />
            Questions? Write to advsanket01@gmail.com · swalekhani.swinfosystems.tech<br />
            Swinfosystems LLP
          </div>
        ) : footerNote ? (
          <div className="sa-email-foot" style={{ whiteSpace: 'pre-line', borderTop: '1px solid #e7d9bf', color: '#7c6f60', fontSize: 12, lineHeight: 1.75 }}>{footerNote}</div>
        ) : null}
      </div>
    </div>
  );
}

/* ── Editor fields ──────────────────────────────────────────────────── */
export interface EmailAiResult {
  subject: string;
  body: string;
}

export interface EmailEditorFieldsProps {
  subject: string;
  setSubject: (value: string) => void;
  body: string;
  setBody: (value: string) => void;
  /**
   * Write/rewrite the draft from a prompt. Return the new subject and
   * body to fill the fields, or null when the AI could not write it
   * (an inline message is shown). Omit to hide the AI box.
   */
  onAi?: (prompt: string, subject: string, body: string) => Promise<EmailAiResult | null>;
  aiPlaceholder?: string;
  /** Live branded preview beside (wide) / below (narrow). Default true. */
  showPreview?: boolean;
  /** Passed to the preview footer — see BrandedEmailPreviewProps. */
  footerNote?: ReactNode;
}

type FormatKind = 'bold' | 'italic' | 'heading' | 'list' | 'link' | 'button' | 'divider' | 'image';

export function EmailEditorFields({
  subject, setSubject, body, setBody, onAi, aiPlaceholder,
  showPreview = true, footerNote,
}: EmailEditorFieldsProps) {
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [urlError, setUrlError] = useState('');
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const runAi = async () => {
    if (!onAi || aiBusy) return;
    if (!aiPrompt.trim()) {
      setAiError('Tell the AI what the email is about first.');
      return;
    }
    setAiBusy(true);
    setAiError('');
    try {
      const result = await onAi(aiPrompt.trim(), subject, body);
      if (!result) {
        setAiError('The AI could not write this email. Please try again.');
      } else {
        setSubject(result.subject.slice(0, 200));
        setBody(result.body.slice(0, 20000));
      }
    } catch (e) {
      setAiError(e instanceof Error && e.message
        ? e.message
        : 'AI draft failed. Nothing was inserted.');
    } finally {
      setAiBusy(false);
    }
  };

  /* Toolbar: wraps/inserts markdown at the cursor (as in page.tsx).
     Link / Button / Image prompt for a URL and only accept https. */
  const insertFormat = (kind: FormatKind) => {
    const ta = bodyRef.current;
    const start = ta?.selectionStart ?? body.length;
    const end = ta?.selectionEnd ?? body.length;
    const sel = body.slice(start, end);
    let insert = '';
    let selectFrom: number | null = null;
    let selectTo: number | null = null;
    if (kind === 'bold') {
      const text = sel || 'bold text';
      insert = `**${text}**`;
      if (!sel) { selectFrom = 2; selectTo = 2 + text.length; }
    } else if (kind === 'italic') {
      const text = sel || 'italic text';
      insert = `*${text}*`;
      if (!sel) { selectFrom = 1; selectTo = 1 + text.length; }
    } else if (kind === 'heading') {
      const text = sel || 'Heading';
      insert = `\n\n## ${text}\n\n`;
      if (!sel) { selectFrom = 5; selectTo = 5 + text.length; }
    } else if (kind === 'list') {
      const lines = sel.split('\n').map((l) => l.trim()).filter(Boolean);
      insert = (lines.length ? lines : ['First point', 'Second point'])
        .map((l) => `- ${l.replace(/^-\s+/, '')}`).join('\n');
    } else if (kind === 'divider') {
      insert = '\n\n---\n\n';
    } else {
      const label = kind === 'link' ? 'Link URL (https://…)'
        : kind === 'button' ? 'Button link URL (https://…)' : 'Image URL (https://…)';
      const raw = window.prompt(label, 'https://');
      if (!raw) return;
      const url = raw.trim();
      let valid = false;
      try {
        const parsed = new URL(url);
        valid = parsed.protocol === 'https:' && !!parsed.hostname && !/[)\s]/.test(url);
      } catch {
        valid = false;
      }
      if (!valid) {
        setUrlError('That URL must be a valid https:// link — nothing was inserted.');
        return;
      }
      const cleanSel = sel.replace(/[[\]]/g, '').trim();
      if (kind === 'link') {
        const text = cleanSel || 'link text';
        insert = `[${text}](${url})`;
        if (!cleanSel) { selectFrom = 1; selectTo = 1 + text.length; }
      } else if (kind === 'button') {
        const text = cleanSel || 'Open Swalekhani';
        insert = `\n\n[[${text}]](${url})\n\n`;
        if (!cleanSel) { selectFrom = 4; selectTo = 4 + text.length; }
      } else {
        const text = cleanSel || 'Image';
        insert = `\n\n![${text}](${url})\n\n`;
        if (!cleanSel) { selectFrom = 4; selectTo = 4 + text.length; }
      }
    }
    setUrlError('');
    const next = (body.slice(0, start) + insert + body.slice(end)).slice(0, 20000);
    setBody(next);
    requestAnimationFrame(() => {
      const el = bodyRef.current;
      if (!el) return;
      el.focus();
      const from = Math.min(start + (selectFrom ?? insert.length), next.length);
      const to = Math.min(start + (selectTo ?? insert.length), next.length);
      el.setSelectionRange(from, to);
    });
  };

  const tools: Array<{ kind: FormatKind; label: string; title: string; iconNode: ReactNode }> = [
    { kind: 'bold', label: 'Bold', title: 'Bold', iconNode: I.bold },
    { kind: 'italic', label: 'Italic', title: 'Italic', iconNode: I.italic },
    { kind: 'heading', label: 'Heading', title: 'Heading', iconNode: I.heading },
    { kind: 'list', label: 'List', title: 'List', iconNode: I.list },
    { kind: 'link', label: 'Link', title: 'Link', iconNode: I.link },
    { kind: 'button', label: 'Button', title: 'Button', iconNode: I.button },
    { kind: 'divider', label: 'Divider', title: 'Divider', iconNode: I.divider },
    { kind: 'image', label: 'Image', title: 'Image from URL', iconNode: I.image },
  ];

  const editor = (
    <div style={{ display: 'grid', gap: 12, alignContent: 'start', minWidth: 0 }}>
      {onAi && (
        <div className="sa-ai-box">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 13.5, color: '#9a3412' }}>
            {I.sparkle} AI assistance
          </span>
          <div className="sa-ai-row">
            <input className="sa-input" value={aiPrompt} maxLength={2000}
              style={{ fontSize: 16 }}
              disabled={aiBusy}
              onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); void runAi(); }
              }}
              placeholder={aiPlaceholder || 'e.g. Announce new RTI templates, warm and short'}
              aria-label="AI email instruction" />
            <button type="button" className="sa-btn sa-btn-outline" disabled={aiBusy}
              onClick={() => void runAi()}>
              <span className={aiBusy ? 'sa-spin' : ''} style={{ display: 'inline-flex' }}>{I.sparkle}</span>
              {aiBusy ? 'Writing…' : 'Write with AI'}
            </button>
          </div>
          {aiError ? (
            <span className="sa-field-hint" role="alert" style={{ color: '#991b1b' }}>{aiError}</span>
          ) : (
            <span className="sa-field-hint">
              Fills the subject and body below — always review in the preview before sending.
              {body.trim() ? ' Your current draft is sent as context to improve.' : ''}
            </span>
          )}
        </div>
      )}
      <label className="sa-field">Subject
        <input className="sa-input" value={subject} maxLength={200}
          style={{ fontSize: 16 }}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Write a clear subject line" />
        <span className="sa-field-hint">Short and clear works best · {subject.length}/200 characters</span>
      </label>
      <div className="sa-field">Body
        <div className="sa-toolbar" role="toolbar" aria-label="Email formatting">
          {tools.map((tool) => (
            <button key={tool.kind} type="button" className="sa-tool-btn" title={tool.title}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertFormat(tool.kind)}>
              {tool.iconNode} {tool.label}
            </button>
          ))}
        </div>
        {urlError && (
          <span className="sa-field-hint" role="alert" style={{ color: '#991b1b' }}>{urlError}</span>
        )}
        <textarea ref={bodyRef} className="sa-textarea" value={body} maxLength={20000}
          style={{ minHeight: 220, fontSize: 16 }}
          onChange={(e) => setBody(e.target.value)}
          placeholder={'Namaskar,\n\nWrite your email here…'} aria-label="Email body" />
        <span className="sa-field-hint">
          Formatting renders in the sent email and in the live preview. A plain-text
          version is sent alongside for readers without HTML. · {body.length.toLocaleString('en-IN')}/20,000 characters
        </span>
      </div>
    </div>
  );

  if (!showPreview) return editor;

  return (
    <div className="sa-email-grid">
      {editor}
      <div style={{ minWidth: 0 }}>
        <span className="sa-field" style={{ marginBottom: 8 }}>Live preview — as readers see it</span>
        <BrandedEmailPreview subject={subject} body={body} footerNote={footerNote} />
      </div>
    </div>
  );
}

/* ── Modal shell (the only CSS this file adds) ──────────────────────── */
const MKC_STYLES = `
.mkc-overlay{position:fixed;inset:0;z-index:300;background:rgba(28,36,52,.45);
  backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);
  display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;
  animation:mkc-fade .18s ease}
.mkc-panel{background:var(--sa-surface,#ffffff);color:var(--sa-text,#1c2434);
  border:1px solid var(--sa-border,#e9e1d2);border-radius:22px;
  width:min(980px,100%);max-height:92dvh;display:flex;flex-direction:column;overflow:hidden;
  box-shadow:0 24px 60px rgba(28,36,52,.28);box-sizing:border-box;
  font-family:var(--font-manrope),system-ui,-apple-system,'Segoe UI',sans-serif;
  animation:mkc-rise .22s ease}
.mkc-panel:focus{outline:none}
@keyframes mkc-fade{from{opacity:0}to{opacity:1}}
@keyframes mkc-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.mkc-head{flex:none;display:flex;align-items:flex-start;gap:12px;
  padding:18px 20px 13px;border-bottom:1px solid var(--sa-border-soft,#f3ecdd)}
.mkc-head-main{flex:1;min-width:0}
.mkc-title{margin:0;font-size:19px;line-height:1.3;overflow-wrap:anywhere}
.mkc-to{display:flex;align-items:center;gap:7px;margin:6px 0 0;
  color:var(--sa-muted,#5d6d84);font-size:13.5px;line-height:1.5;overflow-wrap:anywhere}
.mkc-to svg{flex:none;color:var(--sa-accent-ink,#9a3412)}
.mkc-to strong{color:var(--sa-text,#1c2434)}
.mkc-close{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;
  border:1px solid var(--sa-border,#e9e1d2);background:var(--sa-surface,#ffffff);
  color:var(--sa-muted,#5d6d84);cursor:pointer;font-family:inherit}
.mkc-close:hover{color:var(--sa-accent-ink,#9a3412);border-color:var(--sa-accent-ring,#fdba9b)}
.mkc-close:disabled{opacity:.5;cursor:wait}
.mkc-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;
  -webkit-overflow-scrolling:touch;padding:16px 20px 20px}
.mkc-foot{flex:none;position:sticky;bottom:0;display:flex;gap:10px;flex-wrap:wrap;
  align-items:center;justify-content:flex-end;background:var(--sa-surface,#ffffff);
  border-top:1px solid var(--sa-border-soft,#f3ecdd);
  padding:14px 20px calc(14px + env(safe-area-inset-bottom,0px))}
.mkc-foot .sa-btn{justify-content:center}
.mkc-confirm{width:100%;display:grid;gap:11px;background:var(--sa-accent-soft,#fff7ed);
  border:1px solid var(--sa-accent-ring,#fdba9b);border-radius:15px;padding:13px 15px;
  box-sizing:border-box}
.mkc-confirm-text{display:flex;gap:9px;align-items:flex-start;font-size:14px;
  line-height:1.55;color:var(--sa-text,#1c2434);overflow-wrap:anywhere}
.mkc-confirm-text svg{flex:none;margin-top:2px;color:var(--sa-accent-ink,#9a3412)}
.mkc-confirm-actions{display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.mkc-confirm-actions .sa-btn{justify-content:center}
@media (max-width:640px){
  .mkc-overlay{align-items:flex-end;padding:0}
  .mkc-panel{width:100%;border-radius:22px 22px 0 0;border-bottom:none}
  .mkc-head{padding:16px 16px 12px}
  .mkc-title{font-size:18px}
  .mkc-body{padding:14px 14px 18px}
  .mkc-foot{padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px))}
  .mkc-foot>.sa-btn{flex:1 1 0;min-height:46px}
  .mkc-confirm-actions .sa-btn{flex:1 1 0;min-height:46px}
}
@media (prefers-reduced-motion:reduce){
  .mkc-overlay,.mkc-panel{animation:none}
}
`;

export interface EmailComposerModalProps {
  open: boolean;
  /** Recipient line shown under the title, e.g. a name + email or a count. */
  toLabel?: string;
  title?: string;
  onClose: () => void;
  /**
   * Send the email. Resolve true to close the modal; false (or a
   * thrown error) keeps it open so the draft is not lost.
   * Subject and body are passed trimmed.
   */
  onSend: (subject: string, body: string) => Promise<boolean>;
  onAi?: (prompt: string, subject: string, body: string) => Promise<EmailAiResult | null>;
  /** Draft the fields reset to each time the modal opens. */
  initialSubject?: string;
  initialBody?: string;
  sendLabel?: string;
  /**
   * When set, the first Send click shows an inline confirm strip with
   * this text (name the recipient in it) plus Confirm send / Back.
   */
  confirmText?: string;
  aiPlaceholder?: string;
  showPreview?: boolean;
  footerNote?: ReactNode;
}

export function EmailComposerModal({
  open, toLabel, title = 'Send email', onClose, onSend, onAi,
  initialSubject = '', initialBody = '', sendLabel = 'Send', confirmText,
  aiPlaceholder, showPreview = true, footerNote,
}: EmailComposerModalProps) {
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  /* Fresh draft on every open, so a previous recipient's text never leaks. */
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setSubject(initialSubject);
      setBody(initialBody);
      setConfirming(false);
    }
    wasOpenRef.current = open;
  }, [open, initialSubject, initialBody]);

  /* Body scroll lock + focus the panel; restore both on close. */
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    const prevFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus();
    };
  }, [open]);

  /* Esc closes, except while a send is in flight. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, sending, onClose]);

  if (!open) return null;

  const canSend = subject.trim().length > 0 && body.trim().length > 0 && !sending;

  const doSend = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      const ok = await onSend(subject.trim(), body.trim());
      if (ok) onClose();
    } catch {
      /* Stay open with the draft intact; the caller reports the error. */
    } finally {
      setSending(false);
    }
  };

  const handleSendClick = () => {
    if (confirmText && !confirming) {
      setConfirming(true);
      return;
    }
    void doSend();
  };

  const sendIcon = (
    <span className={sending ? 'sa-spin' : ''} style={{ display: 'inline-flex' }}>{I.send}</span>
  );

  return (
    <div className="mkc-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !sending) onClose();
      }}>
      <style>{MKC_STYLES}</style>
      <div className="mkc-panel" role="dialog" aria-modal="true" aria-label={title}
        ref={panelRef} tabIndex={-1}>
        <div className="mkc-head">
          <div className="mkc-head-main">
            <h2 className="mkc-title" style={{ fontFamily: FONT_HEAD }}>{title}</h2>
            {toLabel && (
              <p className="mkc-to">
                {I.mail}
                <span>To: <strong>{toLabel}</strong></span>
              </p>
            )}
          </div>
          <button type="button" className="mkc-close" aria-label="Close"
            disabled={sending} onClick={onClose}>
            {I.x}
          </button>
        </div>
        <div className="mkc-body">
          <EmailEditorFields
            subject={subject} setSubject={setSubject}
            body={body} setBody={setBody}
            onAi={onAi} aiPlaceholder={aiPlaceholder}
            showPreview={showPreview} footerNote={footerNote} />
        </div>
        <div className="mkc-foot">
          {confirming && confirmText ? (
            <div className="mkc-confirm" role="alert">
              <div className="mkc-confirm-text">
                {I.alert}
                <span>{confirmText}</span>
              </div>
              <div className="mkc-confirm-actions">
                <button type="button" className="sa-btn sa-btn-ghost"
                  disabled={sending} onClick={() => setConfirming(false)}>
                  Back
                </button>
                <button type="button" className="sa-btn sa-btn-primary"
                  disabled={!canSend} onClick={() => void doSend()}>
                  {sendIcon} {sending ? 'Sending…' : 'Confirm send'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {!canSend && !sending && (
                <span className="sa-field-hint" style={{ marginRight: 'auto', alignSelf: 'center' }}>
                  Add a subject and body to send.
                </span>
              )}
              <button type="button" className="sa-btn sa-btn-ghost"
                disabled={sending} onClick={onClose}>
                Cancel
              </button>
              <button type="button" className="sa-btn sa-btn-primary"
                disabled={!canSend} onClick={handleSendClick}>
                {sendIcon} {sending ? 'Sending…' : sendLabel}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
