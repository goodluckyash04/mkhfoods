export const UTF8_BOM = "\uFEFF";

const DANGEROUS_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Protects against CSV formula injection and properly quotes RFC 4180 cells.
 * Any cell starting with =, +, -, @, tab, or CR is prefixed with an apostrophe.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let str = String(value);
  if (DANGEROUS_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function buildCsvRow(cells: readonly unknown[]): string {
  return cells.map(sanitizeCsvCell).join(",");
}
