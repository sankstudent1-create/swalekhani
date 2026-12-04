// ─────────────────────────────────────────────
// components/letterpad/LetterPdfDocument.tsx
// ── Srot-quality TRUE-VECTOR PDF for Swalekhani letters ──
// @react-pdf/renderer, real vector text (selectable, sharp at any
// zoom — never a rasterised screenshot), true A4 pages
// (595.28 x 841.89 pt via size="A4"), page numbers, and embedded
// fonts. Imported DYNAMICALLY by page.tsx generatePDF (code-split),
// so @react-pdf/renderer and the fonts stay out of the main bundle.
// If vector generation throws, page.tsx falls back to the existing
// raster html2canvas+jsPDF path — the user always gets a PDF.
//
// PARITY WITH THE PAPER (LetterPaper.tsx + LetterPaper.module.css)
// — this document mirrors the on-screen paper, not just its content:
//  * Sizes are converted from the paper's CSS px at the paper's own
//    scale: the paper is 794px wide for a 595.28pt A4 page, so
//    1px = 0.75pt. Body 13.5px → ~10.5pt, header 14px → 10.5pt, etc.
//    Page padding 36pt ≈ the paper's 44–46px side padding, so the
//    PDF content width (523pt) ≈ the paper's body width (526pt).
//  * The header, divider, meta row and footer follow the selected
//    layout (Type-A…F) and footer design, exactly as the paper does
//    — a Type-C letter (blue #06038D headings, side logos, tricolor
//    strip) does NOT come out identical to a Type-A letter.
//  * The paper's selected font (FONT_MAP) maps to the closest
//    embedded PDF font (see resolvePdfFont). Latin serif paper
//    fonts (EB Garamond / Source Serif 4) map to Liberation Serif;
//    DM Sans / Outfit map to Poppins (both geometric sans).
//  * Marathi letters use Baloo 2 (merged Devanagari+Latin static
//    instances, weights 400/700, built from Google Fonts' Baloo 2
//    variable font) — see the Marathi note below.
//  * EMPTY fields render NOTHING. The paper shows grey placeholders
//    as editing affordances; a PDF is an export, so placeholders
//    must never print as if they were real text.
//  * Body numbering is preserved EXACTLY as the paper shows it.
//  * Personal letters (officeType 'personal') get NO header and NO
//    divider, like the paper; their signature shows the name only.
//  * Doctor letters get the patient vitals strip instead of the
//    To/meta rows, like the paper, plus the medico-legal note.
//  * Logos/signatures: <Image> supports PNG/JPEG only — so uploads
//    are converted to PNG at upload time (Sidebar) and again at PDF
//    time (page.tsx generatePDF), and SVG/WebP/GIF logos now render
//    instead of vanishing. Uploaded logos render in the header AND
//    as the ghost watermark (only when a logo exists). Draggable
//    logo positions from the paper are NOT reproduced — a PDF is a
//    static export, so logos sit in their layout slots
//    (centred / left / right).
//  * Signature space: the paper's fixed 60px sigSpace is reserved
//    in the PDF too (45pt), so a printed letter always has room
//    to sign, with or without a digital signature image.
//  * Header spacing follows the paper's own numbers (header top
//    padding, divider margins, Type-B min-height, body line-height
//    2.1) — the old 40pt page top padding and 8pt divider bottom
//    margins were the visible drift vs the preview.
//  * Known gaps vs the paper (documented, not hidden): the advocate
//    scales-of-justice emblem and curved band are not drawn (the
//    divider falls back to a thin line); the NGO side bar is not
//    drawn (only the credentials strip); the doctor ℞ badge is not
//    drawn (the ℞ glyph is absent from the embedded fonts); the
//    paper's DM Mono meta/ref text uses the built-in Courier font.
// ─────────────────────────────────────────────
// MARATHI FONT — why Baloo 2, not Noto Sans Devanagari:
// Noto Sans Devanagari Regular is a light design, and Devanagari
// glyphs render optically smaller than Latin at the same point
// size — so Marathi PDFs looked thin and dull next to the phone
// preview (which uses a heavier system Devanagari). Baloo 2 is a
// Devanagari-first design with much heavier strokes and a larger
// x-height, and it is used at 12pt (vs 10.5pt Latin) with 1.9 line
// height, so Marathi text has the same visual weight and presence
// as the preview. Hindi letters keep Noto Sans Devanagari (their
// verified PDF is unchanged) unless the paper font is a serif
// Devanagari (fd2/ft), which maps to Noto Serif Devanagari.
// ─────────────────────────────────────────────
import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  Image,
  Font,
  StyleSheet,
  Svg,
  Path,
  Circle,
  pdf,
} from '@react-pdf/renderer';
import type { AppState, LetterForm, TemplateType } from '@/types/letterpad';
import { dedupeHeaderLines, headerLinesEqual, headerDeptRedundant } from '@/lib/letterpad/headerLines';
import { detectLetterLang, effectiveLetterLang } from '@/lib/letterpad/language';
import { langLabels, type AILang } from '@/lib/letterpad/typeProtocols';

// ── Fonts (same pattern as Srot's registerPdfFonts: base='' in the
// browser resolves to /fonts/… under public/; a node render check
// passes the absolute public/ directory as base) ─────────────
let fontsRegistered = false;
export function registerLetterPdfFonts(base = '') {
  if (fontsRegistered) return;
  fontsRegistered = true;
  const reg = (family: string, regular: string, bold: string, semibold?: string) => {
    Font.register({
      family,
      fonts: [
        { src: `${base}/fonts/${regular}`, fontWeight: 400 },
        ...(semibold ? [{ src: `${base}/fonts/${semibold}`, fontWeight: 600 }] : []),
        { src: `${base}/fonts/${bold}`, fontWeight: 700 },
      ],
    });
  };
  reg('Poppins', 'Poppins-Regular.ttf', 'Poppins-Bold.ttf', 'Poppins-SemiBold.ttf');
  reg('NotoSansDevanagari', 'NotoSansDevanagari-Regular.ttf', 'NotoSansDevanagari-Bold.ttf', 'NotoSansDevanagari-SemiBold.ttf');
  reg('NotoSerifDevanagari', 'NotoSerifDevanagari-Regular.ttf', 'NotoSerifDevanagari-Bold.ttf');
  reg('LiberationSerif', 'LiberationSerif-Regular.ttf', 'LiberationSerif-Bold.ttf');
  // Baloo 2: merged Devanagari+Latin static instances (Google Fonts
  // variable font, instantiated at wght 400/700, subsets merged with
  // fontTools — verified: 128 Devanagari + 95 Latin glyphs each).
  // The 600 instance is instantiated the same way (audit S5).
  reg('Baloo2', 'Baloo2-Regular.ttf', 'Baloo2-Bold.ttf', 'Baloo2-SemiBold.ttf');
  // Audit S3: the paper's other fonts had no PDF font and silently
  // fell through to Poppins/Liberation Serif. DM Sans (fn), EB
  // Garamond (fg) and Source Serif 4 (fs) are variable fonts from
  // Google Fonts, instantiated to static 400/700 with fontTools
  // (opsz pinned: DM Sans 14, Source Serif 4 12); Tiro Devanagari
  // Hindi (ft) is static Regular-only, so the same file serves
  // both weights (bold renders in regular weight, as on paper).
  reg('DMSans', 'DMSans-Regular.ttf', 'DMSans-Bold.ttf');
  reg('EBGaramond', 'EBGaramond-Regular.ttf', 'EBGaramond-Bold.ttf');
  reg('SourceSerif4', 'SourceSerif4-Regular.ttf', 'SourceSerif4-Bold.ttf');
  reg('TiroDevanagariHindi', 'TiroDevanagariHindi-Regular.ttf', 'TiroDevanagariHindi-Regular.ttf');
  // Multi-language fonts (live 2026-11-28): Noto Sans static
  // instances (400/700, wdth pinned to 100) for every Indian script
  // plus Arabic and a Latin+Cyrillic Noto Sans for Russian. CJK
  // (Chinese/Japanese/Korean) has no embedded font — those fonts are
  // ~8MB each and cannot be bundled; CJK letters render in the
  // preview and the PNG export (browser system fonts) and fall back
  // in the vector PDF.
  reg('NotoSansBengali', 'NotoSansBengali-Regular.ttf', 'NotoSansBengali-Bold.ttf');
  reg('NotoSansTamil', 'NotoSansTamil-Regular.ttf', 'NotoSansTamil-Bold.ttf');
  reg('NotoSansTelugu', 'NotoSansTelugu-Regular.ttf', 'NotoSansTelugu-Bold.ttf');
  reg('NotoSansGujarati', 'NotoSansGujarati-Regular.ttf', 'NotoSansGujarati-Bold.ttf');
  reg('NotoSansGurmukhi', 'NotoSansGurmukhi-Regular.ttf', 'NotoSansGurmukhi-Bold.ttf');
  reg('NotoSansKannada', 'NotoSansKannada-Regular.ttf', 'NotoSansKannada-Bold.ttf');
  reg('NotoSansMalayalam', 'NotoSansMalayalam-Regular.ttf', 'NotoSansMalayalam-Bold.ttf');
  reg('NotoSansOriya', 'NotoSansOriya-Regular.ttf', 'NotoSansOriya-Bold.ttf');
  reg('NotoNaskhArabic', 'NotoNaskhArabic-Regular.ttf', 'NotoNaskhArabic-Bold.ttf');
  reg('NotoSans', 'NotoSans-Regular.ttf', 'NotoSans-Bold.ttf');
}

