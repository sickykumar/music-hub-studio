import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Play, Music2, Sparkles, Clock } from 'lucide-react';
import { formatDuration } from '../../utils/formatters.js';

const getHighResThumb = (url) => {
  if (!url) return null;
  return url.replace('/mqdefault.jpg', '/hqdefault.jpg');
};

export default function GlassSlider3D({ slides = [], onPlay }) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);

  const count = slides.length;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      setDirection(1);
      setIndex((prev) => (prev + 1) % count);
    }, 4800);
    return () => clearInterval(timer);
  }, [count, paused]);

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [count, index]);

  if (!count) {
    return (
      <div className="os-glass-card h-56 flex items-center justify-center text-xs opacity-70">
        Loading featured tracks...
      </div>
    );
  }

  const go = (nextIdx, dir) => {
    setDirection(dir);
    setIndex((nextIdx + count) % count);
  };

  const current = slides[index] || slides[0];
  const thumb = getHighResThumb(current.thumbnail);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full select-none space-y-3.5"
    >
      <div
        className="relative overflow-hidden rounded-3xl border shadow-[0_24px_70px_-20px_rgba(2,6,23,0.55)] min-h-[220px] sm:min-h-[245px]"
        style={{
          background: 'var(--os-surface-glass)',
          borderColor: 'var(--os-border-glow, var(--os-border-subtle))',
          backdropFilter: 'blur(var(--os-blur, 24px)) saturate(180%)',
          WebkitBackdropFilter: 'blur(var(--os-blur, 24px)) saturate(180%)',
          perspective: 1200,
        }}
      >
        {thumb && (
          <img
            src={thumb}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-25 blur-[60px] scale-125 pointer-events-none"
          />
        )}
        <div
          className="absolute inset-x-0 top-0 h-px pointer-events-none opacity-60"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.85), transparent)' }}
        />

        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={current.id || index}
            custom={direction}
            initial={{ opacity: 0, x: direction > 0 ? 44 : -44, rotateY: direction > 0 ? -8 : 8, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, x: direction > 0 ? -44 : 44, rotateY: direction > 0 ? 8 : -8, scale: 0.97 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onPlay?.(current, index)}
            className="relative z-10 grid grid-cols-1 md:grid-cols-[0.95fr_1.35fr] items-center gap-5 p-4 sm:p-6 cursor-pointer group"
          >
            <div
              className="relative w-full aspect-video rounded-2xl overflow-hidden border shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
              style={{ borderColor: 'var(--os-border-subtle)' }}
            >
              {thumb ? (
                <img
                  src={thumb}
                  alt={current.title}
                  onError={(e) => {
                    if (current.thumbnail && e.currentTarget.src !== current.thumbnail) {
                      e.currentTarget.src = current.thumbnail;
                    }
                  }}
                  className="w-full h-full object-cover brightness-105 group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center opacity-50">
                  <Music2 size={42} />
                </div>
              )}

              <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div
                  className="w-13 h-13 p-3.5 rounded-full text-white flex items-center justify-center shadow-2xl"
                  style={{ background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))' }}
                >
                  <Play size={22} fill="currentColor" className="ml-0.5" />
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center space-y-3 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border"
                  style={{
                    background: 'var(--os-pill-active-bg)',
                    borderColor: 'var(--os-pill-active-border)',
                    color: 'var(--os-text-primary)',
                  }}
                >
                  <Sparkles size={11} style={{ color: 'var(--os-accent-1)' }} /> Spotlight #{index + 1}
                </span>
                {current.duration > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-pill text-[10px] font-mono">
                    <Clock size={10} /> {formatDuration(current.duration)}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <h2
                  className="font-display text-lg sm:text-2xl font-black leading-snug line-clamp-2 transition-opacity group-hover:opacity-90"
                  style={{ color: 'var(--os-text-primary)' }}
                >
                  {current.title}
                </h2>
                <p className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--os-text-secondary)' }}>
                  {current.artist || 'YouTube Official'}
                </p>
              </div>

              <div className="pt-1 flex items-center gap-3">
                <span
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-2xl text-white text-xs font-extrabold shadow-lg group-hover:scale-[1.04] transition-transform"
                  style={{
                    background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))',
                    boxShadow: '0 10px 26px -8px var(--os-accent-1)',
                  }}
                >
                  <Play size={14} fill="currentColor" /> Play Spotlight
                </span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); go(index - 1, -1); }}
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full glass-pill flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); go(index + 1, 1); }}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full glass-pill flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
            >
              <ChevronRight size={17} />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {slides.map((s, i) => (
            <motion.button
              key={s.id || i}
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => go(i, i > index ? 1 : -1)}
              className={`flex items-center gap-2 p-1 pr-3 rounded-full border transition-all cursor-pointer ${
                i === index ? 'sidebar-active-pill shadow-md' : 'glass-pill opacity-75 hover:opacity-100'
              }`}
            >
              <img
                src={s.thumbnail}
                alt=""
                className="w-6 h-6 rounded-full object-cover flex-shrink-0"
              />
              <span className="text-[10px] font-bold max-w-[110px] truncate hidden sm:inline">
                {s.title}
              </span>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}
