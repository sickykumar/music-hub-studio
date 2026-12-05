const formatTime = (s) => {
  if (!s || !Number.isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
};

export default function ProgressBar({ currentTime = 0, duration = 0, onSeek }) {
  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div className="w-full px-4 sm:px-6 pt-3 pb-1 select-none">
      <div className="flex items-center gap-3">
        <span className="w-9 text-right text-[11px] font-mono font-semibold text-zinc-400 tabular-nums">
          {formatTime(currentTime)}
        </span>

        <div className="group relative h-1.5 flex-1 hover:h-2 transition-all rounded-full bg-white/[0.08] cursor-pointer overflow-visible">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-500 relative transition-[width] duration-100 shadow-[0_0_14px_rgba(244,63,94,0.6)]"
            style={{ width: `${pct}%` }}
          >
            <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_12px_rgba(251,113,133,0.95)] opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            value={currentTime || 0}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Seek track"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        <span className="w-9 text-[11px] font-mono font-semibold text-zinc-500 tabular-nums">
          {formatTime(duration)}
        </span>
      </div>
    </div>
  );
}
