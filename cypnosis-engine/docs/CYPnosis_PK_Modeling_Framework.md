# CYPnosis PK/PD Modeling Framework — v2.1

**Document version:** 2.1.0
**Engine version:** 2.1.0
**Framework identifier:** CYPnosis-MBM-2.1
**Scope limitation:** This document describes the computational modeling
framework only. All outputs are investigational. No output constitutes a
clinical recommendation, therapeutic guidance, or outcome prediction.

---

## 1. Overview

CYPnosis implements a mechanism-based pharmacokinetic (PK) modeling engine
using fractional metabolic (fm) decomposition and pathway-level clearance
reconstruction. The engine quantifies how drug regimen composition, patient
genotype (PGx), and environmental factors (smoking) alter intrinsic metabolic
clearance relative to a unadjusted baseline.

**AUC ratio** is the primary output: `AUC_interaction / AUC_baseline`. A ratio
of 2.0 indicates modeled exposure double the baseline under the specified
conditions.

---

## 2. Core Clearance Equation

For a victim drug `i` with metabolic pathways `k`:

```
CL_ratio_i = Σ_k [ fm_i,k × Adj_i,k ] + fm_non-metabolic

AUC_ratio_i = 1 / CL_ratio_i
```

Where:
- `fm_i,k` = fraction of drug `i` cleared via pathway `k` (0–1, Σ ≤ 1)
- `fm_non-metabolic` = renal/biliary/unchanged fraction (immune to DDI)
- `Adj_i,k` = composite pathway adjustment factor

The composite adjustment factor incorporates three independent modifier layers:

```
Adj_i,k = M_regimen(k) × M_PGx(k) × M_smoke(k)
```

| Factor | Layer | Description |
|--------|-------|-------------|
| `M_regimen(k)` | DDI | Net inhibition/induction from co-medications |
| `M_PGx(k)` | Genotype | Intrinsic enzyme activity from pharmacogenomics |
| `M_smoke(k)` | Environment | PAH-mediated induction from combustible tobacco |

---

## 3. DDI Layer — `M_regimen(k)`

### 3.1 Inhibition

Inhibitors reduce clearance. Inhibition factor values represent the AUC
increase expected from the inhibitor alone:

| Pathway | Strong | Moderate | Weak |
|---------|--------|----------|------|
| CYP1A2  | 2.0×   | 1.4×     | 1.2× |
| CYP2D6  | 2.0×   | 1.5×     | 1.2× |
| CYP2C19 | 2.0×   | 1.5×     | 1.2× |
| CYP3A4  | 3.0×   | 2.0×     | 1.2× |

CL contribution = `fm_k × (pathwayActivity / inhibitionFactor)`

Multiple inhibitors on the same pathway use monotonic stacking (diminishing
returns): each additional inhibitor contributes ≤ 50% of remaining inhibitory
capacity above the dominant.

### 3.2 Induction

Inducers increase clearance. Induction factors < 1.0 represent the CL
multiplier (e.g., 0.6 = 40% CL reduction in AUC terms):

| Pathway | Strong | Moderate | Weak |
|---------|--------|----------|------|
| CYP3A4  | 0.4×   | 0.6×     | 0.8× |
| CYP2D6  | 0.5×   | 0.7×     | 0.9× |
| CYP1A2  | 0.6×   | 0.8×     | 0.9× |

### 3.3 Conflict Handling

When simultaneous inhibition and induction are detected on the same pathway,
the conflict is flagged and inhibition is modeled as dominant (conservative).

---

## 4. PGx Layer — `M_PGx(k)`

Pharmacogenomic phenotype modifies intrinsic enzyme activity at the dominant
metabolic pathway.

| Phenotype | Activity Multiplier |
|-----------|---------------------|
| Ultrarapid metabolizer | 1.50× |
| Rapid metabolizer | 1.25× |
| Normal metabolizer | 1.00× |
| Intermediate metabolizer | 0.50× |
| Poor metabolizer | 0.00× (pathway non-functional) |

Poor metabolizer: the pathway's fm fraction contributes 0 to CL_ratio.
Clearance is maintained entirely by the non-metabolic floor and alternative
pathways.

