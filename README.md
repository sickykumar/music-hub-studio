<div align="center">

# Music Hub Player

**A modern, offline-first Windows desktop music and video player built with Electron, React, Vite, Tailwind CSS, and an embedded Express backend.**

[![Latest Release](https://img.shields.io/github/v/release/sickykumar/music-hub-studio?style=for-the-badge&color=10b981)](https://github.com/sickykumar/music-hub-studio/releases/latest)
[![Build & Release Windows App](https://img.shields.io/github/actions/workflow/status/sickykumar/music-hub-studio/release.yml?style=for-the-badge&label=Build)](https://github.com/sickykumar/music-hub-studio/actions/workflows/release.yml)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6?style=for-the-badge&logo=windows)](https://github.com/sickykumar/music-hub-studio/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=for-the-badge)](./LICENSE)

[**Download Windows Installer (`.exe`)**](https://github.com/sickykumar/music-hub-studio/releases/latest) · [**Report Bug**](https://github.com/sickykumar/music-hub-studio/issues) · [**Request Feature**](https://github.com/sickykumar/music-hub-studio/issues)

</div>

<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/f0290f19-2f08-4978-8565-060bad89e919" />

<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/307b105a-3050-4214-96e8-ea4770930dd9" />

<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/3a238967-9f4a-48e5-aeb1-ea350a63bbbe" />

<img width="1920" height="1020" alt="image" src="https://github.com/user-attachments/assets/2d37f6e8-8fb2-4f9d-bf47-59dc87954455" />

---

## Why Music Hub Player?

- **Offline-First Audio & Video** — Play `mp3`, `wav`, `flac`, `aac`, `m4a`, `ogg`, `opus`, `wma`, `mp4`, `mkv`, `webm`, `avi`, `mov`, and `m4v` locally, including Windows "Open with" file associations.
- **Zero-Config Folder Scan & Drag-and-Drop** — Drop media files directly into the app or scan entire local folders.
- **Online Hub** — Search, stream, and download audio/video via the embedded local Express backend (`@distube/ytdl-core` + `ffmpeg-static`).
- **Immersive Now Playing** — 3D artwork, equalizer bars, party visualizer, ambient mixer, and dynamic color theming.
- **Library Management** — Organize Playlists, Favorites, History, and full media Library.
- **AI & Voice Controls** — Built-in AI features (configurable Gemini API key in Settings) and voice control support.
- **System Tray & Global Media Keys** — Control playback from the Windows system tray, hardware media keys, or keyboard shortcuts (`Space`, `Arrow` keys, `M`, `F`).
- **Automatic Updates** — Powered by `electron-updater` via GitHub Releases (`latest.yml`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Desktop Shell** | Electron 35, electron-builder, electron-updater |
| **Frontend** | React 18, Vite, Tailwind CSS, Framer Motion, Lucide React |
| **Embedded Backend** | Node.js, Express, Axios, `@distube/ytdl-core`, `ffmpeg-static` |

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

1. Bump `"version"` in `package.json` (e.g. `2.2.1`).
2. Commit and push your changes to `main`.
3. Create and push a version tag:

```powershell
git tag v2.2.1
git push origin v2.2.1
```

GitHub Actions (`.github/workflows/release.yml`) will automatically build the Windows NSIS installer and publish it with `latest.yml` to **GitHub Releases**, enabling automatic updates for installed users.

---

## License

Distributed under the MIT License. See [LICENSE](./LICENSE) for more information.
