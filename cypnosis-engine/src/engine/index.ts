/**
 * CYPnosis Engine — Main Orchestrator
 *
 * Runs the full analysis pipeline:
 *   1. Validate inputs
 *   2. Compute per-drug exposure (PK)
 *   3. Compute regimen complexity
 *   4. Compute PD burden models (STRiC, QT, ACB)
 *   5. Return complete AnalysisResult
 *
 * Engine version is tracked for regulatory documentation.
 */

import type {
  DrugInput,
  DrugCard,
  AnalysisResult,
  ExposureResult,
  PatientContext,
} from './types';
import { reconstructClearance, computeAdjustedDoseEquivalent, computePGxModifier } from './pk/clearance';
import { resolveSmokingStatus } from './pk/intrinsicModifier';
import { classifyAUCRatio, generateMechanismSummary } from './pk/severity';
import { computeSTRiC } from './pd/stric';
import { computeQT } from './pd/qt';
import { computeACB } from './pd/anticholinergic';
import { computeComplexityIndex } from './complexity/index';
import { runMonteCarlo } from './pk/montecarlo';
import { EngineConstraintError } from './validators/guards';

export const ENGINE_VERSION = '2.1.0';
export const MODEL_FRAMEWORK_VERSION = 'CYPnosis-MBM-2.1';

export interface AnalysisOptions {
  runMonteCarlo?: boolean;
  monteCarloIterations?: number;
  patientContext?: PatientContext;
}

/**
 * Main analysis function.
 * Input: list of drug inputs + their card data + patient context.
 * Output: Complete AnalysisResult or throws EngineConstraintError.
 */
export function runAnalysis(
  inputs: DrugInput[],
  drugRegistry: Record<string, DrugCard>,
  options: AnalysisOptions = {}
): AnalysisResult {
  const guardrailErrors: string[] = [];
  const warnings: string[] = [];
  const timestamp = new Date().toISOString();

  // ── Step 1: Resolve drug cards ──────────────────────────────────────────────
  const resolvedDrugs: Array<{ input: DrugInput; card: DrugCard }> = [];

  for (const input of inputs) {
    const card = drugRegistry[input.drugId];
    if (!card) {
      warnings.push(`Drug "${input.drugId}" not found in registry. Skipped.`);
      continue;
    }
    resolvedDrugs.push({ input, card });
  }

  if (resolvedDrugs.length === 0) {
    throw new EngineConstraintError(
      'NO_VALID_DRUGS',
      'No valid drug cards resolved from inputs. Cannot run analysis.',
      { inputs }
    );
  }

  const allCards = resolvedDrugs.map(r => r.card);
  const pgxProfile = options.patientContext?.pgxProfile;
  // Resolve smoking status — 'former' maps to 'never' (cessation kinetics deferred)
  const smokingStatus = resolveSmokingStatus(options.patientContext?.smokingStatus);

  // ── Step 2: Per-drug exposure calculation ──────────────────────────────────
  const exposureResults: ExposureResult[] = [];

  for (const { input, card } of resolvedDrugs) {
    try {
      const {
        aucRatio,
        pathwayContributions,
        conflicts,
        warnings: pkWarnings,
        smokingAffectedPathways,
      } = reconstructClearance(card, allCards, pgxProfile, smokingStatus);

      warnings.push(...pkWarnings);
      const exposureChangePct = parseFloat(((aucRatio - 1) * 100).toFixed(1));
      const severityTier = classifyAUCRatio(aucRatio);

      let mechanismSummary = generateMechanismSummary(
        card.id,
        aucRatio,
        pathwayContributions,
        conflicts
      );

      // Append smoking modifier note to mechanism summary when active
      if (smokingAffectedPathways.length > 0) {
        const pathwayList = smokingAffectedPathways
          .map(p => `${p.pathway} (×${p.multiplier.toFixed(2)})`)
          .join(', ');
        mechanismSummary +=
          ` Smoking-active PAH induction applied at intrinsic layer: ${pathwayList}.` +
          ' Exposure-equivalent shift due to smoking reflected in modeled AUC.';
      }

      const pgxMod = computePGxModifier(card, pgxProfile);

      let adjustedDoseEquivalent: number | undefined;
      if (input.dose !== undefined && input.dose > 0) {
        const doseInMg = normalizeDose(input.dose, input.unit ?? 'mg');
        adjustedDoseEquivalent = parseFloat(
          computeAdjustedDoseEquivalent(doseInMg, aucRatio).toFixed(2)
        );
      }

      // Monte Carlo (optional)
      let monteCarlo = undefined;
      if (options.runMonteCarlo) {
        try {
          monteCarlo = runMonteCarlo(card, allCards, pgxProfile, {
            iterations: options.monteCarloIterations ?? 1000,
          }, smokingStatus);
        } catch (e) {
          warnings.push(`Monte Carlo failed for ${card.id}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }

      exposureResults.push({
        drugId: card.id,
        displayName: card.displayName,
        inputDose: input.dose,
        inputUnit: input.unit,
        aucRatio: parseFloat(aucRatio.toFixed(3)),
        exposureChangePct,
        adjustedDoseEquivalent,
        pathwayContributions,
        pgxModifier: pgxMod ? {
          pathway: pgxMod.pathway as any,
          phenotype: pgxMod.phenotype as any,
          activityMultiplier: pgxMod.multiplier,
        } : undefined,
        smokingModifier: smokingAffectedPathways.length > 0
          ? { affectedPathways: smokingAffectedPathways }
          : undefined,
        nonlinearFlag: card.nonlinearPK,
        severityTier,
        mechanismSummary,
        monteCarlo,
      });
    } catch (e) {
      if (e instanceof EngineConstraintError) {
        guardrailErrors.push(e.message);
      } else {
        guardrailErrors.push(`Unexpected error processing ${card.id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  // ── Step 3: Complexity Index ───────────────────────────────────────────────
  const complexity = computeComplexityIndex(allCards, smokingStatus === 'current');

  // ── Step 4: PD Models ──────────────────────────────────────────────────────
  const stric = computeSTRiC(allCards, exposureResults);
  const qt = computeQT(allCards, options.patientContext, exposureResults);
  const acb = computeACB(allCards);

  return {
    timestamp,
    engineVersion: ENGINE_VERSION,
    drugs: inputs,
    exposure: exposureResults,
    complexity,
    stric,
    qt,
    acb,
    guardrailErrors,
    warnings,
  };
}

function normalizeDose(dose: number, unit: string): number {
  switch (unit) {
    case 'mcg': return dose / 1000;
    case 'g':   return dose * 1000;
    default:    return dose;  // mg
  }
}
