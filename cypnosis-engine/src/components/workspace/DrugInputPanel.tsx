import { useState } from 'react';
import { searchDrugs } from '../../data/drugs/index';
import type { DrugInput, PatientContext } from '../../engine/types';
import type { DrugCard } from '../../data/schema';

interface DrugRow {
  id: string;  // internal row id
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

export function DrugInputPanel({ onAnalyze, isLoading }: Props) {
  const [rows, setRows] = useState<DrugRow[]>([createRow(), createRow()]);
  const [activeAutocomplete, setActiveAutocomplete] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<DrugCard[]>([]);
  const [smoking, setSmoking] = useState(false);
  const [hepaticImpairment, setHepaticImpairment] = useState<'' | 'mild' | 'moderate' | 'severe'>('');
  const [renalImpairment, setRenalImpairment] = useState<'' | 'mild' | 'moderate' | 'severe' | 'esrd'>('');

  const updateRow = (rowId: string, patch: Partial<DrugRow>) => {
    setRows(rows => rows.map(r => r.id === rowId ? { ...r, ...patch } : r));
  };

  const handleDrugNameChange = (rowId: string, value: string) => {
    updateRow(rowId, { drugName: value, drugId: null, resolvedCard: null });
    if (value.trim().length >= 2) {
      const results = searchDrugs(value, 8);
      setSuggestions(results);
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

  const validRows = rows.filter(r => r.drugId !== null);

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
    };
    onAnalyze(inputs, patientContext);
  };

  return (
    <div style={{ padding: '24px' }}>
      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{
          fontSize: '13px',
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          marginBottom: '4px',
        }}>
          Regimen Builder
        </h2>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          Enter medications for mechanism-based PK/PD analysis.
        </p>
      </div>

      {/* Drug Rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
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
            <div style={{
              display: 'grid',
              gridTemplateColumns: '22px 1fr 110px 72px auto',
              gap: '8px',
              alignItems: 'center',
            }}>
              {/* Row number */}
              <span style={{
                fontSize: '10px',
                color: 'var(--text-muted)',
                fontWeight: 700,
                textAlign: 'right',
                paddingRight: '4px',
              }}>
                {index + 1}
              </span>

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
                    // Delay to allow click on suggestion
                    setTimeout(() => setActiveAutocomplete(null), 150);
                  }}
                  placeholder="Drug name..."
                  autoComplete="off"
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    background: 'var(--surface-card)',
                    border: `1px solid ${row.resolvedCard ? 'var(--accent-dim)' : 'var(--border-default)'}`,
                    borderRadius: '6px',
                    color: 'var(--text-primary)',
                    outline: 'none',
                    transition: 'border-color 0.15s',
                    fontSize: '13px',
                  }}
                  onFocusCapture={e => { (e.target as HTMLInputElement).style.borderColor = 'var(--accent)'; }}
                  onBlurCapture={e => {
                    (e.target as HTMLInputElement).style.borderColor = row.resolvedCard ? 'var(--accent-dim)' : 'var(--border-default)';
                  }}
                />

                {/* Resolution indicator */}
                {row.resolvedCard && (
                  <span style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: '10px',
                    color: 'var(--accent)',
                  }}>
                    ✓
                  </span>
                )}

                {/* Autocomplete dropdown */}
                {activeAutocomplete === row.id && suggestions.length > 0 && (
                  <div style={{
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
                  }}>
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
                        }}
                        onMouseEnter={e => { (e.currentTarget).style.background = 'var(--surface-card)'; }}
                        onMouseLeave={e => { (e.currentTarget).style.background = 'none'; }}
                      >
                        <span style={{ fontSize: '13px', fontWeight: 500 }}>{drug.displayName}</span>
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                          {drug.drugClass}
                          {drug.aliases.length > 0 && ` · ${drug.aliases.slice(0, 2).join(', ')}`}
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
                  padding: '8px 10px',
                  background: 'var(--surface-card)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '6px',
                  color: 'var(--text-primary)',
                  outline: 'none',
                  width: '100%',
                  fontSize: '13px',
                }}
              />

              {/* Unit select */}
              <select
                value={row.unit}
                onChange={e => updateRow(row.id, { unit: e.target.value as any })}
                style={{
                  padding: '8px 6px',
                  background: 'var(--surface-card)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '6px',
                  color: 'var(--text-secondary)',
                  outline: 'none',
                  width: '100%',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <option value="mg">mg</option>
                <option value="mcg">mcg</option>
                <option value="g">g</option>
              </select>

              {/* Remove button */}
              <button
                onClick={() => removeRow(row.id)}
                disabled={rows.length <= 1}
                style={{
                  padding: '6px 8px',
                  background: 'none',
                  border: '1px solid var(--border-default)',
                  borderRadius: '6px',
                  color: rows.length <= 1 ? 'var(--border-default)' : 'var(--text-muted)',
                  cursor: rows.length <= 1 ? 'default' : 'pointer',
                  transition: 'color 0.15s, border-color 0.15s',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                }}
                onMouseEnter={e => {
                  if (rows.length > 1) {
                    (e.currentTarget).style.color = '#f85149';
                    (e.currentTarget).style.borderColor = '#f85149';
                  }
                }}
                onMouseLeave={e => {
                  (e.currentTarget).style.color = 'var(--text-muted)';
                  (e.currentTarget).style.borderColor = 'var(--border-default)';
                }}
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Drug */}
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
          marginBottom: '20px',
        }}
        onMouseEnter={e => {
          if (rows.length < 10) {
            (e.currentTarget).style.borderColor = 'var(--accent)';
            (e.currentTarget).style.color = 'var(--accent)';
          }
        }}
        onMouseLeave={e => {
          (e.currentTarget).style.borderColor = 'var(--border-strong)';
          (e.currentTarget).style.color = 'var(--text-muted)';
        }}
      >
        + Add Drug
      </button>

      {/* ── Patient Context ─────────────────────────────────────────────── */}
      <div style={{
        marginBottom: '16px',
        padding: '12px 14px',
        background: 'var(--surface-card)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '8px',
      }}>
        <div style={{
          fontSize: '10px',
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          marginBottom: '10px',
        }}>
          Patient Context
        </div>

        {/* Smoking toggle */}
        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            cursor: 'pointer',
          }}
          title="Models induction of select metabolic pathways associated with combustion-derived polycyclic aromatic hydrocarbons. Does not apply to nicotine replacement therapy."
        >
          <input
            type="checkbox"
            checked={smoking}
            onChange={e => setSmoking(e.target.checked)}
            style={{
              marginTop: '1px',
              cursor: 'pointer',
              accentColor: 'var(--accent)',
              width: '14px',
              height: '14px',
              flexShrink: 0,
            }}
          />
          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', lineHeight: 1.3 }}>
              Smoking (Combustible Tobacco Use)
            </div>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '3px', lineHeight: 1.5 }}>
              {smoking
                ? 'CYP1A2, CYP2E1, UGT1A1/1A4 induction active. Does not apply to NRT.'
                : 'Applies PAH-mediated CYP1A2 induction modifier at intrinsic layer.'}
            </div>
          </div>
        </label>

        {/* Hepatic Impairment */}
        <div style={{ marginTop: '10px' }}>
          <label
            style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}
            title="Hepatic impairment reduces first-pass and intrinsic clearance at metabolic pathways. Child-Pugh severity correlates with fm reduction magnitude."
          >
            Hepatic Impairment
          </label>
          <select
            value={hepaticImpairment}
            onChange={e => setHepaticImpairment(e.target.value as typeof hepaticImpairment)}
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
        <div style={{ marginTop: '8px' }}>
          <label
            style={{ display: 'block', fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}
            title="Renal impairment affects clearance of renally-eliminated drugs and active metabolites. eGFR-based staging applied where renal route fm is defined."
          >
            Renal Impairment
          </label>
          <select
            value={renalImpairment}
            onChange={e => setRenalImpairment(e.target.value as typeof renalImpairment)}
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

      {/* Analyze Button */}
      <button
        onClick={handleAnalyze}
        disabled={validRows.length < 1 || isLoading}
        style={{
          width: '100%',
          padding: '10px 12px',
          background: validRows.length >= 1 ? 'var(--accent-dim)' : 'var(--surface-overlay)',
          border: `1px solid ${validRows.length >= 1 ? 'var(--accent)' : 'var(--border-default)'}`,
          borderRadius: '8px',
          color: validRows.length >= 1 ? '#fff' : 'var(--text-muted)',
          cursor: validRows.length >= 1 && !isLoading ? 'pointer' : 'default',
          fontSize: '13px',
          fontWeight: 600,
          letterSpacing: '0.03em',
          transition: 'all 0.15s',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '2px',
        }}
        onMouseEnter={e => {
          if (validRows.length >= 1 && !isLoading) {
            (e.currentTarget).style.background = 'var(--accent)';
          }
        }}
        onMouseLeave={e => {
          (e.currentTarget).style.background = validRows.length >= 1 ? 'var(--accent-dim)' : 'var(--surface-overlay)';
        }}
      >
        <span>{isLoading ? 'Modeling…' : 'Run Analysis'}</span>
        {!isLoading && validRows.length >= 1 && (
          <span style={{ fontSize: '10px', fontWeight: 500, opacity: 0.75, letterSpacing: '0.01em' }}>
            {validRows.length} Drug{validRows.length !== 1 ? 's' : ''}
            {smoking ? ' · Smoking' : ''}
            {hepaticImpairment ? ` · Hepatic ${hepaticImpairment.charAt(0).toUpperCase() + hepaticImpairment.slice(1)}` : ''}
            {renalImpairment ? ` · Renal ${renalImpairment.toUpperCase()}` : ''}
          </span>
        )}
      </button>

      {/* Drug count note */}
      {validRows.length === 0 && (
        <p style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '10px' }}>
          Enter at least one drug to run the analysis
        </p>
      )}
    </div>
  );
}
