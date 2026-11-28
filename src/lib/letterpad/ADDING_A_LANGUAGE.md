# Adding a new letter language (audit L10)

Adding a language (say Gujarati, `gu`) touches every layer. Work
through this list in order; each step names the single place to
change, so the new language cannot drift between prompt, detection,
rendering and UI.

## 1. The language itself
- Extend `AILang` in `src/lib/letterpad/typeProtocols.ts` (`en | mr | hi | bi`
  today) with the new code.
- Add the new language to `LANG_SAL` / `LANG_CLS` defaults
  (`typeProtocols.ts`, next to `LANG_SAL`) — the salutation and
  closing used when a type has no override.

## 2. Per-type salutation / closing
- Fill `salutation` and `closing` for all 18 types in
  `TYPE_PROTOCOLS` (`typeProtocols.ts`). Every type now defines all
  four languages — a new language must be added to every map, or
  that type falls back to the `LANG_SAL` / `LANG_CLS` default.

## 3. Prompt (single source of truth)
- Add the language note to `protocolPrompt` (`typeProtocols.ts`) —
  this is the ONLY language instruction the model receives. There
  is no client-side prompt anymore (the old `buildPrompt` in
  `aiService.ts` was retired; the route owns the prompt).
- The route's language section (`src/app/api/generate-letter/route.ts`,
  "BILINGUAL & LANGUAGE ACCURACY") also names the language — keep
  it in sync with `protocolPrompt`.

## 4. Detection
- Add the new language to `detectBriefLang` (`typeProtocols.ts`):
  a Devanagari-script check if it uses Devanagari, otherwise a
  romanised word list (words that do not occur in ordinary
  English) scored against the brief, plus the explicit-name check
  (`descLower.includes('<language>')`).
- If the language is a bilingual second language, widen
  `secondLang: 'mr' | 'hi'` in `detectBriefLang` and in
  `protocolPrompt`'s signature.

## 5. Localisation helpers (`typeProtocols.ts`)
- Extend `RECIPIENT_LOCALISATION` with the generic designations
  in the new language (exact-match only).
- Extend `localiseDate` (month names + the `MONTH_NAMES_BY_NUM`
  map) so dates localise.
- Extend `buildFallbackBody` with a fallback body in the new
  language (used when the model fails).

## 6. Selectors
- Add the option to the Sidebar language dropdown
  (`Sidebar.tsx`, the `aiLang` select) and to the AI modal's
  language bar (`AIChatAssistant.tsx`, the `selectedLang` union
  and the button list).

## 7. Fonts and rendering
- Register an embedded font covering the new script in
  `LetterPdfDocument.tsx` (`ensureFontsRegistered` / `public/fonts/`)
  and extend `resolvePdfFont` / `resolvePdfScriptFonts`.
- Extend the shared detector (`src/lib/letterpad/language.ts`):
  add the new language's markers to `detectLetterLang`, and add
  the language to `effectiveLetterLang`'s stored-language branch
  so a stored `aiLang` wins over the markers.
- `SegText`'s script split (`LetterPdfDocument.tsx`) is
  Devanagari-only (`[\u0900-\u097F]`); a non-Devanagari script
  needs its own range and font mapping there.
- Add the paper labels / placeholders and font options
  (`LetterPaper.tsx` label table, `constants.ts` font options).

## 8. UI chrome
- Add the new language to `src/lib/letterpad/uiStrings.ts`
  (`UiLang`, the `EN`/`MR`/`HI` tables, `uiLangFor`) so the
  Sidebar AI section and the modal render in it.

## 9. Type detection keywords
- Add brief-keyword regexes to `detectLetterType`
  (`typeProtocols.ts`) if the new language has type-specific
  words (e.g. the Marathi/Hindi RTI keywords).

## Verify
- `npx tsc --noEmit` clean.
- Unit-check `detectBriefLang`, `salutationFor` / `closingFor`,
  `localiseDate` and `localiseRecipient` for the new language.
- Harness-render a letter in the new language
  (`scripts/pdf-harness.mts` — add a scenario) and confirm the
  labels, fonts and body render; check `pdffonts` embeds the new
  font and nothing else.
- Live-generate one letter per common type in the new language
  on a preview deploy and confirm the paper and the PDF agree.
