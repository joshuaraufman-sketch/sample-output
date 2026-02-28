/**
 * CYPnosis Engine — Core Type Definitions
 * Version: 2.0.0
 *
 * All modeling constructs are defined here.
 * The engine layer has zero React/UI dependencies.
 */

// ─── Pathway Identifiers ─────────────────────────────────────────────────────

export type CYPIsoform =
  | 'CYP1A2'
  | 'CYP2B6'
  | 'CYP2C8'
  | 'CYP2C9'
  | 'CYP2C19'
  | 'CYP2D6'
  | 'CYP3A4'
  | 'CYP3A5';

export type UGTIsoform =
  | 'UGT'
  | 'UGT1A1'
  | 'UGT1A3'
  | 'UGT1A4'
  | 'UGT1A9'
  | 'UGT2B7'
  | 'UGT2B15';

export type TransporterIsoform =
  | 'P-glycoprotein'
  | 'BCRP'
  | 'OATP1B1'
  | 'OATP1B3'
  | 'OCT2'
  | 'MATE1'
  | 'MATE2-K';

export type MetabolicPathway = CYPIsoform | UGTIsoform | TransporterIsoform;

// ─── Interaction Strength Classification ────────────────────────────────────

export type InteractionStrength = 'strong' | 'moderate' | 'weak';

// ─── PGx Phenotype Classification ───────────────────────────────────────────

export type PGxPhenotype =
  | 'ultrarapid_metabolizer'
  | 'rapid_metabolizer'
  | 'normal_metabolizer'
  | 'intermediate_metabolizer'
  | 'poor_metabolizer';

export interface PGxProfile {
  CYP2D6?: PGxPhenotype;
  CYP2C19?: PGxPhenotype;
  CYP2C9?: PGxPhenotype;
  CYP3A4?: PGxPhenotype;
  CYP1A2?: PGxPhenotype;
  CYP2B6?: PGxPhenotype;
}

// ─── Drug Card Schema ────────────────────────────────────────────────────────

/**
 * FmDecomposition: fraction metabolized by each pathway.
 * Sum must equal 1.0 (enforced by validator).
 * Remaining fraction assumed renal/biliary/other unchanged.
 */
export type FmDecomposition = Partial<Record<MetabolicPathway, number>>;

export type FmConfidence = 'high' | 'medium' | 'low' | 'estimated';

export interface PathwayModifier {
  pathway: MetabolicPathway;
  role: 'inhibitor' | 'inducer';
  strength: InteractionStrength;
}

export interface NonlinearPKFlag {
  model: 'michaelis_menten' | 'flag' | 'saturable_binding';
  doseThreshold?: number; // mg/day
  flagType?: 'dose_conditional_saturation' | 'capacity_limited' | 'concentration_dependent';
  flagTitle: string;
  flagMessage: string;
  tdmRequired?: boolean;
  tdmGuidance?: string;
}

export interface ActiveMetaboliteProfile {
  name: string;
  formedBy: MetabolicPathway;
  potencyRatio: number;      // relative to parent (0–2 typical)
  fmToMetabolite: number;    // fraction of dose → metabolite
  moietyDampening: number;   // correction factor for total active moiety
  clinicalNote: string;
  fdaDoseAdjustment?: 'reduce' | 'increase' | 'monitor';
}

export interface QTProfile {
  baselineRisk: 'none' | 'conditional' | 'probable' | 'known';
  riskCode?: 'CR' | 'KR' | 'PR';  // Conditional Risk / Known Risk / Possible Risk
  baselineQTc?: number;            // estimated msec prolongation at normal dose
  concentrationDependent: boolean;
  riskAmplifiers?: string[];       // e.g. ['hypokalemia', 'bradycardia']
}

export interface SerotoninProfile {
  sertInhibitionWeight: number;    // 0–10 SERT inhibition potency
  maoiLeverage: boolean;           // true = MAOI-class leverage
  receptor5HT2AWeight: number;     // 0–5 direct receptor agonism
  receptorAgonistDirect: boolean;
  synapticReleaseWeight: number;   // 0–5 serotonin release (e.g. MDMA)
}

export interface AnticholinergicProfile {
  muscarinicBurden: number;  // 0–3 standardized score (ACB scale)
  peripheralEffect: boolean;
  centralEffect: boolean;
}

export interface PGxPathwayData {
  exposureVariability?: boolean;
  doseAdjustmentRequired?: boolean;
  phenotypeEffects?: Partial<Record<PGxPhenotype, {
    activityMultiplier: number;  // 0 = no activity, 1 = normal
    clinicalNote: string;
    fdaGuidance?: string;
  }>>;
}

