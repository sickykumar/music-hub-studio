import { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  Play, Pause, Sparkles, TrendingUp, Flame, Headphones, Music2,
  Loader2, ArrowRight, Radio, Disc3, Clock, Heart, ListMusic,
  ChevronDown, Palette, Plus, Library as LibraryIcon, Shuffle, RefreshCw,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { ipc } from '../utils/ipc.js';
import { apiCache } from '../utils/apiCache.js';
import GlassSlider3D from '../components/ui/GlassSlider3D.jsx';

const AUTO_MIXES = [
  { id: 'trending',   title: 'New Trending Songs',  subtitle: 'Fresh global & Indian hits',  query: 'new trending songs',         accent: '#10b981', glow: 'rgba(16,185,129,0.28)', icon: TrendingUp },
  { id: 'bollywood',  title: 'Trending Bollywood',  subtitle: 'Latest Hindi chartbusters',   query: 'new trending hindi songs',   accent: '#f43f5e', glow: 'rgba(244,63,94,0.28)',  icon: Flame },
  { id: 'english',    title: 'Trending English',    subtitle: 'Global pop & viral singles',  query: 'new trending english songs', accent: '#6366f1', glow: 'rgba(99,102,241,0.28)', icon: Disc3 },
  { id: 'bhojpuri',   title: 'Trending Bhojpuri',   subtitle: 'Top Bhojpuri superhits',      query: 'new trending bhojpuri songs',accent: '#f59e0b', glow: 'rgba(245,158,11,0.28)', icon: Radio },
  { id: 'punjabi',    title: 'Punjabi Bangers',     subtitle: 'High-energy Punjabi tracks',  query: 'new trending punjabi songs', accent: '#f97316', glow: 'rgba(249,115,22,0.28)', icon: Flame },
  { id: 'magahi',     title: 'Trending Magahi',     subtitle: 'Latest Magahi hits',          query: 'new trending magahi songs',  accent: '#ec4899', glow: 'rgba(236,72,153,0.28)', icon: Music2 },
  { id: 'khortha',    title: 'Trending Khortha',    subtitle: 'Fresh Khortha favorites',     query: 'new trending khortha songs', accent: '#06b6d4', glow: 'rgba(6,182,212,0.28)',  icon: Headphones },
  { id: 'lofi',       title: 'Lo-Fi Chill Night',   subtitle: 'Slowed, reverb & study vibes',query: 'lofi chill hindi songs',     accent: '#8b5cf6', glow: 'rgba(139,92,246,0.28)', icon: Disc3 },
  { id: 'devotional', title: 'Devotional & Bhakti', subtitle: 'Peaceful bhajans & mantras',  query: 'morning bhajan hindi',       accent: '#eab308', glow: 'rgba(234,179,8,0.28)',  icon: Sparkles },
];

const PLAYLIST_PALETTES = [
  ['#10b981', '#06b6d4'],
  ['#f43f5e', '#f59e0b'],
  ['#6366f1', '#a855f7'],
  ['#0ea5e9', '#2dd4bf'],
  ['#ec4899', '#8b5cf6'],
  ['#f97316', '#facc15'],
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function HeroTiltStage({ children }) {
  const ref = useRef(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), { stiffness: 180, damping: 22 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), { stiffness: 180, damping: 22 });

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div ref={ref} onMouseMove={handleMove} onMouseLeave={handleLeave} style={{ perspective: 1400 }}>
      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative"
      >
        {children}
      </motion.div>
    </div>
  );
}

function AnimatedEqBars({ active }) {
  return (
    <div className="flex items-end gap-1 h-5" aria-hidden="true">
      {[0.6, 1, 0.75, 0.9, 0.5].map((h, i) => (
        <motion.span
          key={i}
          animate={active ? { scaleY: [0.25, h, 0.4, 1, 0.3] } : { scaleY: 0.25 }}
          transition={{ duration: 0.8 + i * 0.12, repeat: Infinity, ease: 'easeInOut' }}
          className="w-1 h-full rounded-full origin-bottom"
          style={{ background: 'linear-gradient(to top, var(--os-accent-1), var(--os-accent-3))' }}
        />
      ))}
    </div>
  );
}

