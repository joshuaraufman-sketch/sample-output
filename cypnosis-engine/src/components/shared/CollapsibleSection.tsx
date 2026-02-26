import { useState, type ReactNode } from 'react';

interface Props {
  title: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  badge?: ReactNode;
}

export function CollapsibleSection({ title, defaultOpen = true, children, badge }: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div style={{
      border: '1px solid var(--border-default)',
      borderRadius: '10px',
      overflow: 'hidden',
      background: 'var(--surface-raised)',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 18px',
          background: 'none',
          border: 'none',
          color: 'var(--text-primary)',
          cursor: 'pointer',
          textAlign: 'left',
          borderBottom: open ? '1px solid var(--border-subtle)' : 'none',
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--surface-card)'; }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'none'; }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.04em',
            color: 'var(--text-primary)',
          }}>
            {title}
          </span>
          {badge}
        </div>
        <span style={{
          color: 'var(--text-muted)',
          fontSize: '12px',
          transform: open ? 'rotate(0deg)' : 'rotate(-90deg)',
          transition: 'transform 0.2s',
          display: 'flex',
          alignItems: 'center',
        }}>
          ▾
        </span>
      </button>
      {open && (
        <div style={{ padding: '16px 18px' }}>
          {children}
        </div>
      )}
    </div>
  );
}
