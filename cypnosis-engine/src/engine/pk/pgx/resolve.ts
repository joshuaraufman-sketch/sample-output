/**
 * CYPnosis Engine — PGx v2 Resolver
 *
 * Converts a patient PGxProfile into pre-resolved IntrinsicActivityModifiers
 * that are passed to reconstructClearance() at the same architectural layer
 * as smoking induction — before DDI clearance reconstruction, not post-hoc.
 *
 * Design principles:
 *   - Deterministic: fixed production-mode activity values (not ranges)
 *   - Bounded: all phenotype multipliers are clamped to physiologic bounds
 *   - Conservative: point estimates at the inhibitory (lower) end of ranges
 *   - No side-effects: pure function, no state
 *
 * Equation:
 *   Adj_i,k = clamp( M_PGx_i(k) × M_smoke(k) / inhibitionAUC / inductionAUC, EPS, MAX )
 *
 * PGx enters at M_PGx_i(k) — pathway activity space, before DDI math.
 *
 * References:
 *   - CPIC guidelines: cpicpgx.org/guidelines
 *   - FDA Table of Pharmacogenomic Biomarkers: fda.gov
 *   - PharmGKB: pharmgkb.org
 */

import type { PGxProfile, PGxPhenotype } from '../../types';
import type { IntrinsicActivityModifiers } from './schema';

// ─── Phenotype Activity Table ─────────────────────────────────────────────────
//
// Fixed deterministic point estimates for production mode.
// These represent conservative (lower-bound) estimates calibrated to the
// population median for each phenotype class.
//
// Bounds declared for regulatory traceability — values are clamped to these
// ranges at resolution time to guard against future data updates that might
// push values outside physiologic plausibility.

/** Fixed activity multiplier for each phenotype (deterministic, production mode). */
export const PGX_ACTIVITY_POINT: Record<PGxPhenotype, number> = {
  poor_metabolizer:          0.10,  // Spec bound: 0.05–0.25
  intermediate_metabolizer:  0.50,  // Spec bound: 0.40–0.70
  normal_metabolizer:        1.00,  // Reference: 1.0 (invariant)
  rapid_metabolizer:         1.30,  // Spec bound: 1.2–1.6
  ultrarapid_metabolizer:    1.80,  // Spec bound: 1.6–2.0
};

/** Min/max physiologic bounds for each phenotype (for clamp guard). */
export const PGX_ACTIVITY_BOUNDS: Record<PGxPhenotype, { min: number; max: number }> = {
  poor_metabolizer:          { min: 0.05, max: 0.25 },
  intermediate_metabolizer:  { min: 0.40, max: 0.70 },
  normal_metabolizer:        { min: 1.00, max: 1.00 },
  rapid_metabolizer:         { min: 1.20, max: 1.60 },
  ultrarapid_metabolizer:    { min: 1.60, max: 2.00 },
};

/**
 * Resolve a single phenotype to a clamped, deterministic activity multiplier.
 * Returns 1.0 for undefined/normal inputs.
 *
 * @param phenotype  PGx phenotype label
 * @returns          Clamped activity multiplier in (0, 2.0]
 */
export function resolveActivityMultiplier(phenotype: PGxPhenotype): number {
  const point  = PGX_ACTIVITY_POINT[phenotype];
  const bounds = PGX_ACTIVITY_BOUNDS[phenotype];
  // Defensive clamp — invariant against future table edits
  return Math.min(bounds.max, Math.max(bounds.min, point));
}

// ─── Modeled Enzymes ──────────────────────────────────────────────────────────
//
// Only CYP enzymes are modeled in the intrinsic activity layer.
// ABCB1 (P-gp) affects CNS penetration proxy only — not hepatic clearance.
// See ABCB1 note in PatientContext for transporter handling.

/** CYP isoforms supported in the PGx intrinsic modifier layer. */
export const PGX_MODELED_ENZYMES: Array<keyof PGxProfile> = [
  'CYP2D6',
  'CYP2C19',
  'CYP1A2',
  'CYP3A4',
  'CYP2C9',
  'CYP2B6',
];

// ─── Neutral Default ──────────────────────────────────────────────────────────

/**
 * Default PGx modifier: disabled, no per-pathway entries.
 * Using this as the default leaves DDI math unchanged (all activities = 1.0).
 */
export const NEUTRAL_PGX: IntrinsicActivityModifiers = {
  enabled: false,
  enzyme: {},
};

// ─── Resolver Function ────────────────────────────────────────────────────────

/**
 * Convert a patient PGxProfile to IntrinsicActivityModifiers for the engine.
 *
 * When enabled is false (or no profile provided), returns NEUTRAL_PGX.
 * When enabled is true, resolves each modeled enzyme to its fixed activity
 * multiplier. Enzymes absent from the profile default to 1.0 (normal).
 *
 * ABCB1/P-glycoprotein is intentionally excluded: transporter PGx modifies
 * CNS penetration proxy only and must not enter hepatic CL reconstruction.
 *
 * @param profile   Patient PGx genotype/phenotype assignments
 * @param enabled   Whether PGx modification is active for this analysis
 * @returns         Pre-resolved IntrinsicActivityModifiers for the engine
 */
export function resolvePGxModifiers(
  profile: PGxProfile | undefined,
  enabled: boolean
): IntrinsicActivityModifiers {
  if (!enabled || !profile) return NEUTRAL_PGX;

  const enzyme: IntrinsicActivityModifiers['enzyme'] = {};

  for (const pathway of PGX_MODELED_ENZYMES) {
    const phenotype = profile[pathway];
    if (!phenotype) continue;  // Not genotyped → neutral (no entry = 1.0)
    if (phenotype === 'normal_metabolizer') continue;  // Explicit normal → no modifier needed

    const activityMultiplier = resolveActivityMultiplier(phenotype);
    enzyme[pathway] = {
      activityMultiplier,
      phenotype,
    };
  }

  return {
    enabled: true,
    enzyme,
  };
}

/**
 * Return the phenotype label string for display.
 * e.g. 'poor_metabolizer' → 'Poor Metabolizer'
 */
export function formatPhenotype(phenotype: PGxPhenotype): string {
  return phenotype
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
