// ─────────────────────────────────────────────
//  types/letterpad.ts  –  All shared TypeScript types for Letterpad
// ─────────────────────────────────────────────

export type TemplateType = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type OfficeType =
  | 'corporate' | 'startup' | 'personal' | 'legal' | 'healthcare'
  | 'complaint' | 'rti' | 'company' | 'school' | 'doctor' | 'shop'
  | 'advocate' | 'ca-accountant' | 'real-estate-dealer' | 'coaching-classes'
  | 'clinic' | 'restaurant-hotel' | 'ngo-trust' | 'contractor-builder'
  | 'housing-society' | 'freelancer'
  | string;
export type FontClass = '' | 'fg' | 'fs' | 'fd2' | 'ft' | 'fn';
export type SigMode = 'draw' | 'type' | 'upload';
export type LogoSide = 'L' | 'R';
export type AILetterType =
  | 'corporate' | 'invitation' | 'complaint' | 'rti' | 'rti_reply' | 'circular' | 'reminder'
  | 'forwarding' | 'scn' | 'noc' | 'appreciation' | 'notice'
  | 'advisory' | 'student_app'
  | 'heritage_personal' | 'romantic' | 'citizen_app' | 'personal'
  | 'custom' | 'auto';
export type AILanguage = 'en' | 'hi' | 'mr' | 'bi';

// ── Letter form state (all sidebar fields) ──────────────
export interface LetterForm {
  // Company/Office
  h1: string;       // Hindi line 1
  h2: string;       // Hindi line 2
  e1: string;       // English line 1
  e2: string;       // English line 2
  e3: string;       // English line 3 (e.g. Ministry of Communications under Department of Posts / Government of India)
  dept: string;
  divn: string;
  ofc: string;
  city: string;
  pin: string;
  ph: string;
  em: string;
  wb: string;
  enrolmentNo?: string; // Bar Council Enrolment / Medical Reg / Statutory Reg No
  // Signatory
  sn: string;       // Name
  sd: string;       // Designation
  sp: string;       // Phone
  sh: string;       // Hindi name
  sc: string;       // Constituency
  // Letter meta
  fno: string;
  dt: string;
  toD: string;
  toA: string;
  sub: string;
  ref: string;
  sal: string;
  cls: string;
  // Body
  body: string;
  // Extras
  encl: string;
  copyTo: string[];
  endorsement: string;
}

// ── Logo position/size on paper ─────────────────────────
export interface LogoPos {
  x: number;
  y: number;
  w: number;
  placed: boolean;
}

export type FooterDesign = 'classic' | 'modern' | 'minimal' | 'tricolor' | 'executive';

// ── Full app state ──────────────────────────────────────
export interface AppState {
  tpl: TemplateType;
  font: FontClass;
  officeType: OfficeType;
  logoL: string | null;   // data URI
  logoR: string | null;
  posL: LogoPos;
  posR: LogoPos;
  sigUrl: string | null;
  sigMode: SigMode;
  showEncl: boolean;
  showCopy: boolean;
  showEndorse: boolean;
  showFooter?: boolean;
  footerDesign?: FooterDesign;
  form: LetterForm;
  aiTick?: number;
  // Sidebar AI Generation Mode ('content' = Body-Only, 'full' =
  // Entire Letterhead). Stored here — not in Sidebar local state —
  // so the draft autosave/restore keeps it across a page reload.
  aiMode?: 'content' | 'full';
  // Sidebar AI Letter Type and Language, stored here for the same
  // reason as aiMode: previously they were Sidebar local state, so
  // a reload reset them to Corporate/English even while the draft
  // content (e.g. a Marathi student application) was restored —
  // misrepresenting the restored draft. A confirmed New-clear
  // resets them to the defaults via INITIAL_STATE, like aiMode.
  aiType?: string;
  aiLang?: string;
  // Fields the user explicitly typed in the sidebar or on the paper
  // this session. Fully-AI generation preserves exactly these fields
  // and replaces everything else AI-owned.
  userEditedFields: string[];
  // Fields applied by an office preset the user explicitly chose
  // (Company/Doctor/Legal/...). Defect 6 resolution: preset fields
  // are user-set, but a LOWER tier than typed fields — in Full mode
  // a preset value survives when the model gives nothing for that
  // field, while a model value or a brief-named sender still beats
  // it. Previous AI output is in neither list, so it is replaced.
  presetFields?: string[];
  // Incremented by resetLetter ("New"). The sidebar watches it to
  // clear the "Describe what you need" prompt box, which lives in
  // Sidebar local state and otherwise survived a New-clear.
  promptClearTick?: number;
}

// ── AI response JSON shape ──────────────────────────────
export interface AILetterData {
  detected_type?: string;
  letter_type?: string;
  is_personal?: boolean;
  file_no?: string;
  fno?: string;
  dept_hindi_1?: string;
  h1?: string;
  dept_hindi_2?: string;
  h2?: string;
  dept_english_1?: string;
  e1?: string;
  dept_english_2?: string;
  e2?: string;
  dept_english_3?: string;
  e3?: string;
  department?: string;
  dept?: string;
  division?: string;
  divn?: string;
  office?: string;
  ofc?: string;
  city?: string;
  pin?: string;
  phone?: string;
  ph?: string;
  email?: string;
  em?: string;
  website?: string;
  wb?: string;
  to_designation?: string;
  toD?: string;
  to_address?: string;
  toA?: string;
  subject?: string;
  sub?: string;
  reference?: string;
  ref?: string;
  salutation?: string;
  sal?: string;
  body: string;
  closing?: string;
  cls?: string;
  signatory_name?: string;
  sn?: string;
  signatory_hindi?: string;
  sh?: string;
  signatory_designation?: string;
  sd?: string;
  signatory_phone?: string;
  sp?: string;
  constituency?: string;
  sc?: string;
  enrolmentNo?: string;
  dt?: string; // Date as returned by /api/generate-letter (localised for Hindi/Marathi)
  encl?: string;
  enclList?: string[];
  copy_to?: string[];
  copyList?: string[];
  missing_fields?: string[];
}

// ── Office preset data ──────────────────────────────────
export interface OfficePreset {
  h1: string; h2: string;
  e1: string; e2: string; e3: string;
  dept: string; divn: string;
  ofc: string; city: string; pin: string;
  ph: string; em: string; wb: string;
  ll: string | null;  // logo preset key
  lr: string | null;
  t: TemplateType;
}
