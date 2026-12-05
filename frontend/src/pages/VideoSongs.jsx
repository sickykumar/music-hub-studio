import { useState, useEffect, useRef } from 'react';
import {
  Search, Play, Pause, Loader2, Film, X, Maximize2, Minimize2,
  Volume2, VolumeX, SkipBack, SkipForward, Tv, Download, CheckCircle2, AlertCircle,
  Trash2, RotateCcw, FolderOpen
} from 'lucide-react';
import { ipc } from '../utils/ipc.js';
import { apiCache } from '../utils/apiCache.js';
import { formatDuration } from '../utils/formatters.js';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { useToast } from '../components/ui/Toast.jsx';

const VIDEO_FILTERS = [
  { id: 'all',      label: 'All HD Videos', query: 'official music video 4k' },
  { id: 'hindi',    label: 'Hindi',         query: 'new hindi official music video hd' },
  { id: 'bollywood',label: 'Bollywood',     query: 'bollywood official video song hd' },
  { id: 'bhojpuri', label: 'Bhojpuri',      query: 'new bhojpuri official video song hd' },
  { id: 'punjabi',  label: 'Punjabi',       query: 'new punjabi official music video hd' },
  { id: 'english',  label: 'English',       query: 'new english pop official music video 4k' },
  { id: 'magahi',   label: 'Magahi',        query: 'new magahi video song hd' },
  { id: 'khortha',  label: 'Khortha',       query: 'new khortha video song hd' },
];

