import { useState, useMemo } from 'react';
import { Upload, FolderOpen, Play, Trash2, Music, Video, Search, Sparkles } from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { formatDuration } from '../utils/formatters.js';

export default function Library() {
  const { library, importFiles, importFolder, deleteMedia } = useLibrary();
  const { playMedia, currentMedia } = usePlayer();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'audio' | 'video'

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return library.filter((item) => {
      if (filter === 'downloaded' && !item.isDownloaded) return false;
      if ((filter === 'audio' || filter === 'video') && item.type !== filter) return false;
      if (!q) return true;
      return (
        item.title?.toLowerCase().includes(q) ||
        item.artist?.toLowerCase().includes(q) ||
        item.album?.toLowerCase().includes(q)
      );
    });
  }, [library, search, filter]);

  const handleAddFiles = async () => {
    try {
      const added = await importFiles();
      if (added?.length) toast.success(`Added ${added.length} file(s)`);
    } catch {
      toast.error('Failed to add files');
    }
  };

  const handleAddFolder = async () => {
    try {
      const added = await importFolder();
      if (added?.length) toast.success(`Imported ${added.length} track(s) from folder`);
      else toast.info('No supported audio/video files found in folder');
    } catch {
      toast.error('Failed to scan folder');
    }
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-widest text-emerald-400">PC & Saved Media</span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">Local Library</h1>
          <p className="text-xs text-slate-400 mt-1">{library.length} tracks saved locally</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            id="import-files-btn"
            onClick={handleAddFiles}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold shadow-lg shadow-emerald-500/20 hover:opacity-95 active:scale-95 transition-all"
          >
            <Upload size={14} /> Add Files
          </button>
          <button
            id="import-folder-btn"
            onClick={handleAddFolder}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-bold active:scale-95 transition-all"
          >
            <FolderOpen size={14} /> Add Folder
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter your library..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/50"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-2xl border border-white/10">
            {[['all', 'All'], ['audio', 'Audio'], ['video', 'Video'], ['downloaded', 'Downloaded']].map(([k, label]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  filter === k ? 'bg-white text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {filtered.length > 0 && (
            <button
              onClick={() => playMedia(filtered[0], filtered, 0)}
              className="px-4 py-2 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5"
            >
              <Play size={13} fill="currentColor" /> Play All
            </button>
          )}
        </div>
      </div>

      {/* Track List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] py-16 px-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
            <Sparkles size={24} className="text-emerald-400" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Your library is empty</h3>
            <p className="text-xs text-slate-400 mt-1">Click Add Files or Add Folder above to import music from your PC.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((item, idx) => {
            const active = currentMedia?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => playMedia(item, filtered, idx)}
                className={`group flex items-center gap-3.5 p-3 rounded-2xl border cursor-pointer transition-all ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/30'
                    : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06] hover:border-white/15'
                }`}
              >
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center flex-shrink-0">
                  {item.thumbnail ? (
                    <img src={item.thumbnail} alt="" className="w-full h-full object-cover" />
                  ) : item.type === 'video' ? (
                    <Video size={18} className="text-cyan-400" />
                  ) : (
                    <Music size={18} className="text-emerald-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className={`text-xs sm:text-sm font-bold truncate ${active ? 'text-emerald-300' : 'text-white'}`}>
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {item.artist || 'Local Media'} · {item.format?.toUpperCase() || item.type}
                    {item.isDownloaded ? ' · Offline' : ''}
                  </p>
                </div>

                <span className="text-[11px] font-mono text-slate-500">
                  {item.duration ? formatDuration(item.duration) : ''}
                </span>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteMedia(item.id);
                    toast.info('Removed from library');
                  }}
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-all"
                  title="Remove"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
