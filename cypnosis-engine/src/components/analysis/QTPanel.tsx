import type { QTResult } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { CollapsibleSection } from '../shared/CollapsibleSection';

interface Props {
  result: QTResult;
}

export function QTPanel({ result }: Props) {
  const hasPatientModifiers = result.patientModifiers.length > 0;

  return (
    <CollapsibleSection
      title="QT Prolongation Potential"
      defaultOpen={result.regimenQTPotential !== 'minimal'}
      badge={<SeverityBadge tier={result.patientModifiedTier ?? result.regimenQTPotential} size="sm" />}
    >
      {/* Primary metric */}
      <div style={{ display: 'grid', gridTemplateColumns: hasPatientModifiers ? '1fr 1fr' : '1fr', gap: '12px', marginBottom: '16px' }}>
        <div style={{
          background: 'var(--surface-card)',
          border: `1px solid var(--tier-${result.regimenQTPotential}-border)`,
          borderRadius: '8px',
          padding: '14px 16px',
        }}>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '6px' }}>
            QT Prolongation Potential
          </div>
          <div style={{ marginBottom: '8px' }}>
            <SeverityBadge tier={result.regimenQTPotential} size="lg" />
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Burden score: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{result.totalBurden}</span>/100
          </div>
        </div>

        {hasPatientModifiers && result.patientModifiedTier && (
          <div style={{
            background: 'var(--surface-card)',
            border: `1px solid var(--tier-${result.patientModifiedTier}-border)`,
            borderRadius: '8px',
            padding: '14px 16px',
          }}>
            <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '6px' }}>
              QT Potential — Patient-Specific
            </div>
            <div style={{ marginBottom: '8px' }}>
              <SeverityBadge tier={result.patientModifiedTier} size="lg" />
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              With patient modifiers applied
            </div>
          </div>
        )}
      </div>

      {/* Interpretation */}
      <div style={{
        padding: '10px 14px',
        background: 'var(--surface-raised)',
        borderRadius: '7px',
        borderLeft: `3px solid var(--tier-${result.regimenQTPotential})`,
        marginBottom: '14px',
      }}>
        <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {result.interpretationNote}
        </p>
      </div>

      {/* Contributors */}
      {result.contributors.length > 0 && (
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
            QT-Active Agents
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '12px' }}>
            {result.contributors.map(c => (
              <div key={c.drugId} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 10px',
                background: 'var(--surface-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
              }}>
                <span style={{ fontSize: '12px', fontWeight: 600, flex: 1 }}>{c.displayName}</span>
                {c.baselineRiskCode && (
                  <span style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '2px 6px',
                    background: c.baselineRiskCode === 'KR' ? 'rgba(248,81,73,0.12)' : 'rgba(210,153,34,0.12)',
                    color: c.baselineRiskCode === 'KR' ? 'var(--tier-high)' : 'var(--tier-moderate)',
                    borderRadius: '4px',
                    border: `1px solid ${c.baselineRiskCode === 'KR' ? 'rgba(248,81,73,0.3)' : 'rgba(210,153,34,0.3)'}`,
                  }}>
                    {c.baselineRiskCode}
                  </span>
                )}
                {c.concentrationDependent && (
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>concentration-dependent</span>
                )}
                <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', minWidth: '30px', textAlign: 'right' }}>
                  {c.pkScaledRisk.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Patient modifiers */}
      {hasPatientModifiers && (
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
            Patient-Specific Vulnerability Amplifiers
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {result.patientModifiers.filter(m => m.applied).map((m, i) => (
              <div key={i} style={{
                padding: '4px 10px',
                background: 'rgba(210, 153, 34, 0.08)',
                border: '1px solid rgba(210, 153, 34, 0.25)',
                borderRadius: '5px',
                fontSize: '11px',
                color: 'var(--tier-moderate)',
                display: 'flex',
                gap: '6px',
              }}>
                {m.factor}
                <span style={{ color: 'var(--text-muted)' }}>+{m.weight}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div style={{ marginTop: '12px', padding: '8px 12px', background: 'var(--surface-raised)', borderRadius: '5px' }}>
        <p style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          QT Prolongation Potential reflects modeled vulnerability based on pharmacological mechanism.
          This is not a prediction of torsades de pointes or arrhythmic events.
          Classification codes: KR = Known QT Prolongation Agent, PR = Possible QT Prolongation Agent, CR = Conditional QT Prolongation Agent.
        </p>
      </div>
    </CollapsibleSection>
  );
}
