import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Home as HomeIcon, Globe, FolderOpen, ListMusic,
  Heart, History, Settings, ChevronLeft, ChevronRight, Sparkles, Tv
} from 'lucide-react';
import { useLibrary } from '../../hooks/useLibrary.jsx';

const NAV_SECTIONS = [
  {
    title: 'Discover',
    items: [
      { to: '/home', icon: HomeIcon, label: 'Home' },
      { to: '/online-hub', icon: Globe, label: 'YouTube' },
      { to: '/videos', icon: Tv, label: 'Video Songs' },
      { to: '/library', icon: FolderOpen, label: 'Library' },
    ],
  },
  {
    title: 'Collections',
    items: [
      { to: '/playlists', icon: ListMusic, label: 'Playlists' },
      { to: '/favorites', icon: Heart, label: 'Favorites' },
      { to: '/history', icon: History, label: 'History' },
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
  const { dbStatus, library } = useLibrary();

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 244 }}
      transition={{ type: 'spring', stiffness: 360, damping: 34 }}
      className="relative flex flex-col h-full flex-shrink-0 border-r border-white/[0.06] backdrop-blur-2xl select-none overflow-hidden transition-colors duration-300"
      style={{ background: 'var(--bg-secondary)' }}
    >
      {/* Ambient ember glow */}
      <div
        className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full opacity-25 blur-[90px]"
        style={{ background: 'radial-gradient(circle,#fb7a3c,#e8337a 60%,transparent 75%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 -left-10 h-64 w-64 rounded-full opacity-[0.14] blur-[100px]"
        style={{ background: 'radial-gradient(circle,#8b5cf6,transparent 70%)' }}
      />

      {/* Compact Collapse Control */}
      <div className={`relative flex items-center px-3.5 pt-3 pb-1 ${collapsed ? 'justify-center' : 'justify-end'}`}>
        <button
          id="sidebar-toggle"
          onClick={onToggle}
          className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-400 hover:text-white transition-colors"
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="relative flex-1 overflow-y-auto px-3 pt-1 pb-3 space-y-5 scrollbar-none">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1.5">
            {!collapsed && (
              <p className="px-3 text-xs font-semibold text-zinc-600">
                {section.title}
              </p>
            )}
            <div className="space-y-1">
              {section.items.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  id={`nav-${label.toLowerCase()}`}
                  title={collapsed ? label : undefined}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 px-3 py-2.5 rounded-[14px] text-[13px] font-bold transition-all duration-200 ${collapsed ? 'justify-center' : ''
                    } ${isActive
                      ? 'text-white'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                    }`
                  }
                  style={({ isActive }) =>
                    isActive
                      ? {
                          background: 'linear-gradient(90deg, color-mix(in srgb, var(--accent) 24%, transparent), transparent)',
                          boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--accent) 35%, transparent)',
                        }
                      : undefined
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="nav-active-bar"
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full"
                          style={{
                            background: 'var(--accent)',
                            boxShadow: '0 0 14px var(--accent)',
                          }}
                        />
                      )}
                      <span
                        className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-[10px] transition-all ${isActive
                            ? 'text-white'
                            : 'bg-white/[0.04] text-zinc-400 group-hover:bg-white/[0.09] group-hover:text-white'
                          }`}
                        style={
                          isActive
                            ? {
                                background: 'var(--accent)',
                                boxShadow: '0 6px 18px -4px color-mix(in srgb, var(--accent) 75%, transparent)',
                              }
                            : undefined
                        }
                      >
                        <Icon size={16} />
                      </span>
                      {!collapsed && <span className="truncate">{label}</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer status */}
      <div className="relative m-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
            {dbStatus.connected && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            )}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dbStatus.connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          </span>
          {!collapsed && (
            <span className="text-xs font-semibold text-zinc-400 truncate">
              Local Engine · <span className="text-white">{library.length}</span>
            </span>
          )}
        </div>
      </div>
    </motion.aside>
  );
}
