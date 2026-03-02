/**
 * GenotypePGxPanel — Pharmacogenomic Modifier Sidebar Panel
 *
 * Collapsible sidebar section placed between Regimen Builder and Patient Context.
 * Allows the user to enter enzyme phenotypes and ABCB1 transporter status.
 *
 * Architecture:
 *   - This component is DISPLAY-LAYER ONLY. It collects user input.
 *   - No PK math occurs here. Phenotype data flows up to DrugInputPanel,
 *     is packed into PatientContext, and resolved in the engine layer.
 *   - ABCB1 state is captured for CNS penetration annotation only.
 *     It does NOT enter hepatic clearance reconstruction math.
 *
 * Terminology conformance:
 *   - "Exposure-Equivalent Dose (PK-Modeled)"
 *   - "Interaction Complexity Index"
 *   - No probabilistic phrasing
 *   - "Genotype Modifier" not "Pharmacogenomics Test"
 */

import type { PGxProfile } from '../../engine/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export type EnzymePhenotype =
  | 'not_genotyped'
  | 'poor_metabolizer'
  | 'intermediate_metabolizer'
  | 'normal_metabolizer'
  | 'rapid_metabolizer'
  | 'ultrarapid_metabolizer';

export type ABCB1Phenotype = 'normal' | 'reduced' | 'increased';

export interface PGxPanelState {
  enabled: boolean;
  cyp2d6: EnzymePhenotype;
  cyp2c19: EnzymePhenotype;
  cyp1a2: EnzymePhenotype;
  cyp3a4: EnzymePhenotype;
  cyp2c9: EnzymePhenotype;
  cyp2b6: EnzymePhenotype;
  abcb1: ABCB1Phenotype;
}

export const DEFAULT_PGX_STATE: PGxPanelState = {
  enabled: false,
  cyp2d6: 'not_genotyped',
  cyp2c19: 'not_genotyped',
  cyp1a2: 'not_genotyped',
  cyp3a4: 'not_genotyped',
  cyp2c9: 'not_genotyped',
  cyp2b6: 'not_genotyped',
  abcb1: 'normal',
};

/**
 * Convert PGxPanelState to the engine's PGxProfile format.
 * 'not_genotyped' entries are omitted (engine defaults to 1.0 = normal activity).
 */
