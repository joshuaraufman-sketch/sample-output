/**
 * CYPnosis Drug Registry — Master Index
 *
 * Aggregates all drug databases and provides lookup utilities.
 * Validated at import time.
 */

import type { DrugCard } from '../schema';
import { ANTIDEPRESSANTS } from './antidepressants';
import { ANTIPSYCHOTICS } from './antipsychotics';
import { MISC_DRUGS } from './misc';

// ─── Master Registry ──────────────────────────────────────────────────────────

export const DRUG_REGISTRY: Record<string, DrugCard> = {
  ...ANTIDEPRESSANTS,
  ...ANTIPSYCHOTICS,
  ...MISC_DRUGS,
};

// ─── Alias Map ────────────────────────────────────────────────────────────────

const ALIAS_MAP: Record<string, string> = {};

import { PRIMARY_CARE_DRUGS } from './primarycare';

for (const [id, drug] of Object.entries(DRUG_REGISTRY)) {
  for (const alias of drug.aliases) {
    ALIAS_MAP[alias.toLowerCase()] = id;
  }
  ALIAS_MAP[id.toLowerCase()] = id;
  ALIAS_MAP[drug.displayName.toLowerCase()] = id;
}

/**
 * Look up a drug by any name (canonical ID, display name, or alias).
 * Returns the canonical drug ID, or undefined if not found.
 */
export function resolveDrug(name: string): string | undefined {
  const normalized = name.toLowerCase().trim();
  return ALIAS_MAP[normalized];
}

/**
 * Get a drug card by canonical ID.
 */
export function getDrug(id: string): DrugCard | undefined {
  return DRUG_REGISTRY[id];
}

/**
 * Search drugs by partial name (for autocomplete).
 */
export function searchDrugs(query: string, limit = 10): DrugCard[] {
  const normalized = query.toLowerCase().trim();
  if (!normalized) return [];

  const results: Array<{ drug: DrugCard; score: number }> = [];

  for (const drug of Object.values(DRUG_REGISTRY)) {
    let score = 0;

    // Exact match on ID or display name
    if (drug.id.toLowerCase() === normalized) { score = 100; }
    else if (drug.displayName.toLowerCase() === normalized) { score = 95; }
    // Starts with
    else if (drug.displayName.toLowerCase().startsWith(normalized)) { score = 80; }
    else if (drug.id.toLowerCase().startsWith(normalized)) { score = 75; }
    // Contains
    else if (drug.displayName.toLowerCase().includes(normalized)) { score = 60; }
    else if (drug.id.toLowerCase().includes(normalized)) { score = 55; }
    // Alias match
    else {
      for (const alias of drug.aliases) {
        if (alias.toLowerCase().includes(normalized)) {
          score = Math.max(score, 50);
          break;
        }
      }
    }

    if (score > 0) results.push({ drug, score });
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(r => r.drug);
}

/**
 * Get all drug IDs sorted alphabetically by display name.
 */
export function getAllDrugIds(): string[] {
  return Object.values(DRUG_REGISTRY)
    .sort((a, b) => a.displayName.localeCompare(b.displayName))
    .map(d => d.id);
}

/**
 * Get all drugs in a class.
 */
export function getDrugsByClass(drugClass: string): DrugCard[] {
  return Object.values(DRUG_REGISTRY).filter(d =>
    d.drugClass.toLowerCase().includes(drugClass.toLowerCase())
  );
}

export const DRUG_COUNT = Object.keys(DRUG_REGISTRY).length;
import { PRIMARY_CARE_DRUGS } from './primarycare';

import type { DrugCard } from '../schema';
import { ANTIDEPRESSANTS } from './antidepressants';
import { ANTIPSYCHOTICS } from './antipsychotics';
import { MISC_DRUGS } from './misc';
import { PRIMARY_CARE_DRUGS } from './primarycare';

export const DRUG_REGISTRY: Record<string, DrugCard> = {
  ...ANTIDEPRESSANTS,
  ...ANTIPSYCHOTICS,
  ...MISC_DRUGS,
  ...PRIMARY_CARE_DRUGS,
};
