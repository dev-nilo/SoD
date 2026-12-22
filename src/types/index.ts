export interface VarCatalogItem {
  id: number;
  code: string;
  name: string;
  moduleId: number;
  moduleName: string;
}

export type MatchStatus = "Exato" | "Divergente" | "Não Encontrado";

export interface MatchResult {
  status: MatchStatus;
  rawInput: string;
  matchedItem: VarCatalogItem | null;
  confidence: number;
  reason: string;
}

export type OverrideKind = "aprovado" | "manual";

export interface ComparisonRow extends MatchResult {
  rowId: string;
  originalIndex: number;
  override: OverrideKind | null;
}

export interface ImportaVarRow {
  id: string;
  perfil: string;
  funcionalidadeId: number;
  funcionalidade: string;
}

export interface ModuleOption {
  id: string;
  name: string;
}

export type FilterStatus = "ALL" | MatchStatus;

export type SodRiskKind = "funcao" | "critico";

export interface SodRisk {
  id: string;
  kind: SodRiskKind;
  description: string;
  criticality: number;
}

export interface SodActivity {
  id: number;
  name: string;
  functionalityIds: number[];
}

/** riskId -> activity ids curated as jointly configuring that risk. */
export type SodRiskMappings = Record<string, number[]>;

/** One functionality line from a profile report (e.g. Vennx Access export). */
export interface ProfileFunctionalityRow {
  perfil: string;
  sistema: string;
  funcionalidade: string;
  status: string;
}

/** A profile functionality row once matched against the VAR catalog. */
export interface MatchedProfileFunctionality {
  item: VarCatalogItem;
  /** The line as the report spells it, which may differ from the catalog's name. */
  name: string;
  status: string;
}

/**
 * One row of a Vennx report's own "Riscos SoD para perfil" section: a risk
 * the report found, with the one (critical risk) or two (SoD pair)
 * activity/functionality sides that trigger it in this profile.
 */
export interface ReportRiskRow {
  riskId: string;
  description: string;
  /** As the report writes it, e.g. "Média". */
  criticality: string;
  module: string;
  sides: { activity: string; functionality: string }[];
}

/** Where a SoD analysis took its risks from. */
export type SodRiskSource = "relatorio" | "matriz";

export interface TriggeredRiskMatch {
  activityName: string;
  /** The functionality as the profile report spells it. */
  functionalityName: string;
  status: string;
}

/** One concrete combination of profile functionalities that satisfies every activity a risk requires. */
export interface TriggeredRisk {
  risk: {
    id: string;
    kind: SodRiskKind;
    description: string;
    /** A label such as "Média", not the matrix's numeric level. */
    criticality: string;
  };
  matches: TriggeredRiskMatch[];
}
