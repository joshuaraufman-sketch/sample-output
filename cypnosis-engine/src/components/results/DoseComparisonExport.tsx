import { useState } from 'react';

// ── Types ─────────────────────────────────────────────────────────────────────

export type DoseComparisonEntry = {
  name: string;
  prescribedDose: number;
  exposureEquivalentDose: number;
  aucRatio: number;
  percentChange: number;
};

interface Props {
  entries: DoseComparisonEntry[];
}

// ── Formatting helpers ────────────────────────────────────────────────────────

const GLOBAL_DISCLAIMER =
  'CYPnosis provides mechanism-based pharmacokinetic modeling derived from regulatory ' +
  'labeling and peer-reviewed literature. Outputs represent exposure-equivalent estimates ' +
  'and are intended to inform, not replace, clinical judgment.';

const COL_HEADER = 'Medication | Prescribed Dose | Exposure-Equivalent Dose | % Exposure Change';
const SEPARATOR  = '-'.repeat(75);

function formatPercentChange(pct: number): string {
  const rounded = Math.round(pct);
  if (rounded === 0) return '0%';
  return rounded > 0 ? `+${rounded}%` : `\u2212${Math.abs(rounded)}%`; // proper minus sign
}

function buildClipboardText(entries: DoseComparisonEntry[]): string {
  const rows = entries.map(e => {
    const eed = e.exposureEquivalentDose.toFixed(1);
    const pct = formatPercentChange(e.percentChange);
    return `${e.name} | ${e.prescribedDose} mg | \u2248 ${eed} mg | ${pct}`;
  });

  return [
    'Exposure-Equivalent Dose (PK-Modeled) Summary',
    '',
    COL_HEADER,
    SEPARATOR,
    ...rows,
    '',
    'All exposure estimates are mechanism-based and derived from steady-state interaction modeling.',
    '',
    GLOBAL_DISCLAIMER,
  ].join('\n');
}

// ── Component ─────────────────────────────────────────────────────────────────

export function DoseComparisonExport({ entries }: Props) {
  const [copied, setCopied] = useState(false);
  const [btnHovered, setBtnHovered] = useState(false);

  if (entries.length === 0) return null;

  const clipboardText = buildClipboardText(entries);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(clipboardText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard write not available in this context — no-op
    }
  };

  return (
    <div style={{
      background: 'var(--surface-raised)',
      border: '1px solid var(--border-default)',
      borderRadius: '10px',
      padding: '16px',
      marginTop: '12px',
      marginBottom: '4px',
    }}>
      {/* Section header */}
      <div style={{
        fontSize: '10px',
        fontWeight: 700,
        letterSpacing: '0.07em',
        textTransform: 'uppercase',
        color: 'var(--text-muted)',
        marginBottom: '4px',
      }}>
        Dose Comparison for Chart Documentation
      </div>

      {/* Subtext */}
      <div style={{
        fontSize: '11px',
        color: 'var(--text-muted)',
        marginBottom: '12px',
      }}>
        Copy the summary below for EHR/chart documentation.
      </div>

      {/* Preformatted preview — matches clipboard output exactly */}
      <pre style={{
        fontFamily: 'var(--font-mono)',
        fontSize: '11px',
        color: 'var(--text-secondary)',
        background: 'var(--surface-card)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '6px',
        padding: '12px 14px',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        lineHeight: 1.7,
        marginBottom: '12px',
        overflowX: 'auto',
        margin: '0 0 12px 0',
      }}>
        {clipboardText}
      </pre>

      {/* Copy button + confirmation badge */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          onClick={handleCopy}
          onMouseEnter={() => setBtnHovered(true)}
          onMouseLeave={() => setBtnHovered(false)}
          style={{
            padding: '6px 14px',
            background: btnHovered ? 'var(--surface-overlay)' : 'var(--surface-card)',
            border: `1px solid ${btnHovered ? 'var(--border-strong)' : 'var(--border-default)'}`,
            borderRadius: '6px',
            color: btnHovered ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontSize: '11px',
            fontWeight: 600,
            cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
            transition: 'background 0.15s, border-color 0.15s, color 0.15s',
          }}
        >
          Copy Summary Text
        </button>

        {copied && (
          <span style={{
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--accent)',
            padding: '3px 8px',
            background: 'var(--accent-glow)',
            border: '1px solid rgba(88,166,255,0.2)',
            borderRadius: '4px',
          }}>
            Copied
          </span>
        )}
      </div>
    </div>
  );
}
