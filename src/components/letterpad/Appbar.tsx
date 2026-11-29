// ─────────────────────────────────────────────
// components/letterpad/Appbar.tsx
// ─────────────────────────────────────────────
import React, { useState } from 'react';
import Link from 'next/link';
import { PenTool } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { FONT_OPTIONS } from '@/lib/letterpad/constants';
import { ALL_LANGS, LANG_META, type AILang } from '@/lib/letterpad/typeProtocols';
import { uiStrings, uiLangFor } from '@/lib/letterpad/uiStrings';
import type { FontClass } from '@/types/letterpad';
import styles from './Appbar.module.css';

interface AppbarProps {
 onPrint: () => void;
 onPDF: () => void;
 onPNG?: () => void;
 onToggleEndorse: () => void;
 onToggleCopy: () => void;
 lastModel?: string;
 pdfBusy?: boolean;
 pngBusy?: boolean;
 // Letter font, picked in the top bar (same choice as the
 // sidebar's Body Font picker — both call the same setFont, and
 // the pick is remembered locally, see fontPreference.ts).
 font?: FontClass;
 onFont?: (f: FontClass) => void;
 // Site language (live 2026-11-28): the header carries the
 // language switch, like a regular site — a globe icon + a
 // dropdown. It sets aiLang, the single language for the whole
 // site: the header, the sidebar, the AI modal and the letters
 // all follow it (uiStrings / LANG_META / the generate route).
 aiLang?: AILang;
 onAiLang?: (lang: AILang) => void;
}

export default function Appbar({ onPrint, onPDF, onPNG, onToggleEndorse, onToggleCopy, lastModel, pdfBusy, pngBusy, font = '', onFont, aiLang = 'en', onAiLang }: AppbarProps) {
 // The header's own labels follow the site language, so the
 // header itself changes language with the switch.
 const ui = uiStrings(uiLangFor(aiLang));
 // Shorten the model name for display — e.g. "llama-3.3-70b"
 const modelShort = lastModel
 ? lastModel.replace(/-versatile|-instant|-it|-preview/gi, '').replace('llama-', 'L').replace('gemma', 'G')
 : null;
 // Audit U15: on mobile the + Endorse / + Copy To buttons are
 // hidden (btnGhost) — they now live in this overflow menu, so
 // they stay reachable instead of vanishing.
 const [menuOpen, setMenuOpen] = useState(false);

 return (
 <header className={styles.bar}>
 <div className={styles.left}>
 <div className={styles.logo}>
 <PenTool size={16} strokeWidth={2.5} />
 </div>
 <div className={styles.brandText}>
 <div className={`${styles.name} ${styles.swalekhaniName}`}>Swalekhani</div>
 <div className={`${styles.name} ${styles.marathiName}`}>स्वलेखनी</div>
 </div>
 <div className={styles.tag}>🇮🇳 Business Edition</div>
 {modelShort && (
 <div className={styles.modelBadge} title={`Last generated via: ${lastModel}`} aria-live="polite">
 ⚡ {modelShort}
 </div>
 )}
 </div>

 <div className={styles.right}>
 {/* Site language switch (live 2026-11-28): the header carries
     the language picker, like a regular site — a globe icon and
     a grouped dropdown (English / Indian / World). It sets aiLang,
     the single language for the whole site, so the header, the
     sidebar, the AI modal and the letters all switch together. */}
 {onAiLang && (
 <label className={styles.langPick} title={ui.language}>
 <span className={styles.fontLabel} aria-hidden="true">🌐</span>
 <select
 className={styles.langSelect}
 value={aiLang}
 onChange={e => onAiLang(e.target.value as AILang)}
 aria-label={ui.language}
 >
 <option value="en">{LANG_META.en.nativeName} ({LANG_META.en.name})</option>
 <optgroup label="Indian languages">
 {ALL_LANGS.filter(c => ['hi','mr','bn','ta','te','gu','pa','kn','ml','ur','or','as'].includes(c)).map(c => (
 <option key={c} value={c}>{LANG_META[c].nativeName} ({LANG_META[c].name})</option>
 ))}
 </optgroup>
 <optgroup label="World languages">
 {ALL_LANGS.filter(c => ['es','fr','de','pt','ar','ru','zh','ja','ko','it','tr','nl'].includes(c)).map(c => (
 <option key={c} value={c}>{LANG_META[c].nativeName} ({LANG_META[c].name})</option>
 ))}
 </optgroup>
 <option value="bi">🌐 Bilingual (English + मराठी / हिन्दी)</option>
 </select>
 </label>
 )}
 {onFont && (
 <label className={styles.fontPick} title="Letter font — remembered on this device">
 <span className={styles.fontLabel}>{ui.font}</span>
 <select
 className={styles.fontSelect}
 value={font}
 onChange={e => onFont(e.target.value as FontClass)}
 aria-label="Letter font"
 >
 {FONT_OPTIONS.map(f => (
 <option key={f.key} value={f.key}>{f.label}</option>
 ))}
 </select>
 </label>
 )}
 <div style={{ display: 'flex', alignItems: 'center', marginRight: 2 }}>
 <ThemeToggle />
 </div>
 <button className={`${styles.btn} ${styles.btnGhost}`} onClick={onToggleEndorse}>{ui.endorse}</button>
 <button className={`${styles.btn} ${styles.btnGhost}`} onClick={onToggleCopy}>{ui.copyTo}</button>
 <button className={`${styles.btn} ${styles.btnGhost} ${styles.btnPrint}`} onClick={onPrint}>🖨 {ui.print}</button>
 {onPNG && (
 <button className={`${styles.btn} ${styles.btnGhost}`} onClick={onPNG} disabled={pngBusy}>
 {pngBusy ? '⏳ PNG…' : '🖼 PNG'}
 </button>
 )}
 <button className={`${styles.btn} ${styles.btnSaffron}`} onClick={onPDF} disabled={pdfBusy}>{pdfBusy ? '⏳ Generating…' : '⬇ PDF'}</button>
 <div className={styles.overflowWrap}>
 <button
 type="button"
 className={`${styles.btn} ${styles.overflowBtn}`}
 aria-label="More actions"
 aria-expanded={menuOpen}
 aria-haspopup="menu"
 onClick={() => setMenuOpen(o => !o)}
 >⋯</button>
 {menuOpen && (
 <div className={styles.overflowMenu} role="menu">
 <button type="button" role="menuitem" className={styles.overflowItem} onClick={() => { setMenuOpen(false); onToggleEndorse(); }}>{ui.endorse}</button>
 <button type="button" role="menuitem" className={styles.overflowItem} onClick={() => { setMenuOpen(false); onToggleCopy(); }}>{ui.copyTo}</button>
 </div>
 )}
 </div>
 </div>
 </header>
 );
}
