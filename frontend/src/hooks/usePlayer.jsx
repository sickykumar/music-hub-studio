import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { ipc } from '../utils/ipc.js';
import { shuffle } from '../utils/formatters.js';
import { useSettings } from './useSettings.jsx';
import { useLibrary } from './useLibrary.jsx';
import { useToast } from '../components/ui/Toast.jsx';

const PlayerContext = createContext(null);
const LAST_SESSION_KEY = 'musichub:lastSession';

export const REPEAT_NONE  = 'none';
export const REPEAT_ONE   = 'one';
export const REPEAT_ALL   = 'all';

export const BUILTIN_PRESETS = [
  { id: "crystal-bass", name: "Crystal + Medium Bass", description: "Crystal clear vocals & highs with medium bass", gains: [3.5, 2.0, -0.5, 2.5, 3.0] },
  { id: "flat", name: "Flat", description: "No equalization", gains: [0, 0, 0, 0, 0] },
  { id: "bass-booster", name: "Bass Booster", description: "Boost low frequencies", gains: [6, 4, 0, 0, -2] },
  { id: "vocal-booster", name: "Vocal Booster", description: "Boost midrange clarity", gains: [-2, 0, 4, 4, 2] },
  { id: "rock", name: "Rock", description: "Heavy bass and high treble", gains: [4, 2, -2, 2, 4] },
  { id: "electronic", name: "Electronic", description: "Vibrant bass and treble", gains: [4, 2, -1, 2, 4] },
  { id: "jazz", name: "Jazz", description: "Soft bass and warm highs", gains: [3, 2, 1, 2, 1] },
];

