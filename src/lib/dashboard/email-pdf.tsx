/** Server-side one-recipient letter PDF for email attachment.
 *  Uses @react-pdf/renderer (same engine as print) — pdfkit broke
 *  in the server bundle (missing #standard-fonts, 2026-12-13). */
import path from 'path';
import {
  Document, Page, Text, View, Image, StyleSheet, Font, renderToBuffer,
} from '@react-pdf/renderer';
import { htmlToTextLinesServer as htmlToTextLines, type LetterProfile } from './server';
import { validateProfileImageUrl } from '@/lib/security/ssrf';

let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  const dir = path.join(process.cwd(), 'public', 'fonts');
  Font.register({
    family: 'LiberationSerif',
    fonts: [
      { src: path.join(dir, 'LiberationSerif-Regular.ttf') },
      { src: path.join(dir, 'LiberationSerif-Bold.ttf'), fontWeight: 'bold' },
    ],
  });
  Font.register({
    family: 'NotoSansDevanagari',
    fonts: [
      { src: path.join(dir, 'NotoSansDevanagari-Regular.ttf') },
      { src: path.join(dir, 'NotoSansDevanagari-Bold.ttf'), fontWeight: 'bold' },
    ],
  });
  // Poppins full files (Latin + Devanagari) for Hindi/Marathi letters.
  Font.register({
    family: 'Poppins',
    fonts: [
      { src: path.join(dir, 'Poppins-Regular.ttf') },
      { src: path.join(dir, 'Poppins-Bold.ttf'), fontWeight: 'bold' },
    ],
  });
  fontsReady = true;
}

const s = StyleSheet.create({
  page: {
    paddingTop: 36, paddingBottom: 40, paddingLeft: 40, paddingRight: 40,
    fontFamily: 'LiberationSerif', fontSize: 11.8, lineHeight: 1.68, color: '#1c1917',
  },
  header: { textAlign: 'center', alignItems: 'center' },
  org: { fontSize: 19, fontWeight: 'bold', letterSpacing: 0.4, color: '#7c2d12' },
  headerLine: { fontSize: 10, color: '#57534e', marginTop: 2 },
  rule: { borderTop: '2.2pt solid #ea580c', marginTop: 12 },
  ruleThin: { borderTop: '0.7pt solid #fdba74', marginTop: 2.5, marginBottom: 16 },
  date: { textAlign: 'right', fontSize: 11, color: '#44403c', marginBottom: 16 },
  subject: {
    fontWeight: 'bold', fontSize: 12.5, marginBottom: 16,
    textDecoration: 'underline', textDecorationColor: '#fdba74',
  },
  body: { marginBottom: 14, textAlign: 'justify' },
  salutation: { marginBottom: 14 },
  footer: {
    marginTop: 44, paddingTop: 8, borderTop: '0.7pt solid #e7e5e4',
    textAlign: 'center', color: '#78716c', fontSize: 9,
  },
});

export interface LetterPdfOpts {
  lang?: string;
  closing?: { topLines: string[]; bottomLines: { text: string; bold?: boolean }[] } | null;
  toName?: string;
  toAddress?: string;
  outwardNo?: string;
}

