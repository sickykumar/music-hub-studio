import React, { useId } from 'react';
import { motion } from 'framer-motion';

export function Theme3DIcon({
  accent1 = '#3b82f6',
  accent2 = '#6366f1',
  accent3 = '#22d3ee',
  shape = 'cube',
  size = 52,
  animate3d = true,
}) {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      className="relative flex flex-col items-center justify-center shrink-0 select-none"
      style={{ width: size, height: size + 8, perspective: 600 }}
      aria-hidden="true"
    >
      <motion.div
        animate={animate3d ? { scale: [0.92, 1.12, 0.92], opacity: [0.45, 0.8, 0.45] } : {}}
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1 w-4/5 h-4/5 rounded-full blur-lg pointer-events-none"
        style={{ background: `radial-gradient(circle, ${accent1}cc 0%, ${accent2}66 60%, transparent 100%)` }}
      />

      <motion.div
        animate={
          animate3d
            ? {
                y: [0, -5, 0],
                rotateY: [-10, 12, -10],
                rotateX: [4, -6, 4],
              }
            : {}
        }
        whileHover={{ scale: 1.15, rotateY: 24, rotateX: -12, y: -6 }}
        transition={{
          y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
          rotateY: { duration: 4.8, repeat: Infinity, ease: 'easeInOut' },
          rotateX: { duration: 4.2, repeat: Infinity, ease: 'easeInOut' },
          scale: { type: 'spring', stiffness: 320, damping: 18 },
        }}
        style={{ width: size, height: size, transformStyle: 'preserve-3d' }}
        className="relative z-10"
      >
        <svg viewBox="0 0 64 64" fill="none" className="w-full h-full drop-shadow-[0_10px_16px_rgba(0,0,0,0.45)]">
          <defs>
            <linearGradient id={`top-${uid}`} x1="12" y1="6" x2="52" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
              <stop offset="35%" stopColor={accent3} />
              <stop offset="100%" stopColor={accent1} />
            </linearGradient>
            <linearGradient id={`left-${uid}`} x1="10" y1="18" x2="32" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={accent1} />
              <stop offset="100%" stopColor="#090d1f" />
            </linearGradient>
            <linearGradient id={`right-${uid}`} x1="54" y1="18" x2="32" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={accent2} />
              <stop offset="100%" stopColor="#070a18" />
            </linearGradient>
            <radialGradient id={`sphere-${uid}`} cx="32%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="28%" stopColor={accent3} />
              <stop offset="68%" stopColor={accent1} />
              <stop offset="100%" stopColor="#080c1c" />
            </radialGradient>
          </defs>

          {shape === 'sphere' ? (
            <>
              <ellipse cx="32" cy="34" rx="26" ry="9" transform="rotate(-18 32 34)" stroke={accent3} strokeWidth="2.4" strokeOpacity="0.85" />
              <circle cx="32" cy="32" r="18" fill={`url(#sphere-${uid})`} stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
              <ellipse cx="25" cy="23" rx="6" ry="3.2" transform="rotate(-25 25 23)" fill="rgba(255,255,255,0.68)" />
            </>
          ) : shape === 'crystal' ? (
            <>
              <polygon points="32,6 54,24 32,34 10,24" fill={`url(#top-${uid})`} stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
              <polygon points="10,24 32,34 32,58" fill={`url(#left-${uid})`} stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" />
              <polygon points="54,24 32,34 32,58" fill={`url(#right-${uid})`} stroke="rgba(255,255,255,0.25)" strokeWidth="0.8" />
              <polygon points="32,6 42,24 32,34 22,24" fill="rgba(255,255,255,0.28)" />
            </>
          ) : shape === 'prism' ? (
            <>
              <polygon points="32,8 54,48 32,56" fill={`url(#right-${uid})`} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
              <polygon points="32,8 10,48 32,56" fill={`url(#left-${uid})`} stroke="rgba(255,255,255,0.5)" strokeWidth="1" />
              <polygon points="32,8 40,48 32,56 24,48" fill={`url(#top-${uid})`} opacity="0.65" />
              <line x1="32" y1="8" x2="32" y2="56" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.2" />
            </>
          ) : shape === 'torus' ? (
            <>
              <circle cx="32" cy="32" r="19" stroke={`url(#top-${uid})`} strokeWidth="8" />
              <circle cx="32" cy="32" r="19" stroke="rgba(255,255,255,0.38)" strokeWidth="1.2" />
              <circle cx="32" cy="32" r="7.5" fill={`url(#sphere-${uid})`} />
            </>
          ) : (
            <>
              <path d="M32 7L54 19.5V44.5L32 57L10 44.5V19.5L32 7Z" fill={`url(#right-${uid})`} stroke="rgba(255,255,255,0.38)" strokeWidth="1.1" />
              <path d="M32 7L54 19.5L32 32L10 19.5L32 7Z" fill={`url(#top-${uid})`} />
              <path d="M10 19.5L32 32V57L10 44.5V19.5Z" fill={`url(#left-${uid})`} />
              <path d="M32 21L41 26V36L32 41L23 36V26L32 21Z" fill="rgba(7,11,24,0.72)" stroke={accent3} strokeWidth="1.6" />
              <circle cx="32" cy="31" r="3.4" fill="#ffffff" />
            </>
          )}
        </svg>
      </motion.div>

      <motion.div
        animate={animate3d ? { scaleX: [0.85, 1.05, 0.85], opacity: [0.35, 0.6, 0.35] } : {}}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="w-8 h-1.5 rounded-full blur-[3px] -mt-0.5 pointer-events-none"
        style={{ background: accent1 }}
      />
    </div>
  );
}
