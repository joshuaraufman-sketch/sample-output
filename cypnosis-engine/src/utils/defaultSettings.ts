/**
 * CYPnosis — Settings: Types, Defaults, and Display-Tier Classification
 *
 * All types live here so context, panel, and consuming components share
 * a single source of truth without circular dependencies.
 *
 * NOTE: classifyDisplayTier and validateThresholds are display-layer only.
 *       They never touch the PK/PD engine.
 */

import type { ExposureTier } from '../components/charts/tierStyles';

// ── Setting value types ───────────────────────────────────────────────────────

export type ThemeMode            = 'dark' | 'light' | 'system';
export type DensityMode          = 'comfortable' | 'compact' | 'expanded';
export type InterpretationVerbosity = 'concise' | 'standard' | 'detailed';
export type DefaultCardExpansion =
  | 'severeOnly'
  | 'severeAndModerate'
  | 'topThree'
  | 'collapseAll';

export interface TierThresholds {
  /** % change above/below baseline that qualifies as Severe (default 100) */
  severe: number;
  /** % change threshold for Moderate (default 50) */
  moderate: number;
  /** % change threshold for Mild (default 20) */
  mild: number;
  /** % change threshold for Minimal (default 10) */
  minimal: number;
}

export interface ExportOptions {
  includeSummary: boolean;
  includeVisualization: boolean;
  includeComparison: boolean;
  includeMedicationTable: boolean;
  includeDrugImpactCards: boolean;
  includeInterpretation: boolean;
  includeModelDetails: boolean;
  includeAuditLog: boolean;
}

export interface Settings {
  themeMode: ThemeMode;
  densityMode: DensityMode;
  tierThresholds: TierThresholds;
  interpretationVerbosity: InterpretationVerbosity;
  defaultCardExpansion: DefaultCardExpansion;
  exportOptions: ExportOptions;
}

// ── Defaults ──────────────────────────────────────────────────────────────────

export const DEFAULT_SETTINGS: Settings = {
  themeMode:   'dark',
  densityMode: 'comfortable',

  tierThresholds: {
    severe:   100,
    moderate:  50,
    mild:      20,
    minimal:   10,
  },

  interpretationVerbosity: 'standard',
  defaultCardExpansion:    'severeAndModerate',

  exportOptions: {
    includeSummary:          true,
    includeVisualization:    true,
    includeComparison:       true,
    includeMedicationTable:  true,
    includeDrugImpactCards:  true,
    includeInterpretation:   true,
    includeModelDetails:     false,
    includeAuditLog:         false,
  },
};

// ── Display-layer tier classification ────────────────────────────────────────

/**
 * Classify an exposure change percentage into an ExposureTier using
 * user-configurable thresholds.  The absolute value is used so both
 * inhibition (increase) and induction (decrease) are treated symmetrically.
 *
 * This is DISPLAY-ONLY — the engine's SeverityTier is never modified.
 *
 * @param exposureChangePct  (aucRatio - 1) × 100.  e.g. 100 means +100% above baseline.
 * @param t                  User-configured thresholds.
 */
export function classifyDisplayTier(
  exposureChangePct: number,
  t: TierThresholds
): ExposureTier {
  const abs = Math.abs(exposureChangePct);
  if (abs >= t.severe)   return 'severe';
  if (abs >= t.moderate) return 'moderate';
  if (abs >= t.mild)     return 'mild';
  if (abs >= t.minimal)  return 'minimal';
  return 'none';
}

// ── Threshold validation ──────────────────────────────────────────────────────

/**
 * Returns an error string if the threshold set is invalid, or null if valid.
 * Rules:
 *   - All values ≥ 0
 *   - severe > moderate > mild > minimal (strictly descending)
 */
export function validateThresholds(t: TierThresholds): string | null {
  if (t.severe < 0 || t.moderate < 0 || t.mild < 0 || t.minimal < 0) {
    return 'All threshold values must be ≥ 0.';
  }
  if (!(t.severe > t.moderate)) {
    return 'Severe threshold must be greater than Moderate.';
  }
  if (!(t.moderate > t.mild)) {
    return 'Moderate threshold must be greater than Mild.';
  }
  if (!(t.mild > t.minimal)) {
    return 'Mild threshold must be greater than Minimal.';
  }
  return null;
}

// ── Density CSS custom property maps ─────────────────────────────────────────

export const DENSITY_CSS_VARS: Record<DensityMode, Record<string, string>> = {
  comfortable: {
    '--density-section-gap': '12px',
    '--density-card-p':      '20px',
    '--density-row-gap':     '8px',
  },
  compact: {
    '--density-section-gap': '6px',
    '--density-card-p':      '12px',
    '--density-row-gap':     '4px',
  },
  expanded: {
    '--density-section-gap': '20px',
    '--density-card-p':      '28px',
    '--density-row-gap':     '12px',
  },
};

export const STORAGE_KEY = 'cypnosis_settings';
