# CYPnosis v2

<p align="center">
  <img src="assets/logo.png" alt="CYPnosis logo" width="180" />
</p>

<p align="center">
  <strong>Mechanistic PK/PD Drug Interaction Modeling Engine</strong><br/>
  fm-based clearance reconstruction · PGx · Smoking induction · Monte Carlo
</p>

<p align="center">
  <a href="https://cy-pnosis-v2-o9y5-5o97fbkky-josh-raufmans-projects.vercel.app/">
    <img src="https://img.shields.io/badge/Live%20App-Open%20CYPnosis-4f46e5?style=for-the-badge&logo=vercel&logoColor=white" alt="Live App" />
  </a>
</p>

---

## Live Deployment

**[https://cy-pnosis-v2-o9y5-5o97fbkky-josh-raufmans-projects.vercel.app/](https://cy-pnosis-v2-o9y5-5o97fbkky-josh-raufmans-projects.vercel.app/)**

This is the canonical, current production deployment of CYPnosis v2 hosted on Vercel.
Engine version 2.1.0 — includes DDI modeling, PGx v2, smoking induction, Monte Carlo,
Dose Comparison export, and all settings controls.

---

## Overview

CYPnosis is a mechanism-based pharmacokinetic (PK) modeling tool that quantifies
how drug regimen composition, patient genotype (PGx), and environmental factors
(smoking) alter intrinsic metabolic clearance relative to an unadjusted baseline.

The primary output is the **AUC ratio** — `AUC_interaction / AUC_baseline`. A
ratio of 2.0 indicates modeled exposure double the unadjusted baseline under the
specified conditions.

> **Scope limitation:** All outputs are investigational. No output constitutes a
> clinical recommendation, therapeutic guidance, or outcome prediction.

---

## Features

| Capability | Description |
|---|---|
| **DDI modeling** | Pathway-level inhibition / induction via fractional metabolic (fm) decomposition |
| **PGx layer** | CYP2D6, CYP2C19, CYP2C9, CYP3A4, CYP1A2, CYP2B6 phenotype modifiers |
| **Smoking induction** | PAH-mediated CYP1A2/CYP2E1/UGT induction (combustible tobacco only) |
| **Complexity Index** | Structural interaction complexity score (0–100, Minimal → Critical) |
| **STRiC model** | Serotonergic mechanism scoring |
| **QT model** | QT prolongation potential |
| **ACB model** | Anticholinergic burden |
| **Monte Carlo** | Parameter uncertainty simulation (10 000 iterations, seeded PRNG) |

---

## Repository Structure

```
CYPnosis-v2/
├── assets/                     # Repository-level assets (logo, branding)
│   └── logo.png
└── cypnosis-engine/            # React + TypeScript application
    ├── docs/
    │   └── CYPnosis_PK_Modeling_Framework.md   # Full engine specification
    ├── src/
    │   ├── components/         # UI components
    │   │   ├── analysis/       # Output panels (Exposure, Complexity, STRiC, QT, ACB)
    │   │   ├── charts/         # Exposure bar charts and comparisons
    │   │   ├── layout/         # Top bar, brand block, settings button
    │   │   ├── results/        # Drug impact cards and export utilities
    │   │   ├── settings/       # Settings panel and sections
    │   │   ├── shared/         # Reusable UI primitives
    │   │   └── workspace/      # Drug input panel, PGx, bulk import, modals
    │   ├── context/            # React context (Settings)
    │   ├── data/               # Drug registry (antidepressants, antipsychotics, misc, primary care)
    │   ├── engine/             # PK/PD modeling core
    │   │   ├── complexity/     # Interaction Complexity Index
    │   │   ├── pd/             # Pharmacodynamic models (ACB, QT, STRiC)
    │   │   ├── pk/             # Pharmacokinetic engine (clearance, PGx, smoking, Monte Carlo)
    │   │   ├── types.ts        # Shared type definitions
    │   │   └── validators/     # Input guards and constraint enforcement
    │   ├── lib/                # Parsing utilities (medication text → DrugInput)
    │   └── utils/              # App-level utilities (presets, defaults)
    ├── CHANGELOG.md
    ├── package.json
    └── vercel.json
```

---

## Getting Started

```bash
cd cypnosis-engine
npm install
npm run dev       # Development server at http://localhost:5173
npm run build     # Production build
npm test          # Run unit tests (Vitest)
npm run lint      # ESLint
```

---

## Engine Architecture

The core clearance equation:

```
CL_ratio_i  = Σ_k [ fm_i,k × M_regimen(k) × M_PGx(k) × M_smoke(k) ] + fm_non-metabolic
AUC_ratio_i = 1 / CL_ratio_i
```

Three independent modifier layers compose multiplicatively at each pathway `k`:

- **`M_regimen(k)`** — net DDI inhibition / induction from co-medications
- **`M_PGx(k)`** — intrinsic enzyme activity from pharmacogenomics
- **`M_smoke(k)`** — PAH-mediated induction from combustible tobacco

See [`cypnosis-engine/docs/CYPnosis_PK_Modeling_Framework.md`](cypnosis-engine/docs/CYPnosis_PK_Modeling_Framework.md)
for the full specification including stability constraints, Monte Carlo methodology,
and worked examples.

---

## Changelog

See [`cypnosis-engine/CHANGELOG.md`](cypnosis-engine/CHANGELOG.md).

**Current engine version:** 2.1.0

---

## Deployment

**Live URL:** https://cy-pnosis-v2-o9y5-5o97fbkky-josh-raufmans-projects.vercel.app/

The application is deployed to Vercel. Vercel uses `cypnosis-engine/` as the root
directory with build settings in [`cypnosis-engine/vercel.json`](cypnosis-engine/vercel.json).
Production builds run on every push to `main`.
