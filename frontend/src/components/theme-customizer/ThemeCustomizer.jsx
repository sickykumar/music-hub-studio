import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Sparkles, Sun, Moon, RotateCcw, Wand2, Type, Maximize2, SlidersHorizontal, Droplets, Contrast } from 'lucide-react';
import {
  useTheme,
  FONT_OPTIONS,
  FONT_SIZES,
  RADIUS_OPTIONS,
  BLUR_OPTIONS,
} from './ThemeProvider.jsx';
import { Theme3DIcon } from './Theme3DIcon.jsx';

const ACCENT_PRESETS = ['#3b82f6', '#a855f7', '#10b981', '#f59e0b', '#f43f5e', '#06b6d4'];

function SmoothSlider({ icon: Icon, label, value, min, max, onChange, color }) {
  const percent = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--os-text-secondary)' }}>
          <Icon className="w-3.5 h-3.5" style={{ color }} />
          {label}
        </span>
        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md glass-pill">
          {value}%
        </span>
      </div>
      <div className="relative flex items-center h-6">
        <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.1)' }}>
          <div
            className="h-full rounded-full transition-[width] duration-75"
            style={{ width: `${percent}%`, background: `linear-gradient(90deg, ${color}88, ${color})` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label={label}
        />
        <div
          className="pointer-events-none absolute w-4 h-4 rounded-full border-2 border-white shadow-lg transition-[left] duration-75"
          style={{
            left: `calc(${percent}% - 8px)`,
            background: color,
            boxShadow: `0 0 12px ${color}`,
          }}
        />
      </div>
    </div>
  );
}

