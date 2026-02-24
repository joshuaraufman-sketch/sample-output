import type { ExposureResult } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { CollapsibleSection } from '../shared/CollapsibleSection';

interface Props {
  results: ExposureResult[];
}

function AUCBar({ ratio }: { ratio: number }) {
  // Visual bar showing AUC ratio
  // Baseline = 1.0 → positioned at center
  // Max display: 5× (extends right) or 0.2× (extends left)
  const clampedRatio = Math.max(0.1, Math.min(5.0, ratio));
  const centerPct = 50;
  const rangePct = 50;

  let barLeft: number;
  let barWidth: number;
  let barColor: string;

  if (clampedRatio >= 1.0) {
    barLeft = centerPct;
    barWidth = Math.min(rangePct, ((clampedRatio - 1) / 4) * rangePct);
    barColor = ratio >= 4 ? 'var(--tier-critical)' : ratio >= 2 ? 'var(--tier-high)' : ratio >= 1.5 ? 'var(--tier-moderate)' : 'var(--tier-mild)';
  } else {
    const w = Math.min(rangePct, ((1 - clampedRatio) / 0.9) * rangePct);
    barLeft = centerPct - w;
    barWidth = w;
    barColor = ratio < 0.25 ? 'var(--tier-critical)' : ratio < 0.5 ? 'var(--tier-high)' : 'var(--tier-moderate)';
  }

  return (
    <div style={{ position: 'relative', height: '4px', background: 'var(--surface-overlay)', borderRadius: '2px', margin: '8px 0' }}>
      {/* Baseline marker */}
      <div style={{
        position: 'absolute',
        left: '50%',
        top: '-3px',
        bottom: '-3px',
        width: '1px',
        background: 'var(--border-strong)',
      }} />
      {/* Bar */}
      {barWidth > 0 && (
        <div style={{
          position: 'absolute',
          left: `${barLeft}%`,
          width: `${barWidth}%`,
          height: '100%',
          background: barColor,
          borderRadius: '2px',
          opacity: 0.85,
        }} />
      )}
    </div>
  );
}

