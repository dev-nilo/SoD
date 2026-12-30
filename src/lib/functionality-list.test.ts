import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";

import { decodeText, isBrokenXlsx } from "@/lib/file-import";
import { parseTextRows, pickFunctionalities } from "@/lib/functionality-list";

const fromText = (content: string) => pickFunctionalities(parseTextRows(content));
const bytes = (...values: number[]) => new Uint8Array(values).buffer;

describe("reading a text list", () => {
  it("keeps one functionality per line, commas and semicolons included", () => {
    const names = ["[01] Incluir, alterar e excluir", "[02] Baixa; estorno", '[03] Relatório "A"'];
    expect(fromText(names.join("\r\n"))).toEqual(names);
  });

  it.each([";", ",", "\t"])("takes the Funcionalidade column of a table split by %j", (d) => {
    const content = [["ID", "Funcionalidade", "Sistema"], ["1", '"[01] Incluir; alterar, excluir"', "RM"], ["2", "[02] Baixa", "RM"]];
    expect(fromText(content.map((r) => r.join(d)).join("\n"))).toEqual(["[01] Incluir; alterar, excluir", "[02] Baixa"]);
  });

  it("takes the first column of a table without a header", () => {
    expect(fromText("[01] A;RM\n[02] B;RM")).toEqual(["[01] A", "[02] B"]);
  });

  it("drops a lone header and the quotes Excel adds", () => {
    expect(fromText('Funcionalidade\n"[01] A, B"\n"[02] diz ""oi"""')).toEqual(["[01] A, B", '[02] diz "oi"']);
  });

  it("returns nothing for blank content", () => {
    expect(fromText(" \n\n")).toEqual([]);
  });
});

describe("pickFunctionalities", () => {
  it("uses column A of a sheet without a header", () => {
    expect(pickFunctionalities([["[01] A", "x"], [""], ["[02] B"]])).toEqual(["[01] A", "[02] B"]);
  });

  it("refuses a profile report instead of importing removed lines", () => {
    expect(() => pickFunctionalities([["Título"], ["Perfil", "Sistema", "Funcionalidade", "Status"]])).toThrow(
      /relatório de perfil/
    );
  });
});

describe("decodeText", () => {
  it("reads UTF-8 (with or without BOM), Windows-1252 and UTF-16", () => {
    expect(decodeText(bytes(0xc3, 0xa7))).toBe("ç");
    expect(decodeText(bytes(0xef, 0xbb, 0xbf, 0xc3, 0xa7))).toBe("ç");
    expect(decodeText(bytes(0xe7, 0xe3, 0x6f))).toBe("ção");
    expect(decodeText(bytes(0xff, 0xfe, 0xe7, 0x00))).toBe("ç");
  });
});

describe("isBrokenXlsx", () => {
  it("accepts real workbooks and leaves .xls alone", () => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["a"]]), "A");
    for (const bookType of ["xlsx", "biff8"] as const) {
      expect(isBrokenXlsx("a.xlsx", XLSX.write(book, { type: "array", bookType }))).toBe(false);
    }
    expect(isBrokenXlsx("a.xls", bytes(0x3c, 0x68))).toBe(false);
  });

  it("rejects text and empty files named .xlsx", () => {
    expect(isBrokenXlsx("a.XLSX", bytes(0x69, 0x73))).toBe(true);
    expect(isBrokenXlsx("a.xlsx", bytes())).toBe(true);
  });
});
