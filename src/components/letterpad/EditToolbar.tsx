// ─────────────────────────────────────────────
// components/letterpad/EditToolbar.tsx
// ─────────────────────────────────────────────
'use client';
import React from 'react';
import styles from './EditToolbar.module.css';

interface EditToolbarProps {
 showEncl: boolean;
 showCopy: boolean;
 showEndorse: boolean;
 showFooter?: boolean;
 onToggleEncl: () => void;
 onToggleCopy: () => void;
 onToggleEndorse: () => void;
 onToggleFooter?: () => void;
 onPrint: () => void;
 onPDF: () => void;
 onPNG?: () => void;
 onInsertNumberedPara?: () => void;
 isPersonal?: boolean;
 onTogglePersonal?: () => void;
 pdfBusy?: boolean;
 pngBusy?: boolean;
}

export default function EditToolbar({
 showEncl, showCopy, showEndorse, showFooter,
 onToggleEncl, onToggleCopy, onToggleEndorse, onToggleFooter,
 onPrint, onPDF, onPNG, onInsertNumberedPara, isPersonal, onTogglePersonal, pdfBusy, pngBusy
}: EditToolbarProps) {
 function cmd(command: string, value?: string) {
 document.execCommand(command, false, value);
 }
 function justify(a: string) {
 cmd('justify' + a.charAt(0).toUpperCase() + a.slice(1));
 }
 function setFontSize(sz: string) {
 if (!sz) return;
 cmd('fontSize', '7');
 document.querySelectorAll('[contenteditable] font[size="7"]').forEach((el) => {
 (el as HTMLElement).removeAttribute('size');
 (el as HTMLElement).style.fontSize = sz;
 });
 }
 function handleInsertPara() {
 if (onInsertNumberedPara) {
 onInsertNumberedPara();
 return;
 }
 const el = document.querySelector('[data-paper="true"] [contenteditable]') as HTMLElement | null;
 if (!el) return;
 const count = (el.textContent?.match(/(?:^|\n)\s*\d+\./g) || []).length + 1;
 cmd('insertText', `\n\n${count}. `);
 }
 function insertDate() {
 cmd('insertText', new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }));
 }

 return (
 <div className={styles.toolbar}>
 <span className={styles.label}>Edit</span>
 <button className={styles.btn} onClick={() => cmd('bold')} aria-label="Bold"><b>B</b></button>
 <button className={styles.btn} onClick={() => cmd('italic')} aria-label="Italic"><i>I</i></button>
 <button className={styles.btn} onClick={() => cmd('underline')} aria-label="Underline"><u>U</u></button>
 <div className={styles.sep} />
 <button className={styles.btn} title="Left" aria-label="Align left" onClick={() => justify('left')}>⬅</button>
 <button className={styles.btn} title="Center" aria-label="Align center" onClick={() => justify('center')}>↔</button>
 <button className={styles.btn} title="Right" aria-label="Align right" onClick={() => justify('right')}>➡</button>
 <button className={styles.btn} title="Justify" aria-label="Justify text" onClick={() => justify('justify')}>☰</button>
 <div className={styles.sep} />
 <select className={styles.select} aria-label="Font size" onChange={e => setFontSize(e.target.value)} defaultValue="">
 <option value="">Size</option>
 {['11px','12px','13px','13.5px','14px','15px','16px','18px'].map(s => (
 <option key={s} value={s}>{s.replace('px','')}</option>
 ))}
 </select>
 <div className={styles.sep} />
 <button className={styles.btn} onClick={handleInsertPara} title="Insert numbered paragraph (¶)" aria-label="Insert numbered paragraph">¶</button>
 <button className={styles.btn} onClick={insertDate} title="Insert date" aria-label="Insert today's date">📅</button>
 <button className={styles.btn} onClick={() => cmd('removeFormat')} title="Clear formatting" aria-label="Clear formatting">🧹</button>
 <div className={styles.sep} />
 <button className={`${styles.btn} ${showEncl ? styles.btnOn : ''}`} onClick={onToggleEncl} aria-pressed={showEncl}>📎 Encl</button>
 <button className={`${styles.btn} ${showCopy ? styles.btnOn : ''}`} onClick={onToggleCopy} aria-pressed={showCopy}>📋 Copy</button>
 <button className={`${styles.btn} ${showEndorse ? styles.btnOn : ''}`} onClick={onToggleEndorse} aria-pressed={showEndorse}>📝 Endorse</button>
 <div className={styles.sep} />
 {onTogglePersonal && (
 <button className={`${styles.btn} ${isPersonal ? styles.btnOn : ''}`} onClick={onTogglePersonal} title="Hide Official Header" aria-pressed={isPersonal} aria-label="Hide official header">
 🚫 Header
 </button>
 )}
 {onToggleFooter && (
 <button
 className={`${styles.btn} ${showFooter !== false ? styles.btnOn : ''}`}
 onClick={onToggleFooter}
 title={showFooter !== false ? "Remove Footer" : "Show Footer"}
 aria-pressed={showFooter !== false}
 aria-label={showFooter !== false ? "Remove footer" : "Show footer"}
 >
 {showFooter !== false ? '📄 Footer' : '🚫 Footer'}
 </button>
 )}
 <div className={styles.sep} />
 <button className={styles.btn} onClick={onPrint} title="Print letter" aria-label="Print letter">🖨</button>
 {onPNG && (
 <button className={styles.btn} onClick={onPNG} disabled={pngBusy} title="Download PNG (High-Res Image)" aria-label="Download PNG image">
 {pngBusy ? '⏳' : '🖼 PNG'}
 </button>
 )}
 <button className={`${styles.btn} ${styles.btnPDF}`} onClick={onPDF} disabled={pdfBusy} title="Download Vector PDF" aria-label="Download vector PDF">
 {pdfBusy ? '⏳' : '⬇ PDF'}
 </button>
 </div>
 );
}
