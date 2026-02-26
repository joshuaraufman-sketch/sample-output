export type StatusState = 'ready' | 'running' | 'complete';

interface StatusIndicatorProps {
  status: StatusState;
}

const STATUS_CONFIG: Record<StatusState, { label: string; color: string }> = {
  ready:    { label: 'Ready',               color: '#3fb950' },
  running:  { label: 'Running',             color: '#d29922' },
  complete: { label: 'Simulation Complete', color: '#58a6ff' },
};

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const { label, color } = STATUS_CONFIG[status];

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
      <span style={{
        width: '6px',
        height: '6px',
        borderRadius: '50%',
        background: color,
        display: 'inline-block',
        flexShrink: 0,
        boxShadow: `0 0 5px ${color}90`,
        transition: 'background 0.2s ease-in-out',
      }} />
      <span style={{
        fontSize: '10px',
        color: 'var(--text-muted)',
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
      }}>
        {label}
      </span>
    </div>
  );
}
