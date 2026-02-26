/**
 * CYPnosis Engine — Clearance Reconstruction Module
 *
 * Implements fm-based clearance reconstruction:
 *   CL_ratio = Σ(fm_i × pathway_multiplier_i) + (1 - Σfm_i)
 *
 * The non-CYP fraction (renal, biliary, unchanged) is immune to interactions
 * and acts as a "floor" — clearance can never be fully eliminated.
 */

import type {
  DrugCard,
  MetabolicPathway,
  InteractionStrength,
  PathwayContribution,
} from '../types';
import {
  validateClearancePositive,
  clampAUCRatio,
  detectInductionInhibitionConflict,
  enforceMonotonicStacking,
} from '../validators/guards';
import { computeSmokingModifier, type SmokingStatus } from './intrinsicModifier';
import type { IntrinsicActivityModifiers } from './pgx/schema';
import { NEUTRAL_PGX } from './pgx/resolve';
import { combineModifiers } from './combineModifiers';

// ─── Interaction Multiplier Table ────────────────────────────────────────────
// Conservative estimates (low end of clinical ranges)

interface MultiplierEntry {
  inhibitor: Record<InteractionStrength, number>;
  inducer: Record<InteractionStrength, number>;
}

const PATHWAY_MULTIPLIERS: Partial<Record<MetabolicPathway, MultiplierEntry>> = {
  CYP1A2: {
    inhibitor: { strong: 2.0, moderate: 1.4, weak: 1.2 },
    inducer:   { strong: 0.6, moderate: 0.8, weak: 0.9 },
  },
  CYP2B6: {
    inhibitor: { strong: 2.0, moderate: 1.4, weak: 1.2 },
    inducer:   { strong: 0.6, moderate: 0.8, weak: 0.9 },
  },
  CYP2C8: {
    inhibitor: { strong: 2.0, moderate: 1.4, weak: 1.2 },
    inducer:   { strong: 0.6, moderate: 0.8, weak: 0.9 },
  },
  CYP2C9: {
    inhibitor: { strong: 2.0, moderate: 1.4, weak: 1.2 },
    inducer:   { strong: 0.6, moderate: 0.8, weak: 0.9 },
  },
  CYP2C19: {
    inhibitor: { strong: 2.0, moderate: 1.5, weak: 1.2 },
    inducer:   { strong: 0.5, moderate: 0.7, weak: 0.9 },
  },
  CYP2D6: {
    inhibitor: { strong: 2.0, moderate: 1.5, weak: 1.2 },
    inducer:   { strong: 0.5, moderate: 0.7, weak: 0.9 },
  },
  CYP3A4: {
    inhibitor: { strong: 3.0, moderate: 2.0, weak: 1.2 },
    inducer:   { strong: 0.4, moderate: 0.6, weak: 0.8 },
  },
  CYP3A5: {
    inhibitor: { strong: 2.0, moderate: 1.5, weak: 1.2 },
    inducer:   { strong: 0.5, moderate: 0.7, weak: 0.9 },
  },
  UGT: {
    inhibitor: { strong: 2.0, moderate: 1.5, weak: 1.2 },
    inducer:   { strong: 0.5, moderate: 0.7, weak: 0.9 },
  },
  UGT1A1: {
    inhibitor: { strong: 2.0, moderate: 1.5, weak: 1.2 },
    inducer:   { strong: 0.5, moderate: 0.7, weak: 0.9 },
  },
  UGT1A4: {
    inhibitor: { strong: 2.0, moderate: 1.5, weak: 1.2 },
    inducer:   { strong: 0.5, moderate: 0.7, weak: 0.9 },
  },
  UGT2B7: {
    inhibitor: { strong: 2.0, moderate: 1.4, weak: 1.2 },
    inducer:   { strong: 0.6, moderate: 0.8, weak: 0.9 },
  },
  'P-glycoprotein': {
    inhibitor: { strong: 2.0, moderate: 1.5, weak: 1.3 },
    inducer:   { strong: 0.6, moderate: 0.7, weak: 0.85 },
  },
};

/**
 * Main clearance reconstruction function.
 *
 * Algorithm:
 * 1. For each metabolic pathway in victim's fm decomposition:
 *    a. Collect all perpetrators acting on that pathway
 *    b. Apply resolvedPGx modifier to pathway activity (v2 architecture)
 *    c. Calculate net pathway multiplier (inhibition + induction)
 *    d. Detect conflicts (simultaneous induction + inhibition)
 * 2. Reconstruct clearance ratio:
 *    CL_ratio = Σ(fm_i × pathway_activity_i) + fm_renal
 * 3. AUC_ratio = 1 / CL_ratio
 */