export async function letterPdfBuffer(
  subject: string,
  body: string,
  profile?: LetterProfile | null,
  opts?: LetterPdfOpts
): Promise<Buffer> {
  registerFonts();
  // The PDF renderer fetches image URLs server-side — validate them
  // exactly like the email-HTML path (embedded raster <= ~2 MB or
  // https on a public host; no file://, local paths or private IPs).
  if (profile) {
    profile = {
      ...profile,
      logo_url: await validateProfileImageUrl(profile.logo_url, 'logo'),
      signature_url: await validateProfileImageUrl(profile.signature_url, 'signature'),
      header_image_url: await validateProfileImageUrl(profile.header_image_url, 'header'),
      footer_image_url: await validateProfileImageUrl(profile.footer_image_url, 'footer'),
    };
  }
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
  const paragraphs = body.split(/\n{2,}/).filter((p) => p.trim());
  const contact = profile
    ? [profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')
    : '';
  const lang = opts?.lang === 'hi' || opts?.lang === 'mr' ? opts.lang : 'en';
  const L =
    lang === 'hi'
      ? { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.' }
      : lang === 'mr'
        ? { to: 'प्रति,', subject: 'विषय', date: 'दिनांक', outward: 'जावक क्र.' }
        : { to: 'To,', subject: 'Subject', date: 'Date', outward: 'Outward No.' };
  const doc = (
    <Document title={subject || 'Letter'}>
      <Page
        size="A4"
        style={{
          ...s.page,
          fontFamily: (lang === 'en'
            ? ['LiberationSerif', 'NotoSansDevanagari']
            : ['Poppins', 'NotoSansDevanagari']) as unknown as string,
        }}
      >
        {profile?.header_mode === 'image' && profile.header_image_url ? (
        <Image src={profile.header_image_url} style={{ width: '100%', objectFit: 'contain' }} />
      ) : profile?.header_mode === 'html' && profile.header_html ? (
        <View>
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
                {!!contact && <Text style={s.headerLine}>{contact}</Text>}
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
                {!!contact && <Text style={s.headerLine}>{contact}</Text>}
              </View>
            )}
          </View>
        ) : null}
        <View style={s.rule} />
        <View style={s.ruleThin} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }}>
          <Text style={{ fontSize: 11, color: '#44403c' }}>
            {opts?.outwardNo ? `${L.outward}: ${opts.outwardNo}` : ''}
          </Text>
          <Text style={{ fontSize: 11, color: '#44403c' }}>
            {L.date}: {dateStr}
          </Text>
        </View>
        {!!(opts?.toName || opts?.toAddress) && (
          <View style={{ marginBottom: 14 }}>
            <Text>{L.to}</Text>
            {!!opts?.toName && <Text style={{ fontWeight: 'bold' }}>{opts.toName}</Text>}
            {!!opts?.toAddress && <Text>{opts.toAddress}</Text>}
          </View>
        )}
        {!!subject && (
          <Text style={s.subject}>
            {`${L.subject}: ${subject}`}
          </Text>
        )}
        {paragraphs.map((p, i) => (
          <Text key={i} style={i === 0 && p.length < 60 ? s.salutation : s.body}>
            {p}
          </Text>
        ))}
        {opts?.closing &&
          (opts.closing.topLines.length > 0 || opts.closing.bottomLines.length > 0) && (
            <View
              style={{
                marginTop: 30, alignSelf: 'flex-end', width: '45%',
                alignItems: 'center', textAlign: 'center',
              }}
            >
              {opts.closing.topLines.map((line, i) => (
                <Text key={i} style={{ textAlign: 'center' }}>{line}</Text>
              ))}
              {profile?.signature_url ? (
                <Image
                  src={profile.signature_url}
                  style={{ height: 48, objectFit: 'contain', marginTop: 8 }}
                />
              ) : (
                <View style={{ height: 34 }} />
              )}
              {opts.closing.bottomLines.map((line, i) => (
                <Text
                  key={i}
                  style={{ textAlign: 'center', fontWeight: line.bold ? 'bold' : 'normal' }}
                >
                  {line.text}
                </Text>
              ))}
            </View>
          )}
        {profile?.footer_mode === 'image' && profile.footer_image_url ? (
          <Image src={profile.footer_image_url} style={{ width: '100%', objectFit: 'contain', marginTop: 40 }} />
        ) : profile?.footer_mode === 'html' && profile.footer_html ? (
          <Text style={s.footer}>{htmlToTextLines(profile.footer_html).join('  ·  ')}</Text>
        ) : (
          !!profile?.footer_text && <Text style={s.footer}>{profile.footer_text}</Text>
        )}
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}
