import { useState } from 'react';
import type { DrugInput, AnalysisResult, PatientContext } from './engine/types';
import { runAnalysis } from './engine/index';
import { DRUG_REGISTRY } from './data/drugs/index';
import { DrugInputPanel } from './components/workspace/DrugInputPanel';
import { ExposurePanel } from './components/analysis/ExposurePanel';
import { ComplexityPanel } from './components/analysis/ComplexityPanel';
import { STRiCPanel } from './components/analysis/STRiCPanel';
import { QTPanel } from './components/analysis/QTPanel';
import { ACBPanel } from './components/analysis/ACBPanel';
import { SummaryHeader } from './components/analysis/SummaryHeader';
import { SettingsProvider } from './context/SettingsContext';
import { SettingsPanel } from './components/settings/SettingsPanel';
import { TopBar, TOPBAR_HEIGHT } from './components/layout/TopBar/TopBar';

function AppInner() {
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
      <TopBar
        monteCarlo={monteCarlo}
        onToggleMonteCarlo={() => setMonteCarlo(v => !v)}
        isLoading={isLoading}
        hasResult={result !== null}
      />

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
          top: `${TOPBAR_HEIGHT}px`,
          height: `calc(100vh - ${TOPBAR_HEIGHT}px)`,
        }}>
          <DrugInputPanel onAnalyze={handleAnalyze} isLoading={isLoading} />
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
              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 'var(--density-section-gap)' }}>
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
