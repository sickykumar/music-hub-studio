import { motion } from 'framer-motion';

export default function EqualizerBars({ isPlaying = true, bars = 4 }) {
  return (
    <div className="flex items-end gap-[3px] h-4" aria-hidden="true">
      {Array.from({ length: bars }).map((_, i) => (
        <motion.span
          key={i}
          className="w-[3px] h-full rounded-full origin-bottom bg-gradient-to-t from-orange-400 via-rose-400 to-fuchsia-300 shadow-[0_0_8px_rgba(251,113,133,0.7)]"
          initial={{ scaleY: 0.25 }}
          animate={
            isPlaying
              ? {
                scaleY: [0.25, 1, 0.45, 0.85, 0.3, 0.25],
                transition: {
                  duration: 0.9,
                  repeat: Infinity,
                  delay: i * 0.14,
                  ease: 'easeInOut',
                },
              }
              : { scaleY: 0.25 }
          }
        />
      ))}
    </div>
  );
}
