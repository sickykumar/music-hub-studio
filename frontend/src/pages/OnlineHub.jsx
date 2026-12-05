import { useState, useEffect, useRef } from 'react';
import { Search, Play, Plus, ListPlus, CheckCircle, Loader2, Sparkles, Radio, Download } from 'lucide-react';
import { ipc } from '../utils/ipc.js';
import { apiCache } from '../utils/apiCache.js';
import { formatDuration } from '../utils/formatters.js';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { useSettings } from '../hooks/useSettings.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { isGeminiEnabled, generateAiUpNext } from '../utils/gemini.js';

const YT_FILTERS = [
  { id: 'all',      label: 'All Trending', query: 'new trending songs' },
  { id: 'hindi',    label: 'Hindi',        query: 'new trending hindi songs' },
  { id: 'english',  label: 'English',      query: 'new trending english pop songs' },
  { id: 'bhojpuri', label: 'Bhojpuri',     query: 'new trending bhojpuri songs' },
  { id: 'magahi',   label: 'Magahi',       query: 'new trending magahi songs' },
  { id: 'khortha',  label: 'Khortha',      query: 'new trending khortha songs' },
];

export default function OnlineHub() {
  const { playMedia, addToQueue, currentMedia } = usePlayer();
  const { library, reload } = useLibrary();
  const { settings } = useSettings();
  const toast = useToast();
  const aiActive = isGeminiEnabled(settings);

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [results, setResults] = useState([]);
  const [defaultTracks, setDefaultTracks] = useState(() => apiCache.peek('yt:filter:all') || []);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [filterPage, setFilterPage] = useState(1);
  const [filterHasMore, setFilterHasMore] = useState(true);
  const observerRef = useRef(null);
  const refillingRef = useRef(false);

  const getYtId = (id) => String(id || '').replace(/^(online-)?youtube-|^download-/, '');

  const dedupeMerge = (prev, next) => {
    const seen = new Set(prev.map((t) => getYtId(t.id)));
    const out = [...prev];
    for (const item of next) {
      const id = getYtId(item.id);
      if (id && !seen.has(id)) {
        seen.add(id);
        out.push(item);
      }
    }
    return out;
  };

  const loadFilterPage = async (filterObj, targetPage = 1) => {
    const cacheKey = `yt:filter:${filterObj.id}`;
    if (targetPage === 1) {
      setLoading(true);
      setFilterHasMore(true);
    } else {
      setLoadingMore(true);
    }
    try {
      let res = await ipc.online.searchYouTube(filterObj.query, targetPage);
      if (targetPage === 1 && (!res || res.length === 0)) {
        const fallbackQ = filterObj.id === 'all' ? 'trending music' : `${filterObj.id} songs`;
        res = await ipc.online.searchYouTube(fallbackQ, 1);
      }
      const list = Array.isArray(res) ? res : [];
      if (!list.length) {
        setFilterHasMore(false);
      } else {
        if (targetPage === 1) {
          apiCache.set(cacheKey, list, 30);
          setDefaultTracks(list);
        } else {
          setDefaultTracks((prev) => dedupeMerge(prev, list));
        }
        if (list.length < 10) setFilterHasMore(false);
      }
      setFilterPage(targetPage);
    } catch {
      if (targetPage === 1) setDefaultTracks([]);
      setFilterHasMore(false);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    const f = YT_FILTERS.find((x) => x.id === activeFilter) || YT_FILTERS[0];
    const cacheKey = `yt:filter:${f.id}`;
    const cached = apiCache.peek(cacheKey);
    setFilterPage(1);
    setFilterHasMore(true);
    if (cached && cached.length > 0) {
      setDefaultTracks(cached);
      return;
    }
    setDefaultTracks([]);
    loadFilterPage(f, 1);
  }, [activeFilter]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setPage(1);
      setHasMore(true);
      return;
    }
    const timer = setTimeout(() => runSearch(q, 1), 450);
    return () => clearTimeout(timer);
  }, [query]);

  const runSearch = async (q, targetPage = 1) => {
    if (targetPage === 1) {
      setLoading(true);
      setHasMore(true);
    } else {
      setLoadingMore(true);
    }
    try {
      const res = await ipc.online.searchYouTube(q, targetPage);
      if (!res?.length) {
        setHasMore(false);
      } else {
        setResults((prev) => (targetPage === 1 ? res : dedupeMerge(prev, res)));
        if (res.length < 12) setHasMore(false);
      }
      setPage(targetPage);
    } catch {
      toast.error('YouTube search failed');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (loading || loadingMore || !hasMore || !results.length) return;
    const obs = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) runSearch(query.trim(), page + 1);
    }, { threshold: 0.4 });
    if (observerRef.current) obs.observe(observerRef.current);
    return () => obs.disconnect();
  }, [loading, loadingMore, hasMore, results.length, page, query]);

  const toMedia = (track) => ({
    id: `online-${track.id}`,
    title: track.title,
    artist: track.artist,
    album: track.album || 'YouTube',
    duration: track.duration,
    filePath: 'online',
    thumbnail: track.thumbnail,
    type: 'audio',
    isOnline: true,
    isOnlinePreview: false,
  });

  const handlePlay = async (track, list, idx) => {
    const queue = list.map(toMedia);
    playMedia(queue[idx], queue, idx);
    toast.info(`Playing: ${track.title}`);

    // YouTube-like auto-queue suggestions in background if enabled & AI active
    if (aiActive && settings.autoQueueSimilar) {
      generateAiUpNext(settings.geminiApiKey, settings.geminiModel, track, [])
        .then(async (sug) => {
          const first = sug?.[0];
          if (!first) return;
          const found = await ipc.online.searchYouTube(`${first.artist} ${first.title}`, 1);
          if (found?.[0]) addToQueue(toMedia(found[0]));
        })
        .catch(() => {});
    }
  };

  const handleAddToLibrary = async (e, track) => {
    e.stopPropagation();
    try {
      await ipc.media.addMany([{ ...toMedia(track), dateAdded: new Date() }]);
      toast.success(`Saved "${track.title}" to Library`);
      reload();
    } catch {
      toast.error('Failed to save track');
    }
  };

  const handleDownload = async (e, track) => {
    e.stopPropagation();
    if (downloadingId) return;
    setDownloadingId(track.id);
    toast.info(`Downloading "${track.title}"...`);
    try {
      const res = await ipc.online.downloadTrack({
        ...track,
        categoryHint: activeFilter !== 'all' ? activeFilter : '',
        searchQuery: query.trim(),
      });
      if (res?.ok) {
        toast.success(`Downloaded "${track.title}" → "${res.category || 'Downloads'}" playlist`);
        reload();
      } else {
        toast.error(res?.error || 'Download failed');
      }
    } catch (err) {
      toast.error(err.message || 'Download failed');
    } finally {
      setDownloadingId(null);
    }
  };

  const downloadedIds = new Set(
    library
      .filter((m) => m.isDownloaded || String(m.id || '').startsWith('download-'))
      .map((m) => getYtId(m.id))
      .filter(Boolean)
  );
  const rawList = query.trim() ? results : defaultTracks;
  const displayList = rawList.filter((t) => !downloadedIds.has(getYtId(t.id)));

  // Automatically fetch fresh songs whenever downloaded songs are removed so every tab stays full
  useEffect(() => {
    if (loading || loadingMore || refillingRef.current) return;
    const isSearching = Boolean(query.trim());
    if (isSearching) {
      if (results.length > 0 && displayList.length < 12 && hasMore && page < 5) {
        refillingRef.current = true;
        runSearch(query.trim(), page + 1).finally(() => { refillingRef.current = false; });
      }
    } else {
      if (defaultTracks.length > 0 && displayList.length < 15 && filterHasMore && filterPage < 5) {
        const f = YT_FILTERS.find((x) => x.id === activeFilter) || YT_FILTERS[0];
        refillingRef.current = true;
        loadFilterPage(f, filterPage + 1).finally(() => { refillingRef.current = false; });
      }
    }
  }, [displayList.length, loading, loadingMore, query, activeFilter, results.length, defaultTracks.length, hasMore, page, filterHasMore, filterPage]);

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-emerald-400">
            <Radio size={12} /> Free YouTube Catalog
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white">YouTube Music</h1>
          <p className="text-xs text-slate-400">
            Search any song, artist, or mix and stream full audio directly.
          </p>
        </div>

        {aiActive && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-bold text-emerald-300 self-start md:self-center">
            <Sparkles size={13} /> AI Auto-Queue Active
          </span>
        )}
      </div>

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) runSearch(query.trim(), 1);
        }}
        className="flex gap-3"
      >
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, albums, or moods..."
            className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/50 transition-colors"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold flex items-center gap-2 hover:opacity-95 active:scale-95 transition-all"
        >
          {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
          <span className="hidden sm:inline">Search</span>
        </button>
      </form>

      {/* Filter Pills */}
      {!query.trim() && (
        <div className="flex flex-wrap items-center gap-2">
          {YT_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFilter(f.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                activeFilter === f.id
                  ? 'bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-600 text-white border-transparent shadow-lg'
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Results List */}
      <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] backdrop-blur-xl p-3 sm:p-5 space-y-2">
        <div className="flex items-center justify-between px-2 pb-2 border-b border-white/[0.06]">
          <h2 className="text-xs font-black uppercase tracking-widest text-slate-400">
            {query.trim() ? `Results for "${query.trim()}"` : 'Recommended YouTube Mix'}
          </h2>
          <span className="text-[11px] text-slate-500">{displayList.length} tracks</span>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 size={28} className="animate-spin text-emerald-400" />
          </div>
        ) : displayList.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500">
            No tracks found. Try another search.
          </div>
        ) : (
          <div className="space-y-1.5">
            {displayList.map((track, idx) => {
              const saved = library.some((m) => m.id === `online-${track.id}`);
              const active = currentMedia?.id === `online-${track.id}`;
              return (
                <div
                  key={`${track.id}-${idx}`}
                  onClick={() => handlePlay(track, displayList, idx)}
                  className={`flex items-center gap-3 sm:gap-4 p-2.5 sm:p-3 rounded-2xl cursor-pointer transition-all ${
                    active
                      ? 'bg-emerald-500/15 border border-emerald-500/30'
                      : 'hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-900 flex-shrink-0">
                    {track.thumbnail && <img src={track.thumbnail} alt="" className="w-full h-full object-cover" />}
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                      <Play size={16} fill="white" className="text-white" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className={`text-xs sm:text-sm font-bold truncate ${active ? 'text-emerald-300' : 'text-white'}`}>
                      {track.title}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">{track.artist}</p>
                  </div>

                  <span className="hidden sm:inline text-xs font-mono text-slate-500">
                    {formatDuration(track.duration)}
                  </span>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={(e) => handleDownload(e, track)}
                      disabled={downloadingId === track.id}
                      className="p-2 rounded-xl bg-white/[0.04] hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-300 transition-colors"
                      title="Download to PC"
                    >
                      {downloadingId === track.id ? <Loader2 size={15} className="animate-spin text-emerald-400" /> : <Download size={15} />}
                    </button>
                    <button
                      onClick={() => {
                        addToQueue(toMedia(track));
                        toast.success('Added to Queue');
                      }}
                      className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                      title="Add to Queue"
                    >
                      <ListPlus size={15} />
                    </button>
                    <button
                      onClick={(e) => !saved && handleAddToLibrary(e, track)}
                      className={`p-2 rounded-xl transition-colors ${
                        saved
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-white/[0.04] hover:bg-white/10 text-slate-400 hover:text-white'
                      }`}
                      title={saved ? 'Saved in Library' : 'Save to Library'}
                    >
                      {saved ? <CheckCircle size={15} /> : <Plus size={15} />}
                    </button>
                  </div>
                </div>
              );
            })}
            {hasMore && query.trim() && (
              <div ref={observerRef} className="py-4 flex justify-center">
                <Loader2 size={20} className="animate-spin text-emerald-400" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
