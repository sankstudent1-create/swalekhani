/** Direct-rendered A4 PDF for a public notice / press release
 *  (@react-pdf/renderer, vector text — not a printed web page).
 *  Same structure as components/notices/NoticeSheet. Fonts follow
 *  the report-pdf / campaign-pdf pattern: Poppins for Latin,
 *  Noto Sans Devanagari for Marathi/Hindi, Noto script fonts for
 *  the other notice languages — all from public/fonts. */
import React from 'react';
import {
  Document, Page, Text, View, Image, Svg, Rect, StyleSheet, Font, pdf,
} from '@react-pdf/renderer';
import {
  formatNoticeDate, noticeExpired, noticeLabels, parseNoticeBlocks,
  resolveNoticeText, type PublicNotice,
} from '../notices';
import { qrMatrix } from '../qr';
import { downloadBlob, noticeFileBase } from '../notice-export';

const FONT_BASE =
  typeof window !== 'undefined'
    ? `${window.location.origin}/fonts`
    : typeof process !== 'undefined' && typeof process.cwd === 'function'
      ? `${process.cwd()}/public/fonts`
      : '/fonts';

let fontsRegistered = false;
function registerNoticePdfFonts() {
  if (fontsRegistered) return;
  fontsRegistered = true;
  const reg = (family: string, regular: string, bold: string, semibold?: string) => {
    // No italic files in public/fonts: register the upright file as
    // the italic face so quotes/*italic* render instead of throwing.
    Font.register({
      family,
      fonts: [
        { src: `${FONT_BASE}/${regular}`, fontWeight: 400 },
        { src: `${FONT_BASE}/${regular}`, fontWeight: 400, fontStyle: 'italic' },
        ...(semibold ? [
          { src: `${FONT_BASE}/${semibold}`, fontWeight: 600 },
          { src: `${FONT_BASE}/${semibold}`, fontWeight: 600, fontStyle: 'italic' as const },
        ] : []),
        { src: `${FONT_BASE}/${bold}`, fontWeight: 700 },
        { src: `${FONT_BASE}/${bold}`, fontWeight: 700, fontStyle: 'italic' },
      ],
    });
  };
  reg('NoticePoppins', 'Poppins-Regular.ttf', 'Poppins-Bold.ttf', 'Poppins-SemiBold.ttf');
  reg('NoticeDeva', 'NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari-Bold.ttf',
    'NotoSansDevanagari-SemiBold.ttf');
  reg('NoticeBengali', 'NotoSansBengali-Regular.ttf', 'NotoSansBengali-Bold.ttf');
  reg('NoticeGujarati', 'NotoSansGujarati-Regular.ttf', 'NotoSansGujarati-Bold.ttf');
  reg('NoticeTamil', 'NotoSansTamil-Regular.ttf', 'NotoSansTamil-Bold.ttf');
  reg('NoticeTelugu', 'NotoSansTelugu-Regular.ttf', 'NotoSansTelugu-Bold.ttf');
  reg('NoticeKannada', 'NotoSansKannada-Regular.ttf', 'NotoSansKannada-Bold.ttf');
  reg('NoticeMalayalam', 'NotoSansMalayalam-Regular.ttf', 'NotoSansMalayalam-Bold.ttf');
  reg('NoticeGurmukhi', 'NotoSansGurmukhi-Regular.ttf', 'NotoSansGurmukhi-Bold.ttf');
}

const SCRIPT_FONT: Record<string, string> = {
  hi: 'NoticeDeva', mr: 'NoticeDeva', bn: 'NoticeBengali',
  gu: 'NoticeGujarati', ta: 'NoticeTamil', te: 'NoticeTelugu',
  kn: 'NoticeKannada', ml: 'NoticeMalayalam', pa: 'NoticeGurmukhi',
};

