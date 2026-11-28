// ── Letter language detection (shared by paper + PDF, audit S2) ──
// The paper and the PDF used to guess the language differently: the
// paper scanned only sal/cls/body/sub for Hindi/Marathi markers,
// while the PDF scanned sal/cls/body/sub/toD/sn and returned 'hi'
// for ANY Devanagari without Marathi markers. A Devanagari signatory
// name in an otherwise English letter therefore made the PDF render
// Hindi labels/fonts while the paper stayed English. Both now use
// this one detector, over the same fields the paper always used
// (sal/cls/body/sub — the letter's own text, not names).
//   'mr' — a Marathi marker is present (आपला नम्र / आपली नम्र /
//     विनंती / मुख्याध्यापक / प्राचार्य)
//   'hi' — a Hindi marker is present (भवदीय / भवदीया / सेवा में)
//   any other supported language — its script is present in the text
//   'en' — no marker. (A script without a marker still renders
//     correctly: SegText sets the font per fragment, so only the
//     labels stay English — exactly like the paper, which also needs
//     a marker for its localised labels.)
import { LANG_META, ALL_LANGS, type AILang } from './typeProtocols';

export type LetterLang = AILang;

const MARATHI_MARKERS = /आपला नम्र|आपली नम्र|विनंती|मुख्याध्यापक|प्राचार्य/;
const HINDI_MARKERS = /भवदीय|भवदीया|सेवा में/;

export function detectLetterLang(fields: { sal?: string | null; cls?: string | null; body?: string | null; sub?: string | null }): LetterLang {
  const text = `${fields.sal || ''} ${fields.cls || ''} ${fields.body || ''} ${fields.sub || ''}`;
  if (MARATHI_MARKERS.test(text)) return 'mr';
  if (HINDI_MARKERS.test(text)) return 'hi';
  // Any other supported non-Latin script present in the text names
  // its language (Bengali/Assamese share a script — Bengali wins;
  // Arabic script — Urdu wins; the explicit aiLang disambiguates).
  const scriptLang = ALL_LANGS.find((c) => {
    const m = LANG_META[c];
    return m.script && m.script.test(text);
  });
  if (scriptLang) return scriptLang;
  return 'en';
}

// Audit L8: the language the letter was actually generated in,
// stored on the state (aiLang) by the generation that produced it.
// When it is a non-English language it wins over the marker
// detector — a Marathi letter with no marker would otherwise keep
// English labels. 'en' and 'bi' fall through to the detector: a
// bilingual letter keeps English labels (its salutation/closing stay
// English), and a manually typed Devanagari letter still gets its
// localised labels from the text.
export function effectiveLetterLang(
  aiLang: string | undefined,
  fields: { sal?: string | null; cls?: string | null; body?: string | null; sub?: string | null }
): LetterLang {
  if (aiLang && aiLang !== 'en' && aiLang !== 'bi' && (ALL_LANGS as string[]).includes(aiLang)) return aiLang as AILang;
  return detectLetterLang(fields);
}
