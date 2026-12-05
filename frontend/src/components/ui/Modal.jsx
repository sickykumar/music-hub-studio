import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, children, size = 'md', className = '' }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    if (open) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const sizes = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Backdrop with ember haze */}
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-lg"
            onClick={onClose}
          />
          <div
            className="pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full opacity-30 blur-[120px]"
            style={{ background: 'radial-gradient(circle,#fb7a3c,#e8337a 60%,transparent 75%)' }}
          />

          {/* Modal Container */}
          <motion.div
            className={`relative w-full ${sizes[size]} rounded-[26px] border shadow-[0_40px_100px_-20px_rgba(0,0,0,.95)] glass-panel-premium overflow-hidden z-10 ${className}`}
            style={{ borderColor: 'var(--glass-border)' }}
            initial={{ scale: 0.94, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 18 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          >
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-orange-400 via-rose-500 to-fuchsia-500" />

            {/* Header */}
            {title && (
              <div className="flex items-center justify-between px-6 py-5 border-b" style={{ borderColor: 'var(--glass-border)' }}>
                <h2 className="text-lg font-black tracking-tight font-brand text-white">{title}</h2>
                <button
                  id="modal-close-btn"
                  onClick={onClose}
                  className="p-2 rounded-xl glass-button text-zinc-400 hover:text-white hover:rotate-90 transition-all duration-300"
                >
                  <X size={16} />
                </button>
              </div>
            )}
            {/* Content */}
            <div className="p-6 overflow-y-auto max-h-[75vh]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
