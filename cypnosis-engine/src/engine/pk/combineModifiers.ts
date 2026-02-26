/**
 * CYPnosis Engine — Per-Pathway Clearance Activity Combiner
 *
 * Computes Adj_i,k: the net clearance-activity multiplier for a single
 * metabolic pathway under the combined effect of intrinsic modifiers
 * (PGx, smoking) and DDI modifiers (inhibition, induction).
 *
 * Adj feeds directly into the clearance reconstruction formula:
 *   CL_ratio = Σ(fm_i × Adj_i,k) + fm_non_metabolic
 *   AUC_ratio = 1 / CL_ratio
 *
 * ── Orientation ─────────────────────────────────────────────────────────────
 * All modifiers are interpreted as CLEARANCE-ACTIVITY multipliers:
 *   Adj > 1  →  pathway more active than baseline  →  higher CL  →  lower AUC
 *   Adj < 1  →  pathway less active than baseline  →  lower CL   →  higher AUC
 *   Adj = 1  →  no net change from baseline
 *
 * ── Input conventions ───────────────────────────────────────────────────────
 * M_pgx and M_smoke are ALREADY in activity space (supplied as CL multipliers).
 *
 * inhibitionAUC and inductionAUC come directly from the PATHWAY_MULTIPLIERS
 * clinical table and are AUC multipliers:
 *   inhibitionAUC ≥ 1.0   e.g. 3.0 = strong CYP3A4 inhibitor triples AUC
 *   inductionAUC  ≤ 1.0   e.g. 0.4 = strong CYP3A4 inducer reduces AUC to 40%
 *
 * Because both are AUC multipliers, both are DIVIDED to convert to activity
 * space. It is incorrect to multiply by inductionAUC — doing so would invert
 * the direction of induction and cause the engine to report AUC elevation from
 * inducers (a critical safety error).
 *
 * ── Canonical formula ───────────────────────────────────────────────────────
 *   M_inhibition_activity = 1 / inhibitionAUC   (≤ 1: inhibitor reduces CL)
 *   M_induction_activity  = 1 / inductionAUC    (≥ 1: inducer increases CL)
 *
 *   Adj = clamp(
 *     M_pgx × M_smoke × M_inhibition_activity × M_induction_activity,
 *     EPS, MAX
 *   )
 *       = clamp(
 *           M_pgx × M_smoke / (inhibitionAUC × inductionAUC),
 *           EPS, MAX
 *         )
 *
 * ── Monotonicity invariants ─────────────────────────────────────────────────
 *   ∂Adj/∂M_pgx            > 0   (more intrinsic activity → higher Adj)
 *   ∂Adj/∂M_smoke          > 0   (more smoking induction  → higher Adj)
 *   ∂Adj/∂inhibitionAUC    < 0   (stronger inhibition     → lower Adj)
 *   ∂Adj/∂inductionAUC     < 0   (smaller AUC fraction    → higher Adj)
 *   ∂Adj/∂(1/inductionAUC) > 0   (expressed as activity multiplier)
 */

/** Universal minimum activity floor (prevents log(0) and 1/0 downstream). */
export const EPS = 1e-6;

/**
 * Computational ceiling for Adj. Pharmacokinetically implausible above ~100×
 * baseline activity; large values would produce AUC ratios near zero which
 * are physically unreachable and numerically unstable.
 */
export const MAX_ADJ = 1e4;

/**
 * All per-pathway modifier inputs in their canonical unconverted forms.
 *
 * M_pgx and M_smoke: activity-space multipliers (1.0 = no change).
 * inhibitionAUC, inductionAUC: AUC multipliers from PATHWAY_MULTIPLIERS;
 *   converted internally — callers must NOT pre-invert them.
 */
export interface PathwayModifiers {
  /**
   * PGx intrinsic activity multiplier.
   * 1.0 = normal metabolizer; <1.0 = intermediate/poor; >1.0 = ultrarapid.
   * The poor-metabolizer zero-activity case (0.0) must be handled by the
   * caller as a PM early-exit before invoking combineModifiers; passing 0
   * here will clamp the result to EPS, not zero.
   */
  M_pgx: number;

