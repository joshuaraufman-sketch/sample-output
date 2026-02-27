/**
 * Unit tests — medicationParser
 *
 * Verifies that parseMedicationList() produces structured output
 * equivalent to what manual regimen entry would produce.
 *
 * Test runner: Vitest (npm test)
 */

import { describe, it, expect } from 'vitest';
import { parseMedicationList, type ParsedMedication } from '../medicationParser';
import { DRUG_REGISTRY } from '../../../data/drugs/index';

const ALL_DRUGS = Object.values(DRUG_REGISTRY);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parse(text: string): ParsedMedication[] {
  return parseMedicationList(text, ALL_DRUGS);
}

function first(text: string): ParsedMedication {
  return parse(text)[0];
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('parseMedicationList', () => {

  // ── 1. Simple clean list ────────────────────────────────────────────────

  it('parses a simple two-drug list', () => {
    const results = parse('Fluoxetine 20mg\nSertraline 100mg');
    expect(results).toHaveLength(2);
    expect(results[0].status).toBe('matched');
    expect(results[0].matchedDrug?.id).toBe('fluoxetine');
    expect(results[0].parsedDose).toBe(20);
    expect(results[1].status).toBe('matched');
    expect(results[1].matchedDrug?.id).toBe('sertraline');
    expect(results[1].parsedDose).toBe(100);
  });

  // ── 2. Mixed formatting ─────────────────────────────────────────────────

  it('handles mixed spacing and casing around dose', () => {
    const r = first('fluoxetine 20 mg');
    expect(r.status).toBe('matched');
    expect(r.matchedDrug?.id).toBe('fluoxetine');
    expect(r.parsedDose).toBe(20);
  });

  it('handles dose without space before unit', () => {
    const r = first('Sertraline 100mg daily');
    expect(r.status).toBe('matched');
    expect(r.parsedDose).toBe(100);
  });

  it('handles decimal doses', () => {
    const r = first('Risperidone 0.5mg');
    expect(r.status).toBe('matched');
    expect(r.parsedDose).toBe(0.5);
  });

  // ── 3. Extra filler words ───────────────────────────────────────────────

  it('strips filler words around drug name', () => {
    const r = first('Fluoxetine 20 mg tablet daily');
    expect(r.status).toBe('matched');
    expect(r.matchedDrug?.id).toBe('fluoxetine');
  });

  it('strips "once" and "oral" filler words', () => {
    const r = first('Sertraline 50mg once oral');
    expect(r.status).toBe('matched');
    expect(r.matchedDrug?.id).toBe('sertraline');
  });

  it('handles qAM/qHS frequency suffixes', () => {
    const r = first('Fluoxetine 20mg qAM');
    expect(r.status).toBe('matched');
    expect(r.matchedDrug?.id).toBe('fluoxetine');
  });

  // ── 4. Misspellings within tolerance ───────────────────────────────────

  it('matches near-exact misspelling (fluoxetne)', () => {
    const r = first('fluoxetne 20mg');
    // Should be matched or at minimum ambiguous with fluoxetine as candidate
    expect(['matched', 'ambiguous']).toContain(r.status);
    if (r.status === 'matched') {
      expect(r.matchedDrug?.id).toBe('fluoxetine');
    } else {
      expect(r.alternatives.some(a => a.id === 'fluoxetine')).toBe(true);
    }
  });

  it('matches sertraline with transposition (sertralnie)', () => {
    const r = first('sertralnie 100mg');
    expect(['matched', 'ambiguous']).toContain(r.status);
  });

  // ── 5. Unknown drug ─────────────────────────────────────────────────────

  it('marks completely unknown drug as unrecognized', () => {
    const r = first('XyzPlaceboMed 50mg');
    expect(r.status).toBe('unrecognized');
    expect(r.matchedDrug).toBeNull();
    expect(r.originalLine).toBe('XyzPlaceboMed 50mg');
  });

  it('preserves originalLine for unrecognized entries', () => {
    const r = first('NotADrug 100mg');
    expect(r.originalLine).toBe('NotADrug 100mg');
    expect(r.parsedDose).toBe(100);
  });

  // ── 6. Multiple same drug lines ─────────────────────────────────────────

  it('handles duplicate drug lines without deduplication', () => {
    const results = parse('Fluoxetine 20mg\nFluoxetine 40mg');
    expect(results).toHaveLength(2);
    expect(results[0].matchedDrug?.id).toBe('fluoxetine');
    expect(results[0].parsedDose).toBe(20);
    expect(results[1].matchedDrug?.id).toBe('fluoxetine');
    expect(results[1].parsedDose).toBe(40);
  });

  // ── 7. Brand name recognition ───────────────────────────────────────────

  it('resolves brand name Prozac → fluoxetine', () => {
    const r = first('Prozac 20mg');
    expect(r.status).toBe('matched');
    expect(r.matchedDrug?.id).toBe('fluoxetine');
  });

  it('resolves brand name Zoloft → sertraline', () => {
    const r = first('Zoloft 100mg');
    expect(r.status).toBe('matched');
    expect(r.matchedDrug?.id).toBe('sertraline');
  });

  // ── 8. Ambiguous matches ────────────────────────────────────────────────

  it('returns alternatives array for ambiguous matches', () => {
    // Use an extremely short substring that could match many drugs
    const results = parse('ser 50mg');
    // Any result is valid; if ambiguous, alternatives must be non-empty
    for (const r of results) {
      if (r.status === 'ambiguous') {
        expect(r.alternatives.length).toBeGreaterThan(0);
        expect(r.matchedDrug).toBeNull(); // must not auto-select
      }
    }
  });

  // ── 9. Formulation flags ────────────────────────────────────────────────

  it('extracts XR formulation flag', () => {
    const r = first('Quetiapine XR 200mg');
    expect(r.formulationFlag).toBe('XR');
  });

  it('extracts ER formulation flag', () => {
    const r = first('Venlafaxine ER 75mg');
    expect(r.formulationFlag).toBe('ER');
  });

  it('leaves formulationFlag undefined when absent', () => {
    const r = first('Fluoxetine 20mg');
    expect(r.formulationFlag).toBeUndefined();
  });

  // ── 10. Empty / whitespace handling ────────────────────────────────────

  it('returns empty array for empty input', () => {
    expect(parse('')).toHaveLength(0);
    expect(parse('   \n  \n  ')).toHaveLength(0);
  });

  it('ignores blank lines between valid entries', () => {
    const results = parse('Fluoxetine 20mg\n\n\nSertraline 100mg');
    expect(results).toHaveLength(2);
  });

  // ── 11. No silent discard ───────────────────────────────────────────────

  it('never discards non-empty input lines', () => {
    const lines = ['Fluoxetine 20mg', 'NotADrug 50mg', 'Zoloft 100mg'];
    const results = parse(lines.join('\n'));
    expect(results).toHaveLength(3);
    results.forEach((r, i) => {
      expect(r.originalLine).toBe(lines[i]);
    });
  });

  // ── 12. Structured output matches manual entry format ──────────────────

  it('produces drugId and dose compatible with manual DrugRow', () => {
    const r = first('Fluoxetine 20mg');
    expect(r.status).toBe('matched');
    // drugId must match the key in DRUG_REGISTRY
    expect(r.matchedDrug?.id).toBeDefined();
    expect(DRUG_REGISTRY[r.matchedDrug!.id]).toBeDefined();
    // dose must be a number, not a string
    expect(typeof r.parsedDose).toBe('number');
  });

  it('dose is null when no numeric value present', () => {
    const r = first('Fluoxetine daily tablet');
    expect(r.parsedDose).toBeNull();
    // Drug should still resolve
    expect(r.status).toBe('matched');
  });
});

// ─── fuzzyMatch internals ────────────────────────────────────────────────────

describe('levenshtein / similarityScore', () => {
  it('levenshtein("fluoxetine", "fluoxetine") === 0', async () => {
    const { levenshtein } = await import('../fuzzyMatch');
    expect(levenshtein('fluoxetine', 'fluoxetine')).toBe(0);
  });

  it('levenshtein("", "abc") === 3', async () => {
    const { levenshtein } = await import('../fuzzyMatch');
    expect(levenshtein('', 'abc')).toBe(3);
  });

  it('similarityScore identical strings is 1.0', async () => {
    const { similarityScore } = await import('../fuzzyMatch');
    expect(similarityScore('sertraline', 'sertraline')).toBe(1.0);
  });

  it('similarityScore("fluoxetine", "fluoxetne") is high', async () => {
    const { similarityScore } = await import('../fuzzyMatch');
    expect(similarityScore('fluoxetine', 'fluoxetne')).toBeGreaterThan(0.85);
  });
});

// ─── stringNormalization internals ───────────────────────────────────────────

describe('stringNormalization', () => {
  it('normalize lowercases and strips punctuation', async () => {
    const { normalize } = await import('../stringNormalization');
    expect(normalize('Fluoxetine!')).toBe('fluoxetine');
  });

  it('stripFillerWords removes mg, tablet, daily', async () => {
    const { stripFillerWords } = await import('../stringNormalization');
    expect(stripFillerWords('fluoxetine mg tablet daily')).toBe('fluoxetine');
  });

  it('extractFormulationFlag finds XR', async () => {
    const { extractFormulationFlag } = await import('../stringNormalization');
    expect(extractFormulationFlag('Quetiapine XR 200mg')).toBe('XR');
  });

  it('extractFormulationFlag returns undefined when absent', async () => {
    const { extractFormulationFlag } = await import('../stringNormalization');
    expect(extractFormulationFlag('Fluoxetine 20mg')).toBeUndefined();
  });
});
