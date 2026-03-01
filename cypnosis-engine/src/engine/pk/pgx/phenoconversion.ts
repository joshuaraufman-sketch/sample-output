/**
 * CYPnosis Engine — Phenoconversion Detection
 *
 * Detects functional phenoconversion: when a patient's genotypic phenotype
 * (as conferred by inherited alleles) is further reduced by co-prescribed
 * pharmacologic inhibitors, converting the functional phenotype to a lower
 * activity class — typically to Poor Metabolizer status.
 *
 * Phenoconversion logic:
 *   If (genotype = PM | IM) AND (strong inhibitor present on same pathway)
 *   → Flag as phenoconversion. Functional phenotype: Poor Metabolizer.
 *
 * This is NOT a probability statement. It is a mechanism-based structural
 * observation: the patient's already-reduced metabolic capacity is further
 * suppressed by pharmacologic inhibition.
 *
 * Language requirements:
 *   - Mechanism-based only ("strong inhibitor present")
 *   - No outcome claims ("marked exposure increase expected")
 *   - No probabilistic phrasing
 *
 * Reference:
 *   - Shah RR, Smith RL. Drug Metab Rev. 2015;47(4):554–574.
 *     "Phenoconversion: an underestimated phenomenon and its clinical
 *      pharmacological relevance"
 *   - Magro L, et al. Drug Saf. 2008;31(11):1023–1049.
 */

import type {
  DrugCard,
  PGxProfile,
  CYPIsoform,
  PGxPhenotype,
  InteractionStrength,
} from '../../types';
import type { PhenoconversionAlert } from '../../types';

// ─── Trigger Conditions ───────────────────────────────────────────────────────

/**
 * Genotypic phenotypes that are susceptible to phenoconversion.
 * Ultra-rapid and Rapid metabolizers are NOT triggered — a strong inhibitor
 * would shift them toward Normal, not to PM, under this conservative model.
 * Only already-reduced function genotypes are subject to functional PM conversion.
 */
const SUSCEPTIBLE_PHENOTYPES: Set<PGxPhenotype> = new Set([
  'poor_metabolizer',
  'intermediate_metabolizer',
]);

/**
 * Inhibitor strength thresholds that trigger phenoconversion alert.
 * Only strong inhibitors are modeled as sufficient to convert an IM to
 * functional PM. Moderate inhibitors in the presence of PM genotype are
 * noted as redundant but do not generate a separate alert (PM is already at
 * floor activity; further inhibition has no incremental effect in the model).
 */
const PHENOCONVERSION_TRIGGER_STRENGTHS: Set<InteractionStrength> = new Set(['strong']);

// ─── Detection Function ───────────────────────────────────────────────────────

/**
 * Detect phenoconversion events in a drug regimen.
 *
 * For each victim drug, examine every metabolic pathway with meaningful fm.
 * If the patient's PGx profile indicates reduced-function phenotype on that
 * pathway AND a strong inhibitor is co-prescribed on that pathway, emit a
 * phenoconversion alert for the victim.
 *
 * @param victim        Victim drug being evaluated
 * @param perpetrators  All drugs in the regimen (including victim)
 * @param pgxProfile    Resolved patient PGx phenotype assignments
 * @returns             Array of phenoconversion alerts (may be empty)
 */
export function detectPhenoconversion(
  victim: DrugCard,
  perpetrators: DrugCard[],
  pgxProfile: PGxProfile
): PhenoconversionAlert[] {
  const alerts: PhenoconversionAlert[] = [];

  for (const [pathway, fm] of Object.entries(victim.fm)) {
    // Skip trivial fm contributions
    if (fm === undefined || fm < 0.10) continue;

    const pathwayKey = pathway as CYPIsoform;

    // Check if pathway is a CYP enzyme with a PGx entry
    const genotypicPhenotype = pgxProfile[pathwayKey as keyof PGxProfile];
    if (!genotypicPhenotype) continue;

    // Only susceptible phenotypes trigger phenoconversion
    if (!SUSCEPTIBLE_PHENOTYPES.has(genotypicPhenotype)) continue;

    // Find strong inhibitors on this pathway from other drugs
    const strongInhibitors = perpetrators
      .filter(p => p.id !== victim.id)
      .flatMap(perp =>
        perp.pathwayModifiers
          .filter(
            mod =>
              mod.pathway === pathwayKey &&
              mod.role === 'inhibitor' &&
              PHENOCONVERSION_TRIGGER_STRENGTHS.has(mod.strength)
          )
          .map(mod => ({ drug: perp, strength: mod.strength }))
      );

    if (strongInhibitors.length === 0) continue;

    // Emit one alert per strong inhibitor found
    for (const inhibitor of strongInhibitors) {
      const isGenotypicPM = genotypicPhenotype === 'poor_metabolizer';

      alerts.push({
        victimId: victim.id,
        victimDisplayName: victim.displayName,
        pathway: pathwayKey,
        genotypicPhenotype,
        functionalPhenotype: 'poor_metabolizer',
        perpetratorId: inhibitor.drug.id,
        perpetratorDisplayName: inhibitor.drug.displayName,
        perpetratorStrength: inhibitor.strength,
        mechanismNote: isGenotypicPM
          ? `Strong ${pathwayKey} inhibitor present (${inhibitor.drug.displayName}). ` +
            `Genotypic phenotype: Poor Metabolizer. Pharmacologic inhibition is additive ` +
            `on an already non-functional pathway. Marked exposure increase expected.`
          : `Strong ${pathwayKey} inhibitor present (${inhibitor.drug.displayName}). ` +
            `Genotypic phenotype: Intermediate Metabolizer. ` +
            `Functional phenotype converted to: Poor Metabolizer. ` +
            `Marked exposure increase expected.`,
      });
    }
  }

  return alerts;
}
