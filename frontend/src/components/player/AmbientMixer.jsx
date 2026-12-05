import { useState, useEffect, useRef } from 'react';
import { CloudRain, Flame, Wind, Volume2 } from 'lucide-react';

const SOUNDS = [
  { id: 'rain',      label: 'Rain',      icon: CloudRain, filterFreq: 1400, type: 'bandpass', q: 0.7 },
  { id: 'fireplace', label: 'Fireplace', icon: Flame,     filterFreq: 380,  type: 'lowpass',  q: 1.2 },
  { id: 'wind',      label: 'Wind',      icon: Wind,      filterFreq: 650,  type: 'bandpass', q: 2.2 },
];

export default function AmbientMixer() {
  const [active, setActive] = useState(null); // 'rain' | 'fireplace' | 'wind' | null
  const [level, setLevel] = useState(35);
  const [open, setOpen] = useState(false);

  const ctxRef = useRef(null);
  const gainRef = useRef(null);
  const sourceRef = useRef(null);

  const stopAmbient = () => {
    try { sourceRef.current?.stop(); } catch (_) {}
    sourceRef.current = null;
  };

  useEffect(() => {
    stopAmbient();
    if (!active) return;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!ctxRef.current) ctxRef.current = new AudioCtx();
      const ctx = ctxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // Pink-ish noise for warm natural ambience
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 0.35;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const cfg = SOUNDS.find((s) => s.id === active) || SOUNDS[0];
      const filter = ctx.createBiquadFilter();
      filter.type = cfg.type;
      filter.frequency.value = cfg.filterFreq;
      filter.Q.value = cfg.q;

      const gain = ctx.createGain();
      gain.gain.value = (level / 100) * 0.45;
      gainRef.current = gain;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      sourceRef.current = src;
    } catch (_) {}

    return stopAmbient;
  }, [active]);

  useEffect(() => {
    if (gainRef.current && ctxRef.current) {
      gainRef.current.gain.setTargetAtTime((level / 100) * 0.45, ctxRef.current.currentTime, 0.05);
    }
  }, [level]);

  useEffect(() => () => stopAmbient(), []);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
          active
            ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
            : 'bg-white/[0.05] hover:bg-white/10 border-white/10 text-slate-200'
        }`}
        title="Ambient Background Sound Mixer"
      >
        <CloudRain size={12} />
        <span>{active ? SOUNDS.find((s) => s.id === active)?.label : 'Ambience'}</span>
      </button>

      {open && (
        <div className="absolute bottom-full mb-2 right-0 w-56 rounded-2xl border border-white/10 bg-[#0b101b]/95 backdrop-blur-2xl p-3.5 shadow-2xl z-50 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Ambient Sound Mixer
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {SOUNDS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActive((prev) => (prev === id ? null : id))}
                className={`flex flex-col items-center gap-1 py-2 px-1 rounded-xl border text-[10px] font-bold transition-all ${
                  active === id
                    ? 'bg-sky-500/25 border-sky-400/45 text-sky-200'
                    : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Volume2 size={13} className="text-slate-400" />
            <input
              type="range"
              min={5}
              max={100}
              value={level}
              onChange={(e) => setLevel(Number(e.target.value))}
              className="w-full h-1 accent-sky-400 cursor-pointer"
            />
          </div>
        </div>
      )}
    </div>
  );
}
