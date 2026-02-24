/**
 * CYPnosis — Settings Slide-Over Panel
 *
 * Right-side modal panel.  Opens via the ⚙ Settings header button.
 *
 * Interaction model:
 *   - Draft state is cloned from live settings when the panel opens.
 *   - "Cancel"           → close panel; live settings unchanged.
 *   - "Restore Defaults" → resets both draft AND live settings immediately.
 *   - "Save"             → flush draft to live settings + close.
 *   - "Save" is disabled while tier threshold validation fails.
 *   - ESC key closes the panel.
 *   - Focus is trapped inside the panel while open.
 *   - Backdrop click closes the panel.
 */

import { useState, useEffect, useRef, type ChangeEvent } from 'react';
import { useSettings } from '../../context/SettingsContext';
import { SettingsSection } from './SettingsSection';
import {
  DEFAULT_SETTINGS,
  validateThresholds,
  type Settings,
  type ThemeMode,
  type DensityMode,
  type InterpretationVerbosity,
  type DefaultCardExpansion,
  type TierThresholds,
} from '../../utils/defaultSettings';

// ── Small reusable controls ───────────────────────────────────────────────────

function FieldLabel({ children, htmlFor }: { children: string; htmlFor?: string }) {
  return (
    <label
      htmlFor={htmlFor}
      style={{
        display: 'block',
        fontSize: '11px',
        fontWeight: 600,
        color: 'var(--text-secondary)',
        marginBottom: '6px',
      }}
    >
      {children}
    </label>
  );
}

function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      style={{
        display: 'flex',
        gap: '2px',
        background: 'var(--surface-overlay)',
        borderRadius: '7px',
        padding: '3px',
      }}
    >
      {options.map(opt => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          style={{
            flex: 1,
            padding: '6px 10px',
            fontSize: '11px',
            fontWeight: 600,
            borderRadius: '5px',
            border: 'none',
            cursor: 'pointer',
            background: value === opt.value ? 'var(--surface-raised)' : 'transparent',
            color: value === opt.value ? 'var(--text-primary)' : 'var(--text-muted)',
            boxShadow: value === opt.value ? '0 1px 3px rgba(0,0,0,0.3)' : 'none',
            transition: 'background 0.15s, color 0.15s',
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function RadioGroup<T extends string>({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: T; label: string; description?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {options.map(opt => (
        <label
          key={opt.value}
          style={{
            display: 'flex',
            gap: '10px',
            cursor: 'pointer',
            alignItems: 'flex-start',
            padding: '8px 10px',
            borderRadius: '7px',
            border: `1px solid ${value === opt.value ? 'var(--accent-dim)' : 'var(--border-subtle)'}`,
            background: value === opt.value ? 'rgba(88,166,255,0.06)' : 'transparent',
            transition: 'border-color 0.15s, background 0.15s',
          }}
        >
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
            style={{ marginTop: '1px', accentColor: 'var(--accent)', flexShrink: 0 }}
          />
          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
              {opt.label}
            </div>
            {opt.description && (
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                {opt.description}
              </div>
            )}
          </div>
        </label>
      ))}
    </div>
  );
}

function CheckboxRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '6px 2px',
        cursor: 'pointer',
        fontSize: '12px',
        color: 'var(--text-secondary)',
      }}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.checked)}
        style={{ accentColor: 'var(--accent)', width: '14px', height: '14px', flexShrink: 0 }}
      />
      {label}
    </label>
  );
}

// ── Verbosity preview text ────────────────────────────────────────────────────

const VERBOSITY_PREVIEW: Record<InterpretationVerbosity, string> = {
  concise:  'Modeled exposure substantially exceeds baseline. Evaluate regimen strategy.',
  standard: 'Modeled exposure substantially exceeds baseline equivalence under current parameters. This reflects pharmacokinetic amplification consistent with regimen structure and patient inputs.',
  detailed: 'Modeled exposure substantially exceeds baseline equivalence under current parameters. This reflects extensive pharmacokinetic amplification consistent with regimen structure and patient-specific inputs. The degree of amplification is mechanistically explained by high-impact perpetrator interactions at the dominant metabolic pathways. Evaluate regimen strategy comprehensively in the context of clinical objectives and monitoring capacity.',
};

