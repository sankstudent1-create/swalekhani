// ─────────────────────────────────────────────
// components/letterpad/Appbar.tsx
// ─────────────────────────────────────────────
import React, { useState } from 'react';
import Link from 'next/link';
import { PenTool } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { FONT_OPTIONS } from '@/lib/letterpad/constants';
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
}

export default function Appbar({ onPrint, onPDF, onPNG, onToggleEndorse, onToggleCopy, lastModel, pdfBusy, pngBusy, font = '', onFont }: AppbarProps) {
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
 {onFont && (
 <label className={styles.fontPick} title="Letter font — remembered on this device">
 <span className={styles.fontLabel}>Font</span>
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
 <button className={`${styles.btn} ${styles.btnGhost}`} onClick={onToggleEndorse}>+ Endorse</button>
 <button className={`${styles.btn} ${styles.btnGhost}`} onClick={onToggleCopy}>+ Copy To</button>
 <button className={`${styles.btn} ${styles.btnGhost} ${styles.btnPrint}`} onClick={onPrint}>🖨 Print</button>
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
 <button type="button" role="menuitem" className={styles.overflowItem} onClick={() => { setMenuOpen(false); onToggleEndorse(); }}>+ Endorse</button>
 <button type="button" role="menuitem" className={styles.overflowItem} onClick={() => { setMenuOpen(false); onToggleCopy(); }}>+ Copy To</button>
 </div>
 )}
 </div>
 </div>
 </header>
 );
}
