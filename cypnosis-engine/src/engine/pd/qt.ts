/**
 * CYPnosis Engine — QT Prolongation Potential Model
 *
 * Models regimen-level QT burden.
 * Output: QT Prolongation Potential Summary — NOT predicted torsades probability.
 *
 * Language: vulnerability/potential, never outcome prediction.
 */

import type {
  DrugCard,
  QTResult,
  QTContributor,
  QTPatientModifier,
  SeverityTier,
  ExposureResult,
  PatientContext,
} from '../types';

// ─── QT Risk Code Weights ────────────────────────────────────────────────────

const QT_RISK_BASE_WEIGHTS: Record<string, number> = {
  KR: 8,   // Known Risk (black box / category I)
  PR: 5,   // Possible Risk
  CR: 3,   // Conditional Risk (only under specific conditions)
  none: 0,
};

// ─── Score → Tier ─────────────────────────────────────────────────────────────

function classifyQTBurden(totalBurden: number): SeverityTier {
  if (totalBurden >= 70) return 'critical';
  if (totalBurden >= 45) return 'high';
  if (totalBurden >= 25) return 'moderate';
  if (totalBurden >= 12) return 'mild';
  return 'minimal';
}

// ─── Patient Modifier Weights ────────────────────────────────────────────────

const PATIENT_QT_MODIFIERS: Record<string, { label: string; weight: number }> = {
  hypokalemia:       { label: 'Hypokalemia', weight: 15 },
  hypomagnesemia:    { label: 'Hypomagnesemia', weight: 10 },
  bradycardia:       { label: 'Bradycardia (< 50 bpm)', weight: 12 },
  female_sex:        { label: 'Female sex', weight: 8 },
  long_qt_syndrome:  { label: 'Congenital long QT syndrome', weight: 25 },
  cardiac_disease:   { label: 'Structural cardiac disease', weight: 15 },
};

/**
 * Main QT model computation.
 */
export function computeQT(
  drugs: DrugCard[],
  patientContext?: PatientContext,
  exposureResults?: ExposureResult[]
): QTResult {
  const contributors: QTContributor[] = [];

  for (const drug of drugs) {
    if (!drug.qt.riskCode || drug.qt.riskCode === undefined) continue;

    const baseWeight = QT_RISK_BASE_WEIGHTS[drug.qt.riskCode] ?? 0;
    if (baseWeight === 0) continue;

    // Scale by PK exposure if concentration-dependent
    const exposureResult = exposureResults?.find(e => e.drugId === drug.id);
    let pkScaledRisk = baseWeight;

    if (drug.qt.concentrationDependent && exposureResult && exposureResult.aucRatio > 1) {
      // Concentration-dependent: scale proportionally
      pkScaledRisk = baseWeight * Math.min(exposureResult.aucRatio, 3.0);
    }

    contributors.push({
      drugId: drug.id,
      displayName: drug.displayName,
      baselineRiskCode: drug.qt.riskCode,
      pkScaledRisk,
      concentrationDependent: drug.qt.concentrationDependent,
    });
  }

  // Total burden: stacked contributors with diminishing returns after first
  let totalBurden = 0;
  const sorted = [...contributors].sort((a, b) => b.pkScaledRisk - a.pkScaledRisk);

  for (let i = 0; i < sorted.length; i++) {
    const factor = i === 0 ? 1.0 : 0.7;  // Diminishing returns on additive QT risk
    totalBurden += sorted[i].pkScaledRisk * factor;
  }

  totalBurden = Math.min(100, Math.round(totalBurden));

  const regimenTier = classifyQTBurden(totalBurden);

  // Patient modifiers
  const patientModifiers: QTPatientModifier[] = [];
  let patientBurdenAdder = 0;

  if (patientContext?.qtRiskFactors) {
    for (const factor of patientContext.qtRiskFactors) {
      const mod = PATIENT_QT_MODIFIERS[factor];
      if (mod) {
        patientModifiers.push({
          factor: mod.label,
          weight: mod.weight,
          applied: true,
        });
        patientBurdenAdder += mod.weight;
      }
    }
  }

  const patientAdjustedBurden = Math.min(100, totalBurden + patientBurdenAdder);
  const patientModifiedTier = patientModifiers.length > 0
    ? classifyQTBurden(patientAdjustedBurden)
    : undefined;

  const interpretationNote = generateQTNote(
    regimenTier,
    patientModifiedTier,
    contributors,
    patientModifiers
  );

  return {
    regimenQTPotential: regimenTier,
    totalBurden,
    patientModifiedTier,
    contributors,
    patientModifiers,
    interpretationNote,
  };
}

function generateQTNote(
  tier: SeverityTier,
  patientTier: SeverityTier | undefined,
  contributors: QTContributor[],
  modifiers: QTPatientModifier[]
): string {
  if (contributors.length === 0) {
    return 'No QT-active agents identified in this regimen under current modeling criteria.';
  }

  const drugNames = contributors.slice(0, 3).map(c => c.displayName).join(', ');
  const concentrationDependent = contributors.filter(c => c.concentrationDependent);

  const parts: string[] = [
    `QT prolongation potential modeled from: ${drugNames}${contributors.length > 3 ? `, +${contributors.length - 3} more` : ''}.`
  ];

  if (concentrationDependent.length > 0) {
    parts.push(
      `${concentrationDependent.map(c => c.displayName).join(', ')}: concentration-dependent QT potential — exposure-scaled in this model.`
    );
  }

  if (modifiers.length > 0) {
    const modNames = modifiers.map(m => m.factor).join(', ');
    parts.push(`Patient-specific vulnerability amplifiers applied: ${modNames}.`);

    if (patientTier && patientTier !== tier) {
      parts.push(`Modeled QT vulnerability tier increases from ${tier} to ${patientTier} with patient-specific modifiers.`);
    }
  }

  return parts.join(' ');
}
