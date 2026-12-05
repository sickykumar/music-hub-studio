import { useState } from 'react';
import { Sparkles, Eye, EyeOff, CheckCircle2, XCircle, Sliders, Trash2, KeyRound, Loader2, CloudSun, Palette, FolderOpen, MonitorPlay } from 'lucide-react';
import { ipc } from '../utils/ipc.js';
import { useSettings } from '../hooks/useSettings.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useTheme } from '../hooks/useTheme.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { apiCache } from '../utils/apiCache.js';
import { isGeminiEnabled, testGeminiConnection } from '../utils/gemini.js';
import { isWeatherEnabled, fetchWeather } from '../utils/weather.js';

const MODELS = [
  { id: 'auto', label: 'Auto (Recommended — Works with any key)' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
];

export default function Settings() {
  const { settings, updateSetting } = useSettings();
  const { dolbyAtmos, setDolbyAtmos, atmosMode, setAtmosMode, presets, activePresetId, setEqPreset } = usePlayer();
  const { themeId, accentId, themes, accents, changeTheme, changeAccent } = useTheme();
  const toast = useToast();

  const [apiKeyInput, setApiKeyInput] = useState(settings.geminiApiKey || '');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const [weatherKeyInput, setWeatherKeyInput] = useState(settings.openWeatherApiKey || '');
  const [weatherCityInput, setWeatherCityInput] = useState(settings.weatherCity || '');
  const [showWeatherKey, setShowWeatherKey] = useState(false);
  const [testingWeather, setTestingWeather] = useState(false);
  const [weatherTestRes, setWeatherTestRes] = useState(null);

  const aiActive = isGeminiEnabled(settings);
  const weatherActive = isWeatherEnabled(settings);

  const handleSaveKey = async (e) => {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    await updateSetting('geminiApiKey', cleaned);
    setTestResult(null);
    toast.success(cleaned ? 'Gemini API key saved! AI features unlocked.' : 'Gemini API key removed. AI features disabled.');
  };

  const handleTestKey = async () => {
    const keyToTest = apiKeyInput.trim() || settings.geminiApiKey;
    if (!keyToTest) {
      toast.warning('Enter a Gemini API key first');
      return;
    }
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
    if (!keyToTest) {
      toast.warning('Enter an OpenWeather API key first');
      return;
    }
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
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1100px] mx-auto space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6">
        <span className="text-[11px] font-black uppercase tracking-widest text-emerald-400">Preferences</span>
        <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">Settings</h1>
        <p className="text-xs text-slate-400 mt-1">Configure Gemini AI, spatial audio, and local storage.</p>
      </div>

      {/* Gemini AI Configuration */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Sparkles size={18} className="text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Gemini AI Engine</h2>
              <p className="text-xs text-slate-400">AI Recap, Smart Mixes & Auto-Queue activate only when your key is saved.</p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
              aiActive
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
            {aiActive ? 'AI Active' : 'AI Inactive'}
          </span>
        </div>

        <form onSubmit={handleSaveKey} className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <KeyRound size={13} className="text-emerald-400" /> Gemini API Key
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="Paste your Gemini API key (AIza...)"
                  className="w-full pl-4 pr-10 py-3 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/50 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <button
                type="submit"
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold"
              >
                Save Key
              </button>
              <button
                type="button"
                onClick={handleTestKey}
                disabled={testing}
                className="px-4 py-3 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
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
              <label className="text-xs font-bold text-slate-300">Gemini Model Version</label>
              <select
                value={settings.geminiModel || 'auto'}
                onChange={(e) => updateSetting('geminiModel', e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-black/40 border border-white/10 text-xs text-white outline-none focus:border-emerald-400/50"
              >
                {MODELS.map((m) => (
                  <option key={m.id} value={m.id} className="bg-slate-900">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-black/25 border border-white/[0.07]">
              <div>
                <p className="text-xs font-bold text-white">AI Auto-Queue Similar</p>
                <p className="text-[11px] text-slate-400">Auto-suggest Up Next songs when playing</p>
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

      {/* OpenWeather Configuration */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center">
              <CloudSun size={18} className="text-sky-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Live Weather Bar</h2>
              <p className="text-xs text-slate-400">Shows live weather at the top of the app when your OpenWeather API key is saved.</p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
              weatherActive
                ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                : 'bg-white/5 border-white/10 text-slate-400'
            }`}
          >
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
                className="w-full pl-4 pr-10 py-3 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/50 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowWeatherKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                {showWeatherKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <input
              type="text"
              value={weatherCityInput}
              onChange={(e) => setWeatherCityInput(e.target.value)}
              placeholder="City (optional, e.g. Patna, Delhi, Mumbai)"
              className="w-full px-4 py-3 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-400 to-cyan-400 text-slate-950 text-xs font-extrabold"
            >
              Save Weather
            </button>
            <button
              type="button"
              onClick={handleTestWeather}
              disabled={testingWeather}
              className="px-4 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-bold flex items-center gap-1.5"
            >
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

      {/* Theme & Accent Switcher */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-white/[0.08]">
          <div className="w-10 h-10 rounded-2xl bg-fuchsia-500/15 border border-fuchsia-500/30 flex items-center justify-center">
            <Palette size={18} className="text-fuchsia-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">App Theme &amp; Accent</h2>
            <p className="text-xs text-slate-400">1-click theme and accent color switcher</p>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold text-slate-300">Theme Style</p>
          <div className="flex flex-wrap gap-2">
            {(themes || []).filter((t) => t.id !== 'light').map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  changeTheme(t.id);
                  toast.success(`Theme: ${t.name}`);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  themeId === t.id
                    ? 'bg-white/15 border-white/30 text-white shadow'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-3 h-3 rounded-full border border-white/25" style={{ background: t.preview }} />
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-bold text-slate-300">Accent Color</p>
          <div className="flex flex-wrap gap-2.5">
            {(accents || []).map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  changeAccent(a.id);
                  toast.success(`Accent: ${a.name}`);
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                  accentId === a.id
                    ? 'bg-white/15 border-white/30 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full" style={{ background: a.hex }} />
                {a.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Spatial Audio & Equalizer */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-white/[0.08]">
          <div className="w-10 h-10 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
            <Sliders size={18} className="text-cyan-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Spatial Audio & Equalizer</h2>
            <p className="text-xs text-slate-400">Dolby Atmos virtualizer and EQ presets</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-white">Dolby Atmos Spatial Audio</p>
            <p className="text-[11px] text-slate-400">Enhances depth and stereo width</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDolbyAtmos(!dolbyAtmos)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                dolbyAtmos
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              {dolbyAtmos ? 'Enabled' : 'Disabled'}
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
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-300">Equalizer Preset</p>
          <div className="flex flex-wrap gap-2">
            {(presets || []).map((p) => (
              <button
                key={p.id}
                onClick={() => setEqPreset(p.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                  activePresetId === p.id
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Downloads Storage Location */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-white/[0.08]">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
            <FolderOpen size={18} className="text-amber-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Downloads Storage Location</h2>
            <p className="text-xs text-slate-400">Choose custom folders where downloaded MP3 songs & HD videos are saved</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-black/25 border border-white/[0.07] space-y-2.5">
            <p className="text-xs font-bold text-white">Audio Songs Folder</p>
            <p className="text-[11px] text-slate-400 font-mono truncate">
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
                className="px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/30 text-amber-200 text-xs font-bold"
              >
                Choose Folder
              </button>
              {settings.audioDownloadsDir && (
                <button
                  onClick={async () => {
                    await updateSetting('audioDownloadsDir', '');
                    toast.info('Audio folder reset to default');
                  }}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-400"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-black/25 border border-white/[0.07] space-y-2.5">
            <p className="text-xs font-bold text-white">HD Video Songs Folder</p>
            <p className="text-[11px] text-slate-400 font-mono truncate">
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
                className="px-3.5 py-2 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-400/30 text-cyan-200 text-xs font-bold"
              >
                Choose Folder
              </button>
              {settings.videoDownloadsDir && (
                <button
                  onClick={async () => {
                    await updateSetting('videoDownloadsDir', '');
                    toast.info('Video folder reset to default');
                  }}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-400"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Default PC Media Player */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
            <MonitorPlay size={18} className="text-violet-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Default PC Media Player</h2>
            <p className="text-xs text-slate-400">
              Open Windows Default Apps and choose &quot;Music Hub Player&quot; for .mp3, .mp4, .mkv, .flac files
            </p>
          </div>
        </div>
        <button
          onClick={async () => {
            const ok = await ipc.openDefaultApps();
            if (ok) toast.info('Select "Music Hub Player" in Windows Default Apps');
            else toast.info('Open Windows Settings → Apps → Default Apps and select Music Hub Player');
          }}
          className="px-4 py-2.5 rounded-2xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/30 text-xs font-bold text-violet-200 flex items-center gap-1.5"
        >
          <MonitorPlay size={14} /> Set as Default Player
        </button>
      </section>

      {/* Cache & Maintenance */}
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-white">Local Cache</h2>
          <p className="text-xs text-slate-400">Clear cached YouTube search results if listings feel stale</p>
        </div>
        <button
          onClick={() => {
            apiCache.clear?.();
            toast.success('Search cache cleared');
          }}
          className="px-4 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-white flex items-center gap-1.5"
        >
          <Trash2 size={14} /> Clear Cache
        </button>
      </section>
    </div>
  );
}
