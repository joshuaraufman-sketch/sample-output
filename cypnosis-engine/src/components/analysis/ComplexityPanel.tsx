import type { ComplexityResult } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { CollapsibleSection } from '../shared/CollapsibleSection';

interface Props {
  result: ComplexityResult;
}

function ScoreBar({ score }: { score: number }) {
  const segments: Array<{ label: string; start: number; end: number; color: string }> = [
    { label: 'Minimal', start: 0, end: 10, color: 'var(--tier-minimal)' },
    { label: 'Mild', start: 10, end: 25, color: 'var(--tier-mild)' },
    { label: 'Moderate', start: 25, end: 45, color: 'var(--tier-moderate)' },
    { label: 'High', start: 45, end: 70, color: 'var(--tier-high)' },
    { label: 'Critical', start: 70, end: 100, color: 'var(--tier-critical)' },
  ];

  return (
    <div style={{ marginBottom: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)' }}>
          Complexity Score
        </span>
        <span style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
          {score}
          <span style={{ fontSize: '14px', color: 'var(--text-muted)', marginLeft: '2px' }}>/100</span>
        </span>
      </div>

      {/* Segmented track */}
      <div style={{ display: 'flex', height: '8px', borderRadius: '4px', overflow: 'hidden', gap: '1px', background: 'var(--surface-overlay)' }}>
        {segments.map(seg => {
          const width = seg.end - seg.start;
          const fill = Math.max(0, Math.min(width, score - seg.start));
          return (
            <div key={seg.label} style={{ flex: width, position: 'relative', background: 'var(--surface-overlay)' }}>
              <div style={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: `${(fill / width) * 100}%`,
                background: seg.color,
                opacity: 0.8,
                transition: 'width 0.5s ease',
              }} />
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
        {segments.map(seg => (
          <span key={seg.label} style={{ fontSize: '9px', color: 'var(--text-muted)' }}>{seg.label}</span>
        ))}
      </div>
    </div>
  );
}

export function ComplexityPanel({ result }: Props) {
  return (
    <CollapsibleSection
      title="Interaction Complexity Index"
      badge={<SeverityBadge tier={result.overallTier} size="sm" />}
    >
      <ScoreBar score={result.score} />

      {/* Metric Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '8px',
        marginBottom: '16px',
      }}>
        {[
          { label: 'Interaction Edges', value: result.meaningfulEdges, note: 'meaningful' },
          { label: 'Unique Pathways', value: result.uniquePathways, note: 'involved' },
          { label: 'Stacking Depth', value: result.stackingDepth, note: 'max perpetrators' },
          { label: 'Conflicts', value: result.conflictCount, note: 'ind.–inhib. conflicts' },
          { label: 'High-fm Victims', value: result.highFmVictimCount, note: 'fm > 70%' },
          { label: 'Overall Tier', value: <SeverityBadge tier={result.overallTier} size="sm" />, note: '' },
        ].map((m, i) => (
          <div key={i} style={{
            background: 'var(--surface-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '7px',
            padding: '10px 12px',
          }}>
            <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '5px' }}>
              {m.label}
            </div>
            <div style={{ fontSize: typeof m.value === 'number' ? '20px' : 'inherit', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              {m.value}
            </div>
            {m.note && <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '2px' }}>{m.note}</div>}
          </div>
        ))}
      </div>

      {/* Interpretation */}
      <div style={{
        padding: '10px 14px',
        background: 'var(--surface-raised)',
        borderRadius: '7px',
        borderLeft: `3px solid var(--tier-${result.overallTier})`,
        marginBottom: '12px',
      }}>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          {result.interpretationBand}
        </p>
      </div>

      {/* Structural Notes */}
      {result.structuralNotes.length > 0 && (
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
            Structural Notes
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {result.structuralNotes.map((note, i) => (
              <div key={i} style={{
                padding: '7px 10px',
                background: 'var(--surface-overlay)',
                borderRadius: '5px',
                fontSize: '11px',
                color: 'var(--text-secondary)',
                display: 'flex',
                gap: '8px',
                alignItems: 'flex-start',
              }}>
                <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>·</span>
                {note}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edge Map */}
      {result.edges.length > 0 && (
        <div style={{ marginTop: '12px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
            Interaction Map
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', maxHeight: '200px', overflow: 'auto' }}>
            {result.edges.map((edge, i) => (
              <div key={i} style={{
                display: 'flex',
                gap: '6px',
                alignItems: 'center',
                padding: '5px 8px',
                background: 'var(--surface-overlay)',
                borderRadius: '4px',
                fontSize: '11px',
              }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600, minWidth: '100px' }}>{edge.perpetratorId}</span>
                <span style={{ color: edge.mechanism === 'inhibition' ? 'var(--tier-high)' : 'var(--tier-mild)', fontSize: '10px' }}>
                  {edge.mechanism === 'inhibition' ? '⊗' : '↑'} {edge.strength}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>→</span>
                <span style={{ color: 'var(--text-secondary)' }}>{edge.victimId}</span>
                <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', fontSize: '10px' }}>via {edge.pathway}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </CollapsibleSection>
  );
}
