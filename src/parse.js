// Excel file → cleaned rows per sheet. Built in issue #4.
// Export layout (sheet names, where each table starts): fixtures/sample-export.js.
//
// Returns { SHEET_NAME: rows }, where rows is an array of arrays (one array per row,
// one value per cell). We keep arrays, not objects, because LinkedIn's sheets don't all
// start with a header row: FOLLOWERS and TOP POSTS have a note first, and TOP POSTS holds
// two tables side by side. stats.js finds each table by its header label.
//
// Every value is cleaned:  "1,234" → 1234   "12/7/2025" → Date (UTC)   "" → null
// Everything else (like "47%" or a URL) stays a trimmed string.

export class ExportError extends Error {
  /** @param {"WRONG_TYPE" | "NOT_LINKEDIN" | "EMPTY"} code */
  constructor(code, message) {
    super(message);
    this.name = "ExportError";
    this.code = code;
  }
}

// The one sheet every LinkedIn Analytics export has and that the stats can't work without.
export const REQUIRED_SHEET = "ENGAGEMENT";

const NUMBER = /^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$/;
const US_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/; // LinkedIn writes dates as M/D/YYYY

export function cleanValue(value) {
  if (value == null) return null;
  if (typeof value !== "string") return value; // numbers and Dates from typed cells
  const text = value.trim();
  if (text === "") return null;
  if (NUMBER.test(text)) return Number(text.replaceAll(",", ""));
  const d = US_DATE.exec(text);
  if (d) return new Date(Date.UTC(+d[3], +d[1] - 1, +d[2]));
  return text;
}

export async function parseExport(file) {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new ExportError("WRONG_TYPE", `Not an .xlsx file`);
  }
  let workbook;
  try {
    workbook = globalThis.XLSX.read(await file.arrayBuffer(), { cellDates: true });
  } catch (err) {
    throw new ExportError("WRONG_TYPE", `SheetJS could not read the file: ${err.message}`);
  }

  const sheets = {};
  for (const name of workbook.SheetNames) {
    const rows = globalThis.XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, blankrows: false, defval: null });
    sheets[name.trim().toUpperCase()] = rows.map((row) => row.map(cleanValue));
  }

  if (!sheets[REQUIRED_SHEET]) throw new ExportError("NOT_LINKEDIN", `No ${REQUIRED_SHEET} sheet`);
  // The first row is the header; an export with no activity has nothing after it.
  if (sheets[REQUIRED_SHEET].length < 2) throw new ExportError("EMPTY", `${REQUIRED_SHEET} has no rows`);
  // LinkedIn also writes the original file name (with the member's name) into the workbook Title,
  // so the name survives a renamed download. Non-enumerable: `sheets` stays a plain sheet map.
  Object.defineProperty(sheets, "title", { value: workbook.Props?.Title ?? null });
  return sheets;
}
