/**
 * CYPnosis — Settings Context
 *
 * Provides global settings state with:
 *   - localStorage hydration on mount (no SSR window access)
 *   - Automatic persistence on every change
 *   - Theme mode applied to <html data-theme>
 *   - Density mode applied as CSS custom properties on :root
 *   - Panel open/close state colocated for header button access
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import {
  DEFAULT_SETTINGS,
  DENSITY_CSS_VARS,
  STORAGE_KEY,
  type Settings,
} from '../utils/defaultSettings';

// ── Context shape ─────────────────────────────────────────────────────────────

interface SettingsContextValue {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  isPanelOpen: boolean;
  openPanel: () => void;
  closePanel: () => void;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

// ── Provider ──────────────────────────────────────────────────────────────────

export function SettingsProvider({ children }: { children: ReactNode }) {
  // Lazy-initialize from localStorage; fall back to defaults.
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Settings>;
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          // Deep-merge nested objects so partial stored data is safe
          tierThresholds: { ...DEFAULT_SETTINGS.tierThresholds, ...(parsed.tierThresholds ?? {}) },
          exportOptions:  { ...DEFAULT_SETTINGS.exportOptions,  ...(parsed.exportOptions  ?? {}) },
        };
      }
    } catch {
      // Corrupted storage — use defaults
    }
    return DEFAULT_SETTINGS;
  });

  const [isPanelOpen, setIsPanelOpen] = useState(false);

  // ── Persist on every settings change ──────────────────────────────────────
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage unavailable — silently ignore
    }
  }, [settings]);

  // ── Apply theme mode to <html data-theme> ─────────────────────────────────
  useEffect(() => {
    const root = document.documentElement;
    if (settings.themeMode === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else if (settings.themeMode === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      // system: detect via matchMedia
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    }
  }, [settings.themeMode]);

  // ── Apply density CSS custom properties to :root ──────────────────────────
  useEffect(() => {
    const vars = DENSITY_CSS_VARS[settings.densityMode];
    const root = document.documentElement;
    Object.entries(vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }, [settings.densityMode]);

  // ── Stable callbacks ───────────────────────────────────────────────────────
  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings(prev => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const openPanel  = useCallback(() => setIsPanelOpen(true),  []);
  const closePanel = useCallback(() => setIsPanelOpen(false), []);

  return (
    <SettingsContext.Provider
      value={{ settings, updateSettings, resetSettings, isPanelOpen, openPanel, closePanel }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

// ── Consumer hook ─────────────────────────────────────────────────────────────

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside <SettingsProvider>');
  }
  return ctx;
}
