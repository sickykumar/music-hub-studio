import { motion } from "framer-motion";
import clsx from "clsx";

export default function PremiumToggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = "md",
  className = "",
}) {
  const sizes = {
    sm: { track: "w-11 h-6", thumb: "w-5 h-5", move: "translate-x-5" },
    md: { track: "w-14 h-8", thumb: "w-6 h-6", move: "translate-x-6" },
    lg: { track: "w-16 h-9", thumb: "w-7 h-7", move: "translate-x-7" },
  };

  const s = sizes[size];

  return (
    <div className={clsx("flex items-center justify-between gap-5", className)}>
      <div className="min-w-0 flex-1">
        {label && <h4 className="text-sm font-bold tracking-tight text-white">{label}</h4>}
        {description && <p className="mt-1 text-xs leading-relaxed text-zinc-400">{description}</p>}
      </div>

      <motion.button
        whileTap={{ scale: 0.94 }}
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
        className={clsx(
          "relative rounded-full transition-all duration-300 ring-1 ring-inset",
          s.track,
          checked
            ? "bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-500 ring-white/25 shadow-[0_0_26px_-2px_rgba(244,63,94,.65)]"
            : "bg-black/40 ring-white/[0.12] shadow-[inset_0_2px_6px_rgba(0,0,0,.5)]",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className={clsx(
            "absolute left-1 top-1 rounded-full shadow-[0_3px_10px_rgba(0,0,0,.5)]",
            checked ? "bg-white" : "bg-zinc-300",
            s.thumb,
            checked && s.move
          )}
        />
      </motion.button>
    </div>
  );
}
