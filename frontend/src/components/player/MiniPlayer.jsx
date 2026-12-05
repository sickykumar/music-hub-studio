import { motion } from 'framer-motion';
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
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 60, opacity: 0 }}
      className="relative z-40 mx-3 sm:mx-5 mb-3 sm:mb-4 rounded-[26px] border border-white/[0.1] backdrop-blur-3xl transition-colors duration-300"
      style={{
        background: 'color-mix(in srgb, var(--bg-card) 92%, transparent)',
        boxShadow: '0 24px 70px -10px rgba(0,0,0,0.85), 0 0 50px -20px color-mix(in srgb, var(--accent) 45%, transparent)',
      }}
    >
      {/* Top rim light */}
      <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-orange-200/50 to-transparent" />

      <ProgressBar
        currentTime={currentTime}
        duration={duration}
        onSeek={(sec) => duration > 0 && seekTo(sec / duration)}
      />

      <div className="flex flex-wrap sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center justify-between gap-3 px-4 sm:px-6 pb-3.5 pt-1.5">
        {/* Track Info */}
        <div
          onClick={() => setShowNowPlaying(true)}
          className="flex items-center gap-3.5 min-w-0 cursor-pointer group flex-1 sm:flex-initial"
        >
          <div className="relative h-12 w-12 rounded-[14px] overflow-hidden ring-1 ring-white/15 bg-zinc-900 flex-shrink-0 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.8)]">
            {currentMedia.thumbnail && !imgError ? (
              <img
                src={currentMedia.thumbnail}
                alt=""
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <ThreeDArtwork id={currentMedia.id} title={currentMedia.title} isCompact />
            )}
            {isPlaying && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/55">
                <EqualizerBars isPlaying={true} bars={3} />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <p className="text-[13px] sm:text-sm font-bold text-white truncate group-hover:text-orange-200 transition-colors">
              {currentMedia.title}
            </p>
            <p className="text-[12px] text-zinc-500 truncate">
              {currentMedia.artist || 'Unknown Artist'}
            </p>
          </div>
        </div>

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
        <div className="flex items-center justify-end gap-1 sm:gap-2">
          <button
            onClick={() => toggleFavorite(currentMedia.id)}
            title="Favorite"
            className="p-2 rounded-full hover:bg-white/10 text-zinc-400 hover:text-rose-400 transition-colors"
          >
            <Heart
              size={16}
              className={currentMedia.favorite ? 'text-rose-400' : ''}
              fill={currentMedia.favorite ? 'currentColor' : 'none'}
            />
          </button>

          <div className="relative">
            <button
              onClick={() => setShowEq((v) => !v)}
              title="Equalizer Presets"
              className={`p-2 rounded-full transition-colors ${showEq ? 'bg-orange-500/20 text-orange-300' : 'text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
            >
              <Sliders size={16} />
            </button>

            {showEq && (
              <div className="absolute bottom-14 right-0 z-50 w-60 rounded-[22px] border border-white/[0.12] bg-[#0d0a15]/95 p-3 shadow-[0_30px_70px_-10px_rgba(0,0,0,0.95)] backdrop-blur-3xl space-y-1">
                <p className="px-2 pb-2 text-xs font-bold text-zinc-400 border-b border-white/10">
                  Sound presets
                </p>
                <div className="max-h-48 overflow-y-auto space-y-1 pt-1">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => {
                        setEqPreset(preset.id);
                        setShowEq(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${preset.id === activePresetId
                          ? 'bg-gradient-to-r from-orange-500/25 to-rose-500/10 text-orange-200 ring-1 ring-inset ring-orange-300/25'
                          : 'text-zinc-300 hover:bg-white/[0.07]'
                        }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="hidden md:block">
            <VolumeControl
              volume={volume}
              muted={isMuted}
              onMute={toggleMute}
              onVolumeChange={changeVolume}
            />
          </div>

          <button
            onClick={() => setShowNowPlaying(true)}
            title="Expand Player"
            className="p-2 rounded-full bg-white/[0.06] hover:bg-gradient-to-br hover:from-orange-400 hover:to-rose-500 border border-white/10 text-zinc-200 hover:text-white transition-all"
          >
            <ChevronUp size={16} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
