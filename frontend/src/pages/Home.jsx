import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Play, Sparkles, TrendingUp, Flame, Headphones, Music2,
  Wand2, Loader2, ArrowRight, Radio, Disc3, Clock
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useSettings } from '../hooks/useSettings.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { ipc } from '../utils/ipc.js';
import { apiCache } from '../utils/apiCache.js';
import { isGeminiEnabled, generateMusicRecap, generateAiPlaylist } from '../utils/gemini.js';
import GlassSlider3D from '../components/ui/GlassSlider3D.jsx';

const AUTO_MIXES = [
  { id: 'trending',  title: 'New Trending Songs',  subtitle: 'Fresh trending singles',     query: 'new trending songs',         gradient: 'from-emerald-500/25 via-teal-500/10 to-transparent',   accent: 'text-emerald-300', icon: TrendingUp },
  { id: 'bollywood', title: 'Trending Bollywood',  subtitle: 'Latest Hindi trending hits', query: 'new trending hindi songs',   gradient: 'from-rose-500/25 via-orange-500/10 to-transparent',    accent: 'text-rose-300',    icon: Flame },
  { id: 'english',   title: 'Trending English',    subtitle: 'Global pop singles',         query: 'new trending english songs', gradient: 'from-indigo-500/25 via-violet-500/10 to-transparent', accent: 'text-indigo-300',  icon: Disc3 },
  { id: 'bhojpuri',  title: 'Trending Bhojpuri',   subtitle: 'Latest Bhojpuri hits',       query: 'new trending bhojpuri songs',gradient: 'from-amber-500/25 via-yellow-500/10 to-transparent',  accent: 'text-amber-300',   icon: Radio },
  { id: 'magahi',    title: 'Trending Magahi',     subtitle: 'Latest Magahi hits',         query: 'new trending magahi songs',  gradient: 'from-pink-500/25 via-rose-500/10 to-transparent',      accent: 'text-pink-300',    icon: Music2 },
  { id: 'khortha',   title: 'Trending Khortha',    subtitle: 'Latest Khortha hits',        query: 'new trending khortha songs', gradient: 'from-cyan-500/25 via-sky-500/10 to-transparent',       accent: 'text-cyan-300',    icon: Headphones },
];

