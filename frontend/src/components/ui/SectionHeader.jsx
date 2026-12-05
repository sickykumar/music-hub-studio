import { motion } from "framer-motion";
import clsx from "clsx";
import { ChevronRight } from "lucide-react";

export default function SectionHeader({
  title,
  subtitle,
  icon: Icon,
  badge,
  actionText,
  onAction,
  className = "",
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35 }}
      className={clsx("mb-6 flex items-end justify-between gap-4", className)}
    >
      <div className="flex items-center gap-4">
        {Icon && (
          <div className="relative flex h-12 w-12 items-center justify-center rounded-[14px] bg-gradient-to-br from-orange-400/25 to-fuchsia-500/20 text-orange-200 ring-1 ring-inset ring-white/15 shadow-[0_8px_28px_-6px_rgba(244,63,94,.5)]">
            <Icon size={21} />
          </div>
        )}

        <div>
          <div className="flex items-center gap-3">
            <h2 className="font-brand text-2xl font-black tracking-tight text-white">
              {title}
            </h2>

            {badge && (
              <span className="rounded-full bg-gradient-to-r from-orange-400 to-rose-500 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-[0_4px_14px_-4px_rgba(244,63,94,.7)]">
                {badge}
              </span>
            )}
          </div>

          {subtitle && (
            <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
          )}
        </div>
      </div>

      {actionText && (
        <motion.button
          whileHover={{ x: 3 }}
          whileTap={{ scale: 0.96 }}
          onClick={onAction}
          className="group flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] py-2 pl-5 pr-3 text-sm font-semibold text-zinc-300 transition-all duration-300 hover:border-orange-400/60 hover:bg-orange-500/10 hover:text-white"
        >
          {actionText}
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-colors group-hover:bg-orange-400 group-hover:text-slate-950">
            <ChevronRight size={14} />
          </span>
        </motion.button>
      )}
    </motion.div>
  );
}