// ── Script → PDF font (multi-language, live 2026-11-28) ──
// Each non-Latin script gets its embedded Noto font. Latin-script
// languages use the paper's Latin font (resolved separately).
// CJK has no embedded font (see the register note above) — it falls
// back to NotoSans, which has no CJK glyphs, so a CJK vector PDF
// shows missing glyphs; the PNG export is the working path there.
const SCRIPT_PDF_FONT: Record<string, string> = {
  bn: 'NotoSansBengali', as: 'NotoSansBengali',
  ta: 'NotoSansTamil', te: 'NotoSansTelugu', gu: 'NotoSansGujarati',
  pa: 'NotoSansGurmukhi', kn: 'NotoSansKannada', ml: 'NotoSansMalayalam',
  or: 'NotoSansOriya', ur: 'NotoNaskhArabic', ar: 'NotoNaskhArabic',
  ru: 'NotoSans', zh: 'NotoSans', ja: 'NotoSans', ko: 'NotoSans',
};

/** The PDF font family for a letter written in this language. */
function scriptFontForLang(lang: string | undefined): string | null {
  if (!lang) return null;
  return SCRIPT_PDF_FONT[lang] || null;
}

// A single regex that splits a string into runs of each non-Latin
// script (used by SegText). Latin text falls between the runs.
const SCRIPT_RUN = /([\u0900-\u097F]+|[\u0980-\u09FF]+|[\u0B80-\u0BFF]+|[\u0C00-\u0C7F]+|[\u0A80-\u0AFF]+|[\u0A00-\u0A7F]+|[\u0C80-\u0CFF]+|[\u0D00-\u0D7F]+|[\u0600-\u06FF]+|[\u0B00-\u0B7F]+|[\u0400-\u04FF]+|[\u4E00-\u9FFF]+|[\u3040-\u30FF]+|[\uAC00-\uD7AF\u1100-\u11FF]+)/g;

/** Which script a text run belongs to (for SegText font picking). */
function scriptOfRun(run: string): string | null {
  const c = run.charCodeAt(0);
  if (c >= 0x0900 && c <= 0x097F) return 'deva';
  if (c >= 0x0980 && c <= 0x09FF) return 'bn';
  if (c >= 0x0B80 && c <= 0x0BFF) return 'ta';
  if (c >= 0x0C00 && c <= 0x0C7F) return 'te';
  if (c >= 0x0A80 && c <= 0x0AFF) return 'gu';
  if (c >= 0x0A00 && c <= 0x0A7F) return 'pa';
  if (c >= 0x0C80 && c <= 0x0CFF) return 'kn';
  if (c >= 0x0D00 && c <= 0x0D7F) return 'ml';
  if (c >= 0x0600 && c <= 0x06FF) return 'ar';
  if (c >= 0x0B00 && c <= 0x0B7F) return 'or';
  if (c >= 0x0400 && c <= 0x04FF) return 'ru';
  if (c >= 0x4E00 && c <= 0x9FFF) return 'cjk';
  if ((c >= 0x3040 && c <= 0x30FF)) return 'cjk';
  if ((c >= 0xAC00 && c <= 0xD7AF) || (c >= 0x1100 && c <= 0x11FF)) return 'cjk';
  return null;
}

// ── Language detection ────────────────────────────────────
// Shared with the paper (src/lib/letterpad/language.ts, audit S2):
// both scan the letter's own text (sal/cls/body/sub) for
// Hindi/Marathi markers. The old PDF detector scanned toD/sn too
// and returned 'hi' for any Devanagari, so a Devanagari signatory
// name in an English letter made the PDF render Hindi labels/fonts
// while the paper stayed English.
const DEVANAGARI = /[\u0900-\u097F]/;
function letterLang(form: LetterForm, aiLang?: string): AILang {
  return effectiveLetterLang(aiLang, form);
}

// ── Paper font → PDF font ───────────────────────────────
// state.font is FONT_MAP's key in LetterPaper: '' = Outfit/Poppins
// sans, fg = EB Garamond, fs = Source Serif 4, fd2 = Poppins +
// Noto Serif Devanagari, ft = Tiro Devanagari Hindi, fn = DM Sans.
function resolvePdfFont(lang: AILang, fontClass: string): {
  family: string; bodySize: number; bodyLineHeight: number;
} {
  // Devanagari body matches the paper (audit S4): 13.5px = 10.125pt
  // at line-height 2.1 — the old 11.5/12pt at 1.9 was 14–18% larger
  // and wrapped earlier than the preview.
  // Any other non-Latin script uses its embedded Noto font at the
  // same Devanagari body size (the scripts share the metrics).
  const scriptFont = scriptFontForLang(lang);
  if (scriptFont && lang !== 'mr' && lang !== 'hi') {
    return { family: scriptFont, bodySize: 10.125, bodyLineHeight: 2.1 };
  }
  if (lang === 'mr') {
    // Marathi override (see header note): Baloo 2 — EXCEPT when the
    // user picked Poppins ('fd2', the Devanagari default): then the
    // Poppins pairing wins (Noto Serif Devanagari for the script,
    // Poppins Latin), so a chosen Poppins font actually looks like
    // Poppins in PDF.
    if (fontClass === 'fd2') {
      return { family: 'NotoSerifDevanagari', bodySize: 10.125, bodyLineHeight: 2.1 };
    }
    return { family: 'Baloo2', bodySize: 10.125, bodyLineHeight: 2.1 };
  }
  if (lang === 'hi') {
    if (fontClass === 'fd2' || fontClass === 'ft') {
      return { family: 'NotoSerifDevanagari', bodySize: 10.125, bodyLineHeight: 2.1 };
    }
    return { family: 'NotoSansDevanagari', bodySize: 10.125, bodyLineHeight: 2.1 };
  }
  // Audit S3: the paper's real fonts now (was Liberation Serif for
  // fg/fs and Poppins for fn/ft). Tiro Devanagari Hindi covers both
  // scripts, so it serves an English 'ft' letter too.
  if (fontClass === 'fg') {
    return { family: 'EBGaramond', bodySize: 10.5, bodyLineHeight: 2.1 };
  }
  if (fontClass === 'fs') {
    return { family: 'SourceSerif4', bodySize: 10.5, bodyLineHeight: 2.1 };
  }
  if (fontClass === 'fn') {
    return { family: 'DMSans', bodySize: 10.5, bodyLineHeight: 2.1 };
  }
  if (fontClass === 'ft') {
    return { family: 'TiroDevanagariHindi', bodySize: 10.5, bodyLineHeight: 2.1 };
  }
  return { family: 'Poppins', bodySize: 10.5, bodyLineHeight: 2.1 };
}

// ── Script-aware text ────────────────────────────────────
// No single embedded font covers both scripts: Poppins and
// Liberation Serif have 0 Devanagari glyphs, and Noto Sans/Serif
// Devanagari have 0 Latin letters (verified with fontTools — only
// Baloo 2 covers both). The browser paper hides this with per-glyph
// fallback; a PDF does not fall back, so a Devanagari header on an
// otherwise English letter (or an English proper noun inside a Hindi
// body) used to render as an invisible Helvetica fallback. SegText
// therefore splits every user-content string into Devanagari and
// Latin fragments and sets each fragment's font explicitly:
//   Latin fragment → Poppins (or Liberation Serif for fg/fs papers)
//   Devanagari fragment → Baloo 2 (Marathi), Noto Serif/Sans
//     Devanagari (Hindi), Noto Sans Devanagari (stray Devanagari in
//     an otherwise English letter).
// Static labels are single-script by construction (they localise
// with the body language), so they keep the plain <Text> path.
function resolvePdfScriptFonts(lang: AILang, fontClass: string): {
  latin: string; deva: string; byScript: Record<string, string>;
} {
  // Audit S3: the Latin fragment font is the paper's real font now.
  // Tiro Devanagari Hindi covers both scripts, so it serves both.
  const latin = fontClass === 'fg' ? 'EBGaramond'
    : fontClass === 'fs' ? 'SourceSerif4'
    : fontClass === 'fn' ? 'DMSans'
    : fontClass === 'ft' ? 'TiroDevanagariHindi'
    : 'Poppins';
  // Per-script fonts for every non-Latin script (live 2026-11-28).
  // Devanagari keeps its lang/fontClass pairing below; the rest use
  // their Noto font. CJK falls back to NotoSans (no CJK glyphs —
  // see the register note; the PNG export is the working path).
  const byScript: Record<string, string> = {
    bn: 'NotoSansBengali', as: 'NotoSansBengali', ta: 'NotoSansTamil',
    te: 'NotoSansTelugu', gu: 'NotoSansGujarati', pa: 'NotoSansGurmukhi',
    kn: 'NotoSansKannada', ml: 'NotoSansMalayalam', or: 'NotoSansOriya',
    ar: 'NotoNaskhArabic', ru: 'NotoSans', cjk: 'NotoSans',
  };
  if (fontClass === 'ft') return { latin: 'TiroDevanagariHindi', deva: 'TiroDevanagariHindi', byScript };
  if (lang === 'mr') {
    // Poppins choice ('fd2') keeps Poppins Latin + Noto Serif
    // Devanagari; every other Marathi font keeps Baloo 2.
    if (fontClass === 'fd2') return { latin: 'Poppins', deva: 'NotoSerifDevanagari', byScript };
    return { latin: 'Baloo2', deva: 'Baloo2', byScript };
  }
  if (lang === 'hi') {
    const deva = fontClass === 'fd2' ? 'NotoSerifDevanagari' : 'NotoSansDevanagari';
    return { latin, deva, byScript };
  }
  // A non-Devanagari letter: the letter's own script font is the
  // deva slot too, so a single-script field renders in it.
  const own = scriptFontForLang(lang);
  return { latin, deva: own || 'NotoSansDevanagari', byScript };
}

