import { applyOverride, type OverrideMap } from "@/lib/comparison-row";
import { isHighConfidenceDivergence, matchFunctionality } from "@/lib/match-engine";
import type { ComparisonRow, FilterStatus, ImportaVarRow, VarCatalogItem } from "@/types";

export type { OverrideMap } from "@/lib/comparison-row";

/**
 * RM Functionality lines in raw input text: one per non-blank line.
 */
export function countFunctionalityLines(rawText: string): number {
  return splitFunctionalityLines(rawText).length;
}

function splitFunctionalityLines(rawText: string): string[] {
  return rawText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * Turns raw RM input text into Comparison Rows against a VAR Catalog. Pure:
 * no React, no fetch; the catalog and module are passed in.
 */
export function buildComparisonRows(
  rawText: string,
  catalog: VarCatalogItem[],
  moduleId: string | number | null
): ComparisonRow[] {
  const lines = splitFunctionalityLines(rawText);

  return lines.map((line, index) => {
    const match = matchFunctionality(line, catalog, moduleId);
    return {
      rowId: `row-${index}`,
      originalIndex: index + 1,
      ...match,
      override: null,
    };
  });
}

/**
 * Folds a set of user decisions onto freshly computed rows. Rows are always
 * rebuilt from scratch when the catalog or module filter changes; overrides
 * live apart from them so that rebuild never has to discard a
 * decision already made. See OverrideMap in comparison-row.ts.
 */
export function applyOverrides(rows: ComparisonRow[], overrides: OverrideMap): ComparisonRow[] {
  return rows.map((r) => {
    const o = overrides[r.rowId];
    return o ? applyOverride(r, o.item, o.kind) : r;
  });
}

/**
 * Decisions are keyed by row position, so they only make sense for the text
 * they were made on. Same lines (e.g. only the module changed): kept.
 * Different lines (another file, edited input): all dropped, or row 1 of the
 * new text would silently inherit what was approved for row 1 of the old one.
 */
export function carryOverrides(previousText: string, nextText: string, overrides: OverrideMap): OverrideMap {
  const sameLines =
    splitFunctionalityLines(previousText).join("\n") === splitFunctionalityLines(nextText).join("\n");
  return sameLines ? overrides : {};
}

export function acceptSuggestion(rows: ComparisonRow[], overrides: OverrideMap, rowId: string): OverrideMap {
  const row = rows.find((r) => r.rowId === rowId);
  if (!row?.matchedItem) return overrides;
  return { ...overrides, [rowId]: { item: row.matchedItem, kind: "aprovado" } };
}

export function acceptHighConfidenceDivergences(rows: ComparisonRow[], overrides: OverrideMap): OverrideMap {
  const next = { ...overrides };
  for (const row of rows) {
    if (isHighConfidenceDivergence(row) && row.matchedItem) {
      next[row.rowId] = { item: row.matchedItem, kind: "aprovado" };
    }
  }
  return next;
}

export function assignManualMatch(overrides: OverrideMap, rowId: string, item: VarCatalogItem): OverrideMap {
  return { ...overrides, [rowId]: { item, kind: "manual" } };
}

/**
 * A session is resolved once every row has reached Exato, with nothing left
 * Divergente or Não Encontrado, and there's at least one row to show for it.
 */
export function selectIsSessionResolved(rows: ComparisonRow[]): boolean {
  return rows.length > 0 && rows.every((r) => r.status === "Exato");
}

export function selectStats(rows: ComparisonRow[]) {
  const total = rows.length;
  const exact = rows.filter((r) => r.status === "Exato").length;
  const divergent = rows.filter((r) => r.status === "Divergente").length;
  const notFound = rows.filter((r) => r.status === "Não Encontrado").length;
  const successRate = total > 0 ? Math.round(((exact + divergent) / total) * 100) : 0;
  return { total, exact, divergent, notFound, successRate };
}

export function selectFilteredResults(
  rows: ComparisonRow[],
  filterStatus: FilterStatus,
  searchQuery: string
): ComparisonRow[] {
  const query = searchQuery.toLowerCase();
  return rows.filter((item) => {
    const matchesFilter = filterStatus === "ALL" || item.status === filterStatus;
    const matchesSearch =
      item.rawInput.toLowerCase().includes(query) ||
      (item.matchedItem?.name.toLowerCase().includes(query) ?? false) ||
      (item.matchedItem?.id !== undefined && String(item.matchedItem.id).includes(searchQuery));

    return matchesFilter && matchesSearch;
  });
}

/** RM profile codes are uppercase; the input only looks uppercase (CSS), so what leaves the app is converted here. */
export function normalizeProfileCode(profileCode: string): string {
  return profileCode.trim().toUpperCase();
}

export function selectImportaVarData(rows: ComparisonRow[], profileId: string, profileCode: string): ImportaVarRow[] {
  return rows
    .map((item) => {
      if (!item.matchedItem) return null;
      return {
        id: profileId,
        perfil: normalizeProfileCode(profileCode) || "PERFIL_SEM_NOME",
        funcionalidadeId: item.matchedItem.id,
        funcionalidade: item.matchedItem.name,
      };
    })
    .filter((row): row is ImportaVarRow => row !== null);
}
