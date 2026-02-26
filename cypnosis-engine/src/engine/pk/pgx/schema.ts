/**
 * CYPnosis Engine — PGx v2 Schema
 *
 * Defines the IntrinsicActivityModifiers type used by the clearance
 * reconstruction module. Resolved externally and passed in; the engine
 * layer has no knowledge of genotyping data formats.
 */

import type { MetabolicPathway } from '../../types';

export interface EnzymeActivityEntry {
  /** 0.0 = no activity (PM), 1.0 = normal, >1.0 = ultrarapid */
  activityMultiplier: number;
  /** Optional phenotype label for reporting */
  phenotype?: string;
}

/**
 * Pre-resolved per-pathway PGx activity modifiers.
 * Passed into reconstructClearance; defaults to NEUTRAL_PGX (no effect).
 */
export interface IntrinsicActivityModifiers {
  /** When false, all enzyme entries are ignored (no PGx applied). */
  enabled: boolean;
  enzyme: Partial<Record<MetabolicPathway, EnzymeActivityEntry>>;
}