function ExposureCard({ result }: { result: ExposureResult }) {
  const changePct = result.exposureChangePct;

  return (
    <div style={{
      background: 'var(--surface-card)',
      border: `1px solid var(--tier-${result.severityTier}-border)`,
      borderRadius: '10px',
      padding: '16px',
      marginBottom: '12px',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div>
          <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '3px' }}>
            {result.displayName}
          </h3>
          {result.inputDose && (
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {result.inputDose} {result.inputUnit ?? 'mg'} input
            </span>
          )}
        </div>
        <SeverityBadge tier={result.severityTier} />
      </div>

      {/* Key metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '12px' }}>
        {/* AUC Ratio */}
        <div style={{ background: 'var(--surface-raised)', padding: '10px 12px', borderRadius: '7px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
            AUC Ratio
          </div>
          <div style={{
            fontSize: '20px',
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            color: `var(--tier-${result.severityTier})`,
            letterSpacing: '-0.02em',
          }}>
            {result.aucRatio.toFixed(2)}×
          </div>
        </div>

        {/* Exposure Change */}
        <div style={{ background: 'var(--surface-raised)', padding: '10px 12px', borderRadius: '7px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
            Exposure Δ
          </div>
          <div style={{
            fontSize: '20px',
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            color: changePct > 0 ? 'var(--tier-high)' : changePct < 0 ? 'var(--tier-mild)' : 'var(--text-secondary)',
            letterSpacing: '-0.02em',
          }}>
            {changePct > 0 ? '+' : ''}{changePct.toFixed(0)}%
          </div>
        </div>

        {/* Adjusted Dose Equivalent */}
        <div style={{ background: 'var(--surface-raised)', padding: '10px 12px', borderRadius: '7px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
            Dose Equiv.
          </div>
          <div style={{
            fontSize: '16px',
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-primary)',
            letterSpacing: '-0.02em',
          }}>
            {result.adjustedDoseEquivalent !== undefined
              ? `≈ ${result.adjustedDoseEquivalent} mg`
              : '—'
            }
          </div>
        </div>
      </div>

      {/* AUC Bar */}
      <AUCBar ratio={result.aucRatio} />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: 'var(--text-muted)', marginTop: '2px' }}>
        <span>0.1×</span>
        <span>Baseline (1.0×)</span>
        <span>5×</span>
      </div>

      {/* Mechanism Summary */}
      <div style={{
        marginTop: '12px',
        padding: '10px 12px',
        background: 'var(--surface-raised)',
        borderRadius: '6px',
        borderLeft: `3px solid var(--tier-${result.severityTier})`,
      }}>
        <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '5px' }}>
          Mechanism
        </div>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {result.mechanismSummary}
        </p>
      </div>

      {/* Pathway Breakdown */}
      {result.pathwayContributions.length > 0 && (
        <div style={{ marginTop: '10px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
            Pathway Contributions
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {result.pathwayContributions
              .filter(p => p.fm > 0.01)
              .sort((a, b) => b.fm - a.fm)
              .map(p => (
                <div key={p.pathway} style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '5px 8px',
                  background: 'var(--surface-overlay)',
                  borderRadius: '5px',
                }}>
                  <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--accent)', minWidth: '70px' }}>
                    {p.pathway}
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)', minWidth: '40px' }}>
                    fm {(p.fm * 100).toFixed(0)}%
                  </span>
                  <div style={{
                    flex: 1,
                    height: '3px',
                    background: 'var(--border-default)',
                    borderRadius: '2px',
                    overflow: 'hidden',
                  }}>
                    <div style={{
                      width: `${Math.min(100, p.fm * 100)}%`,
                      height: '100%',
                      background: p.netMultiplier > 1.5 ? 'var(--tier-high)' : p.netMultiplier > 1.1 ? 'var(--tier-moderate)' : p.netMultiplier < 0.8 ? 'var(--tier-mild)' : 'var(--text-muted)',
                    }} />
                  </div>
                  {p.perpetrators.length > 0 && (
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                      {p.perpetrators.map(pp => `${pp.drugId} (${pp.role})`).join(', ')}
                    </span>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Nonlinear PK flag */}
      {result.nonlinearFlag && (
        <div style={{
          marginTop: '10px',
          padding: '10px 12px',
          background: 'rgba(210, 153, 34, 0.08)',
          border: '1px solid rgba(210, 153, 34, 0.25)',
          borderRadius: '6px',
        }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--tier-moderate)', marginBottom: '4px' }}>
            ⚠ {result.nonlinearFlag.flagTitle}
          </div>
          <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}
            dangerouslySetInnerHTML={{ __html: result.nonlinearFlag.flagMessage }} />
        </div>
      )}

      {/* PGx modifier */}
      {result.pgxModifier && (
        <div style={{
          marginTop: '10px',
          padding: '8px 12px',
          background: 'rgba(88, 166, 255, 0.06)',
          border: '1px solid rgba(88, 166, 255, 0.2)',
          borderRadius: '6px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>PGx</span>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            {result.pgxModifier.pathway} {result.pgxModifier.phenotype.replace(/_/g, ' ')} applied
            (activity × {result.pgxModifier.activityMultiplier.toFixed(2)})
          </span>
        </div>
      )}

      {/* Monte Carlo */}
      {result.monteCarlo && (
        <div style={{
          marginTop: '10px',
          padding: '8px 12px',
          background: 'var(--surface-overlay)',
          borderRadius: '6px',
          display: 'flex',
          gap: '16px',
          alignItems: 'center',
        }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Monte Carlo</span>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
            Mean {result.monteCarlo.meanAUCRatio}×
          </span>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
            P5–P95: {result.monteCarlo.p5}–{result.monteCarlo.p95}
          </span>
          <span style={{ fontSize: '10px', color: result.monteCarlo.stabilityValidated ? 'var(--tier-minimal)' : 'var(--tier-high)' }}>
            {result.monteCarlo.stabilityValidated ? '✓ Stable' : '⚠ Unstable'}
          </span>
        </div>
      )}
    </div>
  );
}

export function ExposurePanel({ results }: Props) {
  if (results.length === 0) return null;

  return (
    <CollapsibleSection
      title="Exposure-Equivalent Dose"
      badge={
        <span style={{
          fontSize: '10px',
          background: 'var(--surface-overlay)',
          color: 'var(--text-muted)',
          padding: '2px 6px',
          borderRadius: '4px',
          fontFamily: 'var(--font-mono)',
        }}>
          {results.length} drug{results.length !== 1 ? 's' : ''}
        </span>
      }
    >
      <div style={{ marginBottom: '8px' }}>
        <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '16px' }}>
          Exposure-equivalent doses (≈) are PK-modeled estimates of comparative systemic exposure.
          They reflect mechanism-derived pathway analysis, not therapeutic recommendations.
        </p>
        {results.map(r => (
          <ExposureCard key={r.drugId} result={r} />
        ))}
      </div>
    </CollapsibleSection>
  );
}