export function reconstructClearance(
  victim: DrugCard,
  perpetrators: DrugCard[],
  smokingStatus: SmokingStatus = 'never',
  resolvedPGx: IntrinsicActivityModifiers = NEUTRAL_PGX
): {
  clRatio: number;
  aucRatio: number;
  pathwayContributions: PathwayContribution[];
  conflicts: string[];
  warnings: string[];
  /** Pathways where smoking induction modified intrinsic activity (multiplier > 1.0) */
  smokingAffectedPathways: Array<{ pathway: MetabolicPathway; multiplier: number }>;
} {
  const pathwayContributions: PathwayContribution[] = [];
  const conflicts: string[] = [];
  const warnings: string[] = [];
  const smokingAffectedPathways: Array<{ pathway: MetabolicPathway; multiplier: number }> = [];

  // Calculate non-metabolic clearance fraction (immune to DDIs)
  const fmValues = Object.values(victim.fm).filter((v): v is number => v !== undefined);
  const totalFm = fmValues.reduce((a, b) => a + b, 0);
  const nonMetabolicFm = Math.max(0, 1.0 - totalFm);

  let clRatioNumerator = 0;

  for (const [pathway, fm] of Object.entries(victim.fm)) {
    if (fm === undefined || fm <= 0) continue;

    const pathwayKey = pathway as MetabolicPathway;

    // Collect inhibitors and inducers for this pathway
    const inhibitors: Array<{ drugId: string; strength: InteractionStrength; multiplier: number }> = [];
    const inducers: Array<{ drugId: string; strength: InteractionStrength; multiplier: number }> = [];

    for (const perp of perpetrators) {
      if (perp.id === victim.id) continue; // Drug cannot interact with itself

      for (const mod of perp.pathwayModifiers) {
        if (mod.pathway !== pathwayKey) continue;

        if (mod.role === 'inhibitor') {
          const table = PATHWAY_MULTIPLIERS[pathwayKey];
          const inhibitionFactor = table?.inhibitor[mod.strength] ?? 1.0;
          inhibitors.push({
            drugId: perp.id,
            strength: mod.strength,
            multiplier: inhibitionFactor,
          });
        } else {
          const table = PATHWAY_MULTIPLIERS[pathwayKey];
          const inductionFactor = table?.inducer[mod.strength] ?? 1.0;
          inducers.push({
            drugId: perp.id,
            strength: mod.strength,
            multiplier: inductionFactor,
          });
        }
      }
    }

    // Detect conflicts
    const hasConflict = detectInductionInhibitionConflict(
      pathway,
      inhibitors.length > 0,
      inducers.length > 0
    );
    if (hasConflict) {
      conflicts.push(
        `Pathway ${pathway}: simultaneous inhibition (${inhibitors.map(i => i.drugId).join(', ')}) and induction (${inducers.map(i => i.drugId).join(', ')}) detected. Net effect modeled conservatively as inhibition-dominant.`
      );
    }

    // Compute pathway activity under interactions
    // Baseline = 1.0 (normal activity)
    let pathwayActivity = 1.0;

    // ── v2 PGx: per-pathway intrinsic activity modifier ───────────────────────
    const pgxEntry = resolvedPGx.enabled
      ? resolvedPGx.enzyme[pathwayKey as keyof typeof resolvedPGx.enzyme]
      : undefined;

    if (pgxEntry !== undefined) {
      pathwayActivity = pgxEntry.activityMultiplier;
      if (pathwayActivity === 0) {
        // Poor metabolizer: pathway is non-functional
        // Treat as if pathway is absent — no DDI contribution from this pathway
        pathwayContributions.push({
          pathway: pathwayKey,
          fm,
          perpetrators: [],
          netMultiplier: 0,
          clContribution: 0,
        });
        // CL_ratio contribution = fm × 0 = 0 (no clearance via this route)
        continue;
      }
    }

    // ── M_smoke(k): Environmental intrinsic induction ─────────────────────────
    // Smoking modifier enters at the same architectural layer as PGx —
    // it scales intrinsic pathway activity before DDI calculation.
    // Adj_i,k = M_PGx(k) × M_smoke(k)
    // Smoking increases CL (induction → more efficient clearance → lower AUC).
    const smokeMod = computeSmokingModifier(pathwayKey, smokingStatus);
    if (smokeMod > 1.0) {
      pathwayActivity *= smokeMod;
      smokingAffectedPathways.push({ pathway: pathwayKey, multiplier: smokeMod });
    }

    // Apply inhibition: each inhibitor reduces pathway activity
    // Inhibitor multiplier table gives the INCREASE in AUC (e.g. 2.0 = 2× AUC)
    // For CL contribution: CL_contribution = fm × (1 / inhibition_factor)
    // With multiple inhibitors: use monotonic stacking
    let inhibitionFactor = 1.0;
    if (inhibitors.length > 0) {
      const inhibitorMultipliers = inhibitors.map(i => i.multiplier);
      inhibitionFactor = enforceMonotonicStacking(pathway, inhibitorMultipliers, 1.0);
    }

    // Apply induction
    let inductionFactor = 1.0;
    if (inducers.length > 0 && !hasConflict) {
      // If conflict, induction is dominated by inhibition (conservative)
      inductionFactor = Math.min(...inducers.map(i => i.multiplier));
    }

    // Combined pathway activity (Adj) via combineModifiers.
    // Both inhibitionFactor and inductionFactor are AUC multipliers from
    // PATHWAY_MULTIPLIERS; combineModifiers converts both to activity space
    // by dividing (1/AUC), ensuring induction correctly raises Adj and
    // inhibition correctly lowers it.
    const Adj = combineModifiers({
      M_pgx: pathwayActivity,  // already = M_PGx × M_smoke (activity space)
      M_smoke: 1.0,            // smoke is folded into pathwayActivity above
      inhibitionAUC: inhibitionFactor,
      inductionAUC: inductionFactor,
    });

    // Pathway's contribution to overall CL ratio
    const clContribution = fm * Adj;
    clRatioNumerator += clContribution;

    // Net AUC multiplier: 1/Adj, with guard against near-zero denominator.
    // Derives directly from the clamped Adj used in clearance math, ensuring
    // mathematical consistency and monotonic behavior.
    const netMultiplier = 1.0 / Math.max(Adj, 1e-6);

    pathwayContributions.push({
      pathway: pathwayKey,
      fm,
      perpetrators: [
        ...inhibitors.map(i => ({
          drugId: i.drugId,
          role: 'inhibitor' as const,
          strength: i.strength,
          multiplier: i.multiplier,
        })),
        ...inducers.map(i => ({
          drugId: i.drugId,
          role: 'inducer' as const,
          strength: i.strength,
          multiplier: i.multiplier,
        })),
      ],
      netMultiplier,
      clContribution,
    });
  }

  // Add non-metabolic clearance (unaffected by DDIs)
  const clRatio = clRatioNumerator + nonMetabolicFm;

  // Guardrail: clearance must be positive
  validateClearancePositive(victim.id, clRatio, {
    clRatioNumerator,
    nonMetabolicFm,
    totalFm,
  });

  // AUC ratio = 1 / CL_ratio
  const rawAUCRatio = 1.0 / clRatio;

  // Apply plausibility cap
  const cap = victim.plausibilityCap ?? 10.0;
  const aucRatio = clampAUCRatio(victim.id, rawAUCRatio, cap);

  return {
    clRatio,
    aucRatio,
    pathwayContributions,
    conflicts,
    warnings,
    smokingAffectedPathways,
  };
}

/**
 * Compute adjusted dose equivalent.
 * Represents the baseline-equivalent dose the patient is actually experiencing
 * given current interactions:
 *   effectiveDose = inputDose × aucRatio
 *
 * Examples:
 *   - Inhibitor doubles AUC (aucRatio 2.0): 400 mg × 2.0 = 800 mg equivalent
 *     (patient is experiencing as much drug as an unaffected patient on 800 mg)
 *   - Smoking induces CYP1A2, reducing AUC (aucRatio 0.8): 400 mg × 0.8 = 320 mg equivalent
 *     (patient is experiencing only as much drug as an unaffected patient on 320 mg)
 *
 * ≈ symbol required in UI — this is a modeled estimate, not a prescription.
 */
export function computeAdjustedDoseEquivalent(
  inputDose: number,
  aucRatio: number
): number {
  if (aucRatio <= 0) return inputDose;
  return inputDose * aucRatio;
}
