import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { getDb } from "@/db";
import { sodRiskActivities } from "@/db/schema";
import { logActivity } from "@/lib/server/activity";
import { requireUser } from "@/lib/server/session";

/**
 * Replaces the full set of activities curated for one risk. The curator
 * always sends the complete list for the risk, which is simpler than diffing
 * add/remove, and the set per risk is small (a handful of activities).
 */
export async function PUT(request: NextRequest, { params }: { params: Promise<{ riskId: string }> }) {
  const guard = await requireUser("edit-sod-curation");
  if (guard.response) return guard.response;

  const { riskId } = await params;
  const body = (await request.json()) as { activityIds?: unknown };

  if (!Array.isArray(body.activityIds) || !body.activityIds.every((id) => Number.isFinite(id))) {
    return NextResponse.json({ error: "activityIds deve ser uma lista de números." }, { status: 400 });
  }
  const activityIds: number[] = body.activityIds;

  const db = getDb();

  // db.batch runs as one transaction: if the insert fails, the delete is
  // rolled back and the risk keeps the mapping it had.
  const clear = db.delete(sodRiskActivities).where(eq(sodRiskActivities.riskId, riskId));
  if (activityIds.length > 0) {
    await db.batch([
      clear,
      db.insert(sodRiskActivities).values(activityIds.map((activityId) => ({ riskId, activityId }))),
    ]);
  } else {
    await clear;
  }

  await logActivity(
    guard.user.id,
    "curadoria-sod",
    `Mapeou o risco ${riskId} com ${activityIds.length} atividade(s): ${activityIds.join(", ") || "nenhuma"}`
  );
  return NextResponse.json({ riskId, activityIds });
}
