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
    }, 5000);
    return () => clearInterval(timer);
  }, [count, paused]);

  useEffect(() => {
    if (index >= count && count > 0) setIndex(0);
  }, [count, index]);

  if (!count) {
    return (
      <div className="h-64 rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl flex items-center justify-center text-xs text-slate-400">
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
      className="relative w-full select-none space-y-4"
    >
      {/* Unique Split Glass Showcase */}
      <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#0a0d16]/85 backdrop-blur-3xl shadow-[0_24px_70px_rgba(0,0,0,0.65)] min-h-[260px] sm:min-h-[300px]">
        {/* Ambient background tint from track art (blurred, never stretched as main art) */}
        {thumb && (
          <img
            src={thumb}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-20 blur-[70px] scale-125 pointer-events-none"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#070910]/90 via-[#0a0d16]/75 to-[#070910]/85 pointer-events-none" />

        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={current.id || index}
            custom={direction}
            initial={{ opacity: 0, x: direction > 0 ? 36 : -36, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: direction > 0 ? -36 : 36, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => onPlay?.(current, index)}
            className="relative z-10 grid grid-cols-1 md:grid-cols-[1.15fr_1fr] items-center gap-6 p-5 sm:p-8 cursor-pointer group"
          >
            {/* Sharp Un-stretched Framed Artwork */}
            <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-white/15 bg-slate-900 shadow-[0_18px_45px_rgba(0,0,0,0.7)]">
              {thumb ? (
                <img
                  src={thumb}
                  alt={current.title}
                  onError={(e) => {
                    if (current.thumbnail && e.currentTarget.src !== current.thumbnail) {
                      e.currentTarget.src = current.thumbnail;
                    }
                  }}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Music2 size={42} className="text-slate-700" />
                </div>
              )}

              {/* Subtle floating play overlay on hover */}
              <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-600 text-white flex items-center justify-center shadow-2xl">
                  <Play size={22} fill="currentColor" className="ml-0.5" />
                </div>
              </div>
            </div>

            {/* Editorial Track Details */}
            <div className="flex flex-col justify-center space-y-4 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-orange-500/20 to-rose-500/20 border border-orange-400/30 text-[10px] font-black uppercase tracking-widest text-orange-200">
                  <Sparkles size={11} /> Spotlight #{index + 1}
                </span>
                {current.duration > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-slate-300">
                    <Clock size={10} /> {formatDuration(current.duration)}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl lg:text-3xl font-black text-white leading-snug line-clamp-2 group-hover:text-orange-200 transition-colors">
                  {current.title}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-slate-400 truncate">
                  {current.artist || 'YouTube Official'}
                </p>
              </div>

              <div className="pt-1 flex items-center gap-3">
                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-600 text-white text-xs font-extrabold shadow-[0_10px_28px_rgba(244,63,94,0.4)] group-hover:scale-[1.03] transition-transform">
                  <Play size={14} fill="currentColor" /> Play Now
                </span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Left / Right Glass Navigation Arrows */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); go(index - 1, -1); }}
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-all hover:scale-105"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); go(index + 1, 1); }}
              aria-label="Next slide"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center backdrop-blur-md transition-all hover:scale-105"
            >
              <ChevronRight size={17} />
            </button>
          </>
        )}
      </div>

      {/* Sleek Thumbnail Strip / Progress Pills */}
      {count > 1 && (
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {slides.map((s, i) => (
            <button
              key={s.id || i}
              type="button"
              onClick={() => go(i, i > index ? 1 : -1)}
              className={`group flex items-center gap-2 p-1 pr-3 rounded-full border transition-all ${
                i === index
                  ? 'bg-white/10 border-rose-400/50 text-white shadow-md'
                  : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-white hover:bg-white/[0.07]'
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
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
