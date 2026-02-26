/**
 * CYPnosis Engine — Severity Tier Classification
 *
 * Maps AUC ratios to severity tiers.
 * Language reflects exposure changes, NOT clinical outcomes.
 */

import type { SeverityTier } from '../types';

/**
 * Classify AUC ratio into a severity tier.
 *
 * Thresholds:
 *   < 1.25   → Minimal  (< 25% change)
 *   1.25–1.5 → Mild     (25–50% change)
 *   1.5–2.0  → Moderate (50–100% change)
 *   2.0–4.0  → High     (100–300% change)
 *   > 4.0    → Critical (> 300% change)
 *
 * Also handles decreases (induction):
 *   > 0.8    → Minimal
 *   0.67–0.8 → Mild
 *   0.5–0.67 → Moderate
 *   0.25–0.5 → High
 *   < 0.25   → Critical
 */
export function classifyAUCRatio(aucRatio: number): SeverityTier {
  // Increases (inhibition-dominant)
  if (aucRatio >= 4.0) return 'critical';
  if (aucRatio >= 2.0) return 'high';
  if (aucRatio >= 1.5) return 'moderate';
  if (aucRatio >= 1.25) return 'mild';

  // Decreases (induction-dominant)
  if (aucRatio < 0.25) return 'critical';
  if (aucRatio < 0.5) return 'high';
  if (aucRatio < 0.67) return 'moderate';
  if (aucRatio < 0.8) return 'mild';

  // Near-baseline
  return 'minimal';
}

export const SEVERITY_COLORS: Record<SeverityTier, string> = {
  minimal:  '#64748b',
  mild:     '#2563eb',
  moderate: '#d97706',
  high:     '#dc2626',
  critical: '#7c2d12',
};

export const SEVERITY_LABELS: Record<SeverityTier, string> = {
  minimal:  'Minimal',
  mild:     'Mild',
  moderate: 'Moderate',
  high:     'High',
  critical: 'Critical',
};

export const SEVERITY_ORDER: Record<SeverityTier, number> = {
  minimal:  0,
  mild:     1,
  moderate: 2,
  high:     3,
  critical: 4,
};

export function maxSeverity(tiers: SeverityTier[]): SeverityTier {
  if (tiers.length === 0) return 'minimal';
  return tiers.reduce((max, tier) =>
    SEVERITY_ORDER[tier] > SEVERITY_ORDER[max] ? tier : max
  );
}

/**
 * Generate mechanism summary text for a drug's exposure result.
 * Describes WHAT drove the change — not predicting outcomes.
 */
export function generateMechanismSummary(
  _drugId: string,
  aucRatio: number,
  pathwayContributions: Array<{
    pathway: string;
    fm: number;
    netMultiplier: number;
    perpetrators: Array<{ drugId: string; role: string; strength: string }>;
  }>,
  conflicts: string[]
): string {
  const changePct = Math.round((aucRatio - 1) * 100);
  const direction = aucRatio > 1 ? 'increase' : 'decrease';
  const tier = classifyAUCRatio(aucRatio);

  if (tier === 'minimal' && Math.abs(changePct) < 10) {
    return `No meaningful pharmacokinetic interaction identified at modeled pathway level.`;
  }

  const drivingPathways = pathwayContributions
    .filter(p => Math.abs(p.netMultiplier - 1.0) > 0.1)
    .sort((a, b) => Math.abs(b.netMultiplier - 1) - Math.abs(a.netMultiplier - 1));

  const parts: string[] = [];

  if (drivingPathways.length > 0) {
    const primary = drivingPathways[0];
    const perpetratorNames = primary.perpetrators.map(p => p.drugId).join(', ');
    const role = primary.perpetrators[0]?.role ?? 'modifier';
    parts.push(
      `${primary.pathway} ${role} (${perpetratorNames}) drives ≈${Math.abs(changePct)}% exposure ${direction} via ${(primary.fm * 100).toFixed(0)}% metabolic contribution.`
    );

    if (drivingPathways.length > 1) {
      const secondary = drivingPathways[1];
      const secNames = secondary.perpetrators.map(p => p.drugId).join(', ');
      parts.push(
        `Secondary: ${secondary.pathway} involvement (fm ${(secondary.fm * 100).toFixed(0)}%) via ${secNames}.`
      );
    }
  }

  if (conflicts.length > 0) {
    parts.push(`Induction–inhibition conflict detected on shared pathways.`);
  }

  return parts.join(' ') || `Modeled exposure ${direction} of ≈${Math.abs(changePct)}% via multi-pathway mechanism.`;
}
