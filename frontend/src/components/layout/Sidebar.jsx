import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Home as HomeIcon, Globe, FolderOpen, ListMusic,
  Heart, History, Settings, ChevronLeft, ChevronRight, Sparkles, Tv,
} from 'lucide-react';
import { useLibrary } from '../../hooks/useLibrary.jsx';
import { useTheme, Theme3DIcon } from '../theme-customizer/index.js';

const NAV_SECTIONS = [
  {
    title: 'Discover',
    items: [
      { to: '/home', icon: HomeIcon, label: 'Home' },
      { to: '/online-hub', icon: Globe, label: 'YouTube' },
      { to: '/videos', icon: Tv, label: 'Video Songs' },
      { to: '/library', icon: FolderOpen, label: 'Library', countKey: 'library' },
    ],
  },
  {
    title: 'Collections',
    items: [
      { to: '/playlists', icon: ListMusic, label: 'Playlists', countKey: 'playlists' },
      { to: '/favorites', icon: Heart, label: 'Favorites', countKey: 'favorites' },
      { to: '/history', icon: History, label: 'History', countKey: 'history' },
      { to: '/ai-features', icon: Sparkles, label: 'AI Features' },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
];

export default function Sidebar({ collapsed, onToggle }) {
  const { dbStatus, library, playlists, favorites, history } = useLibrary();
  const { activeTheme, prefs } = useTheme();
  const animate3d = prefs.motionMode === '3d';

  const counts = {
    library: library.length,
    playlists: playlists.length,
    favorites: favorites.length,
    history: history.length,
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 80 : 254 }}
      transition={{ type: 'spring', stiffness: 360, damping: 34 }}
      className="relative flex flex-col h-full flex-shrink-0 border-r backdrop-blur-md select-none overflow-hidden transition-colors duration-300"
      style={{
        background: 'color-mix(in srgb, var(--os-bg-void, #060913) 46%, transparent)',
        borderColor: 'var(--os-border-subtle, rgba(255,255,255,0.08))',
      }}
    >
      {/* Theme-synced ambient glow orbs */}
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full opacity-35 blur-[95px]"
        style={{ background: 'var(--os-accent-1)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full opacity-25 blur-[100px]"
        style={{ background: 'var(--os-accent-2)' }}
      />

      {/* Brand Header with Mini 3D Theme Icon + Collapse Toggle */}
      <div className={`relative flex items-center px-3 pt-3.5 pb-3 border-b ${collapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'}`}
        style={{ borderColor: 'var(--os-border-subtle)' }}
      >
        <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? 'justify-center' : ''}`}>
          <Theme3DIcon
            accent1={prefs.customAccent || activeTheme.preview.accent1}
            accent2={activeTheme.preview.accent2}
            accent3={activeTheme.preview.accent3}
            shape={activeTheme.shape}
            size={collapsed ? 34 : 36}
            animate3d={animate3d}
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="font-display text-sm font-black truncate leading-tight" style={{ color: 'var(--os-text-primary)' }}>
                Music Hub
              </p>
              <p className="text-[10px] font-semibold truncate" style={{ color: 'var(--os-text-muted)' }}>
                {activeTheme.name}
              </p>
            </div>
          )}
        </div>

        <motion.button
          id="sidebar-toggle"
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={onToggle}
          className="p-2 rounded-xl glass-pill cursor-pointer flex-shrink-0"
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </motion.button>
      </div>

      {/* Navigation */}
      <nav className="relative flex-1 overflow-y-auto px-3 py-3 space-y-5 scrollbar-none">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1.5">
            {!collapsed && (
              <p
                className="px-3 text-[10px] font-black uppercase tracking-widest"
                style={{ color: 'var(--os-text-muted)' }}
              >
                {section.title}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map(({ to, icon: Icon, label, countKey }) => {
                const count = countKey ? counts[countKey] : 0;
                return (
                  <NavLink
                    key={to}
                    to={to}
                    id={`nav-${label.toLowerCase()}`}
                    title={collapsed ? label : undefined}
                    className={`group relative flex items-center gap-3 px-2.5 py-2 rounded-[14px] text-[13px] font-bold transition-colors duration-200 ${collapsed ? 'justify-center' : ''}`}
                    style={({ isActive }) => ({
                      color: isActive ? 'var(--os-text-primary)' : 'var(--os-text-secondary)',
                    })}
                  >
                    {({ isActive }) => (
                      <>
                        {/* Liquid Sliding Active Background Pill */}
                        {isActive && (
                          <motion.span
                            layoutId="sidebar-active-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-[14px] pointer-events-none"
                            style={{
                              background: 'var(--os-pill-active-bg)',
                              border: '1px solid var(--os-pill-active-border)',
                              boxShadow: 'var(--os-pill-active-shadow)',
                            }}
                          />
                        )}

                        {/* Active Left Glow Bar */}
                        {isActive && (
                          <motion.span
                            layoutId="nav-active-bar"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute left-0 top-2.5 bottom-2.5 w-[3.5px] rounded-r-full pointer-events-none"
                            style={{
                              background: 'var(--os-accent-1)',
                              boxShadow: '0 0 14px var(--os-accent-1)',
                            }}
                          />
                        )}

                        {/* 3D Icon Badge */}
                        <motion.span
                          whileHover={{ scale: 1.12, rotate: isActive ? 0 : -4 }}
                          className="relative z-10 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px] transition-all"
                          style={
                            isActive
                              ? {
                                  background: 'linear-gradient(135deg, var(--os-accent-1), var(--os-accent-2))',
                                  color: '#ffffff',
                                  boxShadow: '0 8px 20px -5px var(--os-accent-1)',
                                }
                              : {
                                  background: 'var(--os-surface-pill)',
                                  border: '1px solid var(--os-border-subtle)',
                                  color: 'var(--os-text-secondary)',
                                }
                          }
                        >
                          <Icon size={15} />
                        </motion.span>

                        {!collapsed && (
                          <span className="relative z-10 truncate flex-1">{label}</span>
                        )}

                        {!collapsed && count > 0 && (
                          <span
                            className="relative z-10 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border"
                            style={
                              isActive
                                ? {
                                    background: 'rgba(255,255,255,0.16)',
                                    borderColor: 'rgba(255,255,255,0.28)',
                                    color: 'var(--os-text-primary)',
                                  }
                                : {
                                    background: 'var(--os-surface-pill)',
                                    borderColor: 'var(--os-border-subtle)',
                                    color: 'var(--os-text-muted)',
                                  }
                            }
                          >
                            {count}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Engine Status Card */}
      <div
        className="relative m-3 rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2"
        style={{
          background: 'var(--os-surface-glass)',
          borderColor: 'var(--os-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
            {dbStatus.connected && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            )}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dbStatus.connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          </span>
          {!collapsed && (
            <span className="text-[11px] font-bold truncate" style={{ color: 'var(--os-text-secondary)' }}>
              Engine Ready · <span style={{ color: 'var(--os-text-primary)' }}>{library.length}</span>
            </span>
          )}
        </div>
      </div>
    </motion.aside>
  );
}
