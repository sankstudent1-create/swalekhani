// ─────────────────────────────────────────────
// components/letterpad/SignaturePad.tsx
// ─────────────────────────────────────────────
'use client';
import React, { useRef, useEffect, useState } from 'react';
import type { SigMode } from '@/types/letterpad';
import styles from './SignaturePad.module.css';

interface SignaturePadProps {
 onApply: (dataUrl: string) => void;
 upRef: React.RefObject<HTMLInputElement | null>;
}

export default function SignaturePad({ onApply, upRef }: SignaturePadProps) {
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const [mode, setMode] = useState<SigMode>('draw');
 const [typedSig, setTypedSig] = useState('');
 const [drawing, setDrawing] = useState(false);
 // Audit U13: Apply must not work on a blank signature. hasDrawn
 // tracks whether any stroke landed on the canvas.
 const [hasDrawn, setHasDrawn] = useState(false);
 const lastPos = useRef({ x: 0, y: 0 });

 // ── Init canvas ──────────────────────────────
 useEffect(() => {
 const canvas = canvasRef.current;
 if (!canvas) return;
 const ctx = canvas.getContext('2d');
 if (!ctx) return;
 ctx.fillStyle = '#f8f8f4';
 ctx.fillRect(0, 0, canvas.width, canvas.height);
 ctx.strokeStyle = '#0a0a0a';
 ctx.lineWidth = 1.8;
 ctx.lineCap = 'round';
 ctx.lineJoin = 'round';
 }, []);

 function getPos(e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) {
 const rect = canvas.getBoundingClientRect();
 const scaleX = canvas.width / rect.width;
 const scaleY = canvas.height / rect.height;
 if ('touches' in e) {
 return {
 x: (e.touches[0].clientX - rect.left) * scaleX,
 y: (e.touches[0].clientY - rect.top) * scaleY,
 };
 }
 return {
 x: (e.clientX - rect.left) * scaleX,
 y: (e.clientY - rect.top) * scaleY,
 };
 }

 function onStart(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
 setDrawing(true);
 const canvas = canvasRef.current!;
 const pos = getPos(e, canvas);
 lastPos.current = pos;
 e.preventDefault();
 }

 function onMove(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
 if (!drawing) return;
 const canvas = canvasRef.current!;
 const ctx = canvas.getContext('2d')!;
 const pos = getPos(e, canvas);
 ctx.beginPath();
 ctx.moveTo(lastPos.current.x, lastPos.current.y);
 ctx.lineTo(pos.x, pos.y);
 ctx.stroke();
 lastPos.current = pos;
 setHasDrawn(true);
 e.preventDefault();
 }

 function onEnd() { setDrawing(false); }

 function clearCanvas() {
 const canvas = canvasRef.current;
 if (!canvas) return;
 const ctx = canvas.getContext('2d')!;
 ctx.fillStyle = '#f8f8f4';
 ctx.fillRect(0, 0, canvas.width, canvas.height);
 setTypedSig('');
 setHasDrawn(false);
 }

 function handleApply() {
 if (mode === 'draw') {
 const canvas = canvasRef.current;
 if (!canvas) return;
 onApply(canvas.toDataURL());
 } else if (mode === 'type') {
 // Render typed sig to off-screen canvas
 const oc = document.createElement('canvas');
 oc.width = 240; oc.height = 55;
 const cx = oc.getContext('2d')!;
 cx.fillStyle = '#f8f8f4';
 cx.fillRect(0, 0, oc.width, oc.height);
 cx.font = 'italic 26px "Libre Baskerville", serif';
 cx.fillStyle = '#0a0a0a';
 cx.fillText(typedSig, 8, 38);
 onApply(oc.toDataURL());
 }
 }

 function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
 const file = e.target.files?.[0];
 if (!file) return;
 const reader = new FileReader();
 reader.onload = (ev) => {
 const url = ev.target?.result as string;
 onApply(url);
 };
 reader.readAsDataURL(file);
 }

 return (
 <div className={styles.wrap}>
 {/* Mode tabs — Audit U13: a tab only switches mode. The Upload
     tab used to open the file picker as a side effect of the
     switch, so merely looking at the tab fired the picker. The
     picker now opens from its own button in the upload pane. */}
 <div className={styles.tabs} role="tablist" aria-label="Signature mode">
 {(['draw','type','upload'] as SigMode[]).map(m => (
 <button key={m}
 role="tab"
 aria-selected={mode === m}
 className={`${styles.tab} ${mode === m ? styles.tabActive : ''}`}
 onClick={() => setMode(m)}>
 {m === 'draw' ? '✏️ Draw' : m === 'type' ? '⌨️ Type' : '📎 Upload'}
 </button>
 ))}
 <input ref={upRef} type="file" accept="image/*" hidden onChange={handleFileUpload} />
 </div>

 {/* Canvas */}
 {mode === 'draw' && (
 <div className={styles.canvasWrap}>
 <canvas
 ref={canvasRef}
 width={272}
 height={86}
 className={styles.canvas}
 aria-label="Draw your signature here"
 onMouseDown={onStart}
 onMouseMove={onMove}
 onMouseUp={onEnd}
 onMouseLeave={onEnd}
 onTouchStart={onStart}
 onTouchMove={onMove}
 onTouchEnd={onEnd}
 />
 </div>
 )}

 {/* Typed */}
 {mode === 'type' && (
 <input
 className={styles.typedInput}
 value={typedSig}
 placeholder="Type signature…"
 aria-label="Type your signature"
 onChange={e => setTypedSig(e.target.value)}
 />
 )}

 {/* Upload — its own picker button, not the tab */}
 {mode === 'upload' && (
 <div className={styles.uploadNote}>
 <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => upRef.current?.click()}>
 📎 Choose an image file
 </button>
 <div style={{ marginTop: 6 }}>A PNG or JPG of your signature, on a plain background.</div>
 </div>
 )}

 {/* Buttons — Audit U13: Apply is disabled on a blank signature
     (an empty canvas, or an empty typed name), so a blank image
     can no longer be applied to the letter. */}
 <div className={styles.btns}>
 <button className={styles.btn} onClick={clearCanvas}>🗑 Clear</button>
 <button
 className={`${styles.btn} ${styles.btnPrimary}`}
 onClick={handleApply}
 disabled={mode === 'draw' ? !hasDrawn : mode === 'type' ? !typedSig.trim() : true}
 title={mode === 'upload' ? 'Pick a file above to apply it' : undefined}
 >
 ✓ Apply to Letter
 </button>
 </div>
 <div className={styles.hint}>Appears above name in the letter{mode === 'type' ? ' — typed in a script font' : ''}</div>
 </div>
 );
}