export interface DrugCard {
  // Identity
  id: string;
  displayName: string;
  aliases: string[];
  drugClass: string;

  // PK: Metabolic clearance
  fm: FmDecomposition;
  fmConfidence: FmConfidence;
  fmNote?: string;

  // Remaining clearance (non-CYP): 0–1, fm + fmOther should ≤ 1
  // If undefined, assumed = 1 - sum(fm)
  fmRenal?: number;
  fmOther?: number;

  // Perpetrator properties
  pathwayModifiers: PathwayModifier[];

  // Transporter
  pgpSubstrate?: 'none' | 'weak' | 'moderate' | 'strong';
  pgpSensitivity?: number;  // 0–1 magnitude modifier

  // Nonlinear PK (optional)
  nonlinearPK?: NonlinearPKFlag;

  // Active metabolite (optional)
  activeMetabolite?: ActiveMetaboliteProfile;

  // PD profiles
  qt: QTProfile;
  serotonin: SerotoninProfile;
  anticholinergic: AnticholinergicProfile;
  sedationWeight: number;  // 0–10

  // PGx
  pgx: Partial<Record<CYPIsoform, PGxPathwayData>>;

  // Modeling metadata
  plausibilityCap?: number;      // max AUC ratio (default 10)
  highFmVictim?: boolean;        // fm of dominant pathway > 0.7
  version?: string;
}

// ─── Drug Input (from user) ──────────────────────────────────────────────────

export interface DrugInput {
  drugId: string;
  dose?: number;
  unit?: 'mg' | 'mcg' | 'g';
  formulation?: 'immediate_release' | 'extended_release' | 'transdermal' | 'injectable';
  pgxProfile?: PGxProfile;
}

// ─── PK Modeling Outputs ─────────────────────────────────────────────────────

export interface PathwayContribution {
  pathway: MetabolicPathway;
  fm: number;
  perpetrators: Array<{
    drugId: string;
    role: 'inhibitor' | 'inducer';
    strength: InteractionStrength;
    multiplier: number;
  }>;
  netMultiplier: number;
  clContribution: number;  // contribution to total clearance ratio
}

export interface ExposureResult {
  drugId: string;
  displayName: string;
  inputDose?: number;
  inputUnit?: string;

  // Core PK output
  aucRatio: number;             // AUC_interaction / AUC_baseline
  exposureChangePct: number;   // (aucRatio - 1) * 100
  adjustedDoseEquivalent?: number;  // ≈ X mg (only if dose provided)

  // Mechanistic breakdown
  pathwayContributions: PathwayContribution[];

  // PGx modifier applied
  pgxModifier?: {
    pathway: CYPIsoform;
    phenotype: PGxPhenotype;
    activityMultiplier: number;
  };

  // Smoking intrinsic modifier applied (populated when smokingStatus = 'current')
  smokingModifier?: {
    /** Pathways where smoking induction increased intrinsic CL */
    affectedPathways: Array<{
      pathway: MetabolicPathway;
      multiplier: number;
    }>;
  };

  // Active moiety (if applicable)
  activeMoietyAucRatio?: number;

  // Nonlinear PK flag (if applicable)
  nonlinearFlag?: NonlinearPKFlag;

  // Severity
  severityTier: SeverityTier;
  mechanismSummary: string;

  // Monte Carlo (if run)
  monteCarlo?: MonteCarloResult;

  // Phenoconversion alerts (populated when PGx is enabled and conditions are met)
  phenoconversionAlerts?: PhenoconversionAlert[];
}

// ─── Severity Tiers ──────────────────────────────────────────────────────────

export type SeverityTier =
  | 'minimal'    // AUC change < 25%
  | 'mild'       // 25–50%
  | 'moderate'   // 50–100%
  | 'high'       // 100–300%
  | 'critical';  // > 300%

// ─── Interaction Complexity Index ────────────────────────────────────────────

export interface InteractionEdge {
  perpetratorId: string;
  victimId: string;
  pathway: MetabolicPathway;
  mechanism: 'inhibition' | 'induction';
  strength: InteractionStrength;
}

export interface ComplexityResult {
  overallTier: SeverityTier;
  score: number;             // 0–100 structural score
  meaningfulEdges: number;
  uniquePathways: number;
  stackingDepth: number;
  conflictCount: number;     // induction–inhibition conflicts on same pathway
  highFmVictimCount: number;
  edges: InteractionEdge[];
  interpretationBand: string;
  structuralNotes: string[];
}

