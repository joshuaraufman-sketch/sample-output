import type { AnalysisResult } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { maxSeverity } from '../../engine/pk/severity';
import { ExposureHeader } from '../results/ExposureHeader';

interface Props {
  result: AnalysisResult;
}

// Tooltip descriptions for burden metric badges
const BURDEN_TOOLTIPS: Record<string, string> = {
  'Exposure Shift':
    'Medication-level PK exposure shift: highest AUC ratio across all modeled drugs relative to unadjusted baseline.',
  'Complexity':
    'Regimen interaction complexity index (0–100): pathway overlap, stacking depth, and polypharmacy burden.',
  'STRiC':
    'Serotonin Toxicity Risk in Context: composite score from SERT inhibition, MAOI leverage, 5-HT2A burden, and synaptic release.',
  'QT Potential':
    'QT prolongation potential: regimen-level risk from known/probable/conditional QT-risk drugs and patient modifiers.',
  'ACB Load':
    'Anticholinergic Cognitive Burden: cumulative muscarinic load with central and peripheral anticholinergic effects.',
};

export function SummaryHeader({ result }: Props) {
  const overallTier = maxSeverity([
    ...result.exposure.map(e => e.severityTier),
    result.complexity.overallTier,
    result.stric.severityTier,
    result.qt.patientModifiedTier ?? result.qt.regimenQTPotential,
    result.acb.severityTier,
  ]);

  const drugNames = result.drugs
    .map(d => result.exposure.find(e => e.drugId === d.drugId)?.displayName ?? d.drugId)
    .join(' · ');

  const maxModeledPct =
    result.exposure.length > 0
      ? Math.max(...result.exposure.map(e => Math.round(e.aucRatio * 100)))
      : 100;

  return (
    <div
      style={{
        background: 'var(--surface-raised)',
        borderBottom: '1px solid var(--border-default)',
        padding: '20px 24px',
      }}
    >
      {/* ── Unified Exposure Header ───────────────────────────────────────── */}
      <ExposureHeader
        overallTier={overallTier}
        maxModeledPct={maxModeledPct}
        drugCount={result.drugs.length}
        drugNames={drugNames}
      />

      {/* ── Modeled Burden Metrics ────────────────────────────────────────── */}
      <div
        style={{
          marginTop: '14px',
          padding: '10px 14px',
          background: 'var(--surface-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '8px',
        }}
      >
        <div
          style={{
            fontSize: '9px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '8px',
            opacity: 0.8,
          }}
        >
          Modeled Burden Metrics
        </div>
        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
          {[
            {
              label: 'Exposure Shift',
              tier: maxSeverity(result.exposure.map(e => e.severityTier)),
            },
            { label: 'Complexity',   tier: result.complexity.overallTier },
            { label: 'STRiC',        tier: result.stric.severityTier },
            { label: 'QT Potential', tier: result.qt.regimenQTPotential },
            { label: 'ACB Load',     tier: result.acb.severityTier },
          ].map(item => (
            <div
              key={item.label}
              title={BURDEN_TOOLTIPS[item.label]}
              style={{
                padding: '3px 8px',
                background: 'var(--surface-overlay)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'default',
                minWidth: '96px',
                justifyContent: 'space-between',
              }}
            >
              <span
                style={{
                  fontSize: '9px',
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                }}
              >
                {item.label}
              </span>
              <SeverityBadge tier={item.tier} size="sm" showDot={false} />
            </div>
          ))}
        </div>
      </div>

      {/* ── Guardrail errors ─────────────────────────────────────────────── */}
      {result.guardrailErrors.length > 0 && (
        <div
          style={{
            marginTop: '12px',
            padding: '8px 12px',
            background: 'rgba(248, 81, 73, 0.08)',
            border: '1px solid rgba(248, 81, 73, 0.3)',
            borderRadius: '6px',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--tier-high)',
              marginBottom: '4px',
            }}
          >
            Engine Guardrail Errors
          </div>
          {result.guardrailErrors.map((e, i) => (
            <p
              key={i}
              style={{
                fontSize: '11px',
                color: 'var(--text-secondary)',
                fontFamily: 'var(--font-mono)',
                lineHeight: 1.4,
              }}
            >
              {e}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
