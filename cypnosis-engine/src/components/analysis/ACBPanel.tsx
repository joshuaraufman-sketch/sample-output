import type { ACBResult } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { CollapsibleSection } from '../shared/CollapsibleSection';

interface Props {
  result: ACBResult;
}


export function ACBPanel({ result }: Props) {
  return (
    <CollapsibleSection
      title="Cumulative Anticholinergic Load"
      defaultOpen={result.severityTier !== 'minimal'}
      badge={<SeverityBadge tier={result.severityTier} size="sm" />}
    >
      {/* Main metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '16px' }}>
        <div style={{
          background: 'var(--surface-card)',
          border: `1px solid var(--tier-${result.severityTier}-border)`,
          borderRadius: '8px',
          padding: '14px 16px',
        }}>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '5px' }}>
            Cumulative Load
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, fontFamily: 'var(--font-mono)', color: `var(--tier-${result.severityTier})`, letterSpacing: '-0.04em' }}>
            {result.cumulativeLoad}
          </div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>ACB units</div>
        </div>

        <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '14px 16px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '5px' }}>
            Peripheral
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
            {result.peripheralBurden}
          </div>
        </div>

        <div style={{ background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '14px 16px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '5px' }}>
            Central
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
            {result.centralBurden}
          </div>
        </div>
      </div>

      {/* Interpretation */}
      <div style={{
        padding: '10px 14px',
        background: 'var(--surface-raised)',
        borderRadius: '7px',
        borderLeft: `3px solid var(--tier-${result.severityTier})`,
        marginBottom: '14px',
      }}>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {result.interpretationBand}
        </p>
      </div>

      {/* Contributors */}
      {result.contributors.length > 0 && (
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
            Anticholinergic Contributors
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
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

                {/* ACB score pills */}
                <span style={{
                  padding: '3px 10px',
                  borderRadius: '100px',
                  fontSize: '12px',
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                  background: c.acbScore >= 3 ? 'rgba(248,81,73,0.12)' : c.acbScore >= 2 ? 'rgba(210,153,34,0.12)' : 'rgba(56,139,253,0.1)',
                  color: c.acbScore >= 3 ? 'var(--tier-high)' : c.acbScore >= 2 ? 'var(--tier-moderate)' : 'var(--tier-mild)',
                  border: `1px solid ${c.acbScore >= 3 ? 'rgba(248,81,73,0.3)' : c.acbScore >= 2 ? 'rgba(210,153,34,0.3)' : 'rgba(56,139,253,0.2)'}`,
                }}>
                  ACB {c.acbScore}
                </span>

                {c.centralEffect && (
                  <span style={{ fontSize: '10px', color: 'var(--tier-moderate)', background: 'rgba(210,153,34,0.08)', padding: '2px 6px', borderRadius: '4px' }}>
                    Central
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {result.contributors.length === 0 && (
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', padding: '16px' }}>
          No anticholinergic burden identified in this regimen.
        </p>
      )}

      {/* Disclaimer */}
      <div style={{ marginTop: '12px', padding: '8px 12px', background: 'var(--surface-raised)', borderRadius: '5px' }}>
        <p style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Cumulative Anticholinergic Load uses ACB (Anticholinergic Cognitive Burden) scale.
          This reflects aggregate muscarinic receptor burden — not predicted cognitive or peripheral outcomes.
        </p>
      </div>
    </CollapsibleSection>
  );
}
