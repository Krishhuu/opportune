import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Palette,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import {
  ColorLaboratory3D,
  type ColorLabMode,
} from '../components/theme/ColorLaboratory3D';
import { useTheme, type OpportuneThemePreference } from '../app/ThemeContext';
import { useOpportune } from '../app/OpportuneContext';
import {
  CUSTOM_THEME_PRESETS,
  DEFAULT_CUSTOM_PALETTE,
  auditPaletteContrast,
  buildPaletteCssVariables,
  generateHarmoniousPalette,
  hexToRgb,
  isLightBackground,
  isValidHexColor,
  normalizeHexColor,
  parseRgbString,
  suggestAccessibleTextColors,
  type CustomPaletteTokenKey,
  type CustomThemePalette,
} from '../lib/theme/themeSystem';

const THEME_MODES: Array<{ id: OpportuneThemePreference; label: string }> = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'warm', label: 'Warm' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'system', label: 'System' },
  { id: 'custom', label: 'Custom' },
];

const TOKEN_FIELDS: Array<{ key: CustomPaletteTokenKey; label: string }> = [
  { key: 'bg', label: 'Main Background' },
  { key: 'surface', label: 'Surface' },
  { key: 'elevated', label: 'Elevated Surface' },
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'accent', label: 'Accent' },
  { key: 'text', label: 'Main Text' },
  { key: 'muted', label: 'Muted Text' },
  { key: 'border', label: 'Border' },
];

