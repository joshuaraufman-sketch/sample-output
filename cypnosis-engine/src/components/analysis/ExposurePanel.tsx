import { useEffect, useState } from 'react';
import type { ExposureResult, SeverityTier } from '../../engine/types';
import { SeverityBadge } from '../shared/SeverityBadge';
import { CollapsibleSection } from '../shared/CollapsibleSection';
import { ExposureBar } from '../charts/ExposureBar';
import { ENGINE_TIER_TO_EXPOSURE_TIER, EXPOSURE_TIER_STYLES } from '../charts/tierStyles';
import { maxSeverity } from '../../engine/pk/severity';
import { type DrugResult } from '../../utils/computeDefaultExpansion';
import { DrugImpactSection } from '../results/DrugImpactSection';
import { DoseComparisonExport, type DoseComparisonEntry } from '../results/DoseComparisonExport';
import { useSettings } from '../../context/SettingsContext';
import { classifyDisplayTier } from '../../utils/defaultSettings';
import type { InterpretationVerbosity, TierThresholds } from '../../utils/defaultSettings';

interface Props {
  results: ExposureResult[];
}

// ── Management consideration text by engine tier ─────────────────────────────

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

// ── Interpretation text by verbosity × tier ───────────────────────────────────

const INTERPRETATION_TEXT: Record<InterpretationVerbosity, Record<SeverityTier, string>> = {
  concise: {
    critical: 'Modeled exposure substantially exceeds baseline. Evaluate regimen strategy.',
    high:     'Modeled exposure substantially exceeds baseline. Evaluate regimen strategy.',
    moderate: 'Modeled exposure exceeds baseline. Dose planning warrants evaluation.',
    mild:     'Moderate exposure deviation identified. Monitor as clinically indicated.',
    minimal:  'Near-baseline exposure. No substantial amplification identified.',
  },

  standard: {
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
  },

  detailed: {
    critical:
      'Modeled exposure substantially exceeds baseline equivalence under current parameters. ' +
      'This reflects extensive pharmacokinetic amplification consistent with regimen structure and patient-specific inputs. ' +
      'The degree of amplification suggests multi-pathway perpetration with high fractional metabolic contribution at the dominant clearance pathways. ' +
      'Evaluate regimen strategy comprehensively; consider dose restructuring and enhanced monitoring in the context of clinical objectives and patient-specific vulnerability factors.',
    high:
      'Modeled exposure substantially exceeds baseline equivalence under current parameters. ' +
      'This reflects significant pharmacokinetic amplification consistent with regimen composition and identified perpetrator interactions. ' +
      'The observed amplification is mechanistically driven by high-impact inhibition or metabolic displacement at key clearance pathways. ' +
      'Evaluate regimen strategy and dose planning systematically in the context of clinical objectives and monitoring capacity.',
    moderate:
      'Modeled exposure exceeds baseline equivalence under current parameters. ' +
      'This reflects pharmacokinetic modification consistent with regimen composition and pathway contributions. ' +
      'The observed amplification is mechanistically explained by inhibitory or inductive interactions at the identified pathways, with fractional metabolic contribution determining magnitude. ' +
      'Dose planning and monitoring parameters warrant systematic evaluation in the clinical context; patient-specific factors may further modulate actual exposure.',
    mild:
      'Modeled exposure reflects moderate deviation from baseline equivalence under current regimen parameters. ' +
      'A pharmacokinetic interaction has been mechanistically identified at the specified pathway level, though the magnitude remains within a range that is typically manageable through standard monitoring protocols. ' +
      'Periodic reassessment consistent with clinical objectives and patient-specific factors is appropriate; consider trajectory if additional interacting agents are introduced.',
    minimal:
      'Modeled exposure is consistent with near-baseline equivalence under current regimen parameters. ' +
      'No substantial pharmacokinetic amplification has been identified at the current modeling inputs. ' +
      'This reflects a mechanistically low-interaction regimen at the pathway level modeled, attributable to low fractional metabolic contribution, weak perpetrator interactions, or both. ' +
      'Clinical context should always guide individualized assessment regardless of modeled exposure level.',
  },
};

// ── Map ExposureResult[] → DrugResult[] ──────────────────────────────────────

const MANAGEMENT_PREFIX = 'Management Consideration: ';

