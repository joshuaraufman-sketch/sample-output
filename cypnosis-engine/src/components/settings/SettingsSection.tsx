import type { ReactNode } from 'react';

interface Props {
  title: string;
  children: ReactNode;
}

/** Titled section block inside the Settings panel. */
export function SettingsSection({ title, children }: Props) {
  return (
    <div style={{ marginBottom: '28px' }}>
      <div style={{
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--text-muted)',
        paddingBottom: '8px',
        marginBottom: '14px',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}
