import { useState, useEffect } from 'react';
import { BrandBlock } from './BrandBlock';
import { MonteCarloToggle } from './MonteCarloToggle';
import { StatusIndicator } from './StatusIndicator';
import type { StatusState } from './StatusIndicator';
import { SystemMetadata } from './SystemMetadata';
import { SettingsButton } from './SettingsButton';

export const TOPBAR_HEIGHT = 56;

interface TopBarProps {
  monteCarlo: boolean;
  onToggleMonteCarlo: () => void;
  isLoading: boolean;
  hasResult: boolean;
}

function useIsCompact(breakpoint = 1024): boolean {
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < breakpoint,
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const handler = (e: MediaQueryListEvent) => setCompact(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [breakpoint]);

  return compact;
}

function deriveStatus(isLoading: boolean, hasResult: boolean): StatusState {
  if (isLoading) return 'running';
  if (hasResult) return 'complete';
  return 'ready';
}

export function TopBar({ monteCarlo, onToggleMonteCarlo, isLoading, hasResult }: TopBarProps) {
  const isCompact = useIsCompact();
  const status = deriveStatus(isLoading, hasResult);

  return (
    <header style={{
      background: 'var(--surface-raised)',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
      padding: '0 24px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      height: `${TOPBAR_HEIGHT}px`,
      flexShrink: 0,
      position: 'sticky',
      top: 0,
      zIndex: 50,
    }}>
      {/* Left: Brand identity */}
      <BrandBlock compact={isCompact} />

      {/* Right: Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>

        {/* Runtime cluster: Monte Carlo + Status */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          paddingRight: '12px',
          borderRight: '1px solid var(--border-subtle)',
        }}>
          <MonteCarloToggle enabled={monteCarlo} onToggle={onToggleMonteCarlo} />
          {!isCompact && <StatusIndicator status={status} />}
        </div>

        {/* System metadata (hidden on compact) */}
        {!isCompact && (
          <div style={{
            paddingRight: '12px',
            borderRight: '1px solid var(--border-subtle)',
          }}>
            <SystemMetadata />
          </div>
        )}

        {/* Settings icon */}
        <SettingsButton />
      </div>
    </header>
  );
}