export function PlayerProvider({ children }) {
  const toast = useToast();
  const audioRef = useRef(null);
  const [currentMedia, setCurrentMedia]   = useState(null);
  const currentMediaRef = useRef(null);
  const [queue,        setQueue]          = useState([]);
  const [queueIndex,   setQueueIndex]     = useState(-1);
  const [isPlaying,    setIsPlaying]      = useState(false);
  const [progress,     setProgress]       = useState(0);   // 0-1
  const [currentTime,  setCurrentTime]    = useState(0);
  const [duration,     setDuration]       = useState(0);
  const [volume,       setVolume]         = useState(80);
  const [isMuted,      setIsMuted]        = useState(false);
  const [speed,        setSpeed]          = useState(1.0);
  const [shuffle_,     setShuffle]        = useState(false);
  const [repeat,       setRepeat]         = useState(REPEAT_NONE);
  const [showNowPlaying, setShowNowPlaying] = useState(false);
  const [activeVideoMedia, setActiveVideoMedia] = useState(null);
  const [mpvMode,      setMpvMode]        = useState(false); // true = using MPV for playback
  const [sleepTimerEnd, setSleepTimerEnd]  = useState(null);  // timestamp when timer expires
  const sleepTimerRef = useRef(null);
  const pendingResumeRef = useRef({ mediaId: null, time: 0 });
  const lastSavedTimeRef = useRef(0);

  const [activePresetId, setActivePresetId] = useState('crystal-bass');
  const [customPresets, setCustomPresets] = useState([]);

  const activePresetIdRef = useRef('crystal-bass');
  const customPresetsRef = useRef([]);

  useEffect(() => {
    activePresetIdRef.current = activePresetId;
  }, [activePresetId]);

  useEffect(() => {
    customPresetsRef.current = customPresets;
  }, [customPresets]);

  // Load custom presets on mount
  useEffect(() => {
    (async () => {
      try {
        const all = await ipc.settings.getAll();
        if (all.activePresetId) {
          setActivePresetId(all.activePresetId);
        }
        if (all.customPresets) {
          setCustomPresets(JSON.parse(all.customPresets));
        }
      } catch (e) {
        console.error('Failed to load EQ presets:', e);
      }
    })();
  }, []);

  const { settings, updateSetting } = useSettings();
  const { addHistory, library } = useLibrary();

  const handleEndedRef = useRef(null);

  // Sync currentMedia with library updates (like favorite state)
  useEffect(() => {
    if (!currentMedia) return;
    const match = library.find(m => m.id === currentMedia.id);
    if (match && match.favorite !== currentMedia.favorite) {
      setCurrentMedia(match);
    }
  }, [library, currentMedia]);

  useEffect(() => {
    currentMediaRef.current = currentMedia;
    if (currentMedia && currentMedia.type === 'audio') {
      const time = pendingResumeRef.current.mediaId === currentMedia.id
        ? pendingResumeRef.current.time
        : (audioRef.current?.currentTime || 0);
      try {
        localStorage.setItem(LAST_SESSION_KEY, JSON.stringify({ media: currentMedia, time }));
      } catch (_) {}
    }
  }, [currentMedia]);

  // Restore last played song & position on startup (paused)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LAST_SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.media?.filePath && parsed.media.type === 'audio') {
        const savedTime = typeof parsed.time === 'number' && parsed.time > 0 ? parsed.time : 0;
        pendingResumeRef.current = { mediaId: parsed.media.id, time: savedTime };
        lastSavedTimeRef.current = savedTime;
        setCurrentMedia(parsed.media);
        currentMediaRef.current = parsed.media;
        setQueue([parsed.media]);
        setQueueIndex(0);
        if (savedTime > 0) {
          setCurrentTime(savedTime);
          if (parsed.media.duration && !isNaN(parsed.media.duration)) {
            setDuration(parsed.media.duration);
            setProgress(Math.min(1, savedTime / parsed.media.duration));
          }
        }
      }
    } catch (_) {}
  }, []);

  // Web Audio API refs for Dolby Atmos spatializer
  const audioCtxRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const bypassGainNodeRef = useRef(null);
  const analyserNodeRef = useRef(null);
  const atmosNodesRef = useRef(null);
  const masterPreAmpGainNodeRef = useRef(null);
  const compressorNodeRef = useRef(null);
  const eqFiltersRef = useRef([]);

  // Toggle Dolby Atmos wrapper
  const setDolbyAtmos = useCallback((enabled) => {
    updateSetting('dolbyAtmos', enabled);
  }, [updateSetting]);

  // Set Dolby Atmos mode wrapper
  const setAtmosMode = useCallback((mode) => {
    updateSetting('atmosMode', mode);
  }, [updateSetting]);

  // Dolby Atmos gain updater function
  const updateAtmosGains = useCallback((enabled, mode, channels, bypassGain, atmosOutput) => {
    if (!channels || !bypassGain || !atmosOutput || !audioCtxRef.current) return;
    const now = audioCtxRef.current.currentTime;

    if (!enabled) {
      bypassGain.gain.setTargetAtTime(1.0, now, 0.015);
      atmosOutput.gain.setTargetAtTime(0.0, now, 0.015);
      return;
    }

    bypassGain.gain.setTargetAtTime(0.0, now, 0.015);
    atmosOutput.gain.setTargetAtTime(1.0, now, 0.015);

    if (mode === 'music') {
      channels.fl.gain.gain.setTargetAtTime(0.75, now, 0.015);
      channels.fr.gain.gain.setTargetAtTime(0.75, now, 0.015);
      channels.c.gain.gain.setTargetAtTime(0.4, now, 0.015);
      channels.sl.gain.gain.setTargetAtTime(0.7, now, 0.015);
      channels.sr.gain.gain.setTargetAtTime(0.7, now, 0.015);
      channels.hl.gain.gain.setTargetAtTime(0.55, now, 0.015);
      channels.hr.gain.gain.setTargetAtTime(0.55, now, 0.015);
      channels.lfe.gain.gain.setTargetAtTime(0.8, now, 0.015);
    } else if (mode === 'movie') {
      channels.fl.gain.gain.setTargetAtTime(0.65, now, 0.015);
      channels.fr.gain.gain.setTargetAtTime(0.65, now, 0.015);
      channels.c.gain.gain.setTargetAtTime(0.9, now, 0.015);
      channels.sl.gain.gain.setTargetAtTime(0.8, now, 0.015);
      channels.sr.gain.gain.setTargetAtTime(0.8, now, 0.015);
      channels.hl.gain.gain.setTargetAtTime(0.6, now, 0.015);
      channels.hr.gain.gain.setTargetAtTime(0.6, now, 0.015);
      channels.lfe.gain.gain.setTargetAtTime(1.25, now, 0.015);
    } else if (mode === 'spatial') {
      channels.fl.gain.gain.setTargetAtTime(0.5, now, 0.015);
      channels.fr.gain.gain.setTargetAtTime(0.5, now, 0.015);
      channels.c.gain.gain.setTargetAtTime(0.2, now, 0.015);
      channels.sl.gain.gain.setTargetAtTime(0.95, now, 0.015);
      channels.sr.gain.gain.setTargetAtTime(0.95, now, 0.015);
      channels.hl.gain.gain.setTargetAtTime(0.85, now, 0.015);
      channels.hr.gain.gain.setTargetAtTime(0.85, now, 0.015);
      channels.lfe.gain.gain.setTargetAtTime(0.7, now, 0.015);
    }
  }, []);

  // Web Audio Graph builder
  const initAudioGraph = useCallback(() => {
    if (audioCtxRef.current) return;
    const audio = audioRef.current;
    if (!audio) return;

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContextClass({ latencyHint: 'playback' });
      audioCtxRef.current = ctx;

      const source = ctx.createMediaElementSource(audio);
      sourceNodeRef.current = source;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyserNodeRef.current = analyser;

      source.connect(analyser);

      const bypassGain = ctx.createGain();
      bypassGain.gain.value = settings.dolbyAtmos ? 0 : 1;
      bypassGainNodeRef.current = bypassGain;

      analyser.connect(bypassGain);

      const splitter = ctx.createChannelSplitter(2);
      analyser.connect(splitter);

      const atmosOutput = ctx.createGain();
      atmosOutput.gain.value = settings.dolbyAtmos ? 1 : 0;

      const createVirtualChannel = (delayTime, x, y, z, hpCutoff = 0, lpCutoff = 0) => {
        const gain = ctx.createGain();
        gain.gain.value = 0.5;

        const delay = ctx.createDelay(1.0);
        delay.delayTime.value = delayTime;

        let filter = null;
        if (hpCutoff > 0) {
          filter = ctx.createBiquadFilter();
          filter.type = 'highpass';
          filter.frequency.value = hpCutoff;
        } else if (lpCutoff > 0) {
          filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = lpCutoff;
        }

        const panner = ctx.createPanner();
        panner.panningModel = 'HRTF';
        panner.distanceModel = 'inverse';
        panner.setPosition(x, y, z);

        gain.connect(delay);
        if (filter) {
          delay.connect(filter);
          filter.connect(panner);
        } else {
          delay.connect(panner);
        }
        panner.connect(atmosOutput);

        return { gain, delay, filter, panner };
      };

      const channels = {
        fl:  createVirtualChannel(0.0, -1, 0, -1),
        fr:  createVirtualChannel(0.0, 1, 0, -1),
        c:   createVirtualChannel(0.002, 0, 0, -1.5),
        sl:  createVirtualChannel(0.018, -2, 0, 1),
        sr:  createVirtualChannel(0.018, 2, 0, 1),
        hl:  createVirtualChannel(0.010, -1, 1.5, -0.5, 1800),
        hr:  createVirtualChannel(0.010, 1, 1.5, -0.5, 1800),
        lfe: createVirtualChannel(0.005, 0, -0.5, -0.5, 0, 120),
      };

      splitter.connect(channels.fl.gain, 0);
      splitter.connect(channels.fr.gain, 1);
      splitter.connect(channels.c.gain, 0);
      splitter.connect(channels.c.gain, 1);
      splitter.connect(channels.sl.gain, 0);
      splitter.connect(channels.sr.gain, 1);
      splitter.connect(channels.hl.gain, 0);
      splitter.connect(channels.hr.gain, 1);
      splitter.connect(channels.lfe.gain, 0);
      splitter.connect(channels.lfe.gain, 1);

      // Create Master Volume Booster (Pre-Amp) and transparent peak limiter (Compressor)
      const masterPreAmpGain = ctx.createGain();
      if (volume <= 100) {
        masterPreAmpGain.gain.value = 1.0;
      } else {
        masterPreAmpGain.gain.value = 1.0 + ((volume - 100) / 100) * 0.6;
      }
      masterPreAmpGainNodeRef.current = masterPreAmpGain;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -3; // Transparent peak limiter — preserves clarity & dynamics
      compressor.knee.value = 6;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.15;
      compressorNodeRef.current = compressor;

      // Connect outputs to Master Pre-Amp
      bypassGain.connect(masterPreAmpGain);
      atmosOutput.connect(masterPreAmpGain);

      // Create 5-band Equalizer filters
      const eqFrequencies = [60, 230, 910, 4000, 14000];
      const eqFilters = eqFrequencies.map((freq, idx) => {
        const filter = ctx.createBiquadFilter();
        if (idx === 0) {
          filter.type = 'lowshelf';
        } else if (idx === eqFrequencies.length - 1) {
          filter.type = 'highshelf';
        } else {
          filter.type = 'peaking';
        }
        filter.frequency.value = freq;
        filter.Q.value = 0.8;
        filter.gain.value = 0;
        return filter;
      });
      eqFiltersRef.current = eqFilters;

      // Connect Master Pre-Amp Gain to the first EQ filter
      masterPreAmpGain.connect(eqFilters[0]);

      // Connect EQ filters in series
      for (let i = 0; i < eqFilters.length - 1; i++) {
        eqFilters[i].connect(eqFilters[i + 1]);
      }

      // Connect the last EQ filter to the compressor
      eqFilters[eqFilters.length - 1].connect(compressor);

      // Route through Compressor to protect laptop speakers and boost volume
      compressor.connect(ctx.destination);

      // Apply active preset gains
      const pId = activePresetIdRef.current || 'crystal-bass';
      const allPresets = [...BUILTIN_PRESETS, ...customPresetsRef.current];
      const match = allPresets.find(p => p.id === pId) || allPresets[0];
      if (match) {
        eqFilters.forEach((filter, idx) => {
          filter.gain.value = match.gains[idx] !== undefined ? match.gains[idx] : 0;
        });
      }

      atmosNodesRef.current = { splitter, atmosOutput, channels };

      updateAtmosGains(
        settings.dolbyAtmos,
        settings.atmosMode,
        channels,
        bypassGain,
        atmosOutput
      );
    } catch (e) {
      console.error('[AudioCtx] Failed to initialize audio graph:', e);
    }
  }, [settings.dolbyAtmos, settings.atmosMode, updateAtmosGains]);

  // Effect to update gains when settings change reactively
  useEffect(() => {
    if (audioCtxRef.current && atmosNodesRef.current) {
      updateAtmosGains(
        settings.dolbyAtmos,
        settings.atmosMode,
        atmosNodesRef.current.channels,
        bypassGainNodeRef.current,
        atmosNodesRef.current.atmosOutput
      );
    }
  }, [settings.dolbyAtmos, settings.atmosMode, updateAtmosGains]);

  // Create audio element
  useEffect(() => {
    const audio = document.createElement('video');
    audio.crossOrigin = "anonymous"; // Enable cross-origin streaming with Web Audio API (fixes CORS muting)
    audio.volume   = volume / 100;
    audioRef.current = audio;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      
      let dur = audio.duration;
      const meta = currentMediaRef.current;
      if ((!dur || dur === Infinity || isNaN(dur)) && meta && meta.duration && !isNaN(meta.duration)) {
        dur = meta.duration;
      }
      
      setDuration(dur || 0);
      setProgress(dur ? audio.currentTime / dur : 0);

      if (meta && meta.type === 'audio' && Math.abs(audio.currentTime - lastSavedTimeRef.current) >= 5) {
        lastSavedTimeRef.current = audio.currentTime;
        try {
          localStorage.setItem(LAST_SESSION_KEY, JSON.stringify({ media: meta, time: audio.currentTime }));
        } catch (_) {}
      }
    };
    const onEnded = () => handleEndedRef.current && handleEndedRef.current();
    let consecutiveErrors = 0;
    const onPlay  = () => {
      consecutiveErrors = 0;
      setIsPlaying(true);
    };
    const onPause = () => {
      setIsPlaying(false);
      const meta = currentMediaRef.current;
      if (meta && meta.type === 'audio' && audio.currentTime > 0) {
        lastSavedTimeRef.current = audio.currentTime;
        try {
          localStorage.setItem(LAST_SESSION_KEY, JSON.stringify({ media: meta, time: audio.currentTime }));
        } catch (_) {}
      }
    };
    const onError = (e) => {
      console.error('[Audio] Error:', e);
      consecutiveErrors += 1;
      if (consecutiveErrors <= 10 && handleEndedRef.current) {
        toast.info('Skipped missing/unavailable song');
        setTimeout(() => handleEndedRef.current?.(), 150);
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended',      onEnded);
    audio.addEventListener('play',       onPlay);
    audio.addEventListener('pause',      onPause);
    audio.addEventListener('error',      onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended',      onEnded);
      audio.removeEventListener('play',       onPlay);
      audio.removeEventListener('pause',      onPause);
      audio.removeEventListener('error',      onError);
      audio.pause();
    };
  }, []);

  // ─── Play a media item ────────────────────────────────────────────────────
  const playMedia = useCallback(async (media, queueList = null, startIndex = 0) => {
    if (!media) return;

    // If a queue is provided, update the queue
    if (queueList) {
      const q = shuffle_ ? shuffle(queueList) : queueList;
      const idx = shuffle_ ? q.findIndex(m => m.id === media.id) : queueList.indexOf(media);
      setQueue(q);
      setQueueIndex(idx >= 0 ? idx : startIndex);
    }

    let targetMedia = { ...media };
    const isOnline = media.isOnline || media.id?.startsWith('online-') || media.filePath === 'online' || media.filePath?.startsWith('http');

    // Skip tracks longer than 10 minutes (600 seconds)
    if (isOnline && media.duration > 600) {
      toast.error('Songs longer than 10 minutes cannot be played online.');
      return;
    }

    // Resolve stream URL for online full play (if not playing 30s preview only)
    if (isOnline && !media.isOnlinePreview) {
      try {
        const res = await ipc.online.resolveStreamUrl(media.id, media.title, media.artist);
        if (res && res.ok && res.url) {
          targetMedia.filePath = res.url;
          targetMedia.isOnline = true;
        } else {
          targetMedia.filePath = media.previewUrl || media.filePath;
        }
      } catch (err) {
        console.error('[Player] Stream resolution failed, using fallback:', err);
        targetMedia.filePath = media.previewUrl || media.filePath;
      }
    }

    setCurrentMedia(targetMedia);

    // Safety fallback: default type to 'audio' for online tracks or when type is missing
    if (!targetMedia.type) {
      targetMedia.type = 'audio';
    }

    // For audio: use HTML5 Audio
    if (targetMedia.type === 'audio') {
      setMpvMode(false);
      const audio = audioRef.current;
      if (audio) {
        initAudioGraph();
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          audioCtxRef.current.resume();
        }
        
        let fileUrl;
        if (targetMedia.filePath.startsWith('http://') || targetMedia.filePath.startsWith('https://') || targetMedia.filePath.startsWith('blob:')) {
          fileUrl = targetMedia.filePath;
        } else if (typeof window !== 'undefined' && window.electronAPI?.backendUrl) {
          fileUrl = `${window.electronAPI.backendUrl}/api/local-file?path=${encodeURIComponent(targetMedia.filePath)}`;
        } else {
          const src = targetMedia.filePath.replace(/\\/g, '/');
          fileUrl = `file:///${src.startsWith('/') ? src.slice(1) : src}`;
          fileUrl = encodeURI(fileUrl);
        }
        
        const resumeAt = (pendingResumeRef.current.mediaId === targetMedia.id && pendingResumeRef.current.time > 0)
          ? pendingResumeRef.current.time
          : 0;
        pendingResumeRef.current = { mediaId: null, time: 0 };

        audio.src = fileUrl;
        audio.volume = volume / 100;
        audio.playbackRate = speed;
        if (resumeAt > 0) {
          const onMeta = () => {
            try { audio.currentTime = resumeAt; } catch (_) {}
            audio.removeEventListener('loadedmetadata', onMeta);
          };
          audio.addEventListener('loadedmetadata', onMeta);
        }
        try { await audio.play(); } catch (e) { console.error('[Audio] Play error:', e); }
      }
    } else {
      // For video: open in-app HD video player modal
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
      }
      setIsPlaying(false);
      setActiveVideoMedia(targetMedia);
    }

    // Add to history
    try {
      await addHistory({
        mediaId:  targetMedia.id,
        filePath: targetMedia.filePath,
        title:    targetMedia.title,
        type:     targetMedia.type,
        duration: targetMedia.duration || 0,
        position: 0,
      });
    } catch (_) {}
  }, [volume, speed, shuffle_, addHistory]);

  const playNext = useCallback(() => {
    if (!queue.length) return;
    let next = queueIndex + 1;
    if (next >= queue.length) {
      if (repeat === REPEAT_ALL) next = 0;
      else { setIsPlaying(false); return; }
    }
    setQueueIndex(next);
    playMedia(queue[next]);
  }, [queue, queueIndex, repeat, playMedia]);

  const playPrev = useCallback(() => {
    if (!queue.length) return;
    // If > 3 seconds in, restart current
    if (currentTime > 3) {
      audioRef.current && (audioRef.current.currentTime = 0);
      return;
    }
    let prev = queueIndex - 1;
    if (prev < 0) prev = repeat === REPEAT_ALL ? queue.length - 1 : 0;
    setQueueIndex(prev);
    playMedia(queue[prev]);
  }, [queue, queueIndex, currentTime, repeat, playMedia]);

  const handleEnded = useCallback(() => {
    if (repeat === REPEAT_ONE) {
      audioRef.current?.play();
      return;
    }
    playNext();
  }, [repeat, playNext]);

  handleEndedRef.current = handleEnded;

  const togglePlay = useCallback(async () => {
    if (mpvMode) {
      await ipc.mpv.toggle();
    } else {
      const audio = audioRef.current;
      if (!audio) return;
      if (!audio.src && currentMedia) {
        await playMedia(currentMedia, queue.length ? queue : [currentMedia], queueIndex >= 0 ? queueIndex : 0);
        return;
      }
      initAudioGraph();
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      if (audio.paused) { try { await audio.play(); } catch (_) {} }
      else audio.pause();
    }
  }, [mpvMode, initAudioGraph, currentMedia, queue, queueIndex, playMedia]);

  const stop = useCallback(async () => {
    if (mpvMode) await ipc.mpv.stop();
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    setIsPlaying(false);
    setCurrentTime(0);
    setProgress(0);
  }, [mpvMode]);

  const seekTo = useCallback((frac) => {
    const audio = audioRef.current;
    if (!audio) return;
    
    let dur = audio.duration;
    const meta = currentMediaRef.current;
    if ((!dur || dur === Infinity || isNaN(dur)) && meta && meta.duration && !isNaN(meta.duration)) {
      dur = meta.duration;
    }
    
    if (!dur) return;
    
    initAudioGraph();
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    audio.currentTime = frac * dur;
  }, [initAudioGraph]);

  const seekSeconds = useCallback((secs) => {
    const audio = audioRef.current;
    if (!audio) return;
    
    let dur = audio.duration;
    const meta = currentMediaRef.current;
    if ((!dur || dur === Infinity || isNaN(dur)) && meta && meta.duration && !isNaN(meta.duration)) {
      dur = meta.duration;
    }
    
    initAudioGraph();
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    
    const limitDur = dur || Infinity;
    audio.currentTime = Math.max(0, Math.min(limitDur, audio.currentTime + secs));
  }, [initAudioGraph]);

  const changeVolume = useCallback((vol) => {
    setVolume(vol);
    const audio = audioRef.current;
    if (audio) {
      if (vol <= 100) {
        audio.volume = vol / 100;
        if (masterPreAmpGainNodeRef.current && audioCtxRef.current) {
          masterPreAmpGainNodeRef.current.gain.setTargetAtTime(1.0, audioCtxRef.current.currentTime, 0.015);
        }
      } else {
        audio.volume = 1.0;
        if (masterPreAmpGainNodeRef.current && audioCtxRef.current) {
          // Clean boost up to 1.6x gain without clipping distortion
          const boost = 1.0 + ((vol - 100) / 100) * 0.6;
          masterPreAmpGainNodeRef.current.gain.setTargetAtTime(boost, audioCtxRef.current.currentTime, 0.015);
        }
      }
    }
    if (mpvMode) ipc.mpv.volume(vol);
  }, [mpvMode]);

  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const next = !prev;
      if (audioRef.current) audioRef.current.muted = next;
      if (mpvMode) ipc.mpv.mute(next);
      return next;
    });
  }, [mpvMode]);

  const changeSpeed = useCallback((spd) => {
    setSpeed(spd);
    if (audioRef.current) audioRef.current.playbackRate = spd;
    if (mpvMode) ipc.mpv.speed(spd);
  }, [mpvMode]);

  const toggleShuffle = useCallback(() => {
    setShuffle(prev => {
      const next = !prev;
      if (next && queue.length) {
        const shuffled = shuffle([...queue]);
        setQueue(shuffled);
        setQueueIndex(shuffled.findIndex(m => m.id === currentMedia?.id));
      }
      return next;
    });
  }, [queue, currentMedia]);

  const cycleRepeat = useCallback(() => {
    setRepeat(prev => prev === REPEAT_NONE ? REPEAT_ALL : prev === REPEAT_ALL ? REPEAT_ONE : REPEAT_NONE);
  }, []);

  const addToQueue = useCallback((media) => {
    setQueue(prev => [...prev, media]);
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
    setQueueIndex(-1);
  }, []);

  // ─── Sleep Timer ──────────────────────────────────────────────────────────
  const setSleepTimer = useCallback((minutes) => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    if (!minutes || minutes <= 0) {
      setSleepTimerEnd(null);
      return;
    }
    const endTime = Date.now() + minutes * 60 * 1000;
    setSleepTimerEnd(endTime);
    sleepTimerRef.current = setTimeout(() => {
      // Auto-pause when timer expires
      const audio = audioRef.current;
      if (audio) audio.pause();
      setIsPlaying(false);
      setSleepTimerEnd(null);
    }, minutes * 60 * 1000);
  }, []);

  const clearSleepTimer = useCallback(() => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    setSleepTimerEnd(null);
  }, []);

  // Cleanup sleep timer on unmount
  useEffect(() => {
    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    };
  }, []);

  const applyPresetGains = useCallback((gains) => {
    if (!eqFiltersRef.current || eqFiltersRef.current.length === 0) return;
    const now = audioCtxRef.current ? audioCtxRef.current.currentTime : 0;
    eqFiltersRef.current.forEach((filter, index) => {
      const gainVal = gains[index] !== undefined ? gains[index] : 0;
      if (audioCtxRef.current) {
        filter.gain.setTargetAtTime(gainVal, now, 0.015);
      } else {
        filter.gain.value = gainVal;
      }
    });
  }, []);

  const setEqPreset = useCallback(async (presetId) => {
    setActivePresetId(presetId);
    await ipc.settings.set('activePresetId', presetId);
    const allPresets = [...BUILTIN_PRESETS, ...customPresets];
    const match = allPresets.find(p => p.id === presetId);
    if (match) {
      applyPresetGains(match.gains);
    }
  }, [customPresets, applyPresetGains]);

  const importEqPreset = useCallback(async (presetData) => {
    const newPreset = {
      id: presetData.id || `eq-custom-${Date.now()}`,
      name: presetData.name || 'Imported Preset',
      description: presetData.description || 'User sound preset',
      gains: presetData.gains || [0, 0, 0, 0, 0]
    };
    const nextCustom = [...customPresets, newPreset];
    setCustomPresets(nextCustom);
    await ipc.settings.set('customPresets', JSON.stringify(nextCustom));
    setActivePresetId(newPreset.id);
    await ipc.settings.set('activePresetId', newPreset.id);
    applyPresetGains(newPreset.gains);
  }, [customPresets, applyPresetGains]);

  return (
    <PlayerContext.Provider value={{
      currentMedia, queue, queueIndex,
      isPlaying, progress, currentTime, duration,
      volume, isMuted, speed, shuffle: shuffle_, repeat,
      showNowPlaying, setShowNowPlaying,
      activeVideoMedia, setActiveVideoMedia,
      mpvMode,
      audioRef,
      dolbyAtmos: settings.dolbyAtmos,
      atmosMode: settings.atmosMode,
      setDolbyAtmos,
      setAtmosMode,
      analyser: analyserNodeRef.current,
      initAudioGraph,
      playMedia, playNext, playPrev, togglePlay, stop,
      seekTo, seekSeconds, changeVolume, toggleMute, changeSpeed,
      toggleShuffle, cycleRepeat,
      addToQueue, clearQueue, setQueue, setQueueIndex,
      sleepTimerEnd, setSleepTimer, clearSleepTimer,
      activePresetId,
      presets: [...BUILTIN_PRESETS, ...customPresets],
      customPresets,
      setEqPreset,
      importEqPreset,
    }}>
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be inside PlayerProvider');
  return ctx;
}
