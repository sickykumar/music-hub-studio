import { useState } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";

export default function PremiumSlider({
  label,
  description,
  value,
  min = 0,
  max = 100,
  step = 1,
  suffix = "%",
  showValue = true,
  disabled = false,
  onChange,
  className = "",
}) {
  const [dragging, setDragging] = useState(false);

  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div className={clsx("w-full", className)}>
      {(label || showValue) && (
        <div className="mb-3 flex items-center justify-between">
          <div>
            {label && <h4 className="text-sm font-bold tracking-tight text-white">{label}</h4>}
            {description && <p className="mt-1 text-xs text-zinc-400">{description}</p>}
          </div>

          {showValue && (
            <motion.div
              animate={{ scale: dragging ? 1.12 : 1 }}
              className="rounded-lg bg-gradient-to-br from-orange-400/20 to-fuchsia-500/20 px-3 py-1 font-mono text-xs font-bold tabular-nums text-orange-100 ring-1 ring-inset ring-orange-300/25"
            >
              {value}{suffix}
            </motion.div>
          )}
        </div>
      )}

      <div className="relative flex h-6 items-center">
        <div className="absolute h-2 w-full rounded-full bg-black/45 shadow-[inset_0_1px_4px_rgba(0,0,0,.6)] ring-1 ring-inset ring-white/[0.07]" />

        <motion.div
          className="absolute h-2 rounded-full bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-500 shadow-[0_0_16px_rgba(244,63,94,.55)]"
          animate={{ width: `${percentage}%` }}
        />

        <motion.div
          animate={{ left: `${percentage}%`, scale: dragging ? 1.25 : 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className="absolute -translate-x-1/2 h-5 w-5 rounded-full border-[3px] border-rose-400 bg-white shadow-[0_0_18px_rgba(251,113,133,.8)]"
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onMouseDown={() => setDragging(true)}
          onMouseUp={() => setDragging(false)}
          onTouchStart={() => setDragging(true)}
          onTouchEnd={() => setDragging(false)}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute h-6 w-full cursor-pointer opacity-0 disabled:pointer-events-none"
        />
      </div>
    </div>
  );
}
