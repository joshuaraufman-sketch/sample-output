# CYPnosis Engine — Changelog

All notable changes to the modeling engine are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [2.1.0] — 2026-02-25

### Added — Smoking Intrinsic Modifier (Environmental CYP Induction)

#### Engine Layer
- **`engine/pk/intrinsicModifier.ts`** (new file): Environmental intrinsic
  pathway modifier layer. Defines `SmokingStatus` type, `SMOKING_INDUCTION`
  table with physiologic bounds, `computeSmokingModifier()`,
  `getSmokingAffectedPathways()`, and `resolveSmokingStatus()`.

- **`engine/pk/clearance.ts`**: `reconstructClearance()` now accepts an
  optional `smokingStatus: SmokingStatus` parameter (default `'never'`).
  The smoking multiplier `M_smoke(k)` is applied to `pathwayActivity`
  at the same architectural layer as PGx — before DDI clearance
  reconstruction. Updated equation:

  ```
  Adj_i,k = M_regimen(k) × M_PGx(k) × M_smoke(k)
  CL_ratio = Σ_k [ fm_i,k × Adj_i,k ] + fm_non-metabolic
  AUC_ratio = 1 / CL_ratio
  ```

  Returns `smokingAffectedPathways[]` in the result object for audit trail.

- **`engine/pk/montecarlo.ts`**: `runMonteCarlo()` accepts `smokingStatus`
  and forwards it to `reconstructClearance()` — Monte Carlo stress tests
  correctly incorporate smoking induction across 10,000 iterations.

- **`engine/index.ts`**: `runAnalysis()` extracts `smokingStatus` from
  `options.patientContext`, resolves it via `resolveSmokingStatus()` (maps
  `'former'` → `'never'`, cessation kinetics deferred), and threads it
  through clearance reconstruction and Monte Carlo. Mechanism summary
  is appended with affected pathways when smoking is active.

- **`engine/complexity/index.ts`**: `computeComplexityIndex()` accepts
  `smokingActive?: boolean`. Per specification: for each drug with
  `fm(CYP1A2) ≥ 0.3`, adds +1 structural modifier (+5 score points) to
  the Interaction Complexity Index. Adds a mechanistic structural note
  when triggered.

#### PK Pathway Induction Multipliers (Conservative Estimates)

| Pathway | M_smoke | Lower Bound | Upper Bound | Mechanism |
|---------|---------|-------------|-------------|-----------|
| CYP1A2  | 1.50    | 1.0         | 1.7         | PAH-AhR-mediated transcriptional upregulation |
| CYP2E1  | 1.20    | 1.0         | 1.3         | Tobacco-constituent induction |
| UGT1A1  | 1.15    | 1.0         | 1.25        | AhR-mediated glucuronidation induction |
| UGT1A4  | 1.15    | 1.0         | 1.25        | AhR-mediated glucuronidation induction |

- CYP1A1 excluded: extrahepatic only, negligible hepatic CL contribution.
- CYP2B6, CYP2C: insufficient human data for reliable point estimate.
- Nicotine (NRT) does NOT induce CYP1A2 — modifier is PAH-specific.

#### Types
- **`engine/types.ts`**: `ExposureResult` gains optional `smokingModifier` field:
  `{ affectedPathways: Array<{ pathway: MetabolicPathway; multiplier: number }> }`.

#### UI Layer
- **`DrugInputPanel.tsx`**: "Patient Context" section added to regimen builder
  sidebar containing a "Smoking (Combustible Tobacco Use)" checkbox toggle.
  Tooltip clarifies NRT distinction. `onAnalyze` callback now emits
  `PatientContext` alongside `DrugInput[]`.

- **`ExposurePanel.tsx`**: `ExposureCard` displays a "Smoking" modifier chip
  (amber color) when `result.smokingModifier` is present, using
  mechanism-based language ("Exposure-equivalent shift due to smoking applied").

- **`App.tsx`**: `handleAnalyze` updated to receive and forward `PatientContext`.

#### Constraint Protocol Compliance
1. ✅ CL_ratio > 0 under all stacking: non-metabolic fm floor preserved;
   smoking induction multiplier > 1.0 increases CL (never reduces it to 0).
2. ✅ AUC_ratio bounded: existing `clampAUCRatio()` cap applied post-reconstruction.
3. ✅ Monotonic behavior: increasing induction → increasing CL_ratio → decreasing
   AUC_ratio. Smoking cannot cause non-monotonic exposure shifts.
4. ✅ Modifier enters intrinsic layer: applied to `pathwayActivity` before DDI
   inhibition/induction calculation.
5. ✅ Language mechanism-based: no probabilistic cardiovascular event language.
   All labels use "Exposure-equivalent shift due to smoking."
6. ✅ fm sum preserved: smoking modifies clearance activity, not fm values.
7. ✅ Documentation updated: this CHANGELOG + framework document.

### Engine Version
- `ENGINE_VERSION`: `2.0.0` → `2.1.0`

---

## [2.0.0] — 2026-01-01

### Initial Release
- fm-based clearance reconstruction with DDI pathway multipliers
- PGx intrinsic modifier (CYP2D6, CYP2C19, CYP2C9, CYP3A4, CYP1A2, CYP2B6)
- Interaction Complexity Index
- STRiC serotonergic mechanism model
- QT prolongation potential model
- Anticholinergic burden (ACB) model
- Monte Carlo parameter uncertainty framework
- Settings panel with tier threshold customization
- Drug-Level Exposure Impact Cards with intelligent auto-expansion
