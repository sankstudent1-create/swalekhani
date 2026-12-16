/**
 * Birthday detection — single source of truth for dashboard home,
 * the Birthdays page and the campaign "birthday is today" filter.
 *
 * Data is real: people rows in the user's own databases, from a
 * date-of-birth column (label/key mentions birth/dob/जन्म).
 * "Today" is Asia/Kolkata, not the browser's timezone, so a user
 * travelling abroad still sees Indian birthdays on the right day.
 */
import type { DbRow, PeopleDatabase } from './client';

export interface DobParts {
  day: number;
  month: number; // 1-12
  year: number | null; // null when the stored value has no year
}

const MONTH_NAMES: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10,
  october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

function valid(day: number, month: number, year: number | null): DobParts | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (year !== null && (year < 1900 || year > 2100)) return null;
  // Real calendar check (rejects 31 Feb, 29 Feb in non-leap years).
  const probeYear = year ?? 2000; // leap year, so 29 Feb w/o year is kept
  const d = new Date(Date.UTC(probeYear, month - 1, day));
  if (d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return { day, month, year };
}

/**
 * Parse a stored date-of-birth value. Accepts the shapes real
 * imports produce: 1990-06-15, 1990/06/15, ISO datetimes,
 * 15-06-1990, 15/06/1990 (Indian day-first; month-first only when
 * day-first is impossible), 15.06.1990, 15-06 (no year),
 * "15 June 1990", "June 15, 1990", and Excel serial numbers.
 * Returns null for anything else — never guesses.
 */
export function parseDob(raw: string | undefined | null): DobParts | null {
  const v = String(raw ?? '').trim();
  if (!v) return null;

  // Excel serial date (days since 1899-12-30), plausible DOB range.
  if (/^\d{5}(\.\d+)?$/.test(v)) {
    const serial = Math.floor(Number(v));
    if (serial >= 20000 && serial <= 60000) {
      const d = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
      return valid(d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear());
    }
    return null;
  }

  // Year first: 1990-06-15, 1990/6/5, 1990-06-15T00:00:00Z
  let m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/);
  if (m) return valid(Number(m[3]), Number(m[2]), Number(m[1]));

  // Day first (Indian format): 15-06-1990, 15/6/90, 15.06.1990.
  // If the first part cannot be a day-of-month pairing (second > 12)
  // the value must be month-first, e.g. 06/15/1990 from a US sheet.
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let year = Number(m[3]);
    if (year < 100) year += year <= 30 ? 2000 : 1900;
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (b > 12 && a <= 12) return valid(b, a, year); // month-first
    return valid(a, b, year);
  }

  // No year: 15-06, 15/06
  m = v.match(/^(\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (b > 12 && a <= 12) return valid(b, a, null);
    return valid(a, b, null);
  }

  // Month names: "15 June 1990", "15-Jun-1990", "June 15, 1990"
  m = v.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s,-]+(\d{4})$/);
  if (m && MONTH_NAMES[m[2].toLowerCase()])
    return valid(Number(m[1]), MONTH_NAMES[m[2].toLowerCase()], Number(m[3]));
  m = v.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/);
  if (m && MONTH_NAMES[m[1].toLowerCase()])
    return valid(Number(m[2]), MONTH_NAMES[m[1].toLowerCase()], Number(m[3]));

  return null;
}

/** Today's calendar date in Asia/Kolkata, whatever the device zone. */
export function istToday(now = new Date()): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

const DAY_MS = 86400000;
export const dateKey = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Occurrence of a birthday in a given year. 29 Feb is observed on
 *  28 Feb in non-leap years. */
export function occurrenceInYear(dob: DobParts, year: number): { year: number; month: number; day: number } {
  if (dob.month === 2 && dob.day === 29) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    if (!leap) return { year, month: 2, day: 28 };
  }
  return { year, month: dob.month, day: dob.day };
}

export interface BirthdayEntry {
  id: string;
  name: string;
  databaseId: string;
  databaseName: string;
  row: DbRow;
  dob: DobParts;
  email: string;
  phone: string;
  /** Next occurrence on/after IST today. */
  next: { year: number; month: number; day: number };
  daysLeft: number; // 0 = today
  turningAge: number | null;
}

const DOB_RE = /birth|dob|d\.?o\.?b|जन्म/i;

export function dobColumn(db: PeopleDatabase) {
  return db.columns.find((c) => DOB_RE.test(`${c.label} ${c.key}`)) ?? null;
}
export function nameColumn(db: PeopleDatabase) {
  return (
    db.columns.find((c) => /^(name|full_name|customer_name|member_name|student_name)$/i.test(c.key)) ??
    db.columns.find((c) => /name/i.test(c.label)) ??
    db.columns[0] ??
    null
  );
}
export function emailColumn(db: PeopleDatabase) {
  return db.columns.find((c) => c.type === 'email' || /email/i.test(`${c.label} ${c.key}`)) ?? null;
}
export function phoneColumn(db: PeopleDatabase) {
  return (
    db.columns.find((c) => c.type === 'phone' || /phone|mobile|whatsapp/i.test(`${c.label} ${c.key}`)) ??
    null
  );
}

