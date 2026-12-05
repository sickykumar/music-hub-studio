import { motion } from "framer-motion";
import clsx from "clsx";

const variants = {
  primary:
    "bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-600 text-white shadow-[0_10px_30px_-6px_rgba(244,63,94,.55),inset_0_1px_0_rgba(255,255,255,.35)] hover:shadow-[0_14px_38px_-6px_rgba(244,63,94,.7),inset_0_1px_0_rgba(255,255,255,.4)]",

  secondary:
    "bg-white/[0.06] border border-white/[0.12] text-white hover:bg-white/[0.11] hover:border-white/25",

  ghost: "bg-transparent text-zinc-300 hover:bg-white/[0.07] hover:text-white",

  danger:
    "bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-[0_10px_28px_-8px_rgba(239,68,68,.6)]",

  success:
    "bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-[0_10px_28px_-8px_rgba(16,185,129,.55)]",
};

const sizes = {
  sm: "h-9 px-4 text-[13px] rounded-xl",
  md: "h-11 px-5 text-sm rounded-[14px]",
  lg: "h-12 px-7 text-base rounded-2xl",
  icon: "h-11 w-11 rounded-[14px]",
};

export default function GlassButton({
  children,
  variant = "primary",
  size = "md",
  leftIcon,
  rightIcon,
  loading = false,
  disabled = false,
  className,
  ...props
}) {
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      disabled={disabled || loading}
      className={clsx(
        "relative inline-flex items-center justify-center gap-2 overflow-hidden",
        "font-bold tracking-tight",
        "transition-[box-shadow,background-color,border-color,color] duration-300",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        "disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && (
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/25 border-t-white" />
      )}
      {!loading && leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </motion.button>
  );
}
