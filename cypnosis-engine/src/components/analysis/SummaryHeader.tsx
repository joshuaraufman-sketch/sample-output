import type { AnalysisResult } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { maxSeverity } from '../../engine/pk/severity';

interface Props {
  result: AnalysisResult;
}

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

  return (
    <div style={{
      background: 'var(--surface-raised)',
      borderBottom: '1px solid var(--border-default)',
      padding: '16px 24px',
    }}>
      {/* Drug list */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
            Analyzed Regimen
          </div>
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.3 }}>
            {drugNames}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            Overall
          </span>
          <SeverityBadge tier={overallTier} size="lg" />
        </div>
      </div>

      {/* Tier summary row */}
      <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
        {[
          { label: 'PK Exposure', tier: maxSeverity(result.exposure.map(e => e.severityTier)) },
          { label: 'Complexity', tier: result.complexity.overallTier },
          { label: 'STRiC', tier: result.stric.severityTier },
          { label: 'QT Potential', tier: result.qt.regimenQTPotential },
          { label: 'ACB Load', tier: result.acb.severityTier },
        ].map(item => (
          <div key={item.label} style={{
            padding: '5px 10px',
            background: 'var(--surface-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>{item.label}</span>
            <SeverityBadge tier={item.tier} size="sm" showDot={false} />
          </div>
        ))}
      </div>

      {/* Errors / warnings */}
      {result.guardrailErrors.length > 0 && (
        <div style={{
          marginTop: '12px',
          padding: '8px 12px',
          background: 'rgba(248, 81, 73, 0.08)',
          border: '1px solid rgba(248, 81, 73, 0.3)',
          borderRadius: '6px',
        }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--tier-high)', marginBottom: '4px' }}>
            Engine Guardrail Errors
          </div>
          {result.guardrailErrors.map((e, i) => (
            <p key={i} style={{ fontSize: '11px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', lineHeight: 1.4 }}>
              {e}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
