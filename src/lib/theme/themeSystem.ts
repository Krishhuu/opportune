export type OpportuneThemePreference =
  | 'dark'
  | 'light'
  | 'warm'
  | 'aurora'
  | 'system'
  | 'custom';

export type ResolvedOpportuneTheme =
  | 'dark'
  | 'light'
  | 'warm'
  | 'aurora'
  | 'custom';

export interface CustomThemePalette {
  name?: string;
  bg: string;
  surface: string;
  elevated: string;
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  muted: string;
  border: string;
}

export type CustomPaletteTokenKey = Exclude<keyof CustomThemePalette, 'name'>;

export interface CustomThemePreset {
  id: string;
  name: string;
  palette: CustomThemePalette;
}

export const THEME_STORAGE_KEY = 'opportune_theme';
export const CUSTOM_PALETTE_STORAGE_KEY = 'opportune_custom_palette';

export const DEFAULT_CUSTOM_PALETTE: CustomThemePalette = {
  bg: '#101820',
  surface: '#18232D',
  elevated: '#202E39',
  primary: '#9B91C8',
  secondary: '#72B7AE',
  accent: '#91B6C9',
  text: '#E8EDF0',
  muted: '#A4B0B8',
  border: '#34434D',
};

export const CUSTOM_THEME_PRESETS: CustomThemePreset[] = [
  {
    id: 'midnight-slate',
    name: 'Midnight Slate',
    palette: DEFAULT_CUSTOM_PALETTE,
  },
  {
    id: 'forest-mist',
    name: 'Forest Mist',
    palette: {
      bg: '#111916',
      surface: '#192420',
      elevated: '#22302B',
      primary: '#7EB09B',
      secondary: '#A6C48A',
      accent: '#8BB8A8',
      text: '#E9EFEA',
      muted: '#A3B2A8',
      border: '#31423B',
    },
  },
  {
    id: 'ocean-depth',
    name: 'Ocean Depth',
    palette: {
      bg: '#0E1721',
      surface: '#152231',
      elevated: '#1D2F43',
      primary: '#6FA8DC',
      secondary: '#62B6CB',
      accent: '#8ECAE6',
      text: '#EBF2F7',
      muted: '#9FB3C4',
      border: '#2D4359',
    },
  },
  {
    id: 'soft-lavender',
    name: 'Soft Lavender',
    palette: {
      bg: '#F4F3F8',
      surface: '#FFFFFF',
      elevated: '#EAE7F2',
      primary: '#6F63A6',
      secondary: '#4E8E85',
      accent: '#7D8FB3',
      text: '#221F30',
      muted: '#5E5973',
      border: '#D6D2E3',
    },
  },
  {
    id: 'warm-sand',
    name: 'Warm Sand',
    palette: {
      bg: '#F3ECE1',
      surface: '#FCF9F3',
      elevated: '#E8DEC9',
      primary: '#B36247',
      secondary: '#6D825D',
      accent: '#C49145',
      text: '#2D2620',
      muted: '#665B50',
      border: '#D6CBB8',
    },
  },
  {
    id: 'graphite',
    name: 'Graphite',
    palette: {
      bg: '#16171A',
      surface: '#1F2126',
      elevated: '#292C33',
      primary: '#A3B3C6',
      secondary: '#7FA99B',
      accent: '#8E9AAF',
      text: '#ECEEF2',
      muted: '#A0A6B2',
      border: '#383C45',
    },
  },
  {
    id: 'minimal-teal',
    name: 'Minimal Teal',
    palette: {
      bg: '#F1F6F6',
      surface: '#FFFFFF',
      elevated: '#E2ECEB',
      primary: '#2B7A78',
      secondary: '#3AAFA9',
      accent: '#5C8D89',
      text: '#17252A',
      muted: '#4B6368',
      border: '#C9D9D8',
    },
  },
];

