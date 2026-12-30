import { looksLikeXlsx, readTextFile, readWorkbookRows } from "@/lib/file-import";
import { PROFILE_REPORT_HEADERS } from "@/lib/profile-report-import";

const HEADER = "funcionalidade";
/** How far down a header may sit, below titles and the like. */
const HEADER_SEARCH_ROWS = 20;

const text = (cell: unknown) => String(cell ?? "").trim();
const isHeader = (cell: unknown) => text(cell).toLowerCase() === HEADER;

function findHeaderRow(rows: unknown[][]): number {
  return rows.slice(0, HEADER_SEARCH_ROWS).findIndex((row) => row.some(isHeader));
}

/** The "Funcionalidade" column when there's a header naming it, or the first column. */
export function pickFunctionalities(rows: unknown[][]): string[] {
  const headerRow = findHeaderRow(rows);
  if (headerRow !== -1 && PROFILE_REPORT_HEADERS.every((h) => rows[headerRow].some((cell) => text(cell) === h))) {
    // It mixes kept, added and removed lines (and the risk section below), so taking the whole column would be wrong.
    throw new Error("Este arquivo é um relatório de perfil. Use o Analisador SoD ou o Comparador.");
  }
  const column = headerRow === -1 ? 0 : rows[headerRow].findIndex(isHeader);
  return rows
    .slice(headerRow + 1)
    .map((row) => text(row[column]))
    .filter((line) => line.length > 0);
}

/** Splits one CSV line, honouring "quoted; cells" and doubled quotes. */
function splitCells(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (line[i + 1] === '"') cell += line[++i];
      else quoted = false;
    } else if (char === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (char === delimiter) {
      cells.push(cell);
      cell = "";
    } else cell += char;
  }
  return [...cells, cell];
}

/**
 * Splits a text file into rows. Names can contain commas and semicolons, so
 * a delimiter only counts as one when a header proves it, or (tab and
 * semicolon only) when every line has the same number of them.
 */
export function parseTextRows(content: string): string[][] {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);

  for (const delimiter of ["\t", ";", ","]) {
    const rows = lines.map((line) => splitCells(line, delimiter));
    const headerRow = findHeaderRow(rows);
    if (headerRow !== -1 && rows[headerRow].length > 1) return rows;
    const isTable = lines.length > 1 && rows[0].length > 1 && rows.every((row) => row.length === rows[0].length);
    if (delimiter !== "," && isTable) return rows;
  }
  // One functionality per line; "\n" never occurs inside a line, so this only unquotes.
  return lines.map((line) => splitCells(line, "\n"));
}

/**
 * Reads an uploaded .xlsx/.xls/.csv/.txt into the "1 funcionalidade por
 * linha" text the comparison expects, or throws a pt-BR message.
 */
export async function readFunctionalityFile(file: File): Promise<string> {
  const rows = looksLikeXlsx(file) ? await readWorkbookRows(file) : parseTextRows(await readTextFile(file));
  const functionalities = pickFunctionalities(rows);
  if (functionalities.length === 0) throw new Error("Nenhuma funcionalidade encontrada no arquivo.");
  // Cells may hold line breaks; each one must stay a single line.
  return functionalities.map((name) => name.replace(/\s*[\r\n]+\s*/g, " ")).join("\n");
}