export function AppearancePage() {
  const {
    theme,
    resolvedTheme,
    setTheme,
    customPalette,
    savedCustomPalette,
    setCustomPalette,
    saveCustomPalette,
    restoreLastSavedPalette,
  } = useTheme();
  const { showToast } = useOpportune();

  const [labMode, setLabMode] = useState<ColorLabMode>('aurora');
  const [savePulseCount, setSavePulseCount] = useState(0);
  const [activeToken, setActiveToken] = useState<CustomPaletteTokenKey>('primary');
  const [history, setHistory] = useState<CustomThemePalette[]>([customPalette]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [hexDrafts, setHexDrafts] = useState<Partial<Record<CustomPaletteTokenKey, string>>>({});
  const [rgbDrafts, setRgbDrafts] = useState<Partial<Record<CustomPaletteTokenKey, string>>>({});
  const [paletteName, setPaletteName] = useState(
    customPalette.name || 'My Custom Palette',
  );
  const [tokensExpanded, setTokensExpanded] = useState(true);
  const [previewDropdownOpen, setPreviewDropdownOpen] = useState(true);
  const [previewSelectedSkill, setPreviewSelectedSkill] = useState('Python');

  const draftPalette = history[historyIndex] ?? customPalette;

  // Sync draft if savedCustomPalette changes via account scope switch
  useEffect(() => {
    setHistory([customPalette]);
    setHistoryIndex(0);
    setHexDrafts({});
    setRgbDrafts({});
    setPaletteName(customPalette.name || 'My Custom Palette');
  }, [customPalette]);

  const hasUnappliedChanges = useMemo(
    () =>
      TOKEN_FIELDS.some(({ key }) => draftPalette[key] !== customPalette[key]) ||
      paletteName.trim() !== (customPalette.name || 'My Custom Palette'),
    [customPalette, draftPalette, paletteName],
  );

  const pushDraftPalette = (next: CustomThemePalette) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      const updated = [...sliced, next].slice(-30);
      setHistoryIndex(updated.length - 1);
      return updated;
    });
  };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    setHistoryIndex((i) => i - 1);
    setHexDrafts({});
    setRgbDrafts({});
  };

  const handleRedo = () => {
    if (!canRedo) return;
    setHistoryIndex((i) => i + 1);
    setHexDrafts({});
    setRgbDrafts({});
  };

  const activeTokenLabel =
    TOKEN_FIELDS.find((t) => t.key === activeToken)?.label ?? 'Primary';

  const contrastAudit = useMemo(
    () => auditPaletteContrast(draftPalette),
    [draftPalette],
  );
  const hasContrastWarnings = contrastAudit.some((item) => !item.ok);

  const previewVars = useMemo(
    () => buildPaletteCssVariables(draftPalette) as React.CSSProperties,
    [draftPalette],
  );

  const updateTokenColor = (key: CustomPaletteTokenKey, rawHex: string) => {
    setHexDrafts((prev) => ({ ...prev, [key]: rawHex }));
    if (isValidHexColor(rawHex)) {
      const normalized = normalizeHexColor(rawHex, draftPalette[key]);
      setRgbDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
      pushDraftPalette({ ...draftPalette, [key]: normalized });
    }
  };

  const updateTokenRgb = (key: CustomPaletteTokenKey, rawRgb: string) => {
    setRgbDrafts((prev) => ({ ...prev, [key]: rawRgb }));
    const parsedHex = parseRgbString(rawRgb);
    if (parsedHex) {
      setHexDrafts((prev) => ({ ...prev, [key]: parsedHex }));
      pushDraftPalette({ ...draftPalette, [key]: parsedHex });
    }
  };

  const resetSingleToken = (key: CustomPaletteTokenKey) => {
    const defaultHex = DEFAULT_CUSTOM_PALETTE[key];
    setHexDrafts((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setRgbDrafts((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    pushDraftPalette({ ...draftPalette, [key]: defaultHex });
  };

  const applyPreset = (presetPalette: CustomThemePalette, name: string) => {
    setHexDrafts({});
    setRgbDrafts({});
    setPaletteName(name);
    pushDraftPalette({ ...presetPalette, name });
    showToast(`Loaded "${name}" into Live Preview. Click Apply or Save to keep.`);
  };

  const handleGenerateHarmonious = (polarity: 'dark' | 'light') => {
    const generated = generateHarmoniousPalette(draftPalette.primary, polarity);
    setHexDrafts({});
    setRgbDrafts({});
    pushDraftPalette({ ...generated, name: paletteName.trim() || 'Generated Palette' });
    showToast(`Generated ${polarity} harmonious palette from ${draftPalette.primary}.`);
  };

  const handleApplyTheme = () => {
    const namedPalette: CustomThemePalette = {
      ...draftPalette,
      name: paletteName.trim() || 'My Custom Palette',
    };
    setCustomPalette(namedPalette);
    setTheme('custom');
    setSavePulseCount((c) => c + 1);
    showToast('Applied custom palette to Opportune.');
  };

  const handleSave = () => {
    const namedPalette: CustomThemePalette = {
      ...draftPalette,
      name: paletteName.trim() || 'My Custom Palette',
    };
    saveCustomPalette(namedPalette);
    setTheme('custom');
    setHexDrafts({});
    setRgbDrafts({});
    setSavePulseCount((c) => c + 1);
    showToast(`Saved "${namedPalette.name}" and activated Custom theme.`);
  };

  const handleDiscard = () => {
    setHistory([customPalette]);
    setHistoryIndex(0);
    setHexDrafts({});
    setRgbDrafts({});
    setPaletteName(customPalette.name || 'My Custom Palette');
    showToast('Discarded unapplied preview changes.');
  };

  const handleRestoreSaved = () => {
    restoreLastSavedPalette();
    setHistory([savedCustomPalette]);
    setHistoryIndex(0);
    setHexDrafts({});
    setRgbDrafts({});
    setPaletteName(savedCustomPalette.name || 'My Custom Palette');
    showToast('Restored last saved custom palette.');
  };

  const handleResetDefault = () => {
    setHexDrafts({});
    setRgbDrafts({});
    setPaletteName('Midnight Slate');
    pushDraftPalette({ ...DEFAULT_CUSTOM_PALETTE, name: 'Midnight Slate' });
    showToast('Loaded Midnight Slate defaults into preview.');
  };

  const handleSuggestAccessibleText = () => {
    const suggested = suggestAccessibleTextColors(
      draftPalette.bg,
      draftPalette.surface,
    );
    setHexDrafts({});
    setRgbDrafts({});
    pushDraftPalette({
      ...draftPalette,
      text: suggested.text,
      muted: suggested.muted,
    });
    showToast('Applied accessible text contrast suggestions to preview.');
  };

  return (
    <AppShell
      title="Appearance Studio"
      breadcrumbs={[
        { label: 'Overview', to: '/dashboard' },
        { label: 'Appearance Studio' },
      ]}
    >
      <div className="space-y-6">
        {/* Theme Mode Selection & Simple Guided Flow */}
        <section className="rounded-xl border border-op-border bg-op-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-op-text">
                Appearance Studio
              </h2>
              <p className="mt-1 text-xs text-op-muted">
                1. Pick a base theme or Custom · 2. Sculpt colours in 3D or pick a preset · 3. Inspect live preview · 4. Apply &amp; Save.
                {theme === 'system'
                  ? ` (System resolves to ${resolvedTheme})`
                  : ''}
              </p>
            </div>
            <span className="rounded-lg border border-op-border bg-op-elevated px-3 py-1 text-xs font-semibold text-op-text">
              Active: {theme} ({resolvedTheme})
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {THEME_MODES.map((m) => {
              const selected = theme === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTheme(m.id)}
                  aria-pressed={selected}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    selected
                      ? 'border-op-primary bg-op-primary/14 text-op-primary'
                      : 'border-op-border bg-op-elevated/50 text-op-text hover:border-op-primary/40'
                  }`}
                >
                  <span>{m.label}</span>
                  {selected ? (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        {/* Main 3-Area Studio Grid */}
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Left: 3D Colour Laboratory + Controls */}
          <div className="min-w-0 space-y-6 xl:col-span-7">
            <section className="min-w-0 overflow-hidden rounded-xl border border-op-border bg-op-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-op-primary" aria-hidden="true" />
                  <h3 className="text-base font-bold text-op-text">
                    3D Colour Laboratory
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={handleUndo}
                    aria-label="Undo colour change"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-op-border bg-op-elevated px-2.5 text-xs font-medium text-op-text disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canRedo}
                    onClick={handleRedo}
                    aria-label="Redo colour change"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-op-border bg-op-elevated px-2.5 text-xs font-medium text-op-text disabled:opacity-40"
                  >
                    <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Redo</span>
                  </button>
                </div>
              </div>

              {/* Interactive 3D Colour Laboratory (Hero Focus) */}
              <div className="mt-4">
                <ColorLaboratory3D
                  mode={labMode}
                  onModeChange={setLabMode}
                  palette={draftPalette}
                  activeToken={activeToken}
                  activeTokenLabel={activeTokenLabel}
                  onSelectToken={setActiveToken}
                  onColorChange={(nextHex) =>
                    updateTokenColor(activeToken, nextHex)
                  }
                  savePulseCount={savePulseCount}
                />
              </div>

              {/* Palette Name + Presets + Generate Palette */}
              <div className="mt-5 grid gap-3 rounded-xl border border-op-border bg-op-elevated/35 p-3.5 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <label
                    htmlFor="custom-palette-name"
                    className="block text-[11px] font-medium text-op-muted"
                  >
                    Custom Palette Name
                  </label>
                  <input
                    id="custom-palette-name"
                    type="text"
                    maxLength={60}
                    value={paletteName}
                    onChange={(e) => setPaletteName(e.target.value)}
                    placeholder="My Custom Palette"
                    className="mt-1 h-9 w-full rounded-lg border border-op-border bg-op-bg px-3 text-xs text-op-text focus:border-op-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleGenerateHarmonious(
                        isLightBackground(draftPalette.bg) ? 'light' : 'dark',
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-op-primary/45 bg-op-primary/14 px-3 text-xs font-semibold text-op-primary hover:bg-op-primary/22"
                  >
                    <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Generate Palette</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleGenerateHarmonious(
                        isLightBackground(draftPalette.bg) ? 'dark' : 'light',
                      )
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-op-border bg-op-surface px-3 text-xs font-medium text-op-text hover:border-op-primary/45"
                  >
                    <span>
                      {isLightBackground(draftPalette.bg)
                        ? 'Try Dark Base'
                        : 'Try Light Base'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Presets */}
              <div className="mt-4">
                <p className="text-xs font-medium text-op-muted">
                  One-Click Presets
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CUSTOM_THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.palette, preset.name)}
                      className="inline-flex items-center gap-2 rounded-lg border border-op-border bg-op-elevated/60 px-2.5 py-1.5 text-xs font-medium text-op-text hover:border-op-primary/50"
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-op-border"
                        style={{ backgroundColor: preset.palette.primary }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Collapsible 9 Colour Token Controls (HEX + RGB + 2D Picker + Per-Token Reset) */}
              <div className="mt-5 rounded-xl border border-op-border bg-op-elevated/25 p-3.5">
                <button
                  type="button"
                  onClick={() => setTokensExpanded((prev) => !prev)}
                  aria-expanded={tokensExpanded}
                  className="flex w-full items-center justify-between text-left text-xs font-bold text-op-text"
                >
                  <span>Fine-Tune All 9 Theme Tokens (HEX &amp; RGB)</span>
                  <ChevronDown
                    className={`h-4 w-4 text-op-muted transition-transform ${
                      tokensExpanded ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {tokensExpanded ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {TOKEN_FIELDS.map(({ key, label }) => {
                      const isFocusedToken = activeToken === key;
                      const currentHex = draftPalette[key];
                      const draftHex = hexDrafts[key] ?? currentHex;
                      const [r, g, b] = hexToRgb(currentHex);
                      const draftRgb = rgbDrafts[key] ?? `${r}, ${g}, ${b}`;
                      const hexInvalid = !isValidHexColor(draftHex);
                      const rgbInvalid =
                        rgbDrafts[key] !== undefined &&
                        parseRgbString(rgbDrafts[key]!) === null;

                      return (
                        <div
                          key={key}
                          onClick={() => setActiveToken(key)}
                          className={`rounded-xl border p-3 transition-colors ${
                            isFocusedToken
                              ? 'border-op-primary bg-op-primary/10'
                              : 'border-op-border bg-op-surface hover:border-op-primary/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-op-text">
                              {label}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Reset ${label} to default`}
                                title={`Reset ${label}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  resetSingleToken(key);
                                }}
                                className="rounded p-1 text-op-muted hover:bg-op-elevated hover:text-op-text"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              </button>
                              <input
                                type="color"
                                aria-label={`Colour picker for ${label}`}
                                value={currentHex}
                                onChange={(e) =>
                                  updateTokenColor(
                                    key,
                                    e.target.value.toUpperCase(),
                                  )
                                }
                                className="h-6 w-7 cursor-pointer rounded border border-op-border bg-transparent p-0"
                              />
                            </div>
                          </div>

                          <div className="mt-2 space-y-1.5">
                            <input
                              type="text"
                              aria-label={`HEX value for ${label}`}
                              maxLength={7}
                              value={draftHex}
                              onFocus={() => setActiveToken(key)}
                              onChange={(e) =>
                                updateTokenColor(key, e.target.value)
                              }
                              className={`h-8 w-full rounded-lg border bg-op-bg px-2 font-mono text-[11px] text-op-text focus:outline-none ${
                                hexInvalid
                                  ? 'border-op-danger'
                                  : 'border-op-border focus:border-op-primary'
                              }`}
                            />
                            <input
                              type="text"
                              aria-label={`RGB value for ${label}`}
                              maxLength={20}
                              value={draftRgb}
                              onFocus={() => setActiveToken(key)}
                              onChange={(e) =>
                                updateTokenRgb(key, e.target.value)
                              }
                              placeholder="R, G, B"
                              className={`h-7 w-full rounded-lg border bg-op-bg px-2 font-mono text-[10px] text-op-muted focus:outline-none ${
                                rgbInvalid
                                  ? 'border-op-danger'
                                  : 'border-op-border focus:border-op-primary'
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* Action Bar: Apply, Save, Discard, Restore, Reset */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-op-border pt-4">
                <div className="flex flex-wrap gap-2">
                  {hasUnappliedChanges ? (
                    <button
                      type="button"
                      onClick={handleDiscard}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-op-border bg-op-elevated px-3 text-xs font-medium text-op-muted hover:text-op-text"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Discard Changes</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleRestoreSaved}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-op-border bg-op-elevated px-3 text-xs font-medium text-op-text hover:border-op-primary/45"
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restore Saved</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDefault}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-op-border bg-op-elevated px-3 text-xs font-medium text-op-text hover:border-op-warning/45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Default</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleApplyTheme}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-op-primary bg-op-primary/14 px-3.5 text-xs font-semibold text-op-primary hover:bg-op-primary/22"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Apply Theme</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-op-primary px-4 text-xs font-semibold text-op-primary-fg hover:opacity-90"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Palette</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Colour Accessibility & Contrast Audit */}
            <section className="rounded-xl border border-op-border bg-op-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-op-text">
                    Colour Accessibility Check
                  </h3>
                  <p className="mt-0.5 text-xs text-op-muted">
                    WCAG contrast checks for readability. Manual colour choices are never silently overridden.
                  </p>
                </div>
                {hasContrastWarnings ? (
                  <button
                    type="button"
                    onClick={handleSuggestAccessibleText}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-op-primary/45 bg-op-primary/12 px-3 text-xs font-semibold text-op-primary hover:bg-op-primary/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Apply Accessible Text</span>
                  </button>
                ) : null}
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {contrastAudit.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                      item.ok
                        ? 'border-op-border bg-op-elevated/40'
                        : 'border-op-warning/50 bg-op-warning/10'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {item.ok ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-op-success"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="h-4 w-4 shrink-0 text-op-warning"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-medium text-op-text">{item.label}</span>
                    </div>
                    <span className="font-mono font-semibold text-op-muted">
                      {item.ratio}:1
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right: Realistic Interactive Live Workspace Preview */}
          <div className="min-w-0 xl:col-span-5">
            <section
              aria-label="Live workspace preview"
              style={previewVars}
              className="sticky top-20 overflow-hidden rounded-xl border border-[var(--op-border)] bg-[var(--op-bg)] text-[var(--op-text)] shadow-lg"
            >
              <div className="flex items-center justify-between border-b border-[var(--op-border)] bg-[var(--op-surface)] px-4 py-3">
                <div>
                  <span className="text-xs font-bold text-[var(--op-text)]">
                    Live Workspace Preview
                  </span>
                  <p className="text-[10px] text-[var(--op-muted)]">
                    {hasUnappliedChanges ? 'Temporary preview (unsaved)' : 'Synced with current palette'}
                  </p>
                </div>
                <span className="rounded-md bg-[var(--op-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--op-primary)]">
                  {paletteName.trim() || 'Custom'}
                </span>
              </div>

              <div className="grid sm:grid-cols-[136px_1fr]">
                <aside className="border-b border-[var(--op-border)] bg-[var(--op-surface)] p-3 sm:border-b-0 sm:border-r">
                  <p className="text-[11px] font-bold text-[var(--op-primary)]">
                    Opportune
                  </p>
                  <nav className="mt-3 space-y-1 text-[11px]">
                    <div className="rounded-lg bg-[var(--op-primary)]/15 px-2.5 py-1.5 font-semibold text-[var(--op-primary)]">
                      Overview
                    </div>
                    <div className="rounded-lg px-2.5 py-1.5 text-[var(--op-muted)]">
                      Discover
                    </div>
                    <div className="rounded-lg px-2.5 py-1.5 text-[var(--op-muted)]">
                      Readiness
                    </div>
                    <div className="rounded-lg px-2.5 py-1.5 text-[var(--op-muted)]">
                      Tracker
                    </div>
                  </nav>
                </aside>

                <div className="space-y-3.5 p-4">
                  {/* Dashboard Welcome + Progress Card */}
                  <div className="rounded-xl border border-[var(--op-border)] bg-[var(--op-surface)] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--op-secondary)]">
                        Undergraduate · CS
                      </span>
                      <span className="text-[10px] font-bold text-[var(--op-primary)]">
                        77%
                      </span>
                    </div>
                    <h4 className="mt-1 text-sm font-bold text-[var(--op-text)]">
                      Welcome back, Student!
                    </h4>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--op-elevated)]">
                      <div
                        className="h-full rounded-full bg-[var(--op-primary)]"
                        style={{ width: '77%' }}
                      />
                    </div>
                  </div>

                  {/* Opportunity Card */}
                  <div className="rounded-xl border border-[var(--op-border)] bg-[var(--op-surface)] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[var(--op-elevated)] px-2 py-0.5 text-[10px] font-semibold text-[var(--op-accent)]">
                        Research
                      </span>
                      <span className="text-[10px] font-semibold text-[var(--op-secondary)]">
                        Verified
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-bold text-[var(--op-text)]">
                      Summer Research Fellowship
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--op-muted)]">
                      8-week mentored research placement across India.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-lg bg-[var(--op-primary)] px-3 py-1.5 text-[11px] font-semibold text-[var(--op-primary-fg)]">
                        Apply / Save
                      </span>
                      <span className="rounded-lg border border-[var(--op-border)] bg-[var(--op-elevated)] px-3 py-1.5 text-[11px] font-medium text-[var(--op-text)]">
                        Details
                      </span>
                    </div>
                  </div>

                  {/* Interactive Smart Dropdown Preview */}
                  <div className="space-y-2 rounded-xl border border-[var(--op-border)] bg-[var(--op-surface)] p-3.5">
                    <button
                      type="button"
                      onClick={() => setPreviewDropdownOpen((o) => !o)}
                      className="flex w-full items-center justify-between rounded-lg border border-[var(--op-border)] bg-[var(--op-bg)] px-2.5 py-1.5 text-left text-xs text-[var(--op-text)]"
                    >
                      <span>Skill: {previewSelectedSkill}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--op-muted)]" />
                    </button>
                    {previewDropdownOpen ? (
                      <div className="rounded-lg border border-[var(--op-border)] bg-[var(--op-elevated)] p-1 text-xs">
                        {['Python', 'TypeScript', 'PostgreSQL'].map((item) => {
                          const active = previewSelectedSkill === item;
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => setPreviewSelectedSkill(item)}
                              className={`flex w-full items-center justify-between rounded px-2 py-1 text-left ${
                                active
                                  ? 'bg-[var(--op-primary)]/15 font-semibold text-[var(--op-primary)]'
                                  : 'text-[var(--op-text)]'
                              }`}
                            >
                              <span>{item}</span>
                              {active ? <Check className="h-3 w-3" /> : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