const VALID_THEME_PREFERENCES = new Set<OpportuneThemePreference>([
  'dark',
  'light',
  'warm',
  'aurora',
  'system',
  'custom',
]);

export function isValidThemePreference(
  raw: unknown,
): raw is OpportuneThemePreference {
  return (
    typeof raw === 'string' &&
    VALID_THEME_PREFERENCES.has(raw as OpportuneThemePreference)
  );
}

export function isValidHexColor(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  return /^#[0-9a-fA-F]{6}$/.test(raw.trim());
}

export function normalizeHexColor(
  raw: unknown,
  fallback: string,
): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) {
    return withHash.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const r = withHash[1];
    const g = withHash[2];
    const b = withHash[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function sanitizeCustomPalette(
  raw: unknown,
  fallback: CustomThemePalette = DEFAULT_CUSTOM_PALETTE,
): CustomThemePalette {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 60)
      : fallback.name;
  return {
    ...(name ? { name } : {}),
    bg: normalizeHexColor(obj.bg, fallback.bg),
    surface: normalizeHexColor(obj.surface, fallback.surface),
    elevated: normalizeHexColor(obj.elevated, fallback.elevated),
    primary: normalizeHexColor(obj.primary, fallback.primary),
    secondary: normalizeHexColor(obj.secondary, fallback.secondary),
    accent: normalizeHexColor(obj.accent, fallback.accent),
    text: normalizeHexColor(obj.text, fallback.text),
    muted: normalizeHexColor(obj.muted, fallback.muted),
    border: normalizeHexColor(obj.border, fallback.border),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function parseRgbString(raw: string): string | null {
  const cleaned = raw.replace(/rgba?\(|\)/gi, '').trim();
  const parts = cleaned.split(/[\s,]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) {
    return null;
  }
  return rgbToHex(nums[0], nums[1], nums[2]);
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const [rRaw, gRaw, bRaw] = hexToRgb(hex);
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;

  return { h, s, l };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/**
 * Converts a 2D point (x, y) on a chromatic disc of `radius` to valid HSL.
 * Hue is determined by angle around circumference [0, 360).
 * Saturation is determined by radial distance from centre [0, 1].
 * Lightness is preserved from the active lightness slider [0.06, 0.94].
 */
export function discPointToHsl(
  x: number,
  y: number,
  radius: number,
  lightness: number,
): { h: number; s: number; l: number } {
  const safeRadius = Math.max(0.0001, radius);
  const dist = Math.sqrt(x * x + y * y);
  const s = Math.max(0, Math.min(1, dist / safeRadius));
  const angle = Math.atan2(y, x);
  const h = ((angle / (2 * Math.PI)) * 360 + 360) % 360;
  const l = Math.max(0.06, Math.min(0.94, lightness));
  return { h, s, l };
}

/**
 * Converts HSL (h, s) to 2D coordinates (x, y) on a chromatic disc of `radius`.
 */
export function hslToDiscPoint(
  h: number,
  s: number,
  radius: number,
): { x: number; y: number } {
  const safeRadius = Math.max(0.0001, radius);
  const sat = Math.max(0, Math.min(1, s));
  const angle = (((h % 360) + 360) % 360) * (Math.PI / 180);
  return {
    x: Math.cos(angle) * sat * safeRadius,
    y: Math.sin(angle) * sat * safeRadius,
  };
}

/**
 * Generates a harmonious, restrained SaaS palette from a selected primary colour.
 */
export function generateHarmoniousPalette(
  primaryHex: string,
  basePolarity: 'dark' | 'light' = 'dark',
): CustomThemePalette {
  const normalizedPrimary = normalizeHexColor(primaryHex, '#9B91C8');
  const { h, s } = hexToHsl(normalizedPrimary);
  const mutedSat = Math.min(0.45, Math.max(0.18, s * 0.65));

  if (basePolarity === 'light') {
    return {
      bg: hslToHex(h, Math.min(0.18, mutedSat * 0.4), 0.96),
      surface: '#FFFFFF',
      elevated: hslToHex(h, Math.min(0.2, mutedSat * 0.45), 0.91),
      primary: hslToHex(h, Math.min(0.65, Math.max(0.35, s)), 0.44),
      secondary: hslToHex(h + 155, mutedSat, 0.42),
      accent: hslToHex(h + 32, mutedSat, 0.48),
      text: hslToHex(h, 0.2, 0.14),
      muted: hslToHex(h, 0.14, 0.4),
      border: hslToHex(h, 0.14, 0.82),
    };
  }

  return {
    bg: hslToHex(h, Math.min(0.24, mutedSat * 0.6), 0.1),
    surface: hslToHex(h, Math.min(0.22, mutedSat * 0.55), 0.14),
    elevated: hslToHex(h, Math.min(0.22, mutedSat * 0.55), 0.19),
    primary: hslToHex(h, Math.min(0.55, Math.max(0.28, s)), 0.67),
    secondary: hslToHex(h + 150, mutedSat, 0.56),
    accent: hslToHex(h + 30, mutedSat, 0.65),
    text: hslToHex(h, 0.12, 0.92),
    muted: hslToHex(h, 0.1, 0.68),
    border: hslToHex(h, 0.16, 0.27),
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex, '#000000');
  const num = Number.parseInt(normalized.slice(1), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const bright = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export function isLightBackground(bgHex: string): boolean {
  return getRelativeLuminance(bgHex) > 0.35;
}

export function computeAccessibleForeground(bgHex: string): string {
  const darkCandidate = '#101820';
  const lightCandidate = '#F5F7FA';
  return getContrastRatio(bgHex, darkCandidate) >=
    getContrastRatio(bgHex, lightCandidate)
    ? darkCandidate
    : lightCandidate;
}

export function suggestAccessibleTextColors(
  bgHex: string,
  surfaceHex: string,
): { text: string; muted: string } {
  const lightSurface = isLightBackground(surfaceHex) && isLightBackground(bgHex);
  return lightSurface
    ? { text: '#18243B', muted: '#4B5B75' }
    : { text: '#EEF2F6', muted: '#A7B4C0' };
}

export interface ContrastAuditItem {
  id: string;
  label: string;
  ratio: number;
  minimum: number;
  ok: boolean;
}

export function auditPaletteContrast(
  palette: CustomThemePalette,
): ContrastAuditItem[] {
  const primaryFg = computeAccessibleForeground(palette.primary);
  const checks: Array<{
    id: string;
    label: string;
    a: string;
    b: string;
    minimum: number;
  }> = [
    {
      id: 'text-bg',
      label: 'Main text on background',
      a: palette.text,
      b: palette.bg,
      minimum: 4.5,
    },
    {
      id: 'text-surface',
      label: 'Main text on surface',
      a: palette.text,
      b: palette.surface,
      minimum: 4.5,
    },
    {
      id: 'muted-surface',
      label: 'Muted text on surface',
      a: palette.muted,
      b: palette.surface,
      minimum: 3.0,
    },
    {
      id: 'primary-fg',
      label: 'Button label on primary',
      a: primaryFg,
      b: palette.primary,
      minimum: 4.5,
    },
  ];

  return checks.map((c) => {
    const ratio = getContrastRatio(c.a, c.b);
    return {
      id: c.id,
      label: c.label,
      ratio,
      minimum: c.minimum,
      ok: ratio >= c.minimum,
    };
  });
}

export function buildPaletteCssVariables(
  palette: CustomThemePalette,
): Record<string, string> {
  const light = isLightBackground(palette.bg);
  const primaryFg = computeAccessibleForeground(palette.primary);
  return {
    '--op-bg': palette.bg,
    '--op-surface': palette.surface,
    '--op-elevated': palette.elevated,
    '--op-primary': palette.primary,
    '--op-primary-fg': primaryFg,
    '--op-secondary': palette.secondary,
    '--op-accent': palette.accent,
    '--op-text': palette.text,
    '--op-muted': palette.muted,
    '--op-border': palette.border,
    '--op-success': light ? '#1F7A5C' : '#68B684',
    '--op-warning': light ? '#9E6514' : '#D8AD62',
    '--op-danger': light ? '#B93D45' : '#D97E88',
    '--op-focus-ring': palette.primary,
    '--op-shadow-sm': light
      ? '0 2px 8px rgba(16, 24, 32, 0.08)'
      : '0 2px 8px rgba(6, 10, 14, 0.35)',
    '--op-shadow-lg': light
      ? '0 14px 30px rgba(16, 24, 32, 0.14)'
      : '0 14px 30px rgba(6, 10, 14, 0.48)',
    '--op-hero-bg': palette.bg,
    '--op-hero-surface': palette.surface,
    '--op-hero-text': palette.text,
    '--op-hero-muted': palette.muted,
    '--op-hero-border': palette.border,
  };
}

export function applyCustomPaletteToElement(
  element: HTMLElement,
  palette: CustomThemePalette,
): void {
  const vars = buildPaletteCssVariables(palette);
  for (const [k, v] of Object.entries(vars)) {
    element.style.setProperty(k, v);
  }
  element.style.colorScheme = isLightBackground(palette.bg) ? 'light' : 'dark';
}

export function clearCustomPaletteFromElement(element: HTMLElement): void {
  const vars = buildPaletteCssVariables(DEFAULT_CUSTOM_PALETTE);
  for (const key of Object.keys(vars)) {
    element.style.removeProperty(key);
  }
  element.style.removeProperty('color-scheme');
}

export function getCustomPaletteStorageKey(accountId?: string | null): string {
  return accountId
    ? `${CUSTOM_PALETTE_STORAGE_KEY}:${accountId}`
    : CUSTOM_PALETTE_STORAGE_KEY;
}

export function readStoredCustomPalette(
  storage?: Pick<Storage, 'getItem'> | null,
  accountId?: string | null,
): CustomThemePalette {
  try {
    const target =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return { ...DEFAULT_CUSTOM_PALETTE };
    const scopedRaw = accountId
      ? target.getItem(getCustomPaletteStorageKey(accountId))
      : null;
    const raw = scopedRaw ?? target.getItem(CUSTOM_PALETTE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CUSTOM_PALETTE };
    return sanitizeCustomPalette(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CUSTOM_PALETTE };
  }
}

export function saveStoredCustomPalette(
  palette: CustomThemePalette,
  storage?: Pick<Storage, 'setItem'> | null,
  accountId?: string | null,
): void {
  try {
    const target =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return;
    const sanitized = sanitizeCustomPalette(palette);
    const serialized = JSON.stringify(sanitized);
    target.setItem(getCustomPaletteStorageKey(accountId), serialized);
    target.setItem(CUSTOM_PALETTE_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage write errors
  }
}

export function readStoredThemePreference(
  storage?: Pick<Storage, 'getItem'> | null,
): OpportuneThemePreference {
  try {
    const target =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return 'dark';
    const raw = target.getItem(THEME_STORAGE_KEY);
    if (isValidThemePreference(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return 'dark';
}

export function saveThemePreference(
  preference: OpportuneThemePreference,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const target =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return;
    target.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Ignore storage write errors
  }
}

export function detectSystemPrefersLight(): boolean {
  try {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return false;
    }
    return window.matchMedia('(prefers-color-scheme: light)').matches;
  } catch {
    return false;
  }
}

export function resolveThemePreference(
  preference: OpportuneThemePreference,
  systemPrefersLight: boolean,
): ResolvedOpportuneTheme {
  if (preference === 'system') {
    return systemPrefersLight ? 'light' : 'dark';
  }
  return preference;
}
