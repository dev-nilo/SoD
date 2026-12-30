/**
 * Reads a browser File into a shape callers can parse further, without
 * committing to what that shape means (spreadsheet rows vs. plain text).
 * xlsx (SheetJS) is dynamically imported so its ~120KB isn't part of the
 * initial page bundle for the common paste/.csv/.txt path.
 */

export function looksLikeXlsx(file: File): boolean {
  return /\.xlsx?$/i.test(file.name);
}

function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const data = event.target?.result;
      if (!(data instanceof ArrayBuffer)) {
        reject(new Error("Falha ao ler o arquivo."));
        return;
      }
      resolve(data);
    };
    reader.onerror = () => reject(new Error("Falha ao ler o arquivo."));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * SheetJS reads any text as if it were a sheet, so a renamed or corrupted
 * ".xlsx" would import as garbage instead of failing. Only ".xlsx" is held to
 * this: systems do export HTML or tab-separated text with an ".xls" name.
 */
export function isBrokenXlsx(fileName: string, data: ArrayBuffer): boolean {
  if (!/\.xlsx$/i.test(fileName)) return false;
  const bytes = new Uint8Array(data);
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const isOldExcel = bytes[0] === 0xd0 && bytes[1] === 0xcf;
  return !isZip && !isOldExcel;
}

/** Reads the first sheet of a .xlsx/.xls file into its raw rows. */
export async function readWorkbookRows(file: File): Promise<unknown[][]> {
  const [XLSX, data] = await Promise.all([import("xlsx"), readAsArrayBuffer(file)]);
  if (isBrokenXlsx(file.name, data)) throw new Error("O arquivo não é uma planilha .xlsx válida.");
  try {
    const workbook = XLSX.read(data, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: "" });
  } catch (err) {
    throw err instanceof Error ? err : new Error("Falha ao processar a planilha.");
  }
}

/**
 * Decodes a text file. Excel in Portuguese saves ".csv" as Windows-1252, not
 * UTF-8, and reading that as UTF-8 silently turns every accent into "\uFFFD".
 */
export function decodeText(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(data);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

/** Reads a file as plain text. */
export async function readTextFile(file: File): Promise<string> {
  return decodeText(await readAsArrayBuffer(file));
}
