import { describe, expect, it } from "vitest";

import { extractProfileReport } from "@/lib/profile-report-import";
import {
  analyzeProfileRisks,
  criticalityLabel,
  inferProfileModule,
  isAddedStatus,
  listAddedFunctionalities,
  matchProfileFunctionalities,
  selectRisksWithAddedFunctionality,
  triggeredRisksFromReport,
} from "@/lib/sod-analysis";
import type { ProfileFunctionalityRow, SodActivity, SodRisk, VarCatalogItem } from "@/types";

const FIN = "TOTVS Gestão Financeira";
const CONT = "TOTVS Gestão Contábil";

const catalog: VarCatalogItem[] = [
  { id: 1, code: "[01]", name: "[01] Cadastros", moduleId: 2, moduleName: FIN },
  { id: 2, code: "[01]", name: "[01] Cadastros", moduleId: 3, moduleName: CONT },
  { id: 3, code: "[02.01]", name: "[02.01] Lançar título", moduleId: 2, moduleName: FIN },
  { id: 4, code: "[02.02]", name: "[02.02] Baixar título", moduleId: 2, moduleName: FIN },
  { id: 5, code: "[02.03]", name: "[02.03] Cancelar transação", moduleId: 2, moduleName: FIN },
  { id: 6, code: "[03.01]", name: "[03.01] Contabilizar", moduleId: 3, moduleName: CONT },
];

const activities: SodActivity[] = [
  { id: 10, name: "ATV.Lançar", functionalityIds: [3] },
  { id: 20, name: "ATV.Contabilizar", functionalityIds: [6, 1] },
  { id: 30, name: "ATV.Baixar", functionalityIds: [4, 5] },
];

const risks: SodRisk[] = [
  { id: "SOD_001", kind: "funcao", description: "Lançar e contabilizar", criticality: 2 },
  { id: "SAT_001", kind: "critico", description: "Ação Crítica: cancelar transação", criticality: 2 },
];

/**
 * A small Vennx "Análise de Risco Perfil" export: the profile table, then
 * the report's own risk section with a critical risk (one side) and a SoD
 * pair (two sides). The ticket adds "[02.03] Cancelar transação".
 */
const vennxReport: unknown[][] = [
  ["Vennx Access - Relatório Analise Risco Perfil"],
  ["Perfil", "Sistema", "Funcionalidade", "Status"],
  ["Z_FIN", "TOTVS RM", "[01] Cadastros", "Não alterado"],
  ["Z_FIN", "TOTVS RM", "[02.01] Lançar título", "Não alterado"],
  ["Z_FIN", "TOTVS RM", "[02.02] Baixar título", "Não alterado"],
  ["Z_FIN", "TOTVS RM", "[02.03] Cancelar transação", "Adicionado"],
  ["Riscos SoD para perfil"],
  [
    "ID Risco", "", "Descrição Risco", "Criticidade", "Aprovador", "Sistema", "Módulo",
    "Atividade", "Funcionalidade", "Atividade2", "Funcionalidade 2",
  ],
  ["SAT_001", "", "Ação Crítica: cancelar transação", "Média", "", "TOTVS RM", FIN, "ATV.Baixar", "[02.03] Cancelar transação", "", ""],
  ["SOD_001", "", "Lançar e contabilizar", "Média", "", "TOTVS RM", FIN, "ATV.Lançar", "[02.01] Lançar título", "ATV.Contabilizar", "[01] Cadastros"],
];

const report = extractProfileReport(vennxReport);

describe("triggeredRisksFromReport", () => {
  const triggered = triggeredRisksFromReport(report.riskSection!, report.rows, risks);

  it("turns every row of the report's risk section into one combination, as listed", () => {
    expect(triggered).toEqual([
      {
        risk: { id: "SAT_001", kind: "critico", description: "Ação Crítica: cancelar transação", criticality: "Média" },
        matches: [{ activityName: "ATV.Baixar", functionalityName: "[02.03] Cancelar transação", status: "Adicionado" }],
      },
      {
        risk: { id: "SOD_001", kind: "funcao", description: "Lançar e contabilizar", criticality: "Média" },
        matches: [
          { activityName: "ATV.Lançar", functionalityName: "[02.01] Lançar título", status: "Não alterado" },
          { activityName: "ATV.Contabilizar", functionalityName: "[01] Cadastros", status: "Não alterado" },
        ],
      },
    ]);
  });

  it("keeps a single-side critical risk when filtering to the ticket's added functionality", () => {
    expect(selectRisksWithAddedFunctionality(triggered).map((t) => t.risk.id)).toEqual(["SAT_001"]);
  });

  it("does not need the matrix: the risk fires with no curated links at all", () => {
    expect(analyzeProfileRisks(matchProfileFunctionalities(report.rows, catalog), risks, activities, {})).toEqual([]);
    expect(triggered).toHaveLength(2);
  });

  it("infers the kind of a risk missing from the reference export from its number of sides", () => {
    const [critical, pair] = triggeredRisksFromReport(
      report.riskSection!.map((r) => ({ ...r, riskId: `${r.riskId}_NOVO` })),
      report.rows,
      risks
    );
    expect(critical.risk.kind).toBe("critico");
    expect(pair.risk.kind).toBe("funcao");
  });
});

