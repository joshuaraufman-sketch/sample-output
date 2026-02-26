/**
 * DrugImpactSection
 *
 * Renders the "Drug-Level Exposure Impact" section inside Step 4 results.
 *
 * Responsibilities:
 *   - Maintains per-card expanded/collapsed state.
 *   - Initializes expansion via computeDefaultExpansion on first render.
 *   - Re-computes auto-expansion only when `computationKey` changes
 *     (i.e. a new model run) — never on user toggles.
 *   - Renders "none" tier drugs as a grouped collapsible list, not full cards.
 *
 * State model:
 *   expandedIds: Set<string>    — IDs of currently expanded cards
 *   noneGroupOpen: boolean      — whether the "none" group is expanded
 *
 * Auto-expansion is decoupled from user interaction: toggling a card
 * adds/removes from expandedIds without resetting other cards.
 */

import { useState, useRef, useEffect } from 'react';
import {
  type DrugResult,
  computeDefaultExpansion,
  applyExpansionPreference,
} from '../../utils/computeDefaultExpansion';
import { DrugImpactCard } from './DrugImpactCard';
import type { DefaultCardExpansion } from '../../utils/defaultSettings';

interface Props {
  drugs: DrugResult[];
  /**
   * Opaque key that changes on each new model computation.
   * When this value changes, auto-expansion is re-computed and
   * user toggle state is reset to the deterministic default.
   */
  computationKey: string;
  /**
   * User-configured expansion preference from Settings.
   * When provided, overrides the intelligent tier-based default logic.
   * Still only applied on new computationKey — user manual toggles are preserved.
   */
  expansionPreference?: DefaultCardExpansion;
}

/** Compute the initial/reset expansion set, respecting user preference. */
function computeExpansion(drugs: DrugResult[], preference?: DefaultCardExpansion): Set<string> {
  // 'severeAndModerate' is the semantic equivalent of the default intelligent logic
  if (!preference || preference === 'severeAndModerate') {
    return computeDefaultExpansion(drugs);
  }
  return applyExpansionPreference(drugs, preference);
}

export function DrugImpactSection({ drugs, computationKey, expansionPreference }: Props) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => computeExpansion(drugs, expansionPreference)
  );
  const [noneGroupOpen, setNoneGroupOpen] = useState(false);

  // Track previous computationKey to detect new model runs.
  // Re-compute auto-expansion when the key changes; ignore user-triggered renders.
  const prevKeyRef = useRef(computationKey);
  useEffect(() => {
    if (computationKey !== prevKeyRef.current) {
      prevKeyRef.current = computationKey;
      setExpandedIds(computeExpansion(drugs, expansionPreference));
      setNoneGroupOpen(false);
    }
  }, [computationKey, drugs, expansionPreference]);

  const noneGroup = drugs.filter(d => d.shiftTier === 'none');
  const mainDrugs = drugs.filter(d => d.shiftTier !== 'none');

  if (drugs.length === 0) return null;

  function toggleCard(id: string) {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <div
      style={{ marginTop: '20px' }}
      role="region"
      aria-label="Drug-Level Exposure Impact"
    >
      {/* ── Section header ─────────────────────────────────────────────── */}
      <div style={{ marginBottom: '14px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: '8px',
            marginBottom: '3px',
          }}
        >
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '0.04em',
            }}
          >
            Drug-Level Exposure Impact
          </span>
          <span
            style={{
              fontSize: '10px',
              color: 'var(--text-muted)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            {mainDrugs.length} agent{mainDrugs.length !== 1 ? 's' : ''}
            {noneGroup.length > 0 ? ` · ${noneGroup.length} no-shift` : ''}
          </span>
        </div>
        <p style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Mechanistic summary and dose-equivalent interpretation.
        </p>
      </div>

      {/* ── Drug cards (all tiers except none) ────────────────────────── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {mainDrugs.map(drug => (
          <DrugImpactCard
            key={drug.id}
            drug={drug}
            isExpanded={expandedIds.has(drug.id)}
            onToggle={() => toggleCard(drug.id)}
          />
        ))}
      </div>

      {/* ── None group: "No Significant Exposure Shifts (N)" ──────────── */}
      {noneGroup.length > 0 && (
        <div style={{ marginTop: '16px' }}>
          <button
            onClick={() => setNoneGroupOpen(o => !o)}
            aria-expanded={noneGroupOpen}
            aria-label={`No Significant Exposure Shifts — ${noneGroup.length} drug${noneGroup.length !== 1 ? 's' : ''}. ${noneGroupOpen ? 'Collapse' : 'Expand'}.`}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 14px',
              background: 'var(--surface-overlay)',
              border: '1px solid var(--border-subtle)',
              borderRadius: noneGroupOpen ? '8px 8px 0 0' : '8px',
              cursor: 'pointer',
              color: 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: 600,
              textAlign: 'left',
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background =
                'var(--surface-card)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background =
                'var(--surface-overlay)';
            }}
          >
            <span
              aria-hidden="true"
              style={{
                fontSize: '11px',
                transform: noneGroupOpen ? 'rotate(0deg)' : 'rotate(-90deg)',
                transition: 'transform 0.2s',
              }}
            >
              ▾
            </span>
            No Significant Exposure Shifts ({noneGroup.length})
          </button>

          {noneGroupOpen && (
            <div
              style={{
                background: 'var(--surface-overlay)',
                border: '1px solid var(--border-subtle)',
                borderTop: 'none',
                borderRadius: '0 0 8px 8px',
                padding: '10px 14px',
              }}
            >
              {noneGroup.map((drug, idx) => (
                <div
                  key={drug.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '5px 0',
                    fontSize: '12px',
                    borderBottom:
                      idx < noneGroup.length - 1
                        ? '1px solid var(--border-subtle)'
                        : 'none',
                  }}
                >
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {drug.name}
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {drug.modeledExposurePercent}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
