import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let dbFilePath = path.join(__dirname, 'data', 'db.json');
let store = {
  media: [],
  playlists: [],
  history: [],
  settings: [],
  profiles: [],
  users: [],
};

let saveTimer = null;

function flushToDisk() {
  try {
    const dir = path.dirname(dbFilePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dbFilePath, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist local DB:', err.message);
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushToDisk, 100);
}

export async function connectDb(customDir = null) {
  const baseDir = customDir || process.env.USER_DATA_DIR || path.join(__dirname, 'data');
  dbFilePath = path.join(baseDir, 'db.json');
  try {
    if (fs.existsSync(dbFilePath)) {
      const parsed = JSON.parse(fs.readFileSync(dbFilePath, 'utf8'));
      store = {
        media: Array.isArray(parsed.media) ? parsed.media : [],
        playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
        settings: Array.isArray(parsed.settings) ? parsed.settings : [],
        profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
      };
    } else {
      flushToDisk();
    }
    return { connected: true, path: dbFilePath };
  } catch (err) {
    console.error('Local DB load error:', err.message);
    return { connected: false, error: err.message };
  }
}

function matches(doc, filter = {}) {
  return Object.entries(filter).every(([k, v]) => doc?.[k] === v);
}

function attachSave(collectionName, doc) {
  if (!doc) return null;
  Object.defineProperty(doc, 'save', {
    enumerable: false,
    configurable: true,
    value: async () => {
      scheduleSave();
      return doc;
    },
  });
  return doc;
}

function makeCollection(name, defaults = {}) {
  const getArr = () => store[name];

  return {
    find(filter = {}) {
      const list = getArr().filter((d) => matches(d, filter)).map((d) => ({ ...d }));
      const result = Promise.resolve(list);
      result.sort = (sortSpec = {}) => {
        const [[field, dir]] = Object.entries(sortSpec);
        const sorted = [...list].sort((a, b) => {
          const av = new Date(a[field] || 0).getTime() || 0;
          const bv = new Date(b[field] || 0).getTime() || 0;
          return dir < 0 ? bv - av : av - bv;
        });
        return Promise.resolve(sorted);
      };
      return result;
    },

    async findOne(filter = {}) {
      const doc = getArr().find((d) => matches(d, filter));
      return attachSave(name, doc);
    },

    async create(data) {
      const doc = { ...defaults, ...data, createdAt: new Date().toISOString() };
      getArr().push(doc);
      scheduleSave();
      return attachSave(name, doc);
    },

    async findOneAndUpdate(filter, update, options = {}) {
      const arr = getArr();
      let idx = arr.findIndex((d) => matches(d, filter));
      if (idx === -1) {
        if (!options.upsert) return null;
        const created = { ...defaults, ...filter, ...update, createdAt: new Date().toISOString() };
        arr.push(created);
        scheduleSave();
        return attachSave(name, created);
      }
      arr[idx] = { ...arr[idx], ...update, updatedAt: new Date().toISOString() };
      scheduleSave();
      return attachSave(name, arr[idx]);
    },

    async deleteOne(filter = {}) {
      const arr = getArr();
      const idx = arr.findIndex((d) => matches(d, filter));
      if (idx !== -1) {
        arr.splice(idx, 1);
        scheduleSave();
      }
      return { deletedCount: idx !== -1 ? 1 : 0 };
    },

    async deleteMany(filter = {}) {
      if (Object.keys(filter).length === 0) {
        store[name] = [];
      } else {
        store[name] = getArr().filter((d) => !matches(d, filter));
      }
      scheduleSave();
      return { ok: true };
    },
  };
}

export const Media = makeCollection('media', { favorite: false, playCount: 0 });
export const Playlist = makeCollection('playlists', { mediaIds: [], description: '' });
export const History = makeCollection('history', { playedAt: new Date().toISOString() });
export const Settings = makeCollection('settings');
export const Profile = makeCollection('profiles', { uid: 'default', name: 'User' });
export const User = makeCollection('users');
