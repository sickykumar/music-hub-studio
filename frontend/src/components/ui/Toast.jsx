import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Info, AlertTriangle, X } from 'lucide-react';

let toastEmitter = null;

export function useToast() {
  return {
    success: (msg, dur) => toastEmitter?.('success', msg, dur),
    error: (msg, dur) => toastEmitter?.('error', msg, dur),
    info: (msg, dur) => toastEmitter?.('info', msg, dur),
    warning: (msg, dur) => toastEmitter?.('warning', msg, dur),
  };
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    toastEmitter = (type, message, duration = 3500) => {
      const id = Date.now() + Math.random();
      setToasts(prev => [...prev, { id, type, message }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
    };
    return () => { toastEmitter = null; };
  }, []);

  const icons = {
    success: <CheckCircle size={16} className="text-emerald-300" />,
    error: <XCircle size={16} className="text-rose-300" />,
    info: <Info size={16} className="text-orange-300" />,
    warning: <AlertTriangle size={16} className="text-amber-300" />,
  };

  const bars = {
    success: 'from-emerald-300 to-teal-400',
    error: 'from-rose-400 to-red-500',
    info: 'from-orange-400 to-fuchsia-500',
    warning: 'from-amber-300 to-orange-400',
  };

  return (
    <div className="fixed top-14 right-4 z-[9999] flex flex-col gap-2.5 pointer-events-none">
      <AnimatePresence>
        {toasts.map(t => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 60, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 60, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="relative flex items-center gap-3 pl-5 pr-3 py-3 rounded-2xl border border-white/[0.12] bg-[#0d0a14]/90 backdrop-blur-2xl text-[13px] font-semibold text-white pointer-events-auto shadow-[0_20px_50px_-12px_rgba(0,0,0,.9)] min-w-[240px] max-w-[360px] overflow-hidden"
          >
            <span className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${bars[t.type]}`} />
            {icons[t.type]}
            <span className="flex-1 truncate">{t.message}</span>
            <button
              onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
              className="ml-1 rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
            >
              <X size={12} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
