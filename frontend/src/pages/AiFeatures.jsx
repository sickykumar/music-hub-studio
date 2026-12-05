import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Wand2, Play, Loader2, ArrowRight, Mic,
  Radio, Disc3, Lock, Search, Globe2, Sliders, Volume2, Moon, Layers, FolderCheck, Sun
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useSettings } from '../hooks/useSettings.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { ipc } from '../utils/ipc.js';
import {
  isGeminiEnabled,
  generateMusicRecap,
  generateAiPlaylist,
  generateTrackInsights,
  findSongFromMemory,
  findSameVibeCrossLanguage,
  recommendAutoEq,
  generateRjIntro,
  buildRoutineMix,
  generateDualMoodMix,
  cleanLibraryMetadata,
  generateTimeOfDayMix,
} from '../utils/gemini.js';
import VoiceControl from '../components/ui/VoiceControl.jsx';

const CROSS_LANGS = ['Bhojpuri', 'Magahi', 'Khortha', 'Hindi', 'English'];

export default function AiFeatures() {
  const { library, history, favorites, reload } = useLibrary();
  const {
    playMedia, currentMedia,
    setEqPreset, setDolbyAtmos, setAtmosMode, setSleepTimer,
  } = usePlayer();
  const { settings, updateSetting } = useSettings();
  const toast = useToast();
  const aiActive = isGeminiEnabled(settings);

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMixLoading, setAiMixLoading] = useState(false);
  const [recap, setRecap] = useState(null);
  const [recapLoading, setRecapLoading] = useState(false);
  const [insight, setInsight] = useState(null);
  const [insightLoading, setInsightLoading] = useState(false);

  // 1. Memory Song Finder
  const [clue, setClue] = useState('');
  const [clueLoading, setClueLoading] = useState(false);
  const [clueResult, setClueResult] = useState(null);

  // 2. Cross-Language Same Vibe
  const [crossLangLoading, setCrossLangLoading] = useState(null);

  // 3. AI Smart Sound Engineer (Auto-EQ)
  const [eqLoading, setEqLoading] = useState(false);
  const [eqNote, setEqNote] = useState('');

  // 4. AI RJ Mode
  const [rjLoading, setRjLoading] = useState(false);
  const [rjLine, setRjLine] = useState('');

  // 5. AI Sleep / Focus Routine
  const [routinePrompt, setRoutinePrompt] = useState('');
  const [routineLoading, setRoutineLoading] = useState(false);

  // 6. Dual-Mood Fusion Mix
  const [moodA, setMoodA] = useState('');
  const [moodB, setMoodB] = useState('');
  const [fusionLoading, setFusionLoading] = useState(false);

  // 7. Local Library Cleaner
  const [cleanLoading, setCleanLoading] = useState(false);
  const [cleanedCount, setCleanedCount] = useState(null);

  // 8. Time-of-Day Smart DJ
  const [todLoading, setTodLoading] = useState(false);
  const [todGreeting, setTodGreeting] = useState('');

  const getTimeSlot = () => {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return 'Morning';
    if (h >= 12 && h < 17) return 'Afternoon';
    if (h >= 17 && h < 21) return 'Evening';
    return 'Late Night';
  };

  const toPlayableQueue = (tracks) =>
    tracks.map((t) => ({
      ...t,
      id: t.id?.startsWith('online-') ? t.id : `online-${t.id}`,
      filePath: 'online',
      type: 'audio',
      isOnline: true,
    }));

  const resolveAndPlayList = async (items, label) => {
    const resolved = await Promise.all(
      items.map((t) =>
        ipc.online.searchYouTube(`${t.artist || ''} ${t.title}`.trim(), 1).then((r) => r?.[0]).catch(() => null)
      )
    );
    const valid = toPlayableQueue(resolved.filter(Boolean));
    if (!valid.length) {
      toast.error(`Could not find playable streams for ${label}`);
      return false;
    }
    playMedia(valid[0], valid, 0);
    toast.success(`Playing ${label} (${valid.length} tracks)`);
    return true;
  };

  // Auto-EQ & RJ trigger when enabled and track changes
  useEffect(() => {
    if (!aiActive || !currentMedia?.id) return;
    if (settings.aiAutoEq) {
      handleAutoTuneEq(true);
    }
    if (settings.aiRjMode) {
      handleSpeakRj(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMedia?.id, settings.aiAutoEq, settings.aiRjMode, aiActive]);

  const handleAiMixSubmit = async (e) => {
    e.preventDefault();
    if (!aiPrompt.trim() || !aiActive || aiMixLoading) return;
    setAiMixLoading(true);
    try {
      const mix = await generateAiPlaylist(settings.geminiApiKey, settings.geminiModel, aiPrompt.trim());
      if (await resolveAndPlayList(mix.tracks, mix.title)) setAiPrompt('');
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
      const counts = {};
      for (const item of [...library, ...favorites]) {
        if (item.artist && item.artist !== 'Local Media') {
          counts[item.artist] = (counts[item.artist] || 0) + 1;
        }
      }
      const topArtists = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a]) => a);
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

  const handleAnalyzeCurrent = async () => {
    if (!currentMedia || !aiActive || insightLoading) return;
    setInsightLoading(true);
    try {
      const data = await generateTrackInsights(settings.geminiApiKey, settings.geminiModel, currentMedia);
      setInsight(data);
    } catch (err) {
      toast.error(err.message || 'Could not analyze track');
    } finally {
      setInsightLoading(false);
    }
  };

  // Feature 1: Broken lyrics / scene finder
  const handleFindFromMemory = async (e) => {
    e.preventDefault();
    if (!clue.trim() || !aiActive || clueLoading) return;
    setClueLoading(true);
    setClueResult(null);
    try {
      const found = await findSongFromMemory(settings.geminiApiKey, settings.geminiModel, clue.trim());
      setClueResult(found);
      const yt = await ipc.online.searchYouTube(found.searchQuery || `${found.title} ${found.artist}`, 1);
      if (yt?.length) {
        const q = toPlayableQueue(yt);
        playMedia(q[0], q, 0);
        toast.success(`Found & playing: ${found.title}`);
      } else {
        toast.warning(`Identified "${found.title}", but no YouTube stream found`);
      }
    } catch (err) {
      toast.error(err.message || 'Could not identify song');
    } finally {
      setClueLoading(false);
    }
  };

  // Feature 2: Cross-language same-vibe switcher
  const handleCrossLanguage = async (lang) => {
    if (!currentMedia || !aiActive || crossLangLoading) return;
    setCrossLangLoading(lang);
    try {
      const tracks = await findSameVibeCrossLanguage(settings.geminiApiKey, settings.geminiModel, currentMedia, lang);
      await resolveAndPlayList(tracks, `${lang} Same-Vibe Mix`);
    } catch (err) {
      toast.error(err.message || 'Cross-language match failed');
    } finally {
      setCrossLangLoading(null);
    }
  };

  // Feature 3: AI Smart Sound Engineer
  const handleAutoTuneEq = async (silent = false) => {
    if (!currentMedia || !aiActive || eqLoading) return;
    setEqLoading(true);
    try {
      const rec = await recommendAutoEq(settings.geminiApiKey, settings.geminiModel, currentMedia);
      if (rec?.presetId) setEqPreset(rec.presetId);
      if (typeof rec?.dolbyAtmos === 'boolean') setDolbyAtmos(rec.dolbyAtmos);
      if (rec?.atmosMode) setAtmosMode(rec.atmosMode);
      setEqNote(rec.reason || `Applied ${rec.presetId}`);
      if (!silent) toast.success(`Auto-tuned EQ: ${rec.presetId}`);
    } catch (err) {
      if (!silent) toast.error(err.message || 'Auto-EQ failed');
    } finally {
      setEqLoading(false);
    }
  };

  // Feature 4: AI Personal RJ Mode
  const handleSpeakRj = async (silent = false) => {
    if (!currentMedia || !aiActive || rjLoading) return;
    setRjLoading(true);
    try {
      const res = await generateRjIntro(settings.geminiApiKey, settings.geminiModel, currentMedia);
      if (res?.line) {
        setRjLine(res.line);
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(res.line);
          utter.lang = 'en-IN';
          utter.rate = 1.02;
          window.speechSynthesis.speak(utter);
        }
      }
    } catch (err) {
      if (!silent) toast.error(err.message || 'RJ intro failed');
    } finally {
      setRjLoading(false);
    }
  };

  // Feature 5: AI Sleep & Focus Routine
  const handleStartRoutine = async (customPrompt) => {
    const p = (customPrompt || routinePrompt).trim();
    if (!p || !aiActive || routineLoading) return;
    setRoutineLoading(true);
    try {
      const routine = await buildRoutineMix(settings.geminiApiKey, settings.geminiModel, p);
      const mins = Math.max(5, Math.min(120, Number(routine.durationMinutes) || 20));
      const played = await resolveAndPlayList(routine.tracks || [], routine.title || 'AI Routine');
      if (played) {
        setSleepTimer(mins);
        toast.info(`Sleep timer set for ${mins} minutes`);
        setRoutinePrompt('');
      }
    } catch (err) {
      toast.error(err.message || 'Could not start routine');
    } finally {
      setRoutineLoading(false);
    }
  };

  // Feature 6: Dual-Mood Fusion Mix
  const handleDualMoodFusion = async (e) => {
    e.preventDefault();
    if (!moodA.trim() || !moodB.trim() || !aiActive || fusionLoading) return;
    setFusionLoading(true);
    try {
      const mix = await generateDualMoodMix(settings.geminiApiKey, settings.geminiModel, moodA.trim(), moodB.trim());
      await resolveAndPlayList(mix.tracks, mix.title);
    } catch (err) {
      toast.error(err.message || 'Fusion mix failed');
    } finally {
      setFusionLoading(false);
    }
  };

  // Feature 7: Local Library Cleaner
  const handleCleanLibrary = async () => {
    const localItems = library.filter((m) => !m.isOnline && !String(m.id).startsWith('online-'));
    if (!localItems.length) {
      toast.info('No local files found to clean');
      return;
    }
    setCleanLoading(true);
    setCleanedCount(null);
    try {
      const cleaned = await cleanLibraryMetadata(settings.geminiApiKey, settings.geminiModel, localItems);
      let updated = 0;
      for (const c of cleaned) {
        if (c.id && c.title) {
          await ipc.media.update(c.id, { title: c.title, artist: c.artist || 'Unknown Artist' });
          updated++;
        }
      }
      await reload();
      setCleanedCount(updated);
      toast.success(`Cleaned ${updated} local track titles`);
    } catch (err) {
      toast.error(err.message || 'Library cleanup failed');
    } finally {
      setCleanLoading(false);
    }
  };

  // Feature 8: Time-of-Day Smart DJ
  const handleTimeOfDayDj = async () => {
    if (!aiActive || todLoading) return;
    const slot = getTimeSlot();
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setTodLoading(true);
    try {
      const mix = await generateTimeOfDayMix(settings.geminiApiKey, settings.geminiModel, slot, timeStr);
      if (mix.greeting) setTodGreeting(mix.greeting);
      await resolveAndPlayList(mix.tracks, mix.title);
    } catch (err) {
      toast.error(err.message || 'Time-of-Day DJ failed');
    } finally {
      setTodLoading(false);
    }
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-orange-300">
            <Sparkles size={12} /> Gemini AI Studio
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white">AI Features</h1>
          <p className="text-xs text-slate-400">
            Smart mixes, broken-lyrics finder, cross-language vibe matching, Auto-EQ, RJ mode & routines.
          </p>
        </div>

        <span
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border self-start sm:self-center ${
            aiActive
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-white/5 border-white/10 text-slate-400'
          }`}
        >
          {aiActive ? 'Gemini AI Active' : 'API Key Required'}
        </span>
      </div>

      {/* API Key Gate Banner */}
      {!aiActive && (
        <div className="rounded-3xl border border-orange-400/25 bg-orange-500/[0.06] backdrop-blur-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/15 border border-orange-400/30 flex items-center justify-center flex-shrink-0">
              <Lock size={18} className="text-orange-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Unlock All Gemini AI Features</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Add your free Gemini API key in Settings to activate every AI tool below.
              </p>
            </div>
          </div>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-600 text-white text-xs font-extrabold flex-shrink-0"
          >
            Open Settings <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {/* Grid of AI Features */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. AI "Gaana Yaad Nahi?" Finder */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-orange-300">
            <Search size={15} /> Gaana Yaad Nahi? (Memory Finder)
          </div>
          <p className="text-xs text-slate-400">
            Describe broken lyrics, a movie scene, or a memory — Gemini identifies & plays the exact song.
          </p>
          <form onSubmit={handleFindFromMemory} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={clue}
              onChange={(e) => setClue(e.target.value)}
              disabled={!aiActive}
              placeholder="e.g. barish aur train wala purana romantic gana..."
              className="flex-1 px-4 py-3 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-orange-400/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!aiActive || clueLoading || !clue.trim()}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-600 text-white text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {clueLoading ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} fill="currentColor" />}
              {clueLoading ? 'Finding...' : 'Find & Play'}
            </button>
          </form>
          {clueResult && (
            <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 text-xs space-y-1">
              <p className="font-bold text-white">{clueResult.title} — <span className="text-orange-300">{clueResult.artist}</span></p>
              <p className="text-[11px] text-slate-400">{clueResult.reason}</p>
            </div>
          )}
        </section>

        {/* 2. Same-Vibe Cross-Language Switcher */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-300">
            <Globe2 size={15} /> Same Vibe, New Language
          </div>
          <p className="text-xs text-slate-400">
            {currentMedia
              ? `Match the vibe of "${currentMedia.title}" in another language:`
              : 'Play any song first to switch its vibe into another language.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {CROSS_LANGS.map((lang) => (
              <button
                key={lang}
                disabled={!aiActive || !currentMedia || Boolean(crossLangLoading)}
                onClick={() => handleCrossLanguage(lang)}
                className="px-4 py-2 rounded-2xl bg-white/[0.05] hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/40 text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-45 transition-all"
              >
                {crossLangLoading === lang && <Loader2 size={12} className="animate-spin" />}
                {lang}
              </button>
            ))}
          </div>
        </section>

        {/* 3. AI Smart Sound Engineer (Auto-EQ) */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
              <Sliders size={15} /> AI Smart Sound Engineer
            </span>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.aiAutoEq)}
                disabled={!aiActive}
                onChange={(e) => updateSetting('aiAutoEq', e.target.checked)}
                className="w-4 h-4 accent-emerald-400"
              />
              <span>Auto on Track</span>
            </label>
          </div>
          <p className="text-xs text-slate-400">
            Automatically tunes your 5-band Equalizer & Dolby Atmos based on the playing song&apos;s genre & mood.
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleAutoTuneEq(false)}
              disabled={!aiActive || !currentMedia || eqLoading}
              className="px-5 py-2.5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-2 disabled:opacity-45"
            >
              {eqLoading ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
              Auto-Tune Current Song
            </button>
          </div>
          {eqNote && <p className="text-[11px] text-slate-300 bg-black/25 rounded-xl px-3 py-2 border border-white/10">{eqNote}</p>}
        </section>

        {/* 4. AI Personal RJ / FM Mode */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-300">
              <Volume2 size={15} /> AI Personal RJ Mode
            </span>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.aiRjMode)}
                disabled={!aiActive}
                onChange={(e) => updateSetting('aiRjMode', e.target.checked)}
                className="w-4 h-4 accent-rose-400"
              />
              <span>Auto Intro</span>
            </label>
          </div>
          <p className="text-xs text-slate-400">
            Turns your player into a personal radio station with natural Hinglish/English RJ song intros.
          </p>
          <button
            onClick={() => handleSpeakRj(false)}
            disabled={!aiActive || !currentMedia || rjLoading}
            className="px-5 py-2.5 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-2 disabled:opacity-45"
          >
            {rjLoading ? <Loader2 size={14} className="animate-spin" /> : <Radio size={14} />}
            Speak RJ Intro Now
          </button>
          {rjLine && <p className="text-[11px] italic text-slate-300 bg-black/25 rounded-xl px-3 py-2 border border-white/10">&ldquo;{rjLine}&rdquo;</p>}
        </section>

        {/* 5. AI Sleep & Focus Routine */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-indigo-300">
            <Moon size={15} /> AI Study & Sleep Routine
          </div>
          <p className="text-xs text-slate-400">
            Plays a custom routine mix and automatically sets your Sleep Timer.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleStartRoutine();
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={routinePrompt}
              onChange={(e) => setRoutinePrompt(e.target.value)}
              disabled={!aiActive}
              placeholder="e.g. 25 min calm Hindi acoustic sleep mix..."
              className="flex-1 px-4 py-3 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-400/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!aiActive || routineLoading || !routinePrompt.trim()}
              className="px-5 py-3 rounded-2xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/30 text-indigo-200 text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {routineLoading ? <Loader2 size={14} className="animate-spin" /> : <Moon size={14} />}
              Start
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {['15 min deep focus instrumental', '30 min calm sleep Hindi songs'].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={!aiActive || routineLoading}
                onClick={() => handleStartRoutine(preset)}
                className="px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[11px] text-slate-300 disabled:opacity-45"
              >
                {preset}
              </button>
            ))}
          </div>
        </section>

        {/* 6. AI Smart Mix Generator */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-xs font-black uppercase tracking-wider text-emerald-300">
            <Wand2 size={15} /> AI Smart Mix Generator
          </div>
          <p className="text-xs text-slate-400">
            Describe any mood, occasion, or artist vibe and Gemini will build a playable YouTube queue.
          </p>
          <form onSubmit={handleAiMixSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              disabled={!aiActive}
              placeholder="e.g. Late night romantic Hindi & Bhojpuri mix..."
              className="flex-1 px-4 py-3 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!aiActive || aiMixLoading || !aiPrompt.trim()}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {aiMixLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
              {aiMixLoading ? 'Building...' : 'Create & Play'}
            </button>
          </form>
        </section>

        {/* 7. AI Music Recap */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-300">
              <Sparkles size={15} /> AI Music Recap
            </span>
            {recap?.topVibe && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-cyan-300">
                {recap.topVibe}
              </span>
            )}
          </div>

          {recap ? (
            <div className="space-y-3">
              <h3 className="text-lg font-black text-white">{recap.persona}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{recap.summary}</p>
              <button
                onClick={handlePlayRecapMix}
                disabled={aiMixLoading}
                className="w-full py-2.5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2"
              >
                {aiMixLoading ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} fill="currentColor" />}
                Play My AI Recap Mix
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Analyze your library ({library.length} tracks) and history ({history.length} plays) for your personalized music persona.
              </p>
              <button
                onClick={handleGenerateRecap}
                disabled={!aiActive || recapLoading}
                className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500/25 to-cyan-500/25 hover:from-emerald-500/35 hover:to-cyan-500/35 border border-emerald-500/30 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {recapLoading ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                {recapLoading ? 'Generating Recap...' : 'Generate AI Recap'}
              </button>
            </div>
          )}
        </section>

        {/* 8. Voice Assistant & Track Insights */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-orange-300">
              <Mic size={15} /> Voice & Track Insights
            </span>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.autoQueueSimilar)}
                  onChange={(e) => updateSetting('autoQueueSimilar', e.target.checked)}
                  className="w-3.5 h-3.5 accent-rose-400"
                />
                <span>Auto-Queue</span>
              </label>
              <VoiceControl />
            </div>
          </div>

          {currentMedia ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-black/30 border border-white/10 p-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{currentMedia.title}</p>
                  <p className="text-[11px] text-slate-400 truncate">{currentMedia.artist || 'Unknown'}</p>
                </div>
                <button
                  onClick={handleAnalyzeCurrent}
                  disabled={!aiActive || insightLoading}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-200 text-[11px] font-bold flex-shrink-0 disabled:opacity-50"
                >
                  {insightLoading ? 'Analyzing...' : 'Analyze'}
                </button>
              </div>
              {insight && (
                <div className="rounded-2xl bg-black/25 border border-white/10 p-3.5 space-y-2 text-xs">
                  <div className="flex gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">{insight.mood}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[10px] font-bold">{insight.genre}</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">{insight.story}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
              <Disc3 size={14} /> Play any song to analyze its mood, genre, and story.
            </div>
          )}
        </section>
        {/* 9. AI Dual-Mood Fusion Mix */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-fuchsia-300">
            <Layers size={15} /> Dual-Mood Fusion Mix
          </div>
          <p className="text-xs text-slate-400">
            Blend two completely different vibes 50/50 into one smooth playlist.
          </p>
          <form onSubmit={handleDualMoodFusion} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={moodA}
                onChange={(e) => setMoodA(e.target.value)}
                disabled={!aiActive}
                placeholder="Mood 1 (e.g. Romantic Hindi)"
                className="px-4 py-2.5 rounded-2xl bg-black/35 border border-white/10 text-xs text-white placeholder-slate-500 outline-none focus:border-fuchsia-400/50 disabled:opacity-50"
              />
              <input
                type="text"
                value={moodB}
                onChange={(e) => setMoodB(e.target.value)}
                disabled={!aiActive}
                placeholder="Mood 2 (e.g. Bhojpuri Party)"
                className="px-4 py-2.5 rounded-2xl bg-black/35 border border-white/10 text-xs text-white placeholder-slate-500 outline-none focus:border-fuchsia-400/50 disabled:opacity-50"
              />
            </div>
            <button
              type="submit"
              disabled={!aiActive || fusionLoading || !moodA.trim() || !moodB.trim()}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-500/30 to-orange-500/30 hover:from-fuchsia-500/40 hover:to-orange-500/40 border border-fuchsia-400/30 text-white text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {fusionLoading ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} fill="currentColor" />}
              {fusionLoading ? 'Blending Vibes...' : 'Blend & Play'}
            </button>
          </form>
        </section>

        {/* 10. AI Local Library Cleaner */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
            <FolderCheck size={15} /> AI Local Library Cleaner
          </div>
          <p className="text-xs text-slate-400">
            Automatically fix messy PC filenames (e.g. <span className="font-mono text-slate-300">song_01_(128k).mp3</span>) into clean Title &amp; Artist tags.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCleanLibrary}
              disabled={!aiActive || cleanLoading}
              className="px-5 py-2.5 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 text-xs font-extrabold flex items-center gap-2 disabled:opacity-50"
            >
              {cleanLoading ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
              {cleanLoading ? 'Cleaning...' : 'Clean Local Titles'}
            </button>
            {cleanedCount !== null && (
              <span className="text-xs font-bold text-emerald-300">
                Updated {cleanedCount} tracks
              </span>
            )}
          </div>
        </section>
        {/* 11. Time-of-Day Smart DJ */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-yellow-300">
              <Sun size={15} /> Time-of-Day Smart DJ
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-yellow-500/15 border border-yellow-400/30 text-[10px] font-bold text-yellow-200">
              {getTimeSlot()}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Automatically curates a fresh playlist matching the current time of day ({getTimeSlot()}).
          </p>
          <button
            type="button"
            onClick={handleTimeOfDayDj}
            disabled={!aiActive || todLoading}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-yellow-400/25 to-orange-500/25 hover:from-yellow-400/35 hover:to-orange-500/35 border border-yellow-400/30 text-yellow-100 text-xs font-extrabold flex items-center gap-2 disabled:opacity-50"
          >
            {todLoading ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} fill="currentColor" />}
            {todLoading ? 'Curating...' : `Play ${getTimeSlot()} Vibe`}
          </button>
          {todGreeting && (
            <p className="text-[11px] italic text-slate-300 bg-black/25 rounded-xl px-3 py-2 border border-white/10">
              &ldquo;{todGreeting}&rdquo;
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
