import { describe, expect, it } from "vitest";

import { prepareText, similarityAtLeast } from "@/lib/similarity";

const similarity = (a: string, b: string, min = 0) => similarityAtLeast(prepareText(a), prepareText(b), min);

/** Textbook full-matrix Levenshtein, to check the shortcuts against. */
function plainSimilarity(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 1 : (longest - d[a.length][b.length]) / longest;
}

const WORDS = ["", "a", "incluir", "excluir", "incluir baixa", "baixa incluir", "retorno cobrança", "retorno cobranca", "çççç"];

describe("similarityAtLeast", () => {
  it("scores every pair like the plain algorithm when nothing is cut off", () => {
    for (const a of WORDS) for (const b of WORDS) expect(similarity(a, b)).toBe(plainSimilarity(a, b));
  });

  it("only withholds scores below the minimum, never one exactly on it", () => {
    for (const a of WORDS)
      for (const b of WORDS) {
        const score = plainSimilarity(a, b);
        expect(similarity(a, b, score)).toBe(score);
        for (const min of [0.5, 0.72, 0.9]) expect(similarity(a, b, min)).toBe(score >= min ? score : null);
      }
  });
});
