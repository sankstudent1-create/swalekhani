// ─────────────────────────────────────────────
// lib/site-i18n/translations.ts
// ─────────────────────────────────────────────
// In-house site translations (live 2026-11-28): one
// file per language in ./lang/. English is the source of
// truth; every other language must have exactly the same
// keys (TypeScript enforces it via SiteStrings). A
// language that has not been translated yet falls back
// to English here — replace its import with the real
// file as translations land.
import type { SiteLang, SiteStrings } from "./types";
import { EN } from "./lang/en";
import { HI } from "./lang/hi";
import { MR } from "./lang/mr";
import { BN } from "./lang/bn";
import { TA } from "./lang/ta";
import { TE } from "./lang/te";
import { GU } from "./lang/gu";
import { PA } from "./lang/pa";
import { KN } from "./lang/kn";
import { ML } from "./lang/ml";
import { UR } from "./lang/ur";
import { OR } from "./lang/or";
import { AS } from "./lang/as";
import { ES } from "./lang/es";
import { FR } from "./lang/fr";
import { DE } from "./lang/de";
import { PT } from "./lang/pt";
import { AR } from "./lang/ar";
import { RU } from "./lang/ru";
import { ZH } from "./lang/zh";
import { JA } from "./lang/ja";
import { KO } from "./lang/ko";
import { IT } from "./lang/it";
import { TR } from "./lang/tr";
import { NL } from "./lang/nl";

export const SITE_STRINGS: Record<SiteLang, SiteStrings> = {
  en: EN,
  hi: HI,
  mr: MR,
  bn: BN,
  ta: TA,
  te: TE,
  gu: GU,
  pa: PA,
  kn: KN,
  ml: ML,
  ur: UR,
  or: OR,
  as: AS,
  es: ES,
  fr: FR,
  de: DE,
  pt: PT,
  ar: AR,
  ru: RU,
  zh: ZH,
  ja: JA,
  ko: KO,
  it: IT,
  tr: TR,
  nl: NL,
};
