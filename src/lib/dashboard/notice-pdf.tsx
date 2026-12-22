/** Direct-rendered A4 PDF for a notice / press release / advisory /
 *  statement / circular / announcement (@react-pdf/renderer, vector
 *  text — not a printed web page). Mirrors the four NoticeSheet
 *  designs (bank-classic / letterhead-press / poster-card / framed)
 *  and the notice accent as closely as react-pdf allows. Fonts:
 *  Poppins for Latin, Noto Sans Devanagari for Marathi/Hindi, Noto
 *  script fonts for the other notice languages — public/fonts. */
import React from 'react';
import {
  Document, Page, Text, View, Image, Svg, Rect, Polygon, StyleSheet, Font, pdf,
} from '@react-pdf/renderer';
import {
  accentTint, formatNoticeDate, noticeExpired, noticeHeading, noticeLabels,
  numberedNoticeBlocks, parseNoticeBlocks, resolveNoticeAccent,
  resolveNoticeStyle, resolveNoticeText, resolveNoticeTypography,
  type PublicNotice,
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
  /* Phase 14 typography presets — same files as the web @font-face. */
  reg('NoticeNotoSans', 'NotoSans-Regular.ttf', 'NotoSans-Bold.ttf');
  reg('NoticeSourceSerif', 'SourceSerif4-Regular.ttf', 'SourceSerif4-Bold.ttf');
  reg('NoticeDevaSerif', 'NotoSerifDevanagari-Regular.ttf', 'NotoSerifDevanagari-Bold.ttf');
  reg('NoticeLiberation', 'LiberationSerif-Regular.ttf', 'LiberationSerif-Bold.ttf');
  reg('NoticeTiroMr', 'TiroDevanagariMarathi-Regular.ttf', 'TiroDevanagariMarathi-Regular.ttf');
  reg('NoticeMartel', 'Martel-Regular.ttf', 'Martel-Bold.ttf');
  reg('NoticeHind', 'Hind-Regular.ttf', 'Hind-Bold.ttf', 'Hind-SemiBold.ttf');
  reg('NoticeMukta', 'Mukta-Regular.ttf', 'Mukta-Bold.ttf', 'Mukta-SemiBold.ttf');
  reg('NoticeBaloo', 'Baloo2-Regular.ttf', 'Baloo2-Bold.ttf', 'Baloo2-SemiBold.ttf');
  reg('NoticeRajdhani', 'Rajdhani-Regular.ttf', 'Rajdhani-Bold.ttf', 'Rajdhani-SemiBold.ttf');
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
  lhOrg: { fontSize: 18, fontWeight: 700, lineHeight: 1.25 },
  lhLine: { fontSize: 9.5, color: '#68707c', lineHeight: 1.5 },
  lhImg: { width: '100%', height: 84, objectFit: 'contain' },
  meta: {
    flexDirection: 'row', justifyContent: 'space-between', gap: 12,
    fontSize: 10, fontWeight: 700, color: '#4b5563', marginBottom: 14,
  },
  kicker: {
    fontSize: 9.5, fontWeight: 700, letterSpacing: 1.8,
    textTransform: 'uppercase', marginBottom: 8,
  },
  headingCentred: {
    fontSize: 14, fontWeight: 700, letterSpacing: 2.2,
    textTransform: 'uppercase', textAlign: 'center',
    textDecoration: 'underline', marginBottom: 6,
  },
  categoryCentred: {
    fontSize: 9, fontWeight: 700, color: '#68707c', letterSpacing: 1,
    textTransform: 'uppercase', textAlign: 'center', marginBottom: 14,
  },
  authority: { fontSize: 11, fontWeight: 700, color: '#4b5563', marginBottom: 6 },
  title: { fontSize: 23, fontWeight: 700, lineHeight: 1.28, marginBottom: 10 },
  titleCentred: {
    fontSize: 19, fontWeight: 700, lineHeight: 1.3,
    textAlign: 'center', marginBottom: 10,
  },
  subhead: { fontSize: 13.5, fontWeight: 600, color: '#4b5563', lineHeight: 1.5, marginBottom: 12 },
  subject: { fontSize: 12, lineHeight: 1.55, marginBottom: 12 },
  detail: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, fontSize: 10.5,
    color: '#68707c', paddingBottom: 12, marginBottom: 16,
  },
  hero: { width: '100%', height: 190, objectFit: 'cover', borderRadius: 8, marginBottom: 16 },
  dateline: { fontWeight: 700, fontSize: 12, marginBottom: 10 },
  p: { fontSize: 12, lineHeight: 1.72, marginBottom: 10, textAlign: 'justify' },
  h2: { fontSize: 15, fontWeight: 700, marginTop: 16, marginBottom: 7 },
  h3: { fontSize: 13, fontWeight: 700, marginTop: 14, marginBottom: 6 },
  li: { flexDirection: 'row', marginBottom: 5, paddingLeft: 8 },
  liBullet: { fontSize: 12, lineHeight: 1.65, width: 18, fontWeight: 700 },
  liText: { fontSize: 12, lineHeight: 1.65, flex: 1, textAlign: 'justify' },
  quote: {
    marginTop: 14, marginBottom: 6, paddingVertical: 12, paddingHorizontal: 16,
  },
  quoteText: { fontSize: 12.5, fontStyle: 'italic', lineHeight: 1.65 },
  quoteBy: { fontSize: 11, fontWeight: 700, color: '#4b5563', marginTop: 6 },
  callout: {
    marginTop: 14, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8,
    backgroundColor: '#fffbeb', border: '1.1pt solid #fde68a',
    fontSize: 11.5, fontWeight: 700,
  },
  aboutHead: { fontSize: 12.5, fontWeight: 700, marginTop: 18, marginBottom: 6 },
  about: { fontSize: 11, lineHeight: 1.65, color: '#4b5563', textAlign: 'justify' },
  contact: {
    marginTop: 16, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8,
    fontSize: 11.5,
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
  banner: {
    borderRadius: 12, paddingVertical: 16, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', gap: 14,
  },
  bannerHeading: {
    fontSize: 22, fontWeight: 700, color: '#ffffff', letterSpacing: 2,
    textTransform: 'uppercase', lineHeight: 1.2,
  },
  bannerSub: { fontSize: 10.5, fontWeight: 600, color: '#ffffff', marginTop: 3 },
  logoChip: { backgroundColor: '#ffffff', borderRadius: 8, padding: 5 },
  card: {
    backgroundColor: '#ffffff', borderRadius: 14, marginTop: 16,
    paddingVertical: 26, paddingHorizontal: 28,
  },
  frameOuter: { borderWidth: 2.2, padding: 4 },
  frameInner: { borderWidth: 0.8, paddingVertical: 28, paddingHorizontal: 28 },
  statementBar: {
    backgroundColor: '#14181d', paddingVertical: 10, paddingHorizontal: 16,
    flexDirection: 'row', justifyContent: 'space-between', gap: 14,
  },
  statementBarText: { color: '#ffffff', fontSize: 10, fontWeight: 700 },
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
  const style = resolveNoticeStyle(notice);
  const accent = resolveNoticeAccent(notice);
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
  const typo = resolveNoticeTypography(notice);
  const script = SCRIPT_FONT[text.lang];
  const isDeva = text.lang === 'hi' || text.lang === 'mr';
  /* Non-Devanagari scripts keep their Noto script font first in
     every preset (no tofu); Latin/Devanagari use the preset pair. */
  const headingFamily = (script && !isDeva
    ? [script, ...typo.heading.pdfHeading]
    : [...typo.heading.pdfHeading, 'NoticeDeva']) as unknown as string;
  const bodyFamily = (script && !isDeva
    ? [script, ...typo.preset.pdfBody]
    : [...typo.preset.pdfBody, 'NoticeDeva']) as unknown as string;
  const hw = typo.headingWeight >= 700 ? 700 : 600;
  const bs = 12 * typo.scale; // body pt
  const lhBody = typo.lineHeight;
  const kickerStyle = {
    ...s.kicker, color: accent, fontFamily: headingFamily, fontWeight: hw,
    ...(script ? { letterSpacing: 0 } : {}),
  };
  const headingStyle = {
    ...s.headingCentred, color: accent, fontFamily: headingFamily, fontWeight: hw,
    ...(script ? { letterSpacing: 0 } : {}),
  };
  const fontFamily = bodyFamily;
  const blocks = isAdvisory
    ? numberedNoticeBlocks(text.body)
    : parseNoticeBlocks(text.body).map((block) => ({ block, number: null as number | null }));

  const orgBlock = (align: 'left' | 'center') => (
    <View style={align === 'center' ? { alignItems: 'center' } : { flex: 1 }}>
      {org ? (
        <Text style={{
          ...s.lhOrg, textAlign: align, fontFamily: headingFamily, fontWeight: hw,
          color: style === 'bank-classic' || style === 'framed' ? accent : '#27303a',
        }}>
          {org}
        </Text>
      ) : null}
      {lh?.address ? <Text style={{ ...s.lhLine, textAlign: align }}>{lh.address}</Text> : null}
      {lhContact ? <Text style={{ ...s.lhLine, textAlign: align }}>{lhContact}</Text> : null}
      {lh?.header_text ? <Text style={{ ...s.lhLine, textAlign: align }}>{lh.header_text}</Text> : null}
    </View>
  );

  const logo = lh?.logo_url ? (
    // eslint-disable-next-line jsx-a11y/alt-text
    <Image src={lh.logo_url} style={s.lhLogo} />
  ) : null;
  const headerImage = lh?.header_image_url ? (
    // eslint-disable-next-line jsx-a11y/alt-text
    <Image src={lh.header_image_url} style={s.lhImg} />
  ) : null;

  const metaRow = (metaLeft || metaRight) ? (
    <View style={s.meta}>
      <Text style={{ flex: 1, paddingRight: 12 }}>{metaLeft}</Text>
      <Text style={{ textAlign: 'right', flexShrink: 1 }}>{metaRight}</Text>
    </View>
  ) : null;

  const headingEl = centredHead ? (
    <View>
      <Text style={headingStyle}>{headingText}</Text>
      {notice.category ? <Text style={s.categoryCentred}>{notice.category}</Text> : null}
    </View>
  ) : (
    <Text style={kickerStyle}>
      {headingText}{notice.category ? ` · ${notice.category}` : ''}
    </Text>
  );

  const titleEl = (
    <View>
      {notice.issuing_authority ? (
        <Text style={{ ...s.authority, textAlign: centredHead ? 'center' : 'left' }}>
          {notice.issuing_authority}
        </Text>
      ) : null}
      <Text style={{
        ...(centredHead ? s.titleCentred : s.title),
        fontFamily: headingFamily, fontWeight: hw,
        fontSize: (centredHead ? 19 : 23) * typo.scale,
      }}>{text.title}</Text>
      {text.subject ? (
        isPress || style === 'poster-card'
          ? (
            <Text style={{ ...s.subhead, textAlign: centredHead ? 'center' : 'left' }}>
              {text.subject}
            </Text>
          )
          : (
            <Text style={{ ...s.subject, textAlign: centredHead ? 'center' : 'left' }}>
              <Text style={{ fontWeight: 700 }}>{L.subject}: </Text>
              {text.subject}
            </Text>
          )
      ) : null}
    </View>
  );

  const bodyEl = (
    <View>
      {style === 'letterhead-press' ? (
        <View style={{ ...s.detail, borderBottom: `1.4pt solid ${accentTint(accent, 0.3)}` }}>
          {org ? <Text style={{ fontWeight: 700, color: '#27303a' }}>{org}</Text> : null}
          {dateStr ? <Text>{dateStr}</Text> : null}
          {notice.place ? <Text>{notice.place}</Text> : null}
          {validTillStr ? (
            <Text style={{ fontWeight: 700, color: expired ? '#991b1b' : '#92400e' }}>
              {expired ? L.closed : `${L.validTill}: ${validTillStr}`}
            </Text>
          ) : null}
        </View>
      ) : null}
      {notice.image_url ? (
        // eslint-disable-next-line jsx-a11y/alt-text
        <Image src={notice.image_url} style={s.hero} />
      ) : null}
      {isPress && (notice.place || dateStr) ? (
        <Text style={s.dateline}>
          {[notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', ')} —
        </Text>
      ) : null}
      {blocks.map(({ block, number }, i) => {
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
        if (block.type === 'h2') return <Text key={i} style={{ ...s.h2, fontFamily: headingFamily, fontWeight: hw, fontSize: 15 * typo.scale }}>{inner}</Text>;
        if (block.type === 'h3') return <Text key={i} style={{ ...s.h3, fontFamily: headingFamily, fontWeight: hw, fontSize: 13 * typo.scale }}>{inner}</Text>;
        if (block.type === 'li' || number !== null) {
          return (
            <View key={i} style={s.li}>
              <Text style={{ ...s.liBullet, color: accent, fontSize: bs, lineHeight: lhBody }}>
                {number !== null ? `${number}.` : '•'}
              </Text>
              <Text style={{ ...s.liText, fontSize: bs, lineHeight: lhBody }}>{inner}</Text>
            </View>
          );
        }
        return <Text key={i} style={{ ...s.p, fontSize: bs, lineHeight: lhBody }}>{inner}</Text>;
      })}
      {notice.quote ? (
        <View style={{
          ...s.quote, borderLeft: `3.5pt solid ${accent}`,
          backgroundColor: accentTint(accent, 0.07),
        }}>
          <Text style={{ ...s.quoteText, fontSize: 12.5 * typo.scale, lineHeight: lhBody }}>“{notice.quote}”</Text>
          {notice.quote_by ? <Text style={s.quoteBy}>— {notice.quote_by}</Text> : null}
        </View>
      ) : null}
      {!isPress && validTillStr ? (
        <Text style={{ ...s.callout, textAlign: centredHead ? 'center' : 'left' }}>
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
        <Text style={{
          ...s.contact, border: `1.1pt solid ${accentTint(accent, 0.35)}`,
          backgroundColor: accentTint(accent, 0.05),
        }}>
          <Text style={{ fontWeight: 700 }}>
            {isPress ? L.mediaContact : L.contact}:{' '}
          </Text>
          {contactBits.join('  ·  ')}
        </Text>
      ) : null}
      {isPress ? <Text style={s.endmark}>###</Text> : null}
    </View>
  );

  const signEl = (qrUrl || signName) ? (
    <View style={s.footRow} wrap={false}>
      {qrUrl ? <QrBlock url={qrUrl} caption="Scan to open" /> : <View />}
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
  ) : null;

  const statementBar = isStatement && (dateStr || notice.place) ? (
    <View style={{
      ...s.statementBar,
      ...(style === 'framed'
        ? { marginTop: 28, marginHorizontal: -28, marginBottom: -28 }
        : { marginTop: 26, borderRadius: 6 }),
    }}>
      <Text style={s.statementBarText}>
        {[notice.place, dateStr].filter(Boolean).join('  ·  ')}
      </Text>
      {org ? (
        <Text style={{ ...s.statementBarText, fontWeight: 400 }}>{org}</Text>
      ) : null}
    </View>
  ) : null;

  const footerTextEl = lh?.footer_text && (style === 'poster-card' || style === 'framed') ? (
    <Text style={{
      textAlign: 'center', fontSize: 8.5, color: '#8a7a68', marginTop: 20,
      borderTop: '0.6pt solid #e7dccb', paddingTop: 7,
    }}>
      {lh.footer_text.replace(/\s*\n\s*/g, ' · ')}
    </Text>
  ) : null;

  let content: React.ReactNode;
  let pageStyle: typeof s.page & { fontFamily: string; backgroundColor?: string } =
    { ...s.page, fontFamily };
  if (style === 'poster-card') {
    pageStyle = {
      ...s.page, fontFamily, paddingTop: 28, paddingBottom: 36,
      paddingHorizontal: 32, backgroundColor: accentTint(accent, 0.10),
    };
    content = (
      <View>
        <View style={{ ...s.banner, backgroundColor: accent }}>
          {logo ? <View style={s.logoChip}>{logo}</View> : null}
          <View style={{ flex: 1 }}>
            <Text style={{
              ...s.bannerHeading, fontFamily: headingFamily, fontWeight: hw,
              ...(script ? { letterSpacing: 0 } : {}),
            }}>
              {heading}
            </Text>
            {(org || notice.category) ? (
              <Text style={s.bannerSub}>
                {[org, notice.category].filter(Boolean).join('  ·  ')}
              </Text>
            ) : null}
          </View>
          {(lh?.website || lh?.phone) ? (
            <Text style={{ ...s.bannerSub, textAlign: 'right', fontWeight: 700 }}>
              {[lh?.website, lh?.phone].filter(Boolean).join('\n')}
            </Text>
          ) : null}
        </View>
        <View style={s.card}>
          {metaRow}
          {titleEl}
          {bodyEl}
          {signEl}
          {footerTextEl}
          {statementBar}
        </View>
      </View>
    );
  } else if (style === 'framed') {
    pageStyle = {
      ...s.page, fontFamily, paddingTop: 26, paddingBottom: 26, paddingHorizontal: 30,
    };
    const centredMasthead = isAdvisory || isStatement;
    content = (
      <View style={{ ...s.frameOuter, borderColor: accent }}>
        <View style={{ ...s.frameInner, borderColor: accentTint(accent, 0.55) }}>
          {headerImage || (centredMasthead ? (
            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              {logo}
              {orgBlock('center')}
            </View>
          ) : (
            <View style={{ ...s.lhRow, alignItems: 'flex-start', marginBottom: 16 }}>
              {orgBlock('left')}
              {logo}
            </View>
          ))}
          {metaRow}
          {headingEl}
          {titleEl}
          {bodyEl}
          {signEl}
          {footerTextEl}
          {statementBar}
        </View>
      </View>
    );
  } else if (style === 'letterhead-press') {
    content = (
      <View>
        {headerImage || (
          <View style={s.lhRow}>
            {logo}
            {orgBlock('left')}
          </View>
        )}
        <View style={{ borderBottom: `2.6pt solid ${accent}`, marginTop: 12 }} />
        <View style={{
          borderBottom: `0.7pt solid ${accentTint(accent, 0.5)}`,
          marginTop: 2.2, marginBottom: 14,
        }} />
        <View style={{ ...s.meta, alignItems: 'flex-start' }}>
          <Text style={{ flex: 1, paddingRight: 12 }}>{metaLeft}</Text>
          <View style={{ alignItems: 'flex-end' }}>
            {notice.place ? <Text>{L.place}: {notice.place}</Text> : null}
            {dateStr ? <Text>{L.date}: {dateStr}</Text> : null}
          </View>
        </View>
        {releaseLine ? <Text style={kickerStyle}>{releaseLine}</Text> : null}
        {headingEl}
        {titleEl}
        {bodyEl}
        {signEl}
        {statementBar}
      </View>
    );
  } else {
    /* bank-classic */
    content = (
      <View>
        <Svg
          width={92} height={92} viewBox="0 0 92 92"
          style={{ position: 'absolute', top: -40, right: -44 }}
        >
          <Polygon points="92,0 0,0 92,92" fill={accent} />
        </Svg>
        <Svg
          width={92} height={92} viewBox="0 0 92 92"
          style={{ position: 'absolute', bottom: -52, left: -44 }}
        >
          <Polygon points="0,92 0,0 92,92" fill={accent} fillOpacity={0.14} />
        </Svg>
        {headerImage || (
          <View style={{ ...s.lhRow, alignItems: 'flex-start' }}>
            {logo}
            {orgBlock('left')}
          </View>
        )}
        <View style={{
          borderBottom: `1.8pt solid ${accent}`, marginTop: 12, marginBottom: 12,
        }} />
        {metaRow}
        {isPress && releaseLine ? (
          <Text style={{ ...kickerStyle, textAlign: 'center' }}>{releaseLine}</Text>
        ) : null}
        {headingEl}
        {titleEl}
        {bodyEl}
        {signEl}
        {statementBar}
      </View>
    );
  }

  return (
    <Document
      title={text.title}
      author={org || 'Swalekhani'}
      subject={`${heading} · ${notice.category}`}
    >
      <Page size="A4" style={pageStyle}>
        {content}
        {(style === 'bank-classic' || style === 'letterhead-press') ? (
          <Text style={s.footer} fixed>
            {lh?.footer_text
              ? lh.footer_text.replace(/\s*\n\s*/g, ' · ')
              : `${org ? `${org} · ` : ''}Published with Swalekhani`}
          </Text>
        ) : null}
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
