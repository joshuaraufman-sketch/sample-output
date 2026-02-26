/**
 * CYPnosis Engine — STRiC (Serotonin Toxicity Risk Composite) Model
 *
 * Models serotonin mechanism burden from a regimen.
 * Output: Model-Derived Score, not "probability of serotonin syndrome."
 *
 * Mechanism components:
 *   1. SERT inhibition stacking
 *   2. MAOI leverage (non-linear amplification)
 *   3. 5-HT2A receptor agonism/occupation
 *   4. Synaptic serotonin release
 *   5. PK-scaled exposure adjustment
 */

import type {
  DrugCard,
  STRiCResult,
  STRiCContributor,
  SeverityTier,
  ExposureResult,
} from '../types';

const MAOI_LEVERAGE_MULTIPLIER = 3.5;  // MAOI leverage on SERT inhibitors
const STACKING_DIMINISHING = 0.7;      // Each additional drug adds 70% of its weight

/**
 * Score thresholds for STRiC model-derived score (0–100)
 */
function classifySTRiCScore(score: number): SeverityTier {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 30) return 'moderate';
  if (score >= 15) return 'mild';
  return 'minimal';
}

/**
 * Compute PK-scaled serotonergic weight for a drug.
 * If the drug has elevated exposure (from DDIs), its PD burden increases proportionally.
 */
function computePKScaledWeight(
  drug: DrugCard,
  exposureResult?: ExposureResult
): number {
  const baseWeight =
    drug.serotonin.sertInhibitionWeight * 1.0 +
    drug.serotonin.receptor5HT2AWeight * 0.5 +
    drug.serotonin.synapticReleaseWeight * 0.8;

  if (!exposureResult || exposureResult.aucRatio <= 0) return baseWeight;

  // Scale by AUC ratio — increased exposure increases PD burden
  // Use sqrt to moderate the scaling (non-linear PD response)
  const scalingFactor = Math.sqrt(exposureResult.aucRatio);
  return baseWeight * scalingFactor;
}

/**
 * Main STRiC model computation.
 */
export function computeSTRiC(
  drugs: DrugCard[],
  exposureResults?: ExposureResult[]
): STRiCResult {
  const contributors: STRiCContributor[] = [];
  let maoiPresent = false;

  // Build contributor list with PK scaling
  for (const drug of drugs) {
    const exposureResult = exposureResults?.find(e => e.drugId === drug.id);
    const pkScaledWeight = computePKScaledWeight(drug, exposureResult);

    if (pkScaledWeight > 0.1 || drug.serotonin.maoiLeverage) {
      contributors.push({
        drugId: drug.id,
        displayName: drug.displayName,
        sertWeight: drug.serotonin.sertInhibitionWeight,
        maoi: drug.serotonin.maoiLeverage,
        receptor5HT2A: drug.serotonin.receptor5HT2AWeight,
        synapticRelease: drug.serotonin.synapticReleaseWeight,
        pkScaledWeight,
      });

      if (drug.serotonin.maoiLeverage) {
        maoiPresent = true;
      }
    }
  }

  // Sort contributors by scaled weight descending
  contributors.sort((a, b) => b.pkScaledWeight - a.pkScaledWeight);

  // Compute stacked SERT burden with diminishing returns
  let sertStackedBurden = 0;
  const sertContributors = contributors.filter(c => c.sertWeight > 0);
  for (let i = 0; i < sertContributors.length; i++) {
    const weight = sertContributors[i].pkScaledWeight * (c => c.sertWeight / (c.sertWeight + c.receptor5HT2A + c.synapticRelease + 0.001))(sertContributors[i]);
    sertStackedBurden += weight * Math.pow(STACKING_DIMINISHING, i);
  }

  // Compute receptor burden (5-HT2A)
  let receptorBurden = contributors.reduce((sum, c) => sum + c.receptor5HT2A, 0);

  // Compute synaptic release burden
  let releaseBurden = contributors.reduce((sum, c) => sum + c.synapticRelease, 0);

  // MAOI leverage: non-linear amplification of SERT inhibition
  let maoiLeverageApplied = false;
  if (maoiPresent) {
    const sertContributorsNonMAOI = contributors.filter(c => !c.maoi && c.sertWeight > 0);
    if (sertContributorsNonMAOI.length > 0) {
      sertStackedBurden *= MAOI_LEVERAGE_MULTIPLIER;
      maoiLeverageApplied = true;
    }
  }

  // Raw score: normalized to 0–100
  // SERT stacking is primary driver (max ~30 raw units → maps to ~60/100)
  // Receptor burden secondary (max ~15 raw)
  // Release burden tertiary
  const rawScore = sertStackedBurden * 4 + receptorBurden * 2 + releaseBurden * 1.5;
  const modelDerivedScore = Math.min(100, Math.round(rawScore));

  const severityTier = classifySTRiCScore(modelDerivedScore);
  const stackingDepth = contributors.filter(c => c.pkScaledWeight > 1.0).length;

  const mechanismNarrative = generateSTRiCNarrative(
    contributors,
    maoiPresent,
    maoiLeverageApplied,
    modelDerivedScore,
    severityTier
  );

  return {
    modelDerivedScore,
    severityTier,
    contributors,
    maoiPresent,
    maoiLeverageApplied,
    stackingDepth,
    mechanismNarrative,
  };
}

function generateSTRiCNarrative(
  contributors: STRiCContributor[],
  _maoiPresent: boolean,
  maoiLeverageApplied: boolean,
  score: number,
  _tier: SeverityTier
): string {
  if (contributors.length === 0 || score < 5) {
    return 'No meaningful serotonergic mechanism burden identified in this regimen.';
  }

  const parts: string[] = [];
  const primaryContributors = contributors.slice(0, 3).map(c => c.displayName);

  if (maoiLeverageApplied) {
    parts.push(
      `MAOI-class leverage applied: SERT inhibition from ${primaryContributors.join(', ')} is amplified under irreversible MAO inhibition.`
    );
  } else {
    parts.push(
      `Serotonergic mechanism burden modeled from: ${primaryContributors.join(', ')}.`
    );
  }

  if (contributors.some(c => c.sertWeight >= 7)) {
    parts.push(`High-potency SERT inhibition present.`);
  }

  if (contributors.some(c => c.receptor5HT2A >= 3)) {
    parts.push(`Direct 5-HT2A receptor agonism contributes additional receptor burden.`);
  }

  if (contributors.some(c => c.synapticRelease >= 3)) {
    parts.push(`Synaptic serotonin release mechanism identified (e.g. amphetamine-class).`);
  }

  if (contributors.length > 3) {
    parts.push(`${contributors.length} serotonergic agents present — stacking depth increases mechanism complexity.`);
  }

  return parts.join(' ');
}