function mapToDrugResults(
  results: ExposureResult[],
  displayNameById: Record<string, string>,
  tierThresholds: TierThresholds
): DrugResult[] {
  return results.map(r => {
    const exposureTier = classifyDisplayTier((r.aucRatio - 1) * 100, tierThresholds);
    const modeledPct = Math.round(r.aucRatio * 100);

    // Mechanistic contributor strings from pathway breakdown
    let contributors: string[] = r.pathwayContributions
      .filter(p => p.fm > 0.05 && p.perpetrators.length > 0)
      .sort((a, b) => b.fm - a.fm)
      .slice(0, 5)
      .map(p => {
        const role = p.perpetrators[0]?.role ?? 'modifier';
        const names = p.perpetrators
          .map(pp => displayNameById[pp.drugId] ?? pp.drugId)
          .join(', ');
        return `${p.pathway} ${role} via ${names} (fm ${(p.fm * 100).toFixed(0)}%)`;
      });

    // Fallback: pathway-only strings if no perpetrators
    if (contributors.length === 0) {
      contributors = r.pathwayContributions
        .filter(p => p.fm > 0.05)
        .sort((a, b) => b.fm - a.fm)
        .slice(0, 4)
        .map(p => `${p.pathway} (fm ${(p.fm * 100).toFixed(0)}%)`);
    }

    // Final fallback: mechanism summary sentence
    if (contributors.length === 0) {
      contributors = [r.mechanismSummary];
    }

    // Perpetrator display names (drugs that affect this drug's clearance)
    const perpetratorNames = new Set<string>();
    r.pathwayContributions.forEach(p =>
      p.perpetrators.forEach(pp =>
        perpetratorNames.add(displayNameById[pp.drugId] ?? pp.drugId)
      )
    );
    const affectedBy =
      perpetratorNames.size > 0 ? [...perpetratorNames] : undefined;

    // Strip prefix — card footer labels "Management Consideration" separately
    const rawNote = MANAGEMENT_CONSIDERATION[r.severityTier];
    const managementConsideration = rawNote.startsWith(MANAGEMENT_PREFIX)
      ? rawNote.slice(MANAGEMENT_PREFIX.length)
      : rawNote;

    return {
      id: r.drugId,
      name: r.displayName,
      shiftTier: exposureTier,
      modeledExposurePercent: modeledPct,
      prescribedDose: r.inputDose,
      effectiveDoseEquivalent: r.adjustedDoseEquivalent,
      mechanisticContributors: contributors,
      affectedBy,
      managementConsideration,
    };
  });
}

// ── Map ExposureResult[] → DoseComparisonEntry[] ─────────────────────────────
// Only includes drugs where the user entered a dose AND a dose-equivalent was computed.
// Does not recompute any values — formats already-calculated engine output only.

function mapToDoseComparisonEntries(results: ExposureResult[]): DoseComparisonEntry[] {
  return results
    .filter(r => r.inputDose !== undefined && r.adjustedDoseEquivalent !== undefined)
    .map(r => ({
      name: r.displayName,
      prescribedDose: r.inputDose!,
      exposureEquivalentDose: r.adjustedDoseEquivalent!,
      aucRatio: r.aucRatio,
      percentChange: r.exposureChangePct,
    }));
}

// ── Block 3: Exposure Shift Comparison ───────────────────────────────────────

