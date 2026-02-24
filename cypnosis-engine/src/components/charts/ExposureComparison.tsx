/**
 * ExposureComparison
 *
 * Renders a stacked list of scenario cards, each containing:
 *   • Scenario label + modeled percentage (colored by tier)
 *   • Tier badge
 *   • An ExposureBar instance
 *
 * Used to compare multiple drug exposure scenarios side-by-side
 * in Step 4 (Model Results).
 *
 * Note: each ExposureBar animates independently on its own mount.
 * Cards are intentionally NOT background-colored by tier — only the
 * bar fill and text use tier color to avoid accessibility issues with
 * full-card tinting.
 */

import type { ExposureTier } from './tierStyles';
import { EXPOSURE_TIER_STYLES } from './tierStyles';
import { ExposureBar } from './ExposureBar';

export type Scenario = {
  /** Human-readable drug or scenario name */
  label: string;
  /** Baseline exposure as a percentage (default 100) */
  baseline?: number;
  /** Modeled exposure as a percentage (e.g. 168) */
  modeled: number;
  /** Clinical severity tier */
  tier: ExposureTier;
};

export type ExposureComparisonProps = {
  scenarios: Scenario[];
};

export function ExposureComparison({ scenarios }: ExposureComparisonProps) {
  if (scenarios.length === 0) return null;

  return (
    <div
      role="list"
      aria-label="Exposure comparison scenarios"
      style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
    >
      {scenarios.map((scenario, index) => (
        <ScenarioCard key={`${scenario.label}-${index}`} scenario={scenario} />
      ))}
    </div>
  );
}

// ─── ScenarioCard ────────────────────────────────────────────────────────────

function ScenarioCard({ scenario }: { scenario: Scenario }) {
  const colors = EXPOSURE_TIER_STYLES[scenario.tier];
  const changePct = scenario.modeled - (scenario.baseline ?? 100);
  const changeSign = changePct >= 0 ? '+' : '';

  return (
    <div
      role="listitem"
      aria-label={`${scenario.label}: ${scenario.modeled}% exposure (${colors.label} tier)`}
      style={{
        background: 'var(--surface-card)',
        border: '1px solid var(--border-default)',
        borderRadius: '10px',
        padding: '16px',
      }}
    >
      {/* ── Card header ──────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '6px',
        }}
      >
        {/* Scenario name */}
        <span
          style={{
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            lineHeight: 1.3,
          }}
        >
          {scenario.label}
        </span>

        {/* Modeled % — right-aligned, tier-colored */}
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div
            style={{
              fontSize: '18px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono)',
              color: colors.text,
              letterSpacing: '-0.02em',
              lineHeight: 1,
            }}
          >
            {scenario.modeled}%
          </div>
          <div
            style={{
              fontSize: '10px',
              color: 'var(--text-muted)',
              marginTop: '2px',
              fontFamily: 'var(--font-mono)',
            }}
          >
            {changeSign}{changePct}% vs baseline
          </div>
        </div>
      </div>

      {/* ── Tier badge ───────────────────────────────────────────── */}
      <TierBadge tier={scenario.tier} />

      {/* ── Bar graph ────────────────────────────────────────────── */}
      <ExposureBar
        baseline={scenario.baseline}
        modeled={scenario.modeled}
        tier={scenario.tier}
      />
    </div>
  );
}

// ─── TierBadge ───────────────────────────────────────────────────────────────

function TierBadge({ tier }: { tier: ExposureTier }) {
  const colors = EXPOSURE_TIER_STYLES[tier];

  return (
    <span
      aria-label={`Severity: ${colors.label}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '2px 8px',
        borderRadius: '4px',
        border: `1px solid ${colors.border}`,
        background: colors.bg,
        color: colors.text,
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
      }}
    >
      {/* Dot — supplementary to text; aria-hidden to avoid redundancy */}
      <span
        aria-hidden="true"
        style={{
          width: '5px',
          height: '5px',
          borderRadius: '50%',
          background: colors.bar,
          flexShrink: 0,
        }}
      />
      {colors.label}
    </span>
  );
}
