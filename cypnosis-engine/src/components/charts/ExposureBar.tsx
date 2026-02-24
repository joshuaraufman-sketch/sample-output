/**
 * ExposureBar
 *
 * Renders a two-row horizontal bar graph comparing:
 *   • Baseline exposure (always 100%, neutral gray)
 *   • Modeled exposure  (variable %, tier-colored)
 *
 * Scaling:
 *   Max visual scale = 200%.
 *   Values above 200% are visually capped but the true numeric value
 *   is still displayed and flagged with an asterisk.
 *
 * Animation:
 *   The modeled bar animates width 0 → target once on mount (500ms ease-out).
 *   The baseline bar is static (no animation needed for a fixed reference).
 *
 * Accessibility:
 *   - All values shown as text (never color-only)
 *   - ARIA labels on bar elements
 *   - Severe tier adds a diagonal stripe pattern as a secondary visual cue
 */

import { useEffect, useState } from 'react';
import type { ExposureTier } from './tierStyles';
import { EXPOSURE_TIER_STYLES } from './tierStyles';

export type ExposureBarProps = {
  /** Baseline exposure as a percentage. Defaults to 100. */
  baseline?: number;
  /** Modeled exposure as a percentage (e.g. 126 = +26% above baseline). */
  modeled: number;
  /** Clinical severity tier — drives the modeled bar color. */
  tier: ExposureTier;
};

/** Visual ceiling in percent. Values above this are capped in width only. */
const MAX_VISUAL = 200;

/** Convert an exposure percentage to a bar width percentage (0–100). */
function toBarWidth(value: number): number {
  return Math.min(100, (Math.max(0, value) / MAX_VISUAL) * 100);
}

/**
 * Diagonal-stripe background used on the severe tier bar for an
 * additional accessibility cue beyond color.
 */
const STRIPE_OVERLAY: React.CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(45deg, transparent 0px, transparent 5px, rgba(0,0,0,0.18) 5px, rgba(0,0,0,0.18) 9px)',
};

export function ExposureBar({
  baseline = 100,
  modeled,
  tier,
}: ExposureBarProps) {
  const [animated, setAnimated] = useState(false);
  const colors = EXPOSURE_TIER_STYLES[tier];
  const isCapped = modeled > MAX_VISUAL;
  const isSevere = tier === 'severe';

  const baselineBarWidth = toBarWidth(baseline);
  const modeledBarWidth = toBarWidth(modeled);

  // Trigger animation after initial paint so CSS transition fires.
  useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role="region"
      aria-label={`Exposure comparison: baseline ${baseline}%, modeled ${modeled}%`}
      style={{ marginTop: '20px' }}
    >
      {/* Section heading */}
      <div
        style={{
          fontSize: '10px',
          fontWeight: 700,
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          marginBottom: '14px',
        }}
      >
        Exposure Visualization — Current Scenario
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {/* ── Baseline row ──────────────────────────────────────────── */}
        <BarRow
          label="Baseline"
          ariaLabel={`Baseline exposure: ${baseline}%`}
          barWidth={baselineBarWidth}
          barColor="#64748b"              /* slate-500 — always neutral */
          animated={false}               /* reference bar; no animation */
          isSevere={false}
          displayValue={`${baseline}%`}
          valueColor="var(--text-secondary)"
        />

        {/* ── Modeled row ───────────────────────────────────────────── */}
        <BarRow
          label="Modeled"
          ariaLabel={`Modeled exposure: ${modeled}% (${colors.label} tier)`}
          barWidth={modeledBarWidth}
          barColor={colors.bar}
          stripeOverlay={isSevere ? STRIPE_OVERLAY : undefined}
          animated={animated}
          isSevere={isSevere}
          displayValue={`${modeled}%${isCapped ? '*' : ''}`}
          valueColor={colors.text}
          valueBold
        />
      </div>

      {/* ── Scale label ───────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: '6px',
          paddingLeft: '72px',          /* align with bar start */
          paddingRight: '52px',         /* align with bar end */
        }}
      >
        <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>0%</span>
        <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
          Scale: 0 – 200%
        </span>
        <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>200%</span>
      </div>

      {/* ── Cap notice ────────────────────────────────────────────────── */}
      {isCapped && (
        <p
          style={{
            marginTop: '6px',
            paddingLeft: '72px',
            fontSize: '9px',
            color: 'var(--text-muted)',
          }}
        >
          * Visual bar capped at 200% — actual modeled value: {modeled}%
        </p>
      )}
    </div>
  );
}

// ─── Internal BarRow ────────────────────────────────────────────────────────

interface BarRowProps {
  label: string;
  ariaLabel: string;
  barWidth: number;                      /* 0–100 as % of track */
  barColor: string;
  stripeOverlay?: React.CSSProperties;
  animated: boolean;
  isSevere: boolean;
  displayValue: string;
  valueColor: string;
  valueBold?: boolean;
}

function BarRow({
  label,
  ariaLabel,
  barWidth,
  barColor,
  stripeOverlay,
  animated,
  displayValue,
  valueColor,
  valueBold = false,
}: BarRowProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
      }}
    >
      {/* Label */}
      <span
        style={{
          fontSize: '11px',
          color: 'var(--text-muted)',
          width: '62px',
          flexShrink: 0,
          textAlign: 'right',
          userSelect: 'none',
        }}
      >
        {label}
      </span>

      {/* Track */}
      <div
        style={{
          flex: 1,
          height: '10px',
          background: 'var(--surface-overlay)',
          borderRadius: '5px',
          overflow: 'hidden',
        }}
        role="img"
        aria-label={ariaLabel}
      >
        {/* Fill */}
        <div
          style={{
            width: animated ? `${barWidth}%` : '0%',
            height: '100%',
            background: barColor,
            borderRadius: '5px',
            transition: animated ? 'width 500ms ease-out' : 'none',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Stripe overlay (severe only) */}
          {stripeOverlay && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                borderRadius: '5px',
                ...stripeOverlay,
              }}
            />
          )}
        </div>
      </div>

      {/* Numeric value */}
      <span
        style={{
          fontSize: '11px',
          fontFamily: 'var(--font-mono)',
          color: valueColor,
          fontWeight: valueBold ? 700 : 400,
          width: '46px',
          flexShrink: 0,
          textAlign: 'right',
        }}
      >
        {displayValue}
      </span>
    </div>
  );
}
