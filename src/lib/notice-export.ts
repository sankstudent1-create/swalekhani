/** Notice / press-release exports: standalone HTML (also the print
 *  window), DOCX (hand-built OOXML zip — no docx library in deps),
 *  poster SVG/PNG and QR PNG. PDF lives in lib/dashboard/notice-pdf.
 *  All renderers take the same PublicNotice + language and apply
 *  the same structure as components/notices/NoticeSheet. */
import {
  accentTint, formatNoticeDate, noticeBodyHtml, noticeExpired,
  noticeHeading, noticeLabels, numberedNoticeBlocks, parseNoticeBlocks,
  resolveNoticeAccent, resolveNoticeStyle, resolveNoticeText,
  resolveNoticeTypography,
  type PublicNotice,
} from './notices';
import { qrMatrix, qrSvg } from './qr';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const noticeFileBase = (n: PublicNotice) =>
  (n.slug || n.title || 'notice').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'notice';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ── Standalone HTML (download + print window) ─────────────────── */
export function buildNoticeHtml(
  notice: PublicNotice, lang?: string, qrUrl?: string,
): string {
  const text = resolveNoticeText(notice, lang);
  const L = noticeLabels(text.lang);
  const style = resolveNoticeStyle(notice);
  const accent = resolveNoticeAccent(notice);
  const typo = resolveNoticeTypography(notice);
  const headingFont = typo.heading.headingStack;
  const bodyFont = typo.preset.bodyStack;
  const bodyPx = Math.round(16.5 * typo.scale * 10) / 10;
  const isPress = notice.type === 'press';
  const isAdvisory = notice.type === 'advisory';
  const isStatement = notice.type === 'statement';
  const centredHead = style !== 'letterhead-press';
  const lh = notice.letterhead && typeof notice.letterhead === 'object' ? notice.letterhead : null;
  const org = lh?.organisation || notice.organisation || '';
  const dateStr = formatNoticeDate(notice.notice_date, text.lang);
  const validTillStr = notice.valid_till ? formatNoticeDate(notice.valid_till, text.lang) : '';
  const expired = noticeExpired(notice.valid_till);
  const signName = notice.signatory_name || lh?.signature_name || lh?.name || '';
  const signDesig = notice.signatory_designation || lh?.designation || '';
  const contactBits = [notice.contact_name, notice.contact_phone, notice.contact_email]
    .filter(Boolean);
  const releaseLine = (notice.release_line || '').trim() ||
    (isPress ? L.forImmediateRelease : '');
  const heading = noticeHeading(notice.type, text.lang);
  const headingText = style === 'letterhead-press' && text.lang !== 'en'
    ? `${heading} / ${noticeHeading(notice.type, 'en')}`
    : heading;
  const metaLeft = [
    notice.notice_no ? `${L.noticeNo} ${notice.notice_no}` : '',
    notice.outward_no ? `${L.outwardNo} ${notice.outward_no}` : '',
  ].filter(Boolean).join('   ·   ');
  const metaRight = [
    notice.place ? `${L.place}: ${notice.place}` : '',
    dateStr ? `${L.date}: ${dateStr}` : '',
  ].filter(Boolean).join('   ·   ');
  const lhContact = [lh?.phone, lh?.email, lh?.website].filter(Boolean).join('  ·  ');
  const spacing = ['hi', 'mr'].includes(text.lang) ? '.02em' : '.22em';
  let qr = '';
  if (qrUrl) { try { qr = qrSvg(qrUrl); } catch { qr = ''; } }

  const orgBlock = (align: string) => `
        <div style="text-align:${align}">
          ${org ? `<div class="lh-org">${esc(org)}</div>` : ''}
          ${lh?.address ? `<div class="lh-line pre">${esc(lh.address)}</div>` : ''}
          ${lhContact ? `<div class="lh-line">${esc(lhContact)}</div>` : ''}
          ${lh?.header_text ? `<div class="lh-line pre">${esc(lh.header_text)}</div>` : ''}
        </div>`;
  const headerImg = lh?.header_image_url
    ? `<img class="lh-img" src="${esc(lh.header_image_url)}" alt="">` : '';
  const logoImg = lh?.logo_url
    ? `<img class="lh-logo" src="${esc(lh.logo_url)}" alt="">` : '';
  const metaRow = (metaLeft || metaRight)
    ? `<div class="meta"><span>${esc(metaLeft)}</span><span class="meta-r">${esc(metaRight)}</span></div>` : '';

  const headingEl = centredHead
    ? `<div class="heading-c"><span>${esc(headingText)}</span>${
        notice.category ? `<div class="category-c">${esc(notice.category)}</div>` : ''}</div>`
    : `<div class="kicker">${esc(headingText)}${notice.category ? ` · ${esc(notice.category)}` : ''}</div>`;

  const titleEl = `
  ${notice.issuing_authority ? `<div class="authority">${esc(notice.issuing_authority)}</div>` : ''}
  <h1>${esc(text.title)}</h1>
  ${text.subject ? (isPress || style === 'poster-card'
    ? `<p class="subhead">${esc(text.subject)}</p>`
    : `<p class="subject"><strong>${esc(L.subject)}:</strong> ${esc(text.subject)}</p>`) : ''}`;

  const bodyEl = `
  ${style === 'letterhead-press' ? `<div class="detail">
    ${org ? `<strong style="color:#27303a">${esc(org)}</strong>` : ''}
    ${dateStr ? `<span>${esc(dateStr)}</span>` : ''}
    ${notice.place ? `<span>${esc(notice.place)}</span>` : ''}
    ${validTillStr ? `<span class="pill${expired ? ' closed' : ''}">${esc(expired ? L.closed : `${L.validTill}: ${validTillStr}`)}</span>` : ''}
  </div>` : ''}
  ${notice.image_url ? `<img class="hero" src="${esc(notice.image_url)}" alt="">` : ''}
  ${isPress && (notice.place || dateStr) ? `<p class="dateline">${esc([notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', '))} —</p>` : ''}
  <div class="body">${noticeBodyHtml(text.body, { numbered: isAdvisory })}</div>
  ${notice.quote ? `<blockquote>“${esc(notice.quote)}”${notice.quote_by ? `<footer>— ${esc(notice.quote_by)}</footer>` : ''}</blockquote>` : ''}
  ${!isPress && validTillStr ? `<div class="callout${expired ? ' closed' : ''}">${esc(expired ? L.closed : `${L.validTill}: ${validTillStr}`)}</div>` : ''}
  ${isPress && notice.boilerplate ? `<section class="about"><h2>${esc(L.about)}${org ? ` ${esc(org)}` : ''}</h2><p>${esc(notice.boilerplate)}</p></section>` : ''}
  ${contactBits.length ? `<div class="contact"><strong>${esc(isPress ? L.mediaContact : L.contact)}:</strong> ${esc(contactBits.join('  ·  '))}</div>` : ''}
  ${isPress ? '<div class="endmark">###</div>' : ''}`;

  const signEl = `
  <footer class="foot">
    <div class="foot-row">
      ${qr ? `<div><div class="qr">${qr}</div><div class="qr-cap">Scan to open</div></div>` : '<span></span>'}
      ${signName ? `<div class="sign"><div class="gap"></div><div>${esc(signName)}</div>${signDesig ? `<div class="small">${esc(signDesig)}</div>` : ''}${org ? `<div class="small">${esc(org)}</div>` : ''}<div class="small">(${esc(L.authorisedSignatory)})</div></div>` : ''}
    </div>
    ${lh?.footer_image_url
      ? `<img class="lh-foot-img" src="${esc(lh.footer_image_url)}" alt="">`
      : lh?.footer_text ? `<div class="lh-foot">${esc(lh.footer_text)}</div>` : ''}
  </footer>`;

  const statementBar = isStatement && (dateStr || notice.place)
    ? `<div class="statement-bar"><span>${esc([notice.place, dateStr].filter(Boolean).join('  ·  '))}</span>${
        org ? `<span class="sb-org">${esc(org)}</span>` : ''}</div>`
    : '';

  let sheetInner: string;
  if (style === 'poster-card') {
    sheetInner = `
  <div class="banner">
    ${lh?.logo_url ? `<span class="logo-chip">${logoImg}</span>` : ''}
    <div class="banner-main">
      <div class="banner-heading">${esc(heading)}</div>
      ${(org || notice.category) ? `<div class="banner-sub">${esc([org, notice.category].filter(Boolean).join('  ·  '))}</div>` : ''}
    </div>
    ${(lh?.website || lh?.phone) ? `<div class="banner-side">${esc([lh?.website, lh?.phone].filter(Boolean).join('\n'))}</div>` : ''}
  </div>
  <div class="card">${metaRow}${titleEl}${bodyEl}${signEl}${statementBar}</div>`;
  } else if (style === 'framed') {
    const centredMasthead = isAdvisory || isStatement;
    sheetInner = `<div class="frame-inner">
    ${headerImg || (centredMasthead
      ? `<header class="masthead-c">${logoImg}${orgBlock('center')}</header>`
      : `<header class="masthead-r"><div class="masthead-org">${orgBlock('left')}</div>${logoImg}</header>`)}
    ${metaRow}${headingEl}${titleEl}${bodyEl}${signEl}${statementBar}
  </div>`;
  } else if (style === 'letterhead-press') {
    sheetInner = `
  <header>
    ${headerImg || `<div class="lh-row">${logoImg}<div class="masthead-org">${orgBlock('left')}</div></div>`}
    <div class="rule-accent"></div><div class="rule-thin"></div>
    <div class="meta meta-top"><span>${esc(metaLeft)}</span><span class="meta-r">${
      notice.place ? `${esc(L.place)}: ${esc(notice.place)}<br>` : ''}${
      dateStr ? `${esc(L.date)}: ${esc(dateStr)}` : ''}</span></div>
  </header>
  ${releaseLine ? `<div class="release">${esc(releaseLine)}</div>` : ''}
  ${headingEl}${titleEl}${bodyEl}${signEl}${statementBar}`;
  } else {
    sheetInner = `
  <div class="corner corner-tr"></div><div class="corner corner-bl"></div>
  <div class="bank-inner">
  <header>
    ${headerImg || `<div class="lh-row">${logoImg}<div class="masthead-org">${orgBlock('left')}</div></div>`}
    <div class="rule-bank"></div>
    ${metaRow}
  </header>
  ${isPress && releaseLine ? `<div class="release release-c">${esc(releaseLine)}</div>` : ''}
  ${headingEl}${titleEl}${bodyEl}${signEl}${statementBar}
  </div>`;
  }

  return `<!doctype html>
<html lang="${esc(text.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(text.title)} — ${esc(heading)}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&family=Noto+Sans:wght@400;700&family=Noto+Sans+Devanagari:wght@400;600;700&family=Source+Serif+4:wght@400;700&family=Noto+Serif+Devanagari:wght@400;700&family=Tiro+Devanagari+Marathi&family=Tiro+Devanagari+Hindi&family=Martel:wght@400;700&family=Hind:wght@400;600;700&family=Mukta:wght@400;600;700&family=Baloo+2:wght@400;600;700&family=Rajdhani:wght@400;600;700&display=swap');
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{margin:0;background:#faf6ef;color:#27303a;font-family:${bodyFont}}
.sheet{--accent:${accent};position:relative;max-width:860px;margin:24px auto;background:#fff;padding:clamp(22px,5vw,44px)}
.sheet-bank-classic{border:1px solid ${accentTint(accent, 0.35)};border-radius:10px;overflow:hidden}
.sheet-letterhead-press{border:1px solid #eee1cf;border-radius:20px}
.sheet-poster-card{background:${accentTint(accent, 0.10)};border:1px solid ${accentTint(accent, 0.25)};border-radius:24px;padding:clamp(14px,3.5vw,28px)}
.sheet-framed{border:2.5px solid ${accent};border-radius:6px;padding:5px}
.frame-inner{border:1px solid ${accentTint(accent, 0.55)};padding:32px 34px}
@media (max-width:560px){.frame-inner{padding:22px 18px}.statement-bar{margin:26px -18px -22px!important}}
@media print{body{background:#fff}.sheet{margin:0;max-width:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet-bank-classic,.sheet-letterhead-press{border:none;border-radius:0}}
.corner{position:absolute;width:120px;height:120px;pointer-events:none}
.corner-tr{top:0;right:0;background:${accent};clip-path:polygon(100% 0,0 0,100% 100%)}
.corner-bl{bottom:0;left:0;background:${accentTint(accent, 0.16)};clip-path:polygon(0 100%,0 0,100% 100%)}
.bank-inner{position:relative}
.banner{background:${accent};color:#fff;border-radius:16px;padding:20px clamp(16px,4vw,30px);display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.logo-chip{background:#fff;border-radius:12px;padding:6px;display:inline-flex}
.logo-chip .lh-logo{width:52px;height:52px}
.banner-main{flex:1 1 200px;min-width:0}
.banner-heading{font-family:${headingFont};font-size:clamp(22px,5vw,32px);font-weight:${typo.headingWeight};line-height:1.15;letter-spacing:${spacing};text-transform:uppercase}
.banner-sub{font-size:14px;font-weight:600;opacity:.92;margin-top:4px}
.banner-side{font-size:13.5px;font-weight:700;text-align:right;white-space:pre-line}
.card{background:#fff;border-radius:18px;margin-top:18px;padding:clamp(20px,4.5vw,38px);box-shadow:0 8px 24px rgba(60,40,10,.10)}
.lh-row{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.masthead-org{flex:1 1 220px;min-width:0}
.masthead-c{text-align:center;margin-bottom:18px}
.masthead-c .lh-logo{margin:0 auto 10px;display:block;width:76px;height:76px}
.masthead-r{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;margin-bottom:18px}
.lh-logo{width:72px;height:72px;object-fit:contain;flex-shrink:0}
.lh-img{width:100%;max-height:130px;object-fit:contain}
.lh-org{font-family:${headingFont};font-size:clamp(19px,4vw,26px);font-weight:${typo.headingWeight};line-height:1.2;color:${style === 'bank-classic' || style === 'framed' ? accent : '#27303a'}}
.lh-line{color:#68707c;font-size:13.5px;line-height:1.55}
.pre{white-space:pre-line}
.rule-accent{border-bottom:3.5px solid ${accent};margin-top:16px}
.rule-thin{border-bottom:1px solid ${accentTint(accent, 0.5)};margin-top:3px}
.rule-bank{border-bottom:2.5px solid ${accent};margin:16px 0 12px}
.meta{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:13.5px;font-weight:700;color:#4b5563;margin-bottom:14px}
.meta-top{margin-top:14px}
.meta-r{text-align:right}
.kicker,.release{font-family:${headingFont};letter-spacing:${spacing};font-size:12.5px;font-weight:${typo.headingWeight};color:${accent};text-transform:uppercase;margin-bottom:12px}
.release-c{text-align:center}
.heading-c{text-align:center;margin:4px 0 18px}
.heading-c span{font-family:${headingFont};font-size:19px;font-weight:${typo.headingWeight};letter-spacing:${spacing};text-transform:uppercase;color:${accent};text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:2px}
.category-c{font-size:12.5px;font-weight:700;color:#68707c;margin-top:8px;letter-spacing:.06em;text-transform:uppercase}
.authority{font-size:14px;font-weight:700;color:#4b5563;margin-bottom:8px;text-align:${centredHead ? 'center' : 'left'}}
h1{font-family:${headingFont};font-weight:${typo.headingWeight};font-size:${centredHead ? 'clamp(23px,4.4vw,32px)' : 'clamp(26px,5vw,38px)'};line-height:1.22;margin:0 0 14px;overflow-wrap:anywhere;text-align:${centredHead ? 'center' : 'left'}}
.subhead{font-size:17.5px;line-height:1.55;color:#4b5563;font-weight:600;margin:0 0 16px;text-align:${centredHead ? 'center' : 'left'}}
.subject{font-size:16px;line-height:1.6;margin:0 0 16px;text-align:${centredHead ? 'center' : 'left'}}
.detail{display:flex;gap:10px;flex-wrap:wrap;align-items:center;color:#68707c;font-size:14px;padding-bottom:18px;border-bottom:2px solid ${accentTint(accent, 0.25)};margin-bottom:22px}
.pill{background:#fef3c7;color:#92400e;padding:3px 10px;border-radius:999px;font-weight:700;font-size:12.5px}
.pill.closed{background:#fee2e2;color:#991b1b}
.hero{width:100%;max-height:420px;object-fit:cover;border-radius:14px;margin-bottom:22px}
.dateline{font-weight:700;font-size:16.5px;margin:0 0 14px}
.body{font-family:${bodyFont};font-size:${bodyPx}px;line-height:${typo.lineHeight};overflow-wrap:anywhere}
.body p{margin:0 0 14px;text-align:justify}.body h2{font-family:${headingFont};font-size:${Math.round(bodyPx*1.27)}px;margin:24px 0 10px}
.body h3{font-family:${headingFont};font-size:${Math.round(bodyPx*1.09)}px;margin:20px 0 8px}
.body ul{margin:0 0 14px;padding-left:22px}
.body ol{margin:0 0 14px;padding-left:26px}
.body li{margin-bottom:8px;text-align:justify}
.body li::marker{color:${accent};font-weight:700}
blockquote{margin:22px 0;padding:16px 20px;border-left:4px solid ${accent};background:${accentTint(accent, 0.07)};border-radius:0 14px 14px 0;font-size:17px;line-height:1.65;font-style:italic}
blockquote footer{margin-top:8px;font-size:14.5px;font-style:normal;font-weight:700;color:#4b5563}
.callout{margin:22px 0;padding:14px 18px;border-radius:14px;background:#fffbeb;border:1.5px solid #fde68a;font-size:15.5px;font-weight:700;text-align:${centredHead ? 'center' : 'left'}}
.callout.closed{background:#fef2f2;border-color:#fecaca}
.about{margin-top:26px}.about h2{font-size:17px;margin:0 0 8px}
.about p{margin:0;font-size:15px;line-height:1.7;color:#4b5563;white-space:pre-line;text-align:justify}
.contact{margin-top:24px;padding:14px 18px;border-radius:14px;border:1.5px solid ${accentTint(accent, 0.35)};background:${accentTint(accent, 0.05)};font-size:15px;line-height:1.65}
.endmark{text-align:center;letter-spacing:.4em;color:#68707c;font-weight:700;margin:26px 0 0}
.foot{margin-top:30px}
.foot-row{display:flex;gap:20px;flex-wrap:wrap;justify-content:space-between;align-items:flex-end}
.qr{width:104px;height:104px}.qr svg{width:100%;height:100%;display:block}
.qr-cap{font-size:11.5px;color:#68707c;margin-top:4px;text-align:center;max-width:130px}
.sign{text-align:right;font-weight:700;line-height:1.6;margin-left:auto}
.sign .gap{min-height:34px}
.sign .small{color:#68707c;font-weight:400;font-size:14px}
.lh-foot{border-top:1.5px solid #e7dccb;margin-top:22px;padding-top:10px;text-align:center;color:#68707c;font-size:12.5px;line-height:1.6;white-space:pre-line}
.lh-foot-img{width:100%;max-height:70px;object-fit:contain;margin-top:22px}
.statement-bar{background:#14181d;color:#fff;padding:12px 20px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-size:13.5px;font-weight:700;letter-spacing:.04em;margin-top:30px;border-radius:10px}
.sheet-framed .statement-bar{margin:32px -34px -32px;border-radius:0}
.sb-org{font-weight:400;opacity:.85}
</style>
</head>
<body>
<article class="sheet sheet-${style}">${sheetInner}
</article>
</body>
</html>`;
}

