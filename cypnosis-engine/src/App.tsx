import { useState } from 'react';
import type { DrugInput, AnalysisResult, PatientContext } from './engine/types';
import { runAnalysis, ENGINE_VERSION } from './engine/index';
import { DRUG_REGISTRY, DRUG_COUNT } from './data/drugs/index';
import { DrugInputPanel } from './components/workspace/DrugInputPanel';
import { ExposurePanel } from './components/analysis/ExposurePanel';
import { ComplexityPanel } from './components/analysis/ComplexityPanel';
import { STRiCPanel } from './components/analysis/STRiCPanel';
import { QTPanel } from './components/analysis/QTPanel';
import { ACBPanel } from './components/analysis/ACBPanel';
import { SummaryHeader } from './components/analysis/SummaryHeader';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { SettingsPanel } from './components/settings/SettingsPanel';
import { CollapsibleSection } from './components/shared/CollapsibleSection';

function AppInner() {
  const { openPanel } = useSettings();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [monteCarlo, setMonteCarlo] = useState(false);

  const handleAnalyze = (inputs: DrugInput[], patientContext: PatientContext) => {
    setIsLoading(true);
    setError(null);

    try {
      const analysisResult = runAnalysis(inputs, DRUG_REGISTRY, {
        runMonteCarlo: monteCarlo,
        monteCarloIterations: 500,
        patientContext,
      });
      setResult(analysisResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Top bar */}
      <header style={{
        background: 'var(--surface-raised)',
        borderBottom: '1px solid var(--border-default)',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: '48px',
        flexShrink: 0,
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <span style={{
              fontSize: '16px',
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
            }}>
              CYPnosis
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
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', borderLeft: '1px solid var(--border-default)', paddingLeft: '12px' }}>
            Mechanism-Based PK/PD Modeling Engine
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Monte Carlo toggle */}
          <label
            style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11px', color: 'var(--text-muted)' }}
            title="Monte Carlo simulation: runs 500 iterations sampling parameter uncertainty (fm, inhibition strength, PGx) to produce a P5–P95 AUC confidence interval per drug. Increases computation time."
          >
            <input
              type="checkbox"
              checked={monteCarlo}
              onChange={e => setMonteCarlo(e.target.checked)}
              style={{ cursor: 'pointer', accentColor: 'var(--accent)' }}
            />
            Monte Carlo
          </label>

          <span style={{ fontSize: '10px', fontFamily: 'var(--font-mono)', color: 'var(--border-strong)' }}>
            Engine {ENGINE_VERSION}
          </span>
          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
            {DRUG_COUNT} drugs
          </span>

          {/* Settings button */}
          <button
            onClick={openPanel}
            aria-label="Open settings"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 10px',
              background: 'var(--surface-overlay)',
              border: '1px solid var(--border-default)',
              borderRadius: '6px',
              color: 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'border-color 0.15s, color 0.15s',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-strong)';
              (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-secondary)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-default)';
              (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)';
            }}
          >
            ⚙ Settings
          </button>
        </div>
      </header>

      {/* Main layout */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '340px 1fr',
        flex: 1,
        minHeight: 0,
      }}>
        {/* Left sidebar: Drug Input */}
        <aside style={{
          borderRight: '1px solid var(--border-default)',
          overflowY: 'auto',
          background: 'var(--surface-raised)',
          position: 'sticky',
          top: '48px',
          height: 'calc(100vh - 48px)',
        }}>
          <DrugInputPanel onAnalyze={handleAnalyze} isLoading={isLoading} />

          {/* Scope Limitations — collapsible, closed by default */}
          <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-subtle)', marginTop: 'auto' }}>
            <CollapsibleSection title="Scope Limitations" defaultOpen={false}>
              <p style={{ fontSize: '10px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
                This engine models pharmacokinetic exposure and pharmacodynamic mechanism burden.
                It does not predict clinical outcomes, adverse event probability, or replace clinical judgment.
                All outputs are investigational and must be interpreted by qualified clinicians.
              </p>
            </CollapsibleSection>
          </div>
        </aside>

        {/* Right: Analysis Results */}
        <main style={{ overflowY: 'auto', background: 'var(--surface-base)' }}>
          {error && (
            <div style={{
              margin: '24px',
              padding: '14px 18px',
              background: 'rgba(248, 81, 73, 0.08)',
              border: '1px solid rgba(248, 81, 73, 0.3)',
              borderRadius: '8px',
            }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--tier-high)', marginBottom: '6px' }}>Engine Error</div>
              <p style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{error}</p>
            </div>
          )}

          {!result && !error && (
            <EmptyState />
          )}

          {result && (
            <div>
              <SummaryHeader result={result} />
              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <ExposurePanel results={result.exposure} />
                <ComplexityPanel result={result.complexity} />
                <STRiCPanel result={result.stric} />
                <QTPanel result={result.qt} />
                <ACBPanel result={result.acb} />

                {/* Footer */}
                <div style={{
                  padding: '16px',
                  background: 'var(--surface-raised)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  marginTop: '8px',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      CYPnosis Engine {result.engineVersion} · {new Date(result.timestamp).toLocaleString()}
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                      Mechanism-based modeling only. Not validated for clinical decision support.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Settings slide-over panel */}
      <SettingsPanel />
    </div>
  );
}

function App() {
  return (
    <SettingsProvider>
      <AppInner />
    </SettingsProvider>
  );
}

function EmptyState() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '60vh',
      padding: '40px',
      color: 'var(--text-muted)',
    }}>
      <div style={{
        width: '64px',
        height: '64px',
        borderRadius: '16px',
        background: 'var(--surface-card)',
        border: '1px solid var(--border-default)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '20px',
        fontSize: '28px',
      }}>
        ⬡
      </div>
      <h2 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px', letterSpacing: '-0.01em' }}>
        No Analysis Run
      </h2>
      <p style={{ fontSize: '13px', textAlign: 'center', maxWidth: '360px', lineHeight: 1.6 }}>
        Enter medications in the regimen builder and run analysis to generate
        mechanism-based PK/PD modeling output.
      </p>

      {/* Architecture diagram placeholder */}
      <div style={{
        marginTop: '32px',
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '8px',
        maxWidth: '500px',
        width: '100%',
      }}>
        {[
          { label: 'Medication-Level Exposure Shifts', icon: '◎', desc: 'fm decomposition · AUC ratio · clearance reconstruction' },
          { label: 'Interaction Complexity', icon: '⬡', desc: 'Edge mapping · stacking depth · pathway conflicts' },
          { label: 'Serotonin (STRiC)', icon: '◉', desc: 'SERT inhibition · MAOI leverage · receptor burden' },
          { label: 'QT Potential', icon: '◫', desc: 'Concentration-dependent · patient modifiers' },
          { label: 'Anticholinergic Load', icon: '◳', desc: 'ACB scale · peripheral vs central burden' },
          { label: 'Monte Carlo', icon: '◌', desc: 'Parameter uncertainty · P5–P95 bounds · stability' },
        ].map(item => (
          <div key={item.label} style={{
            padding: '12px',
            background: 'var(--surface-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: '20px', marginBottom: '6px', color: 'var(--border-strong)' }}>{item.icon}</div>
            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {item.label}
            </div>
            <div style={{ fontSize: '9px', color: 'var(--text-muted)', lineHeight: 1.4 }}>{item.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