export default function Home() {
  const { library, playlists, history, favorites } = useLibrary();
  const { playMedia, currentMedia, isPlaying, togglePlay } = usePlayer();
  const toast = useToast();

  const [trending, setTrending] = useState(() => apiCache.peek('home:trending:v4') || []);
  const [trendingPage, setTrendingPage] = useState(1);
  const [loadingMoreTrending, setLoadingMoreTrending] = useState(false);
  const [loadingMix, setLoadingMix] = useState(null);
  const [mixThumbs, setMixThumbs] = useState({});
  const playlistsRef = useRef(null);

  useEffect(() => {
    if (trending.length > 0) return;
    apiCache
      .get('home:trending:v4', () => ipc.online.searchYouTube('new trending songs', 1), 30)
      .then((res) => setTrending(res || []))
      .catch(() => {});
  }, [trending.length]);

  useEffect(() => {
    let active = true;
    AUTO_MIXES.forEach((mix) => {
      const cached = apiCache.peek(`mix:v3:${mix.id}`);
      if (cached?.[0]?.thumbnail) {
        setMixThumbs((prev) => (prev[mix.id] ? prev : { ...prev, [mix.id]: cached[0].thumbnail }));
        return;
      }
      apiCache
        .get(`mix:v3:${mix.id}`, () => ipc.online.searchYouTube(mix.query, 1), 30)
        .then((res) => {
          if (!active || !res?.[0]?.thumbnail) return;
          setMixThumbs((prev) => ({ ...prev, [mix.id]: res[0].thumbnail }));
        })
        .catch(() => {});
    });
    return () => { active = false; };
  }, []);

  const toPlayableQueue = (tracks) =>
    tracks.map((t) => ({
      ...t,
      id: t.id?.startsWith('online-') ? t.id : `online-${t.id}`,
      filePath: 'online',
      type: 'audio',
      isOnline: true,
    }));

  const handleLoadMoreTrending = async () => {
    if (loadingMoreTrending) return;
    setLoadingMoreTrending(true);
    const nextPage = trendingPage + 1;
    try {
      const more = await ipc.online.searchYouTube('new trending songs', nextPage);
      if (Array.isArray(more) && more.length > 0) {
        setTrending((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...more.filter((x) => x?.id && !seen.has(x.id))];
        });
        setTrendingPage(nextPage);
      } else {
        toast.info('No more tracks right now');
      }
    } catch {
      toast.error('Could not load more songs');
    } finally {
      setLoadingMoreTrending(false);
    }
  };

  const handlePlayAutoMix = async (mix) => {
    setLoadingMix(mix.id);
    try {
      const tracks = await apiCache.get(`mix:v3:${mix.id}`, () => ipc.online.searchYouTube(mix.query, 1), 30);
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

  const handlePlayUserPlaylist = (pl) => {
    const items = (pl.mediaIds || [])
      .map((id) => library.find((m) => m.id === id))
      .filter(Boolean);
    if (!items.length) {
      toast.info(`"${pl.name}" is empty`);
      return;
    }
    playMedia(items[0], items, 0);
    toast.success(`Playing playlist: ${pl.name}`);
  };

  const handleShufflePlay = () => {
    const pool = library.length > 0 ? library : toPlayableQueue(trending);
    if (!pool.length) {
      toast.info('Add local songs or wait for trending tracks');
      return;
    }
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    playMedia(shuffled[0], shuffled, 0);
    toast.success('Shuffle playback started!');
  };

  const stats = useMemo(
    () => [
      { label: 'Library Tracks', value: library.length, icon: LibraryIcon, color: '#10b981', to: '/library' },
      { label: 'Playlists', value: playlists.length + AUTO_MIXES.length, icon: ListMusic, color: '#6366f1', to: '/playlists' },
      { label: 'Favorites', value: favorites.length, icon: Heart, color: '#f43f5e', to: '/favorites' },
      { label: 'Recently Played', value: history.length, icon: Clock, color: '#06b6d4', to: '/history' },
    ],
    [library.length, playlists.length, favorites.length, history.length]
  );

  const featuredSlide = currentMedia || trending[0];

  return (
    <div className="relative min-h-full">
      <div className="relative z-10 max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* ══════════════════════════════════════════════════════════════════
            FIRST FULL-SCREEN VIEWPORT — ZERO PLAYLISTS SHOWN ABOVE THE FOLD
           ══════════════════════════════════════════════════════════════════ */}
        <section className="min-h-[calc(100vh-118px)] flex flex-col justify-between py-6 sm:py-8 gap-6">
          {/* Luminous 3D Hero Stage */}
          <HeroTiltStage>
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="relative overflow-hidden rounded-[32px] p-6 sm:p-9 lg:p-11 border shadow-[0_32px_90px_-24px_rgba(2,6,23,0.65)]"
              style={{
                background: 'var(--os-surface-glass)',
                borderColor: 'var(--os-border-glow, var(--os-border-subtle))',
                backdropFilter: 'blur(var(--os-blur, 24px)) saturate(185%)',
                WebkitBackdropFilter: 'blur(var(--os-blur, 24px)) saturate(185%)',
              }}
            >
              {/* Bright Specular Corner Glows */}
              <div
                className="pointer-events-none absolute -top-28 -right-28 w-96 h-96 rounded-full blur-[110px] opacity-65"
                style={{ background: 'var(--os-accent-1)' }}
              />
              <div
                className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full blur-[110px] opacity-50"
                style={{ background: 'var(--os-accent-2)' }}
              />
              <div
                className="pointer-events-none inset-x-0 top-0 h-px absolute opacity-60"
                style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.85), transparent)' }}
              />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left Column: Headline + Action Deck + Stats */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-black uppercase tracking-widest border shadow-sm"
                      style={{
                        background: 'var(--os-pill-active-bg)',
                        borderColor: 'var(--os-pill-active-border)',
                        color: 'var(--os-text-primary)',
                      }}
                    >
                      <Sparkles size={12} style={{ color: 'var(--os-accent-1)' }} />
                      {getGreeting()} · Spatial Audio Studio
                    </span>
                    <AnimatedEqBars active={isPlaying} />
                  </div>

                  <div className="space-y-2.5">
                    <h1
                      className="font-display text-4xl sm:text-5xl xl:text-6xl font-black leading-[1.04] tracking-tight"
                      style={{ color: 'var(--os-text-primary)' }}
                    >
                      Feel Every Beat in{' '}
                      <span
                        className="bg-clip-text text-transparent"
                        style={{
                          backgroundImage: 'linear-gradient(120deg, var(--os-accent-1), var(--os-accent-3), var(--os-accent-2))',
                        }}
                      >
                        Pure 3D Sound
                      </span>
                    </h1>
                    <p
                      className="text-sm sm:text-base max-w-xl leading-relaxed"
                      style={{ color: 'var(--os-text-secondary)' }}
                    >
                      Your luminous Windows desktop studio for offline lossless playback, YouTube HD streaming, category downloads, and live reactive visuals.
                    </p>
                  </div>

                  {/* Primary Action Deck */}
                  <div className="flex flex-wrap items-center gap-3">
                    <motion.button
                      whileHover={{ scale: 1.04, y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        if (currentMedia) togglePlay();
                        else handleShufflePlay();
                      }}
                      className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl text-sm font-extrabold text-white shadow-xl cursor-pointer"
                      style={{
                        background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))',
                        boxShadow: '0 14px 30px -10px var(--os-accent-1)',
                      }}
                    >
                      {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                      <span>{currentMedia ? (isPlaying ? 'Pause Track' : 'Resume Track') : 'Start Listening'}</span>
                    </motion.button>

                    <motion.button
                      whileHover={{ scale: 1.04, y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={handleShufflePlay}
                      className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-bold glass-pill cursor-pointer"
                    >
                      <Shuffle size={15} style={{ color: 'var(--os-accent-3)' }} />
                      <span>Shuffle Mix</span>
                    </motion.button>

                    <Link
                      to="/online-hub"
                      className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-sm font-bold glass-pill hover:opacity-100"
                    >
                      <Radio size={15} style={{ color: 'var(--os-accent-1)' }} />
                      <span>YouTube Hub</span>
                    </Link>

                    <Link
                      to="/settings"
                      className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl text-sm font-bold glass-pill"
                      title="Open 3D Theme Studio"
                    >
                      <Palette size={15} style={{ color: 'var(--os-accent-2)' }} />
                      <span className="hidden sm:inline">Themes</span>
                    </Link>
                  </div>

                  {/* 4 Live 3D Glass KPI Tiles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    {stats.map((st) => {
                      const Icon = st.icon;
                      return (
                        <Link key={st.label} to={st.to}>
                          <motion.div
                            whileHover={{ y: -4, scale: 1.03 }}
                            className="p-3.5 rounded-2xl border backdrop-blur-md transition-all"
                            style={{
                              background: 'var(--os-surface-pill)',
                              borderColor: 'var(--os-border-subtle)',
                            }}
                          >
                            <div className="flex items-center justify-between mb-1.5">
                              <Icon size={15} style={{ color: st.color }} />
                              <ArrowRight size={12} className="opacity-45" />
                            </div>
                            <p className="text-xl font-black font-display" style={{ color: 'var(--os-text-primary)' }}>
                              {st.value}
                            </p>
                            <p className="text-[11px] font-medium truncate" style={{ color: 'var(--os-text-muted)' }}>
                              {st.label}
                            </p>
                          </motion.div>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Floating 3D Holographic Vinyl / Now Playing Orb */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center">
                  <motion.div
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="relative w-full max-w-[340px] aspect-square flex items-center justify-center"
                  >
                    {/* Outer Orbit Ring */}
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                      className="absolute inset-2 rounded-full border-2 border-dashed opacity-45"
                      style={{ borderColor: 'var(--os-accent-3)' }}
                    />
                    <motion.div
                      animate={{ rotate: -360 }}
                      transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                      className="absolute inset-7 rounded-full border opacity-55"
                      style={{ borderColor: 'var(--os-accent-1)' }}
                    />

                    {/* Luminous Core Vinyl Disc */}
                    <div
                      className={`relative w-[68%] h-[68%] rounded-full overflow-hidden border-2 shadow-[0_24px_60px_rgba(0,0,0,0.55)] ${isPlaying ? 'animate-rotate-vinyl' : ''}`}
                      style={{
                        borderColor: 'rgba(255,255,255,0.35)',
                        boxShadow: '0 0 55px -10px var(--os-accent-1), inset 0 0 28px rgba(255,255,255,0.22)',
                      }}
                    >
                      {featuredSlide?.thumbnail ? (
                        <img
                          src={featuredSlide.thumbnail}
                          alt={featuredSlide.title || 'Featured'}
                          className="w-full h-full object-cover brightness-110 saturate-115"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{
                            background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2), var(--os-accent-3))',
                          }}
                        >
                          <Disc3 size={68} className="text-white drop-shadow-2xl" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-tr from-black/25 via-transparent to-white/25" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md border-2 border-white/50" />
                      </div>
                    </div>

                    {/* Floating Glass Now-Playing Chip */}
                    {featuredSlide && (
                      <div
                        className="absolute -bottom-3 inset-x-3 px-4 py-2.5 rounded-2xl border backdrop-blur-xl shadow-2xl flex items-center gap-3"
                        style={{
                          background: 'var(--os-surface-glass-2)',
                          borderColor: 'var(--os-border-glow, var(--os-border-subtle))',
                        }}
                      >
                        <AnimatedEqBars active={isPlaying} />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate" style={{ color: 'var(--os-text-primary)' }}>
                            {featuredSlide.title}
                          </p>
                          <p className="text-[10px] truncate" style={{ color: 'var(--os-text-muted)' }}>
                            {featuredSlide.artist || 'Featured Track'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (currentMedia) togglePlay();
                            else if (trending[0]) {
                              const q = toPlayableQueue(trending);
                              playMedia(q[0], q, 0);
                            }
                          }}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0 shadow-lg cursor-pointer"
                          style={{ background: 'var(--os-accent-1)' }}
                        >
                          {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" className="ml-0.5" />}
                        </button>
                      </div>
                    )}
                  </motion.div>
                </div>
              </div>
            </motion.div>
          </HeroTiltStage>

          {/* Compact 3D Featured Track Slider — Still Zero Playlists Above Fold */}
          {trending.length > 0 && (
            <div className="hidden xl:block">
              <GlassSlider3D
                slides={trending.slice(0, 6)}
                onPlay={(_, idx) => {
                  const q = toPlayableQueue(trending);
                  if (q[idx]) playMedia(q[idx], q, idx);
                }}
              />
            </div>
          )}

          {/* Scroll Down Cue to Discover Playlists */}
          <div className="flex justify-center pt-1">
            <motion.button
              type="button"
              onClick={() => playlistsRef.current?.scrollIntoView({ behavior: 'smooth' })}
              animate={{ y: [0, 6, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass-pill text-xs font-bold cursor-pointer shadow-lg"
            >
              <span>Scroll to Explore Unlimited Playlists</span>
              <ChevronDown size={15} style={{ color: 'var(--os-accent-1)' }} />
            </motion.button>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════════════════════
            BELOW THE FOLD — UNLIMITED PLAYLISTS, MIXES & INFINITE TRENDING
           ══════════════════════════════════════════════════════════════════ */}
        <div ref={playlistsRef} className="py-10 pb-36 space-y-12">
          {/* Your Custom & Category Playlists (Unlimited) */}
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.4 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-black" style={{ color: 'var(--os-text-primary)' }}>
                  Your Playlists ({playlists.length})
                </h2>
                <p className="text-xs" style={{ color: 'var(--os-text-muted)' }}>
                  Unlimited custom &amp; auto-category playlists ready for 1-click playback
                </p>
              </div>
              <Link
                to="/playlists"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold glass-pill"
              >
                <Plus size={14} style={{ color: 'var(--os-accent-1)' }} /> Manage / Create Playlist
              </Link>
            </div>

            {playlists.length === 0 ? (
              <div className="os-glass-card p-8 text-center space-y-3">
                <ListMusic size={28} className="mx-auto opacity-60" style={{ color: 'var(--os-accent-1)' }} />
                <p className="text-sm font-bold">No custom playlists yet</p>
                <p className="text-xs opacity-70">Download songs or create your own unlimited playlists inside Playlists.</p>
                <Link
                  to="/playlists"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                  style={{ background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))' }}
                >
                  <Plus size={14} /> Create First Playlist
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5" style={{ perspective: 1200 }}>
                {playlists.map((pl, idx) => {
                  const [c1, c2] = PLAYLIST_PALETTES[idx % PLAYLIST_PALETTES.length];
                  const items = (pl.mediaIds || []).map((id) => library.find((m) => m.id === id)).filter(Boolean);
                  const thumbs = [...new Set(items.map((m) => m.thumbnail).filter(Boolean))].slice(0, 4);
                  return (
                    <motion.button
                      key={pl.id}
                      initial={{ opacity: 0, y: 20, scale: 0.96 }}
                      whileInView={{ opacity: 1, y: 0, scale: 1 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.35, delay: (idx % 4) * 0.05 }}
                      whileHover={{ y: -9, scale: 1.03, rotateX: 3, rotateY: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handlePlayUserPlaylist(pl)}
                      className="group os-glass-card text-left p-3.5 space-y-3.5 cursor-pointer relative overflow-hidden"
                      style={{ transformStyle: 'preserve-3d' }}
                    >
                      {/* Animated ambient halo */}
                      <div
                        className="pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full blur-2xl opacity-35 group-hover:opacity-80 group-hover:scale-125 transition-all duration-500"
                        style={{ background: c1 }}
                      />

                      {/* Rich Cover Artwork (2x2 Collage / Lead Thumbnail / 3D Gradient Disc) */}
                      <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shadow-xl">
                        {thumbs.length >= 4 ? (
                          <div className="grid grid-cols-2 grid-rows-2 w-full h-full">
                            {thumbs.map((src, ti) => (
                              <img
                                key={ti}
                                src={src}
                                alt=""
                                className="w-full h-full object-cover brightness-105 group-hover:scale-110 transition-transform duration-500"
                              />
                            ))}
                          </div>
                        ) : thumbs.length >= 1 ? (
                          <img
                            src={thumbs[0]}
                            alt={pl.name}
                            className="w-full h-full object-cover brightness-110 group-hover:scale-110 transition-transform duration-500"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center relative"
                            style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                          >
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
                              className="w-20 h-20 rounded-full border-2 border-white/35 bg-black/25 backdrop-blur-sm flex items-center justify-center shadow-2xl"
                            >
                              <Disc3 size={34} className="text-white" />
                            </motion.div>
                          </div>
                        )}

                        {/* Glossy light sweep on hover */}
                        <div className="pointer-events-none absolute inset-y-0 -left-full w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent group-hover:translate-x-[320%] transition-transform duration-700 ease-out" />

                        {/* Dark readability vignette */}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/10" />

                        {/* Floating track count badge */}
                        <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-[10px] font-bold text-white shadow">
                          {items.length} {items.length === 1 ? 'song' : 'songs'}
                        </span>

                        {/* Animated equalizer corner */}
                        <div className="absolute bottom-2.5 left-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                          <AnimatedEqBars active />
                        </div>

                        {/* Spinning 3D Play button */}
                        <div
                          className="absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full flex items-center justify-center text-white shadow-2xl scale-90 group-hover:scale-110 group-hover:rotate-6 transition-all duration-300"
                          style={{
                            background: `linear-gradient(135deg, ${c1}, ${c2})`,
                            boxShadow: `0 8px 24px ${c1}aa`,
                          }}
                        >
                          <Play size={17} fill="currentColor" className="ml-0.5" />
                        </div>
                      </div>

                      <div className="relative z-10 px-1 pb-0.5 space-y-0.5">
                        <h3 className="text-sm font-black truncate" style={{ color: 'var(--os-text-primary)' }}>
                          {pl.name}
                        </h3>
                        <p className="text-[11px] truncate" style={{ color: 'var(--os-text-muted)' }}>
                          {pl.description || 'Auto-saved playlist'}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </motion.section>

          {/* Auto Curated YouTube Mixes */}
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.4 }}
            className="space-y-4"
          >
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-black" style={{ color: 'var(--os-text-primary)' }}>
                Curated Live Mixes ({AUTO_MIXES.length})
              </h2>
              <p className="text-xs" style={{ color: 'var(--os-text-muted)' }}>
                One-click YouTube playlists across every mood &amp; regional vibe
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" style={{ perspective: 1200 }}>
              {AUTO_MIXES.map((mix, idx) => {
                const Icon = mix.icon;
                const busy = loadingMix === mix.id;
                const thumb = mixThumbs[mix.id];
                return (
                  <motion.button
                    key={mix.id}
                    initial={{ opacity: 0, y: 20, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35, delay: (idx % 3) * 0.06 }}
                    whileHover={{ y: -8, scale: 1.025, rotateX: 3 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handlePlayAutoMix(mix)}
                    className="group os-glass-card text-left p-3.5 relative overflow-hidden cursor-pointer flex items-center gap-4"
                    style={{
                      background: `radial-gradient(circle at 85% 15%, ${mix.glow}, transparent 60%), var(--os-surface-glass)`,
                    }}
                  >
                    {/* Thumbnail Cover with spinning glow & shimmer */}
                    <div className="relative w-24 h-24 rounded-2xl overflow-hidden border border-white/15 shrink-0 shadow-xl bg-slate-950">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={mix.title}
                          className="w-full h-full object-cover brightness-110 group-hover:scale-115 transition-transform duration-500"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{ background: `linear-gradient(135deg, ${mix.accent}, #0f172a)` }}
                        >
                          <Icon size={28} className="text-white" />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-y-0 -left-full w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent group-hover:translate-x-[320%] transition-transform duration-700 ease-out" />
                      <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <AnimatedEqBars active />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border"
                        style={{ background: `${mix.accent}22`, borderColor: `${mix.accent}55`, color: mix.accent }}
                      >
                        <Icon size={10} /> Live Mix
                      </span>
                      <h3 className="text-sm sm:text-base font-black truncate" style={{ color: 'var(--os-text-primary)' }}>
                        {mix.title}
                      </h3>
                      <p className="text-[11px] truncate" style={{ color: 'var(--os-text-muted)' }}>
                        {mix.subtitle}
                      </p>
                    </div>

                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-xl shrink-0 group-hover:scale-115 group-hover:rotate-6 transition-all duration-300"
                      style={{
                        background: mix.accent,
                        boxShadow: `0 8px 24px ${mix.glow}`,
                      }}
                    >
                      {busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={15} fill="currentColor" className="ml-0.5" />}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </motion.section>

          {/* Infinite Trending YouTube Feed */}
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.4 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-black" style={{ color: 'var(--os-text-primary)' }}>
                  Trending on YouTube
                </h2>
                <p className="text-xs" style={{ color: 'var(--os-text-muted)' }}>
                  {trending.length} fresh tracks loaded — click any card to stream instantly
                </p>
              </div>
              <Link to="/online-hub" className="text-xs font-bold flex items-center gap-1" style={{ color: 'var(--os-accent-1)' }}>
                Open Full Hub <ArrowRight size={13} />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {trending.map((track, idx) => (
                <motion.div
                  key={`${track.id}-${idx}`}
                  whileHover={{ y: -6, scale: 1.02 }}
                  onClick={() => {
                    const q = toPlayableQueue(trending);
                    playMedia(q[idx], q, idx);
                  }}
                  className="group cursor-pointer os-glass-card overflow-hidden"
                >
                  <div className="relative aspect-square overflow-hidden bg-slate-900">
                    {track.thumbnail ? (
                      <img src={track.thumbnail} alt={track.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 brightness-105" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-50"><Music2 size={28} /></div>
                    )}
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div
                        className="w-12 h-12 rounded-full text-white flex items-center justify-center shadow-2xl"
                        style={{ background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))' }}
                      >
                        <Play size={18} fill="currentColor" className="ml-0.5" />
                      </div>
                    </div>
                  </div>
                  <div className="p-3 space-y-0.5">
                    <p className="text-xs font-bold truncate" style={{ color: 'var(--os-text-primary)' }}>{track.title}</p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--os-text-muted)' }}>{track.artist}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMoreTrending}
                disabled={loadingMoreTrending}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl glass-pill text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={14} className={loadingMoreTrending ? 'animate-spin' : ''} style={{ color: 'var(--os-accent-1)' }} />
                <span>{loadingMoreTrending ? 'Loading Fresh Tracks...' : 'Load More Fresh Music'}</span>
              </button>
            </div>
          </motion.section>

          {/* Recently Played */}
          {history.length > 0 && (
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.35 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock size={17} style={{ color: 'var(--os-accent-3)' }} />
                  <h2 className="font-display text-lg font-black" style={{ color: 'var(--os-text-primary)' }}>Recently Played</h2>
                </div>
                <Link to="/history" className="text-xs font-bold opacity-75 hover:opacity-100">View All</Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" style={{ perspective: 1200 }}>
                {history.slice(0, 6).map((item, idx) => {
                  const matched = library.find((m) => m.id === (item.mediaId || item.id));
                  const thumb = item.thumbnail || matched?.thumbnail;
                  const artist = item.artist || matched?.artist || 'Recently Played';
                  const [c1, c2] = PLAYLIST_PALETTES[idx % PLAYLIST_PALETTES.length];
                  return (
                    <motion.div
                      key={`${item.id}-${idx}`}
                      initial={{ opacity: 0, y: 16, scale: 0.97 }}
                      whileInView={{ opacity: 1, y: 0, scale: 1 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.3, delay: (idx % 3) * 0.05 }}
                      whileHover={{ y: -6, scale: 1.025, rotateX: 2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => playMedia({ ...matched, ...item, id: item.mediaId || item.id }, history, idx)}
                      className="group os-glass-card flex items-center gap-3.5 p-3 cursor-pointer relative overflow-hidden"
                      style={{
                        background: `radial-gradient(circle at 90% 15%, ${c1}26, transparent 58%), var(--os-surface-glass)`,
                      }}
                    >
                      {/* Thumbnail with shimmer & equalizer overlay */}
                      <div className="relative w-16 h-16 rounded-2xl overflow-hidden border border-white/15 shrink-0 shadow-lg bg-slate-950">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={item.title}
                            className="w-full h-full object-cover brightness-110 group-hover:scale-110 transition-transform duration-500"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center text-white"
                            style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                          >
                            <Music2 size={22} />
                          </div>
                        )}
                        <div className="pointer-events-none absolute inset-y-0 -left-full w-2/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent group-hover:translate-x-[320%] transition-transform duration-700 ease-out" />
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <AnimatedEqBars active />
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border"
                            style={{ background: `${c1}22`, borderColor: `${c1}50`, color: c1 }}
                          >
                            {item.type === 'video' ? 'Video' : 'Audio'}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--os-text-primary)' }}>
                          {item.title}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--os-text-muted)' }}>
                          {artist}
                        </p>
                      </div>

                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-white shadow-lg group-hover:scale-115 group-hover:rotate-6 transition-all duration-300"
                        style={{
                          background: `linear-gradient(135deg, ${c1}, ${c2})`,
                          boxShadow: `0 6px 18px ${c1}88`,
                        }}
                      >
                        <Play size={14} fill="currentColor" className="ml-0.5" />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.section>
          )}
        </div>
      </div>
    </div>
  );
}
