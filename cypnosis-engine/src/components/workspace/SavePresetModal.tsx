/**
 * SavePresetModal
 *
 * Handles both "Save Preset" (save mode) and "Rename Preset" (rename mode).
 *
 * Save mode:
 *   - Name field (required)
 *   - Description field (optional)
 *   - "Include patient context" checkbox (default checked)
 *   - Duplicate name → inline overwrite flow
 *
 * Rename mode:
 *   - Name field only (pre-filled with current name)
 *   - Duplicate name → inline overwrite flow
 *
 * Accessibility: ESC closes, name input focused on mount.
 */

import { useEffect, useRef, useState } from 'react';
import type { RegimenPreset } from '../../utils/presetsStorage';

// ── Shared inline styles ────────────────────────────────────────────────────

const inputStyle = (hasError: boolean): React.CSSProperties => ({
  width: '100%',
  padding: '9px 11px',
  background: 'var(--surface-card)',
  border: `1px solid ${hasError ? 'rgba(248, 81, 73, 0.5)' : 'var(--border-default)'}`,
  borderRadius: '6px',
  color: 'var(--text-primary)',
  fontSize: '13px',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s',
});

const fieldLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '10px',
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: 'var(--text-muted)',
  marginBottom: '5px',
};

// ── Types ───────────────────────────────────────────────────────────────────

interface SaveMode {
  mode: 'save';
  existingPresets: RegimenPreset[];
  hasValidDrugs: boolean;
  onSave: (name: string, description: string, includeContext: boolean) => void;
}

interface RenameMode {
  mode: 'rename';
  currentName: string;
  existingPresets: RegimenPreset[];
  onRename: (newName: string) => void;
}

type Props = (SaveMode | RenameMode) & {
  onCancel: () => void;
};

// ── Overwrite sub-dialog ────────────────────────────────────────────────────

