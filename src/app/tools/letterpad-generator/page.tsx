// ─────────────────────────────────────────────
// tools/letterpad-generator/page.tsx
// ─────────────────────────────────────────────
'use client';
import React, { useCallback, useEffect, useRef, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Appbar from '@/components/letterpad/Appbar';
import Sidebar from '@/components/letterpad/Sidebar';
import LetterPaper from '@/components/letterpad/LetterPaper';
import EditToolbar from '@/components/letterpad/EditToolbar';
import AIChatAssistant from '@/components/letterpad/AIChatAssistant';
import SuccessPopup from '@/components/SuccessPopup';
import SoftwareAppSchema from '@/components/seo/SoftwareAppSchema';
import { useLetterState } from '@/hooks/useLetterState';
import { loadFontPreference } from '@/lib/letterpad/fontPreference';
import { PROFESSION_TEMPLATES } from '@/data/profession-templates';
import type { LetterForm, LogoSide, TemplateType } from '@/types/letterpad';
import styles from './letterpad-page.module.css';

function LetterpadGeneratorInner() {
 const searchParams = useSearchParams();
 const {
 state,
 updateForm,
 setForm,
 setTemplate,
 setFont,
 setAiMode,
 setAiType,
 setAiLang,
 applyOfficePreset,
 setLogo,
 setLogoPos,
 setSigUrl,
 toggleEncl,
 toggleCopy,
 toggleEndorse,
 toggleFooter,
 setFooterDesign,
 fillFromAI,
 lastModel,
 draftStatus,
 resetLetter,
 } = useLetterState();

 // ── Initialize from Search Parameters (Templates / Deep links) ──
 useEffect(() => {
 if (!searchParams) return;
 const preset = searchParams.get('preset');
 const templateParam = searchParams.get('template') || searchParams.get('tpl');
 const sub = searchParams.get('sub') || searchParams.get('subject');
 const body = searchParams.get('body');
 const toD = searchParams.get('toD') || searchParams.get('to');
 const toA = searchParams.get('toA');
 const fno = searchParams.get('fno') || searchParams.get('file_no');
 const h1Param = searchParams.get('h1');
 const h2Param = searchParams.get('h2');
 const ofcParam = searchParams.get('ofc');
 const phParam = searchParams.get('ph');
 const emParam = searchParams.get('em');

 if (preset) {
 applyOfficePreset(preset);
 }

 if (templateParam) {
 const lower = templateParam.toLowerCase();
 const upper = templateParam.toUpperCase();
 if (['A', 'B', 'C', 'D', 'E', 'F'].includes(upper)) {
 setTemplate(upper as TemplateType);
 } else if (PROFESSION_TEMPLATES[lower]) {
 const prof = PROFESSION_TEMPLATES[lower];
 const sample = prof.sampleLetters[0];

 // Specific clean signatory defaults
 let defaultSignatory = prof.fields.find(f => f.id === 'name')?.defaultValue || '';
 let defaultDesig = prof.fields.find(f => f.id === 'subTitle' || f.id === 'qualifications' || f.id === 'designation')?.defaultValue || prof.profession;

 if (lower === 'clinic') {
 defaultSignatory = 'Dr. Neha Patil, MBBS, MD (Med)';
 defaultDesig = 'Consulting Physician & Medical Director';
 }

 const regField = prof.fields.find(f => 
 f.id === 'enrolmentNo' || 
 f.id === 'regNo' || 
 f.id === 'membershipNo' || 
 f.id === 'reraNo' || 
 f.id === 'ceaNo' || 
 f.id === 'trustReg'
 );

 const initialForm: Partial<LetterForm> = {
 e1: prof.fields.find(f => f.id === 'name')?.defaultValue || prof.profession,
 e2: prof.fields.find(f => f.id === 'subTitle' || f.id === 'qualifications' || f.id === 'designation')?.defaultValue || '',
 ofc: prof.fields.find(f => f.id === 'address' || f.id === 'chamberAddress' || f.id === 'officeAddress' || f.id === 'branchAddress')?.defaultValue || '',
 ph: prof.fields.find(f => f.id === 'phone')?.defaultValue || '',
 em: prof.fields.find(f => f.id === 'email')?.defaultValue || '',
 enrolmentNo: regField?.defaultValue || '',
 sn: defaultSignatory,
 sd: defaultDesig,
 };

 // A template's theme font applies only when the user has no
 // stored font preference — a chosen font must survive picking
 // a template (see fontPreference.ts).
 if (!loadFontPreference()) {
 if (prof.theme.font === 'serif') {
 setFont('fs');
 } else if (prof.theme.font === 'mono') {
 setFont('fn');
 }
 }

 if (sample) {
 initialForm.sub = sample.subject;
 initialForm.body = sample.body.join('\n\n');
 initialForm.toD = sample.recipient.replace(/^To,\s*\n?/i, '');
 initialForm.fno = sample.fileNo || '';
 }

 // Apply preset office type styling
 applyOfficePreset(lower);
 setForm(initialForm, true);
 }
 }

 if (sub || body || toD || toA || fno || h1Param || h2Param || ofcParam || phParam || emParam) {
 const updates: Partial<LetterForm> = {};
 if (sub) updates.sub = sub;
 if (body) updates.body = body;
 if (toD) updates.toD = toD.replace(/^To,\s*\n?/i, '');
 if (toA) updates.toA = toA;
 if (fno) updates.fno = fno;
 if (h1Param) updates.h1 = h1Param;
 if (h2Param) updates.h2 = h2Param;
 if (ofcParam) updates.ofc = ofcParam;
 if (phParam) updates.ph = phParam;
 if (emParam) updates.em = emParam;
 setForm(updates, true);
 }
 }, [searchParams, applyOfficePreset, setTemplate, setFont, setForm]);

 // ── "New letter" two-step confirmation ──────────
 // The old flow used window.confirm(), which many automation browsers
 // auto-dismiss/cancel — so the click looked dead and no state ever
 // changed, while real-user impact was unestablished. This flow uses
 // no native dialog at all: first click arms the button ("Click again
 // to clear", with a Cancel affordance), second click within the
 // window calls resetLetter(); otherwise it reverts. It is a plain
 // <button>, so it is keyboard- and automation-clickable, and a
 // single accidental click can never wipe a draft. resetLetter()
 // itself (draft deletion + DEFAULT_FORM reset) is unchanged.
 // Window lengthened 4s → 10s (Defect 3): 4 seconds was too short for
 // real use — a second click after expiry only re-armed the button,
 // so the old letter (and its autosaved draft) was still there on
 // reload and the clear looked like it "did not stick". The visible
 // countdown is kept, and resetLetter() now also suppresses the next
 // autosave run so a cleared draft cannot be rewritten.
 const [newConfirmArmed, setNewConfirmArmed] = useState(false);
 // Visible countdown so the armed state never expires silently: the
 // button shows how many seconds are left to confirm, and its title
 // says the confirmation expires.
 const [newConfirmSeconds, setNewConfirmSeconds] = useState(0);
 useEffect(() => {
   if (!newConfirmArmed) { setNewConfirmSeconds(0); return; }
   setNewConfirmSeconds(30);
   const id = setInterval(() => setNewConfirmSeconds((s) => Math.max(0, s - 1)), 1000);
   return () => clearInterval(id);
 }, [newConfirmArmed]);
 const newConfirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
 useEffect(() => () => {
   if (newConfirmTimer.current) clearTimeout(newConfirmTimer.current);
 }, []);
 const handleNewLetter = useCallback(() => {
   if (!newConfirmArmed) {
     setNewConfirmArmed(true);
     if (newConfirmTimer.current) clearTimeout(newConfirmTimer.current);
     newConfirmTimer.current = setTimeout(() => setNewConfirmArmed(false), 30000);
     return;
   }
   if (newConfirmTimer.current) clearTimeout(newConfirmTimer.current);
   setNewConfirmArmed(false);
   resetLetter();
 }, [newConfirmArmed, resetLetter]);
 const cancelNewLetter = useCallback(() => {
   if (newConfirmTimer.current) clearTimeout(newConfirmTimer.current);
   setNewConfirmArmed(false);
 }, []);

 // ── Mobile tab: 'edit' | 'preview' ──────────
 const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('preview');
 const [isMobile, setIsMobile] = useState(false);

 // ── Responsive paper scale ───────────────────
 // Firm minimum width (2026-11-28): the paper never scales below
 // 0.45, so it never renders narrower than ~357px — the smallest
 // width at which the letter stays readable. Below that viewport
 // width the paper holds its size and the preview scrolls
 // horizontally (see .preview overflow-x at ≤480px) instead of
 // shrinking further to unreadable text. The AI modal is forced to
 // the same 360px floor, so preview and modal never squeeze
 // narrower than each other.
 useEffect(() => {
 function updateScale() {
 const vw = window.innerWidth;
 const mobile = vw <= 900;
 setIsMobile(mobile);
 let scale = 1;
 if (vw <= 480) scale = Math.max(0.45, (vw - 12) / 794);
 else if (vw <= 640) scale = Math.max(0.45, (vw - 16) / 794);
 else if (vw <= 900) scale = Math.max(0.65, (vw - 32) / 794);
 document.documentElement.style.setProperty('--paper-scale', String(scale.toFixed(3)));
 }
 updateScale();
 window.addEventListener('resize', updateScale);
 return () => window.removeEventListener('resize', updateScale);
 }, []);

 // ── Insert Numbered Paragraph (Defect B Fix) ──
 const handleInsertNumberedPara = useCallback(() => {
 const existing = state.form.body || '';
 const matches = existing.match(/(?:^|\n)\s*(\d+)\.\s*/g);
 let nextNum = 1;
 if (matches && matches.length > 0) {
 const nums = matches.map(m => parseInt(m.replace(/\D/g, ''), 10)).filter(n => !isNaN(n));
 if (nums.length > 0) {
 nextNum = Math.max(...nums) + 1;
 }
 }
 const paraPrefix = existing.trim().length === 0 ? `${nextNum}. ` : `\n\n${nextNum}. `;
 const updatedBody = existing + paraPrefix;
 updateForm('body', updatedBody);
 }, [state.form.body, updateForm]);

 // ── PNG Download (Defect C Fix) ──────────────
 const [pngBusy, setPngBusy] = useState(false);
 // Audit U19: export failures used to show a blocking native
 // alert(). They now set an inline, dismissible error banner
 // below the Appbar instead.
 const [exportError, setExportError] = useState<string | null>(null);
 // The success popup (SuccessPopup) was defined but never
 // rendered anywhere — a PDF/PNG download finished silently with
 // no confirmation. It now appears after a successful download.
 const [successPopup, setSuccessPopup] = useState<{ title: string; message: string; onDownload: () => void; downloadLabel: string } | null>(null);

 async function generatePNG() {
 if (pngBusy) return;
 setPngBusy(true);
 try {
 const html2canvas = (await import('html2canvas')).default;
 document.body.setAttribute('data-generating-pdf', 'true');

 const paperEl = document.querySelector('[data-paper="true"]') as HTMLElement;
 if (!paperEl) { setExportError('Could not find paper element'); return; }

 const emptyNodes = paperEl.querySelectorAll('[class*="editable"]');
 const markedNodes: HTMLElement[] = [];
 emptyNodes.forEach(node => {
 const el = node as HTMLElement;
 if (!el.textContent || !el.textContent.trim()) {
 el.setAttribute('data-empty', 'true');
 markedNodes.push(el);
 }
 });

 const savedScale = document.documentElement.style.getPropertyValue('--paper-scale');
 document.documentElement.style.setProperty('--paper-scale', '1');
 await new Promise(r => setTimeout(r, 250));

 // Footer pin (live 2026-11-28, v2): the footer is pinned by flex
 // (body flex: 1 + margin-top: auto), and html2canvas 1.4.1 does
 // not reproduce flex-grow/auto-margin — it drops the footer
 // entirely. Verified on the ghydu3nfe preview: a PNG with filled
 // footer fields had zero non-white pixels below y=1007 of 2246.
 // The v1 margin fix did nothing because the body's flex: 1 already
 // takes all free space, so the footer's computed margin-top is
 // 0px. So for the capture only, pin the footer with absolute
 // positioning (which html2canvas handles) and reserve its height
 // as paper padding so the body does not slide under it; restore
 // everything right after the capture.
 const footerEl = paperEl.querySelector('[data-footer="true"]') as HTMLElement | null;
 const savedFooter = footerEl ? { position: footerEl.style.position, bottom: footerEl.style.bottom, left: footerEl.style.left, right: footerEl.style.right, marginTop: footerEl.style.marginTop } : null;
 const savedPaperPadding = paperEl.style.paddingBottom;
 if (footerEl) {
   const fh = footerEl.offsetHeight;
   paperEl.style.paddingBottom = `${fh}px`;
   footerEl.style.position = 'absolute';
   footerEl.style.bottom = '0';
   footerEl.style.left = '0';
   footerEl.style.right = '0';
   footerEl.style.marginTop = '0';
 }

 const canvas = await html2canvas(paperEl, {
 scale: 2, // High resolution (300 DPI equivalent)
 useCORS: true,
 allowTaint: false,
 backgroundColor: '#ffffff',
 width: 794,
 windowWidth: 794,
 logging: false,
 });

 document.documentElement.style.setProperty('--paper-scale', savedScale || '1');
 if (footerEl && savedFooter) {
   footerEl.style.position = savedFooter.position;
   footerEl.style.bottom = savedFooter.bottom;
   footerEl.style.left = savedFooter.left;
   footerEl.style.right = savedFooter.right;
   footerEl.style.marginTop = savedFooter.marginTop;
 }
 paperEl.style.paddingBottom = savedPaperPadding;
 markedNodes.forEach(el => el.removeAttribute('data-empty'));

 const imgData = canvas.toDataURL('image/png');
 const link = document.createElement('a');
 link.download = 'swalekhani-letterhead.png';
 link.href = imgData;
 link.click();
 setSuccessPopup({ title: 'Your image is ready', message: 'The PNG has been downloaded to your device.', onDownload: generatePNG, downloadLabel: 'Download PNG again' });
 } catch (err: any) {
 console.error('PNG export failed:', err);
 setExportError('PNG export failed: ' + (err?.message || String(err)));
 } finally {
 document.body.removeAttribute('data-generating-pdf');
 const leftovers = document.querySelectorAll('[data-empty="true"]');
 leftovers.forEach(el => el.removeAttribute('data-empty'));
 setPngBusy(false);
 }
 }

 // ── PDF Generation — TRUE-VECTOR first (Srot-quality), raster fallback ──
 // Vector path: @react-pdf/renderer via dynamic import (code-split,
 // like Srot's index.jsx) renders the CURRENT letter form as real
 // vector text on true A4 pages — selectable, sharp at any zoom.
 // If vector generation throws for any reason, fall back to the
 // existing raster html2canvas+jsPDF implementation below, so the
 // user always gets a PDF. PNG export is untouched (a PNG is an
 // image by nature).
 const [pdfBusy, setPdfBusy] = useState(false);

 async function generatePDF() {
 if (pdfBusy) return;
 setPdfBusy(true);
 try {
 const { buildLetterPdfBlob } = await import('@/components/letterpad/LetterPdfDocument');
 const { toPngDataUrl } = await import('@/lib/letterpad/imageConvert');
 // Safety net for images already in state (e.g. uploaded before
 // the Sidebar conversion landed): the vector PDF can only draw
 // PNG/JPEG, so anything else becomes a PNG first. Logos that
 // used to vanish from the download now render.
 const [logoL, logoR, sigUrl] = await Promise.all([
 toPngDataUrl(state.logoL),
 toPngDataUrl(state.logoR),
 toPngDataUrl(state.sigUrl),
 ]);
 const blob = await buildLetterPdfBlob({ state: { ...state, logoL, logoR, sigUrl } });
 const url = URL.createObjectURL(blob);
 const link = document.createElement('a');
 link.href = url;
 link.download = 'letter.pdf';
 link.click();
 setTimeout(() => URL.revokeObjectURL(url), 1000);
 setSuccessPopup({ title: 'Your letter is ready', message: 'The PDF has been downloaded to your device.', onDownload: generatePDF, downloadLabel: 'Download PDF again' });
 } catch (err) {
 console.error('Vector PDF failed, falling back to raster PDF:', err);
 await generatePDFRaster();
 } finally {
 setPdfBusy(false);
 }
 }

 // ── Raster PDF fallback — html2canvas + jsPDF (kept verbatim) ──
 // Used ONLY when vector generation throws. Rasterises the paper
 // and embeds PNG slices: text pixelates on zoom, which is exactly
 // what the vector path above fixes — but a raster PDF beats no PDF.
 async function generatePDFRaster() {
 try {
 const html2canvas = (await import('html2canvas')).default;
 const { jsPDF } = await import('jspdf');

 document.body.setAttribute('data-generating-pdf', 'true');

 const paperEl = document.querySelector('[data-paper="true"]') as HTMLElement;
 if (!paperEl) { setExportError('Could not find paper element'); return; }

 const emptyNodes = paperEl.querySelectorAll('[class*="editable"]');
 const markedNodes: HTMLElement[] = [];
 emptyNodes.forEach(node => {
 const el = node as HTMLElement;
 if (!el.textContent || !el.textContent.trim()) {
 el.setAttribute('data-empty', 'true');
 markedNodes.push(el);
 }
 });

 const savedScale = document.documentElement.style.getPropertyValue('--paper-scale');
 document.documentElement.style.setProperty('--paper-scale', '1');
 await new Promise(r => setTimeout(r, 300));

 // Footer pin v2 — same html2canvas flex gap as the PNG export
 // (see generatePNG): pin the footer absolutely for the capture
 // and reserve its height as paper padding; restore after.
 const footerEl = paperEl.querySelector('[data-footer="true"]') as HTMLElement | null;
 const savedFooter = footerEl ? { position: footerEl.style.position, bottom: footerEl.style.bottom, left: footerEl.style.left, right: footerEl.style.right, marginTop: footerEl.style.marginTop } : null;
 const savedPaperPadding = paperEl.style.paddingBottom;
 if (footerEl) {
   const fh = footerEl.offsetHeight;
   paperEl.style.paddingBottom = `${fh}px`;
   footerEl.style.position = 'absolute';
   footerEl.style.bottom = '0';
   footerEl.style.left = '0';
   footerEl.style.right = '0';
   footerEl.style.marginTop = '0';
 }

 const canvas = await html2canvas(paperEl, {
 scale: 1.5,
 useCORS: true,
 allowTaint: false,
 backgroundColor: '#ffffff',
 width: 794,
 windowWidth: 794,
 logging: false,
 });

 document.documentElement.style.setProperty('--paper-scale', savedScale || '1');
 if (footerEl && savedFooter) {
   footerEl.style.position = savedFooter.position;
   footerEl.style.bottom = savedFooter.bottom;
   footerEl.style.left = savedFooter.left;
   footerEl.style.right = savedFooter.right;
   footerEl.style.marginTop = savedFooter.marginTop;
 }
 paperEl.style.paddingBottom = savedPaperPadding;
 markedNodes.forEach(el => el.removeAttribute('data-empty'));

 const A4_W = 210;
 const A4_H = 297;
 const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
 const imgHeight = (canvas.height * A4_W) / canvas.width;

 if (imgHeight <= A4_H + 2) {
 const imgData = canvas.toDataURL('image/png');
 pdf.addImage(imgData, 'PNG', 0, 0, A4_W, A4_H);
 } else {
 const pageHeightPx = (A4_H / A4_W) * canvas.width;
 const totalPages = Math.ceil(canvas.height / pageHeightPx);

 for (let i = 0; i < totalPages; i++) {
 if (i > 0) pdf.addPage();
 const sliceCanvas = document.createElement('canvas');
 sliceCanvas.width = canvas.width;
 const sliceH = Math.min(pageHeightPx, canvas.height - i * pageHeightPx);
 sliceCanvas.height = pageHeightPx;

 const ctx = sliceCanvas.getContext('2d')!;
 ctx.fillStyle = '#ffffff';
 ctx.fillRect(0, 0, sliceCanvas.width, pageHeightPx);

 ctx.drawImage(
 canvas,
 0, i * pageHeightPx,
 canvas.width, sliceH,
 0, 0,
 canvas.width, sliceH
 );

 const sliceData = sliceCanvas.toDataURL('image/png');
 pdf.addImage(sliceData, 'PNG', 0, 0, A4_W, A4_H);
 }
 }

 pdf.save('letter.pdf');
 } catch (err: any) {
 console.error('PDF generation failed:', err);
 setExportError('PDF generation failed: ' + (err?.message || String(err)) + ' — falling back to browser print.');
 window.print();
 } finally {
 document.body.removeAttribute('data-generating-pdf');
 const leftovers = document.querySelectorAll('[data-empty="true"]');
 leftovers.forEach(el => el.removeAttribute('data-empty'));
 }
 }

 // Native print
 function doPrint() {
 document.documentElement.style.setProperty('--paper-scale', '1');
 window.print();
 setTimeout(() => {
 const vw = window.innerWidth;
 let scale = 1;
 if (vw <= 480) scale = Math.max(0.35, (vw - 12) / 794);
 else if (vw <= 640) scale = Math.max(0.42, (vw - 16) / 794);
 else if (vw <= 900) scale = Math.max(0.65, (vw - 32) / 794);
 document.documentElement.style.setProperty('--paper-scale', String(scale.toFixed(3)));
 }, 800);
 }

 const handleLogoPos = useCallback((side: LogoSide, pos: object) => {
 setLogoPos(side, pos as Parameters<typeof setLogoPos>[1]);
 }, [setLogoPos]);

 const handleFormChange = useCallback((key: keyof LetterForm, value: string) => {
 updateForm(key, value);
 }, [updateForm]);

 return (
 <div className={styles.letterpadRoot}>
 {/* Google Fonts */}
 {/* eslint-disable-next-line @next/next/no-page-custom-font */}
 <link
 href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Noto+Serif+Devanagari:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600&family=Tiro+Devanagari+Hindi:ital@0;1&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400&family=EB+Garamond:ital,wght@0,400;0,600;1,400&display=swap"
 rel="stylesheet"
 />

 <Appbar
 onPrint={doPrint}
 onPDF={generatePDF}
 onPNG={generatePNG}
 onToggleEndorse={toggleEndorse}
 onToggleCopy={toggleCopy}
 lastModel={lastModel}
 pdfBusy={pdfBusy}
 pngBusy={pngBusy}
 font={state.font}
 onFont={setFont}
 />

 {/* Audit U19: inline export-error banner (replaces native
     alert()). Dismissible; announced via aria-live. */}
 {exportError && (
 <div role="alert" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '10px auto 0', maxWidth: 794, padding: '10px 14px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: 13, fontWeight: 600 }}>
 <span style={{ flex: 1 }}>⚠ {exportError}</span>
 <button type="button" aria-label="Dismiss" onClick={() => setExportError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: '#991b1b' }}>✕</button>
 </div>
 )}

 {/* Success popup after a PDF/PNG download. */}
 {successPopup && (
 <SuccessPopup
 isOpen={true}
 title={successPopup.title}
 message={successPopup.message}
 onClose={() => setSuccessPopup(null)}
 onDownload={successPopup.onDownload}
 downloadLabel={successPopup.downloadLabel}
 />
 )}

 {/* ── Mobile tab bar ── */}
 {isMobile && (
 <div className={styles.mobileTabBar}>
 <button
 className={`${styles.mobileTab} ${mobileTab === 'edit' ? styles.mobileTabActive : ''}`}
 onClick={() => setMobileTab('edit')}
 >✏️ Edit</button>
 <button
 className={`${styles.mobileTab} ${mobileTab === 'preview' ? styles.mobileTabActive : ''}`}
 onClick={() => setMobileTab('preview')}
 >📄 Preview</button>
 <button className={styles.mobileTabPrint} onClick={doPrint}>🖨 Print</button>
 <button className={`${styles.mobileTabPrint} ${styles.mobileTabPDF}`} onClick={generatePNG} disabled={pngBusy}>🖼 PNG</button>
 <button className={`${styles.mobileTabPrint} ${styles.mobileTabPDF}`} onClick={generatePDF} disabled={pdfBusy}>⬇ PDF</button>
 </div>
 )}

 <div className={`${styles.workspace} ${isMobile ? styles.workspaceMobile : ''}`}>

 {/* ── SIDEBAR ── */}
 <div className={`${styles.sidebarCol} ${isMobile && mobileTab !== 'edit' ? styles.hidden : ''}`}>
 <Sidebar
 state={state}
 onUpdateForm={updateForm}
 onTemplate={setTemplate}
 onFont={setFont}
 onOffice={applyOfficePreset}
 onLogo={setLogo}
 onSigApply={setSigUrl}
 onFillAI={fillFromAI}
 onAiMode={setAiMode}
 onAiType={setAiType}
 onAiLang={setAiLang}
 onToggleEncl={toggleEncl}
 onToggleCopy={toggleCopy}
 onToggleEndorse={toggleEndorse}
 onToggleFooter={toggleFooter}
 onFooterDesign={setFooterDesign}
 />
 </div>

 {/* ── PREVIEW AREA ── */}
 <main className={`${styles.preview} ${isMobile && mobileTab !== 'preview' ? styles.hidden : ''}`}>
 {/* Toolbar row */}
 <div className={`${styles.previewTop} ${isMobile ? styles.previewTopMobile : ''}`}>
 {!isMobile && (
 <span className={styles.previewLabel}>
 📄 A4 · Live Inline Editor · Real-time Sidebar Binding · Groq AI
 {lastModel && <> · <span style={{ color: 'var(--st-accent)' }}>⚡ {lastModel}</span></>}
 {draftStatus === 'restored' && <> · <span style={{ color: 'var(--st-accent)' }}>✓ Draft restored</span></>}
 {draftStatus === 'saved' && <> · <span style={{ opacity: 0.7 }}>✓ Autosaved</span></>}
 </span>
 )}
 <button
 className={styles.clearBtn}
 onClick={handleNewLetter}
 title={newConfirmArmed ? `Click again to confirm clearing this letter — this confirmation expires in ${newConfirmSeconds} seconds, then the button returns to Clear / Start over` : 'Clear this letter and start over'}
 aria-pressed={newConfirmArmed}
 aria-live="polite"
 >
 {newConfirmArmed ? '⚠ Click again to clear' : '✦ Clear / Start over'}
 </button>
 {/* Job A6: Cancel is ALWAYS mounted and only hidden when disarmed
     (never conditionally rendered), and the New button above is
     always the same element with a STABLE label — the countdown
     seconds live only in the title tooltip, not in the button text.
     The label used to change every second ("… (9s)", "… (8s)"),
     so a click landing mid-tick hit a stale text node and the
     confirm expired; the window is also 30s now, not 10s. */}
 <button
 className={styles.clearBtn}
 onClick={cancelNewLetter}
 title="Keep this letter"
 hidden={!newConfirmArmed}
 disabled={!newConfirmArmed}
 >
 Cancel
 </button>
 <EditToolbar
 showEncl={state.showEncl}
 showCopy={state.showCopy}
 showEndorse={state.showEndorse}
 showFooter={state.showFooter !== undefined ? state.showFooter : state.officeType !== 'personal'}
 onToggleEncl={toggleEncl}
 onToggleCopy={toggleCopy}
 onToggleEndorse={toggleEndorse}
 onToggleFooter={toggleFooter}
 isPersonal={state.officeType === 'personal'}
 onTogglePersonal={() => applyOfficePreset(state.officeType === 'personal' ? 'corporate' : 'personal')}
 onPrint={doPrint}
 onPDF={generatePDF}
 onPNG={generatePNG}
 onInsertNumberedPara={handleInsertNumberedPara}
 pdfBusy={pdfBusy}
 pngBusy={pngBusy}
 />
 </div>

 {/* Paper */}
 <div className={styles.paperWrap} id="print-area">
 <div className={styles.paperInner}>
 <LetterPaper
 state={state}
 onFormChange={handleFormChange}
 onCopyChange={val => updateForm('copyTo', val)}
 onLogoPos={handleLogoPos}
 onLogoRemove={side => setLogo(side, null)}
 onToggleFooter={toggleFooter}
 onFooterDesign={setFooterDesign}
 />
 </div>
 </div>
 </main>
 </div>
 
 <AIChatAssistant state={state} onSetForm={setForm} onFillAI={fillFromAI} onAiType={setAiType} onAiLang={setAiLang} onAiMode={setAiMode} />
 <SoftwareAppSchema />
 </div>
 );
}

export default function LetterpadGeneratorPage() {
 return (
 <Suspense fallback={<div className="min-h-screen bg-[#faf8f3] dark:bg-[#0a0d13] text-slate-900 dark:text-white flex items-center justify-center font-sans">Loading Swalekhani Studio...</div>}>
 <LetterpadGeneratorInner />
 </Suspense>
 );
}
