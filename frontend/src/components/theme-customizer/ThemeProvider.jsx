import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { THEMES } from './themes.js';

const STORAGE_KEY = 'mh-theme-customizer-prefs';

export const FONT_OPTIONS = [
  { id: 'inter', label: 'Inter (Clean)', stack: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" },
  { id: 'outfit', label: 'Outfit', stack: "'Outfit', 'Inter', sans-serif" },
  { id: 'poppins', label: 'Poppins', stack: "'Poppins', 'Inter', sans-serif" },
  { id: 'sora', label: 'Sora', stack: "'Sora', 'Inter', sans-serif" },
  { id: 'manrope', label: 'Manrope', stack: "'Manrope', 'Inter', sans-serif" },
];

export const FONT_SIZES = [
  { id: 'sm', label: 'Compact', px: '14px' },
  { id: 'md', label: 'Default', px: '16px' },
  { id: 'lg', label: 'Large', px: '17px' },
  { id: 'xl', label: 'XL', px: '18px' },
];

export const RADIUS_OPTIONS = [
  { id: 'sharp', label: 'Crisp', value: '10px' },
  { id: 'balanced', label: 'Balanced', value: '16px' },
  { id: 'pill', label: 'Soft', value: '22px' },
];

export const BLUR_OPTIONS = [
  { id: 'low', label: 'Subtle', value: '10px' },
  { id: 'mid', label: 'Glass', value: '20px' },
  { id: 'high', label: 'Deep', value: '30px' },
];

const DEFAULT_PREFS = {
  themeId: 'midnight-aurora',
  customAccent: null,
  motionMode: '3d',
  fontId: 'inter',
  fontSizeId: 'md',
  radiusId: 'balanced',
  blurId: 'mid',
  brightness: 100,
  contrast: 100,
  saturation: 100,
};

const ThemeContext = createContext(null);

function hexToRgba(hex, alpha) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return `rgba(59, 130, 246, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function hexToHslTriplet(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return '217 91% 60%';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      default: h = ((r - g) / d + 4) / 6;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function generateShades(hex) {
  const [h, s] = hexToHslTriplet(hex).split(' ').map((v) => parseFloat(v));
  const hslToHex = (hue, sat, lig) => {
    const sn = sat / 100;
    const ln = lig / 100;
    const k = (n) => (n + hue / 30) % 12;
    const a = sn * Math.min(ln, 1 - ln);
    const f = (n) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const toHex = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
    return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
  };
  return [97, 92, 84, 72, 60, 49, 40, 31, 22, 14].map((l) => hslToHex(h, Math.min(95, s * 0.92), l));
}

export function applyThemeToRoot(theme, prefs) {
  if (typeof document === 'undefined' || !theme) return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  root.setAttribute('data-motion', prefs.motionMode || '3d');
  root.style.colorScheme = theme.mode;
  root.classList.toggle('dark', theme.mode === 'dark');
  root.classList.toggle('light', theme.mode === 'light');

  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  const accentHex = prefs.customAccent || theme.vars['--os-accent-1'] || '#3b82f6';
  root.style.setProperty(
    '--os-bg-input',
    theme.mode === 'light' ? 'rgba(255, 255, 255, 0.88)' : 'rgba(255, 255, 255, 0.05)'
  );
  root.style.setProperty('--os-bg-select', theme.mode === 'light' ? '#ffffff' : '#0d1428');

  if (prefs.customAccent) {
    root.style.setProperty('--os-accent-1', accentHex);
    root.style.setProperty('--os-glow-1', hexToRgba(accentHex, 0.24));
    root.style.setProperty('--os-border-glow', hexToRgba(accentHex, 0.45));
    root.style.setProperty(
      '--os-pill-active-bg',
      `linear-gradient(90deg, ${hexToRgba(accentHex, 0.36)} 0%, ${hexToRgba(accentHex, 0.12)} 75%, transparent 100%)`
    );
    root.style.setProperty('--os-pill-active-border', hexToRgba(accentHex, 0.42));
    root.style.setProperty('--os-pill-active-shadow', `0 8px 24px -6px ${hexToRgba(accentHex, 0.48)}`);
  }

  // Bridge --os-* tokens globally onto Music Hub Player's existing CSS variables
  root.style.setProperty('--bg-primary', theme.vars['--os-bg-void']);
  root.style.setProperty('--bg-secondary', theme.vars['--os-bg-sidebar']);
  root.style.setProperty('--bg-tertiary', theme.vars['--os-surface-pill']);
  root.style.setProperty('--bg-card', theme.vars['--os-surface-glass']);
  root.style.setProperty('--border', theme.vars['--os-border-subtle']);
  root.style.setProperty('--text-primary', theme.vars['--os-text-primary']);
  root.style.setProperty('--text-secondary', theme.vars['--os-text-secondary']);
  root.style.setProperty('--text-muted', theme.vars['--os-text-muted']);
  root.style.setProperty('--glass-bg', theme.vars['--os-surface-glass']);
  root.style.setProperty('--glass-border', theme.vars['--os-border-subtle']);
  root.style.setProperty('--accent', accentHex);
  root.style.setProperty('--accent-hsl', hexToHslTriplet(accentHex));

  const shadeKeys = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
  generateShades(accentHex).forEach((c, i) => {
    root.style.setProperty(`--accent-${shadeKeys[i]}`, c);
  });

  const font = FONT_OPTIONS.find((f) => f.id === prefs.fontId) || FONT_OPTIONS[0];
  const size = FONT_SIZES.find((s) => s.id === prefs.fontSizeId) || FONT_SIZES[1];
  const radius = RADIUS_OPTIONS.find((r) => r.id === prefs.radiusId) || RADIUS_OPTIONS[1];
  const blur = BLUR_OPTIONS.find((b) => b.id === prefs.blurId) || BLUR_OPTIONS[1];

  root.style.setProperty('--os-font-family', font.stack);
  root.style.setProperty('--font-family', font.stack);
  root.style.setProperty('--os-font-size', size.px);
  root.style.setProperty('--os-radius', radius.value);
  root.style.setProperty('--radius', radius.value);
  root.style.setProperty('--os-blur', blur.value);
  root.style.setProperty('--glass-blur', blur.value);
  root.style.fontSize = size.px;

  // Smooth global Brightness / Contrast / Saturation filter
  const brightness = Number.isFinite(Number(prefs.brightness)) ? Number(prefs.brightness) : 100;
  const contrast = Number.isFinite(Number(prefs.contrast)) ? Number(prefs.contrast) : 100;
  const saturation = Number.isFinite(Number(prefs.saturation)) ? Number(prefs.saturation) : 100;
  root.style.setProperty('--app-brightness', `${brightness}%`);
  root.style.setProperty('--app-contrast', `${contrast}%`);
  root.style.setProperty('--app-saturation', `${saturation}%`);
  root.style.filter =
    brightness === 100 && contrast === 100 && saturation === 100
      ? 'none'
      : `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
}