function OverwriteConfirm({
  name,
  onConfirm,
  onCancel,
}: {
  name: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Overwrite preset confirmation"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 400,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={e => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div
        style={{
          background: 'var(--surface-raised)',
          border: '1px solid var(--border-default)',
          borderRadius: '12px',
          padding: '24px',
          width: '340px',
          maxWidth: 'calc(100vw - 32px)',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
        }}
      >
        <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '10px' }}>
          Overwrite Preset?
        </h2>
        <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.65, marginBottom: '20px' }}>
          A preset named <strong style={{ color: 'var(--text-primary)' }}>"{name}"</strong> already exists.
          Overwriting cannot be undone.
        </p>
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button
            ref={cancelRef}
            onClick={onCancel}
            style={{
              padding: '8px 16px',
              background: 'none',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 500,
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            style={{
              padding: '8px 16px',
              background: 'rgba(248, 81, 73, 0.10)',
              border: '1px solid rgba(248, 81, 73, 0.35)',
              borderRadius: '6px',
              color: '#f85149',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            Overwrite
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main modal ──────────────────────────────────────────────────────────────

export function SavePresetModal(props: Props) {
  const { onCancel } = props;
  const [name, setName] = useState(props.mode === 'rename' ? props.currentName : '');
  const [description, setDescription] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [showOverwrite, setShowOverwrite] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    if (props.mode === 'rename') {
      // Select all text so user can easily replace
      nameRef.current?.select();
    }
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onCancel, props.mode]);

  const trimmed = name.trim();

  // A duplicate exists if another preset (different id from current when renaming) shares the name
  const isDuplicate = trimmed.length > 0 && props.existingPresets.some(p => {
    if (props.mode === 'rename') {
      return p.name === trimmed && p.name !== props.currentName;
    }
    return p.name === trimmed;
  });

  const isNameEmpty = trimmed.length === 0;
  const isNoDrugs = props.mode === 'save' && !props.hasValidDrugs;

  const canSave = !isNameEmpty && !isDuplicate && !isNoDrugs;

  const commit = () => {
    if (props.mode === 'save') {
      props.onSave(trimmed, description.trim(), includeContext);
    } else {
      props.onRename(trimmed);
    }
  };

  const handlePrimaryAction = () => {
    if (!canSave && !isDuplicate) return;
    if (isDuplicate) {
      setShowOverwrite(true);
    } else {
      commit();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (canSave || isDuplicate)) handlePrimaryAction();
  };

  if (showOverwrite) {
    return (
      <OverwriteConfirm
        name={trimmed}
        onConfirm={commit}
        onCancel={() => setShowOverwrite(false)}
      />
    );
  }

  const primaryLabel = props.mode === 'save'
    ? (isDuplicate ? 'Overwrite' : 'Save')
    : (isDuplicate ? 'Overwrite' : 'Rename');

  const primaryDisabled = isNameEmpty || isNoDrugs;

  const primaryStyle: React.CSSProperties = isDuplicate
    ? {
        padding: '8px 16px',
        background: 'rgba(210, 153, 34, 0.10)',
        border: '1px solid rgba(210, 153, 34, 0.35)',
        borderRadius: '6px',
        color: 'var(--tier-moderate)',
        cursor: 'pointer',
        fontSize: '12px',
        fontWeight: 600,
      }
    : {
        padding: '8px 16px',
        background: primaryDisabled ? 'var(--surface-overlay)' : 'var(--accent-dim)',
        border: `1px solid ${primaryDisabled ? 'var(--border-default)' : 'var(--accent)'}`,
        borderRadius: '6px',
        color: primaryDisabled ? 'var(--text-muted)' : '#fff',
        cursor: primaryDisabled ? 'default' : 'pointer',
        fontSize: '12px',
        fontWeight: 600,
      };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-preset-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 300,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(2px)',
      }}
      onClick={e => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div
        style={{
          background: 'var(--surface-raised)',
          border: '1px solid var(--border-default)',
          borderRadius: '12px',
          padding: '24px',
          width: '400px',
          maxWidth: 'calc(100vw - 32px)',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
        }}
      >
        <h2
          id="save-preset-title"
          style={{
            fontSize: '15px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: '18px',
          }}
        >
          {props.mode === 'save' ? 'Save Preset Regimen' : 'Rename Preset'}
        </h2>

        {/* Name */}
        <div style={{ marginBottom: '12px' }}>
          <label style={fieldLabelStyle} htmlFor="preset-name-input">
            Preset Name{' '}
            <span style={{ color: '#f85149', fontWeight: 400 }}>*</span>
          </label>
          <input
            id="preset-name-input"
            ref={nameRef}
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder='e.g. "Psych Polypharmacy A"'
            maxLength={60}
            style={inputStyle(isDuplicate)}
          />
          {isDuplicate && (
            <p style={{ fontSize: '10px', color: 'rgba(210, 153, 34, 0.9)', marginTop: '4px' }}>
              A preset with this name already exists — confirm to overwrite.
            </p>
          )}
          {isNoDrugs && props.mode === 'save' && (
            <p style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Add at least one medication before saving.
            </p>
          )}
        </div>

        {/* Description — save mode only */}
        {props.mode === 'save' && (
          <div style={{ marginBottom: '14px' }}>
            <label style={fieldLabelStyle} htmlFor="preset-desc-input">
              Description{' '}
              <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>
                (optional)
              </span>
            </label>
            <input
              id="preset-desc-input"
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Brief notes about this regimen…"
              maxLength={120}
              style={inputStyle(false)}
            />
          </div>
        )}

        {/* Include patient context — save mode only */}
        {props.mode === 'save' && (
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '20px',
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <input
              type="checkbox"
              checked={includeContext}
              onChange={e => setIncludeContext(e.target.checked)}
              style={{
                accentColor: 'var(--accent)',
                width: '14px',
                height: '14px',
                flexShrink: 0,
                cursor: 'pointer',
              }}
            />
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Include patient context (smoking, hepatic, renal)
            </span>
          </label>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
          <button
            onClick={onCancel}
            style={{
              padding: '8px 16px',
              background: 'none',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 500,
            }}
          >
            Cancel
          </button>
          <button
            onClick={handlePrimaryAction}
            disabled={primaryDisabled && !isDuplicate}
            style={primaryStyle}
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
