# CYPnosis Engine

Mechanistic PK/PD drug interaction modeling engine built with React + TypeScript + Vite.

Engine version: **2.1.0** · Framework identifier: `CYPnosis-MBM-2.1`

> **Scope limitation:** All outputs are investigational. No output constitutes a
> clinical recommendation, therapeutic guidance, or outcome prediction.

---

## Development

```bash
npm install
npm run dev        # Development server — http://localhost:5173
npm run build      # Production build (TypeScript + Vite)
npm test           # Unit tests (Vitest)
npm run lint       # ESLint
npm run preview    # Preview production build locally
```

---

## Project Structure

```
src/
├── components/
│   ├── analysis/       # Output panels: Exposure, Complexity, STRiC, QT, ACB, Summary
│   ├── charts/         # Exposure bar and dose-comparison charts
│   ├── layout/         # Top bar composable components (Brand, Settings, Status…)
│   ├── results/        # Drug-level impact cards and export panel
│   ├── settings/       # Settings panel and threshold controls
│   ├── shared/         # Reusable primitives: CollapsibleSection, MetricCard, SeverityBadge
│   └── workspace/      # Drug input panel, PGx panel, bulk import, modals
├── context/
│   └── SettingsContext.tsx   # App-wide settings (tier thresholds, preferences)
├── data/
│   └── drugs/               # Drug registry partitioned by therapeutic category
│       ├── antidepressants.ts
│       ├── antipsychotics.ts
│       ├── primarycare.ts
│       ├── misc.ts
│       └── index.ts         # Merged DRUG_REGISTRY export
├── engine/                  # PK/PD modeling core
│   ├── pk/
│   │   ├── clearance.ts         # fm-based CL reconstruction (DDI + PGx + smoking)
│   │   ├── combineModifiers.ts  # Monotonic inhibitor stacking
│   │   ├── intrinsicModifier.ts # Smoking induction layer (M_smoke)
│   │   ├── montecarlo.ts        # Parameter uncertainty simulation
│   │   ├── severity.ts          # AUC ratio → severity tier mapping
│   │   └── pgx/
│   │       ├── resolve.ts           # PGx phenotype → pathway multiplier
│   │       ├── phenoconversion.ts   # Drug-specific phenoconversion overrides
│   │       └── schema.ts            # PGx type definitions
│   ├── pd/
│   │   ├── anticholinergic.ts   # ACB (Anticholinergic Burden) model
│   │   ├── qt.ts                # QT prolongation potential model
│   │   └── stric.ts             # STRiC serotonergic mechanism model
│   ├── complexity/
│   │   └── index.ts             # Interaction Complexity Index (0–100)
│   ├── validators/
│   │   └── guards.ts            # Input guards and constraint enforcement
│   ├── types.ts                 # All shared type definitions
│   └── index.ts                 # runAnalysis() — top-level engine entry point
├── lib/
│   └── parsing/                 # Medication text → DrugInput parsing
│       ├── medicationParser.ts
│       ├── fuzzyMatch.ts
│       └── stringNormalization.ts
└── utils/
    ├── computeDefaultExpansion.ts
    ├── defaultSettings.ts
    └── presetsStorage.ts        # LocalStorage preset persistence
```

---

## Engine Architecture

### Core Clearance Equation

For a victim drug `i` with metabolic pathways `k`:

```
CL_ratio_i  = Σ_k [ fm_i,k × Adj_i,k ] + fm_non-metabolic
AUC_ratio_i = 1 / CL_ratio_i

Adj_i,k = M_regimen(k) × M_PGx(k) × M_smoke(k)
```

| Modifier | Layer | Source |
|---|---|---|
| `M_regimen(k)` | DDI | Co-medication inhibitors / inducers |
| `M_PGx(k)` | Genotype | CYP phenotype (UM / RM / NM / IM / PM) |
| `M_smoke(k)` | Environment | PAH-mediated induction (combustible tobacco) |

### Stability Constraints

All guardrails are enforced deterministically — the engine throws
`EngineConstraintError` rather than silently producing invalid output.

- `fm` sum per drug ≤ 1.0 (validated at load time)
- `CL_ratio > 0` at all times (non-metabolic fm floor preserved)
- `AUC_ratio` bounded by `clampAUCRatio()` (default cap 10×)
- Monotonic inhibitor stacking via `enforceMonotonicStacking()`
- Induction–inhibition conflicts flagged; inhibition modeled as dominant

### Monte Carlo

Parameter uncertainty simulation uses a seeded Mulberry32 PRNG (seed = 42) with
truncated normal sampling — fm CV = 15%, perpetrator fm CV = 7.5%. Smoking
multipliers are treated as fixed point estimates. Stability passes when < 1% of
iterations produce boundary violations.

---

## Documentation

Full engine specification, worked examples, and guardrail details:
[`docs/CYPnosis_PK_Modeling_Framework.md`](docs/CYPnosis_PK_Modeling_Framework.md)

Release history: [`CHANGELOG.md`](CHANGELOG.md)
