import axios from 'axios';

// Local backend URL: Electron preload injects dynamic localhost port, fallback to localhost:5000
const getBackendUrl = () =>
  (typeof window !== 'undefined' && window.electronAPI?.backendUrl) ||
  import.meta.env.VITE_BACKEND_URL ||
  'http://localhost:5000';

const apiCall = async (method, endpoint, data = null) => {
  try {
    const config = {
      method,
      url: `${getBackendUrl()}${endpoint}`,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      }
    };
    if (data) {
      if (method.toLowerCase() === 'get') {
        config.params = data;
      } else {
        config.data = data;
      }
    }
    const res = await axios(config);
    return res.data;
  } catch (err) {
    console.error(`[API Error] ${method} ${endpoint} failed:`, err.message);
    throw err;
  }
};

export const ipc = {
  // DB status (Mocked for browser)
  dbStatus:     ()     => Promise.resolve({ connected: true, ok: true }),
  reconnectDb:  ()     => Promise.resolve({ connected: true, ok: true }),
  disconnectDb: ()     => Promise.resolve({ connected: false, ok: true }),

  // Media
  media: {
    addMany:       (items)          => apiCall('post', '/api/media/add-many', { items }),
    getAll:        ()               => apiCall('get', '/api/media'),
    getAudio:      ()               => apiCall('get', '/api/media/audio'),
    getVideo:      ()               => apiCall('get', '/api/media/video'),
    delete:        (id)             => apiCall('delete', `/api/media/${id}`),
    update:        (id, updates)    => apiCall('put', `/api/media/${id}`, updates),
    toggleFav:     (id)             => apiCall('post', `/api/media/toggle-fav/${id}`),
    getFavorites:  ()               => apiCall('get', '/api/media/favorites'),
    search:        (q)              => apiCall('get', `/api/media/search`, { q }),
    getMetadata:   ()               => Promise.resolve(null),
    findSubtitles: ()               => Promise.resolve([]),
  },

  // Playlists
  playlist: {
    getAll:      ()                         => apiCall('get', '/api/playlists'),
    create:      (name, description)        => apiCall('post', '/api/playlists', { name, description }),
    update:      (id, updates)              => apiCall('put', `/api/playlists/${id}`, updates),
    delete:      (id)                       => apiCall('delete', `/api/playlists/${id}`),
    addMedia:    (playlistId, mediaId)      => apiCall('post', '/api/playlists/add-media', { playlistId, mediaId }),
    removeMedia: (playlistId, mediaId)      => apiCall('post', '/api/playlists/remove-media', { playlistId, mediaId }),
  },

  // History
  history: {
    add:    (item) => apiCall('post', '/api/history', item),
    getAll: ()     => apiCall('get', '/api/history'),
    clear:  ()     => apiCall('delete', '/api/history/clear'),
    delete: (id)   => apiCall('delete', `/api/history/${id}`),
  },

  // Settings (Stored locally in the browser or synchronized with the backend)
  settings: {
    get:    async (key) => {
      const all = await apiCall('get', '/api/settings');
      return all[key];
    },
    set:    (key, value) => apiCall('post', '/api/settings', { key, value }),
    getAll: ()           => apiCall('get', '/api/settings'),
  },

  // Auth
  auth: {
    register: (username, password) => apiCall('post', '/api/auth/register', { username, password }),
    login:    async (username, password) => {
      const res = await apiCall('post', '/api/auth/login', { username, password });
      if (res?.ok && res?.user) {
        localStorage.setItem('user', JSON.stringify(res.user));
      }
      return res;
    },
    logout:   () => {
      localStorage.removeItem('user');
      return Promise.resolve({ ok: true });
    },
    check:    () => {
      const user = localStorage.getItem('user');
      return Promise.resolve(user ? JSON.parse(user) : null);
    },
  },

  // Online Music APIs
  online: {
    searchYouTube:    (query, page)   => apiCall('get', '/api/online/search/youtube', { q: query, page }),
    resolveStreamUrl: async (trackId, title, artist) => {
      const res = await apiCall('get', '/api/online/resolve-stream', { trackId, title, artist });
      if (!res?.ok || !res?.url) return { ok: false, url: null };
      const fullUrl = res.url.startsWith('http') ? res.url : `${getBackendUrl()}${res.url}`;
      return { ok: true, url: fullUrl };
    },
    downloadTrack:    (track)         => apiCall('post', '/api/online/download', track),
    startVideoDownload:(track)        => apiCall('post', '/api/online/video-download', track),
    getVideoDownloads:()              => apiCall('get', '/api/online/video-downloads'),
    pauseVideoDownload:(jobId)        => apiCall('post', `/api/online/video-download/${encodeURIComponent(jobId)}/pause`),
    resumeVideoDownload:(jobId)       => apiCall('post', `/api/online/video-download/${encodeURIComponent(jobId)}/resume`),
    retryVideoDownload:(jobId)        => apiCall('post', `/api/online/video-download/${encodeURIComponent(jobId)}/retry`),
    deleteVideoDownload:(jobId, deleteFile = false) => apiCall('delete', `/api/online/video-download/${encodeURIComponent(jobId)}${deleteFile ? '?deleteFile=true' : ''}`),
    openVideoFolder:  ()              => apiCall('post', '/api/online/open-video-folder'),
    getVideoMeta:     (trackId)       => apiCall('get', `/api/online/video-meta/${encodeURIComponent(trackId)}`),
    getVideoStreamUrl:(trackId, itag) => `${getBackendUrl()}/api/online/video-stream/${encodeURIComponent(trackId)}${itag ? `?itag=${itag}` : ''}`,
    getAudioStreamUrl:(trackId)       => {
      const cleanId = String(trackId || '').replace(/^(online-)?youtube-/, '');
      return `${getBackendUrl()}/api/online/stream/${encodeURIComponent(cleanId)}`;
    },
    deleteDownload:   ()              => Promise.resolve({ ok: true }),
    clearAllDownloads:()              => Promise.resolve({ ok: true }),
    showFile:         ()              => {},
  },

  // Profile
  profile: {
    get:          ()       => apiCall('get', '/api/profile'),
    update:       (data)   => apiCall('put', '/api/profile', data),
    uploadAvatar: ()       => Promise.resolve(null),
  },

  // MPV (Desktop only, returning dummy methods for browser)
  mpv: {
    isInstalled: ()                  => Promise.resolve(false),
    load:        ()                  => Promise.resolve(),
    play:        ()                  => Promise.resolve(),
    pause:       ()                  => Promise.resolve(),
    toggle:      ()                  => Promise.resolve(),
    stop:        ()                  => Promise.resolve(),
    seek:        ()                  => Promise.resolve(),
    seekAbs:     ()                  => Promise.resolve(),
    volume:      ()                  => Promise.resolve(),
    speed:       ()                  => Promise.resolve(),
    mute:        ()                  => Promise.resolve(),
    fullscreen:  ()                  => Promise.resolve(),
  },

  // Updater (Desktop only)
  updater: {
    status:     () => Promise.resolve({ status: 'idle', version: '1.0.0-web' }),
    getVersion: () => '1.0.0-web',
  },

  // Local file/folder pickers (Electron native dialogs)
  openFiles: async () => {
    if (window.electronAPI?.openFiles) {
      return window.electronAPI.openFiles();
    }
    return [];
  },
  openFolder: async () => {
    if (window.electronAPI?.openFolder) {
      return window.electronAPI.openFolder();
    }
    return [];
  },
  selectDirectory: async () => {
    if (window.electronAPI?.selectDirectory) {
      return window.electronAPI.selectDirectory();
    }
    return null;
  },
  openDefaultApps: async () => {
    if (window.electronAPI?.openDefaultApps) {
      return window.electronAPI.openDefaultApps();
    }
    return false;
  },

  // Window controls (Electron desktop)
  minimize: () => window.electronAPI?.minimize?.(),
  maximize: () => window.electronAPI?.maximize?.(),
  close:    () => window.electronAPI?.close?.(),
  reload:   () => (window.electronAPI?.reload ? window.electronAPI.reload() : window.location.reload()),

  // Event emitters/listeners required by UI hooks
  on: (channel, cb) => {
    console.log(`[IPC Fallback] on('${channel}') registered.`);
    return () => {};
  },
  once: (channel, cb) => {
    console.log(`[IPC Fallback] once('${channel}') registered.`);
  },
  send: (channel, ...args) => {
    console.log(`[IPC Fallback] send('${channel}') called:`, args);
  }
};