/* ── DOCX: minimal OOXML package, stored (uncompressed) zip ────── */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 filename flag; method 0 = stored
    local.setUint32(14, crc, true);
    local.setUint32(18, f.data.length, true);
    local.setUint32(22, f.data.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, f.data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true); // UTF-8 flag; method 0 = stored
    cen.setUint32(16, crc, true);
    cen.setUint32(20, f.data.length, true);
    cen.setUint32(24, f.data.length, true);
    cen.setUint16(28, name.length, true);
    cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const centralSize = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, c) => s + c.length, 0));
  let pos = 0;
  for (const c of all) { out.set(c, pos); pos += c.length; }
  return out;
}

interface DocxPara {
  segments: { text: string; bold?: boolean; italic?: boolean }[];
  size?: number; // half-points
  align?: 'center' | 'right' | 'both';
  spaceAfter?: number; // twips
  color?: string; // RRGGBB
  underline?: boolean;
  caps?: boolean;
  shading?: string; // RRGGBB paragraph background (banner / date bar)
  heading?: boolean; // use heading font instead of body font
}
let docxFonts = { heading: 'Calibri', body: 'Calibri', cs: 'Noto Sans Devanagari' };
const docxPara = (p: DocxPara) => {
  const runs = p.segments.map((s) => `<w:r><w:rPr>
    <w:rFonts w:ascii="${p.heading ? docxFonts.heading : docxFonts.body}" w:hAnsi="${p.heading ? docxFonts.heading : docxFonts.body}" w:cs="${docxFonts.cs}"/>
    ${s.bold ? '<w:b/><w:bCs/>' : ''}${s.italic ? '<w:i/><w:iCs/>' : ''}
    ${p.underline ? '<w:u w:val="single"/>' : ''}${p.caps ? '<w:caps/>' : ''}
    <w:sz w:val="${p.size ?? 24}"/><w:szCs w:val="${p.size ?? 24}"/>
    ${p.color ? `<w:color w:val="${p.color}"/>` : ''}
  </w:rPr><w:t xml:space="preserve">${esc(s.text)}</w:t></w:r>`).join('');
  return `<w:p><w:pPr>${p.align ? `<w:jc w:val="${p.align}"/>` : ''}
    ${p.shading ? `<w:shd w:val="clear" w:color="auto" w:fill="${p.shading}"/>` : ''}
    <w:spacing w:after="${p.spaceAfter ?? 160}" w:line="340" w:lineRule="auto"/>
  </w:pPr>${runs}</w:p>`;
};

