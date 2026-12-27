/**
 * Bulk campaign PDF: one A4 page per recipient, merged into a single
 * print-ready PDF. Uses the same @react-pdf/renderer as the studio.
 */
import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet, Font, pdf } from '@react-pdf/renderer';
import { htmlToTextLines, mergeFields, type CommProfile, type DbRow } from './client';
import { resolveClosing } from './closing';

// Real fonts with the ₹ glyph + Devanagari fallback — the built-in
// Times-Roman rendered ₹ as a superscript 1 in the first live test.
const ORIGIN = typeof window !== 'undefined' ? window.location.origin : '';
Font.register({
  family: 'CampaignSerif',
  fonts: [
    { src: `${ORIGIN}/fonts/LiberationSerif-Regular.ttf` },
    { src: `${ORIGIN}/fonts/LiberationSerif-Bold.ttf`, fontWeight: 'bold' },
  ],
});
Font.register({
  family: 'CampaignDeva',
  fonts: [
    { src: `${ORIGIN}/fonts/NotoSansDevanagari-Regular.ttf` },
    { src: `${ORIGIN}/fonts/NotoSansDevanagari-Bold.ttf`, fontWeight: 'bold' },
  ],
});
const SERIF = ['CampaignSerif', 'CampaignDeva'] as unknown as string;
// Poppins (full Latin + Devanagari files in public/fonts) for
// Hindi/Marathi letters; CampaignDeva stays as glyph fallback.
Font.register({
  family: 'CampaignPoppins',
  fonts: [
    { src: `${ORIGIN}/fonts/Poppins-Regular.ttf` },
    { src: `${ORIGIN}/fonts/Poppins-Bold.ttf`, fontWeight: 'bold' },
  ],
});
const POPPINS = ['CampaignPoppins', 'CampaignDeva'] as unknown as string;

const s = StyleSheet.create({
  page: {
    paddingTop: 36, paddingBottom: 44, paddingHorizontal: 40,
    fontFamily: SERIF, fontSize: 11.8, lineHeight: 1.68, color: '#1c1917',
  },
  header: { textAlign: 'center', marginBottom: 4 },
  org: { fontSize: 19, fontWeight: 'bold', letterSpacing: 0.4, color: '#7c2d12' },
  headerLine: { fontSize: 10.3, color: '#57534e', marginTop: 2 },
  rule: { borderBottom: '2.2pt solid #ea580c', marginTop: 12 },
  ruleThin: { borderBottom: '0.7pt solid #fdba74', marginTop: 2.5, marginBottom: 16 },
  date: { textAlign: 'right', fontSize: 11, marginBottom: 16, color: '#44403c' },
  subject: {
    fontWeight: 'bold', fontSize: 12.3, marginBottom: 16,
    textDecoration: 'underline', textDecorationColor: '#fdba74',
  },
  salutation: { marginBottom: 12 },
  body: { marginBottom: 12, textAlign: 'justify' },
  // Closing block: right side of the page, lines centre-aligned
  // inside the block's own 45% width (never flush right / page-centred).
  sign: {
    marginTop: 30, alignSelf: 'flex-end', width: '45%',
    alignItems: 'center', textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 40,
    right: 40,
    textAlign: 'center',
    fontSize: 9,
    color: '#64748b',
    borderTop: '0.5pt solid #e2e8f0',
    paddingTop: 8,
  },
});

export interface CampaignLetterInput {
  subject: string;
  body: string;
  profile: CommProfile | null;
  recipients: DbRow[];
  outwardStart?: number;
  lang?: 'en' | 'hi' | 'mr';
}