function SegText({ fonts, text, style, latinOverride }: {
  fonts: { latin: string; deva: string; byScript?: Record<string, string> };
  text: string;
  style?: any;
  // Meta/ref/signature-contact rows mirror the paper's DM Mono:
  // Latin fragments stay Courier there, Devanagari still switches.
  latinOverride?: string;
}) {
  const fontForRun = (run: string): string => {
    const s = scriptOfRun(run);
    if (!s) return latinOverride || fonts.latin;
    if (s === 'deva') return fonts.deva;
    return (fonts.byScript && fonts.byScript[s]) || fonts.deva;
  };
  const parts = text.split(SCRIPT_RUN).filter(Boolean);
  // Audit S1: a single-fragment field used to return a bare <Text>
  // inheriting the parent's font — a pure-Devanagari field in an
  // English letter (or pure-Latin in a Hindi letter) inherited a
  // font with zero glyphs for that script and rendered invisible.
  // Always set the fragment's own font, even for one fragment.
  if (parts.length <= 1) {
    return <Text style={[style, { fontFamily: parts.length === 1 ? fontForRun(parts[0]) : (latinOverride || fonts.latin) }]}>{text}</Text>;
  }
  return (
    <Text style={style}>
      {parts.map((p, i) => (
        <Text key={i} style={{ fontFamily: fontForRun(p) }}>
          {p}
        </Text>
      ))}
    </Text>
  );
}

// Only PNG/JPEG data URIs are usable in <Image> (see header note).
// PNG is guaranteed at the call site (the Sidebar converts uploads
// via toPngDataUrl, the signature pad exports canvas PNG, and the
// download path converts again) — so a non-PNG/JPEG src here means
// a new source slipped through, and it warns loudly instead of
// silently dropping the image (audit S23).
function usableImage(src: string | null | undefined): string | null {
  if (!src) return null;
  if (/^data:image\/(png|jpeg|jpg)/i.test(src)) return src;
  if (typeof console !== 'undefined') console.warn('[letterpad] unusable image (not PNG/JPEG data-URI), dropped from PDF:', src.slice(0, 60));
  return null;
}

// Paper token logic for the Type-B name/org dedupe (same titles
// stripped as LetterPaper's normNameTokens).
const TITLE_WORDS = new Set(['dr', 'adv', 'advocate', 'mr', 'mrs', 'ms', 'shri', 'smt']);
function nameTokens(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z\u0900-\u097f0-9\s]/g, ' ').split(/\s+/)
    .filter(Boolean).filter((w) => !TITLE_WORDS.has(w));
}
function snSameAsE1(sn: string, e1: string): boolean {
  const a = nameTokens(sn);
  const b = nameTokens(e1);
  if (!a.length || !b.length) return false;
  const bSet = new Set(b);
  return a.every((t) => bSet.has(t));
}

// Paper footer design default: D → minimal, otherwise classic.
type FooterDesign = 'classic' | 'modern' | 'minimal' | 'tricolor' | 'executive';
function footerDesignOf(state: AppState): FooterDesign {
  return state.footerDesign || (state.tpl === 'D' ? 'minimal' : 'classic');
}

// Paper's romantic-personal suppression: To/Sub labels hidden when
// the letter reads as a romantic personal letter.
function isRomanticPersonal(state: AppState): boolean {
  if (state.officeType !== 'personal') return false;
  const f = state.form;
  const hay = (s: string) => s.toLowerCase();
  return hay(f.sal).includes('dearest') || hay(f.sal).includes('darling')
    || hay(f.sal).includes('प्रियतम') || hay(f.cls).includes('forever')
    || hay(f.sub).includes('love') || hay(f.sub).includes('heart')
    || hay(f.toD).includes('love');
}

const BLUE = '#06038D';
const SAFFRON = '#FF6600';

