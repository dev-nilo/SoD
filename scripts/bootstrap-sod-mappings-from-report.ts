import * as path from "path";
import * as XLSX from "xlsx";

import { getDb } from "../src/db";
import { sodActivities, sodActivityFunctionalities, sodRiskActivities, sodRisks } from "../src/db/schema";
import { extractRiskSection, RISK_SECTION_TITLE } from "../src/lib/profile-report-import";
import { planLearnedLinks } from "../src/lib/sod-curation";
import { toSodRiskMatrix } from "../src/lib/sod-risk-matrix";

/**
 * Command-line twin of the curation screen's "Aprender ligações de um
 * relatório Vennx": reads a Vennx Access "Análise de Risco Perfil" report's
 * "Riscos SoD para perfil" section and adds the (risk, activity) links it
 * proves to sod_risk_activities. Same reader and planner as the screen.
 * Only adds, so it is safe to re-run on the same or a new report.
 */

function readRows(filePath: string): unknown[][] {
  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, defval: "" });
}

async function main() {
  const filePath = process.argv[2] ?? path.join(__dirname, "..", "samples", "analisar-risco.xlsx");
  const section = extractRiskSection(readRows(filePath));
  if (section === null) throw new Error(`Não encontrei a seção "${RISK_SECTION_TITLE}" no arquivo.`);

  const db = getDb();
  const [riskRows, activityRows, activityLinkRows, riskLinkRows] = await Promise.all([
    db.select().from(sodRisks),
    db.select().from(sodActivities),
    db.select().from(sodActivityFunctionalities),
    db.select().from(sodRiskActivities),
  ]);
  const { risks, activities, mappings } = toSodRiskMatrix(riskRows, activityRows, activityLinkRows, riskLinkRows);
  const plan = planLearnedLinks(section, risks, activities, mappings);

  if (plan.newLinks.length > 0) {
    await db
      .insert(sodRiskActivities)
      .values(plan.newLinks.map(({ riskId, activityId }) => ({ riskId, activityId })))
      .onConflictDoNothing({ target: [sodRiskActivities.riskId, sodRiskActivities.activityId] });
  }

  console.log(
    `${plan.newLinks.length} new risk-activity links, ${plan.existingLinks.length} already present, from ${section.length} report rows.`
  );
  if (plan.unknownRisks.length > 0) console.log(`Risks not in the catalog, skipped: ${plan.unknownRisks.join(", ")}`);
  if (plan.unknownActivities.length > 0)
    console.log(`Activity names not in the catalog, skipped: ${plan.unknownActivities.join(", ")}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
