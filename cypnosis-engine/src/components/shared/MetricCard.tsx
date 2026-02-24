import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  subtext?: string;
  accent?: boolean;
  mono?: boolean;
}

export function MetricCard({ label, value, subtext, accent, mono }: Props) {
  return (
    <div style={{
      background: 'var(--surface-card)',
      border: '1px solid var(--border-default)',
      borderRadius: '8px',
      padding: '14px 16px',
    }}>
      <div style={{
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--text-muted)',
        marginBottom: '6px',
      }}>
        {label}
      </div>
      <div style={{
        fontSize: '22px',
        fontWeight: 700,
        letterSpacing: '-0.02em',
        fontFamily: mono ? 'var(--font-mono)' : undefined,
        color: accent ? 'var(--accent)' : 'var(--text-primary)',
        lineHeight: 1.2,
      }}>
        {value}
      </div>
      {subtext && (
        <div style={{
          fontSize: '11px',
          color: 'var(--text-muted)',
          marginTop: '4px',
        }}>
          {subtext}
        </div>
      )}
    </div>
  );
}
