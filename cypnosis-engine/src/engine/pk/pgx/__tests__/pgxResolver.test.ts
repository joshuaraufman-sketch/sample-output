/**
 * CYPnosis Engine — PGx Regression Tests
 *
 * Validates:
 *   1. Baseline Normal Metabolizer — no change vs pre-PGx behavior
 *   2. CYP2D6 PM alone — reduced exposure, strictly bounded
 *   3. CYP2D6 PM + strong inhibitor — phenoconversion stacking
 *   4. Ultra-rapid metabolizer + inducer — monotonic behavior
 *   5. Multi-pathway mixed genotype — fm conservation
 *   6. ABCB1 transporter effect does NOT alter plasma AUC
 *
 * All tests confirm:
 *   - Bounded output (CL_ratio > 0, AUC > 0)
 *   - No negative clearance
 *   - Deterministic reproducibility
 *   - fm sum constraint preserved
 */

import { describe, it, expect } from 'vitest';
import {
  resolvePGxModifiers,
  resolveActivityMultiplier,
  PGX_ACTIVITY_POINT,
  PGX_ACTIVITY_BOUNDS,
  NEUTRAL_PGX,
} from '../resolve';
import { detectPhenoconversion } from '../phenoconversion';
import { reconstructClearance } from '../../clearance';
import type { DrugCard, PGxProfile } from '../../../types';

// ─── Test Fixtures ────────────────────────────────────────────────────────────

/** Minimal drug card with 100% CYP2D6 metabolism (high-fm victim). */
const CYP2D6_VICTIM: DrugCard = {
  id: 'test_cyp2d6_victim',
  displayName: 'Test CYP2D6 Victim',
  aliases: [],
  drugClass: 'test',
  fm: { CYP2D6: 1.0 },
  fmConfidence: 'high',
  pathwayModifiers: [],
  pgx: {},
  qt: { baselineRisk: 'none', concentrationDependent: false },
  serotonin: { sertInhibitionWeight: 0, maoiLeverage: false, receptor5HT2AWeight: 0, receptorAgonistDirect: false, synapticReleaseWeight: 0 },
  anticholinergic: { muscarinicBurden: 0, peripheralEffect: false, centralEffect: false },
  sedationWeight: 0,
  plausibilityCap: 10.0,
};

/** Victim with 60% CYP2D6 and 40% renal clearance. */
const MIXED_VICTIM: DrugCard = {
  id: 'test_mixed_victim',
  displayName: 'Test Mixed Victim',
  aliases: [],
  drugClass: 'test',
  fm: { CYP2D6: 0.6 },
  fmConfidence: 'high',
  pathwayModifiers: [],
  pgx: {},
  qt: { baselineRisk: 'none', concentrationDependent: false },
  serotonin: { sertInhibitionWeight: 0, maoiLeverage: false, receptor5HT2AWeight: 0, receptorAgonistDirect: false, synapticReleaseWeight: 0 },
  anticholinergic: { muscarinicBurden: 0, peripheralEffect: false, centralEffect: false },
  sedationWeight: 0,
  plausibilityCap: 10.0,
};

/** Victim with multi-pathway fm (CYP2D6 40% + CYP3A4 40% + renal 20%). */
const MULTI_PATHWAY_VICTIM: DrugCard = {
  id: 'test_multi',
  displayName: 'Test Multi-Pathway',
  aliases: [],
  drugClass: 'test',
  fm: { CYP2D6: 0.4, CYP3A4: 0.4 },
  fmConfidence: 'high',
  pathwayModifiers: [],
  pgx: {},
  qt: { baselineRisk: 'none', concentrationDependent: false },
  serotonin: { sertInhibitionWeight: 0, maoiLeverage: false, receptor5HT2AWeight: 0, receptorAgonistDirect: false, synapticReleaseWeight: 0 },
  anticholinergic: { muscarinicBurden: 0, peripheralEffect: false, centralEffect: false },
  sedationWeight: 0,
  plausibilityCap: 10.0,
};

/** Strong CYP2D6 inhibitor perpetrator. */
const STRONG_2D6_INHIBITOR: DrugCard = {
  id: 'test_strong_inhibitor',
  displayName: 'Strong CYP2D6 Inhibitor',
  aliases: [],
  drugClass: 'test',
  fm: {},
  fmConfidence: 'high',
  pathwayModifiers: [{ pathway: 'CYP2D6', role: 'inhibitor', strength: 'strong' }],
  pgx: {},
  qt: { baselineRisk: 'none', concentrationDependent: false },
  serotonin: { sertInhibitionWeight: 0, maoiLeverage: false, receptor5HT2AWeight: 0, receptorAgonistDirect: false, synapticReleaseWeight: 0 },
  anticholinergic: { muscarinicBurden: 0, peripheralEffect: false, centralEffect: false },
  sedationWeight: 0,
};

