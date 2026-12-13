/** Server-side one-recipient letter PDF for email attachment.
 *  Uses pdfkit with bundled Liberation Serif + Noto Devanagari
 *  fallback so ₹ and Devanagari render. */
import path from 'path';
import type { LetterProfile } from './server';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit');

export function letterPdfBuffer(
  subject: string,
  body: string,
  profile?: LetterProfile | null
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const fonts = path.join(process.cwd(), 'public', 'fonts');
    const doc = new PDFDocument({ size: 'A4', margins: { top: 52, bottom: 52, left: 56, right: 56 } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    try {
      doc.registerFont('Serif', path.join(fonts, 'LiberationSerif-Regular.ttf'));
      doc.registerFont('Serif-Bold', path.join(fonts, 'LiberationSerif-Bold.ttf'));
      doc.registerFont('Deva', path.join(fonts, 'NotoSansDevanagari-Regular.ttf'));
    } catch {
      /* fall back to built-in fonts */
    }
    const hasDeva = /[\u0900-\u097F₹]/.test(body + subject);
    const bodyFont = hasDeva ? 'Deva' : 'Serif';

    if (profile?.logo_url?.startsWith('data:image')) {
      try {
        const img = Buffer.from(profile.logo_url.split(',')[1] || '', 'base64');
        doc.image(img, { fit: [120, 56], align: 'center' });
        doc.moveDown(0.4);
      } catch { /* logo optional */ }
    }
    if (profile?.organisation) {
      doc.font('Serif-Bold').fontSize(17).fillColor('#7c2d12')
        .text(profile.organisation, { align: 'center' });
    }
    if (profile?.header_text) {
      doc.font(bodyFont).fontSize(10).fillColor('#57534e')
        .text(profile.header_text, { align: 'center' });
    }
    const contact = profile
      ? [profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')
      : '';
    if (contact) {
      doc.font(bodyFont).fontSize(10).fillColor('#57534e').text(contact, { align: 'center' });
    }
    doc.moveDown(0.5);
    const left = doc.page.margins.left;
    const right = doc.page.width - doc.page.margins.right;
    doc.strokeColor('#ea580c').lineWidth(2.2).moveTo(left, doc.y).lineTo(right, doc.y).stroke();
    doc.strokeColor('#fdba74').lineWidth(0.7).moveTo(left, doc.y + 3).lineTo(right, doc.y + 3).stroke();
    doc.moveDown(1);
    doc.font(bodyFont).fontSize(11).fillColor('#44403c')
      .text(
        `Date: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`,
        { align: 'right' }
      );
    doc.moveDown(0.8);
    if (subject) {
      doc.font('Serif-Bold').fontSize(12).fillColor('#1c1917')
        .text(`Subject: ${subject}`, { underline: true });
      doc.moveDown(0.8);
    }
    doc.font(bodyFont).fontSize(11.8).fillColor('#1c1917');
    for (const para of body.split(/\n{2,}/).filter((p) => p.trim())) {
      doc.text(para.trim(), { align: para.length < 60 ? 'left' : 'justify', lineGap: 4 });
      doc.moveDown(0.7);
    }
    if (profile?.footer_text) {
      doc.moveDown(1.5);
      doc.strokeColor('#e7e5e4').lineWidth(0.7).moveTo(left, doc.y).lineTo(right, doc.y).stroke();
      doc.moveDown(0.4);
      doc.font(bodyFont).fontSize(9).fillColor('#78716c')
        .text(profile.footer_text, { align: 'center' });
    }
    doc.end();
  });
}