export function buildNoticeDocx(notice: PublicNotice, lang?: string): Uint8Array {
  const text = resolveNoticeText(notice, lang);
  const L = noticeLabels(text.lang);
  const isPress = notice.type === 'press';
  const lh = notice.letterhead && typeof notice.letterhead === 'object' ? notice.letterhead : null;
  const org = lh?.organisation || notice.organisation || '';
  const dateStr = formatNoticeDate(notice.notice_date, text.lang);
  const validTillStr = notice.valid_till ? formatNoticeDate(notice.valid_till, text.lang) : '';
  const signName = notice.signatory_name || lh?.signature_name || lh?.name || '';
  const signDesig = notice.signatory_designation || lh?.designation || '';
  const contactBits = [notice.contact_name, notice.contact_phone, notice.contact_email]
    .filter(Boolean);
  const style = resolveNoticeStyle(notice);
  const typo = resolveNoticeTypography(notice);
  docxFonts = {
    heading: typo.heading.docxHeading, body: typo.preset.docxBody,
    cs: typo.preset.docxCs,
  };
  const accentHex = resolveNoticeAccent(notice).slice(1).toUpperCase();
  const isAdvisory = notice.type === 'advisory';
  const isStatement = notice.type === 'statement';
  const centredHead = style !== 'letterhead-press';
  const heading = noticeHeading(notice.type, text.lang);
  const headingText = style === 'letterhead-press' && text.lang !== 'en'
    ? `${heading} / ${noticeHeading(notice.type, 'en')}`
    : heading;
  const paras: DocxPara[] = [];
  if (style === 'poster-card') {
    /* Accent banner, as shaded paragraphs (DOCX has no card). */
    paras.push({
      segments: [{ text: heading, bold: true }], size: 44, heading: true, align: 'center',
      color: 'FFFFFF', shading: accentHex, caps: true, spaceAfter: 20,
    });
    if (org || notice.category) {
      paras.push({
        segments: [{ text: [org, notice.category].filter(Boolean).join('  ·  '), bold: true }],
        size: 24, align: 'center', color: 'FFFFFF', shading: accentHex, spaceAfter: 240,
      });
    }
  } else {
    const mastheadCentre = style === 'framed' && (isAdvisory || isStatement);
    if (org) {
      paras.push({
        segments: [{ text: org, bold: true }], size: 36, heading: true,
        align: mastheadCentre ? 'center' : undefined,
        color: style === 'bank-classic' || style === 'framed' ? accentHex : undefined,
        spaceAfter: 40,
      });
    }
    const lhLine = [lh?.address, [lh?.phone, lh?.email, lh?.website].filter(Boolean).join('  ·  ')]
      .filter(Boolean).join('\n');
    if (lhLine) {
      lhLine.split('\n').forEach((line) =>
        paras.push({
          segments: [{ text: line }], size: 20,
          align: mastheadCentre ? 'center' : undefined,
          color: '68707C', spaceAfter: 20,
        }));
    }
  }
  const meta = [
    notice.notice_no ? `${L.noticeNo} ${notice.notice_no}` : '',
    notice.outward_no ? `${L.outwardNo} ${notice.outward_no}` : '',
    notice.place ? `${L.place}: ${notice.place}` : '',
    dateStr ? `${L.date}: ${dateStr}` : '',
  ].filter(Boolean).join('    ·    ');
  if (meta) paras.push({ segments: [{ text: meta, bold: true }], size: 22, spaceAfter: 240 });
  const releaseLine = (notice.release_line || '').trim() ||
    (isPress ? L.forImmediateRelease : '');
  if (isPress && releaseLine) {
    paras.push({
      segments: [{ text: releaseLine, bold: true }], size: 22, color: accentHex,
      align: centredHead ? 'center' : undefined, spaceAfter: 60,
    });
  }
  if (style !== 'poster-card') {
    paras.push(centredHead
      ? {
          segments: [{ text: headingText, bold: true }], size: 30, heading: true, align: 'center',
          color: accentHex, underline: true, caps: true, spaceAfter: 60,
        }
      : {
          segments: [{ text: `${headingText}${notice.category ? ` · ${notice.category}` : ''}`, bold: true }],
          size: 22, color: accentHex, caps: true, spaceAfter: 160,
        });
    if (centredHead && notice.category) {
      paras.push({
        segments: [{ text: notice.category, bold: true }], size: 20,
        align: 'center', color: '68707C', caps: true, spaceAfter: 160,
      });
    }
  }
  if (notice.issuing_authority) {
    paras.push({
      segments: [{ text: notice.issuing_authority, bold: true }], size: 24,
      align: centredHead ? 'center' : undefined,
    });
  }
  paras.push({
    segments: [{ text: text.title, bold: true }], heading: true,
    size: centredHead ? 36 : 40, spaceAfter: 200,
    align: centredHead ? 'center' : undefined,
  });
  if (text.subject) {
    paras.push(isPress || style === 'poster-card'
      ? {
          segments: [{ text: text.subject }], size: 28, color: '4B5563',
          spaceAfter: 200, align: centredHead ? 'center' : undefined,
        }
      : {
          segments: [{ text: `${L.subject}: `, bold: true }, { text: text.subject }],
          size: 25, spaceAfter: 200, align: centredHead ? 'center' : undefined,
        });
  }
  if (isPress && (notice.place || dateStr)) {
    paras.push({
      segments: [{ text: `${[notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', ')} —`, bold: true }],
      size: 25,
    });
  }
  const blocks = isAdvisory
    ? numberedNoticeBlocks(text.body)
    : parseNoticeBlocks(text.body).map((block) => ({ block, number: null as number | null }));
  for (const { block, number } of blocks) {
    if (block.type === 'h2') paras.push({ segments: block.segments.map((s) => ({ ...s, bold: true })), size: 32, heading: true, spaceAfter: 120 });
    else if (block.type === 'h3') paras.push({ segments: block.segments.map((s) => ({ ...s, bold: true })), size: 28, heading: true, spaceAfter: 100 });
    else if (number !== null) paras.push({ segments: [{ text: `${number}.  `, bold: true }, ...block.segments], size: 25, align: 'both' });
    else if (block.type === 'li') paras.push({ segments: [{ text: '•  ' }, ...block.segments], size: 25, align: 'both' });
    else paras.push({ segments: block.segments, size: 25, align: 'both' });
  }
  if (notice.quote) {
    paras.push({ segments: [{ text: `“${notice.quote}”`, italic: true }], size: 27, spaceAfter: 60 });
    if (notice.quote_by) paras.push({ segments: [{ text: `— ${notice.quote_by}`, bold: true }], size: 24 });
  }
  if (!isPress && validTillStr) {
    paras.push({
      segments: [{ text: noticeExpired(notice.valid_till) ? L.closed : `${L.validTill}: ${validTillStr}`, bold: true }],
      size: 25, align: centredHead ? 'center' : undefined,
    });
  }
  if (isPress && notice.boilerplate) {
    paras.push({ segments: [{ text: `${L.about}${org ? ` ${org}` : ''}`, bold: true }], size: 27, spaceAfter: 80 });
    paras.push({ segments: [{ text: notice.boilerplate }], size: 23, color: '4B5563', align: 'both' });
  }
  if (contactBits.length) {
    paras.push({
      segments: [
        { text: `${isPress ? L.mediaContact : L.contact}: `, bold: true },
        { text: contactBits.join('  ·  ') },
      ],
      size: 24,
    });
  }
  if (isPress) paras.push({ segments: [{ text: '###', bold: true }], align: 'center', color: '68707C' });
  if (signName) {
    paras.push({ segments: [{ text: '' }], spaceAfter: 480 });
    paras.push({ segments: [{ text: signName, bold: true }], align: 'right', spaceAfter: 20 });
    if (signDesig) paras.push({ segments: [{ text: signDesig }], align: 'right', size: 23, color: '68707C', spaceAfter: 20 });
    if (org) paras.push({ segments: [{ text: org }], align: 'right', size: 23, color: '68707C', spaceAfter: 20 });
    paras.push({ segments: [{ text: `(${L.authorisedSignatory})` }], align: 'right', size: 21, color: '68707C' });
  }
  if (lh?.footer_text) {
    paras.push({ segments: [{ text: lh.footer_text }], size: 20, align: 'center', color: '68707C' });
  }
  if (isStatement && (dateStr || notice.place)) {
    paras.push({
      segments: [{
        text: [notice.place, dateStr, org].filter(Boolean).join('   ·   '), bold: true,
      }],
      size: 22, align: 'center', color: 'FFFFFF', shading: '14181D', spaceAfter: 0,
    });
  }
  /* Framed design → ruled page border in the accent colour. */
  const pageBorders = style === 'framed'
    ? `<w:pgBorders w:offsetFrom="page">${['top', 'left', 'bottom', 'right']
        .map((side) => `<w:${side} w:val="double" w:sz="12" w:space="24" w:color="${accentHex}"/>`)
        .join('')}</w:pgBorders>`
    : '';

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${paras.map(docxPara).join('')}
<w:sectPr>${pageBorders}<w:pgSz w:w="11906" w:h="16838"/>
<w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020"/>
</w:sectPr></w:body></w:document>`;
  const enc = new TextEncoder();
  return zipStore([
    {
      name: '[Content_Types].xml',
      data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`),
    },
    {
      name: '_rels/.rels',
      data: enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`),
    },
    { name: 'word/document.xml', data: enc.encode(document) },
  ]);
}

/* ── Poster (1080×1350, WhatsApp/Instagram portrait) ───────────── */
function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line && (line.length + 1 + word.length) > maxChars) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/…?$/, '')}…`;
  }
  return lines;
}

