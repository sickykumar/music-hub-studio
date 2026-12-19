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
      className="relative flex items-center justify-between gap-3 h-16 px-5 select-none flex-shrink-0 border-b backdrop-blur-md z-50 transition-colors duration-300"
      style={{
        WebkitAppRegion: 'drag',
        background: 'color-mix(in srgb, var(--os-bg-void, #060913) 42%, transparent)',
        borderColor: 'var(--os-border-subtle, rgba(255,255,255,0.08))',
        boxShadow: '0 8px 30px -16px rgba(2,6,23,0.4)',
      }}
    >
      {/* Top specular highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-40"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent)' }}
      />
      {/* Theme accent underline */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] opacity-75"
        style={{ background: 'linear-gradient(90deg, transparent, var(--os-accent-1), var(--os-accent-3), var(--os-accent-2), transparent)' }}
      />

      {/* Left: Brand + Badges */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 text-white shadow-lg"
          style={{
            background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))',
            boxShadow: '0 8px 22px -6px var(--os-accent-1)',
          }}
        >
          <AudioLines size={19} />
        </div>
        <span className="font-display text-[17px] font-black tracking-tight truncate" style={{ color: 'var(--os-text-primary)' }}>
          Music Hub{' '}
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: 'linear-gradient(120deg, var(--os-accent-1), var(--os-accent-3))' }}
          >
            Studio
          </span>
        </span>
        {aiActive && (
          <span
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold flex-shrink-0 glass-pill"
            style={{ borderColor: 'var(--os-pill-active-border)' }}
          >
            <Sparkles size={13} style={{ color: 'var(--os-accent-1)' }} /> Gemini AI
          </span>
        )}
        {weather && (
          <button
            type="button"
            onClick={handleWeatherDj}
            disabled={weatherDjLoading}
            style={{ WebkitAppRegion: 'no-drag' }}
            title={`Click to play ${weather.condition} weather mix (${weather.city})`}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs font-bold hover:scale-[1.03] transition-transform flex-shrink-0 cursor-pointer"
          >
            {weatherDjLoading ? (
              <Loader2 size={13} className="animate-spin" style={{ color: 'var(--os-accent-3)' }} />
            ) : (
              <CloudSun size={14} style={{ color: 'var(--os-accent-3)' }} />
            )}
            <span>{weather.temp}°C</span>
            <span className="opacity-70 font-semibold hidden lg:inline">· {weather.city}</span>
          </button>
        )}
      </div>

      {/* Center: Now Playing Ticker */}
      {currentMedia && (
        <button
          type="button"
          onClick={() => setShowNowPlaying(true)}
          style={{
            WebkitAppRegion: 'no-drag',
            background: 'var(--os-pill-active-bg)',
            borderColor: 'var(--os-pill-active-border)',
            boxShadow: 'var(--os-pill-active-shadow)',
            color: 'var(--os-text-primary)',
          }}
          title="Open Full Player"
          className="hidden xl:flex items-center gap-2.5 max-w-[330px] px-4 py-1.5 rounded-full border text-xs font-bold hover:scale-[1.03] transition-transform cursor-pointer"
        >
          <Disc3 size={15} className={`flex-shrink-0 ${isPlaying ? 'animate-spin' : ''}`} style={{ color: 'var(--os-accent-1)' }} />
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-xs font-mono font-bold text-amber-200 cursor-pointer"
          >
            <Timer size={13} className="text-amber-300" /> {sleepText}
          </button>
        )}

        {nowText && (
          <span className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full glass-pill text-xs font-mono font-bold tabular-nums">
            <CalendarClock size={13} style={{ color: 'var(--os-accent-2)' }} />
            {nowText}
          </span>
        )}

        <VoiceControl />

        <div className="flex items-center gap-1 pl-1">
          <button
            id="win-reload"
            onClick={() => ipc.reload()}
            className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center opacity-80 hover:opacity-100 hover:scale-105 transition-all cursor-pointer"
            title="Reload"
          >
            <RotateCw size={14} />
          </button>
          <button
            id="win-minimize"
            onClick={() => ipc.minimize()}
            className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center opacity-80 hover:opacity-100 hover:scale-105 transition-all cursor-pointer"
            title="Minimize"
          >
            <Minus size={15} />
          </button>
          <button
            id="win-maximize"
            onClick={() => ipc.maximize()}
            className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center opacity-80 hover:opacity-100 hover:scale-105 transition-all cursor-pointer"
            title="Maximize"
          >
            <Maximize2 size={13} />
          </button>
          <button
            id="win-close"
            onClick={() => ipc.close()}
            className="w-9 h-9 rounded-xl glass-pill flex items-center justify-center opacity-80 hover:opacity-100 hover:text-rose-400 hover:bg-rose-500/20 hover:border-rose-400/40 hover:scale-105 transition-all cursor-pointer"
            title="Close"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
