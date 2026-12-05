import { useState } from 'react';
import { ListMusic, Plus, Play, Trash2, Sparkles, Wand2, Loader2, ListPlus, X, Search, Music } from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useSettings } from '../hooks/useSettings.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { ipc } from '../utils/ipc.js';
import { isGeminiEnabled, generateAiPlaylist } from '../utils/gemini.js';

export default function Playlists() {
  const { playlists, library, createPlaylist, deletePlaylist, addToPlaylist, removeFromPlaylist, reload } = useLibrary();
  const { playMedia } = usePlayer();
  const { settings } = useSettings();
  const toast = useToast();
  const aiActive = isGeminiEnabled(settings);

  const [newName, setNewName] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [managePlaylistId, setManagePlaylistId] = useState(null);
  const [songSearch, setSongSearch] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createPlaylist(newName.trim());
    setNewName('');
    toast.success('Playlist created');
  };

  const handleAiBuildPlaylist = async (e) => {
    e.preventDefault();
    if (!aiPrompt.trim() || !aiActive || aiLoading) return;
    setAiLoading(true);
    try {
      const mix = await generateAiPlaylist(settings.geminiApiKey, settings.geminiModel, aiPrompt.trim());
      const resolved = await Promise.all(
        mix.tracks.map((t) => ipc.online.searchYouTube(`${t.artist} ${t.title}`, 1).then((r) => r?.[0]).catch(() => null))
      );
      const valid = resolved.filter(Boolean).map((t) => ({
        ...t,
        id: `online-${t.id}`,
        filePath: 'online',
        type: 'audio',
        isOnline: true,
        dateAdded: new Date(),
      }));
      if (!valid.length) {
        toast.error('Could not resolve tracks for this AI playlist');
        return;
      }
      await ipc.media.addMany(valid);
      const created = await createPlaylist(mix.title, `${mix.vibe} · Built by Gemini AI`);
      if (created?.id) {
        for (const t of valid) {
          await ipc.playlist.addMedia(created.id, t.id);
        }
      }
      await reload();
      setAiPrompt('');
      toast.success(`Created AI Playlist "${mix.title}" (${valid.length} tracks)`);
    } catch (err) {
      toast.error(err.message || 'AI Playlist failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handlePlayPlaylist = (pl) => {
    const tracks = (pl.mediaIds || [])
      .map((id) => library.find((m) => m.id === id))
      .filter(Boolean);
    if (!tracks.length) {
      toast.info('This playlist has no tracks yet');
      return;
    }
    playMedia(tracks[0], tracks, 0);
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-widest text-emerald-400">Collections</span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">Playlists</h1>
          <p className="text-xs text-slate-400 mt-1">{playlists.length} saved playlists</p>
        </div>

        <form onSubmit={handleCreate} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="px-4 py-2.5 rounded-2xl bg-black/30 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/50"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
          >
            <Plus size={14} /> Create
          </button>
        </form>
      </div>

      {aiActive && (
        <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/[0.04] backdrop-blur-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
            <Sparkles size={14} /> Gemini AI Playlist Builder
          </div>
          <form onSubmit={handleAiBuildPlaylist} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="e.g. Road trip Hindi acoustic songs, late night cyber-pop..."
              className="flex-1 px-4 py-3 rounded-2xl bg-black/35 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-400/50"
            />
            <button
              type="submit"
              disabled={aiLoading || !aiPrompt.trim()}
              className="px-5 py-3 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
              {aiLoading ? 'Generating...' : 'Build AI Playlist'}
            </button>
          </form>
        </div>
      )}

      {playlists.length === 0 ? (
        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] py-16 text-center space-y-2">
          <ListMusic size={28} className="text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">No playlists yet</p>
          <p className="text-xs text-slate-400">Create a playlist above to organize your favorite tracks.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => handlePlayPlaylist(pl)}
              className="group rounded-2xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/20 p-5 flex items-center justify-between gap-4 cursor-pointer transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/25 border border-white/10 flex items-center justify-center flex-shrink-0">
                  <ListMusic size={20} className="text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">{pl.name}</h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {(pl.mediaIds || []).length} tracks {pl.description ? `· ${pl.description}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => { setManagePlaylistId(pl.id); setSongSearch(''); }}
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Add / Manage Songs"
                >
                  <ListPlus size={14} />
                </button>
                <button
                  onClick={() => handlePlayPlaylist(pl)}
                  className="p-2.5 rounded-xl bg-emerald-400 text-slate-950 hover:opacity-90 transition-opacity"
                  title="Play Playlist"
                >
                  <Play size={14} fill="currentColor" />
                </button>
                <button
                  onClick={() => {
                    deletePlaylist(pl.id);
                    toast.info('Playlist deleted');
                  }}
                  className="p-2.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  title="Delete Playlist"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(() => {
        const activePl = managePlaylistId ? playlists.find((p) => p.id === managePlaylistId) : null;
        if (!activePl) return null;
        const inPlIds = new Set(activePl.mediaIds || []);
        const currentTracks = (activePl.mediaIds || []).map((id) => library.find((m) => m.id === id)).filter(Boolean);
        const q = songSearch.trim().toLowerCase();
        const availableTracks = library.filter((m) => {
          if (m.type !== 'audio' || inPlIds.has(m.id)) return false;
          if (!q) return true;
          return (
            (m.title || '').toLowerCase().includes(q) ||
            (m.artist || '').toLowerCase().includes(q) ||
            (m.album || '').toLowerCase().includes(q)
          );
        });

        return (
          <div
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setManagePlaylistId(null)}
          >
            <div
              className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-3xl border border-white/15 bg-slate-950/95 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-white">{activePl.name}</h2>
                  <p className="text-xs text-slate-400">{currentTracks.length} songs in playlist · Add songs manually from your library</p>
                </div>
                <button
                  onClick={() => setManagePlaylistId(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5 flex-1">
                {currentTracks.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-black uppercase tracking-wider text-emerald-400">In This Playlist ({currentTracks.length})</p>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {currentTracks.map((t, i) => (
                        <div key={t.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/5">
                          <div className="min-w-0 flex items-center gap-2.5 cursor-pointer" onClick={() => playMedia(t, currentTracks, i)}>
                            <Music size={14} className="text-emerald-400 flex-shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{t.title}</p>
                              <p className="text-[11px] text-slate-400 truncate">{t.artist || 'Unknown'}</p>
                            </div>
                          </div>
                          <button
                            onClick={async () => {
                              await removeFromPlaylist(activePl.id, t.id);
                              toast.info(`Removed "${t.title}"`);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                            title="Remove from playlist"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] font-black uppercase tracking-wider text-cyan-400">Add Songs from Library</p>
                    <div className="relative flex-1 max-w-xs">
                      <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={songSearch}
                        onChange={(e) => setSongSearch(e.target.value)}
                        placeholder="Search library songs..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400/50"
                      />
                    </div>
                  </div>

                  {availableTracks.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">No more matching songs in your library to add.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {availableTracks.slice(0, 60).map((t) => (
                        <div key={t.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{t.title}</p>
                            <p className="text-[11px] text-slate-400 truncate">{t.artist || 'Unknown'}</p>
                          </div>
                          <button
                            onClick={async () => {
                              await addToPlaylist(activePl.id, t.id);
                              toast.success(`Added "${t.title}" to ${activePl.name}`);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-400/20 hover:bg-emerald-400/30 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold flex items-center gap-1 flex-shrink-0"
                          >
                            <Plus size={12} /> Add
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
