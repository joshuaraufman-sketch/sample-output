/**
 * ExposureHeader
 *
 * Unified three-column summary container for the top of the results pane.
 *
 *  Left   — Primary Regimen Exposure Tier (badge + tier label)
 *  Center — Maximum Modeled Exposure % with directional delta
 *  Right  — Drugs Modeled count + regimen name list
 *
 * Design rules:
 *  - Single cohesive container (dark card, subtle border, rounded-xl)
 *  - Center % is the dominant numeric anchor
 *  - Delta line is green for reduction, tier-color for amplification
 *  - Responsive: stacks to single column below ~520 px (via flexWrap)
 */

import type { SeverityTier } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';

interface Props {
  overallTier: SeverityTier;
  maxModeledPct: number;
  drugCount: number;
  drugNames: string;
}

export function ExposureHeader({ overallTier, maxModeledPct, drugCount, drugNames }: Props) {
  const tierLabel = overallTier.charAt(0).toUpperCase() + overallTier.slice(1);
  const delta = maxModeledPct - 100;

  const deltaLabel =
    delta > 2
      ? `↑ +${delta}% amplification above baseline`
      : delta < -2
      ? `↓ ${delta}% reduction from baseline`
      : '→ Baseline-equivalent exposure';

  // Green for reduction, tier color for amplification, muted for neutral
  const deltaColor =
    delta < -2
      ? '#34d399'
      : delta > 2
      ? `var(--tier-${overallTier})`
      : 'var(--text-muted)';

  return (
    <div
      style={{
        background: 'rgba(15, 23, 42, 0.60)',
        border: '1px solid var(--border-default)',
        borderRadius: '12px',
        padding: '24px',
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        gap: '24px',
        alignItems: 'center',
      }}
    >
      {/* ── Left: Primary Regimen Exposure Tier ───────────────────────── */}
      <div>
        <div
          style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '8px',
          }}
        >
          Primary Regimen Exposure Tier
        </div>
        <div style={{ marginBottom: '6px' }}>
          <SeverityBadge tier={overallTier} size="lg" />
        </div>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: `var(--tier-${overallTier})`,
          }}
        >
          {tierLabel} Exposure
        </div>
      </div>

      {/* ── Center: Maximum Modeled Exposure ──────────────────────────── */}
      <div style={{ textAlign: 'center', minWidth: '140px' }}>
        <div
          style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '8px',
          }}
        >
          Maximum Modeled Exposure
        </div>
        <div
          style={{
            fontSize: '44px',
            fontWeight: 800,
            fontFamily: 'var(--font-mono)',
            color: `var(--tier-${overallTier})`,
            letterSpacing: '-0.04em',
            lineHeight: 1,
          }}
        >
          {maxModeledPct}%
        </div>
        <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '3px' }}>
          of baseline
        </div>
        <div
          style={{
            fontSize: '10px',
            fontWeight: 600,
            color: deltaColor,
            marginTop: '6px',
            letterSpacing: '0.02em',
          }}
        >
          {deltaLabel}
        </div>
      </div>

      {/* ── Right: Drugs Modeled ───────────────────────────────────────── */}
      <div style={{ textAlign: 'right' }}>
        <div
          style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '8px',
          }}
        >
          Drugs Modeled
        </div>
        <div
          style={{
            fontSize: '32px',
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-primary)',
            letterSpacing: '-0.03em',
            lineHeight: 1,
            marginBottom: '6px',
          }}
        >
          {drugCount}
        </div>
        <div
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            lineHeight: 1.4,
          }}
        >
          {drugNames}
        </div>
      </div>
    </div>
  );
}
