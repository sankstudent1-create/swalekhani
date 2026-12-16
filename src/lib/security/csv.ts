/**
 * csv.ts — CSV export cell escaping, including spreadsheet formula
 * injection defence: a cell whose text starts with =, +, -, @, tab
 * or carriage return is prefixed with a single quote so Excel /
 * Sheets show it as text instead of executing it as a formula.
 * (Leading whitespace before such a character is also neutralised —
 * some spreadsheet apps trim before deciding.)
 */
export function csvCell(value: unknown): string {
  let s = String(value ?? '');
  if (/^[\t\r]/.test(s) || /^\s*[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function csvRow(values: unknown[]): string {
  return values.map(csvCell).join(',');
}
