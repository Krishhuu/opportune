import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type OpportuneTheme = 'dark' | 'light' | 'warm';

const THEME_STORAGE_KEY = 'opportune_theme';

function readStoredTheme(): OpportuneTheme {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'warm') {
      return raw;
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return 'dark';
}

interface ThemeContextValue {
  theme: OpportuneTheme;
  setTheme: (next: OpportuneTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<OpportuneTheme>(() => readStoredTheme());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const setTheme = useCallback((next: OpportuneTheme) => {
    setThemeState(next);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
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
