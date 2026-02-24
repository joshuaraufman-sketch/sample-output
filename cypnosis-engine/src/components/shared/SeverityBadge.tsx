import type { SeverityTier } from '../../engine/types';

const TIER_LABELS: Record<SeverityTier, string> = {
  minimal:  'Minimal',
  mild:     'Mild',
  moderate: 'Moderate',
  high:     'High',
  critical: 'Critical',
};

interface Props {
  tier: SeverityTier;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
}

export function SeverityBadge({ tier, size = 'md', showDot = true }: Props) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: size === 'sm' ? '2px 6px' : size === 'lg' ? '5px 12px' : '3px 8px',
        borderRadius: '4px',
        border: `1px solid var(--tier-${tier}-border)`,
        background: `var(--tier-${tier}-bg)`,
        color: `var(--tier-${tier})`,
        fontSize: size === 'sm' ? '10px' : size === 'lg' ? '13px' : '11px',
        fontWeight: 700,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
      }}
    >
      {showDot && (
        <span
          style={{
            width: size === 'sm' ? '5px' : '6px',
            height: size === 'sm' ? '5px' : '6px',
            borderRadius: '50%',
            background: `var(--tier-${tier})`,
            flexShrink: 0,
          }}
        />
      )}
      {TIER_LABELS[tier]}
    </span>
  );
}