/**
 * Every person with a parseable date of birth across the user's
 * databases, with their next birthday. The same person imported
 * into two databases (same email or phone + same birthday) appears
 * once — one birthday letter per person, not per import.
 */
export function collectBirthdays(databases: PeopleDatabase[], now = new Date()): BirthdayEntry[] {
  const today = istToday(now);
  const todayUtc = Date.UTC(today.year, today.month - 1, today.day);
  const out: BirthdayEntry[] = [];
  const seen = new Set<string>();

  for (const db of databases) {
    const dobCol = dobColumn(db);
    if (!dobCol) continue;
    const nameCol = nameColumn(db);
    const mailCol = emailColumn(db);
    const phCol = phoneColumn(db);
    db.rows.forEach((row, idx) => {
      const dob = parseDob(row[dobCol.key]);
      if (!dob) return;
      const name = (nameCol ? row[nameCol.key] : '')?.trim() || 'Someone';
      const email = (mailCol ? row[mailCol.key] : '')?.trim() || '';
      const phone = (phCol ? row[phCol.key] : '')?.trim() || '';
      const identity = email.toLowerCase() || phone.replace(/\D/g, '') || `${db.id}:${idx}`;
      const dedupeKey = `${identity}|${dob.month}-${dob.day}-${dob.year ?? ''}`;
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);

      let next = occurrenceInYear(dob, today.year);
      if (Date.UTC(next.year, next.month - 1, next.day) < todayUtc)
        next = occurrenceInYear(dob, today.year + 1);
      const daysLeft = Math.round(
        (Date.UTC(next.year, next.month - 1, next.day) - todayUtc) / DAY_MS
      );
      const turningAge =
        dob.year !== null && next.year - dob.year >= 1 && next.year - dob.year <= 120
          ? next.year - dob.year
          : null;
      out.push({
        id: `${db.id}:${idx}`,
        name,
        databaseId: db.id,
        databaseName: db.name,
        row,
        dob,
        email,
        phone,
        next,
        daysLeft,
        turningAge,
      });
    });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft || a.name.localeCompare(b.name));
}

/** Occurrence of an entry inside [fromKey, toKey] (yyyy-mm-dd), if any. */
export function occurrenceInRange(
  entry: BirthdayEntry,
  fromKey: string,
  toKey: string
): { year: number; month: number; day: number } | null {
  const fromYear = Number(fromKey.slice(0, 4));
  const toYear = Number(toKey.slice(0, 4));
  for (let y = fromYear; y <= toYear; y++) {
    const occ = occurrenceInYear(entry.dob, y);
    const key = dateKey(occ.year, occ.month, occ.day);
    if (key >= fromKey && key <= toKey) return occ;
  }
  return null;
}

export type BirthdayLang = 'en' | 'hi' | 'mr';

export const BIRTHDAY_TEMPLATES: Record<BirthdayLang, { subject: string; body: string }> = {
  en: {
    subject: 'Happy Birthday, {name}!',
    body: 'Dear {name},\n\nWishing you a very happy birthday! May the year ahead bring you good health, happiness and success in everything you do.\n\nThank you for being a valued member of our family. We look forward to serving you, today and always.',
  },
  hi: {
    subject: 'जन्मदिन की शुभकामनाएँ, {name}!',
    body: 'प्रिय {name},\n\nआपको जन्मदिन की हार्दिक शुभकामनाएँ! आने वाला वर्ष आपके लिए अच्छा स्वास्थ्य, खुशियाँ और हर कार्य में सफलता लेकर आए।\n\nहमारे परिवार के मूल्यवान सदस्य होने के लिए धन्यवाद। हम आज और हमेशा आपकी सेवा के लिए तत्पर हैं।',
  },
  mr: {
    subject: 'वाढदिवसाच्या शुभेच्छा, {name}!',
    body: 'प्रिय {name},\n\nतुम्हाला वाढदिवसाच्या मनःपूर्वक शुभेच्छा! येणारे वर्ष तुमच्यासाठी चांगले आरोग्य, आनंद आणि प्रत्येक कामात यश घेऊन येवो.\n\nआमच्या कुटुंबाचे मौल्यवान सदस्य असल्याबद्दल धन्यवाद. आम्ही आज आणि नेहमी तुमच्या सेवेसाठी तत्पर आहोत.',
  },
};