const styles = StyleSheet.create({
  page: {
    // No paddingTop here: the Page sets it inline (28pt official,
    // 30pt personal) — a value here would be dead code shadowed by
    // that override (live 2026-11-28 audit: paddingTop 40 sat here
    // unused while line 743 set 12).
    // Content reserve from the page bottom (audit S17): 64pt =
    // footer bottom 10 + tallest footer height ~47 (executive,
    // two rows) + 7pt gap. The old 56pt let long content run into
    // the executive footer.
    paddingBottom: 64,
    paddingHorizontal: 36,
    backgroundColor: '#ffffff',
    color: '#111111',
  },
  watermarkWrap: {
    position: 'absolute',
    top: 290,
    left: 158,
    width: 280,
    height: 280,
  },
  // ── Headers ──
  // Paper top rows: Type-A/E/F show the File No. at the top-left
  // (hATop, 12px mono + 5px margin) — the PDF used to drop that
  // row, so its header block started shorter than the preview's.
  // The row is 72px (54pt) tall on paper: the .hARslot spacer
  // reserves the right-logo space whether or not a logo is
  // attached, so with fno filled the org block drops 72px + 5px
  // (audit A1, 2026-11-28). The fixed height reproduces that drop
  // (54 + 4pt margin = 58pt vs the paper's 57.75pt).
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', height: 54, marginBottom: 4 },
  headerTopFno: { fontSize: 9, fontFamily: 'Courier' },
  // Header rhythm (live 2026-11-27, measured): a lineHeight number
  // in react-pdf MULTIPLIES the font's natural line height instead
  // of the font size, so lineHeight 1.5 on this View opened a 28pt
  // pitch between 10.5pt header lines while the paper's CSS
  // line-height 1.5 gives ~21px at 14px — the export looked far
  // airier than the preview. No lineHeight here: the natural ~1.6em
  // pitch matches the paper. Same for the address/name styles
  // below — their lineHeights inflated the same way.
  headerCenter: { alignItems: 'center', textAlign: 'center', marginBottom: 6 },
  headerHi: { fontSize: 10.5, fontWeight: 700, marginBottom: 1 },
  headerHiC: { fontSize: 14.25, fontWeight: 700, color: BLUE, marginBottom: 1 },
  headerHiD: { fontSize: 16.5, fontWeight: 700, color: BLUE, marginBottom: 1 },
  // Audit S6: explicit per-template header line-heights, from the
  // paper's CSS (the PDF's natural ~1.5em pitch was ~1.25pt/line
  // airier). The pitch between two header lines is the UPPER
  // line's lineHeight x fontSize + its 1pt marginBottom, so the
  // multiplier is (paper pitch - 1) / fontSize. A: e1 14px at 1.5
  // + 2px margin-top = 15.56pt pitch -> 1.39; e2/e3 12.5px ->
  // 15.56pt -> 1.62. C: .hCMid 1.4 — sn 15px -> 17.25pt -> 1.44,
  // sd 11px -> 13.05pt -> 1.46. A addr: .hAAddr 1.6 (single Text,
  // no margin between its lines). B addr: .hBAddr 1.8. D addr:
  // .hDAddr 1.75. (The dept line shares headerSub with e2/e3, so
  // it stays ~1pt tighter than the paper's 13.5px dept pitch.)
  headerEn: { fontSize: 10.5, fontWeight: 700, lineHeight: 1.39, marginBottom: 1 },
  headerEnC: { fontSize: 11.25, fontWeight: 700, color: BLUE, lineHeight: 1.44, marginBottom: 1 },
  headerEnD: { fontSize: 9.75, fontWeight: 600, color: '#222222', marginBottom: 1 },
  headerDept: { fontSize: 10, fontWeight: 700, marginBottom: 1 },
  // Audit S5: the paper's e2/e3/sd/divn are 600, not 400 — the
  // style carried no fontWeight, so they rendered regular.
  headerSub: { fontSize: 9, fontWeight: 600, lineHeight: 1.62, marginBottom: 1 },
  headerSubC: { fontSize: 8.25, color: '#444444', lineHeight: 1.46, marginBottom: 1 },
  headerAddrRight: { fontSize: 9, color: '#444444', textAlign: 'right', lineHeight: 1.6, marginTop: 2 },
  headerAddrB: { fontSize: 8.5, color: '#333333', textAlign: 'right', lineHeight: 1.8 },
  headerLogoSide: { width: 52, height: 52 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, position: 'relative' },
  headerRowD: { flexDirection: 'row', marginBottom: 6, position: 'relative' },
  headerMidC: { flex: 1, textAlign: 'center' },
  headerNamesD: { flex: 1, justifyContent: 'center' },
  headerScD: { fontSize: 7.875, color: '#666666', marginBottom: 1 },
  headerAddrD: { textAlign: 'right', fontSize: 8, color: '#444444', lineHeight: 1.75, minWidth: 130 },
  headerAddrDDept: { fontSize: 9.75, fontWeight: 700, color: '#222222' },
  // CIRCULAR badge (Type-F): a fixed-height box, so its background
  // paints a small badge like the paper's instead of the whole line
  // box (live 2026-11-27). No fixed height: a 10pt box clipped the
  // 7pt text to zero width (the box rendered as a bare 10pt square
  // with no CIRCULAR text, live 2026-11-28 harness). The text's
  // lineHeight 1 keeps the box tight around the glyphs.
  circularBadgeBox: { backgroundColor: BLUE, marginLeft: 8, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 2, justifyContent: 'center', alignSelf: 'center' },
  circularBadgeText: { color: '#ffffff', fontSize: 7, fontWeight: 700, lineHeight: 1 },
  // ── Dividers ──
  // Margin rule (live 2026-11-28, measured from the rendered PDF):
  // the paper's divider margins are measured from the PAGE edge
  // (the 794px paper has no horizontal padding), but this PDF's
  // content box already carries 36pt of padding. So a paper margin
  // of 36px (= 27pt from the page edge) needs marginHorizontal -9
  // here (27 - 36), and a paper margin of 0 (full width) needs -36.
  // The old 27 made every divider 72pt too narrow — the thin line
  // under the advocate band measured 468pt wide against the paper's
  // 542pt, visibly inset while the band spanned full width.
  dblLine: { borderTopWidth: 2, borderTopColor: BLUE, marginHorizontal: -9 },
  // Paper dividers carry NO bottom margin — the meta row / body
  // padding below supplies the gap. The old 8pt bottom margins
  // here pushed every PDF header block 8pt further from the meta
  // row than the preview shows.
  singleLine: { borderTopWidth: 1, borderTopColor: '#555555', marginHorizontal: -9, marginTop: 3 },
  solidLine: { borderTopWidth: 2, borderTopColor: BLUE, marginHorizontal: -36 },
  saffronLine: { borderTopWidth: 3, borderTopColor: SAFFRON, marginHorizontal: -36 },
  // Audit D4: the advocate divider is a curved band + thin line.
  // The paper's band is a 6px gradient (#92400e → #d97706 →
  // #92400e), margins 0 44px, radius 2 — react-pdf has no
  // gradients, so a solid #d97706 4.5pt band with the same margins
  // (44px = 33pt, 3pt inside the 36pt content edge). The PDF used
  // to return only the thin line.
  advocateBand: { height: 4.5, backgroundColor: '#d97706', borderRadius: 1.5, marginHorizontal: -3 },
  thinLine: { borderTopWidth: 1, borderTopColor: '#444444', marginHorizontal: -9, marginTop: 2 },
  triStrip: { flexDirection: 'row', height: 3, marginBottom: 0, marginHorizontal: -36 },
  tri1: { flex: 1, backgroundColor: '#FF9933' },
  tri2: { flex: 1, backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#eeeeee', borderBottomWidth: 1, borderBottomColor: '#eeeeee' },
  tri3: { flex: 1, backgroundColor: '#138808' },
  // ── Meta rows ──
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    fontSize: 8.5,
    color: '#333333',
    backgroundColor: '#FAFAF5',
    borderBottomWidth: 1,
    borderBottomColor: '#dddddd',
    marginBottom: 12,
  },
  metaPersonal: { justifyContent: 'flex-end', backgroundColor: 'transparent', borderBottomWidth: 0, paddingHorizontal: 8 },
  // ── Body blocks ──
  // Audit D1: the paper's vitals strip is a green box (#f0fdf4 bg,
  // #bbf7d0 border, radius 4, margins 6px 44px 10px, 11px #166534)
  // in a 2fr 1fr 1fr 1.2fr 1.2fr grid — the PDF was a plain
  // full-width 9pt row with cyan borders. The 44px side margin is
  // 33pt, 3pt inside the PDF's 36pt content edge, hence the -3.
  vitalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 3,
    paddingVertical: 4.5,
    paddingHorizontal: 9,
    marginTop: 4.5,
    marginHorizontal: -3,
    marginBottom: 7.5,
    fontSize: 8.25,
    color: '#166534',
  },
  // Audit D5: the paper's NGO credentials badge is a two-part flex
  // badge (#f0fdfa bg, #ccfbf1 border, 10px #0f766e 600, margins
  // 0 44px 8px) — the PDF flattened it to one centred 9pt #444
  // line. The 🏛 emoji is dropped: no embedded font has it.
  ngoBadge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f0fdfa',
    borderWidth: 1,
    borderColor: '#ccfbf1',
    borderRadius: 2.25,
    paddingVertical: 3,
    paddingHorizontal: 9,
    marginHorizontal: -3,
    marginBottom: 6,
    fontSize: 7.5,
    color: '#0f766e',
    fontWeight: 600,
  },
  // (ngoStrip was the old flattened single-line badge — replaced
  // by ngoBadge above, audit D5.)
  toBlock: { marginBottom: 10 },
  toLabel: { fontSize: 10, fontWeight: 700, textDecoration: 'underline', marginBottom: 2 },
  // Audit S5: the paper's To name and closing are 600, not 700.
  toName: { fontSize: 10, fontWeight: 600, marginBottom: 1 },
  toAddr: { fontSize: 10, color: '#333333', lineHeight: 1.85 },
  // Single-paragraph subject (see subject render below): label +
  // text flow as one paragraph, exactly like the paper's inline row.
  subPara: {
    borderBottomWidth: 1,
    borderBottomStyle: 'dashed',
    borderBottomColor: '#aaaaaa',
    paddingBottom: 4,
    marginBottom: 10,
  },
  subLabel: { fontSize: 10, fontWeight: 700 },
  subText: { fontSize: 10, fontWeight: 700, textTransform: 'uppercase' },
  refBlock: { fontSize: 9, color: '#444444', marginBottom: 10 },
  salBlock: { fontSize: 10.5, fontWeight: 700, marginBottom: 8 },
  para: {
    textAlign: 'justify',
    // Paragraph gap (audit S7, measured 2026-11-28): the paper's
    // paragraphs are separated by a full blank line — one line box
    // of 28.35px (13.5px x 2.1) = 42.5pt from the last line of one
    // paragraph to the first line of the next. The PDF's line box
    // is 22.05pt (10.5pt x 2.1), so marginBottom is 42.5 - 22.05
    // = ~20pt. (The audit's draft value of 13pt left the gap ~7pt
    // short; verified against the harness render: 22.05 + 20 =
    // 42pt, matching the paper's blank line.)
    marginBottom: 20,
  },
  closingWrap: { alignSelf: 'flex-end', width: 200, alignItems: 'center', marginTop: 12 },
  // Audit S5: the paper's closing is 600, not 700.
  closingBlock: { fontSize: 10.5, fontWeight: 600, textAlign: 'center', marginBottom: 4 },
  // Paper reserves a fixed 60px (45pt) signature space whether or
  // not a signature image exists — the PDF used to collapse it to
  // nothing when no image was set, leaving no room to sign the
  // printed letter. This reserves the same space; an image sits
  // bottom-aligned inside it, like the paper's sigSpace.
  sigSpacePdf: { height: 45, justifyContent: 'flex-end', alignItems: 'center', marginBottom: 2 },
  sigImg: { width: 150, height: 42, objectFit: 'contain' },
  sigName: { fontSize: 11, fontWeight: 700, textAlign: 'center', marginTop: 2 },
  sigLine: { fontSize: 9.5, color: '#333333', textAlign: 'center', marginTop: 1 },
  sigDept: { fontSize: 9, color: '#444444', textAlign: 'center', marginTop: 1 },
  sigContact: { fontSize: 8.5, color: '#666666', textAlign: 'center', marginTop: 2 },
  // Audit D2: the paper's medico-legal note is red #dc2626, 9px
  // 700, letter-spacing 0.08em, 6pt top margin — the PDF was cyan
  // with a 14pt top margin. (Its position is already right: after
  // the signature, like the paper.)
  medicoNote: { fontSize: 9, fontWeight: 700, color: '#dc2626', letterSpacing: 0.08, textAlign: 'center', marginTop: 6 },
  listHead: { fontSize: 10, fontWeight: 700, textDecoration: 'underline', marginTop: 5, marginBottom: 4 },
  listItem: { fontSize: 10, lineHeight: 1.9, marginBottom: 1, paddingLeft: 14 },
  enclBlock: { fontSize: 10, lineHeight: 1.9, marginTop: 5 },
  endorseBox: {
    // Paper .endorseBlock sits 42px (31.5pt) from the page edge,
    // 4.5pt left of this page's 36pt content edge (audit S11) —
    // the negative horizontal margin reproduces that inset.
    marginTop: 5, marginHorizontal: -4.5, borderWidth: 1, borderColor: '#bbbbbb',
    backgroundColor: '#f9f8f4', paddingHorizontal: 9, paddingVertical: 6,
  },
  endorseHead: { fontSize: 7.5, fontWeight: 700, textTransform: 'uppercase', borderBottomWidth: 1, borderBottomColor: '#dddddd', paddingBottom: 3, marginBottom: 3 },
  endorseText: { fontSize: 9.5, lineHeight: 1.6 },
  // ── Footer (NO brand — Issue 1). Content mirrors the paper's
  // footer grid (dept • city–PIN • contact). No page number: the
  // paper never shows one (audit S15, 2026-11-28).
  // Audit S17: the footer sits ~10pt from the page edge (was 28),
  // and the content reserve (paddingBottom, page style) is sized
  // from the tallest footer — the executive footer is ~47pt tall,
  // so 10 + 47 + 7 = 64pt; the old 56pt let long content collide
  // with the executive footer.
  footer: {
    position: 'absolute',
    bottom: 10,
    left: 36,
    right: 36,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10.5,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  footerClassic: { borderTopWidth: 2, borderTopColor: '#002147', backgroundColor: '#f8f9fa' },
  footerModern: { borderTopWidth: 1, borderTopColor: '#e2e8f0', color: '#64748b' },
  footerMinimal: { borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.08)', color: '#64748b' },
  footerTricolor: { borderTopWidth: 2.5, borderTopColor: '#FF671F' },
  footerTricolorGreen: { height: 2, backgroundColor: '#046A38' },
  footerExecutive: { borderTopWidth: 2, borderTopColor: '#1e293b', backgroundColor: '#f8fafc' },
  footerText: { fontSize: 8.5, color: '#475569' },
  // The footer text cell flexes and wraps inside its own cell.
  // (An earlier design reserved a fixed 74pt cell for a "Page X
  // of Y" number; the paper never shows page numbers, so the
  // number and its cell were removed 2026-11-28, audit S15/S19 —
  // which also fixed the minimal footer sitting ~37pt off-centre.)
  footerTextCell: { flex: 1, flexShrink: 1 },
});

// ── Advocate scales emblem (Type-B, audit B2) ────────────────
// The paper's AdvocateScalesEmblem is an inline SVG (48px, #d97706)
// in a 72px slot at the top of the centred block; the PDF had
// neither. Replicated with react-pdf's Svg primitives, same paths.
function AdvocateScalesSvg() {
  const c = '#d97706';
  return (
    <Svg width={36} height={36} viewBox="0 0 64 64">
      <Path d="M32 6 L32 54 M20 54 L44 54 M16 16 L48 16" stroke={c} strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Circle cx={32} cy={10} r={3} fill={c} />
      <Path d="M16 16 L10 32 M16 16 L22 32 M10 32 Q16 38 22 32 Z" stroke={c} strokeWidth={1.8} fill="none" />
      <Path d="M48 16 L42 32 M48 16 L54 32 M42 32 Q48 38 54 32 Z" stroke={c} strokeWidth={1.8} fill="none" />
      <Path d="M8 48 Q4 32 14 20 M56 48 Q60 32 50 20" stroke={c} strokeWidth={1.5} strokeDasharray="2,2" fill="none" />
    </Svg>
  );
}

