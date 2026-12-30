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

describe("matching against a catalog", () => {
  const item = (id: number, name: string, moduleId: number): VarCatalogItem => ({
    id,
    code: "",
    name,
    moduleId,
    moduleName: `Módulo ${moduleId}`,
  });
  const catalog = [item(1, "[01] Cadastros", 3), item(2, "[01] Cadastros", 2), item(3, "Relatório de vendas", 2)];

  it("takes the first of repeated names, within the module when there is one", () => {
    expect(matchFunctionality("[01] Cadastros", catalog, null).matchedItem?.id).toBe(1);
    expect(matchFunctionality("[01] Cadastros", catalog, "2").matchedItem?.id).toBe(2);
  });

  it("suggests the closest text, and nothing when all are too far", () => {
    expect(matchFunctionality("Relatorio de venda", catalog, null)).toMatchObject({
      status: "Divergente",
      matchedItem: { id: 3 },
      confidence: 89,
    });
    expect(matchFunctionality("Algo sem relação nenhuma", catalog, null).status).toBe("Não Encontrado");
  });

  it("sees an entry added to the catalog", () => {
    expect(matchFunctionality("Item novo", catalog, null).matchedItem).toBeNull();
    expect(matchFunctionality("Item novo", [item(4, "Item novo", 2), ...catalog], null).matchedItem?.id).toBe(4);
  });
});
