import { useEffect, useState } from 'react';
import type { ExposureResult, SeverityTier } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { CollapsibleSection } from '../shared/CollapsibleSection';
import { ExposureBar } from '../charts/ExposureBar';
import { ENGINE_TIER_TO_EXPOSURE_TIER, EXPOSURE_TIER_STYLES } from '../charts/tierStyles';
import { maxSeverity } from '../../engine/pk/severity';

interface Props {
  results: ExposureResult[];
}

// ── Management consideration text by tier ────────────────────────────────────

const MANAGEMENT_CONSIDERATION: Record<SeverityTier, string> = {
  critical:
    'Management Consideration: Alternative agent may be warranted under current exposure parameters.',
  high:
    'Management Consideration: Alternative agent may be warranted under current exposure parameters.',
  moderate:
    'Management Consideration: Dose evaluation may be appropriate under current modeled exposure parameters.',
  mild:
    'Management Consideration: Enhanced monitoring consistent with current modeled exposure shift may be appropriate.',
  minimal: '',
};

// ── Interpretation text by overall tier ──────────────────────────────────────

const INTERPRETATION_TEXT: Record<SeverityTier, string> = {
  critical:
    'Modeled exposure substantially exceeds baseline equivalence under current parameters. ' +
    'This reflects pharmacokinetic amplification consistent with regimen structure and patient inputs. ' +
    'Evaluate regimen strategy and dose planning in context of clinical objectives.',
  high:
    'Modeled exposure substantially exceeds baseline equivalence under current parameters. ' +
    'This reflects pharmacokinetic amplification consistent with regimen structure and patient inputs. ' +
    'Evaluate regimen strategy and dose planning in context of clinical objectives.',
  moderate:
    'Modeled exposure exceeds baseline equivalence under current parameters. ' +
    'This reflects pharmacokinetic modification consistent with regimen composition. ' +
    'Dose planning and monitoring parameters warrant evaluation in clinical context.',
  mild:
    'Modeled exposure reflects moderate deviation from baseline equivalence. ' +
    'Pharmacokinetic interaction is mechanistically identified but remains within monitored range. ' +
    'Periodic reassessment consistent with clinical objectives.',
  minimal:
    'Modeled exposure is consistent with near-baseline equivalence under current regimen parameters. ' +
    'No substantial pharmacokinetic amplification identified at current modeling inputs.',
};

// ── Block 3: Exposure Shift Comparison ──────────────────────────────────────

function ExposureShiftComparison({ results }: { results: ExposureResult[] }) {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), 50);
    return () => clearTimeout(timer);
  }, []);

  const hasCapped = results.some(r => Math.round(r.aucRatio * 100) > 200);

  return (
    <div style={{
      marginBottom: '16px',
      padding: '14px 16px',
      background: 'var(--surface-card)',
      border: '1px solid var(--border-subtle)',
      borderRadius: '8px',
    }}>
      <div style={{
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '0.07em',
        textTransform: 'uppercase',
        color: 'var(--text-muted)',
        marginBottom: '4px',
      }}>
        Exposure Shift Comparison
      </div>
      <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '12px' }}>
        Baseline implicitly 100%. Bars represent modeled exposure only.
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {results.map(r => {
          const pct = Math.round(r.aucRatio * 100);
          const barWidth = Math.min(100, (Math.max(0, pct) / 200) * 100);
          const exposureTier = ENGINE_TIER_TO_EXPOSURE_TIER[r.severityTier];
          const colors = EXPOSURE_TIER_STYLES[exposureTier];
          const isCapped = pct > 200;

          return (
            <div
              key={r.drugId}
              role="listitem"
              aria-label={`${r.displayName}: ${pct}% modeled exposure`}
              style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
            >
              <span style={{
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                width: '110px',
                flexShrink: 0,
              }}>
                {r.displayName}
              </span>

              <div style={{
                flex: 1,
                height: '8px',
                background: 'var(--surface-overlay)',
                borderRadius: '4px',
                overflow: 'hidden',
              }}>
                <div style={{
                  width: animated ? `${barWidth}%` : '0%',
                  height: '100%',
                  background: colors.bar,
                  borderRadius: '4px',
                  transition: 'width 500ms ease-out',
                }} />
              </div>

              <span style={{
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                color: colors.text,
                fontWeight: 700,
                width: '52px',
                flexShrink: 0,
                textAlign: 'right',
              }}>
                {pct}%{isCapped ? '*' : ''}
              </span>
            </div>
          );
        })}
      </div>

      {/* Single scale caption — shown once */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', paddingLeft: '120px', paddingRight: '62px' }}>
        <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>0%</span>
        <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>Visual scale capped at 200%.</span>
        <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>200%</span>
      </div>

      {hasCapped && (
        <p style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '4px', paddingLeft: '120px' }}>
          * Actual modeled value exceeds 200% — bar is visually capped.
        </p>
      )}
    </div>
  );
}

