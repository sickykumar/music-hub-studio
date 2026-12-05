import { Heart, Play, Shuffle, Music } from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { formatDuration } from '../utils/formatters.js';

export default function Favorites() {
  const { favorites, toggleFavorite } = useLibrary();
  const { playMedia, currentMedia } = usePlayer();

  const handleShuffle = () => {
    if (!favorites.length) return;
    const shuffled = [...favorites].sort(() => Math.random() - 0.5);
    playMedia(shuffled[0], shuffled, 0);
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-widest text-rose-400">Liked Tracks</span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">Favorites</h1>
          <p className="text-xs text-slate-400 mt-1">{favorites.length} liked songs</p>
        </div>

        {favorites.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => playMedia(favorites[0], favorites, 0)}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
            >
              <Play size={14} fill="currentColor" /> Play All
            </button>
            <button
              onClick={handleShuffle}
              className="px-4 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Shuffle size={14} /> Shuffle
            </button>
          </div>
        )}
      </div>

      {favorites.length === 0 ? (
        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] py-16 text-center space-y-2">
          <Heart size={28} className="text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">No favorites yet</p>
          <p className="text-xs text-slate-400">Tap the heart icon on any track to save it here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {favorites.map((item, idx) => {
            const active = currentMedia?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => playMedia(item, favorites, idx)}
                className={`flex items-center gap-3.5 p-3 rounded-2xl border cursor-pointer transition-all ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/30'
                    : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.06]'
                }`}
              >
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center flex-shrink-0">
                  {item.thumbnail ? (
                    <img src={item.thumbnail} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Music size={18} className="text-rose-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-400 truncate">{item.artist || 'Unknown'}</p>
                </div>
                <span className="text-[11px] font-mono text-slate-500">{formatDuration(item.duration)}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(item.id);
                  }}
                  className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/15"
                >
                  <Heart size={15} fill="currentColor" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