export function ThemeProvider({ children, defaultThemeId = 'midnight-aurora' }) {
  const [prefs, setPrefs] = useState(() => {
    const base = { ...DEFAULT_PREFS, themeId: defaultThemeId };
    if (typeof window === 'undefined') return base;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return saved ? { ...base, ...saved } : base;
    } catch {
      return base;
    }
  });
  const prefsRef = useRef(prefs);

  const updatePrefs = useCallback((update) => {
    const nextPrefs = update(prefsRef.current);
    prefsRef.current = nextPrefs;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextPrefs));
    } catch {}
    setPrefs(nextPrefs);
  }, []);

  const activeTheme = useMemo(
    () => THEMES.find((t) => t.id === prefs.themeId) || THEMES[0],
    [prefs.themeId]
  );

  useEffect(() => {
    applyThemeToRoot(activeTheme, prefs);
  }, [activeTheme, prefs]);

  const applyTheme = useCallback(
    (id) => {
      const target = THEMES.find((t) => t.id === id) || activeTheme;
      applyThemeToRoot(target, prefsRef.current);
    },
    [activeTheme]
  );

  const value = useMemo(
    () => ({
      themeId: activeTheme.id,
      activeTheme,
      themes: THEMES,
      prefs,
      setTheme: (id) => updatePrefs((p) => ({ ...p, themeId: id, customAccent: null })),
      setCustomAccent: (hex) => updatePrefs((p) => ({ ...p, customAccent: hex })),
      setMotionMode: (mode) => updatePrefs((p) => ({ ...p, motionMode: mode })),
      setFontId: (fontId) => updatePrefs((p) => ({ ...p, fontId })),
      setFontSizeId: (fontSizeId) => updatePrefs((p) => ({ ...p, fontSizeId })),
      setRadiusId: (radiusId) => updatePrefs((p) => ({ ...p, radiusId })),
      setBlurId: (blurId) => updatePrefs((p) => ({ ...p, blurId })),
      setBrightness: (brightness) => updatePrefs((p) => ({ ...p, brightness: Number(brightness) })),
      setContrast: (contrast) => updatePrefs((p) => ({ ...p, contrast: Number(contrast) })),
      setSaturation: (saturation) => updatePrefs((p) => ({ ...p, saturation: Number(saturation) })),
      resetDisplay: () => updatePrefs((p) => ({ ...p, brightness: 100, contrast: 100, saturation: 100 })),
      resetAll: () => updatePrefs(() => ({ ...DEFAULT_PREFS, themeId: defaultThemeId })),
      applyTheme,
    }),
    [activeTheme, prefs, defaultThemeId, updatePrefs, applyTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside a ThemeProvider');
  return ctx;
}