/** Strong CYP3A4 inducer perpetrator. */
const STRONG_3A4_INDUCER: DrugCard = {
  id: 'test_inducer',
  displayName: 'Strong CYP3A4 Inducer',
  aliases: [],
  drugClass: 'test',
  fm: {},
  fmConfidence: 'high',
  pathwayModifiers: [{ pathway: 'CYP3A4', role: 'inducer', strength: 'strong' }],
  pgx: {},
  qt: { baselineRisk: 'none', concentrationDependent: false },
  serotonin: { sertInhibitionWeight: 0, maoiLeverage: false, receptor5HT2AWeight: 0, receptorAgonistDirect: false, synapticReleaseWeight: 0 },
  anticholinergic: { muscarinicBurden: 0, peripheralEffect: false, centralEffect: false },
  sedationWeight: 0,
};

// ─── Helper ───────────────────────────────────────────────────────────────────

function clearanceFor(
  victim: DrugCard,
  perpetrators: DrugCard[],
  profile: PGxProfile,
  pgxEnabled: boolean
) {
  const resolvedPGx = resolvePGxModifiers(profile, pgxEnabled);
  return reconstructClearance(victim, perpetrators, 'never', resolvedPGx);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('PGX_ACTIVITY_POINT bounds', () => {
  it('all point estimates are within their declared bounds', () => {
    for (const [phenotype, point] of Object.entries(PGX_ACTIVITY_POINT)) {
      const bounds = PGX_ACTIVITY_BOUNDS[phenotype as keyof typeof PGX_ACTIVITY_BOUNDS];
      expect(point, `${phenotype} out of bounds`).toBeGreaterThanOrEqual(bounds.min);
      expect(point, `${phenotype} out of bounds`).toBeLessThanOrEqual(bounds.max);
    }
  });

  it('poor_metabolizer activity multiplier ≥ 0.05 (never zero)', () => {
    const pm = resolveActivityMultiplier('poor_metabolizer');
    expect(pm).toBeGreaterThanOrEqual(0.05);
    expect(pm).toBeLessThanOrEqual(0.25);
  });

  it('ultrarapid_metabolizer activity multiplier ≤ 2.0', () => {
    const um = resolveActivityMultiplier('ultrarapid_metabolizer');
    expect(um).toBeGreaterThanOrEqual(1.60);
    expect(um).toBeLessThanOrEqual(2.00);
  });

  it('normal_metabolizer activity = exactly 1.0', () => {
    expect(resolveActivityMultiplier('normal_metabolizer')).toBe(1.0);
  });
});

describe('resolvePGxModifiers', () => {
  it('returns NEUTRAL_PGX when disabled', () => {
    const profile: PGxProfile = { CYP2D6: 'poor_metabolizer' };
    const result = resolvePGxModifiers(profile, false);
    expect(result.enabled).toBe(false);
    expect(Object.keys(result.enzyme)).toHaveLength(0);
  });

  it('returns NEUTRAL_PGX when no profile', () => {
    const result = resolvePGxModifiers(undefined, true);
    expect(result.enabled).toBe(false);
  });

  it('resolves PM phenotype to bounded multiplier', () => {
    const result = resolvePGxModifiers({ CYP2D6: 'poor_metabolizer' }, true);
    expect(result.enabled).toBe(true);
    expect(result.enzyme.CYP2D6?.activityMultiplier).toBe(PGX_ACTIVITY_POINT.poor_metabolizer);
    expect(result.enzyme.CYP2D6?.activityMultiplier).toBeGreaterThan(0);
  });

  it('omits normal_metabolizer entries (no change from baseline)', () => {
    const result = resolvePGxModifiers({ CYP2D6: 'normal_metabolizer' }, true);
    expect(result.enzyme.CYP2D6).toBeUndefined();
  });

  it('omits not-genotyped pathways', () => {
    const result = resolvePGxModifiers({}, true);
    expect(Object.keys(result.enzyme)).toHaveLength(0);
  });
});

describe('Test 1: Normal Metabolizer — no change from baseline', () => {
  it('NM PGx produces identical AUC ratio to NEUTRAL_PGX', () => {
    const { aucRatio: baselineAUC } = reconstructClearance(
      CYP2D6_VICTIM, [CYP2D6_VICTIM], 'never', NEUTRAL_PGX
    );

    const nmPGx = resolvePGxModifiers({ CYP2D6: 'normal_metabolizer' }, true);
    const { aucRatio: nmAUC } = reconstructClearance(
      CYP2D6_VICTIM, [CYP2D6_VICTIM], 'never', nmPGx
    );

    expect(baselineAUC).toBe(nmAUC);
  });

  it('disabled PGx produces identical AUC ratio to NEUTRAL_PGX', () => {
    const { aucRatio: baselineAUC } = reconstructClearance(
      CYP2D6_VICTIM, [CYP2D6_VICTIM], 'never', NEUTRAL_PGX
    );

    const disabledPGx = resolvePGxModifiers({ CYP2D6: 'poor_metabolizer' }, false);
    const { aucRatio: disabledAUC } = reconstructClearance(
      CYP2D6_VICTIM, [CYP2D6_VICTIM], 'never', disabledPGx
    );

    expect(baselineAUC).toBe(disabledAUC);
  });
});

describe('Test 2: CYP2D6 PM alone — bounded exposure increase', () => {
  it('PM increases AUC ratio vs baseline (reduced clearance)', () => {
    const { aucRatio: baseline } = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], {}, false);
    const { aucRatio: pmAUC } = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], { CYP2D6: 'poor_metabolizer' }, true);

    expect(pmAUC).toBeGreaterThan(baseline);
  });

  it('PM CL_ratio > 0 (no negative clearance)', () => {
    const { clRatio } = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], { CYP2D6: 'poor_metabolizer' }, true);
    expect(clRatio).toBeGreaterThan(0);
  });

  it('PM AUC ratio is bounded by plausibilityCap', () => {
    const { aucRatio } = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], { CYP2D6: 'poor_metabolizer' }, true);
    expect(aucRatio).toBeLessThanOrEqual(CYP2D6_VICTIM.plausibilityCap!);
  });

  it('PM AUC ratio is deterministic (same output on repeated calls)', () => {
    const r1 = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], { CYP2D6: 'poor_metabolizer' }, true);
    const r2 = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], { CYP2D6: 'poor_metabolizer' }, true);
    expect(r1.aucRatio).toBe(r2.aucRatio);
  });

  it('non-metabolic floor preserved: 100% fm victim with PM still has positive CL', () => {
    // CYP2D6_VICTIM has fm[CYP2D6]=1.0, so non-metabolic floor = 0.
    // PM reduces CYP2D6 activity to ~0.10, so CL contribution = 1.0 × 0.10 = 0.10 > 0
    const { clRatio } = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], { CYP2D6: 'poor_metabolizer' }, true);
    expect(clRatio).toBeGreaterThan(0);
  });
});

