import { useSettings } from '../../../context/SettingsContext';

export function SettingsButton() {
  const { openPanel } = useSettings();

  return (
    <button
      onClick={openPanel}
      aria-label="Settings"
      title="Settings"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '32px',
        height: '32px',
        minWidth: '32px',
        padding: 0,
        background: 'transparent',
        border: '1px solid transparent',
        borderRadius: '6px',
        color: 'var(--text-muted)',
        fontSize: '15px',
        cursor: 'pointer',
        transition: 'border-color 0.15s ease-in-out, color 0.15s ease-in-out, background 0.15s ease-in-out',
      }}
      onMouseEnter={e => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.style.borderColor = 'var(--border-default)';
        btn.style.color = 'var(--text-secondary)';
        btn.style.background = 'var(--surface-overlay)';
      }}
      onMouseLeave={e => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.style.borderColor = 'transparent';
        btn.style.color = 'var(--text-muted)';
        btn.style.background = 'transparent';
      }}
    >
      ⚙
    </button>
  );
}