export const LETTER_LABELS = {
  en: { to: 'To,', subject: 'Subject', date: 'Date', outward: 'Outward No.', closing: 'Yours faithfully,' },
  hi: { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.', closing: 'भवदीय,' },
  mr: { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.', closing: 'आपला विश्वासू,' },
} as const;

function LetterPage({
  subject,
  body,
  profile,
  row,
  dateStr,
  pageIndex,
  totalPages,
  outwardStart,
  lang = 'en',
}: {
  subject: string;
  body: string;
  profile: CommProfile | null;
  row: DbRow;
  dateStr: string;
  pageIndex: number;
  totalPages: number;
  outwardStart?: number;
  lang?: 'en' | 'hi' | 'mr';
}) {
  const L = LETTER_LABELS[lang];
  const outwardNo =
    profile && outwardStart
      ? `${profile.outward_prefix || ''}${outwardStart + pageIndex}`
      : '';
  const mergedSubject = mergeFields(subject, row);
  const mergedBody = mergeFields(body, row);
  const paragraphs = mergedBody.split(/\n{2,}/).filter((p) => p.trim());
  return (
    <Page size="A4" style={{ ...s.page, paddingBottom: profile?.footer_image_url || profile?.footer_html || profile?.footer_text ? 88 : 44, fontFamily: lang === 'en' ? SERIF : POPPINS }}>
      {profile?.header_mode === 'image' && profile.header_image_url ? (
        <Image src={profile.header_image_url} style={{ width: '100%', maxHeight: 110, objectFit: 'contain' }} />
      ) : profile?.header_mode === 'html' && profile.header_html ? (
        <View style={s.header}>
          {htmlToTextLines(profile.header_html).map((line, i) => (
            <Text key={i} style={i === 0 ? s.org : s.headerLine}>{line}</Text>
          ))}
        </View>
      ) : profile && (profile.organisation || profile.header_text || profile.logo_url) ? (
        <View
          style={{
            ...s.header,
            flexDirection:
              profile.header_layout && profile.header_layout !== 'stacked' ? 'row' : 'column',
            alignItems:
              profile.header_layout && profile.header_layout !== 'stacked'
                ? 'center'
                : profile.logo_position === 'left'
                  ? 'flex-start'
                  : profile.logo_position === 'right'
                    ? 'flex-end'
                    : 'center',
            gap: 16,
          }}
        >
          {profile.header_layout === 'logo-right-data-left' && (
            <View style={{ flex: 1, textAlign: 'left', alignItems: 'flex-start' }}>
              {!!profile.organisation && <Text style={s.org}>{profile.organisation}</Text>}
              {!!profile.header_text && <Text style={s.headerLine}>{profile.header_text}</Text>}
              {!!(profile.address || profile.phone || profile.email) && <Text style={s.headerLine}>{[profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')}</Text>}
            </View>
          )}
          {profile.header_layout !== 'data-only' && !!profile.logo_url && (
            <Image
              src={profile.logo_url}
              style={{
                height: profile.logo_size === 'small' ? 40 : profile.logo_size === 'large' ? 84 : 58,
                objectFit: 'contain',
                marginBottom: profile.header_layout && profile.header_layout !== 'stacked' ? 0 : 6,
              }}
            />
          )}
          {profile.header_layout !== 'logo-right-data-left' && (
            <View
              style={{
                flex: profile.header_layout && profile.header_layout !== 'stacked' ? 1 : undefined,
                textAlign:
                  profile.header_layout === 'logo-left-data-centre'
                    ? 'center'
                    : profile.header_layout === 'logo-left-data-right'
                      ? 'right'
                      : profile.header_layout && profile.header_layout !== 'stacked'
                        ? 'left'
                        : profile.logo_position === 'left'
                          ? 'left'
                          : profile.logo_position === 'right'
                            ? 'right'
                            : 'center',
                alignItems:
                  profile.header_layout === 'logo-left-data-centre'
                    ? 'center'
                    : profile.header_layout === 'logo-left-data-right'
                      ? 'flex-end'
                      : profile.header_layout && profile.header_layout !== 'stacked'
                        ? 'flex-start'
                        : profile.logo_position === 'left'
                          ? 'flex-start'
                          : profile.logo_position === 'right'
                            ? 'flex-end'
                            : 'center',
              }}
            >
              {!!profile.organisation && <Text style={s.org}>{profile.organisation}</Text>}
              {!!profile.header_text && <Text style={s.headerLine}>{profile.header_text}</Text>}
              {!!(profile.address || profile.phone || profile.email) && <Text style={s.headerLine}>{[profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')}</Text>}
            </View>
          )}
        </View>
      ) : null}
      <View style={s.rule} />
      <View style={s.ruleThin} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
        <Text style={{ fontSize: 11, color: '#44403c' }}>
          {outwardNo ? `${L.outward}: ${outwardNo}` : ''}
        </Text>
        <Text style={{ fontSize: 11, color: '#44403c' }}>
          {L.date}: {dateStr}
        </Text>
      </View>
      {!!(row.name || row.address) && (
        <View style={{ marginBottom: 14 }}>
          <Text>{L.to}</Text>
          {!!row.name && <Text style={{ fontWeight: 'bold' }}>{row.name}</Text>}
          {!!row.address && <Text>{row.address}</Text>}
          {!!row.city && !String(row.address || '').includes(row.city) && <Text>{row.city}</Text>}
        </View>
      )}
      {!!mergedSubject && (
        <Text style={s.subject}>
          {`${L.subject}: ${mergedSubject}`}
        </Text>
      )}
      {paragraphs.map((p, i) => (
        <Text key={i} style={i === 0 && p.length < 60 ? s.salutation : s.body}>
          {p.split('\n').map((line, j) => (
            <Text key={j}>{j > 0 ? '\n' : ''}{line}</Text>
          ))}
        </Text>
      ))}
      {(() => {
        const closing = resolveClosing(profile, lang);
        if (!closing) return null;
        return (
          <View style={s.sign} wrap={false}>
            {closing.topLines.map((line, i) => (
              <Text key={i} style={{ textAlign: 'center' }}>{line}</Text>
            ))}
            {profile?.signature_url ? (
              <Image src={profile.signature_url} style={{ height: 48, objectFit: 'contain', marginTop: 8 }} />
            ) : (
              <View style={{ height: 34 }} />
            )}
            {closing.bottomLines.map((line, i) => (
              <Text
                key={i}
                style={{ textAlign: 'center', fontWeight: line.bold ? 'bold' : 'normal' }}
              >
                {line.text}
              </Text>
            ))}
          </View>
        );
      })()}
      {profile?.footer_mode === 'image' && profile.footer_image_url ? (
        <Image
          fixed
          src={profile.footer_image_url}
          style={{ position: 'absolute', bottom: 20, left: 40, right: 40, maxHeight: 60, objectFit: 'contain' }}
        />
      ) : profile?.footer_mode === 'html' && profile.footer_html ? (
        <View fixed style={s.footer}>
          {htmlToTextLines(profile.footer_html).map((line, i) => (
            <Text key={i}>{line}</Text>
          ))}
        </View>
      ) : (
        !!(profile?.footer_text || totalPages > 1) && (
          <Text fixed style={s.footer}>
            {[profile?.footer_text, totalPages > 1 ? `Page ${pageIndex + 1} of ${totalPages}` : '']
              .filter(Boolean)
              .join('  ·  ')}
          </Text>
        )
      )}
    </Page>
  );
}

export async function buildCampaignPdf(input: CampaignLetterInput): Promise<Blob> {
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const doc = (
    <Document title={input.subject || 'Swalekhani campaign letters'}>
      {input.recipients.map((row, i) => (
        <LetterPage
          key={i}
          subject={input.subject}
          body={input.body}
          profile={input.profile}
          row={row}
          dateStr={dateStr}
          pageIndex={i}
          totalPages={input.recipients.length}
          outwardStart={input.outwardStart}
          lang={input.lang}
        />
      ))}
    </Document>
  );
  return pdf(doc).toBlob();
}