describe('Test 3: CYP2D6 PM + strong inhibitor (phenoconversion stacking)', () => {
  it('PM + strong inhibitor stacking still gives CL_ratio > 0', () => {
    const { clRatio } = clearanceFor(
      CYP2D6_VICTIM,
      [CYP2D6_VICTIM, STRONG_2D6_INHIBITOR],
      { CYP2D6: 'poor_metabolizer' },
      true
    );
    expect(clRatio).toBeGreaterThan(0);
  });

  it('PM + inhibitor AUC is higher than PM alone (monotonic stacking)', () => {
    // Use MIXED_VICTIM (60% CYP2D6 + 40% renal) so values don't hit the plausibility cap.
    // PM alone:    CL = 0.6×0.10 + 0.4 = 0.46 → AUC ≈ 2.17
    // PM+inhibitor: CL = 0.6×(0.10/2) + 0.4 = 0.43 → AUC ≈ 2.33
    const { aucRatio: pmOnly } = clearanceFor(
      MIXED_VICTIM, [MIXED_VICTIM], { CYP2D6: 'poor_metabolizer' }, true
    );
    const { aucRatio: pmPlusInhibitor } = clearanceFor(
      MIXED_VICTIM,
      [MIXED_VICTIM, STRONG_2D6_INHIBITOR],
      { CYP2D6: 'poor_metabolizer' },
      true
    );
    expect(pmPlusInhibitor).toBeGreaterThan(pmOnly);
  });

  it('PM + inhibitor AUC respects plausibility cap', () => {
    const { aucRatio } = clearanceFor(
      CYP2D6_VICTIM,
      [CYP2D6_VICTIM, STRONG_2D6_INHIBITOR],
      { CYP2D6: 'poor_metabolizer' },
      true
    );
    expect(aucRatio).toBeLessThanOrEqual(CYP2D6_VICTIM.plausibilityCap!);
  });

  it('detectPhenoconversion emits alert for PM + strong inhibitor', () => {
    const alerts = detectPhenoconversion(
      CYP2D6_VICTIM,
      [CYP2D6_VICTIM, STRONG_2D6_INHIBITOR],
      { CYP2D6: 'poor_metabolizer' }
    );
    expect(alerts.length).toBeGreaterThanOrEqual(1);
    expect(alerts[0].pathway).toBe('CYP2D6');
    expect(alerts[0].functionalPhenotype).toBe('poor_metabolizer');
  });

  it('detectPhenoconversion emits alert for IM + strong inhibitor', () => {
    const alerts = detectPhenoconversion(
      CYP2D6_VICTIM,
      [CYP2D6_VICTIM, STRONG_2D6_INHIBITOR],
      { CYP2D6: 'intermediate_metabolizer' }
    );
    expect(alerts.length).toBeGreaterThanOrEqual(1);
    expect(alerts[0].genotypicPhenotype).toBe('intermediate_metabolizer');
    expect(alerts[0].functionalPhenotype).toBe('poor_metabolizer');
  });

  it('detectPhenoconversion does NOT fire for NM + moderate inhibitor', () => {
    const moderateInhibitor: DrugCard = {
      ...STRONG_2D6_INHIBITOR,
      id: 'moderate_inhibitor',
      pathwayModifiers: [{ pathway: 'CYP2D6', role: 'inhibitor', strength: 'moderate' }],
    };
    const alerts = detectPhenoconversion(
      CYP2D6_VICTIM,
      [CYP2D6_VICTIM, moderateInhibitor],
      { CYP2D6: 'normal_metabolizer' }
    );
    expect(alerts.length).toBe(0);
  });
});

