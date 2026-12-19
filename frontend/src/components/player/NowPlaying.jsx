import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown, Play, Pause, SkipBack, SkipForward,
  Volume2, VolumeX, Shuffle, Repeat, Repeat1, Heart,
  ListMusic, FastForward, Rewind, Zap, Clock, X, Info,
  Disc3, Radio, Sparkles, Wand2, Loader2
} from 'lucide-react';
import { usePlayer, REPEAT_NONE, REPEAT_ONE } from '../../hooks/usePlayer.jsx';
import { useLibrary } from '../../hooks/useLibrary.jsx';
import { useSettings } from '../../hooks/useSettings.jsx';
import { useToast } from '../ui/Toast.jsx';
import { ipc } from '../../utils/ipc.js';
import { isGeminiEnabled, generateAiUpNext, generateTrackInsights } from '../../utils/gemini.js';
import { formatDuration } from '../../utils/formatters.js';
import EqualizerBars from './EqualizerBars.jsx';
import MediaCard from './MediaCard.jsx';
import ThreeDArtwork from './ThreeDArtwork.jsx';
import PartyVisualizer from './PartyVisualizer.jsx';
import AmbientMixer from './AmbientMixer.jsx';

const SPEED_OPTIONS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
const SLEEP_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '10 Min', value: 10 },
  { label: '20 Min', value: 20 },
  { label: '30 Min', value: 30 },
  { label: '60 Min', value: 60 },
];