export function ThemeCustomizer() {
  const {
    themeId,
    activeTheme,
    themes,
    prefs,
    setTheme,
    setCustomAccent,
    setMotionMode,
    setFontId,
    setFontSizeId,
    setRadiusId,
    setBlurId,
    setBrightness,
    setContrast,
    setSaturation,
    resetDisplay,
    resetAll,
  } = useTheme();

  const [modeFilter, setModeFilter] = useState('all');

  const visibleThemes = useMemo(() => {
    if (modeFilter === 'all') return themes;
    return themes.filter((t) => t.mode === modeFilter);
  }, [themes, modeFilter]);

  const animate3d = prefs.motionMode === '3d';
  const displayChanged = prefs.brightness !== 100 || prefs.contrast !== 100 || prefs.saturation !== 100;

  return (
    <div className="space-y-5">
      {/* Live Animated 3D Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="os-glass-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 overflow-hidden"
      >
        <div className="flex items-center gap-4">
          <Theme3DIcon
            accent1={prefs.customAccent || activeTheme.preview.accent1}
            accent2={activeTheme.preview.accent2}
            accent3={activeTheme.preview.accent3}
            shape={activeTheme.shape}
            size={56}
            animate3d={animate3d}
          />
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium opacity-85">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--os-accent-1)' }} />
              <span>Interactive 3D Theme Studio</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold" style={{ color: 'var(--os-text-primary)' }}>
              {activeTheme.name}
            </h2>
            <p className="text-xs opacity-75" style={{ color: 'var(--os-text-secondary)' }}>
              {activeTheme.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl glass-pill">
            <Wand2 className="w-3.5 h-3.5 opacity-80" />
            <span className="text-[11px] font-medium opacity-85">Accent:</span>
            {ACCENT_PRESETS.map((hex) => (
              <motion.button
                key={hex}
                type="button"
                whileHover={{ scale: 1.25, y: -2 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setCustomAccent(hex)}
                className="w-5 h-5 rounded-full border border-white/45 cursor-pointer"
                style={{
                  background: `radial-gradient(circle at 30% 30%, #ffffffcc 0%, ${hex} 50%, #00000066 100%)`,
                  boxShadow:
                    prefs.customAccent === hex
                      ? `0 0 0 2px #fff, 0 4px 12px ${hex}`
                      : `0 4px 10px -2px ${hex}88`,
                }}
                aria-label={`Set custom accent ${hex}`}
              />
            ))}
            <input
              type="color"
              value={prefs.customAccent || activeTheme.preview.accent1}
              onChange={(e) => setCustomAccent(e.target.value)}
              className="w-5 h-5 rounded-md bg-transparent border-0 cursor-pointer"
              title="Pick custom accent color"
              aria-label="Pick custom accent color"
            />
          </div>

          <button
            type="button"
            onClick={() => setMotionMode(animate3d ? 'subtle' : '3d')}
            className="px-3 py-2 rounded-xl glass-pill text-xs font-medium cursor-pointer"
          >
            3D Motion: {animate3d ? 'On' : 'Subtle'}
          </button>

          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-pill text-xs font-medium cursor-pointer"
            title="Reset all theme, display & typography settings"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
        </div>
      </motion.div>

      {/* Smooth Brightness, Contrast & Saturation */}
      <div className="os-glass-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-85">
            <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--os-accent-1)' }} />
            <span>Display Tuning (Brightness · Contrast · Saturation)</span>
          </div>
          {displayChanged && (
            <button
              type="button"
              onClick={resetDisplay}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-pill text-[11px] font-medium cursor-pointer hover:opacity-100"
            >
              <RotateCcw className="w-3 h-3" /> Reset Display
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <SmoothSlider
            icon={Sun}
            label="Brightness"
            value={prefs.brightness ?? 100}
            min={60}
            max={140}
            onChange={setBrightness}
            color="#f59e0b"
          />
          <SmoothSlider
            icon={Contrast}
            label="Contrast"
            value={prefs.contrast ?? 100}
            min={70}
            max={140}
            onChange={setContrast}
            color="#3b82f6"
          />
          <SmoothSlider
            icon={Droplets}
            label="Saturation"
            value={prefs.saturation ?? 100}
            min={0}
            max={180}
            onChange={setSaturation}
            color="#10b981"
          />
        </div>
      </div>

      {/* Typography, Size, Corner Radius & Blur Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="os-glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <Type className="w-3.5 h-3.5" style={{ color: 'var(--os-accent-1)' }} />
            <span>Font Family &amp; Size</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FONT_OPTIONS.map((font) => (
              <button
                key={font.id}
                type="button"
                onClick={() => setFontId(font.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                  prefs.fontId === font.id ? 'sidebar-active-pill' : 'glass-pill opacity-80 hover:opacity-100'
                }`}
                style={{ fontFamily: font.stack }}
              >
                {font.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] opacity-70 mr-1">Text Size:</span>
            {FONT_SIZES.map((sz) => (
              <button
                key={sz.id}
                type="button"
                onClick={() => setFontSizeId(sz.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                  prefs.fontSizeId === sz.id ? 'sidebar-active-pill' : 'glass-pill opacity-80 hover:opacity-100'
                }`}
              >
                {sz.label} ({sz.px})
              </button>
            ))}
          </div>
        </div>

        <div className="os-glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <Maximize2 className="w-3.5 h-3.5" style={{ color: 'var(--os-accent-2)' }} />
            <span>Glass Depth &amp; Corner Style</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] opacity-70 mr-1">Corners:</span>
            {RADIUS_OPTIONS.map((rad) => (
              <button
                key={rad.id}
                type="button"
                onClick={() => setRadiusId(rad.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                  prefs.radiusId === rad.id ? 'sidebar-active-pill' : 'glass-pill opacity-80 hover:opacity-100'
                }`}
              >
                {rad.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] opacity-70 mr-1">Glass Blur:</span>
            {BLUR_OPTIONS.map((bl) => (
              <button
                key={bl.id}
                type="button"
                onClick={() => setBlurId(bl.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                  prefs.blurId === bl.id ? 'sidebar-active-pill' : 'glass-pill opacity-80 hover:opacity-100'
                }`}
              >
                {bl.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: `All Themes (${themes.length})` },
          { id: 'dark', label: 'Dark Gradients' },
          { id: 'light', label: 'Light Glass' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setModeFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
              modeFilter === tab.id ? 'sidebar-active-pill' : 'glass-pill opacity-80 hover:opacity-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 8 Gradient Theme Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleThemes.map((theme, index) => {
          const isSelected = theme.id === themeId;
          return (
            <motion.button
              key={theme.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: index * 0.035 }}
              whileHover={{ y: -4, scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => setTheme(theme.id)}
              className="group relative text-left rounded-2xl p-4 transition-all cursor-pointer overflow-hidden border"
              style={{
                background: 'var(--os-surface-glass)',
                borderColor: isSelected ? theme.preview.accent1 : 'var(--os-border-subtle)',
                boxShadow: isSelected
                  ? `0 18px 36px -12px ${theme.preview.accent1}77, inset 0 1px 0 rgba(255,255,255,0.22)`
                  : '0 10px 24px -12px rgba(2, 6, 23, 0.35)',
              }}
            >
              <div
                className="relative h-28 rounded-xl p-3 mb-3.5 overflow-hidden border border-white/15 flex flex-col justify-between"
                style={{ background: theme.preview.bg }}
              >
                {animate3d && (
                  <motion.div
                    animate={{ x: ['-120%', '220%'] }}
                    transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 2, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent"
                  />
                )}

                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: theme.preview.accent1 }} />
                    <span className="w-12 h-2 rounded-full opacity-70" style={{ background: theme.preview.text }} />
                  </div>
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
                    style={{ background: theme.preview.card, color: theme.preview.text }}
                  >
                    {theme.mode === 'light' ? <Sun className="w-2.5 h-2.5" /> : <Moon className="w-2.5 h-2.5" />}
                    {theme.mode}
                  </span>
                </div>

                <div className="relative z-10 grid grid-cols-3 gap-2">
                  {[theme.preview.accent1, theme.preview.accent2, theme.preview.accent3].map((accent, i) => (
                    <div
                      key={i}
                      className="h-10 rounded-lg p-1.5 border border-white/20 backdrop-blur-md flex flex-col justify-between"
                      style={{ background: theme.preview.card }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-md"
                        style={{ background: `linear-gradient(135deg, #fff6, ${accent})` }}
                      />
                      <span className="w-full h-1.5 rounded-full opacity-40" style={{ background: theme.preview.text }} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Theme3DIcon
                    accent1={theme.preview.accent1}
                    accent2={theme.preview.accent2}
                    accent3={theme.preview.accent3}
                    shape={theme.shape}
                    size={42}
                    animate3d={animate3d}
                  />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-semibold truncate">{theme.name}</div>
                    <div className="text-[11px] opacity-70 truncate">{theme.subtitle}</div>
                  </div>
                </div>

                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-all"
                  style={{
                    background: isSelected ? theme.preview.accent1 : 'transparent',
                    borderColor: isSelected ? theme.preview.accent1 : 'var(--os-border-subtle)',
                    color: isSelected ? '#ffffff' : 'transparent',
                  }}
                >
                  <Check className="w-4 h-4" />
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
