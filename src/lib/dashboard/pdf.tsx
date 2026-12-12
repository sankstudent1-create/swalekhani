/**
 * Bulk campaign PDF: one A4 page per recipient, merged into a single
 * print-ready PDF. Uses the same @react-pdf/renderer as the studio.
 */
import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font, pdf } from '@react-pdf/renderer';
import { mergeFields, type CommProfile, type DbRow } from './client';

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

const s = StyleSheet.create({
  page: { padding: 56, fontFamily: SERIF, fontSize: 12, lineHeight: 1.6, color: '#111827' },
  header: { textAlign: 'center', marginBottom: 6 },
  org: { fontSize: 17, fontWeight: 'bold' },
  headerLine: { fontSize: 10.5, color: '#475569' },
  rule: { borderBottom: '1.5pt solid #f26a36', marginVertical: 12 },
  date: { textAlign: 'right', fontSize: 11, marginBottom: 14 },
  subject: { fontWeight: 'bold', marginBottom: 14 },
  body: { marginBottom: 10, textAlign: 'justify' },
  sign: { marginTop: 36 },
  footer: {
    position: 'absolute',
    bottom: 36,
    left: 56,
    right: 56,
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
}

function LetterPage({
  subject,
  body,
  profile,
  row,
  dateStr,
}: {
  subject: string;
  body: string;
  profile: CommProfile | null;
  row: DbRow;
  dateStr: string;
}) {
  const mergedSubject = mergeFields(subject, row);
  const mergedBody = mergeFields(body, row);
  const paragraphs = mergedBody.split(/\n{2,}/).filter((p) => p.trim());
  return (
    <Page size="A4" style={s.page}>
      {profile && (profile.organisation || profile.header_text) && (
        <View style={s.header}>
          {!!profile.organisation && <Text style={s.org}>{profile.organisation}</Text>}
          {!!profile.header_text && <Text style={s.headerLine}>{profile.header_text}</Text>}
          {!!(profile.address || profile.phone || profile.email) && (
            <Text style={s.headerLine}>
              {[profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')}
            </Text>
          )}
        </View>
      )}
      <View style={s.rule} />
      <Text style={s.date}>Date: {dateStr}</Text>
      {!!mergedSubject && <Text style={s.subject}>Subject: {mergedSubject}</Text>}
      {paragraphs.map((p, i) => (
        <Text key={i} style={s.body}>
          {p}
        </Text>
      ))}
      {profile && (profile.signature_name || profile.name) && (
        <View style={s.sign}>
          <Text>Yours faithfully,</Text>
          <Text style={{ marginTop: 34, fontWeight: 'bold' }}>
            {profile.signature_name || profile.name}
          </Text>
          {!!profile.designation && <Text>{profile.designation}</Text>}
          {!!profile.organisation && <Text>{profile.organisation}</Text>}
        </View>
      )}
      {!!profile?.footer_text && <Text style={s.footer}>{profile.footer_text}</Text>}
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
        />
      ))}
    </Document>
  );
  return pdf(doc).toBlob();
}
