interface MonteCarloToggleProps {
  enabled: boolean;
  onToggle: () => void;
}

export function MonteCarloToggle({ enabled, onToggle }: MonteCarloToggleProps) {
  return (
    <button
      role="switch"
      aria-checked={enabled}
      aria-label="Monte Carlo simulation mode"
      onClick={onToggle}
      title="Enables stochastic simulation across multiple trials. May increase compute time."
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        padding: '5px 11px',
        borderRadius: '20px',
        border: `1px solid ${enabled ? 'rgba(210,153,34,0.45)' : 'var(--border-default)'}`,
        background: enabled ? 'rgba(210,153,34,0.1)' : 'var(--surface-overlay)',
        color: enabled ? '#d29922' : 'var(--text-muted)',
        fontSize: '11px',
        fontWeight: 600,
        cursor: 'pointer',
        transition: 'all 0.15s ease-in-out',
        boxShadow: enabled ? '0 0 10px rgba(210,153,34,0.12)' : 'none',
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
        fontFamily: 'inherit',
      }}
    >
      <span style={{
        width: '6px',
        height: '6px',
        borderRadius: '50%',
        background: enabled ? '#d29922' : 'var(--border-strong)',
        display: 'inline-block',
        flexShrink: 0,
        boxShadow: enabled ? '0 0 5px rgba(210,153,34,0.7)' : 'none',
        transition: 'all 0.15s ease-in-out',
      }} />
      Monte Carlo:{' '}
      <span style={{ fontWeight: 700 }}>{enabled ? 'ON' : 'OFF'}</span>
    </button>
  );
}