function BeatReactiveBackground({ isPlaying, analyser }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 320;
    canvas.height = 180;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId;
    let phase = 0;
    let smoothBass = 0;
    let smoothMid = 0;
    let smoothTreble = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      let bass = 0;
      let mid = 0;
      let treble = 0;

      if (isPlaying && analyser) {
        const len = analyser.frequencyBinCount;
        const data = new Uint8Array(len);
        analyser.getByteFrequencyData(data);

        const bassEnd = Math.max(4, Math.floor(len * 0.08));
        const midEnd = Math.max(bassEnd + 4, Math.floor(len * 0.35));

        for (let i = 0; i < bassEnd; i++) bass += data[i];
        for (let i = bassEnd; i < midEnd; i++) mid += data[i];
        for (let i = midEnd; i < len; i++) treble += data[i];

        bass = bass / (bassEnd * 255);
        mid = mid / ((midEnd - bassEnd) * 255);
        treble = treble / (Math.max(1, len - midEnd) * 255);
      }

      smoothBass += (bass - smoothBass) * 0.18;
      smoothMid += (mid - smoothMid) * 0.14;
      smoothTreble += (treble - smoothTreble) * 0.14;

      if (!reducedMotion) {
        phase += 0.008 + smoothBass * 0.025;
      }

      const blobs = [
        {
          x: w * (0.22 + Math.cos(phase) * 0.08),
          y: h * (0.25 + Math.sin(phase * 0.9) * 0.08),
          r: w * (0.42 + smoothBass * 0.22),
          color: `hsla(${(340 + phase * 18) % 360}, 90%, 58%, ${0.22 + smoothBass * 0.34})`,
        },
        {
          x: w * (0.78 + Math.sin(phase * 0.8) * 0.08),
          y: h * (0.3 + Math.cos(phase * 1.1) * 0.08),
          r: w * (0.4 + smoothMid * 0.2),
          color: `hsla(${(165 + phase * 14) % 360}, 85%, 52%, ${0.18 + smoothMid * 0.3})`,
        },
        {
          x: w * (0.5 + Math.sin(phase * 0.6) * 0.12),
          y: h * (0.82 + Math.cos(phase * 0.7) * 0.06),
          r: w * (0.45 + smoothTreble * 0.22),
          color: `hsla(${(265 + phase * 22) % 360}, 88%, 62%, ${0.18 + smoothTreble * 0.3})`,
        },
      ];

      for (const b of blobs) {
        const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        grad.addColorStop(0, b.color);
        grad.addColorStop(1, 'rgba(5, 7, 12, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, analyser]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-90"
    />
  );
}

export default function Home() {
  const { library, history, favorites } = useLibrary();
  const { playMedia, isPlaying, analyser } = usePlayer();
  const { settings } = useSettings();
  const toast = useToast();
  const aiActive = isGeminiEnabled(settings);

  const [trending, setTrending] = useState(() => apiCache.peek('home:trending:v3') || []);
  const [loadingMix, setLoadingMix] = useState(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMixLoading, setAiMixLoading] = useState(false);
  const [recap, setRecap] = useState(null);
  const [recapLoading, setRecapLoading] = useState(false);

  useEffect(() => {
    if (trending.length > 0) return;
    apiCache
      .get('home:trending:v3', () => ipc.online.searchYouTube('new trending songs', 1), 30)
      .then((res) => setTrending((res || []).slice(0, 10)))
      .catch(() => {});
  }, [trending.length]);

  const toPlayableQueue = (tracks) =>
    tracks.map((t) => ({
      ...t,
      id: t.id?.startsWith('online-') ? t.id : `online-${t.id}`,
      filePath: 'online',
      type: 'audio',
      isOnline: true,
    }));

  const handlePlayAutoMix = async (mix) => {
    setLoadingMix(mix.id);
    try {
      const tracks = await apiCache.get(`mix:v2:${mix.id}`, () => ipc.online.searchYouTube(mix.query, 1), 30);
      if (!tracks?.length) {
        toast.error('Could not load this mix right now');
        return;
      }
      const q = toPlayableQueue(tracks);
      playMedia(q[0], q, 0);
      toast.success(`Playing ${mix.title}`);
    } catch {
      toast.error('Failed to start mix');
    } finally {
      setLoadingMix(null);
    }
  };

  const handleAiMixSubmit = async (e) => {
    e.preventDefault();
    if (!aiPrompt.trim() || !aiActive || aiMixLoading) return;
    setAiMixLoading(true);
    try {
      const mix = await generateAiPlaylist(settings.geminiApiKey, settings.geminiModel, aiPrompt.trim());
      const resolved = await Promise.all(
        mix.tracks.map((t) => ipc.online.searchYouTube(`${t.artist} ${t.title}`, 1).then((r) => r?.[0]).catch(() => null))
      );
      const valid = toPlayableQueue(resolved.filter(Boolean));
      if (!valid.length) {
        toast.error('Could not find playable streams for this AI mix');
        return;
      }
      playMedia(valid[0], valid, 0);
      toast.success(`Playing AI Mix: ${mix.title}`);
      setAiPrompt('');
    } catch (err) {
      toast.error(err.message || 'AI Mix failed');
    } finally {
      setAiMixLoading(false);
    }
  };

  const handleGenerateRecap = async () => {
    if (!aiActive || recapLoading) return;
    setRecapLoading(true);
    try {
      const artistCounts = {};
      for (const item of [...library, ...favorites]) {
        if (item.artist && item.artist !== 'Local Media') {
          artistCounts[item.artist] = (artistCounts[item.artist] || 0) + 1;
        }
      }
      const topArtists = Object.entries(artistCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([a]) => a);

      const data = await generateMusicRecap(settings.geminiApiKey, settings.geminiModel, {
        libraryCount: library.length,
        historyCount: history.length,
        favoritesCount: favorites.length,
        topArtists,
        recentTitles: history.slice(0, 6).map((h) => h.title),
      });
      setRecap(data);
    } catch (err) {
      toast.error(err.message || 'Could not generate AI Recap');
    } finally {
      setRecapLoading(false);
    }
  };

  const handlePlayRecapMix = async () => {
    if (!recap?.mixQueries?.length) return;
    setAiMixLoading(true);
    try {
      const results = await Promise.all(recap.mixQueries.map((q) => ipc.online.searchYouTube(q, 1).catch(() => [])));
      const merged = toPlayableQueue(results.flat().slice(0, 12));
      if (merged.length) {
        playMedia(merged[0], merged, 0);
        toast.success('Playing your AI Recap Mix');
      }
    } finally {
      setAiMixLoading(false);
    }
  };

  return (
    <div className="relative min-h-full">
      <BeatReactiveBackground isPlaying={isPlaying} analyser={analyser} />
      <div className="relative z-10 px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-8">
      {/* Glassmorphic Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
        <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-emerald-500/15 blur-[110px] pointer-events-none" />
        <div className="absolute -left-24 -bottom-24 w-72 h-72 rounded-full bg-cyan-500/15 blur-[110px] pointer-events-none" />

        <div className="relative z-10 w-full space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <Sparkles size={12} /> Spatial Audio Hub
            </span>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/online-hub"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold shadow-lg shadow-emerald-500/20 hover:opacity-95 transition-all active:scale-95"
              >
                <Play size={13} fill="currentColor" /> Explore YouTube
              </Link>
              <Link
                to="/library"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-bold transition-all"
              >
                Local Library ({library.length}) <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <GlassSlider3D
            slides={trending.slice(0, 6)}
            onPlay={(_, idx) => {
              const q = toPlayableQueue(trending);
              if (q[idx]) playMedia(q[idx], q, idx);
            }}
          />
        </div>
      </section>

      {/* Auto Playlist Suggestions (3D Glass Cards) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white">Auto Playlist Suggestions</h2>
            <p className="text-xs text-slate-400">One-click YouTube mixes curated for instant playback</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {AUTO_MIXES.map((mix) => {
            const Icon = mix.icon;
            const busy = loadingMix === mix.id;
            return (
              <motion.button
                key={mix.id}
                whileHover={{ y: -4, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handlePlayAutoMix(mix)}
                className={`group text-left rounded-2xl border border-white/10 bg-gradient-to-br ${mix.gradient} bg-white/[0.03] backdrop-blur-xl p-5 space-y-4 hover:border-white/20 transition-all shadow-lg`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-black/30 border border-white/10 flex items-center justify-center">
                    <Icon size={18} className={mix.accent} />
                  </div>
                  <div className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-emerald-400 group-hover:text-slate-950 flex items-center justify-center transition-colors">
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white truncate">{mix.title}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{mix.subtitle}</p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Trending YouTube Tracks */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white">Trending on YouTube</h2>
            <p className="text-xs text-slate-400">Click any track to stream full audio instantly</p>
          </div>
          <Link to="/online-hub" className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1">
            Search More <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {trending.map((track, idx) => (
            <motion.div
              key={track.id}
              whileHover={{ y: -4 }}
              onClick={() => {
                const q = toPlayableQueue(trending);
                playMedia(q[idx], q, idx);
              }}
              className="group cursor-pointer rounded-2xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/20 overflow-hidden transition-all"
            >
              <div className="relative aspect-square bg-slate-900 overflow-hidden">
                {track.thumbnail ? (
                  <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-600"><Music2 size={28} /></div>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="w-11 h-11 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shadow-xl">
                    <Play size={18} fill="currentColor" className="ml-0.5" />
                  </div>
                </div>
              </div>
              <div className="p-3 space-y-0.5">
                <p className="text-xs font-bold text-white truncate">{track.title}</p>
                <p className="text-[11px] text-slate-400 truncate">{track.artist}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Recently Played */}
      {history.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-cyan-400" />
              <h2 className="text-lg font-black text-white">Recently Played</h2>
            </div>
            <Link to="/history" className="text-xs font-bold text-slate-400 hover:text-white">View All</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.slice(0, 6).map((item) => (
              <div
                key={item.id}
                onClick={() => playMedia({ ...item, id: item.mediaId || item.id }, history, 0)}
                className="flex items-center gap-3 p-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.07] cursor-pointer transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <Play size={14} className="text-emerald-400 ml-0.5" fill="currentColor" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-400 truncate">{item.type === 'video' ? 'Video' : 'Audio'}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      </div>
    </div>
  );
}
