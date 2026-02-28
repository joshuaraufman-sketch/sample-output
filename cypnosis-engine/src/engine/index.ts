/**
 * CYPnosis Engine — Main Orchestrator
 *
 * Runs the full analysis pipeline:
 *   1. Validate inputs
 *   2. Resolve PGx intrinsic activity modifiers from patient context
 *   3. Compute per-drug exposure (PK) with PGx + DDI integration
 *   4. Detect phenoconversion events (PGx × DDI stacking)
 *   5. Compute regimen complexity (including PGx+DDI stacking weight)
 *   6. Compute PD burden models (STRiC, QT, ACB)
 *   7. Return complete AnalysisResult
 *
 * Engine version is tracked for regulatory documentation.
 * Version 2.2.0 adds the PGx Intrinsic Activity Modifier layer.
 */

import type {
  DrugInput,
  DrugCard,
  AnalysisResult,
  ExposureResult,
  PatientContext,
  CYPIsoform,
} from './types';
import { reconstructClearance, computeAdjustedDoseEquivalent } from './pk/clearance';
import { resolveSmokingStatus } from './pk/intrinsicModifier';
import { classifyAUCRatio, generateMechanismSummary } from './pk/severity';
import { computeSTRiC } from './pd/stric';
import { computeQT } from './pd/qt';
import { computeACB } from './pd/anticholinergic';
import { computeComplexityIndex } from './complexity/index';
import { runMonteCarlo } from './pk/montecarlo';
import { EngineConstraintError } from './validators/guards';
import { resolvePGxModifiers, PGX_MODELED_ENZYMES } from './pk/pgx/resolve';
import { detectPhenoconversion } from './pk/pgx/phenoconversion';