Drug-specific phenotype effects (e.g., escitalopram CYP2C19 PM) override the
default multiplier table when defined in the drug card.

---

## 5. Environmental Intrinsic Modifier Layer — `M_smoke(k)`

### 5.1 Mechanism

Combustible tobacco smoke contains polycyclic aromatic hydrocarbons (PAHs)
that activate the aryl hydrocarbon receptor (AhR), driving transcriptional
upregulation of select CYP enzymes and UGTs via xenobiotic response element
(XRE)-mediated gene expression.

**Critical distinction:** Nicotine itself does NOT induce CYP1A2 in humans
(Zevin & Benowitz 1999). This modifier applies exclusively to combustible
tobacco use — not nicotine replacement therapy (NRT).

### 5.2 Smoking Induction Multipliers

Conservative point estimates within published literature bounds:

| Pathway | M_smoke | Lower | Upper | Evidence Level |
|---------|---------|-------|-------|----------------|
| CYP1A2  | 1.50×   | 1.0   | 1.7   | Strong — primary hepatic consequence |
| CYP2E1  | 1.20×   | 1.0   | 1.3   | Moderate |
| UGT1A1  | 1.15×   | 1.0   | 1.25  | Moderate |
| UGT1A4  | 1.15×   | 1.0   | 1.25  | Moderate |

Excluded pathways: CYP1A1 (extrahepatic only), CYP2B6/2C (insufficient human data).

### 5.3 Integration Position

`M_smoke(k)` is applied to `pathwayActivity` at the same architectural layer
as `M_PGx(k)` — before DDI clearance reconstruction:

```
pathwayActivity = M_PGx(k)           (PGx layer, dominant pathway only)
pathwayActivity *= M_smoke(k)         (smoking layer, all pathways)
combinedCLModifier = (pathwayActivity × inductionFactor) / inhibitionFactor
clContribution_k = fm_k × combinedCLModifier
```

This ensures smoking induction interacts correctly with co-prescribed
inhibitors: an inhibitor on CYP1A2 will partially counteract the
induction-driven CL increase, consistent with pharmacokinetic theory.

### 5.4 Worked Example: Clozapine with Smoking

**Drug:** Clozapine
**fm(CYP1A2):** 0.70, **fm(CYP3A4):** 0.20, **fm(other):** 0.10

**Baseline (no smoking, no DDI):**
```
CL_ratio = 0.70 × 1.0 + 0.20 × 1.0 + 0.10 = 1.00
AUC_ratio = 1/1.00 = 1.00 (baseline = 100%)
```

**Smoking active (CYP1A2 M_smoke = 1.50):**
```
CL_ratio = 0.70 × 1.50 + 0.20 × 1.0 + 0.10 = 1.05 + 0.20 + 0.10 = 1.35
AUC_ratio = 1/1.35 ≈ 0.74
```

**Interpretation:** Smoking-active CYP1A2 induction reduces modeled clozapine
exposure to approximately 74% of non-smoking baseline. Clinically, smokers
require higher doses to achieve equivalent exposure. Upon smoking cessation,
CYP1A2 activity returns toward baseline over several weeks, and clozapine
exposure increases correspondingly — a clinically documented transition effect
(not modeled in this version; cessation kinetics are deferred).

**Extreme case validation (inhibitor + smoking stacking):**

Add a strong CYP1A2 inhibitor (e.g., fluvoxamine, 2.0× inhibition factor):

Without smoking:
```
CL_ratio = 0.70 × (1.0/2.0) + 0.20 × 1.0 + 0.10 = 0.35 + 0.20 + 0.10 = 0.65
AUC_ratio = 1/0.65 ≈ 1.54
```

With smoking (M_smoke = 1.50) + inhibitor (inhibitionFactor = 2.0):
```
pathwayActivity(CYP1A2) = 1.0 × 1.50 = 1.50
combinedCLModifier(CYP1A2) = 1.50 / 2.0 = 0.75
CL_ratio = 0.70 × 0.75 + 0.20 × 1.0 + 0.10 = 0.525 + 0.20 + 0.10 = 0.825
AUC_ratio = 1/0.825 ≈ 1.21
```

