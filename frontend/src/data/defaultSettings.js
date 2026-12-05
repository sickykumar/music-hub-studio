export const DEFAULT_SETTINGS = {
  // Playback
  defaultVolume:     80,
  defaultSpeed:      1.0,
  resumePlayback:    true,
  rememberPosition:  true,
  crossfade:         false,
  crossfadeDuration: 3,
  dolbyAtmos:        false,
  atmosMode:         'music',

  // Subtitle
  subtitleSize:       24,
  subtitleColor:      '#ffffff',
  subtitleBackground: 'rgba(0,0,0,0.6)',
  subtitleDelay:      0,

  // Library
  watchedFolders:    [],
  autoScan:          false,
  showFileExtensions:true,
  groupByAlbum:      false,

  // UI
  sidebarCollapsed:  false,
  showMiniPlayer:    true,
  animationsEnabled: true,
  compactView:       false,

  // Theme (persisted via themeId + accentId in settings)
  themeId:           'dark',
  accentId:          'violet',

  // Dynamic theme
  dynamicTheme:      true,

  // Mood
  activeMood:        null,

  // Sleep timer (minutes, 0 = off)
  sleepTimer:        0,

  // Gemini AI (inactive until user adds API key in Settings)
  geminiApiKey:      '',
  geminiModel:       'auto',
  autoQueueSimilar:  true,
  aiAutoEq:          false,
  aiRjMode:          false,

  // OpenWeather (inactive until user adds API key in Settings)
  openWeatherApiKey: '',
  weatherCity:       '',
};
