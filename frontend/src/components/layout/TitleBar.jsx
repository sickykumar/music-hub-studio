import { useState, useEffect } from 'react';
import { ipc } from '../../utils/ipc';
import {
  Minus, X, Maximize2, AudioLines, RotateCw,
  Sparkles, CloudSun, Timer, CalendarClock, Disc3, Loader2
} from 'lucide-react';
import { useSettings } from '../../hooks/useSettings.jsx';
import { usePlayer } from '../../hooks/usePlayer.jsx';
import { useToast } from '../ui/Toast.jsx';
import { isGeminiEnabled, generateAiPlaylist } from '../../utils/gemini.js';
import { isWeatherEnabled, fetchWeather } from '../../utils/weather.js';
import VoiceControl from '../ui/VoiceControl.jsx';
import EqualizerBars from '../player/EqualizerBars.jsx';

export default function TitleBar() {
  const { settings } = useSettings();
  const {
    currentMedia, isPlaying, setShowNowPlaying,
    sleepTimerEnd, clearSleepTimer, playMedia,
  } = usePlayer();
  const toast = useToast();

  const aiActive = isGeminiEnabled(settings);
  const weatherActive = isWeatherEnabled(settings);

  const [weather, setWeather] = useState(null);
  const [weatherDjLoading, setWeatherDjLoading] = useState(false);
  const [nowText, setNowText] = useState('');
  const [sleepText, setSleepText] = useState('');

  // Live clock + day
  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const day = d.toLocaleDateString([], { weekday: 'short' });
      setNowText(`${time} · ${day}`);
    };
    updateClock();
    const id = setInterval(updateClock, 15000);
    return () => clearInterval(id);
  }, []);

  // Sleep timer countdown
  useEffect(() => {
    if (!sleepTimerEnd) {
      setSleepText('');
      return;
    }
    const tick = () => {
      const diff = sleepTimerEnd - Date.now();
      if (diff <= 0) {
        setSleepText('');
      } else {
        const m = Math.floor(diff / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        setSleepText(`${m}:${s.toString().padStart(2, '0')}`);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sleepTimerEnd]);

  // Live weather
  useEffect(() => {
    if (!weatherActive) {
      setWeather(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      const res = await fetchWeather(settings.openWeatherApiKey, settings.weatherCity);
      if (!cancelled && res.ok) setWeather(res);
    };
    load();
    const id = setInterval(load, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [weatherActive, settings.openWeatherApiKey, settings.weatherCity]);

  const handleWeatherDj = async () => {
    if (!weather || weatherDjLoading) return;
    setWeatherDjLoading(true);
    toast.info(`Finding ${weather.condition} weather songs...`);
    try {
      let tracks = [];
      if (aiActive) {
        try {
          const mix = await generateAiPlaylist(
            settings.geminiApiKey,
            settings.geminiModel,
            `${weather.condition} weather ${weather.temp}°C mood Hindi & English songs`
          );
          const resolved = await Promise.all(
            mix.tracks.map((t) =>
              ipc.online.searchYouTube(`${t.artist} ${t.title}`, 1).then((r) => r?.[0]).catch(() => null)
            )
          );
          tracks = resolved.filter(Boolean);
        } catch (_) {}
      }
      if (!tracks.length) {
        tracks = await ipc.online.searchYouTube(`${weather.condition} weather mood Hindi songs`, 1);
      }
      if (tracks?.length) {
        const queue = tracks.map((t) => ({
          ...t,
          id: `online-${t.id}`,
          filePath: 'online',
          type: 'audio',
          isOnline: true,
        }));
        playMedia(queue[0], queue, 0);
        toast.success(`Playing ${weather.condition} Weather Mix`);
      }
    } catch {
      toast.error('Could not start weather mix');
    } finally {
      setWeatherDjLoading(false);
    }
  };

  return (
    <header
      className="relative flex items-center justify-between gap-3 h-14 px-5 select-none flex-shrink-0 border-b border-white/[0.08] backdrop-blur-2xl z-50 transition-colors duration-300"
      style={{ WebkitAppRegion: 'drag', background: 'var(--bg-secondary)' }}
    >
      {/* Accent underline */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-70"
        style={{ background: 'linear-gradient(90deg, transparent, var(--accent), transparent)' }}
      />

      {/* Left: Brand + Badges */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-600 flex items-center justify-center flex-shrink-0 shadow-[0_4px_16px_-2px_rgba(244,63,94,0.7)]">
          <AudioLines size={16} className="text-white" />
        </div>
        <span className="font-brand text-[15px] font-black tracking-tight text-white truncate">
          Music Hub{' '}
          <span className="bg-gradient-to-r from-orange-300 to-rose-400 bg-clip-text text-transparent">Studio</span>
        </span>
        {aiActive && (
          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-orange-500/20 to-fuchsia-500/20 border border-orange-300/35 text-xs font-bold text-orange-200 flex-shrink-0">
            <Sparkles size={13} className="text-orange-300" /> Gemini AI
          </span>
        )}
        {weather && (
          <button
            type="button"
            onClick={handleWeatherDj}
            disabled={weatherDjLoading}
            style={{ WebkitAppRegion: 'no-drag' }}
            title={`Click to play ${weather.condition} weather mix (${weather.city})`}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-bold text-sky-100 transition-colors flex-shrink-0"
          >
            {weatherDjLoading ? <Loader2 size={13} className="animate-spin text-sky-300" /> : <CloudSun size={14} className="text-sky-300" />}
            <span>{weather.temp}°C</span>
            <span className="text-sky-200/85 font-semibold hidden lg:inline">· {weather.city}</span>
          </button>
        )}
      </div>

      {/* Center: Now Playing Ticker */}
      {currentMedia && (
        <button
          type="button"
          onClick={() => setShowNowPlaying(true)}
          style={{ WebkitAppRegion: 'no-drag' }}
          title="Open Full Player"
          className="hidden xl:flex items-center gap-2.5 max-w-[300px] px-3.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-bold text-emerald-100 transition-colors"
        >
          <Disc3 size={14} className={`text-emerald-300 flex-shrink-0 ${isPlaying ? 'animate-spin' : ''}`} />
          <EqualizerBars isPlaying={isPlaying} bars={3} />
          <span className="truncate">{currentMedia.title}</span>
        </button>
      )}

      {/* Right: Clock, Sleep Timer, Voice, Window Controls */}
      <div className="flex items-center gap-2 flex-shrink-0" style={{ WebkitAppRegion: 'no-drag' }}>
        {sleepText && (
          <button
            type="button"
            onClick={() => {
              clearSleepTimer();
              toast.info('Sleep timer cancelled');
            }}
            title="Click to cancel Sleep Timer"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-xs font-mono font-bold text-amber-200"
          >
            <Timer size={13} className="text-amber-300" /> {sleepText}
          </button>
        )}

        {nowText && (
          <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-xs font-mono font-bold text-violet-200 tabular-nums">
            <CalendarClock size={13} className="text-violet-300" />
            {nowText}
          </span>
        )}

        <VoiceControl />

        <button
          id="win-reload"
          onClick={() => ipc.reload()}
          className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          title="Reload"
        >
          <RotateCw size={14} />
        </button>
        <button
          id="win-minimize"
          onClick={() => ipc.minimize()}
          className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          title="Minimize"
        >
          <Minus size={15} />
        </button>
        <button
          id="win-maximize"
          onClick={() => ipc.maximize()}
          className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          title="Maximize"
        >
          <Maximize2 size={13} />
        </button>
        <button
          id="win-close"
          onClick={() => ipc.close()}
          className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-300 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
          title="Close"
        >
          <X size={15} />
        </button>
      </div>
    </header>
  );
}
