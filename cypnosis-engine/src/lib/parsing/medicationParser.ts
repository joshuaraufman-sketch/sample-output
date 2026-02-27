/**
 * Medication list parser — UI layer only.
 *
 * Converts free-text medication lists into structured ParsedMedication objects
 * suitable for populating the regimen builder.
 *
 * Architectural constraints (non-negotiable):
 *   • Does NOT import modeling code (/engine/*)
 *   • Does NOT import or mutate any store
 *   • Does NOT call PK utilities
 *   • Does NOT introduce nondeterminism (no Math.random, no Date.now in logic)
 *   • Output is identical in structure to manual regimen entry
 */

import type { DrugCard } from '../../data/schema';
import { DRUG_REGISTRY, resolveDrug } from '../../data/drugs/index';
import {
  normalize,
  extractDrugNamePart,
  extractFormulationFlag,
} from './stringNormalization';
import {
  fuzzyMatchAll,
  FUZZY_THRESHOLD,
  AMBIGUOUS_THRESHOLD,
  type FuzzyCandidate,
} from './fuzzyMatch';

// ─── Public types ─────────────────────────────────────────────────────────────

export interface ParsedMedication {
  /** The original unmodified input line. */
  originalLine: string;
  /** Best-matched drug card, or null if unresolved. */
  matchedDrug: DrugCard | null;
  /** Numeric dose extracted via regex, or null if absent. */
  parsedDose: number | null;
  /** Detected formulation flag (XR, ER, XL, IR, CR, SR), if present. */
  formulationFlag?: string;
  /** Confidence in [0, 1]; 1.0 = exact alias/id match. */
  confidenceScore: number;
  /** Resolution status. */
  status: 'matched' | 'ambiguous' | 'unrecognized';
  /**
   * Candidate alternatives for ambiguous lines.
   * Empty for matched/unrecognized.
   */
  alternatives: DrugCard[];
}

// ─── Internal constants ───────────────────────────────────────────────────────

/** Captures leading numeric value; optional unit suffix is consumed but not captured. */
const DOSE_REGEX = /(\d+(?:\.\d+)?)\s*(?:mg|mcg|g|ml)?\b/i;

/**
 * Gap below which two top candidates are considered "too close to auto-pick".
 * When top-2 scores are within this delta and both ≥ FUZZY_THRESHOLD, we flag
 * as ambiguous even though the top score meets the threshold.
 */
const AMBIGUITY_DELTA = 0.08;

// ─── Candidate index ──────────────────────────────────────────────────────────

/**
 * Build a flat fuzzy-candidate list from the drug registry.
 * Called once per parseMedicationList invocation — no global state.
 */
function buildCandidates(drugs: DrugCard[]): FuzzyCandidate[] {
  return drugs.map(drug => ({
    id: drug.id,
    displayName: drug.displayName,
    names: [
      normalize(drug.id),
      normalize(drug.displayName),
      ...drug.aliases.map(normalize),
    ],
  }));
}

// ─── Single-line parser ───────────────────────────────────────────────────────

function parseLine(
  line: string,
  candidates: FuzzyCandidate[]
): ParsedMedication {
  const trimmed = line.trim();

  // Extract numeric dose (first match wins)
  const doseMatch = trimmed.match(DOSE_REGEX);
  const parsedDose = doseMatch ? parseFloat(doseMatch[1]) : null;

  // Extract optional formulation flag
  const formulationFlag = extractFormulationFlag(trimmed);

  // Normalize the drug name portion (everything before the first digit)
  const namePart = extractDrugNamePart(trimmed);

  if (!namePart) {
    return unrecognized(trimmed, parsedDose, formulationFlag);
  }

  // ── Pass 1: exact alias/id lookup (O(1)) ────────────────────────────────
  const exactId = resolveDrug(namePart);
  if (exactId) {
    const drug = DRUG_REGISTRY[exactId];
    if (drug) {
      return {
        originalLine: trimmed,
        matchedDrug: drug,
        parsedDose,
        formulationFlag,
        confidenceScore: 1.0,
        status: 'matched',
        alternatives: [],
      };
    }
  }

  // ── Pass 2: fuzzy match ──────────────────────────────────────────────────
  const fuzzyResults = fuzzyMatchAll(namePart, candidates);

  if (fuzzyResults.length === 0) {
    return unrecognized(trimmed, parsedDose, formulationFlag);
  }

  const top = fuzzyResults[0];
  const topDrug = DRUG_REGISTRY[top.id] ?? null;

  // Below ambiguous threshold — no usable match
  if (top.score < AMBIGUOUS_THRESHOLD) {
    return unrecognized(trimmed, parsedDose, formulationFlag);
  }

  // Above confident threshold — check for a dangerously close runner-up
  if (top.score >= FUZZY_THRESHOLD) {
    const runnerUp = fuzzyResults[1];
    const tooClose =
      runnerUp !== undefined &&
      runnerUp.score >= FUZZY_THRESHOLD &&
      top.score - runnerUp.score < AMBIGUITY_DELTA;

    if (tooClose) {
      // Both candidates are plausible — require user disambiguation
      return ambiguous(
        trimmed, parsedDose, formulationFlag, top.score, fuzzyResults, 5
      );
    }

    // Confident single match
    return {
      originalLine: trimmed,
      matchedDrug: topDrug,
      parsedDose,
      formulationFlag,
      confidenceScore: top.score,
      status: topDrug ? 'matched' : 'unrecognized',
      alternatives: [],
    };
  }

  // Between thresholds — ambiguous, user must choose
  return ambiguous(
    trimmed, parsedDose, formulationFlag, top.score, fuzzyResults, 5
  );
}

// ─── Result helpers ───────────────────────────────────────────────────────────

function unrecognized(
  line: string,
  parsedDose: number | null,
  formulationFlag?: string
): ParsedMedication {
  return {
    originalLine: line,
    matchedDrug: null,
    parsedDose,
    formulationFlag,
    confidenceScore: 0,
    status: 'unrecognized',
    alternatives: [],
  };
}

function ambiguous(
  line: string,
  parsedDose: number | null,
  formulationFlag: string | undefined,
  score: number,
  fuzzyResults: Array<{ id: string; score: number }>,
  limit: number
): ParsedMedication {
  const alts = fuzzyResults
    .slice(0, limit)
    .map(r => DRUG_REGISTRY[r.id])
    .filter((d): d is DrugCard => d !== undefined);

  return {
    originalLine: line,
    matchedDrug: null, // user must confirm before we commit
    parsedDose,
    formulationFlag,
    confidenceScore: score,
    status: 'ambiguous',
    alternatives: alts,
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Parse a free-text medication list into structured ParsedMedication objects.
 *
 * @param rawText       - Newline-separated medication list from the user.
 * @param drugDatabase  - Array of DrugCard objects to match against.
 *                        Typically `Object.values(DRUG_REGISTRY)`.
 *
 * Input lines:
 *   - Split on `\n`
 *   - Trimmed
 *   - Empty lines discarded
 *   - Every non-empty line produces exactly one ParsedMedication (never discarded)
 *
 * No line is silently dropped. Status is always one of:
 *   'matched' | 'ambiguous' | 'unrecognized'
 */
export function parseMedicationList(
  rawText: string,
  drugDatabase: DrugCard[]
): ParsedMedication[] {
  const lines = rawText
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0);

  if (lines.length === 0) return [];

  const candidates = buildCandidates(drugDatabase);
  return lines.map(line => parseLine(line, candidates));
}
