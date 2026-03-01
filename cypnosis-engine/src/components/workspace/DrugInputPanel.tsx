/**
 * DrugInputPanel — Regimen Builder Left Column
 *
 * Guided 3-step clinical workflow:
 *   Step 1 — Regimen    (preset load, drug rows, save/clear actions)
 *   Step 2 — Patient Context (smoking toggle card, hepatic, renal)
 *   Step 3 — Run Analysis   (primary action button)
 *   Scope Limitations   (collapsed tertiary)
 *
 * Features added:
 *   • Clear Regimen with confirmation modal + optional context reset
 *   • Save Preset (name, description, include-context)  → localStorage
 *   • Load Preset dropdown with inline rename / delete management
 *   • Toast notifications for preset actions
 *   • Pill toggle for Smoking Status
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { searchDrugs } from '../../data/drugs/index';
import type { DrugInput, PatientContext } from '../../engine/types';
import type { DrugCard } from '../../data/schema';
import { CollapsibleSection } from '../shared/CollapsibleSection';
import { ConfirmModal } from './ConfirmModal';
import { SavePresetModal } from './SavePresetModal';
import { BulkPasteImport, type BulkDrugRow } from './BulkPasteImport';
import {
  loadPresets,
  upsertPreset,
  deletePreset as storageDeletePreset,
  newPresetId,
  type RegimenPreset,
} from '../../utils/presetsStorage';
import {
  GenotypePGxPanel,
  pgxPanelStateToProfile,
  DEFAULT_PGX_STATE,
  type PGxPanelState,
} from './GenotypePGxPanel';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DrugRow {
  id: string;
  drugName: string;
  drugId: string | null;
  resolvedCard: DrugCard | null;
  dose: string;
  unit: 'mg' | 'mcg' | 'g';
}

function createRow(): DrugRow {
  return {
    id: Math.random().toString(36).slice(2),
    drugName: '',
    drugId: null,
    resolvedCard: null,
    dose: '',
    unit: 'mg',
  };
}

interface Props {
  onAnalyze: (inputs: DrugInput[], patientContext: PatientContext) => void;
  isLoading: boolean;
}

// ─── Small presentational sub-components ─────────────────────────────────────

function StepLabel({ step, title }: { step: number; title: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        marginBottom: '10px',
      }}
    >
      <span
        style={{
          fontSize: '9px',
          fontWeight: 700,
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-muted)',
          background: 'var(--surface-overlay)',
          border: '1px solid var(--border-default)',
          borderRadius: '4px',
          padding: '2px 6px',
          letterSpacing: '0.03em',
          flexShrink: 0,
        }}
      >
        {step}
      </span>
      <span
        style={{
          fontSize: '10px',
          fontWeight: 700,
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
        }}
      >
        {title}
      </span>
    </div>
  );
}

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

function Toast({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '20px',
        left: '170px',
        transform: 'translateX(-50%)',
        background: 'var(--surface-overlay)',
        border: '1px solid var(--border-default)',
        borderRadius: '8px',
        padding: '9px 16px',
        fontSize: '12px',
        color: 'var(--text-secondary)',
        zIndex: 500,
        boxShadow: '0 4px 16px rgba(0,0,0,0.35)',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
      }}
    >
      {message}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function DrugInputPanel({ onAnalyze, isLoading }: Props) {
  // ── Regimen state ──────────────────────────────────────────────────────────
  const [rows, setRows] = useState<DrugRow[]>([createRow(), createRow()]);
  const [activeAutocomplete, setActiveAutocomplete] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<DrugCard[]>([]);

  // ── Patient context state ──────────────────────────────────────────────────
  const [smoking, setSmoking] = useState(false);
  const [hepaticImpairment, setHepaticImpairment] = useState<'' | 'mild' | 'moderate' | 'severe'>('');
  const [renalImpairment, setRenalImpairment] = useState<'' | 'mild' | 'moderate' | 'severe' | 'esrd'>('');

  // ── PGx state ─────────────────────────────────────────────────────────────
  const [pgxState, setPgxState] = useState<PGxPanelState>(DEFAULT_PGX_STATE);
  const handlePgxChange = useCallback((patch: Partial<PGxPanelState>) => {
    setPgxState(prev => ({ ...prev, ...patch }));
  }, []);

  // ── Preset state ───────────────────────────────────────────────────────────
  const [presets, setPresets] = useState<RegimenPreset[]>(() => loadPresets());
  const [presetDropdownOpen, setPresetDropdownOpen] = useState(false);
  const presetDropdownRef = useRef<HTMLDivElement>(null);

  // ── Modal state ────────────────────────────────────────────────────────────
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearAlsoContext, setClearAlsoContext] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RegimenPreset | null>(null);
  const [renameTarget, setRenameTarget] = useState<RegimenPreset | null>(null);

  // ── Toast state ────────────────────────────────────────────────────────────
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Cleanup toast on unmount
  useEffect(() => {
    return () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); };
  }, []);

  // Close preset dropdown on outside click
  useEffect(() => {
    if (!presetDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (presetDropdownRef.current && !presetDropdownRef.current.contains(e.target as Node)) {
        setPresetDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [presetDropdownOpen]);

  // ── Row handlers ───────────────────────────────────────────────────────────

  const updateRow = (rowId: string, patch: Partial<DrugRow>) => {
    setRows(rows => rows.map(r => r.id === rowId ? { ...r, ...patch } : r));
  };

  const handleDrugNameChange = (rowId: string, value: string) => {
    updateRow(rowId, { drugName: value, drugId: null, resolvedCard: null });
    if (value.trim().length >= 2) {
      setSuggestions(searchDrugs(value, 8));
      setActiveAutocomplete(rowId);
    } else {
      setActiveAutocomplete(null);
      setSuggestions([]);
    }
  };

  const selectDrug = (rowId: string, drug: DrugCard) => {
    updateRow(rowId, {
      drugName: drug.displayName,
      drugId: drug.id,
      resolvedCard: drug,
    });
    setActiveAutocomplete(null);
    setSuggestions([]);
  };

  const addRow = () => {
    if (rows.length < 10) setRows(r => [...r, createRow()]);
  };

  const removeRow = (rowId: string) => {
    if (rows.length > 1) setRows(r => r.filter(row => row.id !== rowId));
  };

  /**
   * Bulk-add rows from BulkPasteImport.
   * Produces DrugRow objects identical in structure to manual entry.
   * Respects the 10-row cap; empty placeholder rows are replaced first.
   */
  const handleAddBulkRows = useCallback((bulkRows: BulkDrugRow[]) => {
    setRows(current => {
      // Replace empty placeholder rows before appending new ones
      const nonEmpty = current.filter(r => r.drugId !== null || r.drugName.trim() !== '');
      const combined = [...nonEmpty];

      for (const bulk of bulkRows) {
        if (combined.length >= 10) break;
        combined.push({
          id: Math.random().toString(36).slice(2),
          drugName: bulk.drugName,
          drugId: bulk.drugId,
          resolvedCard: bulk.resolvedCard,
          dose: bulk.dose,
          unit: bulk.unit,
        });
      }

      return combined.length > 0 ? combined : [createRow()];
    });
    showToast(`${Math.min(bulkRows.length, 10)} medication${bulkRows.length !== 1 ? 's' : ''} added from paste`);
  }, [showToast]);

  // ── Derived values ─────────────────────────────────────────────────────────

  const validRows = rows.filter(r => r.drugId !== null);
  const hasAnyContent = rows.some(r => r.drugName.trim() || r.drugId);

  // ── Analysis handler ───────────────────────────────────────────────────────

  const handleAnalyze = () => {
    const inputs: DrugInput[] = validRows.map(r => ({
      drugId: r.drugId!,
      dose: r.dose ? parseFloat(r.dose) : undefined,
      unit: r.unit,
    }));
    const patientContext: PatientContext = {
      smokingStatus: smoking ? 'current' : 'never',
      hepaticImpairment: hepaticImpairment || undefined,
      renalImpairment: renalImpairment || undefined,
      pgxEnabled: pgxState.enabled,
      pgxProfile: pgxState.enabled ? pgxPanelStateToProfile(pgxState) : undefined,
      abcb1Phenotype: pgxState.enabled ? pgxState.abcb1 : undefined,
    };
    onAnalyze(inputs, patientContext);
  };

  // ── Clear regimen ──────────────────────────────────────────────────────────

  const handleConfirmClear = () => {
    setRows([createRow()]);
    if (clearAlsoContext) {
      setSmoking(false);
      setHepaticImpairment('');
      setRenalImpairment('');
      setPgxState(DEFAULT_PGX_STATE);
    }
    setShowClearModal(false);
    setClearAlsoContext(false);
  };

  // ── Preset handlers ────────────────────────────────────────────────────────

  const refreshPresets = () => setPresets(loadPresets());

  const handleLoadPreset = (preset: RegimenPreset) => {
    const newRows: DrugRow[] = preset.drugs.map(d => {
      // Try to resolve the drug card from name for the ✓ indicator
      const matched = searchDrugs(d.drugName, 1)[0];
      const resolvedCard = matched?.id === d.drugId ? matched : null;
      return {
        id: Math.random().toString(36).slice(2),
        drugName: d.drugName,
        drugId: d.drugId,
        resolvedCard,
        dose: d.dose,
        unit: d.unit,
      };
    });
    setRows(newRows.length > 0 ? newRows : [createRow()]);
    setSmoking(preset.patientContext.smoking);
    setHepaticImpairment(preset.patientContext.hepaticImpairment ?? '');
    setRenalImpairment(preset.patientContext.renalImpairment ?? '');
    setPresetDropdownOpen(false);
    showToast(`Preset "${preset.name}" loaded`);
  };

  const handleSavePreset = (name: string, description: string, includeContext: boolean) => {
    const existing = presets.find(p => p.name === name);
    const preset: RegimenPreset = {
      id: existing?.id ?? newPresetId(),
      name,
      description: description || undefined,
      drugs: validRows.map(r => ({
        drugId: r.drugId!,
        drugName: r.drugName,
        dose: r.dose,
        unit: r.unit,
      })),
      patientContext: includeContext
        ? { smoking, hepaticImpairment, renalImpairment }
        : { smoking: false, hepaticImpairment: '', renalImpairment: '' },
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    upsertPreset(preset);
    refreshPresets();
    setShowSaveModal(false);
    showToast(`Preset "${name}" saved`);
  };

  const handleDeletePreset = (id: string, name: string) => {
    storageDeletePreset(id);
    refreshPresets();
    setDeleteTarget(null);
    showToast(`Preset "${name}" deleted`);
  };

  const handleRenamePreset = (id: string, newName: string) => {
    const all = loadPresets();
    const target = all.find(p => p.id === id);
    if (!target) return;
    upsertPreset({ ...target, name: newName, updatedAt: new Date().toISOString() });
    refreshPresets();
    setRenameTarget(null);
    showToast('Preset renamed');
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          padding: '20px',
        }}
      >
        {/* ══ STEP 1 — REGIMEN ════════════════════════════════════════════════ */}
        <section>
          <StepLabel step={1} title="Regimen" />
          <p
            style={{
              fontSize: '11px',
              color: 'var(--text-muted)',
              marginBottom: '12px',
              lineHeight: 1.5,
            }}
          >
            Enter medications for mechanism-based PK/PD analysis.
          </p>

          {/* Load Preset row */}
          <div ref={presetDropdownRef} style={{ position: 'relative', marginBottom: '12px' }}>
            <button
              onClick={() => setPresetDropdownOpen(o => !o)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 11px',
                background: 'var(--surface-card)',
                border: '1px solid var(--border-default)',
                borderRadius: '7px',
                color: presets.length ? 'var(--text-secondary)' : 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: '12px',
                transition: 'border-color 0.15s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-strong)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)'; }}
              aria-expanded={presetDropdownOpen}
              aria-haspopup="listbox"
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <span style={{ fontSize: '11px', opacity: 0.6 }}>↓</span>
                <span>Load Preset</span>
                {presets.length > 0 && (
                  <span
                    style={{
                      fontSize: '9px',
                      background: 'var(--surface-overlay)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '3px',
                      padding: '1px 5px',
                      color: 'var(--text-muted)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {presets.length}
                  </span>
                )}
              </span>
              <span
                aria-hidden="true"
                style={{
                  color: 'var(--text-muted)',
                  fontSize: '11px',
                  transform: presetDropdownOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                  transition: 'transform 0.2s',
                  display: 'inline-block',
                }}
              >
                ▾
              </span>
            </button>

            {/* Preset dropdown */}
            {presetDropdownOpen && (
              <div
                role="listbox"
                aria-label="Saved presets"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  left: 0,
                  right: 0,
                  zIndex: 100,
                  background: 'var(--surface-overlay)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.45)',
                  maxHeight: '260px',
                  overflowY: 'auto',
                }}
              >
                {presets.length === 0 ? (
                  <div
                    style={{
                      padding: '16px',
                      textAlign: 'center',
                      fontSize: '11px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    No saved presets yet.
                    <br />
                    <span style={{ fontSize: '10px', opacity: 0.7 }}>
                      Build a regimen and click "Save Preset".
                    </span>
                  </div>
                ) : (
                  presets.map(preset => (
                    <div
                      key={preset.id}
                      role="option"
                      aria-selected="false"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        borderBottom: '1px solid var(--border-subtle)',
                      }}
                    >
                      {/* Load button */}
                      <button
                        onClick={() => handleLoadPreset(preset)}
                        style={{
                          flex: 1,
                          padding: '9px 12px',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          minWidth: 0,
                          transition: 'background 0.1s',
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--surface-card)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
                      >
                        <div
                          style={{
                            fontSize: '12px',
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {preset.name}
                        </div>
                        <div
                          style={{
                            fontSize: '10px',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {preset.description
                            ? preset.description
                            : `${preset.drugs.length} drug${preset.drugs.length !== 1 ? 's' : ''}`}
                        </div>
                      </button>

                      {/* Rename */}
                      <button
                        onClick={() => { setRenameTarget(preset); setPresetDropdownOpen(false); }}
                        title="Rename preset"
                        aria-label={`Rename preset "${preset.name}"`}
                        style={{
                          padding: '9px 7px',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          fontSize: '12px',
                          flexShrink: 0,
                          transition: 'color 0.15s',
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-secondary)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
                      >
                        ✎
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => { setDeleteTarget(preset); setPresetDropdownOpen(false); }}
                        title="Delete preset"
                        aria-label={`Delete preset "${preset.name}"`}
                        style={{
                          padding: '9px 10px 9px 6px',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          fontSize: '11px',
                          flexShrink: 0,
                          transition: 'color 0.15s',
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#f85149'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
                      >
                        ✕
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* ── Bulk Paste Import ──────────────────────────────────────────── */}
          <BulkPasteImport
            onAddRows={handleAddBulkRows}
            currentRowCount={rows.filter(r => r.drugId !== null || r.drugName.trim() !== '').length}
          />

          {/* ── Drug rows ──────────────────────────────────────────────────── */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              marginBottom: '8px',
            }}
          >
            {rows.map((row, index) => (
              <div
                key={row.id}
                style={{
                  background: 'rgba(15, 23, 42, 0.40)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  position: 'relative',
                }}
              >
                {/* Row number */}
                <div
                  style={{
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text-muted)',
                    marginBottom: '6px',
                    opacity: 0.6,
                  }}
                >
                  {index + 1}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 90px 60px auto',
                    gap: '6px',
                    alignItems: 'center',
                  }}
                >
                  {/* Drug name input */}
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      value={row.drugName}
                      onChange={e => handleDrugNameChange(row.id, e.target.value)}
                      onFocus={() => {
                        if (row.drugName.length >= 2) {
                          setSuggestions(searchDrugs(row.drugName, 8));
                          setActiveAutocomplete(row.id);
                        }
                      }}
                      onBlur={() => {
                        setTimeout(() => setActiveAutocomplete(null), 150);
                      }}
                      placeholder="Search medication…"
                      autoComplete="off"
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        background: 'var(--surface-card)',
                        border: `1px solid ${row.resolvedCard ? 'var(--accent-dim)' : 'var(--border-default)'}`,
                        borderRadius: '6px',
                        color: 'var(--text-primary)',
                        outline: 'none',
                        fontSize: '12px',
                        transition: 'border-color 0.15s',
                        boxSizing: 'border-box',
                      }}
                      onFocusCapture={e => {
                        (e.target as HTMLInputElement).style.borderColor = 'var(--accent)';
                      }}
                      onBlurCapture={e => {
                        (e.target as HTMLInputElement).style.borderColor = row.resolvedCard
                          ? 'var(--accent-dim)'
                          : 'var(--border-default)';
                      }}
                    />

                    {/* Resolved indicator */}
                    {row.resolvedCard && (
                      <span
                        style={{
                          position: 'absolute',
                          right: '8px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          fontSize: '10px',
                          color: 'var(--accent)',
                        }}
                      >
                        ✓
                      </span>
                    )}

                    {/* Autocomplete dropdown */}
                    {activeAutocomplete === row.id && suggestions.length > 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          right: 0,
                          background: 'var(--surface-overlay)',
                          border: '1px solid var(--border-default)',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          zIndex: 100,
                          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                        }}
                      >
                        {suggestions.map(drug => (
                          <button
                            key={drug.id}
                            onMouseDown={() => selectDrug(row.id, drug)}
                            style={{
                              width: '100%',
                              padding: '8px 12px',
                              background: 'none',
                              border: 'none',
                              color: 'var(--text-primary)',
                              textAlign: 'left',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                              borderBottom: '1px solid var(--border-subtle)',
                              transition: 'background 0.1s',
                              cursor: 'pointer',
                            }}
                            onMouseEnter={e => {
                              (e.currentTarget as HTMLButtonElement).style.background = 'var(--surface-card)';
                            }}
                            onMouseLeave={e => {
                              (e.currentTarget as HTMLButtonElement).style.background = 'none';
                            }}
                          >
                            <span style={{ fontSize: '12px', fontWeight: 500 }}>
                              {drug.displayName}
                            </span>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                              {drug.drugClass}
                              {drug.aliases.length > 0 &&
                                ` · ${drug.aliases.slice(0, 2).join(', ')}`}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Dose input */}
                  <input
                    type="number"
                    value={row.dose}
                    onChange={e => updateRow(row.id, { dose: e.target.value })}
                    placeholder="Dose"
                    min="0"
                    step="0.1"
                    style={{
                      padding: '7px 8px',
                      background: 'var(--surface-card)',
                      border: '1px solid var(--border-default)',
                      borderRadius: '6px',
                      color: 'var(--text-primary)',
                      outline: 'none',
                      width: '100%',
                      fontSize: '12px',
                      boxSizing: 'border-box',
                    }}
                  />

                  {/* Unit select */}
                  <select
                    value={row.unit}
                    onChange={e =>
                      updateRow(row.id, { unit: e.target.value as DrugRow['unit'] })
                    }
                    style={{
                      padding: '7px 4px',
                      background: 'var(--surface-card)',
                      border: '1px solid var(--border-default)',
                      borderRadius: '6px',
                      color: 'var(--text-secondary)',
                      outline: 'none',
                      width: '100%',
                      fontSize: '11px',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="mg">mg</option>
                    <option value="mcg">mcg</option>
                    <option value="g">g</option>
                  </select>

                  {/* Remove button — visually secondary by default */}
                  <button
                    onClick={() => removeRow(row.id)}
                    disabled={rows.length <= 1}
                    aria-label={`Remove medication ${index + 1}`}
                    style={{
                      padding: '6px 8px',
                      background: 'none',
                      border: '1px solid transparent',
                      borderRadius: '6px',
                      color:
                        rows.length <= 1
                          ? 'var(--border-subtle)'
                          : 'var(--border-strong)',
                      cursor: rows.length <= 1 ? 'default' : 'pointer',
                      transition: 'color 0.15s, border-color 0.15s',
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      opacity: rows.length <= 1 ? 0.3 : 0.45,
                    }}
                    onMouseEnter={e => {
                      if (rows.length > 1) {
                        const el = e.currentTarget as HTMLButtonElement;
                        el.style.color = '#f85149';
                        el.style.borderColor = 'rgba(248,81,73,0.4)';
                        el.style.opacity = '1';
                      }
                    }}
                    onMouseLeave={e => {
                      const el = e.currentTarget as HTMLButtonElement;
                      el.style.color = 'var(--border-strong)';
                      el.style.borderColor = 'transparent';
                      el.style.opacity = rows.length <= 1 ? '0.3' : '0.45';
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* + Add Medication */}
          <button
            onClick={addRow}
            disabled={rows.length >= 10}
            style={{
              width: '100%',
              padding: '8px',
              background: 'none',
              border: '1px dashed var(--border-strong)',
              borderRadius: '6px',
              color: 'var(--text-muted)',
              cursor: rows.length >= 10 ? 'default' : 'pointer',
              fontSize: '12px',
              transition: 'all 0.15s',
              marginBottom: '8px',
            }}
            onMouseEnter={e => {
              if (rows.length < 10) {
                const el = e.currentTarget as HTMLButtonElement;
                el.style.borderColor = 'var(--accent)';
                el.style.color = 'var(--accent)';
              }
            }}
            onMouseLeave={e => {
              const el = e.currentTarget as HTMLButtonElement;
              el.style.borderColor = 'var(--border-strong)';
              el.style.color = 'var(--text-muted)';
            }}
          >
            + Add Medication
          </button>

          {/* Regimen actions: Save Preset + Clear Regimen */}
          <div style={{ display: 'flex', gap: '6px' }}>
            {/* Save Preset */}
            <button
              onClick={() => setShowSaveModal(true)}
              disabled={validRows.length === 0}
              title={validRows.length === 0 ? 'Add at least one medication to save a preset' : 'Save current regimen as a preset'}
              style={{
                flex: 1,
                padding: '7px 10px',
                background: 'none',
                border: `1px solid ${validRows.length > 0 ? 'var(--accent-dim)' : 'var(--border-default)'}`,
                borderRadius: '6px',
                color: validRows.length > 0 ? 'var(--accent)' : 'var(--text-muted)',
                cursor: validRows.length > 0 ? 'pointer' : 'default',
                fontSize: '11px',
                fontWeight: 600,
                letterSpacing: '0.02em',
                transition: 'all 0.15s',
              }}
              onMouseEnter={e => {
                if (validRows.length > 0) {
                  const el = e.currentTarget as HTMLButtonElement;
                  el.style.background = 'var(--accent-glow)';
                  el.style.borderColor = 'var(--accent)';
                }
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLButtonElement;
                el.style.background = 'none';
                el.style.borderColor = validRows.length > 0 ? 'var(--accent-dim)' : 'var(--border-default)';
              }}
            >
              Save Preset
            </button>

            {/* Clear Regimen */}
            <button
              onClick={() => setShowClearModal(true)}
              disabled={!hasAnyContent}
              title={!hasAnyContent ? 'Regimen is already empty' : 'Clear all medications from this session'}
              style={{
                flex: 1,
                padding: '7px 10px',
                background: 'none',
                border: `1px solid ${hasAnyContent ? 'var(--border-strong)' : 'var(--border-default)'}`,
                borderRadius: '6px',
                color: hasAnyContent ? 'var(--text-muted)' : 'var(--border-default)',
                cursor: hasAnyContent ? 'pointer' : 'default',
                fontSize: '11px',
                fontWeight: 500,
                transition: 'all 0.15s',
              }}
              onMouseEnter={e => {
                if (hasAnyContent) {
                  const el = e.currentTarget as HTMLButtonElement;
                  el.style.color = '#f85149';
                  el.style.borderColor = 'rgba(248,81,73,0.4)';
                }
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLButtonElement;
                el.style.color = hasAnyContent ? 'var(--text-muted)' : 'var(--border-default)';
                el.style.borderColor = hasAnyContent ? 'var(--border-strong)' : 'var(--border-default)';
              }}
            >
              Clear Regimen
            </button>
          </div>
        </section>

        {/* ══ GENOTYPE MODIFIER ════════════════════════════════════════════════ */}
        <section>
          <GenotypePGxPanel state={pgxState} onChange={handlePgxChange} />
        </section>

        {/* ══ STEP 2 — PATIENT CONTEXT ════════════════════════════════════════ */}
        <section>
          <StepLabel step={2} title="Patient Context" />

          <div
            style={{
              background: 'var(--surface-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            {/* Smoking Status — toggle card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: '3px',
                  }}
                >
                  Smoking Status
                </div>
                <div
                  style={{
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    lineHeight: 1.5,
                  }}
                  title="Models induction of select metabolic pathways associated with combustion-derived polycyclic aromatic hydrocarbons. Does not apply to nicotine replacement therapy."
                >
                  {smoking
                    ? 'CYP1A2, CYP2E1, UGT1A1/1A4 induction active. Does not apply to NRT.'
                    : 'Applies PAH-mediated CYP1A2 induction modifier at intrinsic layer.'}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', flexShrink: 0 }}>
                <Toggle
                  id="smoking-toggle"
                  checked={smoking}
                  onChange={setSmoking}
                />
                <span
                  style={{
                    fontSize: '9px',
                    fontFamily: 'var(--font-mono)',
                    color: smoking ? 'var(--accent)' : 'var(--text-muted)',
                    letterSpacing: '0.04em',
                    transition: 'color 0.2s',
                  }}
                >
                  {smoking ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>

            {/* Hepatic Impairment */}
            <div>
              <label
                htmlFor="hepatic-select"
                style={{
                  display: 'block',
                  fontSize: '10px',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  marginBottom: '4px',
                  letterSpacing: '0.03em',
                }}
                title="Hepatic impairment reduces first-pass and intrinsic clearance at metabolic pathways. Child-Pugh severity correlates with fm reduction magnitude."
              >
                Hepatic Impairment
              </label>
              <select
                id="hepatic-select"
                value={hepaticImpairment}
                onChange={e =>
                  setHepaticImpairment(e.target.value as typeof hepaticImpairment)
                }
                style={{
                  width: '100%',
                  padding: '7px 8px',
                  background: 'var(--surface-card)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '6px',
                  color: hepaticImpairment ? 'var(--text-primary)' : 'var(--text-muted)',
                  outline: 'none',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <option value="">None</option>
                <option value="mild">Mild (Child-Pugh A)</option>
                <option value="moderate">Moderate (Child-Pugh B)</option>
                <option value="severe">Severe (Child-Pugh C)</option>
              </select>
            </div>

            {/* Renal Impairment */}
            <div>
              <label
                htmlFor="renal-select"
                style={{
                  display: 'block',
                  fontSize: '10px',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  marginBottom: '4px',
                  letterSpacing: '0.03em',
                }}
                title="Renal impairment affects clearance of renally-eliminated drugs and active metabolites. eGFR-based staging applied where renal route fm is defined."
              >
                Renal Impairment
              </label>
              <select
                id="renal-select"
                value={renalImpairment}
                onChange={e =>
                  setRenalImpairment(e.target.value as typeof renalImpairment)
                }
                style={{
                  width: '100%',
                  padding: '7px 8px',
                  background: 'var(--surface-card)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '6px',
                  color: renalImpairment ? 'var(--text-primary)' : 'var(--text-muted)',
                  outline: 'none',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <option value="">None</option>
                <option value="mild">Mild (eGFR 60–89)</option>
                <option value="moderate">Moderate (eGFR 30–59)</option>
                <option value="severe">Severe (eGFR 15–29)</option>
                <option value="esrd">ESRD (&lt;15 / dialysis)</option>
              </select>
            </div>
          </div>
        </section>

        {/* ══ STEP 3 — RUN ANALYSIS ═══════════════════════════════════════════ */}
        <section>
          <StepLabel step={3} title="Run Analysis" />

          <button
            onClick={handleAnalyze}
            disabled={validRows.length < 1 || isLoading}
            style={{
              width: '100%',
              padding: '12px 14px',
              background:
                validRows.length >= 1 ? 'var(--accent-dim)' : 'var(--surface-overlay)',
              border: `1px solid ${validRows.length >= 1 ? 'var(--accent)' : 'var(--border-default)'}`,
              borderRadius: '8px',
              color: validRows.length >= 1 ? '#fff' : 'var(--text-muted)',
              cursor: validRows.length >= 1 && !isLoading ? 'pointer' : 'default',
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '0.03em',
              transition: 'all 0.15s',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '3px',
            }}
            onMouseEnter={e => {
              if (validRows.length >= 1 && !isLoading) {
                (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent)';
              }
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background =
                validRows.length >= 1 ? 'var(--accent-dim)' : 'var(--surface-overlay)';
            }}
          >
            <span>{isLoading ? 'Modeling…' : 'Run Analysis'}</span>

            {isLoading ? null : validRows.length >= 1 ? (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 500,
                  opacity: 0.75,
                  letterSpacing: '0.01em',
                }}
              >
                {validRows.length} Medication{validRows.length !== 1 ? 's' : ''}
                {smoking ? ' · Smoking Active' : ''}
                {pgxState.enabled ? ' · PGx Active' : ''}
                {hepaticImpairment
                  ? ` · Hepatic ${hepaticImpairment.charAt(0).toUpperCase() + hepaticImpairment.slice(1)}`
                  : ''}
                {renalImpairment ? ` · Renal ${renalImpairment.toUpperCase()}` : ''}
              </span>
            ) : (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 400,
                  opacity: 0.6,
                  letterSpacing: '0.01em',
                }}
              >
                Add at least one medication to run analysis
              </span>
            )}
          </button>
        </section>

        {/* ══ SCOPE LIMITATIONS — collapsed, tertiary ═════════════════════════ */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
          <CollapsibleSection
            title={
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  letterSpacing: '0.04em',
                  opacity: 0.8,
                }}
              >
                ⓘ Scope Limitations
              </span>
            }
            defaultOpen={false}
          >
            <p
              style={{
                fontSize: '10px',
                color: 'var(--text-muted)',
                lineHeight: 1.65,
                opacity: 0.85,
              }}
            >
              This engine models pharmacokinetic exposure and pharmacodynamic mechanism
              burden. It does not predict clinical outcomes, adverse event probability,
              or replace clinical judgment. All outputs are investigational and must be
              interpreted by qualified clinicians.
            </p>
          </CollapsibleSection>
        </div>
      </div>

      {/* ── Modals ──────────────────────────────────────────────────────────── */}

      {showClearModal && (
        <ConfirmModal
          title="Clear Current Regimen?"
          body="This will remove all medications from the current session."
          confirmLabel="Clear Regimen"
          destructive
          checkboxLabel="Also reset patient context"
          checkboxChecked={clearAlsoContext}
          onCheckboxChange={setClearAlsoContext}
          onConfirm={handleConfirmClear}
          onCancel={() => {
            setShowClearModal(false);
            setClearAlsoContext(false);
          }}
        />
      )}

      {showSaveModal && (
        <SavePresetModal
          mode="save"
          existingPresets={presets}
          hasValidDrugs={validRows.length > 0}
          onSave={handleSavePreset}
          onCancel={() => setShowSaveModal(false)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title={`Delete preset "${deleteTarget.name}"?`}
          body="This preset will be permanently removed from your saved presets. This action cannot be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={() => handleDeletePreset(deleteTarget.id, deleteTarget.name)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {renameTarget && (
        <SavePresetModal
          mode="rename"
          currentName={renameTarget.name}
          existingPresets={presets}
          onRename={newName => handleRenamePreset(renameTarget.id, newName)}
          onCancel={() => setRenameTarget(null)}
        />
      )}

      {/* ── Toast ───────────────────────────────────────────────────────────── */}
      {toast && <Toast message={toast} />}
    </>
  );
}
