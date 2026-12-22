import { matchFunctionality } from "@/lib/match-engine";
import type {
  MatchedProfileFunctionality,
  ProfileFunctionalityRow,
  ReportRiskRow,
  SodActivity,
  SodRisk,
  SodRiskKind,
  SodRiskMappings,
  TriggeredRisk,
  VarCatalogItem,
} from "@/types";

/** How profile lines and report sections are compared by name: case, edge and inner spacing ignored. */
export function functionalityKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Whether a profile-report status marks the line as added by this ticket.
 * Report exports spell it "Adicionado" or "Adicionada" depending on the
 * source, so both count.
 */
export function isAddedStatus(status: string): boolean {
  return /^adicionad[oa]$/i.test(status.trim());
}

const CRITICALITY_LABEL: Record<number, string> = { 2: "Média" };

/**
 * The matrix stores criticality as a number while Vennx reports print a
 * label. Every risk in the reference export is level 2, which the reports
 * print as "Média". No other level has been seen in a report, so those
 * are shown as their number rather than guessed.
 */
export function criticalityLabel(level: number): string {
  return CRITICALITY_LABEL[level] ?? String(level);
}

function mostCommon(values: string[]): string | null {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: string | null = null;
  for (const [value, count] of counts) if (best === null || count > counts.get(best)!) best = value;
  return best;
}

/**
 * The TOTVS module a profile belongs to. Reports only say "TOTVS RM" as
 * the system, and the same code and name often exist in several modules
 * ("[01] Cadastros" is in five). The risk section names the module on
 * every row, so it wins when present. Otherwise each line whose exact name
 * exists in a single module casts a vote, and the majority wins.
 */
export function inferProfileModule(
  rows: ProfileFunctionalityRow[],
  catalog: VarCatalogItem[],
  riskSection: ReportRiskRow[] | null
): string | null {
  const fromSection = mostCommon((riskSection ?? []).map((r) => r.module).filter(Boolean));
  if (fromSection) return fromSection;

  const modulesByName = new Map<string, Set<string>>();
  for (const item of catalog) {
    const key = functionalityKey(item.name);
    const set = modulesByName.get(key) ?? new Set<string>();
    set.add(item.moduleName);
    modulesByName.set(key, set);
  }
  const votes = rows.flatMap((row) => {
    const modules = modulesByName.get(functionalityKey(row.funcionalidade));
    return modules && modules.size === 1 ? [...modules] : [];
  });
  return mostCommon(votes);
}

/**
 * Matches each profile functionality line against the VAR catalog, reusing
 * the same matching cascade the Validador uses: first within the profile's
 * module, then across the whole catalog for lines the module doesn't have.
 * A line with no acceptable match is dropped here rather than carried
 * through as a null.
 */
export function matchProfileFunctionalities(
  rows: ProfileFunctionalityRow[],
  catalog: VarCatalogItem[],
  moduleName: string | null = null
): MatchedProfileFunctionality[] {
  const moduleId = moduleName ? catalog.find((i) => i.moduleName === moduleName)?.moduleId ?? null : null;
  return rows
    .map((row) => {
      const item =
        (moduleId !== null ? matchFunctionality(row.funcionalidade, catalog, moduleId).matchedItem : null) ??
        matchFunctionality(row.funcionalidade, catalog, null).matchedItem;
      return item ? { item, name: row.funcionalidade, status: row.status } : null;
    })
    .filter((m): m is MatchedProfileFunctionality => m !== null);
}

/**
 * Turns the report's own risk section into the analysis result, one
 * combination per section row, exactly as Vennx listed them. Nothing here
 * goes through the VAR catalog or the curated matrix, so a functionality
 * the catalog doesn't know can't make a risk disappear. Whether a side was
 * added by the ticket comes from the profile line with the same name.
 */
export function triggeredRisksFromReport(
  riskSection: ReportRiskRow[],
  profileRows: ProfileFunctionalityRow[],
  knownRisks: SodRisk[]
): TriggeredRisk[] {
  const statusByName = new Map(profileRows.map((r) => [functionalityKey(r.funcionalidade), r.status]));
  const kindById = new Map(knownRisks.map((r) => [r.id, r.kind]));

  return riskSection.map((row) => {
    // A risk missing from the reference export still needs a kind: a single side is how critical risks look.
    const kind: SodRiskKind = kindById.get(row.riskId) ?? (row.sides.length === 1 ? "critico" : "funcao");
    return {
      risk: { id: row.riskId, kind, description: row.description, criticality: row.criticality },
      matches: row.sides.map((side) => ({
        activityName: side.activity,
        functionalityName: side.functionality,
        status: statusByName.get(functionalityKey(side.functionality)) ?? "",
      })),
    };
  });
}