  /**
   * Smoking-driven intrinsic induction multiplier (activity space).
   * 1.0 = non-smoker / unaffected pathway.
   * >1.0 = active smoker; clearance activity is elevated by PAH induction.
   */
  M_smoke: number;

  /**
   * Inhibition expressed as an AUC multiplier (≥ 1.0).
   * Sourced directly from PATHWAY_MULTIPLIERS.inhibitor.
   * e.g., 2.0 for a strong CYP2D6 inhibitor (AUC doubles).
   * Pass 1.0 when no inhibitor is acting on this pathway.
   */
  inhibitionAUC: number;

  /**
   * Induction expressed as an AUC multiplier (0 < value ≤ 1.0).
   * Sourced directly from PATHWAY_MULTIPLIERS.inducer (via Math.min stacking).
   * e.g., 0.4 for strong CYP3A4 induction (AUC reduced to 40% of baseline).
   * Pass 1.0 when no inducer is acting on this pathway.
   */
  inductionAUC: number;
}

/** Inclusive bounds for the clamped Adj output. */
export interface ActivityBounds {
  /** Minimum activity (default: EPS = 1e-6). Never allow zero or negative. */
  min: number;
  /** Maximum activity (default: MAX_ADJ = 1e4). */
  max: number;
}

const DEFAULT_BOUNDS: ActivityBounds = { min: EPS, max: MAX_ADJ };

/**
 * Combine per-pathway PGx, smoking, inhibition, and induction modifiers into
 * a single clearance-activity multiplier (Adj_i,k).
 *
 * @param mods    Per-pathway modifier inputs (see PathwayModifiers).
 * @param bounds  Optional activity clamp bounds; defaults to [EPS, MAX_ADJ].
 * @returns       Adj ∈ (0, MAX_ADJ] — strictly positive and finite.
 */
export function combineModifiers(
  mods: PathwayModifiers,
  bounds: ActivityBounds = DEFAULT_BOUNDS
): number {
  const { M_pgx, M_smoke, inhibitionAUC, inductionAUC } = mods;

  // ── Input sanitisation ────────────────────────────────────────────────────
  // Guard against NaN / Infinity / zero-division before doing any arithmetic.
  const safeM_pgx    = isFinite(M_pgx)         ? M_pgx         : 1.0;
  const safeM_smoke  = isFinite(M_smoke)        ? M_smoke       : 1.0;
  const safeInhibAUC = isFinite(inhibitionAUC)  ? inhibitionAUC : 1.0;
  const safeInductAUC= isFinite(inductionAUC)   ? inductionAUC  : 1.0;

  // AUC denominators must be strictly positive.
  const denomInhib = Math.max(EPS, safeInhibAUC);
  const denomInduct= Math.max(EPS, safeInductAUC);

  // ── Convert AUC multipliers → activity multipliers ────────────────────────
  //
  // Inhibition (AUC ≥ 1 → activity ≤ 1):
  //   strong CYP3A4 inhibitor: inhibitionAUC = 3.0 → M_inhib_act = 0.333
  //   Interpretation: only 33% of the pathway's normal CL capacity remains.
  //
  // Induction (AUC ≤ 1 → activity ≥ 1):
  //   strong CYP3A4 inducer: inductionAUC = 0.4 → M_induct_act = 2.5
  //   Interpretation: CL capacity is 2.5× baseline (AUC falls to 40%).
  //
  // Both terms are DIVIDED.  Multiplying inductionAUC (e.g. 0.4) would
  // decrease Adj and report AUC elevation from induction — the opposite
  // of the clinical finding.
  const M_inhib_act  = 1.0 / denomInhib;
  const M_induct_act = 1.0 / denomInduct;

  // ── Canonical Adj ─────────────────────────────────────────────────────────
  const raw = safeM_pgx * safeM_smoke * M_inhib_act * M_induct_act;

  // ── Strict positivity + finite guard ─────────────────────────────────────
  if (!isFinite(raw) || isNaN(raw)) {
    return bounds.min;
  }
  return Math.min(bounds.max, Math.max(bounds.min, raw));
}
