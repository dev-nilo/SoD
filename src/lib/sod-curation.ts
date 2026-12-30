import type { ReportRiskRow, SodActivity, SodRisk, SodRiskMappings } from "@/types";

export type SodCurationFilter = "ALL" | "Mapeado" | "Pendente";

/**
 * Pure curation-session helpers: no React, no fetch. Mirrors the shape of
 * comparison-session.ts: mappings are the analogue of overrides, kept
 * apart from the risk/activity reference data they're curated against.
 */

export function toggleActivity(activityIds: number[], activityId: number): number[] {
  return activityIds.includes(activityId)
    ? activityIds.filter((id) => id !== activityId)
    : [...activityIds, activityId];
}

export function selectStats(risks: SodRisk[], mappings: SodRiskMappings) {
  const total = risks.length;
  const mapped = risks.filter((r) => (mappings[r.id]?.length ?? 0) > 0).length;
  return { total, mapped, pending: total - mapped };
}

export function selectFilteredRisks(
  risks: SodRisk[],
  mappings: SodRiskMappings,
  filterStatus: SodCurationFilter,
  searchQuery: string
): SodRisk[] {
  const query = searchQuery.trim().toLowerCase();
  return risks.filter((risk) => {
    const isMapped = (mappings[risk.id]?.length ?? 0) > 0;
    const matchesFilter =
      filterStatus === "ALL" || (filterStatus === "Mapeado" ? isMapped : !isMapped);
    const matchesSearch =
      query.length === 0 ||
      risk.id.toLowerCase().includes(query) ||
      risk.description.toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });
}

export function selectFilteredActivities(activities: SodActivity[], searchQuery: string): SodActivity[] {
  const query = searchQuery.trim().toLowerCase();
  if (!query) return activities;
  return activities.filter((a) => a.name.toLowerCase().includes(query));
}

/**
 * The functionalities a set of selected activities jointly requires. It is the
 * preview that lets a curator sanity-check their pick before saving.
 */
export function selectImpliedFunctionalityIds(activityIds: number[], activities: SodActivity[]): number[] {
  const byId = new Map(activities.map((a) => [a.id, a]));
  const ids = new Set<number>();
  for (const activityId of activityIds) {
    for (const functionalityId of byId.get(activityId)?.functionalityIds ?? []) {
      ids.add(functionalityId);
    }
  }
  return [...ids];
}

export interface LearnedLink {
  riskId: string;
  activityId: number;
  activityName: string;
}

export interface LearnedLinksPlan {
  /** Links the report proves that the matrix doesn't have yet. */
  newLinks: LearnedLink[];
  /** Links the report proves that the matrix already has. */
  existingLinks: LearnedLink[];
  /** Risk ids the report names that aren't in the reference export. */
  unknownRisks: string[];
  /** Activity names the report uses that aren't in the activities export. */
  unknownActivities: string[];
}

/**
 * What learning from a Vennx report's risk section would change in the
 * matrix, for the curator to review before anything is written. Every
 * section row names the activities that trigger its risk, so each
 * (risk, activity) pair is a link the report proves. Learning only adds:
 * a link the report doesn't mention is left alone, since a single profile
 * never shows every way a risk can fire.
 */
export function planLearnedLinks(
  riskSection: ReportRiskRow[],
  risks: SodRisk[],
  activities: SodActivity[],
  mappings: SodRiskMappings
): LearnedLinksPlan {
  const riskIds = new Set(risks.map((r) => r.id));
  const activityByName = new Map(activities.map((a) => [a.name.trim(), a]));
  const seen = new Set<string>();
  const plan: LearnedLinksPlan = { newLinks: [], existingLinks: [], unknownRisks: [], unknownActivities: [] };

  for (const row of riskSection) {
    if (!riskIds.has(row.riskId)) {
      if (!plan.unknownRisks.includes(row.riskId)) plan.unknownRisks.push(row.riskId);
      continue;
    }
    for (const side of row.sides) {
      if (!side.activity) continue;
      const activity = activityByName.get(side.activity.trim());
      if (!activity) {
        if (!plan.unknownActivities.includes(side.activity)) plan.unknownActivities.push(side.activity);
        continue;
      }
      const key = `${row.riskId}|${activity.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const link = { riskId: row.riskId, activityId: activity.id, activityName: activity.name };
      (mappings[row.riskId]?.includes(activity.id) ? plan.existingLinks : plan.newLinks).push(link);
    }
  }
  return plan;
}

/** Whether two activity lists hold the same ids, whatever the order. */
export function isSameActivitySet(a: number[], b: number[]): boolean {
  const ids = new Set(a);
  return ids.size === new Set(b).size && b.every((id) => ids.has(id));
}
