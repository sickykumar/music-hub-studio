import { motion, AnimatePresence } from 'framer-motion';
import { ChevronUp, Heart, Sliders } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePlayer, REPEAT_NONE } from '../../hooks/usePlayer.jsx';
import { useLibrary } from '../../hooks/useLibrary.jsx';
import EqualizerBars from './EqualizerBars.jsx';
import ThreeDArtwork from './ThreeDArtwork.jsx';
import ProgressBar from './ProgressBar.jsx';
import PlaybackControls from './PlaybackControls.jsx';
import VolumeControl from './VolumeControl.jsx';

export default function MiniPlayer() {
  const {
    currentMedia, isPlaying, currentTime, duration,
    volume, isMuted, shuffle, repeat,
    togglePlay, playNext, playPrev, seekTo,
    changeVolume, toggleMute, toggleShuffle, cycleRepeat,
    setShowNowPlaying, activePresetId, presets, setEqPreset,
  } = usePlayer();
  const { toggleFavorite } = useLibrary();

  const [imgError, setImgError] = useState(false);
  const [showEq, setShowEq] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [currentMedia?.id]);

  if (!currentMedia) return null;

  return (
    <motion.div
      initial={{ y: 80, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 80, opacity: 0, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="relative z-40 mx-3 sm:mx-5 mb-3 sm:mb-4 rounded-[28px] border backdrop-blur-xl transition-colors duration-300"
      style={{
        background: 'color-mix(in srgb, var(--os-bg-void, #060913) 58%, transparent)',
        borderColor: 'var(--os-border-glow, var(--os-border-subtle))',
        boxShadow: '0 24px 70px -12px rgba(2,6,23,0.72), 0 0 42px -18px var(--os-accent-1)',
      }}
    >
      {/* Luminous animated top rim light */}
      <motion.div
        animate={isPlaying ? { opacity: [0.45, 0.95, 0.45] } : { opacity: 0.45 }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] rounded-full"
        style={{
          background: 'linear-gradient(90deg, transparent, var(--os-accent-1), var(--os-accent-3), var(--os-accent-2), transparent)',
        }}
      />

      <ProgressBar
        currentTime={currentTime}
        duration={duration}
        onSeek={(sec) => duration > 0 && seekTo(sec / duration)}
      />

      <div className="flex flex-wrap sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center justify-between gap-3 px-4 sm:px-6 pb-3.5 pt-1.5">
        {/* Track Info with Spinning Glow Disc Artwork */}
        <motion.div
          whileHover={{ x: 2 }}
          onClick={() => setShowNowPlaying(true)}
          className="flex items-center gap-3.5 min-w-0 cursor-pointer group flex-1 sm:flex-initial"
        >
          <div className="relative h-13 w-13 shrink-0 flex items-center justify-center">
            {isPlaying && (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                className="absolute -inset-1 rounded-full opacity-75 blur-[2px] pointer-events-none"
                style={{
                  background: 'conic-gradient(from 0deg, var(--os-accent-1), var(--os-accent-3), var(--os-accent-2), var(--os-accent-1))',
                }}
              />
            )}
            <div
              className={`relative h-12 w-12 rounded-full overflow-hidden ring-2 ring-white/25 bg-slate-900 flex-shrink-0 shadow-xl ${
                isPlaying ? 'animate-rotate-vinyl' : ''
              }`}
            >
              {currentMedia.thumbnail && !imgError ? (
                <img
                  src={currentMedia.thumbnail}
                  alt=""
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover brightness-110"
                />
              ) : (
                <ThreeDArtwork id={currentMedia.id} title={currentMedia.title} isCompact />
              )}
              {isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                  <EqualizerBars isPlaying={true} bars={3} />
                </div>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <p
              className="text-[13px] sm:text-sm font-black truncate transition-opacity group-hover:opacity-90"
              style={{ color: 'var(--os-text-primary)' }}
            >
              {currentMedia.title}
            </p>
            <p className="text-[11px] font-semibold truncate" style={{ color: 'var(--os-text-muted)' }}>
              {currentMedia.artist || 'Unknown Artist'}
            </p>
          </div>
        </motion.div>

        {/* Transport Controls */}
        <PlaybackControls
          playing={isPlaying}
          shuffle={shuffle}
          repeat={repeat !== REPEAT_NONE}
          onPlayPause={togglePlay}
          onPrevious={playPrev}
          onNext={playNext}
          onShuffle={toggleShuffle}
          onRepeat={cycleRepeat}
        />

        {/* Right Utilities */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2">
          <motion.button
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.88 }}
            onClick={() => toggleFavorite(currentMedia.id)}
            title="Favorite"
            className="w-9 h-9 rounded-full glass-pill flex items-center justify-center cursor-pointer transition-colors"
            style={{ color: currentMedia.favorite ? '#f43f5e' : 'var(--os-text-secondary)' }}
          >
            <Heart
              size={16}
              fill={currentMedia.favorite ? 'currentColor' : 'none'}
            />
          </motion.button>

          <div className="relative">
            <motion.button
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setShowEq((v) => !v)}
              title="Equalizer Presets"
              className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-all ${
                showEq ? 'sidebar-active-pill' : 'glass-pill opacity-85 hover:opacity-100'
              }`}
            >
              <Sliders size={16} style={{ color: showEq ? 'var(--os-accent-1)' : undefined }} />
            </motion.button>

            <AnimatePresence>
              {showEq && (
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.18 }}
                  className="absolute bottom-14 right-0 z-50 w-60 rounded-[22px] border p-3 shadow-[0_30px_70px_-10px_rgba(0,0,0,0.85)] backdrop-blur-2xl space-y-1"
                  style={{
                    background: 'var(--os-surface-glass-2)',
                    borderColor: 'var(--os-border-glow, var(--os-border-subtle))',
                  }}
                >
                  <p
                    className="px-2 pb-2 text-xs font-bold border-b"
                    style={{ color: 'var(--os-text-muted)', borderColor: 'var(--os-border-subtle)' }}
                  >
                    Sound Presets
                  </p>
                  <div className="max-h-48 overflow-y-auto space-y-1 pt-1">
                    {presets.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => {
                          setEqPreset(preset.id);
                          setShowEq(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
                          preset.id === activePresetId ? 'sidebar-active-pill' : 'hover:bg-white/[0.07]'
                        }`}
                        style={{ color: 'var(--os-text-primary)' }}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="hidden md:block">
            <VolumeControl
              volume={volume}
              muted={isMuted}
              onMute={toggleMute}
              onVolumeChange={changeVolume}
            />
          </div>

          <motion.button
            whileHover={{ scale: 1.12, y: -2 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setShowNowPlaying(true)}
            title="Expand Player"
            className="w-9 h-9 rounded-full text-white flex items-center justify-center shadow-lg cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))',
              boxShadow: '0 8px 20px -6px var(--os-accent-1)',
            }}
          >
            <ChevronUp size={17} />
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
