import { motion } from 'framer-motion';
import { Shuffle, SkipBack, Play, Pause, SkipForward, Repeat } from 'lucide-react';

export default function PlaybackControls({
  playing,
  shuffle,
  repeat,
  onPlayPause,
  onPrevious,
  onNext,
  onShuffle,
  onRepeat,
}) {
  const iconBtn =
    'flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 transition-all hover:bg-white/10 hover:text-white active:scale-90';
  const on = '!text-orange-300 !bg-orange-500/15 shadow-[0_0_16px_-2px_rgba(251,146,60,0.55)]';

  return (
    <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
      <button
        onClick={onShuffle}
        title="Shuffle"
        className={`${iconBtn} hidden sm:flex ${shuffle ? on : ''}`}
      >
        <Shuffle size={15} />
      </button>

      <button onClick={onPrevious} title="Previous" className={iconBtn}>
        <SkipBack size={17} fill="currentColor" />
      </button>

      <motion.button
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        onClick={onPlayPause}
        title={playing ? 'Pause' : 'Play'}
        className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-600 text-white shadow-[0_10px_30px_-4px_rgba(244,63,94,0.7),inset_0_1px_0_rgba(255,255,255,0.45)]"
      >
        {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
      </motion.button>

      <button onClick={onNext} title="Next" className={iconBtn}>
        <SkipForward size={17} fill="currentColor" />
      </button>

      <button
        onClick={onRepeat}
        title="Repeat"
        className={`${iconBtn} hidden sm:flex ${repeat ? on : ''}`}
      >
        <Repeat size={15} />
      </button>
    </div>
  );
}
