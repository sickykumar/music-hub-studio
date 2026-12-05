import { motion } from "framer-motion";
import { forwardRef } from "react";
import clsx from "clsx";

const variants = {
  default: "bg-white/[0.035] border-white/[0.08]",

  elevated:
    "bg-gradient-to-b from-white/[0.075] to-white/[0.02] border-white/[0.1] shadow-[0_24px_70px_-18px_rgba(0,0,0,.85)]",

  accent:
    "bg-gradient-to-br from-orange-500/[0.16] via-rose-500/[0.06] to-transparent border-orange-400/25",

  outline: "bg-transparent border-white/[0.14]",
};

const radius = {
  sm: "rounded-xl",
  md: "rounded-2xl",
  lg: "rounded-[28px]",
  xl: "rounded-[36px]",
};

const padding = {
  none: "",
  sm: "p-4",
  md: "p-6",
  lg: "p-8",
};

const blur = {
  none: "",
  sm: "backdrop-blur-md",
  md: "backdrop-blur-xl",
  lg: "backdrop-blur-3xl",
};

const hoverAnimation = {
  rest: { y: 0, scale: 1 },
  hover: { y: -3, scale: 1.006 },
};

const transition = { type: "spring", stiffness: 280, damping: 24 };

const GlassCard = forwardRef(
  (
    {
      children,
      className,
      variant = "default",
      radiusSize = "lg",
      paddingSize = "md",
      blurSize = "lg",
      hover = true,
      glow = false,
      bordered = true,
      animated = true,
      onClick,
      ...props
    },
    ref
  ) => {
    const Component = animated ? motion.div : "div";

    return (
      <Component
        ref={ref}
        onClick={onClick}
        initial="rest"
        whileHover={hover ? "hover" : undefined}
        variants={hoverAnimation}
        transition={transition}
        className={clsx(
          "group relative overflow-hidden",
          bordered && "border",
          variants[variant],
          radius[radiusSize],
          padding[paddingSize],
          blur[blurSize],
          "transition-[border-color,background-color,box-shadow] duration-300",
          "hover:border-white/[0.18]",
          className
        )}
        {...props}
      >
        {/* Ember glow */}
        {glow && (
          <motion.div
            animate={{ opacity: [0.28, 0.5, 0.28], scale: [1, 1.12, 1] }}
            transition={{ repeat: Infinity, duration: 5, ease: "easeInOut" }}
            className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full blur-[100px]"
            style={{
              background:
                "radial-gradient(circle, #fb7a3c 0%, #f43f7a 55%, transparent 75%)",
            }}
          />
        )}

        {/* Fine grain */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 0.6px, transparent 0)",
            backgroundSize: "10px 10px",
          }}
        />

        {/* Top rim light */}
        <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-orange-200/40 to-transparent" />

        {/* Hover accent edge */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ boxShadow: "inset 0 0 0 1px var(--accent)" }}
        />

        {/* Content */}
        <div className="relative z-10">{children}</div>
      </Component>
    );
  }
);

GlassCard.displayName = "GlassCard";

export default GlassCard;