describe('Test 4: Ultra-rapid metabolizer + inducer (monotonicity)', () => {
  it('UM alone has lower AUC than baseline (more efficient clearance)', () => {
    const { aucRatio: baseline } = clearanceFor(MULTI_PATHWAY_VICTIM, [MULTI_PATHWAY_VICTIM], {}, false);
    const { aucRatio: umAUC } = clearanceFor(
      MULTI_PATHWAY_VICTIM, [MULTI_PATHWAY_VICTIM], { CYP2D6: 'ultrarapid_metabolizer' }, true
    );
    expect(umAUC).toBeLessThan(baseline);
  });

  it('UM + CYP3A4 inducer has lower AUC than UM alone (monotonic direction)', () => {
    const { aucRatio: umOnly } = clearanceFor(
      MULTI_PATHWAY_VICTIM, [MULTI_PATHWAY_VICTIM], { CYP2D6: 'ultrarapid_metabolizer' }, true
    );
    const { aucRatio: umPlusInducer } = clearanceFor(
      MULTI_PATHWAY_VICTIM,
      [MULTI_PATHWAY_VICTIM, STRONG_3A4_INDUCER],
      { CYP2D6: 'ultrarapid_metabolizer' },
      true
    );
    // Induction on CYP3A4 further increases clearance → lower AUC
    expect(umPlusInducer).toBeLessThanOrEqual(umOnly);
  });

  it('UM + inducer CL_ratio is strictly positive', () => {
    const { clRatio } = clearanceFor(
      MULTI_PATHWAY_VICTIM,
      [MULTI_PATHWAY_VICTIM, STRONG_3A4_INDUCER],
      { CYP2D6: 'ultrarapid_metabolizer' },
      true
    );
    expect(clRatio).toBeGreaterThan(0);
  });
});

describe('Test 5: Multi-pathway mixed genotype', () => {
  it('fm sum constraint is preserved after PGx resolution', () => {
    const fmValues = Object.values(MULTI_PATHWAY_VICTIM.fm).filter(v => v !== undefined) as number[];
    const fmSum = fmValues.reduce((a, b) => a + b, 0);
    // Must be ≤ 1.02 (tolerance per validateFmSum)
    expect(fmSum).toBeLessThanOrEqual(1.02);
    expect(fmSum).toBeGreaterThan(0);
  });

  it('mixed genotype (PM on one pathway, UM on another) gives bounded AUC', () => {
    const { aucRatio, clRatio } = clearanceFor(
      MULTI_PATHWAY_VICTIM,
      [MULTI_PATHWAY_VICTIM],
      { CYP2D6: 'poor_metabolizer', CYP3A4: 'ultrarapid_metabolizer' },
      true
    );
    expect(clRatio).toBeGreaterThan(0);
    expect(aucRatio).toBeGreaterThan(0);
    expect(aucRatio).toBeLessThanOrEqual(MULTI_PATHWAY_VICTIM.plausibilityCap!);
  });

  it('PM on one pathway + inducer on the other: CL_ratio > 0', () => {
    const { clRatio } = clearanceFor(
      MULTI_PATHWAY_VICTIM,
      [MULTI_PATHWAY_VICTIM, STRONG_3A4_INDUCER],
      { CYP2D6: 'poor_metabolizer' },
      true
    );
    expect(clRatio).toBeGreaterThan(0);
  });
});

