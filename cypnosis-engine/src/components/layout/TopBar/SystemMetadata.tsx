import { ENGINE_VERSION } from '../../../engine/index';
import { DRUG_COUNT } from '../../../data/drugs/index';

export function SystemMetadata() {
  return (
    <div style={{
      fontSize: '10px',
      fontFamily: 'var(--font-mono)',
      color: 'var(--text-muted)',
      opacity: 0.65,
      letterSpacing: '0.01em',
      whiteSpace: 'nowrap',
    }}>
      Engine v{ENGINE_VERSION} · {DRUG_COUNT} Compound Library
    </div>
  );
}