export function buildNoticePosterSvg(
  notice: PublicNotice, lang?: string, qrUrl?: string,
): string {
  const text = resolveNoticeText(notice, lang);
  const L = noticeLabels(text.lang);
  const accent = resolveNoticeAccent(notice);
  const isAdvisory = notice.type === 'advisory';
  const org = notice.letterhead?.organisation || notice.organisation || '';
  const website = notice.letterhead?.website || '';
  const dateStr = formatNoticeDate(notice.notice_date, text.lang);
  const validTillStr = notice.valid_till ? formatNoticeDate(notice.valid_till, text.lang) : '';
  const heading = noticeHeading(notice.type, text.lang);
  const typo = resolveNoticeTypography(notice);
  const font = typo.preset.bodyStack.replace(/"/g, "'");
  const headingFont = typo.heading.headingStack.replace(/"/g, "'");
  const titleLines = wrapText(text.title, 27, 3);
  const subjectLines = text.subject ? wrapText(text.subject, 44, 2) : [];
  const facts = [
    notice.notice_no ? `${L.noticeNo} ${notice.notice_no}` : '',
    dateStr ? `${L.date}: ${dateStr}` : '',
    notice.place ? `${L.place}: ${notice.place}` : '',
    validTillStr ? `${L.validTill}: ${validTillStr}` : '',
    notice.contact_phone ? `${L.contact}: ${notice.contact_phone}` : '',
    website,
  ].filter(Boolean).slice(0, 5);
  /* Content budget inside the white card (y 226–1302): title,
     subject and facts are fixed-ish, the body excerpt takes what
     is left so the fixed canvas never overflows. */
  const yAfterHead = 316 + titleLines.length * 68 + subjectLines.length * 46 + 54;
  const factsEst = facts.length * 46 + 36;
  const bodyMax = Math.max(3, Math.min(8,
    Math.floor((1130 - yAfterHead - factsEst) / 46)));
  let bodyLines: string[];
  if (isAdvisory) {
    bodyLines = [];
    for (const { block, number } of numberedNoticeBlocks(text.body)) {
      if (number === null) continue;
      const point = block.segments.map((s) => s.text).join('');
      wrapText(point, 44, 2).forEach((l, i) =>
        bodyLines.push(i === 0 ? `${number}.  ${l}` : `     ${l}`));
      if (bodyLines.length >= bodyMax) break;
    }
    bodyLines = bodyLines.slice(0, bodyMax);
  } else {
    const plain = parseNoticeBlocks(text.body)
      .map((b) => b.segments.map((s) => s.text).join('')).join(' ');
    bodyLines = wrapText(plain, 48, bodyMax);
  }
  let qrGroup = '';
  if (qrUrl) {
    try {
      const m = qrMatrix(qrUrl);
      const n = m.length;
      const cell = 6;
      const size = (n + 8) * cell;
      let d = '';
      m.forEach((row, y) => row.forEach((c, x) => {
        if (c) d += `M${(x + 4) * cell},${(y + 4) * cell}h${cell}v${cell}h-${cell}z`;
      }));
      qrGroup = `<g transform="translate(${1032 - 28 - size},${1302 - 28 - size})">
        <rect width="${size}" height="${size}" rx="16" fill="#ffffff" stroke="#e7dccb"/>
        <path d="${d}" fill="#1c1917"/></g>`;
    } catch { qrGroup = ''; }
  }
  let y = 316;
  const parts: string[] = [];
  const textEl = (
    content: string, size: number, weight: number, fill: string, dy: number,
    fam: string = font,
  ) => {
    y += dy;
    parts.push(`<text x="96" y="${y}" font-family="${fam}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(content)}</text>`);
  };
  titleLines.forEach((l) => textEl(l, 58, typo.headingWeight, '#27303a', 68, headingFont));
  subjectLines.forEach((l) => textEl(l, 34, 600, '#4b5563', 46));
  y += 30;
  parts.push(`<rect x="96" y="${y}" width="180" height="8" rx="4" fill="${accent}"/>`);
  y += 24;
  bodyLines.forEach((l) => textEl(l, 32, 400, '#374151', 46));
  y += 40;
  facts.forEach((f) =>
    wrapText(f, 40, 1).forEach((l) => textEl(l, 31, 700, '#27303a', 46)));
  const bannerSub = [org, notice.category].filter(Boolean).join('  ·  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
<rect width="1080" height="1350" fill="${accentTint(accent, 0.10)}"/>
<rect x="48" y="48" width="984" height="150" rx="24" fill="${accent}"/>
<text x="96" y="122" font-family="${headingFont}" font-size="54" font-weight="${typo.headingWeight}" letter-spacing="3" fill="#ffffff">${esc(heading.toUpperCase())}</text>
${bannerSub ? `<text x="96" y="166" font-family="${font}" font-size="29" font-weight="600" fill="#ffffff" opacity="0.92">${esc(wrapText(bannerSub, 52, 1)[0] || '')}</text>` : ''}
<rect x="48" y="226" width="984" height="1076" rx="32" fill="#ffffff"/>
${parts.join('\n')}
<text x="96" y="1252" font-family="${font}" font-size="26" font-weight="700" fill="#8a7a68">Swalekhani · Letters that get answers</text>
${qrGroup}
</svg>`;
}

/** Font files to embed for a notice's typography (poster PNG:
 *  an <img> SVG cannot see page @font-face, so the chosen faces
 *  travel inside the SVG as data URIs). */
const POSTER_FONT_FILES: Record<string, [string, number][]> = {
  'bank-sans': [['Poppins-Bold.ttf', 700], ['Poppins-SemiBold.ttf', 600], ['NotoSans-Regular.ttf', 400], ['NotoSans-Bold.ttf', 700], ['NotoSansDevanagari-Regular.ttf', 400], ['NotoSansDevanagari-Bold.ttf', 700]],
  'official-serif': [['SourceSerif4-Regular.ttf', 400], ['SourceSerif4-Bold.ttf', 700], ['NotoSerifDevanagari-Regular.ttf', 400], ['NotoSerifDevanagari-Bold.ttf', 700]],
  'classic-times': [['LiberationSerif-Regular.ttf', 400], ['LiberationSerif-Bold.ttf', 700], ['TiroDevanagariMarathi-Regular.ttf', 400], ['NotoSerifDevanagari-Bold.ttf', 700]],
  newspaper: [['Martel-Regular.ttf', 400], ['Martel-Bold.ttf', 700]],
  'hind-official': [['Hind-Regular.ttf', 400], ['Hind-SemiBold.ttf', 600], ['Hind-Bold.ttf', 700]],
  'mukta-modern': [['Mukta-Regular.ttf', 400], ['Mukta-SemiBold.ttf', 600], ['Mukta-Bold.ttf', 700]],
  'poster-display': [['Baloo2-Bold.ttf', 700], ['Baloo2-SemiBold.ttf', 600], ['Mukta-Regular.ttf', 400], ['Mukta-Bold.ttf', 700]],
  'rajdhani-head': [['Rajdhani-Bold.ttf', 700], ['Rajdhani-SemiBold.ttf', 600], ['Hind-Regular.ttf', 400], ['Hind-Bold.ttf', 700]],
};
const FONT_FAMILY_OF_FILE: Record<string, string> = {
  'Poppins-Bold.ttf': 'Poppins', 'Poppins-SemiBold.ttf': 'Poppins',
  'NotoSans-Regular.ttf': 'Noto Sans', 'NotoSans-Bold.ttf': 'Noto Sans',
  'NotoSansDevanagari-Regular.ttf': 'Noto Sans Devanagari',
  'NotoSansDevanagari-Bold.ttf': 'Noto Sans Devanagari',
  'SourceSerif4-Regular.ttf': 'Source Serif 4', 'SourceSerif4-Bold.ttf': 'Source Serif 4',
  'NotoSerifDevanagari-Regular.ttf': 'Noto Serif Devanagari',
  'NotoSerifDevanagari-Bold.ttf': 'Noto Serif Devanagari',
  'LiberationSerif-Regular.ttf': 'Liberation Serif', 'LiberationSerif-Bold.ttf': 'Liberation Serif',
  'TiroDevanagariMarathi-Regular.ttf': 'Tiro Devanagari Marathi',
  'Martel-Regular.ttf': 'Martel', 'Martel-Bold.ttf': 'Martel',
  'Hind-Regular.ttf': 'Hind', 'Hind-SemiBold.ttf': 'Hind', 'Hind-Bold.ttf': 'Hind',
  'Mukta-Regular.ttf': 'Mukta', 'Mukta-SemiBold.ttf': 'Mukta', 'Mukta-Bold.ttf': 'Mukta',
  'Baloo2-Bold.ttf': 'Baloo 2', 'Baloo2-SemiBold.ttf': 'Baloo 2',
  'Rajdhani-Bold.ttf': 'Rajdhani', 'Rajdhani-SemiBold.ttf': 'Rajdhani',
};

export async function embedNoticePosterFonts(
  svg: string, notice: PublicNotice,
): Promise<string> {
  const typo = resolveNoticeTypography(notice);
  const wanted = new Map<string, number>();
  for (const id of [typo.preset.id, typo.heading.id]) {
    for (const [file, weight] of POSTER_FONT_FILES[id] ?? []) {
      wanted.set(file, weight);
    }
  }
  const faces: string[] = [];
  await Promise.all([...wanted.entries()].map(async ([file, weight]) => {
    try {
      const res = await fetch(`/fonts/${file}`);
      if (!res.ok) return;
      const buf = new Uint8Array(await res.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      }
      faces.push(
        `@font-face{font-family:'${FONT_FAMILY_OF_FILE[file]}';` +
        `src:url(data:font/ttf;base64,${btoa(bin)}) format('truetype');` +
        `font-weight:${weight};}`);
    } catch { /* poster still renders with fallback */ }
  }));
  if (!faces.length) return svg;
  return svg.replace(/(<svg[^>]*>)/, `$1<style>${faces.join('')}</style>`);
}

/** Rasterise an SVG string to PNG in the browser. */
export async function svgToPngBlob(svg: string, width: number, height: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not render image.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not available.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create PNG.'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function qrPngBlob(url: string, size = 720): Promise<Blob> {
  return svgToPngBlob(qrSvg(url), size, size);
}