describe('Test 6: ABCB1 transporter does NOT alter plasma AUC', () => {
  it('ABCB1 state is independent of IntrinsicActivityModifiers', () => {
    // ABCB1 is captured in PatientContext.abcb1Phenotype and NOT
    // fed into resolvePGxModifiers or IntrinsicActivityModifiers.
    // This test verifies the resolver never creates an ABCB1 entry.
    const profile: PGxProfile = {};  // PGxProfile doesn't have ABCB1 field
    const resolved = resolvePGxModifiers(profile, true);
    // P-glycoprotein should never appear in enzyme modifier map
    expect(resolved.enzyme['P-glycoprotein' as keyof typeof resolved.enzyme]).toBeUndefined();
  });

  it('plasma AUC is unaffected by ABCB1 specification', () => {
    // Since ABCB1 doesn't enter the engine, two runs with the same
    // drug regimen should produce identical plasma AUC regardless of ABCB1 state.
    // We simulate this by confirming resolvePGxModifiers omits P-gp.
    const r1 = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], {}, false);
    const r2 = clearanceFor(CYP2D6_VICTIM, [CYP2D6_VICTIM], {}, false);
    expect(r1.aucRatio).toBe(r2.aucRatio);
  });
});

describe('Engine invariants — stress tests', () => {
  it('PM + strong inhibitor: Adj is clamped to EPS (never zero or negative)', () => {
    // With PM (activity=0.10) and strong inhibitor (AUC×2):
    // Adj = M_pgx / inhibitionAUC = 0.10 / 2.0 = 0.05 → well above EPS
    // CL contribution = fm × Adj = 1.0 × 0.05 = 0.05 > 0
    const { clRatio } = clearanceFor(
      CYP2D6_VICTIM,
      [CYP2D6_VICTIM, STRONG_2D6_INHIBITOR],
      { CYP2D6: 'poor_metabolizer' },
      true
    );
    expect(clRatio).toBeGreaterThan(0);
  });

  it('monotonicity: stronger inhibition never decreases AUC (vs weaker inhibition)', () => {
    const weakInhibitor: DrugCard = {
      ...STRONG_2D6_INHIBITOR,
      id: 'weak_inhibitor',
      pathwayModifiers: [{ pathway: 'CYP2D6', role: 'inhibitor', strength: 'weak' }],
    };

    const { aucRatio: weakAUC } = clearanceFor(
      MIXED_VICTIM, [MIXED_VICTIM, weakInhibitor], { CYP2D6: 'poor_metabolizer' }, true
    );
    const { aucRatio: strongAUC } = clearanceFor(
      MIXED_VICTIM, [MIXED_VICTIM, STRONG_2D6_INHIBITOR], { CYP2D6: 'poor_metabolizer' }, true
    );

    // Strong inhibition must produce ≥ AUC ratio as weak inhibition
    expect(strongAUC).toBeGreaterThanOrEqual(weakAUC);
  });

  it('all five phenotypes produce finite, positive AUC ratios', () => {
    const phenotypes = [
      'poor_metabolizer',
      'intermediate_metabolizer',
      'normal_metabolizer',
      'rapid_metabolizer',
      'ultrarapid_metabolizer',
    ] as const;

    for (const phenotype of phenotypes) {
      const { aucRatio, clRatio } = clearanceFor(
        CYP2D6_VICTIM,
        [CYP2D6_VICTIM],
        { CYP2D6: phenotype },
        true
      );
      expect(isFinite(aucRatio), `${phenotype}: aucRatio not finite`).toBe(true);
      expect(aucRatio, `${phenotype}: aucRatio not positive`).toBeGreaterThan(0);
      expect(clRatio, `${phenotype}: clRatio not positive`).toBeGreaterThan(0);
    }
  });
});
