# 🎵 Offline Media Hub (Web & Desktop Edition)

A modern, offline-first desktop music and video player built with **Electron + React + Vite**, now complete with a separate standalone **Express API backend** for full React Web build live hosting (Vercel + Render).

---

## 📁 Project Structure

The project is split into two main components:

### 1. [frontend/](file:///d:/Cross%20Platform%20App/Windows%20Music%20Player/frontend)
Contains the client application which runs either inside **Electron** (as a desktop app) or inside a standard **Web Browser** (deployed on Vercel).
- **Tech Stack**: React 18, Vite 5, Tailwind CSS, Framer Motion, Axios.
- When running in **Electron**: Uses native IPC handlers to scan folders and play local media files.
- When running in the **Browser**: Auto-detects the web environment and routes all media database, playlist, and online search requests to the remote Render backend server via API requests.

### 2. [backend/](file:///d:/Cross%20Platform%20App/Windows%20Music%20Player/backend)
Contains the standalone Express server designed to run in the cloud (deployed on Render).
- **Tech Stack**: Node.js, Express, Mongoose (MongoDB Atlas), CORS, Axios.
- Exposes REST API endpoints matching all desktop IPC channels to support online user registration, login, playlists, favorites, history tracking, and YouTube music searches.

---

## 🚀 Setup & Launch

### Backend
1. Navigate to the `backend/` folder:
   ```bash
   cd backend
   ```
2. Configure `.env` with your `MONGODB_URI` database connection.
3. Install dependencies and start:
   ```bash
   npm install
   npm start
   ```

### Frontend
1. Navigate to the `frontend/` folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server (runs Vite server + Electron desktop client):
   ```bash
   npm run dev
   ```
4. Build the static web app (ready to deploy to Vercel/Netlify):
   ```bash
   npm run build
   ```
