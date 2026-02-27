/**
 * BulkPasteImport — Free-text medication list paste tool.
 *
 * Architectural constraints (non-negotiable):
 *   • UI layer only — no PK engine imports
 *   • Does not import from /engine/* or /lib/modeling
 *   • Does not mutate any modeling store
 *   • Calls onAddRows() with the same DrugRow shape as manual entry
 *   • The PK engine receives structurally identical input either way
 *
 * Data flow:
 *   BulkPasteImport (UI)
 *     ↓ parseMedicationList()
 *   ParsedMedication[] (UI parsing layer)
 *     ↓ user confirms
 *   onAddRows() callback
 *     ↓ DrugInputPanel updates rows state
 *   existing modeling recalculation path (unchanged)
 */

import { useState, useCallback } from 'react';
import type { DrugCard } from '../../data/schema';
import { DRUG_REGISTRY } from '../../data/drugs/index';
import {
  parseMedicationList,
  type ParsedMedication,
} from '../../lib/parsing/medicationParser';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Mirrors the DrugRow shape in DrugInputPanel (sans internal id). */
export interface BulkDrugRow {
  drugName: string;
  drugId: string;
  resolvedCard: DrugCard;
  dose: string;
  unit: 'mg' | 'mcg' | 'g';
}

interface Props {
  /** Called when user clicks "Add to Regimen". Receives confirmed rows only. */
  onAddRows: (rows: BulkDrugRow[]) => void;
  /** Current number of rows in the regimen (to enforce the 10-row cap). */
  currentRowCount: number;
}

// ─── Status badge ─────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<
  ParsedMedication['status'],
  { color: string; label: string; bg: string }
> = {
  matched:      { color: 'var(--accent)',   label: 'Matched',      bg: 'rgba(88,166,255,0.08)' },
  ambiguous:    { color: '#d29922',         label: 'Ambiguous',    bg: 'rgba(210,153,34,0.08)' },
  unrecognized: { color: '#f85149',         label: 'Unrecognized', bg: 'rgba(248,81,73,0.08)' },
};

