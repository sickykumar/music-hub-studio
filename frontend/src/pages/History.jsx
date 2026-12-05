import { History as HistoryIcon, Play, Trash2 } from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary.jsx';
import { usePlayer } from '../hooks/usePlayer.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { formatDuration } from '../utils/formatters.js';

export default function History() {
  const { history, clearHistory } = useLibrary();
  const { playMedia } = usePlayer();
  const toast = useToast();

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 pb-32 max-w-[1560px] mx-auto space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-widest text-cyan-400">Timeline</span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">Listening History</h1>
          <p className="text-xs text-slate-400 mt-1">{history.length} recent plays stored locally</p>
        </div>

        {history.length > 0 && (
          <button
            onClick={() => {
              clearHistory();
              toast.info('History cleared');
            }}
            className="px-4 py-2.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-bold flex items-center gap-1.5 self-start sm:self-center"
          >
            <Trash2 size={14} /> Clear History
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] py-16 text-center space-y-2">
          <HistoryIcon size={28} className="text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">No listening history yet</p>
          <p className="text-xs text-slate-400">Tracks you play will automatically appear here.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {history.map((item) => (
            <div
              key={item.id}
              onClick={() => playMedia({ ...item, id: item.mediaId || item.id }, history, 0)}
              className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.06] cursor-pointer transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/25 flex items-center justify-center flex-shrink-0">
                <Play size={14} className="text-cyan-400 ml-0.5" fill="currentColor" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-bold text-white truncate">{item.title}</p>
                <p className="text-[11px] text-slate-400">
                  {item.playedAt ? new Date(item.playedAt).toLocaleString() : 'Recently played'}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">{formatDuration(item.duration)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