export const ENGINE_VERSION = '2.2.0';
export const MODEL_FRAMEWORK_VERSION = 'CYPnosis-MBM-2.2';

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

  // Resolve smoking status — 'former' maps to 'never' (cessation kinetics deferred)
  const smokingStatus = resolveSmokingStatus(options.patientContext?.smokingStatus);

  // ── Step 2: Resolve PGx intrinsic activity modifiers ───────────────────────
  // PGx is resolved once for the whole regimen, then passed per-victim into
  // reconstructClearance at the same architectural layer as smoking induction.
  // When pgxEnabled is false or no profile is present, NEUTRAL_PGX is used
  // (all activities = 1.0, no change from pre-PGx behavior).
  const pgxEnabled = options.patientContext?.pgxEnabled ?? false;
  const pgxProfile = options.patientContext?.pgxProfile;
  const resolvedPGx = resolvePGxModifiers(pgxProfile, pgxEnabled);

  // ── Step 3: Per-drug exposure calculation ──────────────────────────────────
  const exposureResults: ExposureResult[] = [];

  for (const { input, card } of resolvedDrugs) {
    try {
      const {
        aucRatio,
        pathwayContributions,
        conflicts,
        warnings: pkWarnings,
        smokingAffectedPathways,
      } = reconstructClearance(card, allCards, smokingStatus, resolvedPGx);

      warnings.push(...pkWarnings);
      const exposureChangePct = parseFloat(((aucRatio - 1) * 100).toFixed(1));
      const severityTier = classifyAUCRatio(aucRatio);

      let mechanismSummary = generateMechanismSummary(
        card.id,
        aucRatio,
        pathwayContributions,
        conflicts
      );

      // Append smoking modifier note
      if (smokingAffectedPathways.length > 0) {
        const pathwayList = smokingAffectedPathways
          .map(p => `${p.pathway} (×${p.multiplier.toFixed(2)})`)
          .join(', ');
        mechanismSummary +=
          ` Smoking-active PAH induction applied at intrinsic layer: ${pathwayList}.` +
          ' Exposure-equivalent shift due to smoking reflected in modeled AUC.';
      }

      // Append PGx modifier note to mechanism summary when active
      if (resolvedPGx.enabled) {
        const affectedPathways = Object.entries(resolvedPGx.enzyme)
          .filter(([pathway]) => (card.fm[pathway as CYPIsoform] ?? 0) > 0.05)
          .map(([pathway, entry]) =>
            `${pathway} (${entry?.phenotype?.replace(/_/g, ' ') ?? 'modified'}, ×${entry?.activityMultiplier?.toFixed(2)})`
          );
        if (affectedPathways.length > 0) {
          mechanismSummary +=
            ` PGx intrinsic modifier active at: ${affectedPathways.join(', ')}.`;
        }
      }

      let adjustedDoseEquivalent: number | undefined;
      if (input.dose !== undefined && input.dose > 0) {
        const doseInMg = normalizeDose(input.dose, input.unit ?? 'mg');
        adjustedDoseEquivalent = parseFloat(
          computeAdjustedDoseEquivalent(doseInMg, aucRatio).toFixed(2)
        );
      }

      // Resolve dominant pgxModifier for ExposureResult display
      // Report the pathway with the highest fm contribution that has a PGx modifier
      let pgxModifier: ExposureResult['pgxModifier'] = undefined;
      if (resolvedPGx.enabled && pgxProfile) {
        let dominantFm = 0;
        for (const enzymeId of PGX_MODELED_ENZYMES) {
          const entry = resolvedPGx.enzyme[enzymeId];
          if (!entry) continue;
          const fm = card.fm[enzymeId] ?? 0;
          if (fm > dominantFm && entry.activityMultiplier !== 1.0) {
            dominantFm = fm;
            const phenotype = pgxProfile[enzymeId];
            if (phenotype) {
              pgxModifier = {
                pathway: enzymeId,
                phenotype,
                activityMultiplier: entry.activityMultiplier,
              };
            }
          }
        }
      }

      // Monte Carlo (optional)
      let monteCarlo = undefined;
      if (options.runMonteCarlo) {
        try {
          monteCarlo = runMonteCarlo(
            card,
            allCards,
            { iterations: options.monteCarloIterations ?? 1000 },
            smokingStatus,
            resolvedPGx
          );
        } catch (e) {
          warnings.push(
            `Monte Carlo failed for ${card.id}: ${e instanceof Error ? e.message : String(e)}`
          );
        }
      }

      // Phenoconversion detection — deferred to after all results built (step 4)
      exposureResults.push({
        drugId: card.id,
        displayName: card.displayName,
        inputDose: input.dose,
        inputUnit: input.unit,
        aucRatio: parseFloat(aucRatio.toFixed(3)),
        exposureChangePct,
        adjustedDoseEquivalent,
        pathwayContributions,
        pgxModifier,
        smokingModifier: smokingAffectedPathways.length > 0
          ? { affectedPathways: smokingAffectedPathways }
          : undefined,
        nonlinearFlag: card.nonlinearPK,
        severityTier,
        mechanismSummary,
        monteCarlo,
        phenoconversionAlerts: [],  // Populated below
      });
    } catch (e) {
      if (e instanceof EngineConstraintError) {
        guardrailErrors.push(e.message);
      } else {
        guardrailErrors.push(
          `Unexpected error processing ${card.id}: ${e instanceof Error ? e.message : String(e)}`
        );
      }
    }
  }

  // ── Step 4: Phenoconversion detection ──────────────────────────────────────
  // Runs after exposure results built; needs the full drug list as perpetrators.
  // Only fires when PGx is enabled and a profile is present.
  let pgxDDIStackingCount = 0;

  if (resolvedPGx.enabled && pgxProfile) {
    for (const result of exposureResults) {
      const card = allCards.find(c => c.id === result.drugId);
      if (!card) continue;

      const alerts = detectPhenoconversion(card, allCards, pgxProfile);
      result.phenoconversionAlerts = alerts.length > 0 ? alerts : undefined;

      // Count unique victim × pathway pairs with PGx reduction + DDI inhibition
      // (high-fm pathways only, per spec: only stacking increases complexity)
      if (alerts.length > 0) {
        const uniqueStackingPairs = new Set(
          alerts
            .filter(() => (card.fm[alerts[0].pathway] ?? 0) >= 0.30)
            .map(a => `${a.victimId}|${a.pathway}`)
        );
        pgxDDIStackingCount += uniqueStackingPairs.size;
      }
    }
  }

  // ── Step 5: Complexity Index ───────────────────────────────────────────────
  const complexity = computeComplexityIndex(
    allCards,
    smokingStatus === 'current',
    pgxDDIStackingCount
  );

  // ── Step 6: PD Models ──────────────────────────────────────────────────────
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