const s = StyleSheet.create({
  page: {
    paddingTop: 40, paddingBottom: 52, paddingHorizontal: 44,
    fontSize: 11.5, lineHeight: 1.65, color: '#27303a',
  },
  lhRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  lhLogo: { width: 54, height: 54, objectFit: 'contain' },
  lhOrg: { fontSize: 19, fontWeight: 700, lineHeight: 1.25 },
  lhLine: { fontSize: 9.5, color: '#68707c', lineHeight: 1.5 },
  lhImg: { width: '100%', height: 84, objectFit: 'contain' },
  ruleDouble: { borderBottom: '2.4pt solid #d8c3a5', marginTop: 12 },
  ruleThin: { borderBottom: '0.7pt solid #e7dccb', marginTop: 2.2, marginBottom: 14 },
  meta: {
    flexDirection: 'row', justifyContent: 'space-between', gap: 12,
    fontSize: 10, fontWeight: 700, color: '#4b5563', marginBottom: 14,
  },
  kicker: {
    fontSize: 9.5, fontWeight: 700, color: '#b3541e',
    letterSpacing: 1.8, textTransform: 'uppercase', marginBottom: 8,
  },
  authority: { fontSize: 11, fontWeight: 700, color: '#4b5563', marginBottom: 6 },
  title: { fontSize: 23, fontWeight: 700, lineHeight: 1.28, marginBottom: 10 },
  subhead: { fontSize: 13.5, fontWeight: 600, color: '#4b5563', lineHeight: 1.5, marginBottom: 12 },
  subject: { fontSize: 12, lineHeight: 1.55, marginBottom: 12 },
  detail: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, fontSize: 10.5,
    color: '#68707c', paddingBottom: 12, marginBottom: 16,
    borderBottom: '1.4pt solid #f3e7d3',
  },
  hero: { width: '100%', height: 190, objectFit: 'cover', borderRadius: 8, marginBottom: 16 },
  dateline: { fontWeight: 700, fontSize: 12, marginBottom: 10 },
  p: { fontSize: 12, lineHeight: 1.72, marginBottom: 10, textAlign: 'justify' },
  h2: { fontSize: 15, fontWeight: 700, marginTop: 16, marginBottom: 7 },
  h3: { fontSize: 13, fontWeight: 700, marginTop: 14, marginBottom: 6 },
  li: { flexDirection: 'row', marginBottom: 5, paddingLeft: 10 },
  liBullet: { fontSize: 12, lineHeight: 1.65, width: 16 },
  liText: { fontSize: 12, lineHeight: 1.65, flex: 1 },
  quote: {
    marginTop: 14, marginBottom: 6, paddingVertical: 12, paddingHorizontal: 16,
    borderLeft: '3.5pt solid #b3541e', backgroundColor: '#fff8f0',
  },
  quoteText: { fontSize: 12.5, fontStyle: 'italic', lineHeight: 1.65 },
  quoteBy: { fontSize: 11, fontWeight: 700, color: '#4b5563', marginTop: 6 },
  callout: {
    marginTop: 14, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8,
    backgroundColor: '#fffbeb', border: '1.1pt solid #fde68a',
    fontSize: 11.5, fontWeight: 700,
  },
  aboutHead: { fontSize: 12.5, fontWeight: 700, marginTop: 18, marginBottom: 6 },
  about: { fontSize: 11, lineHeight: 1.65, color: '#4b5563' },
  contact: {
    marginTop: 16, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8,
    border: '1.1pt solid #e7dccb', backgroundColor: '#fffdf8', fontSize: 11.5,
  },
  endmark: {
    textAlign: 'center', letterSpacing: 4, color: '#68707c',
    fontWeight: 700, marginTop: 20, fontSize: 11,
  },
  footRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', marginTop: 26, gap: 20,
  },
  qrCap: { fontSize: 8, color: '#68707c', textAlign: 'center', marginTop: 3, width: 84 },
  sign: { alignItems: 'flex-end', marginLeft: 'auto' },
  signGap: { height: 40 },
  signName: { fontWeight: 700, fontSize: 12 },
  signSmall: { fontSize: 10.5, color: '#68707c', lineHeight: 1.5 },
  footer: {
    position: 'absolute', bottom: 26, left: 44, right: 44,
    textAlign: 'center', fontSize: 8.5, color: '#8a7a68',
    borderTop: '0.6pt solid #e7dccb', paddingTop: 7,
  },
});

