/**
 * CYPnosis Engine — Interaction Complexity Index
 *
 * Regimen-level structural modeling.
 * Quantifies: meaningful interaction edges, unique pathways, stacking depth,
 *             induction-inhibition conflicts, high-fm victim count.
 *
 * Maps to severity tier reflecting STRUCTURAL FRAGILITY — not risk prediction.
 */

import type {
  DrugCard,
  ComplexityResult,
  InteractionEdge,
  SeverityTier,
  MetabolicPathway,
} from '../types';

/**
 * Score → Tier mapping for Complexity Index.
 */
function classifyComplexityScore(score: number): SeverityTier {
  if (score >= 70) return 'critical';
  if (score >= 45) return 'high';
  if (score >= 25) return 'moderate';
  if (score >= 10) return 'mild';
  return 'minimal';
}

const COMPLEXITY_BANDS: Record<SeverityTier, string> = {
  minimal:  'Regimen architecture shows minimal pharmacokinetic interaction structure.',
  mild:     'Low interaction complexity. Limited pathway overlap identified.',
  moderate: 'Moderate interaction complexity. Multiple pathway contributions detected.',
  high:     'High structural complexity. Significant interaction architecture warrants mechanistic review.',
  critical: 'Critical structural complexity. Regimen exhibits dense interaction architecture with potential for amplified exposure changes.',
};

/**
 * Main Interaction Complexity Index computation.
 *
 * @param drugs                All drug cards in the regimen
 * @param smokingActive        True when patient has active combustible tobacco use
 * @param pgxDDIStackingCount  Victim×pathway pairs where PGx reduced-function
 *                             phenotype co-occurs with DDI inhibition on that pathway.
 *                             PGx alone does NOT increase complexity — only stacking
 *                             interactions raise structural fragility.
 */
export function computeComplexityIndex(
  drugs: DrugCard[],
  smokingActive = false,
  pgxDDIStackingCount = 0
): ComplexityResult {
  const edges: InteractionEdge[] = [];
  const pathwaysInvolved = new Set<MetabolicPathway>();
  const conflictedPathways = new Set<string>();
  let highFmVictimCount = 0;

  // Identify high-fm victims
  for (const drug of drugs) {
    const maxFm = Math.max(0, ...Object.values(drug.fm).filter((v): v is number => v !== undefined));
    if (maxFm > 0.7) {
      highFmVictimCount++;
    }
  }

  // Build interaction edge map
  for (const victim of drugs) {

    for (const perpetrator of drugs) {
      if (perpetrator.id === victim.id) continue;

      for (const mod of perpetrator.pathwayModifiers) {
        // Check if victim uses this pathway with meaningful fm
        const victimFm = victim.fm[mod.pathway] ?? 0;
        if (victimFm < 0.05) continue;  // Ignore negligible fm pathways

        edges.push({
          perpetratorId: perpetrator.id,
          victimId: victim.id,
          pathway: mod.pathway,
          mechanism: mod.role === 'inhibitor' ? 'inhibition' : 'induction',
          strength: mod.strength,
        });

        pathwaysInvolved.add(mod.pathway);
      }
    }
  }

  // Deduplicate edges (same perpetrator-victim-pathway pair = 1 edge)
  const uniqueEdges = deduplicateEdges(edges);

  // Detect conflicts: same victim pathway has both inhibitor and inducer
  detectConflicts(uniqueEdges, conflictedPathways);

  // Compute stacking depth: max number of perpetrators on a single victim pathway
  const stackingDepth = computeStackingDepth(uniqueEdges);

  // Count drugs with CYP1A2 fm ≥ 0.3 — affected by smoking induction modifier
  let smokingCYP1A2ModifierCount = 0;
  if (smokingActive) {
    for (const drug of drugs) {
      if ((drug.fm['CYP1A2'] ?? 0) >= 0.3) {
        smokingCYP1A2ModifierCount++;
      }
    }
  }

  // Compute structural score
  const score = computeScore(
    uniqueEdges.length,
    pathwaysInvolved.size,
    stackingDepth,
    conflictedPathways.size,
    highFmVictimCount,
    drugs.length,
    smokingCYP1A2ModifierCount,
    pgxDDIStackingCount
  );

  const overallTier = classifyComplexityScore(score);

  // Structural notes
  const structuralNotes = generateStructuralNotes(
    uniqueEdges,
    conflictedPathways,
    stackingDepth,
    highFmVictimCount,
    drugs,
    smokingCYP1A2ModifierCount,
    pgxDDIStackingCount
  );

  return {
    overallTier,
    score,
    meaningfulEdges: uniqueEdges.length,
    uniquePathways: pathwaysInvolved.size,
    stackingDepth,
    conflictCount: conflictedPathways.size,
    highFmVictimCount,
    edges: uniqueEdges,
    interpretationBand: COMPLEXITY_BANDS[overallTier],
    structuralNotes,
  };
}

