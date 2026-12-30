import type { VarCatalogItem } from "@/types";
import { codeFromName } from "@/lib/catalog-upload";

/** Largest value the Postgres integer columns hold. */
const MAX_ID = 2147483647;

function toPositiveInt(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n > 0 && n <= MAX_ID ? n : null;
}

/** Validates one hand-typed dictionary entry; used by the form and again by the API. */
export function parseCatalogEntry(
  input: unknown
): { item: VarCatalogItem; error?: undefined } | { item?: undefined; error: string } {
  const raw = (input ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

  const id = toPositiveInt(raw.id);
  if (id === null) return { error: "ID da funcionalidade inválido: use um número inteiro maior que zero." };
  const name = text(raw.name);
  if (!name) return { error: "Informe o nome da funcionalidade." };
  const moduleId = toPositiveInt(raw.moduleId);
  if (moduleId === null) return { error: "ID do módulo inválido: use um número inteiro maior que zero." };
  const moduleName = text(raw.moduleName);
  if (!moduleName) return { error: "Informe o nome do módulo." };

  return { item: { id, code: codeFromName(name), name, moduleId, moduleName } };
}
