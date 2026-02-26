/**
 * CYPnosis — Drug-Level Exposure Impact: Default Expansion Logic
 *
 * Determines which DrugImpactCards auto-expand on initial render or
 * when a new model computation result arrives.
 *
 * Expansion rules (deterministic):
 *   1. Single drug → always expand.
 *   2. ≥ 8 total drugs → maxExpanded = 2; otherwise maxExpanded = 3.
 *   3. Severe drugs fill slots first (sorted by modeledExposurePercent DESC).
 *   4. Moderate drugs fill remaining slots.
 *   5. Mild and Minimal → always collapsed.
 *   6. None → grouped separately, never expanded as cards.
 *   7. If nothing qualifies after rules 3–4 → expand highest-exposure drug.
 */

import type { ExposureTier } from '../components/charts/tierStyles';
import type { DefaultCardExpansion } from './defaultSettings';

// ── Shared type used by DrugImpactCard and DrugImpactSection ────────────────

export interface DrugResult {
  /** Stable identifier — matches ExposureResult.drugId */
  id: string;
  /** Human-readable drug name */
  name: string;
  /** Exposure shift tier from the visual tier system */
  shiftTier: ExposureTier;
  /** Modeled AUC exposure as a percentage of baseline (e.g. 226 = 226% of baseline) */
  modeledExposurePercent: number;
  /** Entered dose, if provided (mg) */
  prescribedDose?: number;
  /** PK-modeled dose equivalent (≈ mg) */
  effectiveDoseEquivalent?: number;
  /** Pathway-derived mechanistic contributor strings */
  mechanisticContributors: string[];
  /** Display names of perpetrator drugs affecting this drug's clearance */
  affectedBy?: string[];
  /** Management consideration text (prefix already stripped for card footer) */
  managementConsideration: string;
}

// ── Auto-expansion utility ───────────────────────────────────────────────────

export function computeDefaultExpansion(drugs: DrugResult[]): Set<string> {
  // "none" tier drugs are grouped separately — excluded from expansion
  const expandable = drugs.filter(d => d.shiftTier !== 'none');

  // Edge: single drug always expanded (regardless of tier)
  if (drugs.length === 1) return new Set([drugs[0].id]);

  // Edge: single non-none drug always expanded
  if (expandable.length === 1) return new Set([expandable[0].id]);

  const maxExpanded = drugs.length >= 8 ? 2 : 3;

  /** Return drugs of a given tier sorted by modeled exposure descending */
  const byTier = (tier: ExposureTier): DrugResult[] =>
    expandable
      .filter(d => d.shiftTier === tier)
      .sort((a, b) => b.modeledExposurePercent - a.modeledExposurePercent);

  const severe   = byTier('severe');
  const moderate = byTier('moderate');

  const expanded: string[] = [];

  // Rule 3: Severe fills first
  for (const drug of severe) {
    if (expanded.length >= maxExpanded) break;
    expanded.push(drug.id);
  }

  // Rule 4: Moderate fills remaining slots
  for (const drug of moderate) {
    if (expanded.length >= maxExpanded) break;
    expanded.push(drug.id);
  }

  // Rule 7: Fallback — expand highest-exposure non-none drug
  if (expanded.length === 0 && expandable.length > 0) {
    const highest = [...expandable].sort(
      (a, b) => b.modeledExposurePercent - a.modeledExposurePercent
    )[0];
    expanded.push(highest.id);
  }

  return new Set(expanded);
}

// ── Settings-driven expansion preference ─────────────────────────────────────

/**
 * Compute expanded IDs according to a user-selected expansion preference,
 * bypassing the intelligent tier-based default logic.
 *
 * Called by DrugImpactSection when settings.defaultCardExpansion is set.
 */
export function applyExpansionPreference(
  drugs: DrugResult[],
  preference: DefaultCardExpansion
): Set<string> {
  const expandable = drugs.filter(d => d.shiftTier !== 'none');

  switch (preference) {
    case 'collapseAll':
      return new Set<string>();

    case 'severeOnly':
      return new Set(
        expandable
          .filter(d => d.shiftTier === 'severe')
          .map(d => d.id)
      );

    case 'severeAndModerate':
      return new Set(
        expandable
          .filter(d => d.shiftTier === 'severe' || d.shiftTier === 'moderate')
          .map(d => d.id)
      );

    case 'topThree':
      return new Set(
        [...expandable]
          .sort((a, b) => b.modeledExposurePercent - a.modeledExposurePercent)
          .slice(0, 3)
          .map(d => d.id)
      );
  }
}
