import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CUSTOM_THEME_PRESETS,
  DEFAULT_CUSTOM_PALETTE,
  THEME_STORAGE_KEY,
  auditPaletteContrast,
  buildPaletteCssVariables,
  discPointToHsl,
  generateHarmoniousPalette,
  getContrastRatio,
  hslToDiscPoint,
  isValidThemePreference,
  normalizeHexColor,
  parseRgbString,
  readStoredCustomPalette,
  readStoredThemePreference,
  resolveThemePreference,
  rgbToHex,
  sanitizeCustomPalette,
  saveStoredCustomPalette,
  saveThemePreference,
  suggestAccessibleTextColors,
} from '../src/lib/theme/themeSystem.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
}

describe('Phase 2D & 2D.1 — Theme System (Aurora Refined, System, & Custom)', () => {
  it('resolves Aurora, Custom, and existing Dark/Light/Warm preferences without alteration', () => {
    assert.equal(resolveThemePreference('dark', true), 'dark');
    assert.equal(resolveThemePreference('light', false), 'light');
    assert.equal(resolveThemePreference('warm', true), 'warm');
    assert.equal(resolveThemePreference('aurora', true), 'aurora');
    assert.equal(resolveThemePreference('aurora', false), 'aurora');
    assert.equal(resolveThemePreference('custom', true), 'custom');
    assert.equal(resolveThemePreference('custom', false), 'custom');
  });

  it('resolves System preference dynamically based on OS light/dark preference', () => {
    assert.equal(resolveThemePreference('system', false), 'dark');
    assert.equal(resolveThemePreference('system', true), 'light');

    let current = resolveThemePreference('custom', true);
    assert.equal(current, 'custom');
    current = resolveThemePreference('system', true);
    assert.equal(current, 'light');
    current = resolveThemePreference('system', false);
    assert.equal(current, 'dark');
  });

  it('persists raw theme preference and account-scoped custom palettes independently', () => {
    const storage = createMemoryStorage();
    assert.equal(readStoredThemePreference(storage), 'dark');

    saveThemePreference('custom', storage);
    assert.equal(storage.getItem(THEME_STORAGE_KEY), 'custom');
    assert.equal(readStoredThemePreference(storage), 'custom');

    const forest = CUSTOM_THEME_PRESETS.find((p) => p.id === 'forest-mist')!.palette;
    saveStoredCustomPalette(forest, storage, 'account-1');
    assert.equal(readStoredCustomPalette(storage, 'account-1').primary, forest.primary);

    // Switching away from custom and back preserves saved custom palette
    saveThemePreference('aurora', storage);
    assert.equal(readStoredThemePreference(storage), 'aurora');
    saveThemePreference('custom', storage);
    assert.equal(readStoredCustomPalette(storage, 'account-1').bg, forest.bg);

    assert.equal(isValidThemePreference('custom'), true);
    assert.equal(isValidThemePreference('unknown'), false);
  });

  it('validates HEX inputs, sanitizes palettes, and builds all CSS variables', () => {
    assert.equal(normalizeHexColor('abc', '#000000'), '#AABBCC');
    assert.equal(normalizeHexColor('101820', '#000000'), '#101820');
    assert.equal(normalizeHexColor('not-a-hex', '#101820'), '#101820');

    const sanitized = sanitizeCustomPalette({
      bg: '#111916',
      primary: 'xyz',
    });
    assert.equal(sanitized.bg, '#111916');
    assert.equal(sanitized.primary, DEFAULT_CUSTOM_PALETTE.primary);

    const vars = buildPaletteCssVariables(DEFAULT_CUSTOM_PALETTE);
    assert.equal(vars['--op-bg'], DEFAULT_CUSTOM_PALETTE.bg);
    assert.equal(vars['--op-surface'], DEFAULT_CUSTOM_PALETTE.surface);
    assert.equal(vars['--op-border'], DEFAULT_CUSTOM_PALETTE.border);
    assert.ok(CUSTOM_THEME_PRESETS.length >= 7);
  });

  it('audits WCAG contrast and provides accessible text suggestions without silent overrides', () => {
    const lowContrastPalette = {
      ...DEFAULT_CUSTOM_PALETTE,
      bg: '#101820',
      surface: '#18232D',
      text: '#1D2833', // Very low contrast against dark bg/surface
    };

    const audit = auditPaletteContrast(lowContrastPalette);
    const textBg = audit.find((a) => a.id === 'text-bg');
    assert.ok(textBg);
    assert.equal(textBg.ok, false);

    const suggested = suggestAccessibleTextColors(
      lowContrastPalette.bg,
      lowContrastPalette.surface,
    );
    assert.ok(getContrastRatio(suggested.text, lowContrastPalette.bg) >= 4.5);
    assert.ok(getContrastRatio(suggested.text, lowContrastPalette.surface) >= 4.5);
  });

  it('defines refined muted Aurora CSS design tokens without heavy body radial gradients', () => {
    const css = fs.readFileSync('src/index.css', 'utf8');
    const auroraBlockMatch = css.match(/\[data-theme="aurora"\]\s*\{([\s\S]*?)\}/);
    assert.ok(auroraBlockMatch, 'Missing [data-theme="aurora"] CSS block');

    const auroraBody = auroraBlockMatch[1];
    for (const token of [
      '--op-bg: #101820;',
      '--op-surface: #18232D;',
      '--op-elevated: #202E39;',
      '--op-primary: #9B91C8;',
      '--op-secondary: #72B7AE;',
      '--op-accent: #91B6C9;',
      '--op-text: #E8EDF0;',
      '--op-muted: #A4B0B8;',
      '--op-border: #34434D;',
    ]) {
      assert.ok(auroraBody.includes(token), `Aurora missing refined token ${token}`);
    }
    assert.equal(css.includes('[data-theme="aurora"] body'), false);
  });

  it('supports custom and aurora in index.html anti-flash script and uses tokens in Smart inputs', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    assert.ok(html.includes("saved === 'aurora'"));
    assert.ok(html.includes("saved === 'custom'"));
    assert.ok(html.includes('opportune_custom_palette'));

    for (const file of [
      'src/components/forms/SmartSelect.tsx',
      'src/components/forms/SmartMultiSelect.tsx',
    ]) {
      const src = fs.readFileSync(file, 'utf8');
      assert.ok(src.includes('bg-op-surface'));
      assert.ok(src.includes('border-op-border'));
      assert.ok(src.includes('text-op-text'));
      assert.equal(/#[0-9a-fA-F]{3,6}/.test(src), false);
    }
  });

  it('supports RGB parsing, harmonious palette generation, and named custom palette persistence', () => {
    assert.equal(rgbToHex(16, 24, 32), '#101820');
    assert.equal(parseRgbString('155, 145, 200'), '#9B91C8');
    assert.equal(parseRgbString('rgb(114, 183, 174)'), '#72B7AE');
    assert.equal(parseRgbString('999, 0, 0'), null);

    const darkGen = generateHarmoniousPalette('#9B91C8', 'dark');
    assert.ok(getContrastRatio(darkGen.text, darkGen.bg) >= 4.5);
    assert.ok(getContrastRatio(darkGen.text, darkGen.surface) >= 4.5);

    const lightGen = generateHarmoniousPalette('#315EFB', 'light');
    assert.ok(getContrastRatio(lightGen.text, lightGen.bg) >= 4.5);
    assert.ok(getContrastRatio(lightGen.text, lightGen.surface) >= 4.5);

    const storage = createMemoryStorage();
    saveStoredCustomPalette(
      { ...darkGen, name: 'Studio Sunset' },
      storage,
      'account-42',
    );
    const loaded = readStoredCustomPalette(storage, 'account-42');
    assert.equal(loaded.name, 'Studio Sunset');
    assert.equal(loaded.bg, darkGen.bg);
  });

  it('maps 3D Chromatic Disc polar coordinates to valid HSL and round-trips cleanly', () => {
    const R = 1.38;
    const center = discPointToHsl(0, 0, R, 0.56);
    assert.equal(center.s, 0);
    assert.equal(center.l, 0.56);

    const east = discPointToHsl(R, 0, R, 0.56);
    assert.ok(Math.abs(east.h - 0) < 0.01);
    assert.ok(Math.abs(east.s - 1) < 0.01);

    const north = discPointToHsl(0, R, R, 0.56);
    assert.ok(Math.abs(north.h - 90) < 0.01);
    assert.ok(Math.abs(north.s - 1) < 0.01);

    const west = discPointToHsl(-R, 0, R, 0.56);
    assert.ok(Math.abs(west.h - 180) < 0.01);

    const south = discPointToHsl(0, -R, R, 0.56);
    assert.ok(Math.abs(south.h - 270) < 0.01);

    const clamped = discPointToHsl(R * 2, 0, R, 1.5);
    assert.equal(clamped.s, 1);
    assert.equal(clamped.l, 0.94);

    const pt = hslToDiscPoint(210, 0.65, R);
    const roundTrip = discPointToHsl(pt.x, pt.y, R, 0.52);
    assert.ok(Math.abs(roundTrip.h - 210) < 0.1);
    assert.ok(Math.abs(roundTrip.s - 0.65) < 0.01);
  });
});