function ExposureShiftComparison({ results, tierThresholds }: { results: ExposureResult[]; tierThresholds: TierThresholds }) {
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
          const exposureTier = classifyDisplayTier((r.aucRatio - 1) * 100, tierThresholds);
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

      {/* Single scale caption */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', paddingLeft: '120px', paddingRight: '62px' }}>
        <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>0%</span>
        <span
          title="Visualization scale: 0–200%. Bars with values exceeding 200% are capped at the visual boundary; the true numeric value is shown in the label."
          style={{ fontSize: '9px', color: 'var(--text-muted)', cursor: 'help' }}
        >
          ⓘ
        </span>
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

// ── Block 4: Individual drug card ─────────────────────────────────────────────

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
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginBottom: '3px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Medication Exposure Tier
          </div>
          <SeverityBadge tier={result.severityTier} />
        </div>
      </div>

      {/* Key metrics: Modeled Exposure (dominant) | Exposure-Equivalent Dose */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
        {/* Exposure % — dominant; AUC ratio as secondary microtext */}
        <div style={{ background: 'var(--surface-raised)', padding: '10px 12px', borderRadius: '7px' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
            Modeled Exposure
          </div>
          <div style={{
            fontSize: '28px',
            fontWeight: 800,
            fontFamily: 'var(--font-mono)',
            color: modeledExposurePct > 100
              ? `var(--tier-${result.severityTier})`
              : modeledExposurePct < 100
                ? 'var(--tier-mild)'
                : 'var(--text-secondary)',
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}>
            {modeledExposurePct}%
          </div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '3px' }}>
            of baseline
          </div>
          {/* AUC ratio — secondary microtext */}
          <div
            style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px', fontFamily: 'var(--font-mono)' }}
            title="AUC ratio: modeled area under the concentration-time curve relative to unadjusted baseline (1.00× = no change)"
          >
            AUC ratio {result.aucRatio.toFixed(2)}×
          </div>
        </div>

        {/* Exposure-Equivalent Dose */}
        <div style={{ background: 'var(--surface-raised)', padding: '10px 12px', borderRadius: '7px' }}>
          <div
            style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}
            title="Exposure-equivalent dose: the baseline dose that would produce equivalent systemic exposure to the entered dose under current interactions. Modeled estimate — not a prescribing recommendation."
          >
            Exposure-Equivalent Dose
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1 }}>
            {result.adjustedDoseEquivalent !== undefined ? `≈ ${result.adjustedDoseEquivalent} mg` : '—'}
          </div>
        </div>
      </div>

      {/* Block 2: Exposure Visualization */}
      <ExposureBar
        baseline={100}
        modeled={modeledExposurePct}
        tier={ENGINE_TIER_TO_EXPOSURE_TIER[result.severityTier]}
      />

      {/* Mechanism */}
      <div style={{ marginTop: '12px', padding: '10px 12px', background: 'var(--surface-raised)', borderRadius: '6px', borderLeft: `3px solid var(--tier-${result.severityTier})` }}>
        <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
          Mechanism
        </div>
        <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {result.mechanismSummary
            .split(/\.\s+/)
            .map(s => s.trim().replace(/\.$/, ''))
            .filter(Boolean)
            .map((sentence, i) => (
              <li
                key={i}
                style={{ display: 'flex', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}
              >
                <span aria-hidden="true" style={{ color: 'var(--text-muted)', flexShrink: 0 }}>·</span>
                {sentence}
              </li>
            ))}
        </ul>
      </div>

      {/* Management Consideration */}
      {managementNote && (
        <div style={{ marginTop: '10px', padding: '8px 12px', background: `var(--tier-${result.severityTier}-bg)`, border: `1px solid var(--tier-${result.severityTier}-border)`, borderRadius: '6px' }}>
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
                <div key={p.pathway} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 8px', background: 'var(--surface-overlay)', borderRadius: '5px' }}>
                  {/* Pathway name — fixed left width */}
                  <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--accent)', width: '70px', flexShrink: 0 }}>{p.pathway}</span>
                  {/* Mini bar — flex fill */}
                  <div style={{ flex: 1, height: '3px', background: 'var(--border-default)', borderRadius: '2px', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, p.fm * 100)}%`, height: '100%', background: p.netMultiplier > 1.5 ? 'var(--tier-high)' : p.netMultiplier > 1.1 ? 'var(--tier-moderate)' : p.netMultiplier < 0.8 ? 'var(--tier-mild)' : 'var(--text-muted)' }} />
                  </div>
                  {/* fm % — right-aligned fixed width */}
                  <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', width: '36px', flexShrink: 0, textAlign: 'right' }}>
                    {(p.fm * 100).toFixed(0)}%
                  </span>
                  {/* Perpetrator microtext — right-aligned */}
                  {p.perpetrators.length > 0 && (
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', flexShrink: 0, maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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
        <div style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(210, 153, 34, 0.08)', border: '1px solid rgba(210, 153, 34, 0.25)', borderRadius: '6px' }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--tier-moderate)', marginBottom: '4px' }}>⚠ {result.nonlinearFlag.flagTitle}</div>
          <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}
            dangerouslySetInnerHTML={{ __html: result.nonlinearFlag.flagMessage }} />
        </div>
      )}

      {/* PGx modifier */}
      {result.pgxModifier && (
        <div style={{ marginTop: '10px', padding: '8px 12px', background: 'rgba(88, 166, 255, 0.06)', border: '1px solid rgba(88, 166, 255, 0.2)', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--accent)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>PGx</span>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            {result.pgxModifier.pathway} {result.pgxModifier.phenotype.replace(/_/g, ' ')} applied
            (activity × {result.pgxModifier.activityMultiplier.toFixed(2)})
          </span>
        </div>
      )}

      {/* Phenoconversion alerts */}
      {result.phenoconversionAlerts && result.phenoconversionAlerts.length > 0 && (
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {result.phenoconversionAlerts.map((alert, i) => (
            <div
              key={i}
              style={{
                padding: '10px 12px',
                background: 'rgba(248, 81, 73, 0.07)',
                border: '1px solid rgba(248, 81, 73, 0.28)',
                borderRadius: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '5px' }}>
                <span style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  color: 'var(--tier-high)',
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                }}>
                  Phenoconversion Alert
                </span>
                <span style={{
                  fontSize: '9px',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--tier-high)',
                  background: 'rgba(248, 81, 73, 0.1)',
                  border: '1px solid rgba(248, 81, 73, 0.2)',
                  borderRadius: '3px',
                  padding: '1px 5px',
                }}>
                  {alert.pathway}
                </span>
              </div>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0 }}>
                {alert.mechanismNote}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Smoking intrinsic modifier */}
      {result.smokingModifier && result.smokingModifier.affectedPathways.length > 0 && (
        <div style={{ marginTop: '10px', padding: '8px 12px', background: 'rgba(210, 153, 34, 0.07)', border: '1px solid rgba(210, 153, 34, 0.22)', borderRadius: '6px', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--tier-moderate)', letterSpacing: '0.05em', textTransform: 'uppercase', flexShrink: 0, marginTop: '1px' }}>
            Smoking
          </span>
          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Exposure-equivalent shift due to smoking applied — PAH-mediated induction at{' '}
            {result.smokingModifier.affectedPathways
              .map(p => `${p.pathway} (×${p.multiplier.toFixed(2)})`)
              .join(', ')}.
            {' '}Does not apply to nicotine replacement therapy.
          </span>
        </div>
      )}

      {/* Monte Carlo */}
      {result.monteCarlo && (
        <div style={{ marginTop: '10px', padding: '8px 12px', background: 'var(--surface-overlay)', borderRadius: '6px', display: 'flex', gap: '16px', alignItems: 'center' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Monte Carlo</span>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>Mean {result.monteCarlo.meanAUCRatio}×</span>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>P5–P95: {result.monteCarlo.p5}–{result.monteCarlo.p95}</span>
          <span style={{ fontSize: '10px', color: result.monteCarlo.stabilityValidated ? 'var(--tier-minimal)' : 'var(--tier-high)' }}>
            {result.monteCarlo.stabilityValidated ? '✓ Stable' : '⚠ Unstable'}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Block 5: Exposure Shift Interpretation ────────────────────────────────────

function ExposureShiftInterpretation({ tier, verbosity }: { tier: SeverityTier; verbosity: InterpretationVerbosity }) {
  return (
    <div style={{ marginTop: '4px', padding: '12px 14px', background: 'var(--surface-raised)', borderRadius: '7px', borderLeft: `3px solid var(--tier-${tier})` }}>
      <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '6px' }}>
        Exposure Shift Interpretation
      </div>
      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
        {INTERPRETATION_TEXT[verbosity][tier]}
      </p>
    </div>
  );
}

// ── Main Panel ────────────────────────────────────────────────────────────────

export function ExposurePanel({ results }: Props) {
  const { settings } = useSettings();

  if (results.length === 0) return null;

  const overallTier = maxSeverity(results.map(r => r.severityTier));

  // Build displayName lookup for perpetrator name resolution in DrugImpactSection
  const displayNameById: Record<string, string> = Object.fromEntries(
    results.map(r => [r.drugId, r.displayName])
  );

  const drugResults = mapToDrugResults(results, displayNameById, settings.tierThresholds);
  const doseComparisonEntries = mapToDoseComparisonEntries(results);

  // Stable key per result set — changes on new computation, stable during user toggles
  const computationKey = results
    .map(r => `${r.drugId}:${r.aucRatio.toFixed(4)}`)
    .join('|');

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

        {/* Block 3: Exposure Shift Comparison — multi-drug only */}
        {results.length > 1 && (
          <ExposureShiftComparison results={results} tierThresholds={settings.tierThresholds} />
        )}

        {/* Blocks 2 + 4: Per-drug visualization and metrics */}
        {results.map(r => (
          <ExposureCard key={r.drugId} result={r} />
        ))}

        {/* Drug-Level Exposure Impact — intelligent collapsible cards */}
        <DrugImpactSection
          drugs={drugResults}
          computationKey={computationKey}
          expansionPreference={settings.defaultCardExpansion}
        />

        {/* Dose Comparison for Chart Documentation — export utility, UI layer only */}
        {doseComparisonEntries.length > 0 && (
          <DoseComparisonExport entries={doseComparisonEntries} />
        )}

        {/* Block 5: Exposure Shift Interpretation */}
        <ExposureShiftInterpretation tier={overallTier} verbosity={settings.interpretationVerbosity} />
      </div>
    </CollapsibleSection>
  );
}
