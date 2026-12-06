// Excel file → raw rows per sheet. Built in issue #4.

export class ExportError extends Error {
  /** @param {"WRONG_TYPE" | "NOT_LINKEDIN" | "EMPTY"} code */
  constructor(code, message) {
    super(message);
    this.name = "ExportError";
    this.code = code;
  }
}

export async function parseExport(file) {
  throw new Error("TODO: issue #4");
}
