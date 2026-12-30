import { describe, expect, it } from "vitest";

import {
  isSameActivitySet,
  planLearnedLinks,
  selectFilteredRisks,
  selectImpliedFunctionalityIds,
  selectStats,
  toggleActivity,
} from "@/lib/sod-curation";
import type { ReportRiskRow, SodActivity, SodRisk } from "@/types";

const risks: SodRisk[] = [
  { id: "SOD_001", kind: "funcao", description: "Alterar cadastro e aprovar baixa", criticality: 2 },
  { id: "SOD_002", kind: "funcao", description: "Lançar e conciliar", criticality: 2 },
  { id: "SAT_001", kind: "critico", description: "Gerenciar jobs", criticality: 2 },
];

const activities: SodActivity[] = [
  { id: 1, name: "Manter cadastro", functionalityIds: [10, 11] },
  { id: 2, name: "Aprovar baixa", functionalityIds: [11, 12] },
];

describe("toggleActivity", () => {
  it("adds an id not yet present", () => {
    expect(toggleActivity([1], 2)).toEqual([1, 2]);
  });

  it("removes an id already present", () => {
    expect(toggleActivity([1, 2], 1)).toEqual([2]);
  });
});

describe("selectStats", () => {
  it("counts a risk as mapped only once it has at least one activity", () => {
    const stats = selectStats(risks, { SOD_001: [1, 2] });
    expect(stats).toEqual({ total: 3, mapped: 1, pending: 2 });
  });

  it("does not count an empty activity list as mapped", () => {
    const stats = selectStats(risks, { SOD_001: [] });
    expect(stats).toEqual({ total: 3, mapped: 0, pending: 3 });
  });
});

describe("selectFilteredRisks", () => {
  it("filters to pending risks", () => {
    const result = selectFilteredRisks(risks, { SOD_001: [1] }, "Pendente", "");
    expect(result.map((r) => r.id)).toEqual(["SOD_002", "SAT_001"]);
  });

  it("filters to mapped risks", () => {
    const result = selectFilteredRisks(risks, { SOD_001: [1] }, "Mapeado", "");
    expect(result.map((r) => r.id)).toEqual(["SOD_001"]);
  });

  it("matches search against id or description", () => {
    expect(selectFilteredRisks(risks, {}, "ALL", "jobs").map((r) => r.id)).toEqual(["SAT_001"]);
    expect(selectFilteredRisks(risks, {}, "ALL", "sod_002").map((r) => r.id)).toEqual(["SOD_002"]);
  });
});

describe("selectImpliedFunctionalityIds", () => {
  it("unions functionalities across every selected activity, without duplicates", () => {
    expect(selectImpliedFunctionalityIds([1, 2], activities).sort()).toEqual([10, 11, 12]);
  });

  it("is empty for no activities selected", () => {
    expect(selectImpliedFunctionalityIds([], activities)).toEqual([]);
  });
});

describe("planLearnedLinks", () => {
  const row = (riskId: string, ...activityNames: string[]): ReportRiskRow => ({
    riskId,
    description: "",
    criticality: "Média",
    module: "",
    sides: activityNames.map((activity) => ({ activity, functionality: `[x] ${activity}` })),
  });

  it("splits the links a report proves into new and already curated, once each", () => {
    const section = [
      row("SOD_001", "Manter cadastro", "Aprovar baixa"),
      row("SOD_001", "Manter cadastro", "Aprovar baixa"),
      row("SAT_001", "Aprovar baixa"),
    ];
    const plan = planLearnedLinks(section, risks, activities, { SOD_001: [1] });
    expect(plan.existingLinks).toEqual([{ riskId: "SOD_001", activityId: 1, activityName: "Manter cadastro" }]);
    expect(plan.newLinks).toEqual([
      { riskId: "SOD_001", activityId: 2, activityName: "Aprovar baixa" },
      { riskId: "SAT_001", activityId: 2, activityName: "Aprovar baixa" },
    ]);
    expect(plan.unknownRisks).toEqual([]);
    expect(plan.unknownActivities).toEqual([]);
  });

  it("lists risks and activities the reference exports don't have instead of linking them", () => {
    const plan = planLearnedLinks(
      [row("SOD_999", "Manter cadastro"), row("SOD_002", "Atividade inexistente")],
      risks,
      activities,
      {}
    );
    expect(plan.newLinks).toEqual([]);
    expect(plan.unknownRisks).toEqual(["SOD_999"]);
    expect(plan.unknownActivities).toEqual(["Atividade inexistente"]);
  });
});

describe("isSameActivitySet", () => {
  it("ignores order", () => {
    expect(isSameActivitySet([1, 2], [2, 1])).toBe(true);
    expect(isSameActivitySet([], [])).toBe(true);
  });

  it("sees an added, removed or swapped activity", () => {
    expect(isSameActivitySet([1], [1, 2])).toBe(false);
    expect(isSameActivitySet([1, 2], [1])).toBe(false);
    expect(isSameActivitySet([1, 2], [1, 3])).toBe(false);
  });
});