// ── Block 4: Individual drug card ────────────────────────────────────────────

function ExposureCard({ result }: { result: ExposureResult }) {
  const modeledExposurePct = Math.round(result.aucRatio * 100);
  const managementNote = MANAGEMENT_CONSIDERATION[result.severityTier];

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
              Entered Dose: {result.inputDose} {result.inputUnit ?? 'mg'}
            </span>
          )}
        </div>
        {/* Shift Tier badge */}
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginBottom: '3px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Shift Tier
          </div>
          <SeverityBadge tier={result.severityTier} />
        </div>
      </div>

      {/* Key metrics — Block 4 columns */}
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

        {/* Modeled Exposure (was "Exposure Δ") */}
        <div style={{ background: 'var(--surface-raised)', padding: '10px 12px', borderRadius: '7px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
            Modeled Exposure
          </div>
          <div style={{
            fontSize: '20px',
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            color: modeledExposurePct > 100
              ? `var(--tier-${result.severityTier})`
              : modeledExposurePct < 100
                ? 'var(--tier-mild)'
                : 'var(--text-secondary)',
            letterSpacing: '-0.02em',
          }}>
            {modeledExposurePct}%
          </div>
        </div>

        {/* Effective Dose (was "Dose Equiv.") */}
        <div style={{ background: 'var(--surface-raised)', padding: '10px 12px', borderRadius: '7px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
            Effective Dose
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

      {/* Block 2: Exposure Visualization (ExposureBar per drug) */}
      <ExposureBar
        baseline={100}
        modeled={modeledExposurePct}
        tier={ENGINE_TIER_TO_EXPOSURE_TIER[result.severityTier]}
      />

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

      {/* Management Consideration */}
      {managementNote && (
        <div style={{
          marginTop: '10px',
          padding: '8px 12px',
          background: `var(--tier-${result.severityTier}-bg)`,
          border: `1px solid var(--tier-${result.severityTier}-border)`,
          borderRadius: '6px',
        }}>
          <p style={{ fontSize: '11px', color: `var(--tier-${result.severityTier})`, lineHeight: 1.5 }}>
            {managementNote}
          </p>
        </div>
      )}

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

// ── Block 5: Exposure Shift Interpretation ───────────────────────────────────

function ExposureShiftInterpretation({ tier }: { tier: SeverityTier }) {
  return (
    <div style={{
      marginTop: '4px',
      padding: '12px 14px',
      background: 'var(--surface-raised)',
      borderRadius: '7px',
      borderLeft: `3px solid var(--tier-${tier})`,
    }}>
      <div style={{
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '0.07em',
        textTransform: 'uppercase',
        color: 'var(--text-muted)',
        marginBottom: '6px',
      }}>
        Exposure Shift Interpretation
      </div>
      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
        {INTERPRETATION_TEXT[tier]}
      </p>
    </div>
  );
}

// ── Main Panel ────────────────────────────────────────────────────────────────

export function ExposurePanel({ results }: Props) {
  if (results.length === 0) return null;

  const overallTier = maxSeverity(results.map(r => r.severityTier));

  return (
    <CollapsibleSection
      title="Medication-Level Exposure Shifts"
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
      <div>
        <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '16px' }}>
          Modeled exposures reflect mechanism-derived pathway analysis relative to unadjusted baseline.
          Effective dose estimates (≈) are PK-modeled comparatives. These are not therapeutic recommendations.
        </p>

        {/* Block 3: Exposure Shift Comparison — shown when multiple drugs */}
        {results.length > 1 && (
          <ExposureShiftComparison results={results} />
        )}

        {/* Block 2 + 4: Per-drug visualization and metrics */}
        {results.map(r => (
          <ExposureCard key={r.drugId} result={r} />
        ))}

        {/* Block 5: Interpretation */}
        <ExposureShiftInterpretation tier={overallTier} />
      </div>
    </CollapsibleSection>
  );
}