export default function VideoSongs() {
  const { isPlaying: audioPlaying, togglePlay: toggleAudioPlayer, playMedia } = usePlayer();
  const { reload } = useLibrary();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadJobs, setDownloadJobs] = useState([]);
  const prevDoneCountRef = useRef(0);

  const pollDownloads = async () => {
    try {
      const res = await ipc.online.getVideoDownloads();
      if (res?.ok && Array.isArray(res.jobs)) {
        setDownloadJobs(res.jobs);
        const doneCount = res.jobs.filter((j) => j.status === 'done').length;
        if (doneCount > prevDoneCountRef.current) {
          prevDoneCountRef.current = doneCount;
          reload();
        }
      }
    } catch (_) {}
  };

  useEffect(() => {
    pollDownloads();
  }, []);

  useEffect(() => {
    const hasActive = downloadJobs.some((j) =>
      j.status === 'resolving' || j.status === 'downloading' || j.status === 'merging' || j.status === 'paused'
    );
    if (!hasActive) return;
    const id = setInterval(pollDownloads, 600);
    return () => clearInterval(id);
  }, [downloadJobs]);

  const handlePauseResumeJob = async (job) => {
    try {
      if (job.status === 'paused') {
        await ipc.online.resumeVideoDownload(job.jobId);
      } else {
        await ipc.online.pauseVideoDownload(job.jobId);
      }
      pollDownloads();
    } catch (_) {}
  };

  const handleDeleteJob = async (job, deleteFile = false) => {
    try {
      await ipc.online.deleteVideoDownload(job.jobId, deleteFile);
      if (deleteFile) reload();
      toast.info(job.status === 'done' ? (deleteFile ? 'Deleted video file' : 'Removed from list') : 'Download cancelled');
      pollDownloads();
    } catch (_) {}
  };

  const handleRetryJob = async (job) => {
    try {
      await ipc.online.retryVideoDownload(job.jobId);
      pollDownloads();
    } catch (_) {}
  };

  const handleClearCompleted = async () => {
    const doneJobs = downloadJobs.filter((j) => j.status === 'done' || j.status === 'error');
    await Promise.all(doneJobs.map((j) => ipc.online.deleteVideoDownload(j.jobId, false)));
    pollDownloads();
  };

  const handleVideoDownload = async (e, track, itag = null) => {
    e?.stopPropagation?.();
    try {
      const res = await ipc.online.startVideoDownload({ ...track, itag });
      if (res?.ok) {
        toast.info(`Added "${track.title}" to HD Video Downloads`);
        pollDownloads();
      } else {
        toast.error(res?.error || 'Could not start video download');
      }
    } catch (err) {
      toast.error(err?.message || 'Could not start video download');
    }
  };

  const formatMb = (bytes) => `${(Number(bytes || 0) / (1024 * 1024)).toFixed(1)} MB`;

  // Active cinema player state
  const [activeVideo, setActiveVideo] = useState(null);
  const [qualities, setQualities] = useState([]);
  const [selectedItag, setSelectedItag] = useState(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [vol, setVol] = useState(85);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [hudVisible, setHudVisible] = useState(true);

  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const containerRef = useRef(null);
  const hudTimerRef = useRef(null);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setHudVisible(true);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const revealHud = () => {
    setHudVisible(true);
    if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    if (isFullscreen && playing) {
      hudTimerRef.current = setTimeout(() => setHudVisible(false), 2600);
    }
  };

  useEffect(() => {
    if (!isFullscreen || !playing) {
      setHudVisible(true);
      if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    } else {
      revealHud();
    }
  }, [isFullscreen, playing]);

  const loadVideos = async (q, cacheKey = null) => {
    if (cacheKey) {
      const cached = apiCache.peek(cacheKey);
      if (cached && cached.length > 0) {
        setVideos(cached);
        return;
      }
    }
    setLoading(true);
    try {
      const res = await ipc.online.searchYouTube(q, 1);
      const list = Array.isArray(res) ? res : [];
      if (cacheKey && list.length > 0) apiCache.set(cacheKey, list, 30);
      setVideos(list);
    } catch {
      toast.error('Failed to fetch video songs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (query.trim()) return;
    const f = VIDEO_FILTERS.find((x) => x.id === activeFilter) || VIDEO_FILTERS[0];
    loadVideos(f.query, `yt:video:${f.id}`);
  }, [activeFilter, query]);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const t = setTimeout(() => {
      loadVideos(`${q} music video`);
    }, 450);
    return () => clearTimeout(t);
  }, [query]);

  // Open a video in 720p+ HD Cinema Modal
  const openVideo = async (track) => {
    if (audioPlaying) toggleAudioPlayer();
    setActiveVideo(track);
    setQualities([]);
    setSelectedItag(null);
    setCurrentTime(0);
    setDuration(track.duration || 0);
    setPlaying(false);
    setMetaLoading(true);

    try {
      const meta = await ipc.online.getVideoMeta(track.id);
      if (!meta?.ok || !meta.qualities?.length) {
        toast.error('No 720p or higher HD stream found for this video');
        setActiveVideo(null);
        return;
      }
      setQualities(meta.qualities);
      const preferred =
        meta.qualities.find((q) => q.height === 1080) ||
        meta.qualities.find((q) => q.height === 720) ||
        meta.qualities[0];
      setSelectedItag(preferred.itag);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Could not load 720p+ HD stream');
      setActiveVideo(null);
    } finally {
      setMetaLoading(false);
    }
  };

  const closeModal = () => {
    videoRef.current?.pause();
    audioRef.current?.pause();
    setActiveVideo(null);
    setPlaying(false);
  };

  // Sync video + audio playback when selectedItag changes
  useEffect(() => {
    if (!activeVideo || !selectedItag) return;
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v || !a) return;

    const currentQuality = qualities.find((q) => q.itag === selectedItag);
    const resumeTime = v.currentTime || 0;

    v.src = ipc.online.getVideoStreamUrl(activeVideo.id, selectedItag);
    v.muted = !currentQuality?.hasAudio;

    if (!currentQuality?.hasAudio) {
      a.src = ipc.online.getAudioStreamUrl(activeVideo.id);
      a.preload = 'auto';
      a.muted = muted;
      a.volume = muted ? 0 : vol / 100;
      a.load();
    } else {
      a.pause();
      a.removeAttribute('src');
      v.muted = muted;
      v.volume = muted ? 0 : vol / 100;
    }

    let cancelled = false;
    const startSync = async () => {
      if (cancelled) return;
      if (resumeTime > 0) {
        try { v.currentTime = resumeTime; } catch (_) {}
        if (!currentQuality?.hasAudio) {
          try { a.currentTime = resumeTime; } catch (_) {}
        }
      }
      try {
        await v.play();
        if (!currentQuality?.hasAudio) {
          await a.play();
        }
        setPlaying(true);
      } catch (err) {
        console.warn('[VideoSongs] Playback start warning:', err?.message || err);
      }
    };

    const onVideoReady = () => {
      if (currentQuality?.hasAudio) {
        startSync();
      } else if (a.readyState >= 2) {
        startSync();
      }
    };
    const onAudioReady = () => {
      if (!currentQuality?.hasAudio && v.readyState >= 2 && v.paused) {
        startSync();
      }
    };

    v.addEventListener('canplay', onVideoReady, { once: true });
    if (!currentQuality?.hasAudio) {
      a.addEventListener('canplay', onAudioReady, { once: true });
    }
    return () => {
      cancelled = true;
      v.removeEventListener('canplay', onVideoReady);
      a.removeEventListener('canplay', onAudioReady);
    };
  }, [activeVideo?.id, selectedItag]);

  const togglePlayPause = async () => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v) return;
    const currentQuality = qualities.find((q) => q.itag === selectedItag);
    if (v.paused) {
      if (!currentQuality?.hasAudio && a) {
        if (Math.abs(a.currentTime - v.currentTime) > 0.25) a.currentTime = v.currentTime;
        a.play().catch(() => {});
      }
      await v.play().catch(() => {});
      setPlaying(true);
    } else {
      v.pause();
      if (!currentQuality?.hasAudio && a) a.pause();
      setPlaying(false);
    }
  };

  const handleSeek = (e) => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = frac * duration;
    v.currentTime = target;
    const currentQuality = qualities.find((q) => q.itag === selectedItag);
    if (!currentQuality?.hasAudio && a) a.currentTime = target;
    setCurrentTime(target);
  };

  const handleVolumeChange = (nextVol) => {
    setVol(nextVol);
    const isZero = nextVol === 0;
    setMuted(isZero);
    const currentQuality = qualities.find((q) => q.itag === selectedItag);
    if (currentQuality?.hasAudio && videoRef.current) {
      videoRef.current.muted = isZero;
      videoRef.current.volume = nextVol / 100;
    }
    if (audioRef.current) {
      audioRef.current.muted = isZero;
      audioRef.current.volume = nextVol / 100;
    }
  };

  const stepVideo = (dir) => {
    if (!activeVideo || !videos.length) return;
    const idx = videos.findIndex((x) => x.id === activeVideo.id);
    if (idx < 0) return;
    const nextIdx = (idx + dir + videos.length) % videos.length;
    openVideo(videos[nextIdx]);
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
    setPlaybackSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const seekBy = (deltaSec) => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (!v) return;
    const target = Math.max(0, Math.min(duration || v.duration || 0, v.currentTime + deltaSec));
    v.currentTime = target;
    const currentQuality = qualities.find((q) => q.itag === selectedItag);
    if (!currentQuality?.hasAudio && a) a.currentTime = target;
    setCurrentTime(target);
  };

  // Cinema keyboard shortcuts (Space/K play-pause, F fullscreen, M mute, Left/Right seek, Up/Down volume)
  useEffect(() => {
    if (!activeVideo) return;
    const onKey = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        e.stopPropagation();
        togglePlayPause();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        e.stopPropagation();
        toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        e.stopPropagation();
        handleVolumeChange(muted ? 85 : 0);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        seekBy(5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        seekBy(-5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        handleVolumeChange(Math.min(100, vol + 5));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        handleVolumeChange(Math.max(0, vol - 5));
      }
      revealHud();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [activeVideo, muted, vol, playing, duration, selectedItag, qualities]);

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (videoRef.current?.requestFullscreen) {
        await videoRef.current.requestFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen toggle failed:', err?.message || err);
    }
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-cyan-400">
            <Tv size={12} /> Separate HD Video Hub · 720p & Higher Only
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Video Songs (HD / 4K)</h1>
          <p className="text-xs text-slate-400">
            Dedicated video songs tab — completely separate from MP3 audio library. Streams only 720p, 1080p, 1440p & 4K.
          </p>
        </div>

        <div className="relative w-full md:w-96">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search HD video songs..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/50"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {VIDEO_FILTERS.map((f) => {
          const active = !query.trim() && activeFilter === f.id;
          return (
            <button
              key={f.id}
              onClick={() => { setQuery(''); setActiveFilter(f.id); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                active
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border-white/10'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Multi-Download Progress Tracker */}
      {downloadJobs.length > 0 && (
        <div className="rounded-3xl border border-cyan-400/20 bg-cyan-500/[0.04] backdrop-blur-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
              <Download size={13} /> HD Video Downloads ({downloadJobs.filter((j) => j.status === 'done').length}/{downloadJobs.length} completed)
            </span>
            <div className="flex items-center gap-2">
              {downloadJobs.some((j) => j.status === 'done' || j.status === 'error') && (
                <button
                  onClick={handleClearCompleted}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-300"
                >
                  Clear Finished
                </button>
              )}
              <button
                onClick={() => ipc.online.openVideoFolder().catch(() => {})}
                className="px-2.5 py-1 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/30 text-[11px] font-bold text-cyan-300 flex items-center gap-1"
              >
                <FolderOpen size={12} /> Open Folder
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {downloadJobs.slice(0, 10).map((job) => (
              <div key={job.jobId} className="rounded-2xl bg-black/35 border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{job.title}</p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {job.quality} · {job.totalBytes > 0 ? `${formatMb(job.downloadedBytes)} / ${formatMb(job.totalBytes)}` : formatMb(job.downloadedBytes)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[11px] font-black flex items-center gap-1 mr-1">
                      {job.status === 'done' && <><CheckCircle2 size={13} className="text-emerald-400" /><span className="text-emerald-400">100%</span></>}
                      {job.status === 'error' && <><AlertCircle size={13} className="text-rose-400" /><span className="text-rose-400">Failed</span></>}
                      {job.status === 'paused' && <span className="text-amber-300">Paused · {job.progress}%</span>}
                      {(job.status === 'resolving' || job.status === 'downloading' || job.status === 'merging') && (
                        <span className="text-cyan-300">
                          {job.status === 'merging' ? 'Merging...' : job.status === 'resolving' ? 'Preparing...' : `${job.progress}%`}
                        </span>
                      )}
                    </span>

                    {job.status === 'done' && job.filePath && (
                      <button
                        onClick={() => playMedia({
                          id: `vdownload-${job.videoId}`,
                          title: job.title,
                          artist: job.artist,
                          album: `Video Songs (${job.quality})`,
                          filePath: job.filePath,
                          type: 'video',
                        })}
                        title="Play Downloaded Video"
                        className="p-1.5 rounded-lg bg-emerald-400/20 hover:bg-emerald-400 hover:text-slate-950 text-emerald-300 transition-colors"
                      >
                        <Play size={12} fill="currentColor" />
                      </button>
                    )}

                    {(job.status === 'downloading' || job.status === 'paused' || job.status === 'resolving') && (
                      <button
                        onClick={() => handlePauseResumeJob(job)}
                        title={job.status === 'paused' ? 'Resume Download' : 'Pause Download'}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-amber-400/25 text-amber-300 transition-colors"
                      >
                        {job.status === 'paused' ? <Play size={12} fill="currentColor" /> : <Pause size={12} />}
                      </button>
                    )}

                    {job.status === 'error' && (
                      <button
                        onClick={() => handleRetryJob(job)}
                        title="Retry Download"
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-cyan-400/25 text-cyan-300 transition-colors"
                      >
                        <RotateCcw size={12} />
                      </button>
                    )}

                    <button
                      onClick={() => handleDeleteJob(job, job.status === 'done')}
                      title={job.status === 'done' ? 'Delete Video File' : 'Cancel & Delete Download'}
                      className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/25 text-rose-300 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      job.status === 'error'
                        ? 'bg-rose-500'
                        : job.status === 'done'
                          ? 'bg-emerald-400'
                          : job.status === 'paused'
                            ? 'bg-amber-400'
                            : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                    }`}
                    style={{ width: `${job.progress || (job.status === 'resolving' ? 8 : 0)}%` }}
                  />
                </div>
                {job.error && <p className="text-[10px] text-rose-400 truncate">{job.error}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Video Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 size={28} className="animate-spin text-cyan-400" />
          <p className="text-xs font-medium">Loading HD video songs...</p>
        </div>
      ) : videos.length === 0 ? (
        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] py-16 text-center space-y-2">
          <Film size={28} className="text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">No video songs found</p>
          <p className="text-xs text-slate-400">Try searching another song or switching category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {videos.map((v) => {
            const ytId = String(v.id || '').replace(/^(online-)?youtube-/, '');
            const thumb = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
            return (
              <div
                key={v.id}
                onClick={() => openVideo(v)}
                className="group rounded-2xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-cyan-400/35 overflow-hidden cursor-pointer transition-all"
              >
                <div className="relative aspect-video bg-black/50 overflow-hidden">
                  <img
                    src={thumb}
                    alt={v.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-cyan-400/90 text-slate-950 text-[10px] font-black tracking-wide">
                    720p+ HD
                  </span>
                  {v.duration > 0 && (
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                      {formatDuration(v.duration)}
                    </span>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-12 h-12 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center shadow-xl">
                      <Play size={20} fill="currentColor" className="ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-3.5 flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-xs sm:text-sm font-bold text-white line-clamp-2 leading-snug">{v.title}</h3>
                    <p className="text-[11px] text-slate-400 truncate">{v.artist || 'YouTube Video'}</p>
                  </div>
                  <button
                    onClick={(e) => handleVideoDownload(e, v)}
                    title="Download 720p+ HD Video"
                    className="p-2 rounded-xl bg-white/[0.06] hover:bg-cyan-400 hover:text-slate-950 text-cyan-300 transition-colors flex-shrink-0"
                  >
                    <Download size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cinema HD Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
          onClick={closeModal}
        >
          <div
            ref={containerRef}
            onMouseMove={revealHud}
            className={`${
              isFullscreen
                ? 'w-screen h-screen max-w-none rounded-none relative'
                : 'w-full max-w-5xl rounded-3xl border border-white/15'
            } bg-slate-950 overflow-hidden shadow-2xl flex flex-col`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className={`px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3 transition-opacity duration-300 ${
              isFullscreen
                ? `absolute top-0 inset-x-0 z-20 bg-gradient-to-b from-black/85 to-transparent border-b-0 ${hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`
                : 'bg-black/50'
            }`}>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-white truncate">{activeVideo.title}</p>
                <p className="text-[11px] text-slate-400 truncate">{activeVideo.artist}</p>
              </div>
              <div className="flex items-center gap-2">
                {qualities.map((q) => (
                  <button
                    key={q.itag}
                    onClick={() => setSelectedItag(q.itag)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                      selectedItag === q.itag
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-white/10 text-slate-300 hover:bg-white/20'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
                <button
                  onClick={(e) => handleVideoDownload(e, activeVideo, selectedItag)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-400/20 hover:bg-emerald-400/35 text-emerald-300 text-[11px] font-bold flex items-center gap-1"
                  title="Download this HD quality"
                >
                  <Download size={12} /> Download
                </button>
                <button onClick={closeModal} className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white">
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Video Stage */}
            <div
              onDoubleClick={toggleFullscreen}
              className={`relative bg-black flex items-center justify-center ${isFullscreen ? 'flex-1 min-h-0' : 'aspect-video'}`}
            >
              {metaLoading ? (
                <div className="flex flex-col items-center gap-2 text-slate-300">
                  <Loader2 size={30} className="animate-spin text-cyan-400" />
                  <span className="text-xs">Loading 720p+ HD stream...</span>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  onClick={togglePlayPause}
                  onTimeUpdate={() => {
                    const v = videoRef.current;
                    if (!v) return;
                    setCurrentTime(v.currentTime);
                    if (v.duration && !isNaN(v.duration)) setDuration(v.duration);
                    const currentQuality = qualities.find((q) => q.itag === selectedItag);
                    const a = audioRef.current;
                    if (!currentQuality?.hasAudio && a) {
                      if (!v.paused && a.paused) {
                        a.play().catch(() => {});
                      }
                      if (Math.abs(a.currentTime - v.currentTime) > 0.35) {
                        a.currentTime = v.currentTime;
                      }
                    }
                  }}
                  onPlay={() => {
                    setPlaying(true);
                    const currentQuality = qualities.find((q) => q.itag === selectedItag);
                    if (!currentQuality?.hasAudio && audioRef.current?.paused) {
                      audioRef.current.play().catch(() => {});
                    }
                  }}
                  onPause={() => {
                    setPlaying(false);
                    const currentQuality = qualities.find((q) => q.itag === selectedItag);
                    if (!currentQuality?.hasAudio) audioRef.current?.pause();
                  }}
                  onWaiting={() => {
                    const currentQuality = qualities.find((q) => q.itag === selectedItag);
                    if (!currentQuality?.hasAudio) audioRef.current?.pause();
                  }}
                  onPlaying={() => {
                    const currentQuality = qualities.find((q) => q.itag === selectedItag);
                    if (!currentQuality?.hasAudio) audioRef.current?.play().catch(() => {});
                  }}
                  onEnded={() => stepVideo(1)}
                  className="w-full h-full object-contain cursor-pointer"
                />
              )}
              <audio ref={audioRef} className="hidden" />
            </div>

            {/* Controls Bar */}
            <div className={`px-5 py-3 border-t border-white/10 space-y-2 transition-opacity duration-300 ${
              isFullscreen
                ? `absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/90 via-black/65 to-transparent border-t-0 ${hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`
                : 'bg-black/70'
            }`}>
              <div
                onClick={handleSeek}
                className="h-1.5 w-full rounded-full bg-white/15 cursor-pointer overflow-hidden"
              >
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                  style={{ width: `${duration ? Math.min(100, (currentTime / duration) * 100) : 0}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button onClick={() => stepVideo(-1)} className="p-2 rounded-xl hover:bg-white/10 text-slate-300">
                    <SkipBack size={16} />
                  </button>
                  <button
                    onClick={togglePlayPause}
                    className="p-2.5 rounded-xl bg-cyan-400 text-slate-950 hover:opacity-90"
                  >
                    {playing ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                  </button>
                  <button onClick={() => stepVideo(1)} className="p-2 rounded-xl hover:bg-white/10 text-slate-300">
                    <SkipForward size={16} />
                  </button>
                  <span className="text-[11px] font-mono text-slate-400 ml-2">
                    {formatDuration(currentTime)} / {formatDuration(duration)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={cycleSpeed}
                    title="Playback Speed"
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200"
                  >
                    {playbackSpeed}x
                  </button>
                  <button
                    onClick={() => handleVolumeChange(muted ? 85 : 0)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white"
                  >
                    {muted || vol === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={muted ? 0 : vol}
                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                    className="w-20 accent-cyan-400 cursor-pointer"
                  />
                  <button
                    onClick={toggleFullscreen}
                    title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    className="p-2 rounded-xl hover:bg-white/10 text-slate-300"
                  >
                    {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
