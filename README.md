# Music Hub Player

A modern, offline-first Windows desktop music and video player built with **Electron**, **React**, **Vite**, **Tailwind CSS**, and an embedded **Express** backend.

[![Build & Release Windows App](https://github.com/sickykumar/music-hub-studio/actions/workflows/release.yml/badge.svg)](https://github.com/sickykumar/music-hub-studio/actions/workflows/release.yml)

---

## Features

- **Offline Audio & Video Playback** — Supports `mp3`, `wav`, `flac`, `aac`, `m4a`, `ogg`, `opus`, `wma`, `mp4`, `mkv`, `webm`, `avi`, `mov`, and `m4v`, including Windows file associations ("Open with").
- **Folder Scanning & Drag-and-Drop** — Import individual media files, entire folders, or drag-and-drop directly into the app.
- **Online Hub** — Search, stream, and download audio/video via the embedded local Express backend (`@distube/ytdl-core` + `ffmpeg-static`).
- **Immersive Now Playing** — 3D artwork, equalizer bars, party visualizer, ambient mixer, and dynamic color theming.
- **Library Organization** — Manage your Library, Playlists, Favorites, and Playback History.
- **AI & Voice Controls** — Built-in AI features (configurable Gemini API key in Settings) and voice control support.
- **System Tray & Global Shortcuts** — Control playback from the Windows system tray, hardware media keys, or keyboard shortcuts (`Space`, `Arrow` keys, `M`, `F`).
- **Automatic Updates** — Powered by `electron-updater` via GitHub Releases (`latest.yml`).

---

## Tech Stack

- **Desktop Shell:** Electron 35, electron-builder, electron-updater
- **Frontend:** React 18, Vite, Tailwind CSS, Framer Motion, Lucide React
- **Backend (Embedded Local Server):** Node.js, Express, Axios, `@distube/ytdl-core`, `ffmpeg-static`

---

## Project Structure

```text
├── electron/          # Electron main process, preload, tray, icons, afterPack hook
├── frontend/          # React + Vite + Tailwind CSS client
├── backend/           # Embedded Express API & local JSON storage
├── .github/workflows/ # GitHub Actions CI/CD for Windows NSIS releases
└── package.json       # Root Electron & electron-builder configuration
```

---

## Getting Started (Development)

### 1. Install dependencies

```powershell
npm install
npm --prefix frontend install
npm --prefix backend install
```

### 2. Run the desktop app locally

```powershell
npm start
```

### 3. Build Windows Installer (`.exe`)

```powershell
npm run build:exe
```

The installer (`Music Hub Player Setup <version>.exe`) and `latest.yml` will be generated inside `release/`.

---

## Releasing a New Version

1. Bump `"version"` in root `package.json` (e.g. `2.2.1`).
2. Commit and push your changes to `main`.
3. Create and push a version tag:

```powershell
git tag v2.2.1
git push origin v2.2.1
```

GitHub Actions (`.github/workflows/release.yml`) will automatically build the Windows NSIS installer and publish it with `latest.yml` to **GitHub Releases**, enabling automatic updates for installed users.
