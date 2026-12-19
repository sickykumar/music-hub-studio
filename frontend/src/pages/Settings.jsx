import { useEffect, useState } from 'react';
import {
  Sparkles, Eye, EyeOff, CheckCircle2, XCircle, Sliders, Trash2, KeyRound,
  Loader2, CloudSun, Palette, FolderOpen, MonitorPlay, DownloadCloud, RefreshCw, ExternalLink,
} from 'lucide-react';
import { ipc } from '../utils/ipc.js';
import { useSettings } from '../hooks/useSettings.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { apiCache } from '../utils/apiCache.js';
import { isGeminiEnabled, testGeminiConnection } from '../utils/gemini.js';
import { isWeatherEnabled, fetchWeather } from '../utils/weather.js';
import { ThemeCustomizer } from '../components/theme-customizer/index.js';

const MODELS = [
  { id: 'auto', label: 'Auto (Recommended — Works with any key)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
];

const TABS = [
  { id: 'theme',     label: 'Theme Studio', icon: Palette },
  { id: 'audio',     label: 'Audio & System', icon: Sliders },
  { id: 'downloads', label: 'Downloads', icon: FolderOpen },
  { id: 'ai',        label: 'AI & Weather', icon: Sparkles },
  { id: 'updates',   label: 'Updates', icon: DownloadCloud },
];

const RELEASES_URL = 'https://github.com/sickykumar/music-hub-studio/releases/latest';

export default function Settings() {
  const { settings, updateSetting } = useSettings();
  const { dolbyAtmos, setDolbyAtmos, atmosMode, setAtmosMode, presets, activePresetId, setEqPreset } = usePlayer();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('theme');

  // Gemini AI
  const [apiKeyInput, setApiKeyInput] = useState(settings.geminiApiKey || '');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Weather
  const [weatherKeyInput, setWeatherKeyInput] = useState(settings.openWeatherApiKey || '');
  const [weatherCityInput, setWeatherCityInput] = useState(settings.weatherCity || '');
  const [showWeatherKey, setShowWeatherKey] = useState(false);
  const [testingWeather, setTestingWeather] = useState(false);
  const [weatherTestRes, setWeatherTestRes] = useState(null);

  // Auto-Updater
  const [appVersion, setAppVersion] = useState('3.0.1');
  const [updateState, setUpdateState] = useState({ status: 'idle', message: '', version: '', percent: 0 });
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  // YouTube Engine (yt-dlp)
  const [ytDlpVersion, setYtDlpVersion] = useState(null);
  const [updatingEngine, setUpdatingEngine] = useState(false);

  const aiActive = isGeminiEnabled(settings);
  const weatherActive = isWeatherEnabled(settings);

  useEffect(() => {
    window.electronAPI?.getAppVersion?.().then((v) => { if (v) setAppVersion(v); }).catch(() => {});
    const base = window.electronAPI?.backendUrl || import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
    fetch(`${base}/api/online/engine-status`)
      .then((r) => r.json())
      .then((d) => { if (d?.version) setYtDlpVersion(d.version); })
      .catch(() => {});
    if (!window.electronAPI?.onUpdateStatus) return;
    return window.electronAPI.onUpdateStatus((payload) => {
      setUpdateState((prev) => ({ ...prev, ...payload }));
      if (payload.status === 'downloaded') {
        toast.success(`Update v${payload.version} ready! Click Restart & Install.`);
      } else if (payload.status === 'up-to-date') {
        toast.info(`You are on the latest version (v${payload.version || appVersion})`);
      }
      if (payload.status !== 'checking') setCheckingUpdate(false);
    });
  }, [appVersion, toast]);

  const handleCheckUpdates = async () => {
    if (!window.electronAPI?.checkForUpdates) {
      toast.info('Open GitHub Releases to check for updates.');
      return;
    }
    setCheckingUpdate(true);
    setUpdateState({ status: 'checking', message: 'Checking GitHub Releases...', version: '', percent: 0 });
    const res = await window.electronAPI.checkForUpdates();
    if (!res?.ok) {
      setCheckingUpdate(false);
      setUpdateState({
        status: res?.dev ? 'dev' : 'error',
        message: res?.message || 'Could not check for updates.',
        version: '',
        percent: 0,
      });
    }
  };

  const handleUpdateYtDlp = async () => {
    if (updatingEngine) return;
    setUpdatingEngine(true);
    toast.info('Updating YouTube Engine (yt-dlp)...');
    try {
      const base = window.electronAPI?.backendUrl || import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
      const res = await fetch(`${base}/api/online/update-engine`, { method: 'POST' });
      const data = await res.json();
      if (data?.ok) {
        if (data.version) setYtDlpVersion(data.version);
        toast.success(`YouTube Engine ready (yt-dlp ${data.version || 'latest'})`);
      } else {
        toast.error(data?.error || 'Could not update yt-dlp');
      }
    } catch {
      toast.error('Failed to reach local backend');
    } finally {
      setUpdatingEngine(false);
    }
  };

  const handleSaveKey = async (e) => {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    await updateSetting('geminiApiKey', cleaned);
    setTestResult(null);
    toast.success(cleaned ? 'Gemini API key saved! AI features unlocked.' : 'Gemini API key removed.');
  };

  const handleTestKey = async () => {
    const keyToTest = apiKeyInput.trim() || settings.geminiApiKey;
    if (!keyToTest) return toast.warning('Enter a Gemini API key first');
    setTesting(true);
    setTestResult(null);
    const res = await testGeminiConnection(keyToTest, settings.geminiModel);
    setTestResult(res);
    setTesting(false);
    if (res.ok) {
      await updateSetting('geminiApiKey', keyToTest);
      toast.success(`Connected via ${res.modelUsed}`);
    } else {
      toast.error(res.error || 'Connection failed');
    }
  };

  const handleSaveWeather = async (e) => {
    e.preventDefault();
    const cleaned = weatherKeyInput.trim();
    await updateSetting('openWeatherApiKey', cleaned);
    await updateSetting('weatherCity', weatherCityInput.trim());
    setWeatherTestRes(null);
    toast.success(cleaned ? 'OpenWeather settings saved!' : 'OpenWeather key removed.');
  };

  const handleTestWeather = async () => {
    const keyToTest = weatherKeyInput.trim() || settings.openWeatherApiKey;
    if (!keyToTest) return toast.warning('Enter an OpenWeather API key first');
    setTestingWeather(true);
    setWeatherTestRes(null);
    const res = await fetchWeather(keyToTest, weatherCityInput.trim());
    setWeatherTestRes(res);
    setTestingWeather(false);
    if (res.ok) {
      await updateSetting('openWeatherApiKey', keyToTest);
      await updateSetting('weatherCity', weatherCityInput.trim());
      toast.success(`Weather active: ${res.temp}°C in ${res.city}`);
    } else {
      toast.error(res.error || 'Weather test failed');
    }
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1220px] mx-auto space-y-6">
      {/* Header */}
      <div className="os-glass-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--os-accent-1)' }}>
            Preferences
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-0.5" style={{ color: 'var(--os-text-primary)' }}>
            Settings
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--os-text-muted)' }}>
            Organized controls for Theme Studio, Audio, Downloads, AI, and GitHub Auto-Updates.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs font-mono font-bold self-start sm:self-center">
          v{appVersion}
        </span>
      </div>

      {/* Organized Tab Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                active ? 'sidebar-active-pill' : 'glass-pill opacity-80 hover:opacity-100'
              }`}
            >
              <Icon size={14} style={{ color: active ? 'var(--os-accent-1)' : undefined }} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Theme Studio */}
      {activeTab === 'theme' && <ThemeCustomizer />}

      {/* Tab 2: Audio & System */}
      {activeTab === 'audio' && (
        <div className="space-y-5">
          <section className="os-glass-card p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b" style={{ borderColor: 'var(--os-border-subtle)' }}>
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
                <Sliders size={18} className="text-cyan-400" />
              </div>
              <div>
                <h2 className="text-base font-bold">Spatial Audio &amp; Equalizer</h2>
                <p className="text-xs opacity-70">Dolby Atmos virtualizer and EQ presets</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold">Dolby Atmos Spatial Audio</p>
                <p className="text-[11px] opacity-65">Enhances depth and stereo width</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setDolbyAtmos(!dolbyAtmos)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                    dolbyAtmos
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'glass-pill opacity-75'
                  }`}
                >
                  {dolbyAtmos ? 'Enabled' : 'Disabled'}
                </button>
                {dolbyAtmos && (
                  <div className="flex items-center gap-1 bg-black/30 p-1 rounded-xl border border-white/10">
                    {['music', 'movie', 'spatial'].map((m) => (
                      <button
                        key={m}
                        onClick={() => setAtmosMode(m)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          atmosMode === m ? 'bg-white/15 text-white' : 'opacity-65'
                        }`}
                      >
                        {m === 'spatial' ? '3D' : m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold opacity-85">Equalizer Preset</p>
              <div className="flex flex-wrap gap-2">
                {(presets || []).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setEqPreset(p.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      activePresetId === p.id ? 'sidebar-active-pill' : 'glass-pill opacity-80 hover:opacity-100'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="os-glass-card p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
                <MonitorPlay size={18} className="text-violet-400" />
              </div>
              <div>
                <h2 className="text-sm font-bold">Default PC Media Player</h2>
                <p className="text-xs opacity-70">
                  Open Windows Default Apps and choose &quot;Music Hub Player&quot; for audio &amp; video files
                </p>
              </div>
            </div>
            <button
              onClick={async () => {
                const ok = await ipc.openDefaultApps();
                if (ok) toast.info('Select "Music Hub Player" in Windows Default Apps');
                else toast.info('Open Windows Settings → Apps → Default Apps and select Music Hub Player');
              }}
              className="px-4 py-2.5 rounded-2xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/30 text-xs font-bold flex items-center gap-1.5"
            >
              <MonitorPlay size={14} /> Set as Default Player
            </button>
          </section>
        </div>
      )}

      {/* Tab 3: Downloads & Storage */}
      {activeTab === 'downloads' && (
        <div className="space-y-5">
          <section className="os-glass-card p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b" style={{ borderColor: 'var(--os-border-subtle)' }}>
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                <FolderOpen size={18} className="text-amber-400" />
              </div>
              <div>
                <h2 className="text-base font-bold">Downloads Storage &amp; Quality</h2>
                <p className="text-xs opacity-70">Songs auto-save into category subfolders with cover art &amp; duplicate auto-skip</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-black/20 border border-white/[0.08] space-y-2.5">
                <p className="text-xs font-bold">Audio Songs Folder</p>
                <p className="text-[11px] opacity-65 font-mono truncate">
                  {settings.audioDownloadsDir || 'Default: Music\\Music Hub Downloads'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      const dir = await ipc.selectDirectory();
                      if (dir) {
                        await updateSetting('audioDownloadsDir', dir);
                        toast.success('Audio download folder updated');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/30 text-xs font-bold"
                  >
                    Choose Folder
                  </button>
                  {settings.audioDownloadsDir && (
                    <button
                      onClick={async () => {
                        await updateSetting('audioDownloadsDir', '');
                        toast.info('Audio folder reset to default');
                      }}
                      className="px-3 py-2 rounded-xl glass-pill text-xs font-bold opacity-80"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-black/20 border border-white/[0.08] space-y-2.5">
                <p className="text-xs font-bold">HD Video Songs Folder</p>
                <p className="text-[11px] opacity-65 font-mono truncate">
                  {settings.videoDownloadsDir || 'Default: Videos\\Music Hub Video Downloads'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      const dir = await ipc.selectDirectory();
                      if (dir) {
                        await updateSetting('videoDownloadsDir', dir);
                        toast.success('Video download folder updated');
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-400/30 text-xs font-bold"
                  >
                    Choose Folder
                  </button>
                  {settings.videoDownloadsDir && (
                    <button
                      onClick={async () => {
                        await updateSetting('videoDownloadsDir', '');
                        toast.info('Video folder reset to default');
                      }}
                      className="px-3 py-2 rounded-xl glass-pill text-xs font-bold opacity-80"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-bold opacity-85">Default Audio Format</label>
                <select
                  value={settings.downloadFormat || 'mp3'}
                  onChange={(e) => updateSetting('downloadFormat', e.target.value)}
                  className="w-full px-4 py-2.5 rounded-2xl bg-black/35 border border-white/10 text-xs outline-none focus:border-emerald-400/50"
                >
                  <option value="mp3" className="bg-slate-900 text-white">MP3 (Tags + Cover Art)</option>
                  <option value="m4a" className="bg-slate-900 text-white">M4A (AAC)</option>
                  <option value="original" className="bg-slate-900 text-white">Original (Fastest)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold opacity-85">Default Audio Bitrate</label>
                <select
                  value={settings.downloadBitrate || '320k'}
                  onChange={(e) => updateSetting('downloadBitrate', e.target.value)}
                  disabled={(settings.downloadFormat || 'mp3') === 'original'}
                  className="w-full px-4 py-2.5 rounded-2xl bg-black/35 border border-white/10 text-xs outline-none focus:border-emerald-400/50 disabled:opacity-45"
                >
                  <option value="320k" className="bg-slate-900 text-white">320 kbps (Best)</option>
                  <option value="256k" className="bg-slate-900 text-white">256 kbps (High)</option>
                  <option value="192k" className="bg-slate-900 text-white">192 kbps (Standard)</option>
                  <option value="128k" className="bg-slate-900 text-white">128 kbps (Compact)</option>
                </select>
              </div>
            </div>
          </section>

          <section className="os-glass-card p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold">Local Search Cache</h2>
              <p className="text-xs opacity-70">Clear cached YouTube search results if listings feel stale</p>
            </div>
            <button
              onClick={() => {
                apiCache.clear?.();
                toast.success('Search cache cleared');
              }}
              className="px-4 py-2.5 rounded-2xl glass-pill text-xs font-bold flex items-center gap-1.5"
            >
              <Trash2 size={14} /> Clear Cache
            </button>
          </section>
        </div>
      )}

      {/* Tab 4: AI & Weather */}
      {activeTab === 'ai' && (
        <div className="space-y-5">
          <section className="os-glass-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--os-border-subtle)' }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <Sparkles size={18} className="text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-base font-bold">Gemini AI Engine</h2>
                  <p className="text-xs opacity-70">AI Recap, Smart Mixes &amp; Auto-Queue activate when your key is saved.</p>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${aiActive ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'glass-pill opacity-70'}`}>
                {aiActive ? 'AI Active' : 'AI Inactive'}
              </span>
            </div>

            <form onSubmit={handleSaveKey} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold flex items-center gap-1.5 opacity-85">
                  <KeyRound size={13} className="text-emerald-400" /> Gemini API Key
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder="Paste your Gemini API key (AIza...)"
                      className="w-full pl-4 pr-10 py-3 rounded-2xl bg-black/30 border border-white/10 text-xs sm:text-sm outline-none focus:border-emerald-400/50 font-mono"
                    />
                    <button type="button" onClick={() => setShowKey((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100">
                      {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <button type="submit" className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold">
                    Save Key
                  </button>
                  <button type="button" onClick={handleTestKey} disabled={testing} className="px-4 py-3 rounded-2xl glass-pill text-xs font-bold flex items-center justify-center gap-1.5">
                    {testing && <Loader2 size={13} className="animate-spin" />}
                    Test Key
                  </button>
                </div>
                {testResult && (
                  <p className={`text-xs flex items-center gap-1.5 ${testResult.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {testResult.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {testResult.ok ? `Verified! Working with ${testResult.modelUsed}` : testResult.error}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold opacity-85">Gemini Model Version</label>
                  <select
                    value={settings.geminiModel || 'auto'}
                    onChange={(e) => updateSetting('geminiModel', e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-black/35 border border-white/10 text-xs outline-none focus:border-emerald-400/50"
                  >
                    {MODELS.map((m) => (
                      <option key={m.id} value={m.id} className="bg-slate-900 text-white">{m.label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-black/20 border border-white/[0.08]">
                  <div>
                    <p className="text-xs font-bold">AI Auto-Queue Similar</p>
                    <p className="text-[11px] opacity-65">Auto-suggest Up Next songs when playing</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.autoQueueSimilar)}
                    onChange={(e) => updateSetting('autoQueueSimilar', e.target.checked)}
                    className="w-4 h-4 accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>
            </form>
          </section>

          <section className="os-glass-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--os-border-subtle)' }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
                  <CloudSun size={18} className="text-sky-400" />
                </div>
                <div>
                  <h2 className="text-base font-bold">Live Weather Bar</h2>
                  <p className="text-xs opacity-70">Shows live weather when your OpenWeather API key is saved.</p>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${weatherActive ? 'bg-sky-500/15 border-sky-500/30 text-sky-300' : 'glass-pill opacity-70'}`}>
                {weatherActive ? 'Weather Active' : 'Weather Inactive'}
              </span>
            </div>

            <form onSubmit={handleSaveWeather} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="relative">
                  <input
                    type={showWeatherKey ? 'text' : 'password'}
                    value={weatherKeyInput}
                    onChange={(e) => setWeatherKeyInput(e.target.value)}
                    placeholder="OpenWeather API Key..."
                    className="w-full pl-4 pr-10 py-3 rounded-2xl bg-black/30 border border-white/10 text-xs sm:text-sm outline-none focus:border-sky-400/50 font-mono"
                  />
                  <button type="button" onClick={() => setShowWeatherKey((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100">
                    {showWeatherKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <input
                  type="text"
                  value={weatherCityInput}
                  onChange={(e) => setWeatherCityInput(e.target.value)}
                  placeholder="City (optional, e.g. Patna, Delhi, Mumbai)"
                  className="w-full px-4 py-3 rounded-2xl bg-black/30 border border-white/10 text-xs sm:text-sm outline-none focus:border-sky-400/50"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button type="submit" className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-400 to-cyan-400 text-slate-950 text-xs font-extrabold">
                  Save Weather
                </button>
                <button type="button" onClick={handleTestWeather} disabled={testingWeather} className="px-4 py-2.5 rounded-2xl glass-pill text-xs font-bold flex items-center gap-1.5">
                  {testingWeather && <Loader2 size={13} className="animate-spin" />}
                  Test Weather
                </button>
                {weatherTestRes && (
                  <span className={`text-xs flex items-center gap-1.5 ${weatherTestRes.ok ? 'text-sky-300' : 'text-rose-400'}`}>
                    {weatherTestRes.ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {weatherTestRes.ok ? `${weatherTestRes.temp}°C · ${weatherTestRes.condition} (${weatherTestRes.city})` : weatherTestRes.error}
                  </span>
                )}
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Tab 5: Auto-Updates (GitHub Releases) */}
      {activeTab === 'updates' && (
        <div className="space-y-5">
          <section className="os-glass-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--os-border-subtle)' }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                  <DownloadCloud size={18} className="text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-base font-bold">Auto-Update from GitHub Releases</h2>
                  <p className="text-xs opacity-70">Checks automatically on startup and downloads new releases in background.</p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full glass-pill text-xs font-mono font-bold">
                Installed: v{appVersion}
              </span>
            </div>

            {updateState.status === 'downloading' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Downloading update...</span>
                  <span className="font-mono">{updateState.percent}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-150"
                    style={{ width: `${updateState.percent}%` }}
                  />
                </div>
              </div>
            )}

            {updateState.status !== 'idle' && updateState.status !== 'downloading' && (
              <div className="p-3.5 rounded-2xl bg-black/20 border border-white/[0.08] text-xs flex items-center gap-2">
                {updateState.status === 'downloaded' || updateState.status === 'up-to-date' ? (
                  <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                ) : updateState.status === 'error' ? (
                  <XCircle size={15} className="text-rose-400 shrink-0" />
                ) : (
                  <Loader2 size={15} className={`text-cyan-400 shrink-0 ${updateState.status === 'checking' ? 'animate-spin' : ''}`} />
                )}
                <span>
                  {updateState.status === 'downloaded'
                    ? `Version v${updateState.version} downloaded and ready to install!`
                    : updateState.status === 'available'
                    ? `New version v${updateState.version} found — downloading...`
                    : updateState.status === 'up-to-date'
                    ? `You're up to date (v${updateState.version || appVersion}).`
                    : updateState.message || 'Checking GitHub Releases...'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {updateState.status === 'downloaded' ? (
                <button
                  type="button"
                  onClick={() => window.electronAPI?.installUpdateNow?.()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold"
                >
                  <RefreshCw size={14} /> Restart &amp; Install v{updateState.version}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCheckUpdates}
                  disabled={checkingUpdate || updateState.status === 'downloading'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold disabled:opacity-50"
                >
                  <RefreshCw size={14} className={checkingUpdate ? 'animate-spin' : ''} />
                  <span>{checkingUpdate ? 'Checking...' : 'Check for Updates'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (window.electronAPI?.openExternalUrl) window.electronAPI.openExternalUrl(RELEASES_URL);
                  else window.open(RELEASES_URL, '_blank', 'noopener,noreferrer');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl glass-pill text-xs font-bold"
              >
                <ExternalLink size={14} /> View GitHub Releases
              </button>
            </div>
          </section>

          <section className="os-glass-card p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold">YouTube Streaming Engine (yt-dlp)</h2>
              <p className="text-xs opacity-70">
                Permanent anti-403 engine. Update anytime in 1 click without reinstalling the app.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1.5 rounded-full glass-pill text-xs font-mono font-bold">
                {ytDlpVersion ? `yt-dlp ${ytDlpVersion}` : 'Fallback Mode'}
              </span>
              <button
                type="button"
                onClick={handleUpdateYtDlp}
                disabled={updatingEngine}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl glass-pill text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw size={13} className={updatingEngine ? 'animate-spin' : ''} />
                <span>{updatingEngine ? 'Updating...' : 'Update Engine'}</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