describe("inferProfileModule", () => {
  it("takes the module the risk section names", () => {
    expect(inferProfileModule(report.rows, catalog, report.riskSection)).toBe(FIN);
  });

  it("without a section, votes with the lines whose name exists in a single module", () => {
    // "[01] Cadastros" is in two modules, so it doesn't vote; the other three say Financeira.
    expect(inferProfileModule(report.rows, catalog, null)).toBe(FIN);
  });

  it("returns null when no line identifies a module", () => {
    const rows: ProfileFunctionalityRow[] = [{ perfil: "P", sistema: "S", funcionalidade: "[01] Cadastros", status: "" }];
    expect(inferProfileModule(rows, catalog, null)).toBeNull();
  });
});

describe("matchProfileFunctionalities", () => {
  it("prefers the profile's module when the same name exists in several", () => {
    const [cadastros] = matchProfileFunctionalities(report.rows, catalog, FIN);
    expect(cadastros.item.id).toBe(1);
  });

  it("falls back to the whole catalog for a line the module doesn't have", () => {
    const rows: ProfileFunctionalityRow[] = [
      { perfil: "P", sistema: "S", funcionalidade: "[03.01] Contabilizar", status: "" },
      { perfil: "P", sistema: "S", funcionalidade: "Nada a ver com nada", status: "" },
    ];
    const result = matchProfileFunctionalities(rows, catalog, FIN);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ item: catalog[5], name: "[03.01] Contabilizar", status: "" });
  });
});

describe("analyzeProfileRisks (matrix fallback)", () => {
  const matched = matchProfileFunctionalities(report.rows, catalog, FIN);

  it("fires a risk once every one of its activities has a matching functionality", () => {
    const result = analyzeProfileRisks(matched, risks, activities, { SOD_001: [10, 20] });
    expect(result).toEqual([
      {
        risk: { id: "SOD_001", kind: "funcao", description: "Lançar e contabilizar", criticality: "Média" },
        matches: [
          { activityName: "ATV.Lançar", functionalityName: "[02.01] Lançar título", status: "Não alterado" },
          { activityName: "ATV.Contabilizar", functionalityName: "[01] Cadastros", status: "Não alterado" },
        ],
      },
    ]);
  });

  it("does not fire when only one side of the risk is present", () => {
    const onlyLancar = matched.filter((m) => m.item.id === 3);
    expect(analyzeProfileRisks(onlyLancar, risks, activities, { SOD_001: [10, 20] })).toHaveLength(0);
  });

  it("emits one combination per functionality when an activity matches several", () => {
    const result = analyzeProfileRisks(matched, risks, activities, { SAT_001: [30] });
    expect(result.map((t) => t.matches[0].functionalityName)).toEqual([
      "[02.02] Baixar título",
      "[02.03] Cancelar transação",
    ]);
  });
});

describe("listAddedFunctionalities", () => {
  const matched = matchProfileFunctionalities(report.rows, catalog, FIN);

  it("flags an added line that takes part in a risk from the report", () => {
    const triggered = triggeredRisksFromReport(report.riskSection!, report.rows, risks);
    const [added] = listAddedFunctionalities(report.rows, matched, triggered, activities, {});
    expect(added).toMatchObject({ name: "[02.03] Cancelar transação", recognized: true, inRisk: true });
  });

  it("shows which activities an added line belongs to and that no curated risk uses them", () => {
    const [added] = listAddedFunctionalities(report.rows, matched, [], activities, { SOD_001: [10, 20] });
    expect(added).toEqual({
      name: "[02.03] Cancelar transação",
      recognized: true,
      inRisk: false,
      activities: [{ name: "ATV.Baixar", curated: false }],
    });
  });

  it("marks an activity curated once any risk uses it", () => {
    const [added] = listAddedFunctionalities(report.rows, matched, [], activities, { SAT_001: [30] });
    expect(added.activities).toEqual([{ name: "ATV.Baixar", curated: true }]);
  });

  it("reports an added line the catalog doesn't know, with no activities", () => {
    const rows: ProfileFunctionalityRow[] = [{ perfil: "P", sistema: "S", funcionalidade: "Nada a ver", status: "Adicionado" }];
    expect(listAddedFunctionalities(rows, [], [], activities, {})).toEqual([
      { name: "Nada a ver", recognized: false, inRisk: false, activities: [] },
    ]);
  });
});

describe("criticalityLabel", () => {
  it("prints level 2 as the reports do and leaves unseen levels as numbers", () => {
    expect(criticalityLabel(2)).toBe("Média");
    expect(criticalityLabel(7)).toBe("7");
  });
});

describe("isAddedStatus", () => {
  it("accepts both spellings the report exports use", () => {
    expect(isAddedStatus("Adicionado")).toBe(true);
    expect(isAddedStatus("Adicionada")).toBe(true);
    expect(isAddedStatus(" adicionada ")).toBe(true);
    expect(isAddedStatus("Não alterado")).toBe(false);
    expect(isAddedStatus("")).toBe(false);
  });
});
