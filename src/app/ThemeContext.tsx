import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  DEFAULT_CUSTOM_PALETTE,
  applyCustomPaletteToElement,
  clearCustomPaletteFromElement,
  detectSystemPrefersLight,
  readStoredCustomPalette,
  readStoredThemePreference,
  resolveThemePreference,
  sanitizeCustomPalette,
  saveStoredCustomPalette,
  saveThemePreference,
  type CustomThemePalette,
  type OpportuneThemePreference,
  type ResolvedOpportuneTheme,
} from '../lib/theme/themeSystem';

export type OpportuneTheme = OpportuneThemePreference;
export type {
  CustomThemePalette,
  OpportuneThemePreference,
  ResolvedOpportuneTheme,
};

interface ThemeContextValue {
  theme: OpportuneThemePreference;
  resolvedTheme: ResolvedOpportuneTheme;
  setTheme: (next: OpportuneThemePreference) => void;
  customPalette: CustomThemePalette;
  savedCustomPalette: CustomThemePalette;
  setCustomPalette: (next: CustomThemePalette) => void;
  saveCustomPalette: (paletteToSave?: CustomThemePalette) => void;
  restoreLastSavedPalette: () => void;
  resetCustomPaletteToDefault: () => void;
  setAccountScope: (accountId: string | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [accountScope, setAccountScopeState] = useState<string | null>(null);
  const [theme, setThemeState] = useState<OpportuneThemePreference>(() =>
    readStoredThemePreference(),
  );
  const [savedCustomPalette, setSavedCustomPalette] =
    useState<CustomThemePalette>(() => readStoredCustomPalette());
  const [customPalette, setCustomPaletteState] = useState<CustomThemePalette>(
    () => readStoredCustomPalette(),
  );
  const [systemPrefersLight, setSystemPrefersLight] = useState<boolean>(() =>
    detectSystemPrefersLight(),
  );

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
    setSystemPrefersLight(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersLight(event.matches);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const setAccountScope = useCallback((accountId: string | null) => {
    setAccountScopeState((prev) => {
      if (prev === accountId) return prev;
      const loaded = readStoredCustomPalette(undefined, accountId);
      setSavedCustomPalette(loaded);
      setCustomPaletteState(loaded);
      return accountId;
    });
  }, []);

  const resolvedTheme = resolveThemePreference(theme, systemPrefersLight);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);
    root.setAttribute('data-theme-preference', theme);
    if (resolvedTheme === 'custom') {
      applyCustomPaletteToElement(root, customPalette);
    } else {
      clearCustomPaletteFromElement(root);
    }
    saveThemePreference(theme);
  }, [theme, resolvedTheme, customPalette]);

  const setTheme = useCallback((next: OpportuneThemePreference) => {
    setThemeState(next);
  }, []);

  const setCustomPalette = useCallback((next: CustomThemePalette) => {
    setCustomPaletteState(sanitizeCustomPalette(next));
  }, []);

  const saveCustomPalette = useCallback(
    (paletteToSave?: CustomThemePalette) => {
      const next = sanitizeCustomPalette(paletteToSave ?? customPalette);
      setCustomPaletteState(next);
      setSavedCustomPalette(next);
      saveStoredCustomPalette(next, undefined, accountScope);
    },
    [accountScope, customPalette],
  );

  const restoreLastSavedPalette = useCallback(() => {
    const restored = readStoredCustomPalette(undefined, accountScope);
    setSavedCustomPalette(restored);
    setCustomPaletteState(restored);
  }, [accountScope]);

  const resetCustomPaletteToDefault = useCallback(() => {
    setCustomPaletteState({ ...DEFAULT_CUSTOM_PALETTE });
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        customPalette,
        savedCustomPalette,
        setCustomPalette,
        saveCustomPalette,
        restoreLastSavedPalette,
        resetCustomPaletteToDefault,
        setAccountScope,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
