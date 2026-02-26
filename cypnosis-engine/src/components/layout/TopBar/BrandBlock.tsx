interface BrandBlockProps {
  compact?: boolean;
}

export function BrandBlock({ compact = false }: BrandBlockProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
        <span style={{
          fontSize: '16px',
          fontWeight: 800,
          letterSpacing: '-0.03em',
          color: 'var(--text-primary)',
          fontFamily: 'var(--font-mono)',
        }}>
          <span style={{ color: 'var(--accent)', fontWeight: 700 }}>CYP</span>nosis
        </span>
        <span style={{
          fontSize: '10px',
          fontWeight: 600,
          color: 'var(--accent)',
          background: 'var(--accent-glow)',
          padding: '1px 6px',
          borderRadius: '3px',
          border: '1px solid rgba(88,166,255,0.2)',
          fontFamily: 'var(--font-mono)',
        }}>
          v2
        </span>
      </div>

      {!compact && (
        <div style={{
          fontSize: '10px',
          color: 'var(--text-muted)',
          opacity: 0.7,
          letterSpacing: '0.01em',
          lineHeight: 1,
        }}>
          Mechanistic PK/PD Modeling Engine
        </div>
      )}
    </div>
  );
}
