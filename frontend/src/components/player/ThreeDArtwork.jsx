const getPalette = (str) => {
  let hash = 0;
  for (let i = 0; i < (str || '').length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return {
    c1: `hsl(${h}, 85%, 58%)`,
    c2: `hsl(${(h + 55) % 360}, 80%, 42%)`,
    c3: `hsl(${(h + 300) % 360}, 90%, 66%)`,
    bg: `hsl(${h}, 55%, 9%)`,
  };
};

export default function ThreeDArtwork({ title, id, isCompact = false }) {
  const { c1, c2, c3, bg } = getPalette(title || id || 'music');
  const uid = (id || title || 'art').replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || 'art';

  if (isCompact) {
    return (
      <svg className="w-full h-full select-none" viewBox="0 0 100 100" fill="none">
        <defs>
          <linearGradient id={`c-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#c-${uid})`} />
        <circle cx="50" cy="50" r="36" fill="#0b0710" />
        <circle cx="50" cy="50" r="30" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <circle cx="50" cy="50" r="23" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
        <circle cx="50" cy="50" r="12" fill={`url(#c-${uid})`} />
        <circle cx="50" cy="50" r="3" fill="#0b0710" />
      </svg>
    );
  }

  return (
    <svg className="w-full h-full select-none" viewBox="0 0 200 200" fill="none">
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} stopOpacity="0.55" />
          <stop offset="55%" stopColor={bg} />
          <stop offset="100%" stopColor="#05030a" />
        </linearGradient>
        <linearGradient id={`disc-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c3} />
        </linearGradient>
        <radialGradient id={`sheen-${uid}`} cx="0.3" cy="0.25" r="0.9">
          <stop offset="0%" stopColor="white" stopOpacity="0.28" />
          <stop offset="60%" stopColor="white" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#bg-${uid})`} />
      <circle cx="100" cy="100" r="84" fill="#09060f" />
      {[76, 68, 60, 52].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} stroke="rgba(255,255,255,0.09)" strokeWidth="1" />
      ))}
      <circle cx="100" cy="100" r="84" fill={`url(#sheen-${uid})`} />
      <circle cx="100" cy="100" r="36" fill={`url(#disc-${uid})`} />
      <circle cx="100" cy="100" r="36" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="6" fill="#09060f" />
    </svg>
  );
}