function deduplicateEdges(edges: InteractionEdge[]): InteractionEdge[] {
  const seen = new Set<string>();
  return edges.filter(e => {
    const key = `${e.perpetratorId}|${e.victimId}|${e.pathway}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function detectConflicts(
  edges: InteractionEdge[],
  conflictedPathways: Set<string>
): void {
  // Group by victim + pathway
  const groups = new Map<string, Set<string>>();
  for (const edge of edges) {
    const key = `${edge.victimId}|${edge.pathway}`;
    if (!groups.has(key)) groups.set(key, new Set());
    groups.get(key)!.add(edge.mechanism);
  }

  for (const [key, mechanisms] of groups) {
    if (mechanisms.has('inhibition') && mechanisms.has('induction')) {
      conflictedPathways.add(key);
    }
  }
}

function computeStackingDepth(edges: InteractionEdge[]): number {
  // Group by victim + pathway, count perpetrators
  const groups = new Map<string, number>();
  for (const edge of edges) {
    const key = `${edge.victimId}|${edge.pathway}`;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  return Math.max(0, ...groups.values());
}

function computeScore(
  edgeCount: number,
  uniquePathways: number,
  stackingDepth: number,
  conflictCount: number,
  highFmVictims: number,
  drugCount: number,
  smokingCYP1A2ModifierCount = 0,
  pgxDDIStackingCount = 0
): number {
  // Weighted structural score (0–100)
  let score = 0;

  // Edge density (normalized by drug count pairs)
  const maxPossibleEdges = drugCount * (drugCount - 1) * 3;  // ~3 pathways avg
  const edgeDensity = maxPossibleEdges > 0 ? (edgeCount / maxPossibleEdges) * 100 : 0;
  score += Math.min(25, edgeDensity * 0.5);

  // Pathway diversity
  score += Math.min(20, uniquePathways * 3);

  // Stacking depth penalty
  score += Math.min(25, (stackingDepth - 1) * 8);

  // Conflict penalty
  score += Math.min(20, conflictCount * 10);

  // High-fm victim vulnerability
  score += Math.min(10, highFmVictims * 5);

  // Smoking structural modifier: +5 per CYP1A2-dependent drug (fm ≥ 0.3)
  score += Math.min(10, smokingCYP1A2ModifierCount * 5);

  // PGx + DDI stacking structural modifier.
  // Per spec: PGx alone does NOT increase complexity. Only PGx + DDI stacking
  // (reduced-function genotype on the same pathway as a DDI inhibitor for a
  // high-fm victim) elevates structural fragility. +3 per stacking pair.
  score += Math.min(10, pgxDDIStackingCount * 3);

  return Math.min(100, Math.round(score));
}

function generateStructuralNotes(
  edges: InteractionEdge[],
  conflictedPathways: Set<string>,
  stackingDepth: number,
  highFmVictims: number,
  drugs: DrugCard[],
  smokingCYP1A2ModifierCount = 0,
  pgxDDIStackingCount = 0
): string[] {
  const notes: string[] = [];

  if (stackingDepth >= 3) {
    notes.push(`${stackingDepth} perpetrators act on a single metabolic pathway — stacking amplifies exposure change.`);
  }

  if (conflictedPathways.size > 0) {
    notes.push(`${conflictedPathways.size} pathway(s) carry simultaneous induction and inhibition signals — net effect modeled conservatively.`);
  }

  if (highFmVictims > 0) {
    const victimNames = drugs
      .filter(d => {
        const maxFm = Math.max(0, ...Object.values(d.fm).filter((v): v is number => v !== undefined));
        return maxFm > 0.7;
      })
      .map(d => d.displayName)
      .join(', ');
    notes.push(`High-fm victim(s) identified (${victimNames}): single-pathway dependence amplifies exposure sensitivity.`);
  }

  const strongEdges = edges.filter(e => e.strength === 'strong');
  if (strongEdges.length > 0) {
    notes.push(`${strongEdges.length} strong-strength interaction edge(s) present.`);
  }

  if (smokingCYP1A2ModifierCount > 0) {
    const cy1a2DrugNames = drugs
      .filter(d => (d.fm['CYP1A2'] ?? 0) >= 0.3)
      .map(d => d.displayName)
      .join(', ');
    notes.push(
      `Smoking-active CYP1A2 induction introduces an intrinsic pathway modifier for ` +
      `${smokingCYP1A2ModifierCount} CYP1A2-dependent drug(s) (${cy1a2DrugNames}). ` +
      `Structural interdependence is elevated: co-prescription of a CYP1A2 inhibitor ` +
      `would partially counteract the induction-driven exposure shift.`
    );
  }

  if (pgxDDIStackingCount > 0) {
    notes.push(
      `PGx + DDI stacking detected on ${pgxDDIStackingCount} high-fm victim pathway(s): ` +
      `reduced-function genotype and pharmacologic inhibition co-occur at the same clearance pathway. ` +
      `Structural fragility is elevated. Phenoconversion alert(s) generated per affected drug.`
    );
  }

  if (edges.length === 0 && smokingCYP1A2ModifierCount === 0 && pgxDDIStackingCount === 0) {
    notes.push('No meaningful metabolic interaction structure detected at modeled fm thresholds.');
  } else if (edges.length === 0) {
    notes.push('No DDI-mediated interaction edges detected. Intrinsic modifier(s) are the sole structural contributor.');
  }

  return notes;
}
