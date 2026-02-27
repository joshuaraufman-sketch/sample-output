/**
 * Fuzzy string matching utilities for medication name resolution.
 *
 * UI-layer only — no PK engine imports, no store imports.
 * All functions are pure and deterministic.
 */

/**
 * Compute Levenshtein edit distance between two strings.
 * O(m * n) time, O(n) space.
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // Use two rows for space efficiency
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,      // deletion
        curr[j - 1] + 1,  // insertion
        prev[j - 1] + cost // substitution
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[b.length];
}

/**
 * Normalized similarity score in [0, 1].
 * 1.0 = identical strings, 0.0 = maximum edit distance.
 */
export function similarityScore(a: string, b: string): number {
  if (a === b) return 1.0;
  if (!a || !b) return 0.0;
  const dist = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return 1 - dist / maxLen;
}

/**
 * Minimum similarity to auto-confirm a match (no user intervention needed).
 */
export const FUZZY_THRESHOLD = 0.78;

/**
 * Minimum similarity to surface a candidate as ambiguous (user must choose).
 */
export const AMBIGUOUS_THRESHOLD = 0.55;

export interface FuzzyCandidate {
  id: string;
  displayName: string;
  /** All normalized name variants to match against (id, displayName, aliases). */
  names: string[];
}

export interface FuzzyMatchResult {
  id: string;
  displayName: string;
  score: number;
}

/**
 * Score a single candidate against a query.
 * Considers all name variants and awards a bonus for prefix matches.
 */
function scoreCandiate(query: string, candidate: FuzzyCandidate): number {
  let best = 0;
  for (const name of candidate.names) {
    // Direct similarity
    const sim = similarityScore(query, name);
    if (sim > best) best = sim;

    // Prefix bonus: query matches start of name (e.g. "fluox" → "fluoxetine")
    if (query.length >= 3 && name.startsWith(query)) {
      const prefixScore = 0.85 + 0.15 * (query.length / name.length);
      if (prefixScore > best) best = prefixScore;
    }

    // Containment bonus: name contains query as substring
    if (query.length >= 4 && name.includes(query)) {
      const containScore = 0.7 + 0.1 * (query.length / name.length);
      if (containScore > best) best = containScore;
    }
  }
  return best;
}

/**
 * Find all fuzzy matches for a query against a list of candidates.
 * Returns results sorted by descending score, filtered by AMBIGUOUS_THRESHOLD.
 */
export function fuzzyMatchAll(
  query: string,
  candidates: FuzzyCandidate[]
): FuzzyMatchResult[] {
  if (!query) return [];

  const results: FuzzyMatchResult[] = [];

  for (const candidate of candidates) {
    const score = scoreCandiate(query, candidate);
    if (score >= AMBIGUOUS_THRESHOLD) {
      results.push({ id: candidate.id, displayName: candidate.displayName, score });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
