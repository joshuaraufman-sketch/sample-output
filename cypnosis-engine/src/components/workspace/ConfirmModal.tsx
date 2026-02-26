/**
 * ConfirmModal
 *
 * Reusable accessible confirmation dialog.
 *
 * Features:
 *   - ESC key closes (calls onCancel)
 *   - Click outside backdrop closes
 *   - Cancel button receives focus on mount
 *   - Optional checkbox for secondary actions (e.g. "Also reset patient context")
 *   - Destructive mode styles the confirm button in muted red
 */

import { useEffect, useRef } from 'react';

interface Props {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Styles confirm button in muted red */
  destructive?: boolean;
  /** Optional secondary checkbox rendered between body and buttons */
  checkboxLabel?: string;
  checkboxChecked?: boolean;
  onCheckboxChange?: (checked: boolean) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  title,
  body,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  checkboxLabel,
  checkboxChecked,
  onCheckboxChange,
  onConfirm,
  onCancel,
}: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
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
          width: '360px',
          maxWidth: 'calc(100vw - 32px)',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
        }}
      >
        <h2
          id="confirm-dialog-title"
          style={{
            fontSize: '15px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: '10px',
            lineHeight: 1.3,
          }}
        >
          {title}
        </h2>

        <p
          style={{
            fontSize: '12px',
            color: 'var(--text-secondary)',
            lineHeight: 1.65,
            marginBottom: checkboxLabel ? '14px' : '20px',
          }}
        >
          {body}
        </p>

        {checkboxLabel && (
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
              checked={checkboxChecked ?? false}
              onChange={e => onCheckboxChange?.(e.target.checked)}
              style={{
                accentColor: 'var(--accent)',
                width: '14px',
                height: '14px',
                flexShrink: 0,
                cursor: 'pointer',
              }}
            />
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {checkboxLabel}
            </span>
          </label>
        )}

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
              transition: 'border-color 0.15s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-strong)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)'; }}
          >
            {cancelLabel}
          </button>

          <button
            onClick={onConfirm}
            style={{
              padding: '8px 16px',
              background: destructive ? 'rgba(248, 81, 73, 0.10)' : 'var(--accent-dim)',
              border: `1px solid ${destructive ? 'rgba(248, 81, 73, 0.35)' : 'var(--accent)'}`,
              borderRadius: '6px',
              color: destructive ? '#f85149' : '#fff',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => {
              const el = e.currentTarget as HTMLButtonElement;
              el.style.background = destructive ? 'rgba(248, 81, 73, 0.18)' : 'var(--accent)';
            }}
            onMouseLeave={e => {
              const el = e.currentTarget as HTMLButtonElement;
              el.style.background = destructive ? 'rgba(248, 81, 73, 0.10)' : 'var(--accent-dim)';
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
