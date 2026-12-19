import { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';

import TitleBar from './components/layout/TitleBar.jsx';
import Sidebar from './components/layout/Sidebar.jsx';
import MiniPlayer from './components/player/MiniPlayer.jsx';
import NowPlaying from './components/player/NowPlaying.jsx';
import ToastContainer from './components/ui/Toast.jsx';
import DropZone from './components/ui/DropZone.jsx';
import BeatReactiveBackground from './components/ui/BeatReactiveBackground.jsx';

import Home from './pages/Home.jsx';
const OnlineHub = lazy(() => import('./pages/OnlineHub.jsx'));
const VideoSongs = lazy(() => import('./pages/VideoSongs.jsx'));
const Library = lazy(() => import('./pages/Library.jsx'));
const Playlists = lazy(() => import('./pages/Playlists.jsx'));
const Favorites = lazy(() => import('./pages/Favorites.jsx'));
const History = lazy(() => import('./pages/History.jsx'));
const AiFeatures = lazy(() => import('./pages/AiFeatures.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));

import { usePlayer } from './hooks/usePlayer.jsx';
import { useDynamicTheme } from './hooks/useDynamicTheme.jsx';

export default function App() {
  useDynamicTheme();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(window.innerWidth < 960);
  const { currentMedia, playMedia, togglePlay, playNext, playPrev, seekSeconds, volume, changeVolume, toggleMute, showNowPlaying, setShowNowPlaying, activeVideoMedia, setActiveVideoMedia, isPlaying, analyser } = usePlayer();

  // Electron System Tray playback controls
  useEffect(() => {
    if (!window.electronAPI?.onTrayAction) return;
    return window.electronAPI.onTrayAction((action) => {
      if (action === 'toggle-play') togglePlay();
      else if (action === 'next') playNext();
      else if (action === 'prev') playPrev();
    });
  }, [togglePlay, playNext, playPrev]);

  // Open media file when launched from Windows Explorer ("Open with" / Default Player)
  useEffect(() => {
    if (!window.electronAPI?.onOpenExternalFile) return;
    return window.electronAPI.onOpenExternalFile((item) => {
      if (item?.filePath) {
        playMedia(item, [item], 0);
      }
    });
  }, [playMedia]);

  useEffect(() => {
    const handleResize = () => {
      setSidebarCollapsed(window.innerWidth < 960);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Global keyboard shortcuts (Space, Left/Right seek, Up/Down volume, M mute, F fullscreen player)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!currentMedia) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekSeconds(5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekSeconds(-5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        changeVolume(Math.min(200, volume + 5));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        changeVolume(Math.max(0, volume - 5));
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        setShowNowPlaying(!showNowPlaying);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentMedia, togglePlay, seekSeconds, volume, changeVolume, toggleMute, showNowPlaying, setShowNowPlaying]);

  return (
    <DropZone
      className="relative flex flex-col h-screen w-screen overflow-hidden"
      style={{ background: 'var(--os-bg-gradient, var(--bg-primary))', color: 'var(--os-text-primary, var(--text-primary))' }}
    >
      {/* Full-screen beat-reactive ambient color canvas behind Top Nav, Sidebar & every page */}
      <BeatReactiveBackground isPlaying={isPlaying} analyser={analyser} />

      <div className="relative z-10 flex flex-col h-full w-full overflow-hidden">
      <TitleBar />

      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((p) => !p)} />

        <main
          className="flex-1 min-w-0 flex flex-col overflow-hidden relative transition-all duration-300"
          style={{ background: 'transparent' }}
        >
          <div
            className="flex-1 overflow-y-auto overflow-x-hidden"
            style={{ transform: 'translateZ(0)', WebkitOverflowScrolling: 'touch' }}
          >
            <Suspense fallback={null}>
              <Routes>
                <Route path="/" element={<Navigate to="/home" replace />} />
                <Route path="/home" element={<Home />} />
                <Route path="/online-hub" element={<OnlineHub />} />
                <Route path="/videos" element={<VideoSongs />} />
                <Route path="/library" element={<Library />} />
                <Route path="/playlists" element={<Playlists />} />
                <Route path="/favorites" element={<Favorites />} />
                <Route path="/history" element={<History />} />
                <Route path="/ai-features" element={<AiFeatures />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/home" replace />} />
              </Routes>
            </Suspense>
          </div>

          <AnimatePresence>
            {currentMedia && <MiniPlayer />}
          </AnimatePresence>
        </main>
      </div>

      <NowPlaying />
      {activeVideoMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setActiveVideoMedia(null)}
        >
          <div
            className="w-full max-w-5xl rounded-3xl border border-white/15 bg-slate-950 overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3 bg-black/50">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-white truncate">{activeVideoMedia.title}</p>
                <p className="text-[11px] text-slate-400 truncate">{activeVideoMedia.artist || activeVideoMedia.album}</p>
              </div>
              <button
                onClick={() => setActiveVideoMedia(null)}
                className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
              >
                Close
              </button>
            </div>
            <video
              key={activeVideoMedia.filePath}
              src={`${(typeof window !== 'undefined' && window.electronAPI?.backendUrl) || import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000'}/api/local-file?path=${encodeURIComponent(activeVideoMedia.filePath)}`}
              controls
              autoPlay
              className="w-full max-h-[75vh] bg-black"
            />
          </div>
        </div>
      )}
      <ToastContainer />
      </div>
    </DropZone>
  );
}