function QrBlock({ url, caption }: { url: string; caption: string }) {
  let matrix: boolean[][];
  try { matrix = qrMatrix(url); } catch { return null; }
  const n = matrix.length;
  const total = n + 8;
  const size = 84;
  const cell = size / total;
  return (
    <View>
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect x={0} y={0} width={total} height={total} fill="#ffffff" />
        {matrix.flatMap((row, y) =>
          row.map((c, x) => (c ? (
            <Rect key={`${x}-${y}`} x={x + 4} y={y + 4} width={1.02} height={1.02} fill="#1c1917" />
          ) : null)))}
      </Svg>
      <Text style={[s.qrCap, { width: cell * total }]}>{caption}</Text>
    </View>
  );
}

export function NoticePdfDocument({
  notice, lang, qrUrl,
}: { notice: PublicNotice; lang?: string; qrUrl?: string }) {
  registerNoticePdfFonts();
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
  const script = SCRIPT_FONT[text.lang];
  const kickerStyle = script
    ? { ...s.kicker, letterSpacing: 0 }
    : s.kicker;
  const fontFamily = (script
    ? [script, 'NoticePoppins', 'NoticeDeva']
    : ['NoticePoppins', 'NoticeDeva']) as unknown as string;
  const blocks = parseNoticeBlocks(text.body);

  return (
    <Document
      title={text.title}
      author={org || 'Swalekhani'}
      subject={`${isPress ? L.press : L.notice} · ${notice.category}`}
    >
      <Page size="A4" style={{ ...s.page, fontFamily }}>
        {lh?.header_image_url ? (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={lh.header_image_url} style={s.lhImg} />
        ) : (
          <View style={s.lhRow}>
            {lh?.logo_url ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={lh.logo_url} style={s.lhLogo} />
            ) : null}
            <View style={{ flex: 1 }}>
              {org ? <Text style={s.lhOrg}>{org}</Text> : null}
              {lh?.address ? <Text style={s.lhLine}>{lh.address}</Text> : null}
              {(lh?.phone || lh?.email) ? (
                <Text style={s.lhLine}>
                  {[lh?.phone, lh?.email].filter(Boolean).join('  ·  ')}
                </Text>
              ) : null}
              {lh?.header_text ? <Text style={s.lhLine}>{lh.header_text}</Text> : null}
            </View>
          </View>
        )}
        <View style={s.ruleDouble} />
        <View style={s.ruleThin} />
        {(metaLeft || metaRight) ? (
          <View style={s.meta}>
            <Text style={{ flex: 1, paddingRight: 12 }}>{metaLeft}</Text>
            <Text style={{ textAlign: 'right', flexShrink: 1 }}>{metaRight}</Text>
          </View>
        ) : null}
        {isPress && releaseLine ? <Text style={kickerStyle}>{releaseLine}</Text> : null}
        <Text style={kickerStyle}>
          {isPress ? L.press : L.notice} · {notice.category}
        </Text>
        {notice.issuing_authority ? (
          <Text style={s.authority}>{notice.issuing_authority}</Text>
        ) : null}
        <Text style={s.title}>{text.title}</Text>
        {text.subject ? (
          isPress
            ? <Text style={s.subhead}>{text.subject}</Text>
            : (
              <Text style={s.subject}>
                <Text style={{ fontWeight: 700 }}>{L.subject}: </Text>
                {text.subject}
              </Text>
            )
        ) : null}
        <View style={s.detail}>
          {org ? <Text style={{ fontWeight: 700, color: '#27303a' }}>{org}</Text> : null}
          {dateStr ? <Text>{dateStr}</Text> : null}
          {notice.place ? <Text>{notice.place}</Text> : null}
          {validTillStr ? (
            <Text style={{ fontWeight: 700, color: expired ? '#991b1b' : '#92400e' }}>
              {expired ? L.closed : `${L.validTill}: ${validTillStr}`}
            </Text>
          ) : null}
        </View>
        {notice.image_url ? (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image src={notice.image_url} style={s.hero} />
        ) : null}
        {isPress && (notice.place || dateStr) ? (
          <Text style={s.dateline}>
            {[notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', ')} —
          </Text>
        ) : null}
        {blocks.map((block, i) => {
          const inner = block.segments.map((seg, j) => (
            <Text
              key={j}
              style={{
                fontWeight: seg.bold ? 700 : 400,
                fontStyle: seg.italic ? 'italic' : 'normal',
              }}
            >
              {seg.text}
            </Text>
          ));
          if (block.type === 'h2') return <Text key={i} style={s.h2}>{inner}</Text>;
          if (block.type === 'h3') return <Text key={i} style={s.h3}>{inner}</Text>;
          if (block.type === 'li') {
            return (
              <View key={i} style={s.li}>
                <Text style={s.liBullet}>•</Text>
                <Text style={s.liText}>{inner}</Text>
              </View>
            );
          }
          return <Text key={i} style={s.p}>{inner}</Text>;
        })}
        {notice.quote ? (
          <View style={s.quote}>
            <Text style={s.quoteText}>“{notice.quote}”</Text>
            {notice.quote_by ? <Text style={s.quoteBy}>— {notice.quote_by}</Text> : null}
          </View>
        ) : null}
        {!isPress && validTillStr ? (
          <Text style={s.callout}>
            {expired ? L.closed : `${L.validTill}: ${validTillStr}`}
          </Text>
        ) : null}
        {isPress && notice.boilerplate ? (
          <View>
            <Text style={s.aboutHead}>{L.about}{org ? ` ${org}` : ''}</Text>
            <Text style={s.about}>{notice.boilerplate}</Text>
          </View>
        ) : null}
        {contactBits.length ? (
          <Text style={s.contact}>
            <Text style={{ fontWeight: 700 }}>
              {isPress ? L.mediaContact : L.contact}:{' '}
            </Text>
            {contactBits.join('  ·  ')}
          </Text>
        ) : null}
        {isPress ? <Text style={s.endmark}>###</Text> : null}
        {(qrUrl || signName) ? (
          <View style={s.footRow} wrap={false}>
            {qrUrl ? (
              <QrBlock url={qrUrl} caption="Scan to open" />
            ) : <View />}
            {signName ? (
              <View style={s.sign}>
                <View style={s.signGap} />
                <Text style={s.signName}>{signName}</Text>
                {signDesig ? <Text style={s.signSmall}>{signDesig}</Text> : null}
                {org ? <Text style={s.signSmall}>{org}</Text> : null}
                <Text style={s.signSmall}>({L.authorisedSignatory})</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <Text style={s.footer} fixed>
          {lh?.footer_text
            ? lh.footer_text.replace(/\s*\n\s*/g, ' · ')
            : `${org ? `${org} · ` : ''}Published with Swalekhani`}
        </Text>
      </Page>
    </Document>
  );
}

export async function noticePdfBlob(
  notice: PublicNotice, lang?: string, qrUrl?: string,
): Promise<Blob> {
  return pdf(<NoticePdfDocument notice={notice} lang={lang} qrUrl={qrUrl} />).toBlob();
}

export async function downloadNoticePdf(
  notice: PublicNotice, lang?: string, qrUrl?: string,
): Promise<void> {
  const blob = await noticePdfBlob(notice, lang, qrUrl);
  downloadBlob(blob, `${noticeFileBase(notice)}.pdf`);
}
