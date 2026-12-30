import { eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { getDb } from "@/db";
import { modules, varCatalogItems } from "@/db/schema";
import { parseCatalogEntry } from "@/lib/catalog-entry";
import { toAvailableModules } from "@/lib/catalog-modules";
import { logActivity } from "@/lib/server/activity";
import { requireUser } from "@/lib/server/session";

export async function GET() {
  const guard = await requireUser();
  if (guard.response) return guard.response;

  const db = getDb();

  const [items, moduleRows] = await Promise.all([
    db
      .select({
        id: varCatalogItems.id,
        code: varCatalogItems.code,
        name: varCatalogItems.name,
        moduleId: varCatalogItems.moduleId,
        moduleName: modules.name,
      })
      .from(varCatalogItems)
      .innerJoin(modules, eq(varCatalogItems.moduleId, modules.id)),
    db.select().from(modules).orderBy(modules.id),
  ]);

  return NextResponse.json({ items, modules: toAvailableModules(moduleRows) });
}

export async function POST(request: NextRequest) {
  const guard = await requireUser("edit-catalog");
  if (guard.response) return guard.response;

  const body = (await request.json().catch(() => null)) as { overwrite?: unknown } | null;
  const { item, error } = parseCatalogEntry(body);
  if (!item) return NextResponse.json({ error }, { status: 400 });
  const { id, code, name, moduleId, moduleName } = item;

  const db = getDb();
  const [[existing], [module]] = await Promise.all([
    db.select({ name: varCatalogItems.name }).from(varCatalogItems).where(eq(varCatalogItems.id, id)),
    db.select().from(modules).where(eq(modules.id, moduleId)),
  ]);

  if (existing && body?.overwrite !== true) {
    return NextResponse.json({ error: `O ID ${id} já existe no dicionário: ${existing.name}.` }, { status: 409 });
  }
  // One entry must not rename a module that thousands of others share.
  if (module && module.name !== moduleName) {
    return NextResponse.json({ error: `O módulo ${moduleId} já existe com o nome "${module.name}".` }, { status: 409 });
  }

  await db.batch([
    db.insert(modules).values({ id: moduleId, name: moduleName }).onConflictDoNothing(),
    db
      .insert(varCatalogItems)
      .values({ id, code, name, moduleId })
      .onConflictDoUpdate({
        target: varCatalogItems.id,
        set: { code: sql`excluded.code`, name: sql`excluded.name`, moduleId: sql`excluded.module_id` },
      }),
  ]);

  await logActivity(
    guard.user.id,
    "edicao-catalogo",
    existing ? `Alterou a funcionalidade ${id}: "${existing.name}" → "${name}"` : `Adicionou a funcionalidade ${id} (${name})`
  );

  return NextResponse.json(item, { status: existing ? 200 : 201 });
}
