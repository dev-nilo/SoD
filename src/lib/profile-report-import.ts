import { readWorkbookRows } from "@/lib/file-import";
import type { ProfileFunctionalityRow, ReportRiskRow } from "@/types";

export const PROFILE_REPORT_HEADERS = ["Perfil", "Sistema", "Funcionalidade", "Status"];

export const RISK_SECTION_TITLE = "Riscos SoD para perfil";

const cell = (value: unknown) => String(value ?? "").trim();

/**
 * Pulls just the functionality table out of a profile report (e.g. a Vennx
 * Access "Análise de Risco Perfil" export): finds the header row wherever
 * it lands, then reads rows until the functionality column goes blank,
 * which is also where that report's own risk section starts, if it has one.
 */
export function extractProfileRows(rows: unknown[][]): ProfileFunctionalityRow[] {
  const headerIndex = rows.findIndex((row) => PROFILE_REPORT_HEADERS.every((label) => row.includes(label)));
  if (headerIndex === -1) {
    throw new Error(
      "Não foi possível encontrar o cabeçalho (Perfil / Sistema / Funcionalidade / Status) no relatório."
    );
  }

  const header = rows[headerIndex] as unknown[];
  const [perfilCol, sistemaCol, funcionalidadeCol, statusCol] = PROFILE_REPORT_HEADERS.map((label) =>
    header.indexOf(label)
  );

  const result: ProfileFunctionalityRow[] = [];
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    const perfil = cell(row[perfilCol]);
    const funcionalidade = cell(row[funcionalidadeCol]);
    if (!perfil || !funcionalidade) break;

    result.push({
      perfil,
      sistema: cell(row[sistemaCol]),
      funcionalidade,
      status: cell(row[statusCol]),
    });
  }
  return result;
}

/**
 * Reads the report's own "Riscos SoD para perfil" section: the risks Vennx
 * found for this profile, each row naming the activity/functionality
 * side(s) that trigger it. That section is the source of truth for the
 * analysis whenever it's there.
 *
 * Returns null when the report has no such section, so the caller falls
 * back to the curated matrix. Returns [] when the section is there but
 * lists nothing: Vennx found no risk, and that is an answer, not a gap.
 */
export function extractRiskSection(rows: unknown[][]): ReportRiskRow[] | null {
  const titleIndex = rows.findIndex((row) => row.some((c) => cell(c) === RISK_SECTION_TITLE));
  if (titleIndex === -1) return null;

  const headerIndex = rows.findIndex((row, i) => i > titleIndex && row.some((c) => cell(c) === "ID Risco"));
  if (headerIndex === -1) return [];

  const header = rows[headerIndex].map(cell);
  const col = (label: string) => header.indexOf(label);
  const idCol = col("ID Risco");
  const descriptionCol = col("Descrição Risco");
  const criticalityCol = col("Criticidade");
  const moduleCol = col("Módulo");
  const activityCols = [col("Atividade"), col("Atividade2")];
  const functionalityCols = [col("Funcionalidade"), col("Funcionalidade 2")];
  if (activityCols[0] === -1 || functionalityCols[0] === -1) {
    throw new Error(
      `A seção "${RISK_SECTION_TITLE}" não tem o formato esperado (ID Risco / Atividade / Funcionalidade).`
    );
  }

  const result: ReportRiskRow[] = [];
  for (let i = headerIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    const riskId = cell(row[idCol]);
    if (!riskId) break;

    const sides = activityCols
      .map((activityCol, side) => ({
        activity: activityCol === -1 ? "" : cell(row[activityCol]),
        functionality: functionalityCols[side] === -1 ? "" : cell(row[functionalityCols[side]]),
      }))
      .filter((s) => s.functionality);

    result.push({
      riskId,
      description: descriptionCol === -1 ? "" : cell(row[descriptionCol]),
      criticality: criticalityCol === -1 ? "" : cell(row[criticalityCol]),
      module: moduleCol === -1 ? "" : cell(row[moduleCol]),
      sides,
    });
  }
  return result;
}

export interface ProfileReport {
  rows: ProfileFunctionalityRow[];
  /** See extractRiskSection: null means the report has no risk section at all. */
  riskSection: ReportRiskRow[] | null;
}

export function extractProfileReport(rows: unknown[][]): ProfileReport {
  return { rows: extractProfileRows(rows), riskSection: extractRiskSection(rows) };
}

export async function parseProfileReport(file: File): Promise<ProfileReport> {
  return extractProfileReport(await readWorkbookRows(file));
}
