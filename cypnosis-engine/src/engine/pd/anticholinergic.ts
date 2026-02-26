/**
 * CYPnosis Engine — Cumulative Anticholinergic Load Model
 *
 * Aggregates muscarinic burden across regimen using ACB (Anticholinergic
 * Cognitive Burden) scale.
 *
 * Output: Cumulative Anticholinergic Load — burden language only.
 * Never predicts delirium probability or cognitive decline risk.
 */

import type {
  DrugCard,
  ACBResult,
  ACBContributor,
  SeverityTier,
} from '../types';

/**
 * ACB scale interpretation:
 *   0     = no anticholinergic properties
 *   1     = possible anticholinergic properties
 *   2     = moderate anticholinergic properties
 *   3     = strong anticholinergic properties
 *
 * Cumulative load thresholds:
 *   0     = None
 *   1–2   = Minimal
 *   3–5   = Mild
 *   6–9   = Moderate
 *   ≥ 10  = High
 */
function classifyACBLoad(cumulativeLoad: number): SeverityTier {
  if (cumulativeLoad >= 10) return 'critical';
  if (cumulativeLoad >= 6)  return 'high';
  if (cumulativeLoad >= 3)  return 'moderate';
  if (cumulativeLoad >= 1)  return 'mild';
  return 'minimal';
}

const ACB_INTERPRETATION_BANDS: Record<SeverityTier, string> = {
  minimal:  'Negligible cumulative anticholinergic burden in this regimen.',
  mild:     'Low cumulative anticholinergic burden. Central effects generally unlikely at this load level.',
  moderate: 'Moderate anticholinergic burden. Consideration warranted in vulnerable populations.',
  high:     'High anticholinergic burden. Peripheral and central muscarinic load is substantial.',
  critical: 'Very high anticholinergic burden. Central muscarinic burden is substantial.',
};

export function computeACB(drugs: DrugCard[]): ACBResult {
  const contributors: ACBContributor[] = [];
  let peripheralBurden = 0;
  let centralBurden = 0;

  for (const drug of drugs) {
    const acb = drug.anticholinergic.muscarinicBurden;
    if (acb <= 0) continue;

    contributors.push({
      drugId: drug.id,
      displayName: drug.displayName,
      acbScore: acb,
      centralEffect: drug.anticholinergic.centralEffect,
    });

    if (drug.anticholinergic.peripheralEffect) {
      peripheralBurden += acb;
    }
    if (drug.anticholinergic.centralEffect) {
      centralBurden += acb;
    }
  }

  // Sort by contribution descending
  contributors.sort((a, b) => b.acbScore - a.acbScore);

  const cumulativeLoad = contributors.reduce((sum, c) => sum + c.acbScore, 0);
  const severityTier = classifyACBLoad(cumulativeLoad);

  return {
    cumulativeLoad,
    severityTier,
    contributors,
    interpretationBand: ACB_INTERPRETATION_BANDS[severityTier],
    peripheralBurden,
    centralBurden,
  };
}
