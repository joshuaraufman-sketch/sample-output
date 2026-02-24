import type { STRiCResult } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { CollapsibleSection } from '../shared/CollapsibleSection';

interface Props {
  result: STRiCResult;
}

export function STRiCPanel({ result }: Props) {
  return (
    <CollapsibleSection
      title="STRiC — Serotonin Mechanism Model"
      defaultOpen={result.severityTier !== 'minimal'}
      badge={<SeverityBadge tier={result.severityTier} size="sm" />}
    >
      {/* MAOI Banner */}
      {result.maoiPresent && (
        <div style={{
          padding: '10px 14px',
          background: 'rgba(248, 81, 73, 0.08)',
          border: '1px solid rgba(248, 81, 73, 0.3)',
          borderRadius: '7px',
          marginBottom: '14px',
        }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--tier-high)', marginBottom: '3px' }}>
            MAOI-Class Agent Present
          </div>
          <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {result.maoiLeverageApplied
              ? 'MAOI leverage applied to SERT inhibitor stack — serotonergic burden amplified. Concurrent use with serotonergic agents produces substantial serotonergic mechanism burden.'
              : 'MAOI identified. No concurrent SERT inhibitors detected in this regimen.'
            }
          </p>
        </div>
      )}

      {/* Score */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
        <div style={{ textAlign: 'center', minWidth: '80px' }}>
          <div style={{
            fontSize: '40px',
            fontWeight: 800,
            fontFamily: 'var(--font-mono)',
            color: `var(--tier-${result.severityTier})`,
            letterSpacing: '-0.04em',
            lineHeight: 1,
          }}>
            {result.modelDerivedScore}
          </div>
          <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginTop: '4px' }}>
            Model Score
          </div>
        </div>

        {/* Score track */}
        <div style={{ flex: 1 }}>
          <div style={{
            height: '8px',
            background: 'var(--surface-overlay)',
            borderRadius: '4px',
            overflow: 'hidden',
            marginBottom: '4px',
          }}>
            <div style={{
              width: `${result.modelDerivedScore}%`,
              height: '100%',
              background: `linear-gradient(90deg, var(--tier-minimal) 0%, var(--tier-mild) 20%, var(--tier-moderate) 40%, var(--tier-high) 65%, var(--tier-critical) 90%)`,
              borderRadius: '4px',
              transition: 'width 0.5s ease',
            }} />
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {result.mechanismNarrative}
          </div>
        </div>
      </div>

      {/* Contributors */}
      {result.contributors.length > 0 && (
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '8px' }}>
            Mechanism Contributors
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {result.contributors.map(c => (
              <div key={c.drugId} style={{
                display: 'grid',
                gridTemplateColumns: '140px 1fr 1fr 1fr',
                gap: '8px',
                alignItems: 'center',
                padding: '8px 10px',
                background: 'var(--surface-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
              }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{c.displayName}</div>
                  {c.maoi && (
                    <span style={{ fontSize: '9px', color: 'var(--tier-high)', fontWeight: 700, textTransform: 'uppercase' }}>MAOI</span>
                  )}
                </div>

                <div>
                  <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginBottom: '2px' }}>SERT</div>
                  <MiniBar value={c.sertWeight} max={10} color="var(--tier-moderate)" />
                </div>

                <div>
                  <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginBottom: '2px' }}>5-HT2A</div>
                  <MiniBar value={c.receptor5HT2A} max={5} color="var(--tier-high)" />
                </div>

                <div>
                  <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginBottom: '2px' }}>Release</div>
                  <MiniBar value={c.synapticRelease} max={5} color="var(--tier-critical)" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div style={{ marginTop: '12px', padding: '8px 12px', background: 'var(--surface-raised)', borderRadius: '5px' }}>
        <p style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          STRiC Model-Derived Score reflects serotonergic mechanism burden.
          This is not a probability estimate for serotonin syndrome or any clinical outcome.
        </p>
      </div>
    </CollapsibleSection>
  );
}

function MiniBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <div style={{ flex: 1, height: '3px', background: 'var(--surface-overlay)', borderRadius: '2px' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: '2px', opacity: 0.8 }} />
      </div>
      <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', minWidth: '20px' }}>
        {value.toFixed(1)}
      </span>
    </div>
  );
}
