/**
 * presetsStorage
 *
 * localStorage helpers for saving/loading/managing regimen presets.
 * Key: cypnosis_regimen_presets
 *
 * All functions are synchronous and safe to call in browser environments.
 * Errors (quota, parse) are caught and treated as empty state.
 */

export interface RegimenPreset {
  id: string;
  name: string;
  description?: string;
  drugs: {
    drugId: string;
    drugName: string;
    dose: string;
    unit: 'mg' | 'mcg' | 'g';
  }[];
  patientContext: {
    smoking: boolean;
    hepaticImpairment: '' | 'mild' | 'moderate' | 'severe';
    renalImpairment: '' | 'mild' | 'moderate' | 'severe' | 'esrd';
  };
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'cypnosis_regimen_presets';

export function loadPresets(): RegimenPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RegimenPreset[]) : [];
  } catch {
    return [];
  }
}

export function savePresets(presets: RegimenPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore quota errors silently
  }
}

/** Insert or update a preset (matched by id). Sets updatedAt automatically. */
export function upsertPreset(preset: RegimenPreset): void {
  const all = loadPresets();
  const idx = all.findIndex(p => p.id === preset.id);
  const updated: RegimenPreset = { ...preset, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    all[idx] = updated;
  } else {
    all.push(updated);
  }
  savePresets(all);
}

export function deletePreset(id: string): void {
  savePresets(loadPresets().filter(p => p.id !== id));
}

/** Generate a short random id */
export function newPresetId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
