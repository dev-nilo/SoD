/** Letter counts are folded into this many buckets; collisions only make the filter less picky, never wrong. */
const BUCKETS = 64;

export interface PreparedText {
  text: string;
  /** How many characters fall in each bucket. */
  counts: Uint16Array;
}

export function prepareText(text: string): PreparedText {
  const counts = new Uint16Array(BUCKETS);
  for (let i = 0; i < text.length; i++) counts[text.charCodeAt(i) % BUCKETS]++;
  return { text, counts };
}

/** A distance the real one can never be below: each edit fixes at most one missing and one surplus character. */
function distanceFloor(a: PreparedText, b: PreparedText): number {
  let surplus = 0;
  let missing = 0;
  for (let i = 0; i < BUCKETS; i++) {
    const diff = a.counts[i] - b.counts[i];
    if (diff > 0) surplus += diff;
    else missing -= diff;
  }
  return Math.max(surplus, missing);
}

/** Levenshtein distance, or null as soon as it's certain to be above max. */
function distanceUpTo(a: string, b: string, max: number): number | null {
  let previous = new Array<number>(b.length + 1);
  let current = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) previous[j] = j;

  for (let i = 1; i <= a.length; i++) {
    const char = a.charCodeAt(i - 1);
    let rowMin = (current[0] = i);
    for (let j = 1; j <= b.length; j++) {
      const cost =
        char === b.charCodeAt(j - 1)
          ? previous[j - 1]
          : Math.min(previous[j - 1], previous[j], current[j - 1]) + 1;
      current[j] = cost;
      if (cost < rowMin) rowMin = cost;
    }
    if (rowMin > max) return null;
    [previous, current] = [current, previous];
  }
  return previous[b.length] <= max ? previous[b.length] : null;
}

/**
 * Similaridade de Levenshtein normalizada (0..1), usada como fuzzy matching.
 * Devolve null quando ela fica abaixo de `min`: quem procura o melhor entre
 * milhares de candidatos só precisa da nota dos que ainda podem vencer, e
 * descartar os outros cedo é o que mantém a comparação rápida.
 */
export function similarityAtLeast(a: PreparedText, b: PreparedText, min: number): number | null {
  const longest = Math.max(a.text.length, b.text.length);
  if (longest === 0) return 1;

  // The epsilon keeps rounding from dropping a candidate that sits exactly on min.
  const maxDistance = Math.floor(longest * (1 - min) + 1e-9);
  if (Math.abs(a.text.length - b.text.length) > maxDistance) return null;
  if (distanceFloor(a, b) > maxDistance) return null;

  const distance = distanceUpTo(a.text, b.text, maxDistance);
  return distance === null ? null : (longest - distance) / longest;
}