export function pgxPanelStateToProfile(state: PGxPanelState): PGxProfile {
  const profile: PGxProfile = {};

  const mapPhenotype = (ep: EnzymePhenotype) =>
    ep === 'not_genotyped' ? undefined : ep === 'ultrarapid_metabolizer' ? 'ultrarapid_metabolizer' : ep;

  const d6  = mapPhenotype(state.cyp2d6);
  const c19 = mapPhenotype(state.cyp2c19);
  const a2  = mapPhenotype(state.cyp1a2);
  const a4  = mapPhenotype(state.cyp3a4);
  const c9  = mapPhenotype(state.cyp2c9);
  const b6  = mapPhenotype(state.cyp2b6);

  if (d6)  profile['CYP2D6']  = d6;
  if (c19) profile['CYP2C19'] = c19;
  if (a2)  profile['CYP1A2']  = a2;
  if (a4)  profile['CYP3A4']  = a4;
  if (c9)  profile['CYP2C9']  = c9;
  if (b6)  profile['CYP2B6']  = b6;

  return profile;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Toggle({
  checked,
  onChange,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  id: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      id={id}
      onClick={() => onChange(!checked)}
      style={{
        position: 'relative',
        width: '38px',
        height: '22px',
        borderRadius: '11px',
        background: checked ? 'var(--accent-dim)' : 'var(--surface-overlay)',
        border: `1px solid ${checked ? 'var(--accent)' : 'var(--border-default)'}`,
        cursor: 'pointer',
        transition: 'background 0.2s, border-color 0.2s',
        flexShrink: 0,
        padding: 0,
        outline: 'none',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '3px',
          left: checked ? '19px' : '3px',
          width: '14px',
          height: '14px',
          borderRadius: '50%',
          background: checked ? 'var(--accent)' : 'var(--text-muted)',
          transition: 'left 0.2s, background 0.2s',
          display: 'block',
        }}
      />
    </button>
  );
}

const PHENOTYPE_OPTIONS: Array<{ value: EnzymePhenotype; label: string }> = [
  { value: 'not_genotyped',           label: 'Not Genotyped' },
  { value: 'poor_metabolizer',        label: 'Poor Metabolizer' },
  { value: 'intermediate_metabolizer', label: 'Intermediate Metabolizer' },
  { value: 'normal_metabolizer',      label: 'Normal Metabolizer' },
  { value: 'rapid_metabolizer',       label: 'Rapid Metabolizer' },
  { value: 'ultrarapid_metabolizer',  label: 'Ultra-Rapid Metabolizer' },
];

const ABCB1_OPTIONS: Array<{ value: ABCB1Phenotype; label: string }> = [
  { value: 'normal',    label: 'Normal Function' },
  { value: 'reduced',  label: 'Reduced Function' },
  { value: 'increased', label: 'Increased Function' },
];

function EnzymeRow({
  label,
  sublabel,
  value,
  onChange,
  disabled,
  id,
}: {
  label: string;
  sublabel?: string;
  value: EnzymePhenotype;
  onChange: (v: EnzymePhenotype) => void;
  disabled: boolean;
  id: string;
}) {
  const isModified = value !== 'not_genotyped' && value !== 'normal_metabolizer';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
          <span style={{
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            color: disabled ? 'var(--text-muted)' : isModified ? 'var(--accent)' : 'var(--text-secondary)',
          }}>
            {label}
          </span>
          {sublabel && (
            <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              {sublabel}
            </span>
          )}
        </div>
      </div>
      <select
        id={id}
        value={value}
        onChange={e => onChange(e.target.value as EnzymePhenotype)}
        disabled={disabled}
        style={{
          background: 'var(--surface-overlay)',
          border: `1px solid ${isModified && !disabled ? 'var(--accent)' : 'var(--border-default)'}`,
          borderRadius: '5px',
          color: disabled ? 'var(--text-muted)' : 'var(--text-secondary)',
          fontSize: '10px',
          padding: '4px 6px',
          cursor: disabled ? 'default' : 'pointer',
          width: '158px',
          flexShrink: 0,
        }}
      >
        {PHENOTYPE_OPTIONS.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  );
}

// ─── Main Panel Component ─────────────────────────────────────────────────────

interface Props {
  state: PGxPanelState;
  onChange: (patch: Partial<PGxPanelState>) => void;
}

export function GenotypePGxPanel({ state, onChange }: Props) {
  const isOpen = state.enabled;
  const disabled = !isOpen;

  const anyModified = isOpen && (
    state.cyp2d6 !== 'not_genotyped' ||
    state.cyp2c19 !== 'not_genotyped' ||
    state.cyp1a2 !== 'not_genotyped' ||
    state.cyp3a4 !== 'not_genotyped' ||
    state.cyp2c9 !== 'not_genotyped' ||
    state.cyp2b6 !== 'not_genotyped' ||
    state.abcb1 !== 'normal'
  );

  return (
    <div style={{
      border: `1px solid ${anyModified ? 'rgba(88,166,255,0.3)' : 'var(--border-default)'}`,
      borderRadius: '10px',
      overflow: 'hidden',
      background: 'var(--surface-raised)',
    }}>
      {/* Header — clicking the toggle expands/collapses the panel */}
      <div style={{
        padding: '12px 16px',
        borderBottom: isOpen ? '1px solid var(--border-subtle)' : 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
      }}>
        {/* Chevron + title area */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
          <span
            aria-hidden="true"
            style={{
              fontSize: '10px',
              color: 'var(--text-muted)',
              transition: 'transform 0.2s',
              transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
              display: 'inline-block',
              lineHeight: 1,
              flexShrink: 0,
            }}
          >
            ▶
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '0.01em',
            }}>
              Genotype Modifier
              <span style={{
                marginLeft: '6px',
                fontSize: '9px',
                fontWeight: 600,
                color: 'var(--text-muted)',
                background: 'var(--surface-overlay)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '3px',
                padding: '1px 5px',
                verticalAlign: 'middle',
              }}>
                Optional
              </span>
            </div>
            {!isOpen && (
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.4, marginTop: '2px' }}>
                Baseline metabolic adjustments based on pharmacogenotype.
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
          <Toggle
            id="pgx-enable-toggle"
            checked={state.enabled}
            onChange={v => onChange({ enabled: v })}
          />
          <span style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
            {state.enabled ? 'Active' : 'Off'}
          </span>
        </div>
      </div>

      {/* Body — only rendered when the toggle is on */}
      {isOpen && (
      <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>

        {/* Metabolic Enzymes */}
        <div>
          <div style={{
            fontSize: '9px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '8px',
          }}>
            Metabolic Enzymes
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <EnzymeRow
              id="pgx-cyp2d6"
              label="CYP2D6"
              sublabel="Level A"
              value={state.cyp2d6}
              onChange={v => onChange({ cyp2d6: v })}
              disabled={disabled}
            />
            <EnzymeRow
              id="pgx-cyp2c19"
              label="CYP2C19"
              sublabel="Level A"
              value={state.cyp2c19}
              onChange={v => onChange({ cyp2c19: v })}
              disabled={disabled}
            />
            <EnzymeRow
              id="pgx-cyp1a2"
              label="CYP1A2"
              sublabel="Level B"
              value={state.cyp1a2}
              onChange={v => onChange({ cyp1a2: v })}
              disabled={disabled}
            />
            <EnzymeRow
              id="pgx-cyp3a4"
              label="CYP3A4"
              sublabel="Level B"
              value={state.cyp3a4}
              onChange={v => onChange({ cyp3a4: v })}
              disabled={disabled}
            />
            <EnzymeRow
              id="pgx-cyp2c9"
              label="CYP2C9"
              sublabel="Level B"
              value={state.cyp2c9}
              onChange={v => onChange({ cyp2c9: v })}
              disabled={disabled}
            />
            <EnzymeRow
              id="pgx-cyp2b6"
              label="CYP2B6"
              sublabel="Level C"
              value={state.cyp2b6}
              onChange={v => onChange({ cyp2b6: v })}
              disabled={disabled}
            />
          </div>
        </div>

        {/* Drug Transporters */}
        <div>
          <div style={{
            fontSize: '9px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            marginBottom: '8px',
          }}>
            Drug Transporters
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
                <span style={{
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 700,
                  color: disabled ? 'var(--text-muted)' : 'var(--text-secondary)',
                }}>
                  ABCB1
                </span>
                <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  P-gp
                </span>
              </div>
              <div style={{ fontSize: '9px', color: 'var(--text-muted)', lineHeight: 1.4, marginTop: '1px' }}>
                CNS penetration proxy only — does not alter hepatic CL.
              </div>
            </div>
            <select
              id="pgx-abcb1"
              value={state.abcb1}
              onChange={e => onChange({ abcb1: e.target.value as ABCB1Phenotype })}
              disabled={disabled}
              style={{
                background: 'var(--surface-overlay)',
                border: '1px solid var(--border-default)',
                borderRadius: '5px',
                color: disabled ? 'var(--text-muted)' : 'var(--text-secondary)',
                fontSize: '10px',
                padding: '4px 6px',
                cursor: disabled ? 'default' : 'pointer',
                width: '158px',
                flexShrink: 0,
              }}
            >
              {ABCB1_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Active modifiers summary */}
        {anyModified && (
          <div style={{
            padding: '8px 10px',
            background: 'rgba(88, 166, 255, 0.06)',
            border: '1px solid rgba(88, 166, 255, 0.2)',
            borderRadius: '6px',
          }}>
            <div style={{
              fontSize: '9px',
              fontWeight: 700,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: 'var(--accent)',
              marginBottom: '4px',
            }}>
              Active Modifiers
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {([
                ['CYP2D6', state.cyp2d6],
                ['CYP2C19', state.cyp2c19],
                ['CYP1A2', state.cyp1a2],
                ['CYP3A4', state.cyp3a4],
                ['CYP2C9', state.cyp2c9],
                ['CYP2B6', state.cyp2b6],
              ] as [string, EnzymePhenotype][])
                .filter(([, v]) => v !== 'not_genotyped' && v !== 'normal_metabolizer')
                .map(([pathway, phenotype]) => (
                  <span key={pathway} style={{
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    background: 'var(--surface-overlay)',
                    border: '1px solid rgba(88,166,255,0.3)',
                    borderRadius: '3px',
                    padding: '2px 5px',
                    color: 'var(--accent)',
                  }}>
                    {pathway} · {phenotype.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                  </span>
                ))}
              {state.abcb1 !== 'normal' && (
                <span style={{
                  fontSize: '9px',
                  fontFamily: 'var(--font-mono)',
                  background: 'var(--surface-overlay)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '3px',
                  padding: '2px 5px',
                  color: 'var(--text-muted)',
                }}>
                  ABCB1 · {state.abcb1} (CNS proxy only)
                </span>
              )}
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