function StatusBadge({ status }: { status: ParsedMedication['status'] }) {
  const s = STATUS_STYLES[status];
  return (
    <span
      style={{
        fontSize: '9px',
        fontWeight: 700,
        fontFamily: 'var(--font-mono)',
        letterSpacing: '0.05em',
        color: s.color,
        background: s.bg,
        border: `1px solid ${s.color}33`,
        borderRadius: '4px',
        padding: '2px 6px',
        whiteSpace: 'nowrap',
      }}
    >
      {s.label}
    </span>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function BulkPasteImport({ onAddRows, currentRowCount }: Props) {
  const [open, setOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [parsed, setParsed] = useState<ParsedMedication[]>([]);
  const [hasParsed, setHasParsed] = useState(false);
  /** Per-row user selection for ambiguous lines: maps line index → selected DrugCard. */
  const [selections, setSelections] = useState<Record<number, DrugCard>>({});

  const allDrugs = Object.values(DRUG_REGISTRY);
  const MAX_ROWS = 10;
  const slotsRemaining = MAX_ROWS - currentRowCount;

  // ── Parse handler ────────────────────────────────────────────────────────

  const handleParse = useCallback(() => {
    const results = parseMedicationList(rawText, allDrugs);
    setParsed(results);
    setSelections({});
    setHasParsed(true);
  }, [rawText, allDrugs]);

  // ── Selection handler for ambiguous rows ─────────────────────────────────

  const handleSelectAlternative = (index: number, drug: DrugCard) => {
    setSelections(prev => ({ ...prev, [index]: drug }));
  };

  // ── Compute confirmed rows ───────────────────────────────────────────────

  const confirmedRows: BulkDrugRow[] = parsed.flatMap((med, i) => {
    let drug: DrugCard | null = null;

    if (med.status === 'matched' && med.matchedDrug) {
      drug = med.matchedDrug;
    } else if (med.status === 'ambiguous' && selections[i]) {
      drug = selections[i];
    }

    if (!drug) return [];

    return [{
      drugName: drug.displayName,
      drugId: drug.id,
      resolvedCard: drug,
      dose: med.parsedDose !== null ? String(med.parsedDose) : '',
      unit: 'mg' as const,
    }];
  });

  const addableCount = Math.min(confirmedRows.length, slotsRemaining);
  const canAdd = addableCount > 0;

  // ── Add to regimen handler ───────────────────────────────────────────────

  const handleAddToRegimen = () => {
    if (!canAdd) return;
    onAddRows(confirmedRows.slice(0, slotsRemaining));
    // Reset panel after successful import
    setRawText('');
    setParsed([]);
    setSelections({});
    setHasParsed(false);
    setOpen(false);
  };

  // ── Clear handler ────────────────────────────────────────────────────────

  const handleClear = () => {
    setRawText('');
    setParsed([]);
    setSelections({});
    setHasParsed(false);
  };

  // ── Stats ────────────────────────────────────────────────────────────────

  const matchedCount = parsed.filter(m => m.status === 'matched').length;
  const ambiguousCount = parsed.filter(m => m.status === 'ambiguous').length;
  const unrecognizedCount = parsed.filter(m => m.status === 'unrecognized').length;
  const resolvedAmbiguous = Object.keys(selections).length;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div
      style={{
        border: '1px solid var(--border-default)',
        borderRadius: '8px',
        overflow: 'hidden',
        background: 'var(--surface-raised)',
        marginBottom: '12px',
      }}
    >
      {/* ── Header / toggle ─────────────────────────────────────────────── */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          background: 'none',
          border: 'none',
          borderBottom: open ? '1px solid var(--border-subtle)' : 'none',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
          textAlign: 'left',
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--surface-card)'; }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
        aria-expanded={open}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--text-muted)',
            }}
          >
            Paste Medication List
          </span>
          {hasParsed && parsed.length > 0 && (
            <span
              style={{
                fontSize: '9px',
                fontFamily: 'var(--font-mono)',
                background: 'var(--surface-overlay)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '3px',
                padding: '1px 5px',
                color: 'var(--text-muted)',
              }}
            >
              {parsed.length} line{parsed.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        <span
          aria-hidden="true"
          style={{
            color: 'var(--text-muted)',
            fontSize: '11px',
            transform: open ? 'rotate(0deg)' : 'rotate(-90deg)',
            transition: 'transform 0.2s',
            display: 'inline-block',
          }}
        >
          ▾
        </span>
      </button>

      {/* ── Panel body ──────────────────────────────────────────────────── */}
      {open && (
        <div style={{ padding: '14px' }}>

          {/* Textarea */}
          <textarea
            value={rawText}
            onChange={e => { setRawText(e.target.value); setHasParsed(false); setParsed([]); setSelections({}); }}
            placeholder={
              'Paste medications one per line, e.g.:\n' +
              'Fluoxetine 20 mg\n' +
              'Sertraline 100mg daily\n' +
              'Atorvastatin 40 mg tablet'
            }
            rows={5}
            spellCheck={false}
            style={{
              width: '100%',
              padding: '10px 12px',
              background: 'var(--surface-card)',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontFamily: 'var(--font-mono)',
              lineHeight: 1.6,
              resize: 'vertical',
              outline: 'none',
              boxSizing: 'border-box',
              transition: 'border-color 0.15s',
            }}
            onFocus={e => { (e.target as HTMLTextAreaElement).style.borderColor = 'var(--accent)'; }}
            onBlur={e => { (e.target as HTMLTextAreaElement).style.borderColor = 'var(--border-default)'; }}
          />

          {/* Action row: Parse + Clear */}
          <div style={{ display: 'flex', gap: '6px', marginTop: '8px' }}>
            <button
              onClick={handleParse}
              disabled={rawText.trim().length === 0}
              style={{
                flex: 1,
                padding: '8px 12px',
                background: rawText.trim() ? 'var(--accent-dim)' : 'var(--surface-overlay)',
                border: `1px solid ${rawText.trim() ? 'var(--accent)' : 'var(--border-default)'}`,
                borderRadius: '6px',
                color: rawText.trim() ? '#fff' : 'var(--text-muted)',
                cursor: rawText.trim() ? 'pointer' : 'default',
                fontSize: '12px',
                fontWeight: 600,
                transition: 'all 0.15s',
              }}
              onMouseEnter={e => {
                if (rawText.trim()) (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLButtonElement).style.background = rawText.trim() ? 'var(--accent-dim)' : 'var(--surface-overlay)';
              }}
            >
              Parse Medications
            </button>

            {hasParsed && (
              <button
                onClick={handleClear}
                style={{
                  padding: '8px 12px',
                  background: 'none',
                  border: '1px solid var(--border-default)',
                  borderRadius: '6px',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#f85149'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(248,81,73,0.4)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)'; }}
              >
                Clear
              </button>
            )}
          </div>

          {/* Preview grid */}
          {hasParsed && parsed.length > 0 && (
            <div style={{ marginTop: '14px' }}>

              {/* Stats row */}
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  marginBottom: '10px',
                  fontSize: '10px',
                  color: 'var(--text-muted)',
                }}
              >
                {matchedCount > 0 && (
                  <span style={{ color: 'var(--accent)' }}>
                    {matchedCount} matched
                  </span>
                )}
                {ambiguousCount > 0 && (
                  <span style={{ color: '#d29922' }}>
                    {ambiguousCount - resolvedAmbiguous > 0
                      ? `${ambiguousCount - resolvedAmbiguous} need review`
                      : `${ambiguousCount} resolved`}
                  </span>
                )}
                {unrecognizedCount > 0 && (
                  <span style={{ color: '#f85149' }}>
                    {unrecognizedCount} unrecognized
                  </span>
                )}
              </div>

              {/* Table */}
              <div
                role="table"
                aria-label="Parsed medication preview"
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  fontSize: '11px',
                }}
              >
                {/* Header */}
                <div
                  role="row"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '2fr 2fr 60px 55px 90px',
                    gap: '8px',
                    padding: '7px 10px',
                    background: 'var(--surface-overlay)',
                    borderBottom: '1px solid var(--border-subtle)',
                    color: 'var(--text-muted)',
                    fontWeight: 700,
                    fontSize: '9px',
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  <span role="columnheader">Original Line</span>
                  <span role="columnheader">Recognized Drug</span>
                  <span role="columnheader">Dose</span>
                  <span role="columnheader">Form.</span>
                  <span role="columnheader">Status</span>
                </div>

                {/* Rows */}
                {parsed.map((med, i) => (
                  <div
                    key={i}
                    role="row"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '2fr 2fr 60px 55px 90px',
                      gap: '8px',
                      padding: '8px 10px',
                      borderBottom: i < parsed.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                      background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.015)',
                      alignItems: 'center',
                    }}
                  >
                    {/* Original line */}
                    <span
                      role="cell"
                      style={{
                        color: 'var(--text-secondary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '10px',
                      }}
                      title={med.originalLine}
                    >
                      {med.originalLine}
                    </span>

                    {/* Recognized drug / ambiguity dropdown */}
                    <div role="cell">
                      {med.status === 'matched' && med.matchedDrug ? (
                        <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                          {med.matchedDrug.displayName}
                        </span>
                      ) : med.status === 'ambiguous' && med.alternatives.length > 0 ? (
                        <select
                          value={selections[i]?.id ?? ''}
                          onChange={e => {
                            const drug = DRUG_REGISTRY[e.target.value];
                            if (drug) handleSelectAlternative(i, drug);
                          }}
                          aria-label={`Select drug for: ${med.originalLine}`}
                          style={{
                            width: '100%',
                            padding: '4px 6px',
                            background: 'var(--surface-card)',
                            border: '1px solid #d2992280',
                            borderRadius: '4px',
                            color: selections[i] ? 'var(--text-primary)' : '#d29922',
                            fontSize: '11px',
                            cursor: 'pointer',
                            outline: 'none',
                          }}
                        >
                          <option value="">— Select drug —</option>
                          {med.alternatives.map(alt => (
                            <option key={alt.id} value={alt.id}>
                              {alt.displayName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                          Unrecognized Medication
                        </span>
                      )}
                    </div>

                    {/* Dose */}
                    <span role="cell" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                      {med.parsedDose !== null ? `${med.parsedDose} mg` : '—'}
                    </span>

                    {/* Formulation flag */}
                    <span role="cell" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: '10px' }}>
                      {med.formulationFlag ?? '—'}
                    </span>

                    {/* Status badge */}
                    <span role="cell">
                      <StatusBadge status={med.status} />
                    </span>
                  </div>
                ))}
              </div>

              {/* Slot warning */}
              {confirmedRows.length > slotsRemaining && slotsRemaining < 10 && (
                <p
                  style={{
                    marginTop: '8px',
                    fontSize: '10px',
                    color: '#d29922',
                    lineHeight: 1.5,
                  }}
                >
                  Regimen is limited to 10 medications.{' '}
                  {confirmedRows.length - slotsRemaining} drug
                  {confirmedRows.length - slotsRemaining !== 1 ? 's' : ''} will be skipped.
                </p>
              )}

              {/* Add to Regimen */}
              <button
                onClick={handleAddToRegimen}
                disabled={!canAdd}
                style={{
                  width: '100%',
                  marginTop: '10px',
                  padding: '9px 12px',
                  background: canAdd ? 'var(--accent-dim)' : 'var(--surface-overlay)',
                  border: `1px solid ${canAdd ? 'var(--accent)' : 'var(--border-default)'}`,
                  borderRadius: '6px',
                  color: canAdd ? '#fff' : 'var(--text-muted)',
                  cursor: canAdd ? 'pointer' : 'default',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => {
                  if (canAdd) (e.currentTarget as HTMLButtonElement).style.background = 'var(--accent)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLButtonElement).style.background = canAdd ? 'var(--accent-dim)' : 'var(--surface-overlay)';
                }}
              >
                {canAdd
                  ? `Add ${addableCount} Medication${addableCount !== 1 ? 's' : ''} to Regimen`
                  : ambiguousCount > resolvedAmbiguous
                    ? 'Resolve ambiguous medications to continue'
                    : 'No recognized medications to add'}
              </button>

              {/* Unrecognized note */}
              {unrecognizedCount > 0 && (
                <p
                  style={{
                    marginTop: '8px',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    lineHeight: 1.5,
                  }}
                >
                  {unrecognizedCount} line{unrecognizedCount !== 1 ? 's' : ''} could not be matched
                  to any drug in the database and will be skipped. Check spelling or add manually.
                </p>
              )}
            </div>
          )}

          {hasParsed && parsed.length === 0 && (
            <p
              style={{
                marginTop: '10px',
                fontSize: '11px',
                color: 'var(--text-muted)',
                textAlign: 'center',
              }}
            >
              No medication lines found. Check your input.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
