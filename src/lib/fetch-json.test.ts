import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchJson } from "@/lib/fetch-json";

const answer = (body: string, status: number) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, { status })));

afterEach(() => vi.unstubAllGlobals());

describe("fetchJson", () => {
  it("returns the body of a successful answer", async () => {
    answer('{"items":[1]}', 200);
    await expect(fetchJson("/x")).resolves.toEqual({ items: [1] });
  });

  it("throws the API's message on an error answer instead of returning it as data", async () => {
    answer('{"error":"Sessão expirada. Entre novamente."}', 401);
    await expect(fetchJson("/x")).rejects.toThrow("Sessão expirada. Entre novamente.");
  });

  it("throws a readable message when the answer isn't JSON", async () => {
    answer("<html>", 500);
    await expect(fetchJson("/x")).rejects.toThrow("O servidor não respondeu como esperado.");
  });

  it("words a network failure in Portuguese", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(fetchJson("/x")).rejects.toThrow("Verifique a conexão.");
  });
});