function cartesianProduct<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>((acc, list) => acc.flatMap((combo) => list.map((item) => [...combo, item])), [[]]);
}

/**
 * The fallback for reports without a risk section: evaluates the curated
 * matrix against a profile's matched functionalities. A risk fires once
 * every one of its required activities has at least one matching
 * functionality present in the profile, and emits one TriggeredRisk per
 * concrete combination found, like a Vennx report lists one row per
 * functionality pair. A risk with no curated activities yet can never
 * fire, which is why the screen flags this result as partial.
 */
export function analyzeProfileRisks(
  profileFunctionalities: MatchedProfileFunctionality[],
  risks: SodRisk[],
  activities: SodActivity[],
  mappings: SodRiskMappings
): TriggeredRisk[] {
  const activityById = new Map(activities.map((a) => [a.id, a]));
  const triggered: TriggeredRisk[] = [];

  for (const risk of risks) {
    const activityIds = mappings[risk.id];
    if (!activityIds || activityIds.length === 0) continue;

    const perActivityMatches = activityIds.map((activityId) => {
      const activity = activityById.get(activityId);
      if (!activity) return [];
      const functionalityIds = new Set(activity.functionalityIds);
      return profileFunctionalities
        .filter((pf) => functionalityIds.has(pf.item.id))
        .map((pf) => ({ activityName: activity.name, functionalityName: pf.name, status: pf.status }));
    });

    if (perActivityMatches.some((matches) => matches.length === 0)) continue;

    const info = {
      id: risk.id,
      kind: risk.kind,
      description: risk.description,
      criticality: criticalityLabel(risk.criticality),
    };
    for (const matches of cartesianProduct(perActivityMatches)) {
      triggered.push({ risk: info, matches });
    }
  }

  return triggered;
}

export function selectRisksWithAddedFunctionality(triggered: TriggeredRisk[]): TriggeredRisk[] {
  return triggered.filter((t) => t.matches.some((m) => isAddedStatus(m.status)));
}

/** One functionality the ticket adds to the profile, as listed for the analyst to check. */
export interface AddedFunctionality {
  name: string;
  /** False when it didn't match the VAR catalog. Only the matrix fallback depends on that. */
  recognized: boolean;
  /** True when it takes part in at least one triggered risk combination. */
  inRisk: boolean;
  /**
   * The system activities this functionality belongs to, each flagged by
   * whether any curated risk uses it. Under the matrix fallback this is
   * what tells "no risk" apart from "nobody has curated this yet".
   */
  activities: { name: string; curated: boolean }[];
}

/**
 * Lists the profile lines a maintenance ticket adds, in report order, so
 * the analyst can see exactly which functionalities are under review.
 */
export function listAddedFunctionalities(
  rows: ProfileFunctionalityRow[],
  matched: MatchedProfileFunctionality[],
  triggered: TriggeredRisk[],
  activities: SodActivity[],
  mappings: SodRiskMappings
): AddedFunctionality[] {
  const riskyNames = new Set(
    triggered.flatMap((t) =>
      t.matches.filter((m) => isAddedStatus(m.status)).map((m) => functionalityKey(m.functionalityName))
    )
  );
  const itemByName = new Map(matched.map((m) => [functionalityKey(m.name), m.item]));
  const curatedActivityIds = new Set(Object.values(mappings).flat());

  return rows
    .filter((row) => isAddedStatus(row.status))
    .map((row) => {
      const key = functionalityKey(row.funcionalidade);
      const item = itemByName.get(key);
      return {
        name: row.funcionalidade,
        recognized: item != null,
        inRisk: riskyNames.has(key),
        activities: item
          ? activities
              .filter((a) => a.functionalityIds.includes(item.id))
              .map((a) => ({ name: a.name, curated: curatedActivityIds.has(a.id) }))
          : [],
      };
    });
}