**Monotonicity verified:** Smoking induction (×1.50) attenuates the inhibitor-
driven AUC elevation (1.54 without smoking → 1.21 with smoking). This is the
correct pharmacokinetic behavior: induction and inhibition on the same pathway
partially oppose each other, with no discontinuities.

### 5.5 Former Smoker Note

CYP1A2 activity returns toward non-smoker baseline after cessation, with
substantial recovery within 1–2 weeks and near-complete return by 4 weeks
(Faber & Fuhr, 2004). This cessation washout is not modeled in the current
engine. Former smokers map to `'never'` (no modifier applied). Cessation
transition modeling is deferred to a future implementation.

---

## 6. Interaction Complexity Index

The Complexity Index is a structural score (0–100) reflecting regimen-level
mechanistic architecture — not clinical harm prediction.

### Scoring Components

| Component | Weight | Cap |
|-----------|--------|-----|
| Edge density (DDI pathway pairs) | 0.5× edge density % | 25 pts |
| Pathway diversity | 3 pts per pathway | 20 pts |
| Stacking depth (perpetrators per pathway) | 8 pts per depth above 1 | 25 pts |
| Induction-inhibition conflicts | 10 pts per conflict | 20 pts |
| High-fm victim count (dominant fm > 0.7) | 5 pts each | 10 pts |
| **Smoking CYP1A2 modifier count** | **5 pts per drug with fm(CYP1A2) ≥ 0.3** | **10 pts** |

### Tier Classification

| Score | Tier |
|-------|------|
| 0–9   | Minimal |
| 10–24 | Mild |
| 25–44 | Moderate |
| 45–69 | High |
| ≥ 70  | Critical |

---

## 7. Guardrails and Stability Constraints

All guardrails are enforced deterministically — the engine throws
`EngineConstraintError` rather than producing invalid output silently.

1. **fm sum ≤ 1.0**: Validated per drug card at load time and during analysis.
2. **CL_ratio > 0**: Non-metabolic fm floor prevents clearance reaching zero.
   Smoking induction (multiplier > 1.0) can only increase CL — never decrease it.
3. **AUC_ratio bounded**: `clampAUCRatio()` enforces `[0.01, plausibilityCap]`.
   Default plausibility cap = 10.0 (drug-specific override supported).
4. **Monotonicity**: Multiple inhibitors on the same pathway use
   `enforceMonotonicStacking()` — combined effect ≥ dominant inhibitor, no jumps.
5. **Conflict detection**: Simultaneous induction + inhibition flagged; inhibition
   modeled as dominant (conservative). Smoking induction + DDI inhibitor on CYP1A2
   correctly reduces rather than eliminates the inhibitor's AUC-elevating effect.

---

## 8. Monte Carlo Stress Testing

Parameter uncertainty is simulated via seeded PRNG (Mulberry32, seed=42)
with truncated normal sampling:

- fm values perturbed: CV = 0.15 (15%)
- Perpetrator fm perturbed: CV = 0.075 (7.5%)
- Smoking multipliers are treated as fixed (point estimates) — not perturbed,
  as physiologic bounds are already conservative

Stability is validated when < 1% of iterations produce boundary violations.
Smoking status is held constant across all Monte Carlo iterations for a given
analysis run.

---

## 9. References

1. Zevin S, Benowitz NL. Drug Interactions with Tobacco Smoking: An Update.
   *Clin Pharmacokinet.* 1999;36(6):425–438.
2. Faber MS, Fuhr U. Time response of cytochrome P450 1A2 activity on
   cessation of heavy smoking. *Clin Pharmacol Ther.* 2004;76(2):178–184.
3. Spigset O, et al. Effect of cigarette smoking on fluvoxamine single-dose
   pharmacokinetics. *Eur J Clin Pharmacol.* 1995;48:399–404.
4. Zhou SF, et al. Substrates, inducers, inhibitors and structure-activity
   relationships of human CYP1A2. *Curr Drug Metab.* 2009;10(4):310–329.
5. FDA Drug Interaction Studies Guidance for Industry. 2020.

---

*This document is maintained alongside the CYPnosis engine source code.
Update this document when modeling logic, multipliers, or architectural
integration points change.*
