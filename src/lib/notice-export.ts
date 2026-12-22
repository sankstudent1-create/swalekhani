/** Notice / press-release exports: standalone HTML (also the print
 *  window), DOCX (hand-built OOXML zip — no docx library in deps),
 *  poster SVG/PNG and QR PNG. PDF lives in lib/dashboard/notice-pdf.
 *  All renderers take the same PublicNotice + language and apply
 *  the same structure as components/notices/NoticeSheet. */
import {
  formatNoticeDate, noticeBodyHtml, noticeExpired, noticeLabels,
  parseNoticeBlocks, resolveNoticeText,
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
  const isPress = notice.type === 'press';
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
  const metaLeft = [
    notice.notice_no ? `${L.noticeNo} ${notice.notice_no}` : '',
    notice.outward_no ? `${L.outwardNo} ${notice.outward_no}` : '',
  ].filter(Boolean).join('   ·   ');
  const metaRight = [
    notice.place ? `${L.place}: ${notice.place}` : '',
    dateStr ? `${L.date}: ${dateStr}` : '',
  ].filter(Boolean).join('   ·   ');
  let qr = '';
  if (qrUrl) { try { qr = qrSvg(qrUrl); } catch { qr = ''; } }

  const header = lh?.header_image_url
    ? `<img class="lh-img" src="${esc(lh.header_image_url)}" alt="">`
    : `<div class="lh-row">
        ${lh?.logo_url ? `<img class="lh-logo" src="${esc(lh.logo_url)}" alt="">` : ''}
        <div>
          ${org ? `<div class="lh-org">${esc(org)}</div>` : ''}
          ${lh?.address ? `<div class="lh-line pre">${esc(lh.address)}</div>` : ''}
          ${(lh?.phone || lh?.email) ? `<div class="lh-line">${esc([lh?.phone, lh?.email].filter(Boolean).join('  ·  '))}</div>` : ''}
          ${lh?.header_text ? `<div class="lh-line pre">${esc(lh.header_text)}</div>` : ''}
        </div>
      </div>`;

  return `<!doctype html>
<html lang="${esc(text.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(text.title)} — ${esc(isPress ? L.press : L.notice)}</title>
<style>
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{margin:0;background:#faf6ef;color:#27303a;font-family:Poppins,'Noto Sans Devanagari','Nirmala UI',Mangal,system-ui,sans-serif}
.sheet{max-width:860px;margin:24px auto;background:#fff;border:1px solid #eee1cf;border-radius:20px;padding:clamp(22px,5vw,44px)}
@media print{body{background:#fff}.sheet{border:none;border-radius:0;margin:0;padding:0;max-width:none}}
.lh{border-bottom:3px double #d8c3a5;padding-bottom:16px;margin-bottom:22px}
.lh-row{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.lh-logo{width:72px;height:72px;object-fit:contain}
.lh-img{width:100%;max-height:130px;object-fit:contain}
.lh-org{font-size:clamp(20px,4vw,27px);font-weight:800;line-height:1.2}
.lh-line{color:#68707c;font-size:13.5px;line-height:1.55}
.pre{white-space:pre-line}
.meta{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:14px;font-size:13.5px;font-weight:700;color:#4b5563}
.kicker{letter-spacing:${['hi','mr'].includes(text.lang) ? '.02em' : '.22em'};font-size:12px;font-weight:800;color:#b3541e;text-transform:uppercase;margin-bottom:12px}
.release{letter-spacing:${['hi','mr'].includes(text.lang) ? '.02em' : '.22em'};font-size:12.5px;font-weight:800;color:#b3541e;text-transform:uppercase;margin-bottom:12px}
.authority{font-size:14px;font-weight:700;color:#4b5563;margin-bottom:8px}
h1{font-size:clamp(26px,5vw,38px);line-height:1.2;margin:0 0 14px;overflow-wrap:anywhere}
.subhead{font-size:18px;line-height:1.55;color:#4b5563;font-weight:600;margin:0 0 16px}
.subject{font-size:16px;line-height:1.6;margin:0 0 16px}
.detail{display:flex;gap:10px;flex-wrap:wrap;align-items:center;color:#68707c;font-size:14px;padding-bottom:18px;border-bottom:2px solid #f3e7d3;margin-bottom:22px}
.pill{background:#fef3c7;color:#92400e;padding:3px 10px;border-radius:999px;font-weight:700;font-size:12.5px}
.pill.closed{background:#fee2e2;color:#991b1b}
.hero{width:100%;max-height:420px;object-fit:cover;border-radius:14px;margin-bottom:22px}
.dateline{font-weight:700;font-size:16.5px;margin:0 0 14px}
.body{font-size:16.5px;line-height:1.78;overflow-wrap:anywhere}
.body p{margin:0 0 14px}.body h2{font-size:21px;margin:24px 0 10px}
.body h3{font-size:18px;margin:20px 0 8px}
.body ul{margin:0 0 14px;padding-left:22px}.body li{margin-bottom:6px}
blockquote{margin:22px 0;padding:16px 20px;border-left:4px solid #b3541e;background:#fff8f0;border-radius:0 14px 14px 0;font-size:17px;line-height:1.65;font-style:italic}
blockquote footer{margin-top:8px;font-size:14.5px;font-style:normal;font-weight:700;color:#4b5563}
.callout{margin:22px 0;padding:14px 18px;border-radius:14px;background:#fffbeb;border:1.5px solid #fde68a;font-size:15.5px;font-weight:700}
.callout.closed{background:#fef2f2;border-color:#fecaca}
.about{margin-top:26px}.about h2{font-size:17px;margin:0 0 8px}
.about p{margin:0;font-size:15px;line-height:1.7;color:#4b5563;white-space:pre-line}
.contact{margin-top:24px;padding:14px 18px;border-radius:14px;border:1.5px solid #e7dccb;background:#fffdf8;font-size:15px;line-height:1.65}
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
</style>
</head>
<body>
<article class="sheet">
  <header class="lh">${header}
    ${(metaLeft || metaRight) ? `<div class="meta"><span>${esc(metaLeft)}</span><span>${esc(metaRight)}</span></div>` : ''}
  </header>
  ${isPress && releaseLine ? `<div class="release">${esc(releaseLine)}</div>` : ''}
  <div class="kicker">${esc(isPress ? L.press : L.notice)} · ${esc(notice.category)}</div>
  ${notice.issuing_authority ? `<div class="authority">${esc(notice.issuing_authority)}</div>` : ''}
  <h1>${esc(text.title)}</h1>
  ${text.subject ? (isPress
    ? `<p class="subhead">${esc(text.subject)}</p>`
    : `<p class="subject"><strong>${esc(L.subject)}:</strong> ${esc(text.subject)}</p>`) : ''}
  <div class="detail">
    ${org ? `<strong style="color:#27303a">${esc(org)}</strong>` : ''}
    ${dateStr ? `<span>${esc(dateStr)}</span>` : ''}
    ${notice.place ? `<span>${esc(notice.place)}</span>` : ''}
    ${validTillStr ? `<span class="pill${expired ? ' closed' : ''}">${esc(expired ? L.closed : `${L.validTill}: ${validTillStr}`)}</span>` : ''}
  </div>
  ${notice.image_url ? `<img class="hero" src="${esc(notice.image_url)}" alt="">` : ''}
  ${isPress && (notice.place || dateStr) ? `<p class="dateline">${esc([notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', '))} —</p>` : ''}
  <div class="body">${noticeBodyHtml(text.body)}</div>
  ${notice.quote ? `<blockquote>“${esc(notice.quote)}”${notice.quote_by ? `<footer>— ${esc(notice.quote_by)}</footer>` : ''}</blockquote>` : ''}
  ${!isPress && validTillStr ? `<div class="callout${expired ? ' closed' : ''}">${esc(expired ? L.closed : `${L.validTill}: ${validTillStr}`)}</div>` : ''}
  ${isPress && notice.boilerplate ? `<section class="about"><h2>${esc(L.about)}${org ? ` ${esc(org)}` : ''}</h2><p>${esc(notice.boilerplate)}</p></section>` : ''}
  ${contactBits.length ? `<div class="contact"><strong>${esc(isPress ? L.mediaContact : L.contact)}:</strong> ${esc(contactBits.join('  ·  '))}</div>` : ''}
  ${isPress ? '<div class="endmark">###</div>' : ''}
  <footer class="foot">
    <div class="foot-row">
      ${qr ? `<div><div class="qr">${qr}</div><div class="qr-cap">Scan to open this ${isPress ? 'release' : 'notice'}</div></div>` : '<span></span>'}
      ${signName ? `<div class="sign"><div class="gap"></div><div>${esc(signName)}</div>${signDesig ? `<div class="small">${esc(signDesig)}</div>` : ''}${org ? `<div class="small">${esc(org)}</div>` : ''}<div class="small">(${esc(L.authorisedSignatory)})</div></div>` : ''}
    </div>
    ${lh?.footer_image_url
      ? `<img class="lh-foot-img" src="${esc(lh.footer_image_url)}" alt="">`
      : lh?.footer_text ? `<div class="lh-foot">${esc(lh.footer_text)}</div>` : ''}
  </footer>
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
  color?: string;
}
const docxPara = (p: DocxPara) => {
  const runs = p.segments.map((s) => `<w:r><w:rPr>
    <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Noto Sans Devanagari"/>
    ${s.bold ? '<w:b/><w:bCs/>' : ''}${s.italic ? '<w:i/><w:iCs/>' : ''}
    <w:sz w:val="${p.size ?? 24}"/><w:szCs w:val="${p.size ?? 24}"/>
    ${p.color ? `<w:color w:val="${p.color}"/>` : ''}
  </w:rPr><w:t xml:space="preserve">${esc(s.text)}</w:t></w:r>`).join('');
  return `<w:p><w:pPr>${p.align ? `<w:jc w:val="${p.align}"/>` : ''}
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
  const paras: DocxPara[] = [];
  if (org) paras.push({ segments: [{ text: org, bold: true }], size: 36, align: 'center', spaceAfter: 40 });
  const lhLine = [lh?.address, [lh?.phone, lh?.email].filter(Boolean).join('  ·  ')]
    .filter(Boolean).join('\n');
  if (lhLine) {
    lhLine.split('\n').forEach((line) =>
      paras.push({ segments: [{ text: line }], size: 20, align: 'center', color: '68707C', spaceAfter: 20 }));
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
    paras.push({ segments: [{ text: releaseLine, bold: true }], size: 22, color: 'B3541E', spaceAfter: 60 });
  }
  paras.push({
    segments: [{ text: `${isPress ? L.press : L.notice} · ${notice.category}`, bold: true }],
    size: 22, color: 'B3541E', spaceAfter: 160,
  });
  if (notice.issuing_authority) {
    paras.push({ segments: [{ text: notice.issuing_authority, bold: true }], size: 24 });
  }
  paras.push({ segments: [{ text: text.title, bold: true }], size: 40, spaceAfter: 200 });
  if (text.subject) {
    paras.push(isPress
      ? { segments: [{ text: text.subject }], size: 28, color: '4B5563', spaceAfter: 200 }
      : {
          segments: [{ text: `${L.subject}: `, bold: true }, { text: text.subject }],
          size: 25, spaceAfter: 200,
        });
  }
  if (isPress && (notice.place || dateStr)) {
    paras.push({
      segments: [{ text: `${[notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', ')} —`, bold: true }],
      size: 25,
    });
  }
  for (const block of parseNoticeBlocks(text.body)) {
    if (block.type === 'h2') paras.push({ segments: block.segments.map((s) => ({ ...s, bold: true })), size: 32, spaceAfter: 120 });
    else if (block.type === 'h3') paras.push({ segments: block.segments.map((s) => ({ ...s, bold: true })), size: 28, spaceAfter: 100 });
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
      size: 25,
    });
  }
  if (isPress && notice.boilerplate) {
    paras.push({ segments: [{ text: `${L.about}${org ? ` ${org}` : ''}`, bold: true }], size: 27, spaceAfter: 80 });
    paras.push({ segments: [{ text: notice.boilerplate }], size: 23, color: '4B5563' });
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

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${paras.map(docxPara).join('')}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>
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
  const isPress = notice.type === 'press';
  const org = notice.letterhead?.organisation || notice.organisation || '';
  const dateStr = formatNoticeDate(notice.notice_date, text.lang);
  const validTillStr = notice.valid_till ? formatNoticeDate(notice.valid_till, text.lang) : '';
  const font = "Poppins,'Noto Sans Devanagari','Nirmala UI',sans-serif";
  const titleLines = wrapText(text.title, 24, 4);
  const subjectLines = text.subject ? wrapText(text.subject, 42, 2) : [];
  const plain = parseNoticeBlocks(text.body)
    .map((b) => b.segments.map((s) => s.text).join('')).join(' ');
  // Keep the fixed 1080x1350 canvas from overflowing when the
  // title/subject run long: shrink the body excerpt to fit.
  const estBeforeBody = 120 + (org ? 96 : 0) + 64 + 18 +
    titleLines.length * 76 + subjectLines.length * 50 + 26 + 38;
  const bodyMax = Math.max(3, Math.min(7,
    Math.floor((1010 - estBeforeBody) / 48)));
  const bodyLines = wrapText(plain, 46, bodyMax);
  const facts = [
    notice.notice_no ? `${L.noticeNo} ${notice.notice_no}` : '',
    dateStr ? `${L.date}: ${dateStr}` : '',
    notice.place ? `${L.place}: ${notice.place}` : '',
    validTillStr ? `${L.validTill}: ${validTillStr}` : '',
    notice.contact_phone ? `${L.contact}: ${notice.contact_phone}` : '',
  ].filter(Boolean);
  let qrGroup = '';
  if (qrUrl) {
    try {
      const m = qrMatrix(qrUrl);
      const n = m.length;
      const cell = 7;
      const size = (n + 8) * cell;
      let d = '';
      m.forEach((row, y) => row.forEach((c, x) => {
        if (c) d += `M${(x + 4) * cell},${(y + 4) * cell}h${cell}v${cell}h-${cell}z`;
      }));
      qrGroup = `<g transform="translate(${1080 - 72 - size},${1350 - 72 - size})">
        <rect width="${size}" height="${size}" rx="18" fill="#ffffff"/>
        <path d="${d}" fill="#1c1917"/></g>`;
    } catch { qrGroup = ''; }
  }
  let y = 120;
  const parts: string[] = [];
  const textEl = (
    content: string, size: number, weight: number, fill: string,
    dy: number, spacing = 0,
  ) => {
    y += dy;
    parts.push(`<text x="72" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}"${spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(content)}</text>`);
  };
  if (org) wrapText(org, 34, 2).forEach((l) => textEl(l, 40, 800, '#7c2d12', 48));
  textEl(`${(isPress ? L.press : L.notice).toUpperCase()} · ${notice.category.toUpperCase()}`,
    27, 800, '#b3541e', 64, 4);
  y += 18;
  titleLines.forEach((l) => textEl(l, 64, 800, '#27303a', 76));
  subjectLines.forEach((l) => textEl(l, 36, 600, '#4b5563', 50));
  y += 26;
  parts.push(`<rect x="72" y="${y}" width="180" height="8" rx="4" fill="#e86a17"/>`);
  y += 30;
  bodyLines.forEach((l) => textEl(l, 33, 400, '#374151', 48));
  y += 44;
  facts.slice(0, 5).forEach((f) =>
    wrapText(f, 34, 2).forEach((l) => textEl(l, 32, 700, '#27303a', 48)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
<rect width="1080" height="1350" fill="#fffaf2"/>
<rect width="1080" height="26" fill="#e86a17"/>
${parts.join('\n')}
<text x="72" y="${1350 - 72}" font-family="${font}" font-size="27" font-weight="700" fill="#8a7a68">Swalekhani · Letters that get answers</text>
${qrGroup}
</svg>`;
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
