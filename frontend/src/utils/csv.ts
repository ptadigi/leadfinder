/**
 * CSV helpers for analytics exports.
 *
 * Two problems this solves:
 *  1. Correctness — RFC 4180 quoting. Values containing commas, quotes or
 *     newlines (Vietnamese keywords/locations often do) previously corrupted
 *     the CSV layout because they were joined with a bare `,`.
 *  2. Security — spreadsheet formula injection. A scraped value beginning with
 *     `=`, `+`, `-`, `@`, TAB or CR is executed as a formula by Excel/Sheets/
 *     LibreOffice when the file is opened. Such values are prefixed with a
 *     single quote so they stay literal text.
 */

const FORMULA_TRIGGERS = ['=', '+', '-', '@', '\t', '\r'];
// Plain numbers must NOT be quote-prefixed, or "-5" would render as "'-5".
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

/** Escape a single CSV field: neutralize formulas, then apply RFC 4180 quoting. */
export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);

  if (!PLAIN_NUMBER.test(text) && FORMULA_TRIGGERS.some((char) => text.startsWith(char))) {
    text = `'${text}`;
  }

  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** Build one CSV line from an array of raw field values. */
export function csvRow(fields: unknown[]): string {
  return fields.map(csvEscape).join(',');
}

/** Build a full CSV document (CRLF line endings per RFC 4180). */
export function csvDocument(rows: unknown[][]): string {
  return rows.map(csvRow).join('\r\n');
}
