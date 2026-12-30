import { describe, expect, it } from "vitest";

import { isHighConfidenceDivergence, matchFunctionality } from "@/lib/match-engine";
import type { ComparisonRow, VarCatalogItem } from "@/types";

const catalogItem: VarCatalogItem = {
  id: 9021,
  code: "01.01",
  name: "[01.01] Específicos",
  moduleId: 1,
  moduleName: "TOTVS Gestão Financeira",
};

function makeRow(overrides: Partial<ComparisonRow> = {}): ComparisonRow {
  return {
    rowId: "row-0",
    originalIndex: 1,
    status: "Divergente",
    rawInput: "[1] Especificos",
    matchedItem: catalogItem,
    confidence: 92,
    reason: "Divergência de formatação.",
    override: null,
    ...overrides,
  };
}

describe("isHighConfidenceDivergence", () => {
  it("is eligible above the structural-match threshold", () => {
    expect(isHighConfidenceDivergence(makeRow({ confidence: 98 }))).toBe(true);
  });

  it("is not eligible below the threshold", () => {
    expect(isHighConfidenceDivergence(makeRow({ confidence: 80 }))).toBe(false);
  });

  it("stops being eligible once already resolved to Exato", () => {
    expect(isHighConfidenceDivergence(makeRow({ status: "Exato", confidence: 100, override: "aprovado" }))).toBe(
      false
    );
  });

  it("is never eligible for rows with no match", () => {
    expect(isHighConfidenceDivergence(makeRow({ status: "Não Encontrado", matchedItem: null, confidence: 0 }))).toBe(
      false
    );
  });
});

describe("matching by code", () => {
  const catalog: VarCatalogItem[] = [
    { id: 396, code: "[05.04.04.01]", name: "[05.04.04.01] Retorno Cobrança", moduleId: 7, moduleName: "TOTVS Educacional" },
  ];
  const match = (input: string) => makeRow(matchFunctionality(input, catalog, null));

  it("suggests an item that shares only the code, but keeps it out of the bulk approval", () => {
    const row = match("[05.04.04.01] Excluir todos os pagamentos aprovados");
    expect(row.status).toBe("Divergente");
    expect(row.matchedItem?.id).toBe(396);
    expect(isHighConfidenceDivergence(row)).toBe(false);
  });

  it("still bulk-approves the same text written without accents", () => {
    const row = match("[5.4.4.1] Retorno Cobranca");
    expect(row.matchedItem?.id).toBe(396);
    expect(isHighConfidenceDivergence(row)).toBe(true);
  });
});
