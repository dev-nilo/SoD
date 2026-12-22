import { inArray } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { getDb } from "@/db";
import { sodActivities, sodRiskActivities, sodRisks } from "@/db/schema";
import { logActivity } from "@/lib/server/activity";
import { requireUser } from "@/lib/server/session";

interface Link {
  riskId: string;
  activityId: number;
}

function isLink(value: unknown): value is Link {
  const v = value as Link;
  return !!v && typeof v.riskId === "string" && v.riskId.trim() !== "" && Number.isInteger(v.activityId);
}

/**
 * Adds the (risk, activity) links a curator confirmed after previewing what
 * a Vennx report's risk section proves (see planLearnedLinks). Only adds:
 * links already in the matrix are left as they are, and nothing is removed.
 */
export async function POST(request: NextRequest) {
  const guard = await requireUser("edit-sod-curation");
  if (guard.response) return guard.response;

  const body = (await request.json()) as { fileName?: unknown; links?: unknown };
  const fileName = typeof body.fileName === "string" ? body.fileName : "relatório";
  if (!Array.isArray(body.links) || body.links.length === 0 || !body.links.every(isLink)) {
    return NextResponse.json({ error: "Nenhuma ligação válida para gravar." }, { status: 400 });
  }
  const links: Link[] = body.links;

  const db = getDb();
  const riskIds = [...new Set(links.map((l) => l.riskId))];
  const activityIds = [...new Set(links.map((l) => l.activityId))];
  const [knownRisks, knownActivities] = await Promise.all([
    db.select({ id: sodRisks.id }).from(sodRisks).where(inArray(sodRisks.id, riskIds)),
    db.select({ id: sodActivities.id }).from(sodActivities).where(inArray(sodActivities.id, activityIds)),
  ]);
  if (knownRisks.length !== riskIds.length || knownActivities.length !== activityIds.length) {
    return NextResponse.json({ error: "A lista cita riscos ou atividades que não existem." }, { status: 400 });
  }

  const inserted = await db
    .insert(sodRiskActivities)
    .values(links.map(({ riskId, activityId }) => ({ riskId, activityId })))
    .onConflictDoNothing({ target: [sodRiskActivities.riskId, sodRiskActivities.activityId] })
    .returning();

  await logActivity(
    guard.user.id,
    "curadoria-sod",
    `Aprendeu ${inserted.length} ligação(ões) risco-atividade do relatório ${fileName} (riscos: ${riskIds.join(", ")})`
  );
  return NextResponse.json({ links: inserted });
}