// ─── STRiC Model ─────────────────────────────────────────────────────────────

export interface STRiCContributor {
  drugId: string;
  displayName: string;
  sertWeight: number;
  maoi: boolean;
  receptor5HT2A: number;
  synapticRelease: number;
  pkScaledWeight: number;   // PK-adjusted burden
}

export interface STRiCResult {
  modelDerivedScore: number;    // 0–100
  severityTier: SeverityTier;
  contributors: STRiCContributor[];
  maoiPresent: boolean;
  maoiLeverageApplied: boolean;
  stackingDepth: number;
  mechanismNarrative: string;
}

// ─── QT Model ────────────────────────────────────────────────────────────────

export interface QTContributor {
  drugId: string;
  displayName: string;
  baselineRiskCode?: string;
  pkScaledRisk: number;       // 0–10 PK-adjusted QT burden
  concentrationDependent: boolean;
}

export interface QTResult {
  regimenQTPotential: SeverityTier;
  totalBurden: number;         // 0–100
  patientModifiedTier?: SeverityTier;
  contributors: QTContributor[];
  patientModifiers: QTPatientModifier[];
  interpretationNote: string;
}

export interface QTPatientModifier {
  factor: string;
  weight: number;
  applied: boolean;
}

// ─── Anticholinergic Model ────────────────────────────────────────────────────

export interface ACBContributor {
  drugId: string;
  displayName: string;
  acbScore: number;
  centralEffect: boolean;
}

export interface ACBResult {
  cumulativeLoad: number;        // sum of ACB scores
  severityTier: SeverityTier;
  contributors: ACBContributor[];
  interpretationBand: string;
  peripheralBurden: number;
  centralBurden: number;
}

// ─── Monte Carlo ─────────────────────────────────────────────────────────────

export interface MonteCarloResult {
  iterations: number;
  meanAUCRatio: number;
  p5: number;    // 5th percentile
  p95: number;   // 95th percentile
  boundaryViolations: number;   // iterations where CL ≤ 0
  stabilityValidated: boolean;
  parameterUncertainty: {
    fmVariability: number;
    inhibitionVariability: number;
    pgxVariability: number;
  };
}

// ─── Full Analysis Output ─────────────────────────────────────────────────────

export interface AnalysisResult {
  timestamp: string;
  engineVersion: string;
  drugs: DrugInput[];
  exposure: ExposureResult[];
  complexity: ComplexityResult;
  stric: STRiCResult;
  qt: QTResult;
  acb: ACBResult;
  guardrailErrors: string[];
  warnings: string[];
}

// ─── PGx Phenoconversion Alert ───────────────────────────────────────────────

/**
 * Emitted when a patient's genotypic reduced-function phenotype (PM or IM)
 * is further suppressed by a co-prescribed strong pharmacologic inhibitor,
 * converting the functional phenotype to Poor Metabolizer.
 *
 * Mechanism-based structural observation — no outcome prediction claims.
 */
export interface PhenoconversionAlert {
  victimId: string;
  victimDisplayName: string;
  pathway: CYPIsoform;
  genotypicPhenotype: PGxPhenotype;
  functionalPhenotype: 'poor_metabolizer';
  perpetratorId: string;
  perpetratorDisplayName: string;
  perpetratorStrength: InteractionStrength;
  mechanismNote: string;
}

// ─── Patient Context ─────────────────────────────────────────────────────────

export interface PatientContext {
  pgxProfile?: PGxProfile;
  /** When false, PGx profile is collected but not applied to the model. */
  pgxEnabled?: boolean;
  /**
   * ABCB1 (P-glycoprotein) functional phenotype.
   * Affects CNS penetration proxy ONLY — does NOT alter hepatic clearance.
   * Never enters IntrinsicActivityModifiers or CL reconstruction math.
   */
  abcb1Phenotype?: 'normal' | 'reduced' | 'increased';
  renalImpairment?: 'mild' | 'moderate' | 'severe' | 'esrd';
  hepaticImpairment?: 'mild' | 'moderate' | 'severe';
  ageCategory?: 'pediatric' | 'adult' | 'elderly';
  qtRiskFactors?: Array<
    | 'hypokalemia'
    | 'hypomagnesemia'
    | 'bradycardia'
    | 'female_sex'
    | 'long_qt_syndrome'
    | 'cardiac_disease'
  >;
  smokingStatus?: 'current' | 'former' | 'never';
}