// ── Attached logos, at the paper's positions ────────────────
// Shared by the Header (official letters) and the personal branch
// (audit S24: personal letters lost their logos entirely — the
// paper renders DraggableLogo unconditionally). The paper is 794px
// wide, the PDF page 595.28pt, so paper px × 0.75 = pt; the
// containing block's top sits at the page paddingTop, subtracted
// below, so the offset must track paddingTop (28 official, 30
// personal). Rendered last so they paint over the text, like the
// paper's draggable logos.
const LOGO_SCALE = 595.28 / 794;
function logoViewsFor(state: AppState, paddingTop: number) {
  const logoL = usableImage(state.logoL);
  const logoR = usableImage(state.logoR);
  const logoSlots: Array<{ side: string; src: string | null; pos: { x: number; y: number; w: number } | undefined; def: { x: number; y: number; w: number } }> = [
    { side: 'L', src: logoL, pos: state.posL, def: { x: 42, y: 48, w: 68 } },
    { side: 'R', src: logoR, pos: state.posR, def: { x: 656, y: 48, w: 68 } },
  ];
  return logoSlots.flatMap(({ side, src, pos, def }) => {
    if (!src) return [];
    const p = pos || def;
    return [(
      <Image key={side} src={src} style={{
        position: 'absolute',
        left: p.x * LOGO_SCALE - 36,
        top: p.y * LOGO_SCALE - paddingTop,
        width: p.w * LOGO_SCALE,
        height: p.w * LOGO_SCALE,
        // Audit S22: the paper uses objectFit 'contain' — the PDF
        // forced the logo into a square, stretching non-square
        // logos. Contain letterboxes it inside the square instead.
        objectFit: 'contain',
      }} />
    )];
  });
}

