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

  // Maximum modeled exposure across all drugs (AUC ratio × 100)
  const maxModeledPct = result.exposure.length > 0
    ? Math.max(...result.exposure.map(e => Math.round(e.aucRatio * 100)))
    : 100;

  const tierLabelCapitalized =
    overallTier.charAt(0).toUpperCase() + overallTier.slice(1);

  return (
    <div style={{
      background: 'var(--surface-raised)',
      borderBottom: '1px solid var(--border-default)',
      padding: '20px 24px',
    }}>
      {/* ── Block 1: Primary Exposure Shift Summary ──────────────────────── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        gap: '24px',
        alignItems: 'flex-start',
        marginBottom: '16px',
      }}>
        {/* Left — Primary Exposure Shift Tier */}
        <div>
          <div style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '6px',
          }}>
            Primary Exposure Shift Tier
          </div>
          <div style={{ marginBottom: '6px' }}>
            <SeverityBadge tier={overallTier} size="lg" />
          </div>
          <div style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: `var(--tier-${overallTier})`,
          }}>
            {tierLabelCapitalized} Exposure Shift
          </div>
        </div>

        {/* Center — Maximum Modeled Exposure (largest numeric element) */}
        <div style={{ textAlign: 'center', minWidth: '120px' }}>
          <div style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '6px',
          }}>
            Maximum Modeled Exposure
          </div>
          <div style={{
            fontSize: '40px',
            fontWeight: 800,
            fontFamily: 'var(--font-mono)',
            color: `var(--tier-${overallTier})`,
            letterSpacing: '-0.04em',
            lineHeight: 1,
          }}>
            {maxModeledPct}%
          </div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
            of baseline
          </div>
        </div>

        {/* Right — Drugs Modeled + regimen list */}
        <div style={{ textAlign: 'right' }}>
          <div style={{
            fontSize: '10px',
            fontWeight: 700,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '6px',
          }}>
            Drugs Modeled
          </div>
          <div style={{
            fontSize: '28px',
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-primary)',
            letterSpacing: '-0.03em',
            lineHeight: 1,
            marginBottom: '6px',
          }}>
            {result.drugs.length}
          </div>
          <div style={{
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            lineHeight: 1.3,
          }}>
            {drugNames}
          </div>
        </div>
      </div>

      {/* ── Sub-model tier summary ────────────────────────────────────────── */}
      <div style={{
        display: 'flex',
        gap: '8px',
        flexWrap: 'wrap',
        paddingTop: '12px',
        borderTop: '1px solid var(--border-subtle)',
      }}>
        {[
          { label: 'Exposure Shift', tier: maxSeverity(result.exposure.map(e => e.severityTier)) },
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

      {/* ── Guardrail errors ─────────────────────────────────────────────── */}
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
