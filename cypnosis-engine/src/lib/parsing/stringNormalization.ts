/**
 * String normalization utilities for medication name parsing.
 *
 * UI-layer only — no PK engine imports, no store imports.
 * Pure string transformation functions; fully deterministic.
 */

/**
 * Pharmaceutical filler words stripped during name extraction.
 * Does not strip drug names or therapeutically meaningful terms.
 */
const FILLER_WORDS = new Set([
  // Units (stripped after numeric extraction)
  'mg', 'mcg', 'g', 'ml',
  // Dosage forms
  'tablet', 'tablets', 'tab', 'tabs',
  'capsule', 'capsules', 'cap', 'caps',
  'pill', 'pills', 'patch', 'solution',
  // Frequency descriptors
  'daily', 'once', 'twice', 'nightly',
  'qam', 'qhs', 'bid', 'tid', 'qid', 'prn',
  'am', 'pm', 'morning', 'evening', 'bedtime',
  // Route/admin descriptors
  'oral', 'po', 'by', 'mouth',
  // Release modifiers (handled separately as formulationFlag)
  'extended', 'immediate', 'controlled', 'sustained', 'modified',
  'release',
]);

/**
 * Lowercase + collapse whitespace + remove punctuation except hyphens.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strip filler pharmaceutical words from a normalized string.
 * Numeric tokens are also removed (caller extracts dose first).
 */
export function stripFillerWords(text: string): string {
  return normalize(text)
    .split(' ')
    .filter(word => !FILLER_WORDS.has(word) && !/^\d+(\.\d+)?$/.test(word))
    .join(' ')
    .trim();
}

/**
 * Extract the drug name portion from a medication line.
 * Splits on the first numeric token; strips filler words from the result.
 */
export function extractDrugNamePart(line: string): string {
  // Take everything before the first digit sequence
  const match = line.match(/^(.*?)(?=\d)/);
  const namePart = match ? match[1] : line;
  return stripFillerWords(namePart);
}

/**
 * Extract a formulation flag (XR, ER, XL, IR, CR, SR) from any position in the line.
 * Returns the first flag found, or undefined.
 */
export function extractFormulationFlag(line: string): string | undefined {
  const upper = line.toUpperCase();
  const flags = ['XR', 'ER', 'XL', 'IR', 'CR', 'SR'];
  for (const flag of flags) {
    if (new RegExp(`\\b${flag}\\b`).test(upper)) {
      return flag;
    }
  }
  return undefined;
}