// ── Prescription mark ℞ (doctor letters, audit D3) ────────────
// The paper shows a 26px Times #0891b2 ℞ badge instead of "Sub:"
// for doctor letters. No embedded font has U+211E, so it is drawn
// (stem + bowl + leg + the diagonal cross-stroke), 19.5pt = 26px.
function RxMark() {
  const c = '#0891b2';
  return (
    <Svg width={19.5} height={19.5} viewBox="0 0 24 24">
      <Path d="M6 3 V21 M6 3 H12.5 A4.5 4.5 0 0 1 12.5 12 H6 M9 12 L16 21 M17 3 L5 21" stroke={c} strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

// ── Medical cross watermark (doctor / clinic letters, audit S21) ──
// The paper's MedicalWatermark SVG (280px, opacity 0.028, centred).
// The PDF used to show an invented logo ghost watermark instead
// (removed below) and no medical mark at all.
function MedicalWatermarkSvg() {
  const c = '#0891b2';
  // Opacity on the Svg itself (0.028, the paper's .medicalWatermark):
  // a wrapping View's opacity did not reach the Svg children — the
  // mark rendered bold and dark instead of faint.
  return (
    <Svg width={280} height={280} viewBox="0 0 100 100" opacity={0.028}>
      <Path d="M42 20h16v18h18v16H58v18H42V54H24V38h18V20z" fill={c} opacity={0.4} />
      <Path d="M50 5 L50 95 M35 25 Q50 35 65 25 M35 45 Q50 55 65 45 M35 65 Q50 75 65 65" stroke={c} strokeWidth={2} fill="none" />
      <Circle cx={50} cy={12} r={5} fill={c} />
    </Svg>
  );
}

// ── Advocate enrolment badge (audit A2) ────────────────────────
// The paper's .advocateEnrolment: 11px/600 #92400e on #fef3c7,
// 1px #fde68a border, padding 2px 8px, radius 3. The PDF rendered
// it as plain 9pt grey text.
function EnrolmentBadge({ text, style }: { text: string; style?: any }) {
  return (
    <View style={[{ backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fde68a', borderRadius: 3, paddingVertical: 2, paddingHorizontal: 8, alignSelf: 'center' }, style]}>
      <Text style={{ fontSize: 8.25, fontWeight: 600, color: '#92400e' }}>{text}</Text>
    </View>
  );
}

function Header({ state, fonts }: { state: AppState; fonts: { latin: string; deva: string } }) {
  const form = state.form;
  const tpl = state.tpl as TemplateType;
  const logoL = usableImage(state.logoL);
  const logoR = usableImage(state.logoR);
  const logo = logoL || logoR;
  // 'legal' counts as advocate: the Sidebar offers 'legal' (no
  // 'advocate' button) and the legal preset is the advocate
  // letterhead — `=== 'advocate'` alone made the scales emblem
  // unreachable from the UI (live 2026-11-28 retest). Matches
  // typeProtocols' legalPreset condition.
  const isAdvocate = state.officeType === 'legal' || state.officeType === 'advocate';
  // Header dedupe, shared with the paper (headerLines.ts): an AI
  // that fills Line 1 AND Line 2 identically used to print the
  // company name twice, and a dept line repeating the company
  // printed it a third time. Duplicates hide from the rendered
  // header only; form values stay intact.
  const hiLine = dedupeHeaderLines([form.h1, form.h2]).join(' / ');
  const e1e2Dup = headerLinesEqual(form.e1, form.e2);
  const e3Dup = headerLinesEqual(form.e3, form.e1) || headerLinesEqual(form.e3, form.e2);
  // A dept line that IS the office address adds nothing: the
  // address block already prints it (live 2026-11-27 screenshot:
  // "Gangamasla Branch Post Office" printed as the dept line AND
  // in the address line). Hidden from the header only, like the
  // other dedupes; the value stays in the form/signature/footer.
  const deptDupCompany = headerDeptRedundant(form.dept, [form.e1, form.e2, form.e3, form.ofc]);
  const logoViews = logoViewsFor(state, 28);
  const addrParts = [form.ofc?.trim(), form.city?.trim()].filter(Boolean) as string[];
  if (addrParts.length === 2 && addrParts[0].toLowerCase() === addrParts[1].toLowerCase()) addrParts.pop();
  const addr = addrParts.join(', ') + (form.pin?.trim() ? (addrParts.length ? ` – ${form.pin.trim()}` : form.pin.trim()) : '');
  const contact = [form.ph?.trim() ? `Phone: ${form.ph.trim()}` : '', form.em?.trim(), form.wb?.trim()]
    .filter(Boolean).join('  ·  ');
  const hasHeader = Boolean(
    logo || hiLine || form.e1?.trim() || form.e2?.trim() || form.e3?.trim() || form.dept?.trim()
    || form.divn?.trim() || form.enrolmentNo?.trim() || form.sn?.trim() || form.sh?.trim()
    || form.sd?.trim() || addr || contact,
  );
  if (!hasHeader) return null;

  // Type-C/D person blocks: sh / sn / sd / dept / sc (the paper's C
  // header shows NO e1/e2/office/city — mirrored faithfully here).
  const personLinesC = (
    <View style={styles.headerMidC}>
      {form.sh?.trim() ? <SegText fonts={fonts} text={form.sh.trim()} style={styles.headerHiC} /> : null}
      {form.sn?.trim() ? <SegText fonts={fonts} text={form.sn.trim()} style={styles.headerEnC} /> : null}
      {form.sd?.trim() ? <SegText fonts={fonts} text={form.sd.trim()} style={styles.headerSubC} /> : null}
      {/* C renders the dept line unconditionally (audit C1): the
          paper's C never shows e1/e2/ofc separately, so the dept
          line IS the org line — the A/E/F dup guard hid it when
          dept == e1, leaving the org name out of the header. */}
      {form.dept?.trim() ? <SegText fonts={fonts} text={form.dept.trim()} style={styles.headerSubC} /> : null}
      {form.sc?.trim() ? <SegText fonts={fonts} text={form.sc.trim()} style={styles.headerSubC} /> : null}
      {form.enrolmentNo?.trim() ? <EnrolmentBadge text={form.enrolmentNo.trim()} /> : null}
    </View>
  );
  const personLinesD = (
    <View style={styles.headerNamesD}>
      {form.sh?.trim() ? <SegText fonts={fonts} text={form.sh.trim()} style={styles.headerHiD} /> : null}
      {form.sn?.trim() ? <SegText fonts={fonts} text={form.sn.trim()} style={styles.headerEnD} /> : null}
      {form.sd?.trim() ? <SegText fonts={fonts} text={form.sd.trim()} style={styles.headerSubC} /> : null}
      {/* Constituency uses its own style (audit D2): the paper's
          .hDCn is 10.5px (7.875pt) #666, not the #444 8.25pt of
          headerSubC. */}
      {form.sc?.trim() ? <SegText fonts={fonts} text={form.sc.trim()} style={styles.headerScD} /> : null}
      {form.enrolmentNo?.trim() ? <EnrolmentBadge text={form.enrolmentNo.trim()} style={{ alignSelf: 'flex-start' }} /> : null}
    </View>
  );

  if (tpl === 'C') {
    return (
      <View style={styles.headerRow}>
        {/* Side slots stay empty when no logo is attached (paper
            rule: the C header reserves the space either way); the
            attached logos render at the paper's positions below. */}
        <View style={styles.headerLogoSide} />
        {personLinesC}
        <View style={styles.headerLogoSide} />
        {logoViews}
      </View>
    );
  }
  if (tpl === 'D') {
    return (
      <View style={[styles.headerRowD, { gap: 9 }]}>
        {/* Left logo slot (audit D1): the paper's .hDLogo reserves
            70px (52.5pt) whether or not a logo is attached; without
            it the names started at the content edge and an attached
            logo painted over them. */}
        <View style={styles.headerLogoSide} />
        {personLinesD}
        <View style={styles.headerAddrD}>
          {form.dept?.trim() && !deptDupCompany ? <SegText fonts={fonts} text={form.dept.trim()} style={styles.headerAddrDDept} /> : null}
          {form.ofc?.trim() ? <SegText fonts={fonts} text={form.ofc.trim()} /> : null}
          {(form.city?.trim() || form.pin?.trim()) ? (
            <SegText fonts={fonts} text={[form.city?.trim(), form.pin?.trim()].filter(Boolean).join(' – ')} />
          ) : null}
          {form.ph?.trim() ? <SegText fonts={fonts} text={form.ph.trim()} /> : null}
          {form.em?.trim() ? <SegText fonts={fonts} text={form.em.trim()} /> : null}
          {form.wb?.trim() ? <SegText fonts={fonts} text={form.wb.trim()} /> : null}
        </View>
        {logoViews}
      </View>
    );
  }
  if (tpl === 'B') {
    // Paper Type-B: centred name block + address top-right (absolute
    // on paper). The address sits in the header's top-right corner
    // here too; the centred block flows below it like the paper's
    // min-height header. Organisation header first when filled,
    // personal name skipped only when it duplicates e1 (paper rule).
    const showOrg = Boolean(form.e1?.trim() || form.e2?.trim() || form.e3?.trim() || form.dept?.trim());
    const skipSn = showOrg && form.sn?.trim() && form.e1?.trim() && snSameAsE1(form.sn, form.e1);
    const deptDiffers = Boolean(form.dept?.trim())
      && form.dept.trim().toLowerCase() !== (form.sd?.trim().toLowerCase() || '');
    return (
      // Paper Type-B header has min-height 115px (86pt) — without
      // it a short PDF header collapsed and the divider/meta row
      // sat higher than in the preview.
      <View style={{ position: 'relative', marginBottom: 6, minHeight: 86 }}>
        <View style={{ position: 'absolute', top: 0, right: 0, width: 170 }}>
          <View style={styles.headerAddrB}>
            {form.ofc?.trim() ? <SegText fonts={fonts} text={form.ofc.trim()} /> : null}
            {(form.city?.trim() || form.pin?.trim()) ? (
              <SegText fonts={fonts} text={[form.city?.trim(), form.pin?.trim()].filter(Boolean).join(' – ')} />
            ) : null}
            {form.ph?.trim() ? <SegText fonts={fonts} text={`Tel: ${form.ph.trim()}`} /> : null}
            {form.em?.trim() ? <SegText fonts={fonts} text={form.em.trim()} /> : null}
            {form.wb?.trim() ? <SegText fonts={fonts} text={form.wb.trim()} /> : null}
            {form.dt?.trim() ? <SegText fonts={fonts} text={form.dt.trim()} /> : null}
          </View>
        </View>
        <View style={[styles.headerCenter, { alignItems: 'center' }]}>
          {/* Advocate scales emblem in its 72px (54pt) slot (audit
              B2): the paper's B header starts with the emblem for
              advocate letters; the PDF had neither the slot nor the
              emblem. */}
          {isAdvocate ? (
            <View style={{ width: 54, height: 54, alignItems: 'center', justifyContent: 'center' }}>
              <AdvocateScalesSvg />
            </View>
          ) : null}
          {form.sh?.trim() ? <SegText fonts={fonts} text={form.sh.trim()} style={[styles.headerHi, { fontSize: 13.5 }]} /> : null}
          {showOrg && (
            <>
              {form.e1?.trim() ? <SegText fonts={fonts} text={form.e1.trim()} style={styles.headerEn} /> : null}
              {form.e2?.trim() && !e1e2Dup ? <SegText fonts={fonts} text={form.e2.trim()} style={styles.headerSub} /> : null}
              {form.e3?.trim() && !e3Dup ? <SegText fonts={fonts} text={form.e3.trim()} style={styles.headerSub} /> : null}
              {deptDiffers && !deptDupCompany ? <SegText fonts={fonts} text={form.dept.trim()} style={styles.headerSub} /> : null}
            </>
          )}
          {(!showOrg || form.sn?.trim()) && !skipSn && form.sn?.trim() ? (
            <SegText fonts={fonts} text={form.sn.trim()} style={styles.headerEn} />
          ) : null}
          {form.sd?.trim() ? <SegText fonts={fonts} text={form.sd.trim()} style={styles.headerSub} /> : null}
          {form.enrolmentNo?.trim() ? <EnrolmentBadge text={form.enrolmentNo.trim()} /> : null}
        </View>
        {logoViews}
      </View>
    );
  }
  // Type-A / E / F: top File-No. row (like the paper's hATop)
  // then the centred header (F adds the CIRCULAR badge).
  return (
    <View style={{ position: 'relative' }}>
      {form.fno?.trim() ? (
        <View style={styles.headerTopRow}>
          <SegText fonts={fonts} text={form.fno.trim()} style={styles.headerTopFno} latinOverride="Courier" />
          <View />
        </View>
      ) : null}
    <View style={styles.headerCenter}>
      {hiLine ? <SegText fonts={fonts} text={hiLine} style={styles.headerHi} /> : null}
      {form.e1?.trim() ? <SegText fonts={fonts} text={form.e1.trim()} style={styles.headerEn} /> : null}
      {form.e2?.trim() && !e1e2Dup ? <SegText fonts={fonts} text={form.e2.trim()} style={styles.headerSub} /> : null}
      {form.e3?.trim() && !e3Dup ? <SegText fonts={fonts} text={form.e3.trim()} style={styles.headerSub} /> : null}
      {/* Dept line under the paper's exact condition (audit A3/F1):
          it renders when filled and not a duplicate, OR when no
          org lines exist at all (a blank letter keeps the field
          editable). The F CIRCULAR badge rides on the same div, so
          it shows in the blank-letter case too — the old code hid
          the badge whenever dept was empty. The dept text itself
          renders only when filled. */}
      {((form.dept?.trim() && !deptDupCompany) || !(form.e1?.trim() || form.e2?.trim() || form.e3?.trim())) ? (
        tpl === 'F' ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 1 }}>
            {form.dept?.trim() ? <SegText fonts={fonts} text={form.dept.trim()} style={styles.headerDept} /> : null}
            <View style={styles.circularBadgeBox}>
              <Text style={styles.circularBadgeText}>CIRCULAR</Text>
            </View>
          </View>
        ) : (
          form.dept?.trim() ? <SegText fonts={fonts} text={form.dept.trim()} style={styles.headerDept} /> : null
        )
      ) : null}
      {form.divn?.trim() ? <SegText fonts={fonts} text={form.divn.trim()} style={styles.headerSub} /> : null}
      {form.enrolmentNo?.trim() ? <EnrolmentBadge text={form.enrolmentNo.trim()} /> : null}
      {addr || contact ? (
        // Full-width wrapper: the address must right-align like the
        // paper's hAAddr, but inside the centred headerCenter a bare
        // <Text> shrinks to its content and textAlign has nothing to
        // align against — so the PDF centred it (live 2026-11-27).
        <View style={{ width: '100%' }}>
          <SegText fonts={fonts} text={`${addr}${addr && contact ? '\n' : ''}${contact}`} style={styles.headerAddrRight} />
        </View>
      ) : null}
    </View>
    {logoViews}
    </View>
  );
}

function Divider({ state, isAdvocate }: { state: AppState; isAdvocate: boolean }) {
  const tpl = state.tpl as TemplateType;
  // Paper: advocate divider is a curved band + thin line regardless
  // of layout (audit D4: the band was missing from the PDF).
  if (isAdvocate) {
    return (
      <View>
        <View style={styles.advocateBand} />
        <View style={styles.thinLine} />
      </View>
    );
  }
  if (tpl === 'C') {
    return (
      <View>
        <View style={styles.triStrip}>
          <View style={styles.tri1} />
          <View style={styles.tri2} />
          <View style={styles.tri3} />
        </View>
        <View style={styles.thinLine} />
      </View>
    );
  }
  if (tpl === 'D') return <View style={styles.saffronLine} />;
  if (tpl === 'B') return <View style={styles.solidLine} />;
  // A / E / F: double line + single line, like the paper. react-pdf
  // has no double border style, so the double line is two 1pt rules
  // 2pt apart (audit A4); the paper's is 3px double #06038D.
  return (
    <View>
      <View style={[styles.dblLine, { borderTopWidth: 1 }]} />
      <View style={[styles.dblLine, { borderTopWidth: 1, marginTop: 2 }]} />
      <View style={styles.singleLine} />
    </View>
  );
}

export function LetterPdfDocument({ state }: { state: AppState }) {
  const form = state.form;
  const lang = letterLang(form, state.aiLang);
  const font = resolvePdfFont(lang, state.font || '');
  const fontFamily = font.family;
  const scriptFonts = resolvePdfScriptFonts(lang, state.font || '');
  const tpl = state.tpl as TemplateType;
  const isPersonal = state.officeType === 'personal';
  const isDoctor = state.officeType === 'doctor' || state.officeType === 'clinic';
  const isAdvocate = state.officeType === 'legal' || state.officeType === 'advocate';
  const isNGO = state.officeType === 'ngo-trust';
  const sig = usableImage(state.sigUrl);
  const romantic = isRomanticPersonal(state);
  // Static labels localise with the letter language (live
  // 2026-11-28): every Indian + world language has its own
  // date/copy/enclosures/to/subject/reference labels.
  const labels = langLabels(lang);
  const dateLabel = labels.date;
  const toLabel = labels.to;
  const subLabel = labels.sub;
  const refLabel = labels.ref;
  const copyHead = labels.copy;
  const enclHead = labels.enclosures;
  const endorseHead = lang !== 'en' ? 'अग्रेषित / पृष्ठांकित:' : 'Forwarded / Endorsed to:';

  const addrParts = [form.ofc?.trim(), form.city?.trim()].filter(Boolean) as string[];
  if (addrParts.length === 2 && addrParts[0].toLowerCase() === addrParts[1].toLowerCase()) addrParts.pop();
  const addr = addrParts.join(', ') + (form.pin?.trim() ? (addrParts.length ? ` – ${form.pin.trim()}` : form.pin.trim()) : '');
  const station = form.city?.trim() || '';
  const paragraphs = (form.body || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const copyList = (form.copyTo || []).map((c) => String(c || '').trim()).filter(Boolean);
  const showCopy = state.showCopy && copyList.length > 0;
  const showEncl = state.showEncl && Boolean(form.encl?.trim());
  const showEndorse = state.showEndorse && Boolean(form.endorsement?.trim());
  // Paper footer visibility: explicit showFooter wins, otherwise
  // personal letters have no footer.
  const showFooter = state.showFooter !== undefined ? state.showFooter : !isPersonal;
  const fDesign = footerDesignOf(state);
  const footerContent = [
    form.dept?.trim() || '',
    [form.city?.trim(), form.pin?.trim() ? `PIN: ${form.pin.trim()}` : ''].filter(Boolean).join(' – '),
    [form.ph?.trim() ? `Tel: ${form.ph.trim()}` : '', form.em?.trim(), form.wb?.trim()].filter(Boolean).join(' · '),
  ].filter(Boolean).join('  •  ');
  // Audit S16: the paper's footer is a 3-cell grid (dept 1.2fr,
  // place 1fr, contact 1.2fr, gap 14px) — the PDF joined the three
  // pieces into one string, so a long dept pushed the contact off
  // the line. The classic/modern/tricolor footers use these three
  // cells; the minimal footer stays a single centred line and the
  // executive footer keeps its own two-row layout.
  const footerLocText = [form.city?.trim(), form.pin?.trim() ? `PIN: ${form.pin.trim()}` : ''].filter(Boolean).join(' – ');
  const footerContactText = [form.ph?.trim() ? `Tel: ${form.ph.trim()}` : '', form.em?.trim(), form.wb?.trim()].filter(Boolean).join(' · ');
  // Footer cells — content-sized, not fixed fractions (2026-11-28).
  // The old flex (1.2 / 1 / 1.2, basis 0) capped each cell at ~1/3
  // of the row, so a long department wrapped to a second line even
  // when the city cell was nearly empty and the contact cell was
  // blank — the row had room for one line but the cells could not
  // borrow each other's space (live: "Office of the Member,
  // Environment Committee" wrapped with only "Beed" beside it).
  // Now each cell starts at its own text width (basis auto, outer
  // grow 0) and only shrinks — wrapping — when the three together
  // genuinely exceed the row. The centre cell grows to take the
  // slack so its text stays centred. The paper's .footerGrid uses
  // the same flex, so preview and export match.
  // minWidth 0 is load-bearing: Yoga's default min-width is the
  // text's full unwrapped width, so without it a cell cannot shrink
  // at all and the three texts overlap instead of wrapping.
  const footerCells = (
    <>
      <View style={{ flexGrow: 0, flexShrink: 1, flexBasis: 'auto', minWidth: 0 }}>
        <SegText fonts={scriptFonts} text={form.dept?.trim() || ''} style={[styles.footerText, { fontFamily, fontWeight: 600, color: '#1e293b' }]} />
      </View>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0 }}>
        <SegText fonts={scriptFonts} text={footerLocText} style={[styles.footerText, { fontFamily, textAlign: 'center' }]} />
      </View>
      <View style={{ flexGrow: 0, flexShrink: 1, flexBasis: 'auto', minWidth: 0, marginLeft: 'auto' }}>
        <SegText fonts={scriptFonts} text={footerContactText} style={[styles.footerText, { fontFamily, color: '#64748b', textAlign: 'right' }]} />
      </View>
    </>
  );
  const footerStyle = fDesign === 'modern' ? styles.footerModern
    : fDesign === 'minimal' ? styles.footerMinimal
    : fDesign === 'tricolor' ? styles.footerTricolor
    : fDesign === 'executive' ? styles.footerExecutive
    : styles.footerClassic;

  // Meta row content per layout (paper rules, see LetterPaper):
  // A/E/F: fno | station (city) | date — the header already prints
  // the full office address, so the meta row showing it again
  // printed it twice (live 2026-11-27); the full address survives
  // here only when there is no city to show as the place. B: fno |
  // station (date is in the header). C: fno | station, date. D:
  // fno | date (no station).
  // Personal: date only (label only for Devanagari letters on
  // C/D; bare date otherwise, like the paper). Doctor: no meta row.
  const metaParts: { left: string; mid: string; right: string } | null = (() => {
    if (isDoctor) return null;
    const fno = !isPersonal && form.fno?.trim() ? form.fno.trim() : '';
    const dt = form.dt?.trim() ? `${dateLabel}${form.dt.trim()}` : '';
    const dtBare = form.dt?.trim() ? form.dt.trim() : '';
    if (isPersonal) {
      if (tpl === 'B') return { left: '', mid: '', right: dt };
      // C/D personal and A/E/F personal: label only for Devanagari
      // letters, bare date for English personal letters (paper rule).
      return { left: '', mid: '', right: lang !== 'en' ? dt : dtBare };
    }
    if (tpl === 'B') return { left: fno, mid: '', right: station };
    if (tpl === 'C') {
      return { left: fno, mid: '', right: station && dt ? `${station}, ${dt}` : (station || dt) };
    }
    if (tpl === 'D') return { left: fno, mid: '', right: dt };
    return { left: fno, mid: station || addr, right: dt };
  })();
  const showMeta = metaParts !== null && Boolean(metaParts.left || metaParts.mid || metaParts.right);

  return (
    <Document>
      {/* Page top padding matches the paper (live 2026-11-28, his
          ask: space before the header starts — the header was
          flush at the sheet edge). Both give the first header line
          ~28pt / ~37px of air: paper .hA/.hB/.hC/.hD carry 35px
          top padding (+2px inner), the PDF 28pt here. The old 12pt
          matched the old 10px paper padding; the old 40pt pushed
          every header ~30pt lower than the preview. Personal
          letters keep the paperPersonal 40px (30pt) top. */}
      <Page size="A4" style={[styles.page, { fontFamily, paddingTop: isPersonal ? 30 : 28 }]}>
        {!isPersonal && (
          <>
            <Header state={state} fonts={scriptFonts} />
            <Divider state={state} isAdvocate={isAdvocate} />
          </>
        )}
        {/* Personal letters keep their logos too (audit S24): the
            paper renders DraggableLogo unconditionally, but the PDF
            only rendered logos inside <Header>, which personal
            letters skip. Zero-height relative View, so it takes no
            space; the logos are absolute at the paper's positions. */}
        {isPersonal && (
          <View style={{ position: 'relative', height: 0 }}>
            {logoViewsFor(state, 30)}
          </View>
        )}
        {/* NGO side bar (audit D5): the paper's 6px teal gradient
            bar down the left edge — solid #0f766e here (react-pdf
            has no gradients), fixed so it spans every page. */}
        {isNGO && (
          <View fixed style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4.5, backgroundColor: '#0f766e' }} />
        )}
        {isNGO && (
          <View style={styles.ngoBadge}>
            <Text>NITI Aayog NGO DARPAN ID | 80G &amp; 12A Approved</Text>
            <Text>Regd. Charitable Public Trust</Text>
          </View>
        )}
        {/* Doctor cross watermark (audit S21): the paper shows the
            faint medical SVG for doctor/clinic letters and NO logo
            watermark for anyone — the old logo ghost was invented. */}
        {isDoctor && (
          <View fixed style={styles.watermarkWrap}>
            <MedicalWatermarkSvg />
          </View>
        )}

        {/* Doctor vitals strip replaces To/meta rows, like the paper */}
        {isDoctor && (
          <View style={styles.vitalsRow}>
            <View style={{ flex: 2, flexShrink: 1 }}><SegText fonts={scriptFonts} text={`Pt. Name: ${form.toD?.trim() || ''}`} /></View>
            <View style={{ flex: 1, flexShrink: 1 }}><SegText fonts={scriptFonts} text={`Age/Sex: ${form.ref?.trim() || ''}`} /></View>
            <View style={{ flex: 1, flexShrink: 1 }}><SegText fonts={scriptFonts} text={`Weight: ${form.sp?.trim() || ''}`} /></View>
            <View style={{ flex: 1.2, flexShrink: 1 }}><SegText fonts={scriptFonts} text={`BP/Pulse: ${form.sc?.trim() || ''}`} /></View>
            <View style={{ flex: 1.2, flexShrink: 1 }}><SegText fonts={scriptFonts} text={`Date: ${form.dt?.trim() || ''}`} /></View>
          </View>
        )}

        {/* Meta row: Courier + 8.5pt for official letters (paper's
            DM Mono); personal letters use the letter font at 9.75pt
            (paper personal date is 13px) with no Courier override
            (audit S25). */}
        {showMeta && metaParts && (
          <View style={[styles.metaRow, isPersonal ? [styles.metaPersonal, { fontSize: 9.75 }] : {}, isPersonal ? {} : { fontFamily: 'Courier' }]}>
            {metaParts.left ? <SegText fonts={scriptFonts} text={metaParts.left} latinOverride={isPersonal ? undefined : 'Courier'} /> : <View />}
            {metaParts.mid ? <SegText fonts={scriptFonts} text={metaParts.mid} latinOverride={isPersonal ? undefined : 'Courier'} /> : <View />}
            {metaParts.right ? <SegText fonts={scriptFonts} text={metaParts.right} latinOverride={isPersonal ? undefined : 'Courier'} /> : <View />}
          </View>
        )}

        {/* To block (not for doctor — patient name is in vitals) */}
        {!isDoctor && (form.toD?.trim() || form.toA?.trim()) && (
          <View style={styles.toBlock}>
            {!romantic && <Text style={styles.toLabel}>{toLabel}</Text>}
            {form.toD?.trim() ? <SegText fonts={scriptFonts} text={form.toD.trim()} style={styles.toName} /> : null}
            {form.toA?.trim()
              ? form.toA.split('\n').map((line, i) => (
                <SegText key={i} fonts={scriptFonts} text={line} style={styles.toAddr} />
              ))
              : null}
          </View>
        )}

        {/* Subject — flex row (audit S12): the label is a fixed cell
            and the subject text flexes, so a long subject's wrapped
            lines align under the text start, like the paper's
            .subBlock (flex, gap 8px). Each text is wrapped in a View:
            bare <Text> children of a flex row mis-lay-out in
            react-pdf (the label rendered at the foot of the text
            block, 2026-11-28) — the View wrapper is what makes the
            row behave. flexWrap is explicit: yoga defaults to wrap. */}
        {form.sub?.trim() ? (
          <View style={[styles.subPara, { flexDirection: 'row', flexWrap: 'nowrap', gap: 6, alignItems: 'flex-start' }]}>
            {!romantic && (
              <View style={{ flexShrink: 0 }}>
                {/* Doctor letters show the ℞ badge instead of "Sub:"
                    (audit D3), like the paper's rxBadge. */}
                {isDoctor ? <RxMark /> : <Text style={styles.subLabel}>{subLabel}</Text>}
              </View>
            )}
            <View style={{ flex: 1 }}>
              <SegText fonts={scriptFonts} text={form.sub.trim()} style={styles.subText} />
            </View>
          </View>
        ) : null}

        {/* Reference (not for doctor — ref is Age/Sex in vitals) */}
        {form.ref?.trim() && !isDoctor ? (
          <View style={[styles.refBlock, { fontFamily: 'Courier' }]}>
            <SegText fonts={scriptFonts} text={`${refLabel}${form.ref.trim()}`} latinOverride="Courier" />
          </View>
        ) : null}

        {/* Salutation — comma joined with no space before it */}
        {form.sal?.trim() ? (
          <View style={styles.salBlock}>
            <SegText fonts={scriptFonts} text={`${form.sal.trim()},`} />
          </View>
        ) : null}

        {/* Body — paragraphs verbatim: numbering preserved exactly,
            prose stays prose. Justified, like the paper. The wrapper
            carries the paper's .bodyText min-height (220px = 165pt,
            audit S8): without it a short letter's signature follows
            the body immediately instead of sitting lower on the page. */}
        <View style={{ minHeight: 165 }}>
          {paragraphs.map((p, i) => (
            <SegText
              key={i}
              fonts={scriptFonts}
              text={p}
              style={[styles.para, { fontSize: font.bodySize, lineHeight: font.bodyLineHeight }]}
            />
          ))}
        </View>

        {/* Closing + signature — right block, centred within itself,
            like the paper's closingAndSig. Personal: name only.
            wrap={false} keeps the whole block on one page: a long
            letter must never strand "Yours faithfully," at the foot
            of one page and the signature on the next. */}
        <View wrap={false} style={styles.closingWrap}>
          {form.cls?.trim() ? (
            <View style={styles.closingBlock}>
              <SegText fonts={scriptFonts} text={`${form.cls.trim()},`} />
            </View>
          ) : null}
          <View style={styles.sigSpacePdf}>
            {sig ? <Image src={sig} style={styles.sigImg} /> : null}
          </View>
          {form.sn?.trim() ? <SegText fonts={scriptFonts} text={form.sn.trim()} style={styles.sigName} /> : null}
          {!isPersonal && form.sd?.trim() ? <SegText fonts={scriptFonts} text={form.sd.trim()} style={styles.sigLine} /> : null}
          {!isPersonal && form.dept?.trim() ? <SegText fonts={scriptFonts} text={form.dept.trim()} style={styles.sigDept} /> : null}
          {!isPersonal && (form.sp?.trim() || form.em?.trim()) ? (
            <SegText
              fonts={scriptFonts}
              text={[form.sp?.trim(), form.em?.trim()].filter(Boolean).join(' | ')}
              style={[styles.sigContact, { fontFamily: 'Courier' }]}
              latinOverride="Courier"
            />
          ) : null}
        </View>
        {isDoctor && (
          <Text style={styles.medicoNote}>* NOT FOR MEDICO-LEGAL PURPOSE · VALID FOR 7 DAYS *</Text>
        )}

        {/* Enclosures — before Copy-To, like the paper (audit S9:
            the PDF had Copy-To first, the paper Enclosures first). */}
        {showEncl ? (
          <View style={styles.enclBlock}>
            <SegText fonts={scriptFonts} text={`${enclHead}${form.encl.trim()}`} />
          </View>
        ) : null}

        {/* Copy-To — two-cell rows (audit S26): the number lives in
            its own fixed cell, so a wrapped recipient aligns under
            the text, like the paper's decimal list with hanging
            indent (paper .copyList margin-left 20px = 15pt). The old
            inline "1. text" put wrapped lines under the number. */}
        {showCopy ? (
          <View>
            <Text style={styles.listHead}>{copyHead}</Text>
            {copyList.map((c, i) => (
              <View key={i} style={{ flexDirection: 'row' }}>
                <Text style={[styles.listItem, { width: 15, flexShrink: 0, paddingLeft: 0 }]}>{`${i + 1}.`}</Text>
                <SegText fonts={scriptFonts} text={c} style={[styles.listItem, { flex: 1, paddingLeft: 0 }]} />
              </View>
            ))}
          </View>
        ) : null}

        {/* Endorsement — boxed, like the paper */}
        {showEndorse ? (
          <View style={styles.endorseBox}>
            <Text style={styles.endorseHead}>{endorseHead}</Text>
            <SegText fonts={scriptFonts} text={form.endorsement.trim()} style={styles.endorseText} />
          </View>
        ) : null}

        {/* Footer — NO brand text (Issue 1). Paper footer content
            (dept • city–PIN • contact), once at the end of the
            letter, in the letter's own font — like the paper
            (S20, 2026-12-04: the old `fixed` footer repeated on
            every page). No page number (audit S15). The render-prop
            wrapper returns the footer only on the last page; the
            totals round supplies the real totalPages, so the check
            is exact. View's `render` type omits totalPages, hence
            the cast — the runtime passes it. */}
        <View
          render={(props) => {
            const { pageNumber, totalPages } = props as unknown as {
              pageNumber: number;
              totalPages: number;
            };
            if (pageNumber !== totalPages) return null;
            return showFooter ? (
          fDesign === 'tricolor' ? (
            <View style={[styles.footer, footerStyle, { fontFamily, flexDirection: 'column', alignItems: 'stretch', paddingHorizontal: 0, paddingTop: 0 }]}>
              <View style={styles.footerTricolorGreen} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10.5, paddingTop: 8, paddingHorizontal: 8, flexWrap: 'wrap' }}>
                {footerCells}
              </View>
            </View>
          ) : fDesign === 'executive' ? (
              <View style={[styles.footer, footerStyle, { fontFamily, flexDirection: 'column', alignItems: 'stretch' }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: '#e2e8f0', paddingBottom: 3, flexWrap: 'wrap' }}>
                  <View style={{ flexGrow: 0, flexShrink: 1, flexBasis: 'auto' }}>
                    {/* Executive dept is uppercased on the paper
                        (.footerDeptBold, audit S18). Content-sized
                        like the grid cells (2026-11-28): it used to
                        take flex:1 (basis 0) and could wrap while
                        the city beside it was short. */}
                    <SegText fonts={scriptFonts} text={form.dept?.trim() || ''} style={[styles.footerText, { fontFamily, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.04 }]} />
                  </View>
                  <View style={{ flexShrink: 0 }}>
                    <SegText fonts={scriptFonts} text={[form.city?.trim(), form.pin?.trim() ? `PIN: ${form.pin.trim()}` : ''].filter(Boolean).join(' – ')} style={[styles.footerText, { fontFamily }]} />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 3, flexWrap: 'wrap' }}>
                  <View style={{ flexGrow: 0, flexShrink: 1, flexBasis: 'auto' }}>
                    <SegText fonts={scriptFonts} text={[form.ph?.trim() ? `Tel: ${form.ph.trim()}` : '', form.em?.trim()].filter(Boolean).join(' · ')} style={[styles.footerText, { fontFamily }]} />
                  </View>
                  <View style={{ flexShrink: 0, marginRight: 10 }}>
                    <SegText fonts={scriptFonts} text={form.wb?.trim() || ''} style={[styles.footerText, { fontFamily }]} />
                  </View>
                </View>
              </View>
            ) : fDesign === 'minimal' ? (
              <View style={[styles.footer, footerStyle, { fontFamily, justifyContent: 'center' }]}>
                <View style={styles.footerTextCell}>
                  <SegText fonts={scriptFonts} text={footerContent} style={[styles.footerText, { fontFamily, textAlign: 'center' }]} />
                </View>
              </View>
            ) : (
              // Wrap, don't overlap (2026-11-28): the footer cells
              // are content-sized (basis auto), and Yoga does not
              // shrink a basis-auto cell below its text width — so
              // when the three together exceed the row, a no-wrap
              // row let the texts overlap instead of wrapping. With
              // wrap, the overflowing cell drops to a second line
              // whole instead of colliding.
              <View style={[styles.footer, footerStyle, { fontFamily, flexWrap: 'wrap' }]}>
                {footerCells}
              </View>
            )
            ) : null;
          }}
        />
      </Page>
    </Document>
  );
}

/** Build the vector PDF Blob for the current letter state.
    fontsBase: '' in the browser (→ /fonts/… under public/);
    a render check passes the absolute public/ directory. */
export async function buildLetterPdfBlob(
  { state, fontsBase = '' }: { state: AppState; fontsBase?: string },
) {
  registerLetterPdfFonts(fontsBase);
  const blob = await pdf(<LetterPdfDocument state={state} />).toBlob();
  return blob;
}
