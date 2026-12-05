import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, Pause, SkipBack, SkipForward, Sparkles } from 'lucide-react';
import { usePlayer } from '../../hooks/usePlayer.jsx';
import ThreeDArtwork from './ThreeDArtwork.jsx';

export default function PartyVisualizer({ isOpen, onClose }) {
  const { currentMedia, isPlaying, togglePlay, playNext, playPrev, analyser, initAudioGraph } = usePlayer();
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    initAudioGraph();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId;
    let hue = 0;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = 'rgba(4, 6, 12, 0.28)';
      ctx.fillRect(0, 0, w, h);

      let bass = 0;
      const bars = 64;
      const values = new Array(bars).fill(0.08);

      if (analyser) {
        const len = analyser.frequencyBinCount;
        const data = new Uint8Array(len);
        analyser.getByteFrequencyData(data);
        const step = Math.max(1, Math.floor(len / bars));
        for (let i = 0; i < bars; i++) {
          values[i] = data[i * step] / 255;
        }
        for (let i = 0; i < Math.min(8, len); i++) bass += data[i];
        bass = bass / (Math.min(8, len) * 255);
      }

      hue = (hue + 0.5 + bass * 2.5) % 360;
      const cx = w / 2;
      const cy = h / 2 - 20;
      const baseR = Math.min(w, h) * 0.18 + bass * 26;

      // Radial neon spectrum ring
      for (let i = 0; i < bars; i++) {
        const angle = (i / bars) * Math.PI * 2;
        const barLen = 18 + values[i] * Math.min(w, h) * 0.18;
        const x1 = cx + Math.cos(angle) * baseR;
        const y1 = cy + Math.sin(angle) * baseR;
        const x2 = cx + Math.cos(angle) * (baseR + barLen);
        const y2 = cy + Math.sin(angle) * (baseR + barLen);

        ctx.strokeStyle = `hsla(${(hue + i * 4) % 360}, 92%, 62%, 0.9)`;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Bottom floor spectrum bars
      const floorBarW = w / bars;
      for (let i = 0; i < bars; i++) {
        const bh = values[i] * (h * 0.16);
        ctx.fillStyle = `hsla(${(hue + i * 3) % 360}, 90%, 58%, 0.35)`;
        ctx.fillRect(i * floorBarW + 2, h - bh, Math.max(2, floorBarW - 4), bh);
      }
    };

    draw();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isOpen, analyser, initAudioGraph]);

  if (!currentMedia) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] bg-[#04060c] flex flex-col items-center justify-center overflow-hidden select-none"
        >
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

          {/* Top Bar */}
          <div className="absolute top-5 inset-x-6 flex items-center justify-between z-10">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-extrabold uppercase tracking-widest text-white">
              <Sparkles size={13} className="text-amber-300" /> Party Visualizer
            </span>
            <button
              onClick={onClose}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors"
              title="Exit Party Mode (Esc)"
            >
              <X size={18} />
            </button>
          </div>

          {/* Center Artwork */}
          <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center -mt-10">
            <div
              className={`w-40 h-40 sm:w-48 sm:h-48 rounded-full overflow-hidden border-4 border-white/20 shadow-[0_0_60px_rgba(255,255,255,0.2)] ${
                isPlaying ? 'animate-[spin_14s_linear_infinite]' : ''
              }`}
            >
              {currentMedia.thumbnail ? (
                <img src={currentMedia.thumbnail} alt="" className="w-full h-full object-cover" />
              ) : (
                <ThreeDArtwork title={currentMedia.title} id={currentMedia.id} />
              )}
            </div>

            <div className="max-w-lg space-y-1">
              <h2 className="text-xl sm:text-3xl font-black text-white truncate">{currentMedia.title}</h2>
              <p className="text-xs sm:text-sm text-slate-300 truncate">{currentMedia.artist || 'Unknown Artist'}</p>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={playPrev}
                className="p-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white"
              >
                <SkipBack size={18} fill="currentColor" />
              </button>
              <button
                onClick={togglePlay}
                className="w-14 h-14 rounded-full bg-white text-slate-950 flex items-center justify-center shadow-2xl hover:scale-105 transition-transform"
              >
                {isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="ml-0.5" />}
              </button>
              <button
                onClick={playNext}
                className="p-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white"
              >
                <SkipForward size={18} fill="currentColor" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
