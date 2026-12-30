import { describe, expect, it } from "vitest";

import { parseCatalogEntry } from "@/lib/catalog-entry";

const valid = { id: "9999", name: " [01.02] Incluir, alterar e excluir ", moduleId: "2", moduleName: "TOTVS Gestão Financeira" };

describe("parseCatalogEntry", () => {
  it("keeps commas in the name and derives the code from it", () => {
    expect(parseCatalogEntry(valid).item).toEqual({
      id: 9999,
      code: "[01.02]",
      name: "[01.02] Incluir, alterar e excluir",
      moduleId: 2,
      moduleName: "TOTVS Gestão Financeira",
    });
  });

  it.each(["abc", "", null, undefined, 0, -5, 1.5, "1e3", 99999999999, true])("rejects the id %s", (id) => {
    expect(parseCatalogEntry({ ...valid, id }).error).toMatch(/ID da funcionalidade/);
    expect(parseCatalogEntry({ ...valid, moduleId: id }).error).toMatch(/ID do módulo/);
  });

  it("rejects blank names and a missing body", () => {
    expect(parseCatalogEntry({ ...valid, name: "  " }).error).toBeTruthy();
    expect(parseCatalogEntry({ ...valid, moduleName: "" }).error).toBeTruthy();
    expect(parseCatalogEntry(null).error).toBeTruthy();
  });
});
