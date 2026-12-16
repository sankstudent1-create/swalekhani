/**
 * Letter closing / signature block — single source of truth shared by
 * the campaign preview, the print PDF (lib/dashboard/pdf.tsx), the
 * email HTML + PDF attachment (lib/dashboard/server.ts, email-pdf.tsx)
 * and the communication-profile preview, so all four always agree.
 *
 * Alignment (user clarification, 2026-12-16): the block sits on the
 * RIGHT side of the letter, and the lines INSIDE the block are
 * CENTRE-aligned within the block's own width (~45% of the page) —
 * not flush right, and not centred across the whole page. Renderers
 * implement that with: block margin-left:auto / alignSelf:flex-end,
 * width 45%, text-align:center inside.
 *
 * Closing styles (communication profile, item 10):
 *  - 'letter' (default, existing behaviour): "Yours faithfully," /
 *    भवदीय, / आपला विश्वासू, + sign + name + designation + organisation.
 *  - 'notice': no "Yours faithfully" — "For <organisation>" + sign +
 *    name + "Authorised Signatory" + designation.
 *  - 'custom': the profile's own closing text lines + sign + name +
 *    designation + organisation.
 */
export type ClosingStyle = 'letter' | 'notice' | 'custom';
export type LetterLang = 'en' | 'hi' | 'mr';

export interface ClosingProfile {
  name?: string;
  designation?: string;
  organisation?: string;
  signature_name?: string;
  signature_url?: string;
  closing_style?: string;
  closing_text?: string;
}

export interface ClosingBlock {
  style: ClosingStyle;
  /** Lines above the signature image (e.g. "Yours faithfully,"). */
  topLines: string[];
  /** Lines below the signature image, in order. `bold` = signatory name. */
  bottomLines: { text: string; bold?: boolean }[];
}

export const LETTER_CLOSING: Record<LetterLang, string> = {
  en: 'Yours faithfully,',
  hi: 'भवदीय,',
  mr: 'आपला विश्वासू,',
};

const NOTICE_LABELS: Record<
  LetterLang,
  { forOrg: (org: string) => string; authorised: string }
> = {
  en: { forOrg: (org) => `For ${org}`, authorised: 'Authorised Signatory' },
  hi: { forOrg: (org) => `${org} की ओर से`, authorised: 'अधिकृत हस्ताक्षरकर्ता' },
  mr: { forOrg: (org) => `${org} करिता`, authorised: 'अधिकृत स्वाक्षरीकर्ता' },
};

export function closingStyleOf(profile?: ClosingProfile | null): ClosingStyle {
  const s = (profile?.closing_style || 'letter').toLowerCase();
  return s === 'notice' || s === 'custom' ? s : 'letter';
}

/** Resolve the closing block for a profile + letter language.
 *  Returns null when there is no profile/signatory to print. */
export function resolveClosing(
  profile: ClosingProfile | null | undefined,
  lang: LetterLang = 'en'
): ClosingBlock | null {
  if (!profile) return null;
  const signatory = (profile.signature_name || profile.name || '').trim();
  const org = (profile.organisation || '').trim();
  const designation = (profile.designation || '').trim();
  const style = closingStyleOf(profile);
  if (!signatory && !org && style !== 'custom') return null;

  if (style === 'notice') {
    const L = NOTICE_LABELS[lang];
    const bottom: ClosingBlock['bottomLines'] = [];
    if (signatory) bottom.push({ text: signatory, bold: true });
    bottom.push({ text: L.authorised, bold: !signatory });
    if (designation && designation.toLowerCase() !== L.authorised.toLowerCase())
      bottom.push({ text: designation });
    return {
      style,
      topLines: org ? [L.forOrg(org)] : [],
      bottomLines: bottom,
    };
  }

  if (style === 'custom') {
    const custom = (profile.closing_text || '')
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (custom.length) {
      const bottom: ClosingBlock['bottomLines'] = [];
      if (signatory) bottom.push({ text: signatory, bold: true });
      if (designation) bottom.push({ text: designation });
      if (org) bottom.push({ text: org });
      return { style, topLines: custom, bottomLines: bottom };
    }
    // Custom chosen but no text yet — fall through to letter style so
    // the letter never loses its closing.
  }

  const bottom: ClosingBlock['bottomLines'] = [];
  if (signatory) bottom.push({ text: signatory, bold: true });
  if (designation) bottom.push({ text: designation });
  if (org) bottom.push({ text: org });
  return { style: 'letter', topLines: [LETTER_CLOSING[lang]], bottomLines: bottom };
}

/** Plain-text closing lines (email text part / WhatsApp-style text). */
export function closingPlainLines(block: ClosingBlock | null): string[] {
  if (!block) return [];
  return [...block.topLines, ...block.bottomLines.map((l) => l.text)];
}