// ── Main panel ────────────────────────────────────────────────────────────────

export function SettingsPanel() {
  const { settings, updateSettings, resetSettings, isPanelOpen, closePanel } = useSettings();

  // Draft — only flushed to live settings on Save
  const [draft, setDraft] = useState<Settings>(settings);
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);

  // Sync draft when panel opens
  useEffect(() => {
    if (isPanelOpen) {
      setDraft(settings);
      setThresholdError(null);
    }
  }, [isPanelOpen]); // intentionally omitting `settings` — only reset on open

  // ESC closes panel
  useEffect(() => {
    if (!isPanelOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closePanel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPanelOpen, closePanel]);

  // Focus trap
  useEffect(() => {
    if (!isPanelOpen || !panelRef.current) return;
    const panel = panelRef.current;

    const getFocusable = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ));

    // Focus first element
    const first = getFocusable()[0];
    if (first) first.focus();

    const onTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const firstEl = focusable[0];
      const lastEl  = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };

    window.addEventListener('keydown', onTab);
    return () => window.removeEventListener('keydown', onTab);
  }, [isPanelOpen]);

  // ── Draft helpers ────────────────────────────────────────────────────────

  function patch<K extends keyof Settings>(key: K, value: Settings[K]) {
    setDraft(prev => ({ ...prev, [key]: value }));
  }

  function handleThresholdChange(key: keyof TierThresholds, raw: string) {
    const value = Number(raw);
    if (Number.isNaN(value)) return;
    const next = { ...draft.tierThresholds, [key]: value };
    setDraft(prev => ({ ...prev, tierThresholds: next }));
    setThresholdError(validateThresholds(next));
  }

  function handleExportChange(key: keyof Settings['exportOptions'], val: boolean) {
    setDraft(prev => ({
      ...prev,
      exportOptions: { ...prev.exportOptions, [key]: val },
    }));
  }

  // ── Actions ──────────────────────────────────────────────────────────────

  function handleSave() {
    if (thresholdError) return;
    updateSettings(draft);
    closePanel();
  }

  function handleRestoreDefaults() {
    resetSettings();
    setDraft(DEFAULT_SETTINGS);
    setThresholdError(null);
  }

  // ── Render ───────────────────────────────────────────────────────────────

  if (!isPanelOpen) return null;

  const canSave = !thresholdError;

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={closePanel}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.55)',
          zIndex: 199,
        }}
      />

      {/* Slide-over panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 'min(480px, 100vw)',
          background: 'var(--surface-raised)',
          borderLeft: '1px solid var(--border-default)',
          zIndex: 200,
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideInRight 0.22s ease-out',
        }}
      >
        {/* ── Panel header ──────────────────────────────────────────────── */}
        <div style={{
          padding: '18px 24px 14px',
          borderBottom: '1px solid var(--border-default)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.01em', marginBottom: '2px' }}>
                ⚙ Settings
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Customize display and interpretation. Does not affect modeling logic.
              </p>
            </div>
            <button
              onClick={closePanel}
              aria-label="Close settings"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                fontSize: '18px',
                cursor: 'pointer',
                padding: '4px 6px',
                borderRadius: '5px',
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </div>
        </div>

        {/* ── Scrollable content ────────────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>

          {/* ─ Appearance ─────────────────────────────────────────────── */}
          <SettingsSection title="Appearance">
            {/* Theme Mode */}
            <div style={{ marginBottom: '18px' }}>
              <FieldLabel>Theme Mode</FieldLabel>
              <SegmentedControl<ThemeMode>
                ariaLabel="Theme mode"
                value={draft.themeMode}
                onChange={v => patch('themeMode', v)}
                options={[
                  { value: 'dark',   label: 'Dark'   },
                  { value: 'light',  label: 'Light'  },
                  { value: 'system', label: 'System' },
                ]}
              />
            </div>

            {/* Density Mode */}
            <div>
              <FieldLabel>Density Mode</FieldLabel>
              <RadioGroup<DensityMode>
                name="densityMode"
                value={draft.densityMode}
                onChange={v => patch('densityMode', v)}
                options={[
                  { value: 'compact',     label: 'Compact',     description: 'Reduced padding and spacing — fits more content.' },
                  { value: 'comfortable', label: 'Comfortable', description: 'Default balanced spacing.' },
                  { value: 'expanded',    label: 'Expanded',    description: 'Extra spacing for focused reading.' },
                ]}
              />
            </div>
          </SettingsSection>

          {/* ─ Exposure Classification ────────────────────────────────── */}
          <SettingsSection title="Exposure Classification">
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '14px' }}>
              Thresholds define % change above/below baseline required for each
              Shift Tier label. Display-only — does not affect PK/PD calculations.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {(
                [
                  { key: 'severe'  as const, label: 'Severe Threshold',   color: '#f87171' },
                  { key: 'moderate'as const, label: 'Moderate Threshold', color: '#f97316' },
                  { key: 'mild'    as const, label: 'Mild Threshold',     color: '#fbbf24' },
                  { key: 'minimal' as const, label: 'Minimal Threshold',  color: '#4ade80' },
                ]
              ).map(({ key, label, color }) => (
                <div key={key}>
                  <label
                    htmlFor={`threshold-${key}`}
                    style={{
                      display: 'block',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--text-secondary)',
                      marginBottom: '5px',
                    }}
                  >
                    <span style={{ color, marginRight: '4px' }}>■</span>
                    {label}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <input
                      id={`threshold-${key}`}
                      type="number"
                      min="0"
                      value={draft.tierThresholds[key]}
                      onChange={e => handleThresholdChange(key, e.target.value)}
                      style={{
                        width: '80px',
                        padding: '6px 8px',
                        background: 'var(--surface-overlay)',
                        border: `1px solid ${thresholdError ? 'rgba(248,81,73,0.4)' : 'var(--border-default)'}`,
                        borderRadius: '6px',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                        fontFamily: 'var(--font-mono)',
                        outline: 'none',
                      }}
                    />
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>%</span>
                  </div>
                </div>
              ))}
            </div>

            {thresholdError && (
              <div style={{
                marginTop: '10px',
                padding: '8px 10px',
                background: 'rgba(248,81,73,0.08)',
                border: '1px solid rgba(248,81,73,0.25)',
                borderRadius: '6px',
                fontSize: '11px',
                color: 'var(--tier-high)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                <span aria-hidden="true">⚠</span>
                {thresholdError}
              </div>
            )}
          </SettingsSection>

          {/* ─ Interpretation ────────────────────────────────────────── */}
          <SettingsSection title="Interpretation">
            <div style={{ marginBottom: '12px' }}>
              <FieldLabel>Verbosity Level</FieldLabel>
              <SegmentedControl<InterpretationVerbosity>
                ariaLabel="Interpretation verbosity"
                value={draft.interpretationVerbosity}
                onChange={v => patch('interpretationVerbosity', v)}
                options={[
                  { value: 'concise',  label: 'Concise'  },
                  { value: 'standard', label: 'Standard' },
                  { value: 'detailed', label: 'Detailed' },
                ]}
              />
            </div>
            {/* Live preview snippet */}
            <div style={{
              padding: '10px 12px',
              background: 'var(--surface-overlay)',
              borderRadius: '7px',
              borderLeft: '2px solid var(--border-strong)',
            }}>
              <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '5px' }}>
                Preview (Severe tier)
              </div>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.55, fontStyle: 'italic' }}>
                "{VERBOSITY_PREVIEW[draft.interpretationVerbosity]}"
              </p>
            </div>
          </SettingsSection>

          {/* ─ Drug Impact Cards ─────────────────────────────────────── */}
          <SettingsSection title="Drug Impact Cards">
            <FieldLabel>Default Expansion Behavior</FieldLabel>
            <RadioGroup<DefaultCardExpansion>
              name="defaultCardExpansion"
              value={draft.defaultCardExpansion}
              onChange={v => patch('defaultCardExpansion', v)}
              options={[
                {
                  value: 'severeOnly',
                  label: 'Severe Only',
                  description: 'Only cards classified as Severe expand automatically.',
                },
                {
                  value: 'severeAndModerate',
                  label: 'Severe and Moderate',
                  description: 'Severe + Moderate expand, up to a maximum per run (default behavior).',
                },
                {
                  value: 'topThree',
                  label: 'Top Three',
                  description: 'Expand the three drugs with highest modeled exposure, regardless of tier.',
                },
                {
                  value: 'collapseAll',
                  label: 'Collapse All',
                  description: 'All cards start collapsed. Expand manually.',
                },
              ]}
            />
          </SettingsSection>

          {/* ─ Export ────────────────────────────────────────────────── */}
          <SettingsSection title="Export Content">
            <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '12px' }}>
              Select sections to include in PDF and structured exports.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {(
                [
                  { key: 'includeSummary'         as const, label: 'Exposure Shift Summary'        },
                  { key: 'includeVisualization'    as const, label: 'Exposure Visualization'        },
                  { key: 'includeComparison'       as const, label: 'Exposure Shift Comparison'     },
                  { key: 'includeMedicationTable'  as const, label: 'Medication-Level Exposure Table' },
                  { key: 'includeDrugImpactCards'  as const, label: 'Drug-Level Impact Cards'        },
                  { key: 'includeInterpretation'   as const, label: 'Exposure Shift Interpretation'  },
                  { key: 'includeModelDetails'     as const, label: 'Mechanism & Modeling Details'   },
                  { key: 'includeAuditLog'         as const, label: 'Audit Log'                     },
                ] satisfies { key: keyof Settings['exportOptions']; label: string }[]
              ).map(({ key, label }) => (
                <CheckboxRow
                  key={key}
                  id={`export-${key}`}
                  label={label}
                  checked={draft.exportOptions[key]}
                  onChange={v => handleExportChange(key, v)}
                />
              ))}
            </div>
          </SettingsSection>

        </div>

        {/* ── Footer actions ────────────────────────────────────────────── */}
        <div style={{
          padding: '14px 24px',
          borderTop: '1px solid var(--border-default)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          flexShrink: 0,
          background: 'var(--surface-raised)',
        }}>
          {/* Cancel */}
          <button
            type="button"
            onClick={closePanel}
            style={{
              flex: 1,
              padding: '8px',
              background: 'none',
              border: '1px solid var(--border-default)',
              borderRadius: '7px',
              color: 'var(--text-secondary)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>

          {/* Restore Defaults */}
          <button
            type="button"
            onClick={handleRestoreDefaults}
            style={{
              flex: 1,
              padding: '8px',
              background: 'none',
              border: '1px solid var(--border-default)',
              borderRadius: '7px',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Restore Defaults
          </button>

          {/* Save */}
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            style={{
              flex: 1,
              padding: '8px',
              background: canSave ? 'var(--accent-dim)' : 'var(--surface-overlay)',
              border: `1px solid ${canSave ? 'var(--accent)' : 'var(--border-subtle)'}`,
              borderRadius: '7px',
              color: canSave ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 700,
              cursor: canSave ? 'pointer' : 'not-allowed',
              opacity: canSave ? 1 : 0.6,
              transition: 'background 0.15s, border-color 0.15s',
            }}
          >
            Save
          </button>
        </div>
      </div>
    </>
  );
}
