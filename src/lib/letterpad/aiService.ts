// ─────────────────────────────────────────────
//  lib/letterpad/aiService.ts  –  AI letter generation
//  Uses Groq API via server-side /api/generate-letter route.
//  No client-side API keys needed — GROQ_API_KEY is set server-side.
// ─────────────────────────────────────────────
import type { AILetterData, LetterForm, TemplateType } from '@/types/letterpad';

// ── Result type includes which Groq model was used ──
export interface AILetterResult {
  data: AILetterData;
  model: string;    // e.g. "llama-3.3-70b-versatile" or a fallback
  missingFields?: string[];
  detectedType?: string;
  language?: string; // the language the route generated in (audit L8)
}

// ── Main function — calls /api/generate-letter route ─
export async function generateLetterWithAI(
  prompt: string,
  letterType: string,
  language: string,
  currentContext: {
    department?: string; office?: string; city?: string;
    officeType?: string; template?: string; tpl?: string;
    mode?: 'content' | 'full'; form?: LetterForm;
    // Forwarded whole to /api/generate-letter: fields the user
    // explicitly typed, which Full mode preserves while replacing
    // everything else AI-owned, plus preset-applied fields, which
    // Full mode preserves only when the model gives nothing.
    userEditedFields?: string[];
    presetFields?: string[];
  },
  onStatus: (msg: string) => void,
  currentForm?: LetterForm,
  templatePreset?: string
): Promise<AILetterResult> {
  onStatus('⏳ Sending to Groq AI server…');

  const res = await fetch('/api/generate-letter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      description: prompt,
      letterType,
      language,
      currentContext,
      currentForm,
      templatePreset,
    }),
  });

  const json = await res.json() as {
    success?: boolean;
    data?: Record<string, unknown>;
    error?: string;
    model?: string;
    missing_fields?: string[];
    detected_type?: string;
    letter_type?: string;
    language?: string;
  };

  if (!res.ok || json.error) {
    throw new Error(json.error ?? `Server error: HTTP ${res.status}`);
  }
  if (!json.data) {
    throw new Error('AI returned an empty response. Please try again.');
  }

  const modelUsed = json.model || 'Groq AI';
  const missingFields = Array.isArray(json.missing_fields)
    ? (json.missing_fields as string[])
    : (Array.isArray((json.data as Record<string, unknown> | undefined)?.missing_fields)
      ? ((json.data as Record<string, unknown>).missing_fields as string[])
      : []);

  // Map short-key Groq response → AILetterData
  const d = json.data;
  const data: AILetterData = {
    detected_type:         (d.detected_type || letterType) as string,
    letter_type:           (d.letter_type || letterType) as string,
    is_personal:           Boolean(d.is_personal),
    file_no:               (d.fno  || d.file_no  || '') as string,
    fno:                   (d.fno  || d.file_no  || '') as string,
    dt:                    (d.dt || '') as string,
    dept_hindi_1:          (d.h1   || d.dept_hindi_1 || '') as string,
    h1:                    (d.h1   || d.dept_hindi_1 || '') as string,
    dept_hindi_2:          (d.h2   || d.dept_hindi_2 || '') as string,
    h2:                    (d.h2   || d.dept_hindi_2 || '') as string,
    dept_english_1:        (d.e1   || d.dept_english_1 || '') as string,
    e1:                    (d.e1   || d.dept_english_1 || '') as string,
    dept_english_2:        (d.e2   || d.dept_english_2 || '') as string,
    e2:                    (d.e2   || d.dept_english_2 || '') as string,
    // English Line 3 (live 2026-11-27): the route returns e3 (the
    // Ministry line for a DOP letter), but this mapping had no e3
    // row — so the value died here and the sidebar's Line 3 stayed
    // blank on every Sidebar generation (the chat modal passes the
    // raw response through, which is why e3 could appear there).
    dept_english_3:        (d.e3   || d.dept_english_3 || '') as string,
    e3:                    (d.e3   || d.dept_english_3 || '') as string,
    department:            (d.dept || d.department || '') as string,
    dept:                  (d.dept || d.department || '') as string,
    division:              (d.divn || d.division || '') as string,
    divn:                  (d.divn || d.division || '') as string,
    office:                (d.ofc  || d.office || '') as string,
    ofc:                   (d.ofc  || d.office || '') as string,
    city:                  (d.city || '') as string,
    pin:                   (d.pin  || '') as string,
    phone:                 (d.ph   || d.phone || '') as string,
    ph:                    (d.ph   || d.phone || '') as string,
    email:                 (d.em   || d.email || '') as string,
    em:                    (d.em   || d.email || '') as string,
    website:               (d.wb   || d.website || '') as string,
    wb:                    (d.wb   || d.website || '') as string,
    to_designation:        (d.toD  || d.to_designation || '') as string,
    toD:                   (d.toD  || d.to_designation || '') as string,
    to_address:            (d.toA  || d.to_address || '') as string,
    toA:                   (d.toA  || d.to_address || '') as string,
    subject:               (d.sub  || d.subject || '') as string,
    sub:                   (d.sub  || d.subject || '') as string,
    reference:             (d.ref  || d.reference || '') as string,
    ref:                   (d.ref  || d.reference || '') as string,
    salutation:            (d.sal  || d.salutation || '') as string,
    sal:                   (d.sal  || d.salutation || '') as string,
    body:                  (d.body || '') as string,
    closing:               (d.cls  || d.closing || '') as string,
    cls:                   (d.cls  || d.closing || '') as string,
    signatory_name:        (d.sn   || d.signatory_name || '') as string,
    sn:                    (d.sn   || d.signatory_name || '') as string,
    signatory_hindi:       (d.sh   || d.signatory_hindi || '') as string,
    sh:                    (d.sh   || d.signatory_hindi || '') as string,
    signatory_designation: (d.sd   || d.signatory_designation || '') as string,
    sd:                    (d.sd   || d.signatory_designation || '') as string,
    signatory_phone:       (d.sp   || d.signatory_phone || '') as string,
    sp:                    (d.sp   || d.signatory_phone || '') as string,
    constituency:          (d.sc   || d.constituency || '') as string,
    sc:                    (d.sc   || d.constituency || '') as string,
    encl: (Array.isArray(d.enclList)
      ? (d.enclList as string[]).join('\n')
      : (d.encl || '')) as string,
    copy_to: (Array.isArray(d.copyList)
      ? d.copyList as string[]
      : Array.isArray(d.copy_to)
        ? d.copy_to as string[]
        : []) as string[],
    missing_fields: missingFields,
  };

  const shortModel = modelUsed.split('/').pop() ?? modelUsed;
  onStatus(`✓ Letter generated! (via ${shortModel})`);

  return {
    data,
    model: modelUsed,
    missingFields,
    detectedType: (json.detected_type as string | undefined) || (d.detected_type as string | undefined),
    language: (json.language as string | undefined),
  };
}
