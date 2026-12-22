import { describe, expect, it } from "vitest";

import { extractProfileRows, extractRiskSection } from "@/lib/profile-report-import";

const HEADER = ["Perfil", "", "Sistema", "", "Funcionalidade", "", "", "", "Status", ""];

describe("extractProfileRows", () => {
  it("finds the header wherever it lands and reads rows after it", () => {
    const rows = [
      ["título", "", "", "", "", "", "", "", "", ""],
      HEADER,
      ["Z_PERFIL", "", "TOTVS RM", "", "[01] Manter cadastro", "", "", "", "Adicionado", ""],
      ["Z_PERFIL", "", "TOTVS RM", "", "[02] Aprovar baixa", "", "", "", "Não alterado", ""],
    ];
    const result = extractProfileRows(rows);
    expect(result).toEqual([
      { perfil: "Z_PERFIL", sistema: "TOTVS RM", funcionalidade: "[01] Manter cadastro", status: "Adicionado" },
      { perfil: "Z_PERFIL", sistema: "TOTVS RM", funcionalidade: "[02] Aprovar baixa", status: "Não alterado" },
    ]);
  });

  it("stops at the report's own risk section instead of reading past it", () => {
    const rows = [
      HEADER,
      ["Z_PERFIL", "", "TOTVS RM", "", "[01] Manter cadastro", "", "", "", "Adicionado", ""],
      ["Riscos SoD para perfil", "", "", "", "", "", "", "", "", ""],
      ["ID Risco", "", "Descrição Risco", "", "", "", "Criticidade", "", "", ""],
      ["SOD_001", "", "desc", "", "", "", "Média", "", "", ""],
    ];
    expect(extractProfileRows(rows)).toHaveLength(1);
  });

  it("throws when the required header is missing", () => {
    expect(() => extractProfileRows([["nada", "a", "ver"]])).toThrow(/cabeçalho/);
  });
});

describe("extractRiskSection", () => {
  const profile = [HEADER, ["Z_PERFIL", "", "TOTVS RM", "", "[01] Manter cadastro", "", "", "", "Adicionado", ""]];
  const riskHeader = [
    "ID Risco", "", "Descrição Risco", "Criticidade", "Aprovador", "Sistema", "Módulo",
    "Atividade", "Funcionalidade", "Atividade2", "Funcionalidade 2",
  ];

  it("returns null when the report has no risk section", () => {
    expect(extractRiskSection(profile)).toBeNull();
  });

  it("returns an empty list when the section is there but lists no risk", () => {
    expect(extractRiskSection([...profile, ["Riscos SoD para perfil"], riskHeader])).toEqual([]);
    expect(extractRiskSection([...profile, ["Riscos SoD para perfil"]])).toEqual([]);
  });

  it("reads one side for a critical risk and two for a SoD pair", () => {
    const rows = [
      ...profile,
      ["Riscos SoD para perfil"],
      riskHeader,
      ["SAT_045", "", "Ação Crítica", "Média", "", "TOTVS RM", "TOTVS Gestão Financeira", "ATV.A ", " [01] F1", "", ""],
      ["SOD_012", "", "Par", "Média", "", "TOTVS RM", "TOTVS Gestão Financeira", "ATV.A", "[01] F1", "ATV.B", "[02] F2"],
    ];
    expect(extractRiskSection(rows)).toEqual([
      {
        riskId: "SAT_045",
        description: "Ação Crítica",
        criticality: "Média",
        module: "TOTVS Gestão Financeira",
        sides: [{ activity: "ATV.A", functionality: "[01] F1" }],
      },
      {
        riskId: "SOD_012",
        description: "Par",
        criticality: "Média",
        module: "TOTVS Gestão Financeira",
        sides: [
          { activity: "ATV.A", functionality: "[01] F1" },
          { activity: "ATV.B", functionality: "[02] F2" },
        ],
      },
    ]);
  });

  it("throws when the section header lacks the activity/functionality columns", () => {
    expect(() => extractRiskSection([["Riscos SoD para perfil"], ["ID Risco", "Descrição Risco"]])).toThrow(/formato/);
  });
});
