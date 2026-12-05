import { Volume2, VolumeX } from 'lucide-react';

export default function VolumeControl({ volume = 80, muted = false, onMute, onVolumeChange }) {
  const effective = muted ? 0 : Math.min(100, Math.max(0, volume));

  return (
    <div className="flex items-center gap-2.5">
      <button
        onClick={onMute}
        title={muted ? 'Unmute' : 'Mute'}
        className="p-1.5 rounded-lg text-zinc-400 hover:text-orange-300 hover:bg-white/[0.07] transition-colors"
      >
        {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>

      <div className="relative w-24 h-1.5 rounded-full bg-black/50 ring-1 ring-inset ring-white/[0.07] group">
        <div
          className="h-full rounded-full bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-500 transition-[width] duration-75 shadow-[0_0_10px_rgba(244,63,94,0.5)]"
          style={{ width: `${effective}%` }}
        />
        <span
          className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_rgba(251,113,133,0.9)] opacity-0 transition-opacity group-hover:opacity-100"
          style={{ left: `${effective}%` }}
        />
        <input
          type="range"
          min={0}
          max={100}
          value={effective}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          aria-label="Volume"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