export default function NowPlaying() {
  const {
    currentMedia, isPlaying, progress, currentTime, duration,
    volume, isMuted, shuffle: isShuffle, repeat, speed,
    queue, playNext, playPrev, seekTo, seekSeconds, togglePlay,
    changeVolume, toggleMute, changeSpeed, toggleShuffle, cycleRepeat,
    showNowPlaying, setShowNowPlaying,
    audioRef, mpvMode, dolbyAtmos, setDolbyAtmos, atmosMode, setAtmosMode,
    analyser, initAudioGraph, sleepTimerEnd, setSleepTimer, clearSleepTimer,
    addToQueue,
  } = usePlayer();

  const { toggleFavorite, history } = useLibrary();
  const { settings } = useSettings();
  const toast = useToast();
  const aiActive = isGeminiEnabled(settings);

  const [showQueue, setShowQueue] = useState(false);
  const [showParty, setShowParty] = useState(false);
  const [autoQueueLoading, setAutoQueueLoading] = useState(false);
  const [insightLoading, setInsightLoading] = useState(false);
  const [trackInsight, setTrackInsight] = useState(null);
  const [showSpeed, setShowSpeed] = useState(false);
  const [showSleep, setShowSleep] = useState(false);
  const [activeTab, setActiveTab] = useState('player'); // 'player' | 'info'
  const [remainingTime, setRemainingTime] = useState('');
  const [dominantColor, setDominantColor] = useState('16, 185, 129');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [imgError, setImgError] = useState(false);

  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const videoContainerRef = useRef(null);

  useEffect(() => {
    setImgError(false);
    setTrackInsight(null);
  }, [currentMedia?.id]);

  // Video mounter
  useEffect(() => {
    if (videoContainerRef.current && audioRef?.current && currentMedia?.type === 'video' && !mpvMode) {
      const el = audioRef.current;
      el.className = 'w-full h-full object-contain bg-black rounded-3xl';
      videoContainerRef.current.appendChild(el);
      return () => {
        if (el.parentNode === videoContainerRef.current) videoContainerRef.current.removeChild(el);
      };
    }
  }, [currentMedia?.id, mpvMode, showNowPlaying, audioRef]);

  // Sleep timer ticker
  useEffect(() => {
    if (!sleepTimerEnd) {
      setRemainingTime('');
      return;
    }
    const id = setInterval(() => {
      const diff = sleepTimerEnd - Date.now();
      if (diff <= 0) {
        setRemainingTime('');
        clearInterval(id);
      } else {
        const m = Math.floor(diff / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        setRemainingTime(`${m}:${s.toString().padStart(2, '0')}`);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [sleepTimerEnd]);

  // Live spectrum visualizer
  useEffect(() => {
    if (!showNowPlaying || !audioRef?.current) return;
    initAudioGraph();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      if (!canvas.parentElement) return;
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      if (!analyser) return;

      const buf = analyser.frequencyBinCount;
      const data = new Uint8Array(buf);
      analyser.getByteFrequencyData(data);

      const bars = 40;
      const step = Math.max(1, Math.floor(buf / bars));
      const bw = Math.max(3, (w / bars) * 0.55);
      const gap = (w - bars * bw) / Math.max(1, bars - 1);

      for (let i = 0; i < bars; i++) {
        const val = data[i * step] / 255;
        const bh = Math.max(4, val * h * 0.8);
        const x = i * (bw + gap);
        const y = h - bh;
        ctx.fillStyle = `rgba(${dominantColor}, ${0.35 + val * 0.6})`;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, 4);
        ctx.fill();
      }
    };
    draw();

    return () => {
      cancelAnimationFrame(animationRef.current);
      window.removeEventListener('resize', resize);
    };
  }, [showNowPlaying, audioRef, dominantColor, analyser]);

  // Dominant color sampling
  useEffect(() => {
    if (!currentMedia?.thumbnail) {
      setDominantColor('16, 185, 129');
      return;
    }
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = currentMedia.thumbnail;
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 1, 1);
        const d = ctx.getImageData(0, 0, 1, 1).data;
        if (d[3] > 0) setDominantColor(`${d[0]}, ${d[1]}, ${d[2]}`);
      } catch {
        setDominantColor('16, 185, 129');
      }
    };
    img.onerror = () => setDominantColor('16, 185, 129');
  }, [currentMedia?.thumbnail]);

  if (!currentMedia) return null;

  const handleAutoQueue = async () => {
    if (!currentMedia || autoQueueLoading) return;
    setAutoQueueLoading(true);
    try {
      let added = 0;
      if (aiActive) {
        const suggestions = await generateAiUpNext(settings.geminiApiKey, settings.geminiModel, currentMedia, history);
        const resolved = await Promise.all(
          suggestions.map((s) => ipc.online.searchYouTube(`${s.artist} ${s.title}`, 1).then((r) => r?.[0]).catch(() => null))
        );
        for (const t of resolved.filter(Boolean)) {
          addToQueue({ ...t, id: `online-${t.id}`, filePath: 'online', type: 'audio', isOnline: true });
          added++;
        }
      } else {
        const query = `${currentMedia.artist && currentMedia.artist !== 'Local Media' ? currentMedia.artist : currentMedia.title} official`;
        const tracks = await ipc.online.searchYouTube(query, 1);
        for (const t of (tracks || []).slice(0, 5)) {
          if (!queue.some((q) => q.title === t.title)) {
            addToQueue({ ...t, id: `online-${t.id}`, filePath: 'online', type: 'audio', isOnline: true });
            added++;
          }
        }
      }
      if (added > 0) toast.success(`Added ${added} Up Next suggestions`);
      else toast.info('No similar tracks found');
    } catch (err) {
      toast.error(err.message || 'Auto-queue failed');
    } finally {
      setAutoQueueLoading(false);
    }
  };

  const handleFetchInsight = async () => {
    if (!currentMedia || !aiActive || insightLoading) return;
    setInsightLoading(true);
    try {
      const data = await generateTrackInsights(settings.geminiApiKey, settings.geminiModel, currentMedia);
      setTrackInsight(data);
    } catch (err) {
      toast.error(err.message || 'Could not load AI insights');
    } finally {
      setInsightLoading(false);
    }
  };

  const handleSeek = (e) => {
    const bar = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - bar.left) / bar.width;
    seekTo(Math.max(0, Math.min(1, frac)));
  };

  const handleArtMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -y * 12, y: x * 12 });
  };

  const RepeatIcon = repeat === REPEAT_ONE ? Repeat1 : Repeat;
  const isOnline = currentMedia.isOnline || currentMedia.id?.startsWith('online-');

  return (
    <AnimatePresence>
      {showNowPlaying && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 24 }}
          transition={{ type: 'spring', stiffness: 280, damping: 30 }}
          className="fixed inset-0 z-50 flex overflow-hidden"
          style={{ background: 'var(--os-bg-gradient, #06080e)' }}
        >
          {/* Clearer Vibrant Ambient Artwork Layer */}
          {currentMedia.thumbnail && (
            <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
              <img src={currentMedia.thumbnail} alt="" className="w-full h-full object-cover scale-110 opacity-35 blur-[55px] saturate-150" />
              <div
                className="absolute inset-0"
                style={{ background: 'radial-gradient(circle at 50% 35%, transparent 0%, color-mix(in srgb, var(--os-bg-void, #060913) 68%, transparent) 80%)' }}
              />
            </div>
          )}

          {/* Main Container */}
          <div className="relative z-10 flex-1 flex flex-col max-w-6xl mx-auto w-full px-4 sm:px-8 py-5 sm:py-7 overflow-y-auto scrollbar-none gap-6">
            {/* Top Header */}
            <div className="flex items-center justify-between gap-4">
              <button
                id="nowplaying-close"
                onClick={() => setShowNowPlaying(false)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-xs font-bold transition-colors"
              >
                <ChevronDown size={17} />
                <span className="hidden sm:inline">Close</span>
              </button>

              <div className="flex items-center gap-1 bg-white/[0.05] p-1 rounded-2xl border border-white/10">
                <button
                  onClick={() => setActiveTab('player')}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all ${
                    activeTab === 'player' ? 'bg-white text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Disc3 size={13} /> Player
                </button>
                <button
                  onClick={() => setActiveTab('info')}
                  className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all ${
                    activeTab === 'info' ? 'bg-white text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Info size={13} /> Details
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowParty(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/30 text-fuchsia-200 text-xs font-bold transition-colors"
                  title="Fullscreen Party Visualizer"
                >
                  <Sparkles size={14} />
                  <span className="hidden sm:inline">Party Mode</span>
                </button>
                <button
                  onClick={() => setShowQueue((v) => !v)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold transition-colors ${
                    showQueue
                      ? 'bg-emerald-400 text-slate-950 border-emerald-400'
                      : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/10 text-slate-200'
                  }`}
                >
                  <ListMusic size={16} />
                  <span className="hidden sm:inline">Queue ({queue.length})</span>
                </button>
              </div>
            </div>

            {/* Bento Studio Grid */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-center">
              {/* Left Bento Card: Visual Stage */}
              <div
                className="os-glass-card rounded-3xl p-5 sm:p-7 flex flex-col items-center gap-5 shadow-2xl"
                style={{ borderColor: 'var(--os-border-glow, var(--os-border-subtle))' }}
              >
                <AnimatePresence mode="wait">
                  {activeTab === 'player' ? (
                    <motion.div
                      key="bento-art"
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      onMouseMove={handleArtMove}
                      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
                      className="relative w-full max-w-[340px] aspect-square perspective-1000"
                    >
                      <motion.div
                        animate={isPlaying ? { rotate: 360 } : { rotate: 0 }}
                        transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                        className="absolute -inset-2.5 rounded-[34px] blur-xl opacity-55 pointer-events-none"
                        style={{
                          background: `conic-gradient(from 0deg, rgb(${dominantColor}), var(--os-accent-1), var(--os-accent-3), rgb(${dominantColor}))`,
                        }}
                      />
                      <motion.div
                        animate={{ rotateX: tilt.x, rotateY: tilt.y }}
                        transition={{ type: 'spring', stiffness: 160, damping: 18 }}
                        className="relative w-full h-full rounded-[26px] overflow-hidden border border-white/25 bg-slate-900 shadow-2xl"
                      >
                        {currentMedia.type === 'video' && !mpvMode ? (
                          <div ref={videoContainerRef} className="w-full h-full bg-black flex items-center justify-center" />
                        ) : currentMedia.thumbnail && !imgError ? (
                          <img
                            src={currentMedia.thumbnail}
                            alt={currentMedia.title}
                            className="w-full h-full object-cover"
                            onError={() => setImgError(true)}
                          />
                        ) : (
                          <ThreeDArtwork title={currentMedia.title} id={currentMedia.id} />
                        )}
                        <div className="absolute top-3.5 left-3.5 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15">
                          <EqualizerBars isPlaying={isPlaying} bars={3} />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-white">
                            {isPlaying ? 'Live' : 'Paused'}
                          </span>
                        </div>
                      </motion.div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="bento-info"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="w-full space-y-4"
                    >
                      <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                        <Info size={16} className="text-emerald-400" /> Track Specifications
                      </h3>
                      <div className="space-y-2.5 text-xs">
                        <div className="flex justify-between gap-4 py-2 border-b border-white/[0.06]">
                          <span className="text-slate-400">Title</span>
                          <span className="text-white font-semibold text-right truncate">{currentMedia.title}</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2 border-b border-white/[0.06]">
                          <span className="text-slate-400">Artist</span>
                          <span className="text-slate-200 text-right truncate">{currentMedia.artist || 'Unknown'}</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2 border-b border-white/[0.06]">
                          <span className="text-slate-400">Source</span>
                          <span className="text-emerald-300 font-semibold">{isOnline ? 'YouTube Audio' : 'Local Library'}</span>
                        </div>
                        <div className="flex justify-between gap-4 py-2">
                          <span className="text-slate-400">Duration</span>
                          <span className="text-slate-200 font-mono">{formatDuration(duration)}</span>
                        </div>
                      </div>

                      {aiActive && (
                        <div className="pt-3 border-t border-white/10 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 uppercase tracking-wider">
                              <Sparkles size={12} /> Gemini Track Insights
                            </span>
                            {!trackInsight && (
                              <button
                                onClick={handleFetchInsight}
                                disabled={insightLoading}
                                className="px-3 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10px] font-bold text-emerald-300"
                              >
                                {insightLoading ? 'Analyzing...' : 'Analyze'}
                              </button>
                            )}
                          </div>
                          {trackInsight && (
                            <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-2 text-xs">
                              <div className="flex flex-wrap gap-1.5">
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">{trackInsight.mood}</span>
                                <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[10px] font-bold">{trackInsight.genre}</span>
                              </div>
                              <p className="text-slate-300 leading-relaxed text-[11px]">{trackInsight.story}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Live Frequency Bar */}
                <div className="w-full max-w-[330px] h-11 rounded-2xl bg-black/30 border border-white/[0.08] px-3 py-1.5 overflow-hidden">
                  <canvas ref={canvasRef} className="w-full h-full block" />
                </div>
              </div>

              {/* Right Bento Card: Master Control Deck */}
              <div
                className="os-glass-card rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6"
                style={{ borderColor: 'var(--os-border-glow, var(--os-border-subtle))' }}
              >
                {/* Track Title & Favorite */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      <Radio size={10} style={{ color: `rgb(${dominantColor})` }} />
                      {isOnline ? 'YouTube Stream' : 'Local Audio'}
                    </span>
                    <h1 className="text-xl sm:text-3xl font-black text-white leading-tight line-clamp-2">
                      {currentMedia.title}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-400 font-medium truncate">
                      {currentMedia.artist || 'Unknown Artist'}
                    </p>
                  </div>

                  <button
                    onClick={() => toggleFavorite(currentMedia.id)}
                    className={`p-3 rounded-2xl border transition-all flex-shrink-0 ${
                      currentMedia.favorite
                        ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                        : 'bg-white/[0.05] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Heart size={18} fill={currentMedia.favorite ? 'currentColor' : 'none'} />
                  </button>
                </div>

                {/* Seekbar */}
                <div className="space-y-2">
                  <div onClick={handleSeek} className="h-2 rounded-full bg-white/10 cursor-pointer relative group">
                    <div
                      className="h-full rounded-full relative transition-[width] duration-100"
                      style={{
                        width: `${Math.min(100, Math.max(0, progress * 100))}%`,
                        background: `linear-gradient(90deg, var(--os-accent-1), var(--os-accent-3), rgb(${dominantColor}))`,
                        boxShadow: `0 0 14px rgba(${dominantColor}, 0.55)`,
                      }}
                    >
                      <span className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                  <div className="flex justify-between text-xs font-mono text-slate-400 tabular-nums">
                    <span>{formatDuration(currentTime)}</span>
                    <span>{formatDuration(duration)}</span>
                  </div>
                </div>

                {/* Transport Buttons */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    id="np-shuffle"
                    onClick={toggleShuffle}
                    className="p-2.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                    style={{ color: isShuffle ? `rgb(${dominantColor})` : '' }}
                  >
                    <Shuffle size={18} />
                  </button>

                  <div className="flex items-center gap-2 sm:gap-3">
                    <button id="np-prev" onClick={playPrev} className="p-3 rounded-2xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-200">
                      <SkipBack size={18} fill="currentColor" />
                    </button>
                    <button id="np-back10" onClick={() => seekSeconds(-10)} className="hidden sm:flex p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/10 text-slate-400 hover:text-white">
                      <Rewind size={15} />
                    </button>

                    <motion.button
                      id="np-play"
                      onClick={togglePlay}
                      whileHover={{ scale: 1.09 }}
                      whileTap={{ scale: 0.92 }}
                      animate={isPlaying ? { boxShadow: [`0 0 24px rgba(${dominantColor}, 0.45)`, `0 0 42px rgba(${dominantColor}, 0.8)`, `0 0 24px rgba(${dominantColor}, 0.45)`] } : {}}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-15 h-15 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-white shadow-2xl cursor-pointer"
                      style={{
                        background: `linear-gradient(135deg, rgb(${dominantColor}), var(--os-accent-1))`,
                        boxShadow: `0 10px 30px rgba(${dominantColor}, 0.5)`,
                      }}
                    >
                      {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-0.5" />}
                    </motion.button>

                    <button id="np-fwd10" onClick={() => seekSeconds(10)} className="hidden sm:flex p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/10 text-slate-400 hover:text-white">
                      <FastForward size={15} />
                    </button>
                    <button id="np-next" onClick={playNext} className="p-3 rounded-2xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-200">
                      <SkipForward size={18} fill="currentColor" />
                    </button>
                  </div>

                  <button
                    id="np-repeat"
                    onClick={cycleRepeat}
                    className="p-2.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                    style={{ color: repeat !== REPEAT_NONE ? `rgb(${dominantColor})` : '' }}
                  >
                    <RepeatIcon size={18} />
                  </button>
                </div>

                {/* Audio Controls Footer */}
                <div className="pt-4 border-t border-white/10 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={() => setDolbyAtmos(!dolbyAtmos)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all ${
                        dolbyAtmos
                          ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 border-transparent'
                          : 'bg-white/[0.04] text-slate-400 border-white/10 hover:text-white'
                      }`}
                    >
                      <Sparkles size={12} /> Dolby Atmos {dolbyAtmos ? 'On' : 'Off'}
                    </button>

                    {dolbyAtmos && (
                      <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                        {['music', 'movie', 'spatial'].map((m) => (
                          <button
                            key={m}
                            onClick={() => setAtmosMode(m)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                              atmosMode === m ? 'bg-white/15 text-white' : 'text-slate-400'
                            }`}
                          >
                            {m === 'spatial' ? '3D' : m}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-1 min-w-[140px] max-w-[200px]">
                      <button onClick={toggleMute} className="text-slate-400 hover:text-white">
                        {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                      </button>
                      <input
                        type="range"
                        min="0"
                        max="200"
                        value={isMuted ? 0 : volume}
                        onChange={(e) => changeVolume(Number(e.target.value))}
                        className="w-full h-1 accent-emerald-400 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <AmbientMixer />
                      <div className="relative">
                        <button
                          onClick={() => { setShowSpeed((v) => !v); setShowSleep(false); }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold font-mono bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-200"
                        >
                          <Zap size={11} /> {speed}x
                        </button>
                        {showSpeed && (
                          <div className="absolute bottom-full mb-2 right-0 rounded-2xl border border-white/10 bg-[#0b101b]/95 p-1.5 shadow-2xl z-50 min-w-[72px] space-y-0.5">
                            {SPEED_OPTIONS.map((s) => (
                              <button
                                key={s}
                                onClick={() => { changeSpeed(s); setShowSpeed(false); }}
                                className={`w-full text-left px-2.5 py-1 rounded-xl text-[10px] font-mono ${
                                  speed === s ? 'bg-white/15 text-white font-bold' : 'text-slate-400 hover:bg-white/5'
                                }`}
                              >
                                {s}x
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="relative">
                        <button
                          onClick={() => { setShowSleep((v) => !v); setShowSpeed(false); }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold font-mono bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-200"
                          style={{ color: sleepTimerEnd ? `rgb(${dominantColor})` : '' }}
                        >
                          <Clock size={11} /> {remainingTime || 'Timer'}
                        </button>
                        {showSleep && (
                          <div className="absolute bottom-full mb-2 right-0 rounded-2xl border border-white/10 bg-[#0b101b]/95 p-1.5 shadow-2xl z-50 min-w-[88px] space-y-0.5">
                            {SLEEP_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                onClick={() => {
                                  if (opt.value === 0) clearSleepTimer();
                                  else setSleepTimer(opt.value);
                                  setShowSleep(false);
                                }}
                                className="w-full text-left px-2.5 py-1 rounded-xl text-[10px] font-semibold text-slate-300 hover:bg-white/10"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Queue Slide-over Drawer */}
          <AnimatePresence>
            {showQueue && (
              <motion.div
                initial={{ x: 340 }}
                animate={{ x: 0 }}
                exit={{ x: 340 }}
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                className="w-80 h-full border-l flex flex-col z-20 backdrop-blur-2xl shadow-2xl"
                style={{
                  background: 'var(--os-surface-glass-2)',
                  borderColor: 'var(--os-border-subtle)',
                }}
              >
                <div className="flex items-center justify-between px-4 py-4 border-b border-white/10 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ListMusic size={16} className="text-emerald-400" />
                    <h3 className="font-bold text-xs text-white uppercase tracking-wider">Up Next</h3>
                    <span className="text-[10px] text-slate-500 font-bold">({queue.length})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleAutoQueue}
                      disabled={autoQueueLoading}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10px] font-bold text-emerald-300"
                    >
                      {autoQueueLoading ? <Loader2 size={11} className="animate-spin" /> : <Wand2 size={11} />}
                      <span>{aiActive ? 'AI Mix' : 'Similar'}</span>
                    </button>
                    <button onClick={() => setShowQueue(false)} className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white">
                      <X size={16} />
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
                  {queue.map((m, i) => (
                    <MediaCard key={m.id} media={m} queue={queue} index={i} compact />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <PartyVisualizer isOpen={showParty} onClose={() => setShowParty(false)} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
