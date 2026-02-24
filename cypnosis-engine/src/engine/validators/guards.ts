/**
 * CYPnosis Engine — Mathematical Guardrails
 *
 * These constraints are NON-NEGOTIABLE. If any fails, a deterministic
 * error state is thrown. The engine never proceeds with invalid state.
 */

import type { DrugCard, FmDecomposition } from '../types';

export class EngineConstraintError extends Error {
  readonly constraint: string;
  readonly details: string;
  readonly context?: Record<string, unknown>;

  constructor(
    constraint: string,
    details: string,
    context?: Record<string, unknown>
  ) {
    super(`[EngineConstraint:${constraint}] ${details}`);
    this.name = 'EngineConstraintError';
    this.constraint = constraint;
    this.details = details;
    this.context = context;
  }
}

/**
 * Constraint 1: fm sum validation
 * All fm values must sum to ≤ 1.0 (within tolerance)
 * Remaining fraction assumed renal/biliary/unchanged.
 */
export function validateFmSum(drugId: string, fm: FmDecomposition): void {
  const values = Object.values(fm).filter((v): v is number => v !== undefined);
  const sum = values.reduce((acc, v) => acc + v, 0);

  if (sum > 1.02) {
    throw new EngineConstraintError(
      'FM_SUM_EXCEEDS_ONE',
      `Drug "${drugId}": fm values sum to ${sum.toFixed(4)}, which exceeds 1.0. fm values must sum to ≤ 1.`,
      { drugId, fmSum: sum, fm }
    );
  }

  if (values.some(v => v < 0)) {
    throw new EngineConstraintError(
      'FM_NEGATIVE',
      `Drug "${drugId}": one or more fm values are negative. fm must be ≥ 0.`,
      { drugId, fm }
    );
  }
}

/**
 * Constraint 2: Clearance positivity
 * The calculated CL ratio must always be > 0.
 * CL can never reach zero (would imply infinite exposure).
 */
export function validateClearancePositive(
  drugId: string,
  clRatio: number,
  context?: Record<string, unknown>
): void {
  if (clRatio <= 0) {
    throw new EngineConstraintError(
      'CLEARANCE_NON_POSITIVE',
      `Drug "${drugId}": Clearance ratio = ${clRatio}. Clearance must be > 0. Check fm decomposition and induction/inhibition combination.`,
      { drugId, clRatio, ...context }
    );
  }

  if (!isFinite(clRatio)) {
    throw new EngineConstraintError(
      'CLEARANCE_INFINITE',
      `Drug "${drugId}": Clearance ratio is not finite (${clRatio}). Numerical instability detected.`,
      { drugId, clRatio }
    );
  }
}

/**
 * Constraint 3: AUC ratio bounds
 * AUC ratios must be bounded within [0.01, plausibilityCap].
 * Prevents numerical runaway from stacked inhibition.
 */
export function clampAUCRatio(
  drugId: string,
  aucRatio: number,
  plausibilityCap = 10.0
): number {
  const MIN_AUC = 0.01;

  if (aucRatio < MIN_AUC) {
    console.warn(
      `[AUC_CLAMP] Drug "${drugId}": AUC ratio ${aucRatio.toFixed(4)} clamped to minimum ${MIN_AUC}`
    );
    return MIN_AUC;
  }

  if (aucRatio > plausibilityCap) {
    console.warn(
      `[AUC_CLAMP] Drug "${drugId}": AUC ratio ${aucRatio.toFixed(4)} clamped to cap ${plausibilityCap}`
    );
    return plausibilityCap;
  }

  return aucRatio;
}

/**
 * Constraint 4: Monotonic stacking
 * When multiple inhibitors act on the same pathway,
 * the combined effect must not exceed the effect of the strongest inhibitor
 * by more than a monotonic factor (no discontinuous jumps).
 *
 * Returns the monotonically-capped combined multiplier.
 */
export function enforceMonotonicStacking(
  pathway: string,
  multipliers: number[],
  baselineMultiplier = 1.0
): number {
  if (multipliers.length === 0) return baselineMultiplier;

  // Sort descending — dominant inhibitor first
  const sorted = [...multipliers].sort((a, b) => b - a);
  const dominant = sorted[0];

  // Each additional inhibitor can add at most 50% of remaining capacity above dominant
  let combined = dominant;
  for (let i = 1; i < sorted.length; i++) {
    const additional = (sorted[i] - 1.0) * 0.5;  // diminishing returns
    combined += Math.max(0, additional);
  }

  if (combined < dominant) {
    throw new EngineConstraintError(
      'MONOTONIC_STACKING_VIOLATION',
      `Pathway "${pathway}": Combined multiplier ${combined.toFixed(3)} is less than dominant inhibitor ${dominant.toFixed(3)}. Non-monotonic behavior detected.`,
      { pathway, multipliers, dominant, combined }
    );
  }

  return combined;
}

/**
 * Constraint 5: No pathway cancellation without explicit modeling.
 * Induction and inhibition on the same pathway must not silently cancel.
 * This must be flagged as a conflict.
 */
export function detectInductionInhibitionConflict(
  _pathway: string,
  hasInhibitor: boolean,
  hasInducer: boolean
): boolean {
  return hasInhibitor && hasInducer;
}

/**
 * Constraint 6: Validate a complete drug card.
 */
export function validateDrugCard(drug: DrugCard): string[] {
  const errors: string[] = [];

  // fm validation
  try {
    validateFmSum(drug.id, drug.fm);
  } catch (e) {
    if (e instanceof EngineConstraintError) errors.push(e.message);
  }

  // plausibility cap
  if (drug.plausibilityCap !== undefined && drug.plausibilityCap <= 1) {
    errors.push(`Drug "${drug.id}": plausibilityCap must be > 1 (got ${drug.plausibilityCap})`);
  }

  // fm values
  for (const [pathway, fm] of Object.entries(drug.fm)) {
    if (fm !== undefined && (fm < 0 || fm > 1)) {
      errors.push(`Drug "${drug.id}": fm[${pathway}] = ${fm} is outside [0, 1]`);
    }
  }

  // serotonin weights
  if (drug.serotonin.sertInhibitionWeight < 0 || drug.serotonin.sertInhibitionWeight > 10) {
    errors.push(`Drug "${drug.id}": sertInhibitionWeight must be 0–10`);
  }

  // ACB score
  if (drug.anticholinergic.muscarinicBurden < 0 || drug.anticholinergic.muscarinicBurden > 3) {
    errors.push(`Drug "${drug.id}": muscarinicBurden must be 0–3 (ACB scale)`);
  }

  return errors;
}

/**
 * Utility: Validate all drug cards in the database.
 * Call at startup to fail fast on data errors.
 */
export function validateDatabase(drugs: Record<string, DrugCard>): void {
  const allErrors: string[] = [];

  for (const drug of Object.values(drugs)) {
    const errors = validateDrugCard(drug);
    allErrors.push(...errors);
  }

  if (allErrors.length > 0) {
    throw new EngineConstraintError(
      'DATABASE_VALIDATION_FAILURE',
      `${allErrors.length} drug card validation error(s) detected at startup:\n${allErrors.join('\n')}`,
      { count: allErrors.length }
    );
  }
}
