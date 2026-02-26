/**
 * CYPnosis Engine — Intrinsic Pathway Modifier Layer
 *
 * Models environmental and endogenous intrinsic enzyme activity modifiers.
 * Architectural position: same layer as PGx — applied to pathway activity
 * before DDI clearance reconstruction, not post-hoc to AUC_ratio.
 *
 * Currently implemented:
 *   - Smoking (combustible tobacco) via PAH-mediated AhR activation
 *
 * Explicitly NOT modeled here:
 *   - Nicotine replacement therapy (NRT): nicotine does not induce CYP1A2
 *     in humans (Zevin & Benowitz, Clin Pharmacokinet 1999;36(6):425–438).
 *     The UI must communicate this distinction clearly.
 *   - CYP1A1: extrahepatic only — no meaningful contribution to hepatic
 *     systemic CL.
 *   - Former-smoker cessation kinetics: multi-week PAH washout not modeled
 *     at steady-state. 'former' maps to 'never' until dedicated implementation.
 *
 * Extension points:
 *   - Add entries to SMOKING_INDUCTION for new pathway evidence.
 *   - Extend SmokingStatus to 'heavy' | 'light' with multiplier scaling.
 *   - Add a 'cessation_weeks' param to model washout decay.
 */

import type { MetabolicPathway } from '../types';

// ─── Smoking Status ───────────────────────────────────────────────────────────

/**
 * SmokingStatus for the intrinsic modifier layer.
 *
 * 'current' = active combustible tobacco use (cigarettes, cigars, pipe).
 * 'never'   = baseline, no environmental induction modifier applied.
 *
 * Note: 'former' is intentionally absent. Cessation induces a multi-week
 * decay in PAH-driven CYP1A2 induction. Until that washout model is
 * implemented, former smokers default to 'never' in the engine.
 */
export type SmokingStatus = 'current' | 'never';

// ─── Induction Entry Schema ───────────────────────────────────────────────────

interface SmokingInductionEntry {
  /**
   * Conservative point-estimate CL induction multiplier.
   * multiplier = 1.5 → intrinsic CL via this pathway is 1.5× baseline.
   * Because AUC_ratio = 1/CL_ratio, AUC decreases proportionally.
   * Point estimate is set at the conservative (lower) end of literature range.
   */
  multiplier: number;

  /** Literature lower bound — multiplier is clamped above this. */
  lowerBound: number;

  /** Literature upper bound — multiplier is clamped below this. */
  upperBound: number;

  /** Mechanistic basis string for audit trail and documentation. */
  mechanism: string;
}

// ─── Smoking Induction Table ──────────────────────────────────────────────────

/**
 * Pathway-level induction multipliers for active combustible tobacco smoking.
 *
 * Mechanism: polycyclic aromatic hydrocarbons (PAHs) in tobacco smoke activate
 * the aryl hydrocarbon receptor (AhR), which drives transcriptional
 * upregulation of CYP1A subfamily and select UGT enzymes via XRE-mediated
 * gene expression.
 *
 * References:
 *   - Zevin S, Benowitz NL. Drug Interactions with Tobacco Smoking.
 *     Clin Pharmacokinet. 1999;36(6):425–438.
 *   - Spigset O, et al. Effect of cigarette smoking on fluvoxamine
 *     single-dose pharmacokinetics. Eur J Clin Pharmacol. 1995;48:399–404.
 *   - Faber MS, Fuhr U. Time response of cytochrome P450 1A2 activity on
 *     cessation of heavy smoking. Clin Pharmacol Ther. 2004;76(2):178–184.
 *   - Zhou SF, et al. Substrates, inducers, inhibitors and structure-activity
 *     relationships of human CYP1A2. Curr Drug Metab. 2009.
 *
 * Conservative multipliers rationale:
 *   CYP1A2: Literature reports 1.4–1.7× induction. Point estimate 1.5 chosen
 *     at mid-range to avoid overestimating induction in low-exposure smokers.
 *   CYP2E1: Mild induction. Evidence moderate; point estimate 1.2 is at the
 *     low end of reported ranges (1.1–1.3) for heavy smokers.
 *   UGT1A1/1A4: AhR-driven induction with moderate evidence. Point estimate
 *     1.15 is conservative; upper bound from glucuronidation induction data.
 *
 * Pathways with insufficient human data for reliable point estimates
 * (CYP2B6, CYP2C subfamily) are intentionally excluded.
 */
export const SMOKING_INDUCTION: Partial<Record<MetabolicPathway, SmokingInductionEntry>> = {
  CYP1A2: {
    multiplier:  1.5,
    lowerBound:  1.0,
    upperBound:  1.7,
    mechanism:
      'PAH-mediated AhR activation → CYP1A2 transcriptional upregulation via xenobiotic ' +
      'response element (XRE). Primary hepatic CYP1A2 induction is the dominant ' +
      'pharmacokinetic consequence of combustible tobacco use.',
  },

  // CYP2E1 excluded: not modeled in CYPnosis MetabolicPathway set.
  // CYP2E1 induction by tobacco constituents is a mild effect with limited
  // clinical relevance for the drug classes currently in the registry.

  UGT1A1: {
    multiplier:  1.15,
    lowerBound:  1.0,
    upperBound:  1.25,
    mechanism:
      'AhR-mediated transcriptional induction of UGT1A1 glucuronidation capacity.',
  },

  UGT1A4: {
    multiplier:  1.15,
    lowerBound:  1.0,
    upperBound:  1.25,
    mechanism:
      'AhR-mediated transcriptional induction of UGT1A4 glucuronidation capacity.',
  },
};

// ─── Core Modifier Functions ──────────────────────────────────────────────────

/**
 * Compute the intrinsic CL multiplier for a single pathway under smoking status.
 *
 * Returns 1.0 (no change) when:
 *   - smokingStatus is 'never'
 *   - pathway is not in the induction table
 *
 * Returns the clamped conservative multiplier for induced pathways.
 *
 * This function is deterministic and produces no side-effects.
 *
 * @param pathway       Metabolic pathway to query
 * @param smokingStatus Patient's smoking status
 */
export function computeSmokingModifier(
  pathway: MetabolicPathway,
  smokingStatus: SmokingStatus
): number {
  if (smokingStatus !== 'current') return 1.0;

  const entry = SMOKING_INDUCTION[pathway];
  if (!entry) return 1.0;

  // Physiologic bounds clamp — defensive against future data updates
  return Math.min(entry.upperBound, Math.max(entry.lowerBound, entry.multiplier));
}

/**
 * Return a list of all pathways affected by smoking at the given status,
 * with their multipliers and mechanistic basis. Used for ExposureResult
 * documentation and UI display.
 *
 * Returns an empty array when smokingStatus is 'never'.
 */
export function getSmokingAffectedPathways(
  smokingStatus: SmokingStatus
): Array<{ pathway: MetabolicPathway; multiplier: number; mechanism: string }> {
  if (smokingStatus !== 'current') return [];

  return (Object.entries(SMOKING_INDUCTION) as Array<[MetabolicPathway, SmokingInductionEntry]>)
    .map(([pathway, entry]) => ({
      pathway,
      multiplier: entry.multiplier,
      mechanism: entry.mechanism,
    }));
}

/**
 * Normalize a PatientContext smoking status to the engine's SmokingStatus type.
 * 'former' → 'never' (cessation kinetics deferred).
 */
export function resolveSmokingStatus(
  raw?: 'current' | 'former' | 'never'
): SmokingStatus {
  return raw === 'current' ? 'current' : 'never';
}
