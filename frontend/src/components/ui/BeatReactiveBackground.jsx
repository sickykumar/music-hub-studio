import { useEffect, useRef } from 'react';

export default function BeatReactiveBackground({ isPlaying, analyser }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = 640;
    canvas.height = 360;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let rafId;
    let phase = 0;
    let smoothBass = 0;
    let smoothMid = 0;
    let smoothTreble = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      let bass = 0;
      let mid = 0;
      let treble = 0;

      if (isPlaying && analyser) {
        const len = analyser.frequencyBinCount;
        const data = new Uint8Array(len);
        analyser.getByteFrequencyData(data);

        const bassEnd = Math.max(4, Math.floor(len * 0.08));
        const midEnd = Math.max(bassEnd + 4, Math.floor(len * 0.35));

        for (let i = 0; i < bassEnd; i++) bass += data[i];
        for (let i = bassEnd; i < midEnd; i++) mid += data[i];
        for (let i = midEnd; i < len; i++) treble += data[i];

        bass = bass / (bassEnd * 255);
        mid = mid / ((midEnd - bassEnd) * 255);
        treble = treble / (Math.max(1, len - midEnd) * 255);
      }

      smoothBass += (bass - smoothBass) * 0.2;
      smoothMid += (mid - smoothMid) * 0.16;
      smoothTreble += (treble - smoothTreble) * 0.16;

      if (!reducedMotion) phase += 0.012 + smoothBass * 0.035;

      // Crisp, vibrant, less-muddy radial color waves spanning top-nav, sidebar & content
      const blobs = [
        {
          x: w * (0.14 + Math.cos(phase) * 0.12),
          y: h * (0.14 + Math.sin(phase * 0.9) * 0.1),
          r: w * (0.36 + smoothBass * 0.2),
          color: `hsla(${(162 + phase * 18) % 360}, 95%, 56%, ${0.32 + smoothBass * 0.38})`,
        },
        {
          x: w * (0.86 + Math.sin(phase * 0.8) * 0.1),
          y: h * (0.18 + Math.cos(phase * 1.1) * 0.1),
          r: w * (0.34 + smoothMid * 0.18),
          color: `hsla(${(215 + phase * 20) % 360}, 95%, 60%, ${0.28 + smoothMid * 0.36})`,
        },
        {
          x: w * (0.48 + Math.sin(phase * 0.6) * 0.16),
          y: h * (0.82 + Math.cos(phase * 0.7) * 0.08),
          r: w * (0.38 + smoothTreble * 0.2),
          color: `hsla(${(290 + phase * 24) % 360}, 92%, 62%, ${0.26 + smoothTreble * 0.34})`,
        },
      ];

      for (const b of blobs) {
        const grad = ctx.createRadialGradient(b.x, b.y, b.r * 0.04, b.x, b.y, b.r);
        grad.addColorStop(0, b.color);
        grad.addColorStop(0.45, b.color.replace(/[\d.]+\)$/, (m) => `${(parseFloat(m) * 0.45).toFixed(2)})`));
        grad.addColorStop(1, 'rgba(5, 7, 12, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      if (!reducedMotion && isPlaying && analyser) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, analyser]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-screen h-screen pointer-events-none z-0 opacity-95"
      style={{ transform: 'translateZ(0)', willChange: isPlaying ? 'contents' : 'auto' }}
    />
  );
}
