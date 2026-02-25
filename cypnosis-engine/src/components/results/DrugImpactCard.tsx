/**
 * DrugImpactCard
 *
 * A collapsible card representing one drug's modeled exposure shift.
 *
 * Collapsed: single-row summary (drug name, Medication Exposure Tier badge, modeled %).
 * Expanded:  header metrics, two-column body (Exposure Summary |
 *            Mechanistic Contributors), footer Management Consideration.
 *
 * Design rules:
 *   - Neutral surface background — no full-card tier tinting
 *   - 2px left border in tier color for visual hierarchy
 *   - Tier color used only for the numeric exposure value and tier badge
 *   - Exposure % is the dominant metric; AUC ratio shown as secondary microtext
 *   - Effective dose elevated to "Exposure-Equivalent Dose" with tooltip
 *   - Chevron rotates on expand (200ms transition)
 *   - ARIA attributes for screen reader accessibility
 *   - Numeric values always displayed as text (not color-only)
 */

import type { DrugResult } from '../../utils/computeDefaultExpansion';
import { EXPOSURE_TIER_STYLES } from '../charts/tierStyles';

interface Props {
  drug: DrugResult;
  isExpanded: boolean;
  onToggle: () => void;
}

export function DrugImpactCard({ drug, isExpanded, onToggle }: Props) {
  const colors = EXPOSURE_TIER_STYLES[drug.shiftTier];
  const tierLabel =
    drug.shiftTier.charAt(0).toUpperCase() + drug.shiftTier.slice(1);
  const pct = drug.modeledExposurePercent;
  const delta = pct - 100;
  // AUC ratio derived from modeled exposure percent
  const aucRatio = (pct / 100).toFixed(2);

  const direction =
    delta > 0
      ? `↑ Exposure increase — inhibition-dominant (+${delta}%)`
      : delta < 0
      ? `↓ Exposure decrease — induction-dominant (${delta}%)`
      : '→ Baseline-equivalent exposure';

  return (
    <div
      style={{
        background: 'var(--surface-card)',
        borderRadius: '12px',
        borderLeft: `2px solid ${colors.bar}`,
        overflow: 'hidden',
      }}
    >
      {/* ── Toggle button — collapsed + expanded header ──────────────── */}
      <button
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-label={`${drug.name} — ${tierLabel} Medication Exposure Tier, ${pct}% of baseline. ${isExpanded ? 'Collapse' : 'Expand'} details.`}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 18px',
          gap: '12px',
          background: 'none',
          border: 'none',
          borderBottom: isExpanded ? '1px solid var(--border-subtle)' : 'none',
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => {
          (e.currentTarget as HTMLButtonElement).style.background =
            'var(--surface-overlay)';
        }}
        onMouseLeave={e => {
          (e.currentTarget as HTMLButtonElement).style.background = 'none';
        }}
      >
        {/* Left: chevron + name + Medication Exposure Tier badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            flex: 1,
            minWidth: 0,
          }}
        >
          {/* Chevron */}
          <span
            aria-hidden="true"
            style={{
              color: 'var(--text-muted)',
              fontSize: '12px',
              flexShrink: 0,
              transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)',
              transition: 'transform 0.2s',
            }}
          >
            ▾
          </span>

          {/* Drug name */}
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {drug.name}
          </span>

          {/* Medication Exposure Tier badge */}
          <span
            aria-label={`${tierLabel} Medication Exposure Tier`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '2px 7px',
              borderRadius: '4px',
              border: `1px solid ${colors.border}`,
              background: colors.bg,
              color: colors.text,
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            <span aria-hidden="true">■</span>
            {tierLabel} · Med. Exposure Tier
          </span>
        </div>

        {/* Right: modeled % */}
        <span
          style={{
            fontSize: '13px',
            fontFamily: 'var(--font-mono)',
            color: colors.text,
            fontWeight: 700,
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {pct}% of baseline
        </span>
      </button>

      {/* ── Expanded body ─────────────────────────────────────────────── */}
      {isExpanded && (
        <div style={{ padding: '20px' }}>
          {/* Metric header row */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '16px',
              marginBottom: '16px',
              flexWrap: 'wrap',
            }}
          >
            {/* Modeled Exposure — dominant metric */}
            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: '3px',
                }}
              >
                Modeled Exposure
              </div>
              {/* Primary: large % */}
              <div
                style={{
                  fontSize: '36px',
                  fontWeight: 800,
                  fontFamily: 'var(--font-mono)',
                  color: colors.text,
                  letterSpacing: '-0.04em',
                  lineHeight: 1,
                }}
              >
                {pct}%
              </div>
              <div
                style={{
                  fontSize: '10px',
                  color: 'var(--text-muted)',
                  marginTop: '3px',
                }}
              >
                of baseline
              </div>
              {/* Secondary: AUC ratio microtext */}
              <div
                style={{
                  fontSize: '10px',
                  color: 'var(--text-muted)',
                  marginTop: '4px',
                  fontFamily: 'var(--font-mono)',
                }}
                title="AUC ratio: modeled area under the concentration-time curve relative to unadjusted baseline (1.00× = no change)"
              >
                AUC ratio {aucRatio}×
              </div>
            </div>

            {/* Exposure-Equivalent Dose (elevated) */}
            {drug.effectiveDoseEquivalent !== undefined && (
              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: 'var(--text-muted)',
                    marginBottom: '3px',
                  }}
                  title="Exposure-equivalent dose: the baseline dose that would produce equivalent systemic exposure to the entered dose under current interactions. Modeled estimate — not a prescribing recommendation."
                >
                  Exposure-Equivalent Dose
                </div>
                <div
                  style={{
                    fontSize: '28px',
                    fontWeight: 700,
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text-primary)',
                    letterSpacing: '-0.03em',
                    lineHeight: 1,
                  }}
                >
                  ≈ {drug.effectiveDoseEquivalent} mg
                </div>
              </div>
            )}
          </div>

          {/* Divider */}
          <div
            style={{
              borderTop: '1px solid var(--border-default)',
              marginBottom: '16px',
            }}
          />

          {/* Two-column body */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '16px',
              marginBottom: '14px',
            }}
          >
            {/* Left: Exposure Summary */}
            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: '10px',
                }}
              >
                Exposure Summary
              </div>

              {drug.prescribedDose !== undefined && (
                <div style={{ marginBottom: '10px' }}>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>
                    Prescribed Dose
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {drug.prescribedDose} mg
                  </div>
                </div>
              )}

              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>
                  Modeled amplification
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 600,
                    color: colors.text,
                  }}
                >
                  {delta > 0 ? '+' : ''}{delta}% vs baseline
                </div>
              </div>

              <div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>
                  Direction
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {direction}
                </div>
              </div>
            </div>

            {/* Right: Mechanistic Contributors */}
            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: '10px',
                }}
              >
                Mechanistic Contributors
              </div>

              <ul
                style={{
                  listStyle: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                  marginBottom: drug.affectedBy ? '10px' : 0,
                }}
              >
                {drug.mechanisticContributors.map((c, i) => (
                  <li
                    key={i}
                    style={{
                      display: 'flex',
                      gap: '6px',
                      fontSize: '11px',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.45,
                    }}
                  >
                    <span aria-hidden="true" style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
                      ·
                    </span>
                    {c}
                  </li>
                ))}
              </ul>

              {drug.affectedBy && drug.affectedBy.length > 0 && (
                <div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>
                    Affected by:
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    {drug.affectedBy.join(', ')}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer: Management Consideration */}
          {drug.managementConsideration && (
            <>
              <div style={{ borderTop: '1px solid var(--border-subtle)', marginBottom: '12px' }} />
              <div>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: 'var(--text-muted)',
                    marginBottom: '4px',
                  }}
                >
                  Management Consideration
                </div>
                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {drug.managementConsideration}
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
