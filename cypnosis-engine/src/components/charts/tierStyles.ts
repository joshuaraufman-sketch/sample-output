/**
 * CYPnosis — ExposureBar Tier Style System
 *
 * Defines the five-level ExposureTier vocabulary used by the
 * ExposureBar / ExposureComparison components.
 *
 * Intentionally separate from the engine's SeverityTier so the
 * visual component owns its own color contract.
 *
 * Color choices:
 *   none     → teal-400   (clinically insignificant)
 *   minimal  → green-400  (small change, within expected variability)
 *   mild     → amber-400  (moderate change, monitor)
 *   moderate → orange-400 (significant change, consider adjustment)
 *   severe   → red-400    (major change, action required)
 *
 * All foreground colors pass WCAG AA on var(--surface-card) (#1c2128).
 */

export type ExposureTier = 'none' | 'minimal' | 'mild' | 'moderate' | 'severe';

export interface TierStyle {
  /** Bar fill color */
  bar: string;
  /** Numeric label text color */
  text: string;
  /** Border / ring color */
  border: string;
  /** Subtle translucent background */
  bg: string;
  /** Human-readable tier label */
  label: string;
}

export const EXPOSURE_TIER_STYLES: Record<ExposureTier, TierStyle> = {
  none: {
    bar:    'var(--exp-none-bar)',           // teal — theme-aware
    text:   'var(--exp-none-text)',
    border: '#0d9488',                       // teal-600
    bg:     'rgba(45, 212, 191, 0.08)',
    label:  'None',
  },
  minimal: {
    bar:    'var(--exp-minimal-bar)',        // green — theme-aware
    text:   'var(--exp-minimal-text)',
    border: '#16a34a',                       // green-600
    bg:     'rgba(74, 222, 128, 0.08)',
    label:  'Minimal',
  },
  mild: {
    bar:    'var(--exp-mild-bar)',           // amber — theme-aware
    text:   'var(--exp-mild-text)',
    border: '#d97706',                       // amber-600
    bg:     'rgba(251, 191, 36, 0.08)',
    label:  'Mild',
  },
  moderate: {
    bar:    'var(--exp-moderate-bar)',       // orange — theme-aware
    text:   'var(--exp-moderate-text)',
    border: '#ea580c',                       // orange-600
    bg:     'rgba(249, 115, 22, 0.08)',
    label:  'Moderate',
  },
  severe: {
    bar:    'var(--exp-severe-bar)',         // red — theme-aware
    text:   'var(--exp-severe-text)',
    border: '#dc2626',                       // red-600
    bg:     'rgba(248, 113, 113, 0.08)',
    label:  'Severe',
  },
};

/**
 * Bridge: convert the engine's SeverityTier to ExposureTier.
 *
 * Engine tiers span a wider range than the visual component needs,
 * so we collapse high → moderate and critical → severe.
 */
import type { SeverityTier } from '../../engine/types';

export const ENGINE_TIER_TO_EXPOSURE_TIER: Record<SeverityTier, ExposureTier> = {
  minimal:  'none',
  mild:     'minimal',
  moderate: 'mild',
  high:     'moderate',
  critical: 'severe',
};
