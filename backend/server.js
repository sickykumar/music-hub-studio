import express from 'express';
import cors from 'cors';
import axios from 'axios';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { spawn } from 'child_process';
import ffmpegPath from 'ffmpeg-static';
import { connectDb, Media, Playlist, History, Settings, Profile, User } from './db.js';
import { searchYouTube, extractVideoId, findYouTubeVideoId, getYouTubeAudioStream, invalidateStreamCache, getYouTubeVideoStreams, invalidateVideoCache, downloadWithYtDlp, getYtDlpVersion, updateYtDlpBinary, spawnYtDlpAudioStream } from './online.js';
import crypto from 'crypto';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: '*' }));
app.use(express.json());

// Helper for secure SHA-256 hashing
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// ─── Auth Routes ─────────────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    const u = username.trim().toLowerCase();
    if (!u || !password) {
      return res.status(400).json({ ok: false, error: 'Username and password are required' });
    }
    const existing = await User.findOne({ username: u });
    if (existing) {
      return res.status(400).json({ ok: false, error: 'Username already registered' });
    }
    await User.create({ username: u, password: hashPassword(password) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const u = username.trim().toLowerCase();
    const user = await User.findOne({ username: u });
    if (!user || user.password !== hashPassword(password)) {
      return res.status(400).json({ ok: false, error: 'Invalid credentials' });
    }
    res.json({ ok: true, user: { username: user.username } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ─── Media Routes ────────────────────────────────────────────────────────────
app.get('/api/media', async (req, res) => {
  try {
    const items = await Media.find({});
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/media/audio', async (req, res) => {
  try {
    const items = await Media.find({ type: 'audio' });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/media/video', async (req, res) => {
  try {
    const items = await Media.find({ type: 'video' });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/media/add-many', async (req, res) => {
  try {
    const { items } = req.body;
    const results = [];
    for (const item of items) {
      const doc = await Media.findOneAndUpdate(
        { filePath: item.filePath },
        item,
        { upsert: true, new: true }
      );
      results.push(doc);
    }
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/media/:id', async (req, res) => {
  try {
    await Media.deleteOne({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/media/:id', async (req, res) => {
  try {
    const doc = await Media.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/media/toggle-fav/:id', async (req, res) => {
  try {
    const doc = await Media.findOne({ id: req.params.id });
    if (doc) {
      doc.favorite = !doc.favorite;
      await doc.save();
    }
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/media/favorites', async (req, res) => {
  try {
    const items = await Media.find({ favorite: true });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Playlist Routes ─────────────────────────────────────────────────────────
app.get('/api/playlists', async (req, res) => {
  try {
    const items = await Playlist.find({});
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/playlists', async (req, res) => {
  try {
    const doc = await Playlist.create(req.body);
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/playlists/:id', async (req, res) => {
  try {
    const doc = await Playlist.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/playlists/:id', async (req, res) => {
  try {
    await Playlist.deleteOne({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/playlists/add-media', async (req, res) => {
  try {
    const { playlistId, mediaId } = req.body;
    const doc = await Playlist.findOne({ id: playlistId });
    if (doc && !doc.mediaIds.includes(mediaId)) {
      doc.mediaIds.push(mediaId);
      await doc.save();
    }
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/playlists/remove-media', async (req, res) => {
  try {
    const { playlistId, mediaId } = req.body;
    const doc = await Playlist.findOne({ id: playlistId });
    if (doc) {
      doc.mediaIds = doc.mediaIds.filter(id => id !== mediaId);
      await doc.save();
    }
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── History Routes ──────────────────────────────────────────────────────────
app.get('/api/history', async (req, res) => {
  try {
    const items = await History.find({}).sort({ playedAt: -1 });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/history', async (req, res) => {
  try {
    const doc = await History.create(req.body);
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/history/clear', async (req, res) => {
  try {
    await History.deleteMany({});
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/history/:id', async (req, res) => {
  try {
    await History.deleteOne({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Settings Routes ─────────────────────────────────────────────────────────
app.get('/api/settings', async (req, res) => {
  try {
    const items = await Settings.find({});
    const settingsMap = {};
    items.forEach(item => {
      settingsMap[item.key] = item.value;
    });
    res.json(settingsMap);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/settings', async (req, res) => {
  try {
    const { key, value } = req.body;
    const doc = await Settings.findOneAndUpdate({ key }, { value }, { upsert: true, new: true });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Profile Routes ──────────────────────────────────────────────────────────
app.get('/api/profile', async (req, res) => {
  try {
    let doc = await Profile.findOne({ uid: 'default' });
    if (!doc) {
      doc = await Profile.create({ uid: 'default', name: 'User' });
    }
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/profile', async (req, res) => {
  try {
    const doc = await Profile.findOneAndUpdate({ uid: 'default' }, req.body, { new: true });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── Online Music API Routes ─────────────────────────────────────────────────
app.get('/api/online/search/youtube', async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const tracks = await searchYouTube(req.query.q || '', page);
  res.json(tracks);
});

app.get('/api/online/resolve-stream', async (req, res) => {
  try {
    const { trackId, title, artist } = req.query;
    let videoId = extractVideoId(trackId);
    if (!videoId && (title || artist)) {
      videoId = await findYouTubeVideoId(title || '', artist || '');
    }
    if (!videoId) {
      return res.json({ ok: false, url: null });
    }
    // Verify stream is resolvable before returning proxy URL
    const stream = await getYouTubeAudioStream(videoId);
    if (!stream?.url) {
      return res.json({ ok: false, url: null });
    }
    const streamPath = `/api/online/stream/${videoId}`;
    res.json({ ok: true, videoId, streamPath, url: streamPath });
  } catch (err) {
    console.error('resolve-stream error:', err.message);
    res.json({ ok: false, url: null });
  }
});

app.get('/api/online/stream/:videoId', async (req, res) => {
  const videoId = extractVideoId(req.params.videoId) || req.params.videoId;
  const CHUNK_SIZE = 1024 * 1024; // 1MB bounded chunks (googlevideo 403s open-ended Range: bytes=0-)

  const buildBoundedRange = (rangeHeader, contentLength) => {
    const total = Number(contentLength) || 0;
    let start = 0;
    let requestedEnd = NaN;

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
      if (match) {
        start = parseInt(match[1], 10);
        if (match[2]) requestedEnd = parseInt(match[2], 10);
      }
    }

    if (total > 0 && start >= total) {
      return { start, end: total - 1, invalid: true, total };
    }

    let end = Number.isFinite(requestedEnd)
      ? Math.min(requestedEnd, start + CHUNK_SIZE - 1)
      : start + CHUNK_SIZE - 1;
    if (total > 0) {
      end = Math.min(end, total - 1);
    }
    return { start, end, invalid: false, total };
  };

  const fetchUpstream = async (stream) => {
    const { start, end, invalid, total } = buildBoundedRange(req.headers.range, stream.contentLength);
    if (invalid) {
      const err = new Error('Range Not Satisfiable');
      err.status = 416;
      err.total = total;
      throw err;
    }
    return axios.get(stream.url, {
      headers: {
        'User-Agent': stream.ua,
        Range: `bytes=${start}-${end}`
      },
      responseType: 'stream',
      timeout: 15000,
      validateStatus: (status) => status >= 200 && status < 400
    });
  };

  try {
    let stream = await getYouTubeAudioStream(videoId);
    if (!stream?.url) {
      return res.status(404).json({ error: 'Stream not found' });
    }

    let upstream;
    try {
      upstream = await fetchUpstream(stream);
    } catch (err) {
      if (err.status === 416) {
        res.setHeader('Content-Range', `bytes */${err.total}`);
        return res.status(416).end();
      }
      if (err.response?.status === 403) {
        invalidateStreamCache(videoId);
        // Switch directly to Innertube IOS/ANDROID client on 403 retry
        stream = await getYouTubeAudioStream(videoId, { skipYtdl: true });
        if (!stream?.url) throw err;
        upstream = await fetchUpstream(stream);
      } else {
        throw err;
      }
    }

    res.status(upstream.status);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', upstream.headers['content-type'] || stream.mimeType || 'audio/mp4');
    res.setHeader('Accept-Ranges', upstream.headers['accept-ranges'] || 'bytes');
    if (upstream.headers['content-length']) {
      res.setHeader('Content-Length', upstream.headers['content-length']);
    }
    if (upstream.headers['content-range']) {
      res.setHeader('Content-Range', upstream.headers['content-range']);
    }

    upstream.data.pipe(res);
    req.on('close', () => {
      upstream.data.destroy();
    });
  } catch (err) {
    console.warn('stream proxy HTTP failed, trying direct yt-dlp pipe:', err.message);
    if (!res.headersSent) {
      const proc = spawnYtDlpAudioStream(videoId);
      if (proc && proc.stdout) {
        res.status(200);
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Content-Type', 'audio/mp4');
        proc.stdout.pipe(res);
        req.on('close', () => {
          try { proc.kill('SIGKILL'); } catch (_) {}
        });
        proc.on('error', () => {
          if (!res.headersSent) res.status(502).json({ error: 'Failed to stream audio' });
        });
        return;
      }
      res.status(502).json({ error: 'Failed to proxy audio stream' });
    }
  }
});

// ─── High-Quality Video Streams (720p+ Only) ──────────────────────────────────
app.get('/api/online/video-meta/:trackId', async (req, res) => {
  try {
    const videoId = extractVideoId(req.params.trackId);
    if (!videoId) return res.status(400).json({ ok: false, error: 'Invalid video ID' });
    const data = await getYouTubeVideoStreams(videoId);
    if (!data?.qualities?.length) {
      return res.status(404).json({ ok: false, error: 'No 720p or higher HD video stream available' });
    }
    res.json({
      ok: true,
      qualities: data.qualities.map((q) => ({
        itag: q.itag,
        label: q.label,
        height: q.height,
        hasAudio: q.hasAudio,
        mimeType: q.mimeType,
      })),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/online/video-stream/:trackId', async (req, res) => {
  const videoId = extractVideoId(req.params.trackId);
  if (!videoId) return res.status(400).json({ error: 'Invalid video ID' });

  const requestedItag = Number(req.query.itag) || 0;
  const CHUNK_SIZE = 4 * 1024 * 1024; // 4 MB chunks for smooth 720p/1080p/4K playback

  const pickQuality = (data) => {
    if (!data?.qualities?.length) return null;
    if (requestedItag) {
      const exact = data.qualities.find((q) => q.itag === requestedItag);
      if (exact) return exact;
    }
    return data.qualities.find((q) => q.height === 1080) || data.qualities.find((q) => q.height === 720) || data.qualities[0];
  };

  const fetchVideoUpstream = async (stream) => {
    const total = Number(stream.contentLength) || 0;
    const match = req.headers.range ? /^bytes=(\d*)-(\d*)$/i.exec(req.headers.range) : null;
    const start = match && match[1] ? Number(match[1]) : 0;
    if (total > 0 && start >= total) {
      const err = new Error('Range Not Satisfiable');
      err.status = 416;
      err.total = total;
      throw err;
    }
    const requestedEnd = match && match[2] ? Number(match[2]) : Infinity;
    let end = Number.isFinite(requestedEnd) ? Math.min(requestedEnd, start + CHUNK_SIZE - 1) : start + CHUNK_SIZE - 1;
    if (total > 0) end = Math.min(end, total - 1);

    return axios.get(stream.url, {
      headers: { 'User-Agent': stream.ua, Range: `bytes=${start}-${end}` },
      responseType: 'stream',
      timeout: 20000,
      validateStatus: (status) => status >= 200 && status < 400,
    });
  };

  try {
    let data = await getYouTubeVideoStreams(videoId);
    let stream = pickQuality(data);
    if (!stream?.url) return res.status(404).json({ error: 'No 720p+ video stream found' });

    let upstream;
    try {
      upstream = await fetchVideoUpstream(stream);
    } catch (err) {
      if (err.status === 416) {
        res.setHeader('Content-Range', `bytes */${err.total}`);
        return res.status(416).end();
      }
      if (err.response?.status === 403) {
        invalidateVideoCache(videoId);
        data = await getYouTubeVideoStreams(videoId);
        stream = pickQuality(data);
        if (!stream?.url) throw err;
        upstream = await fetchVideoUpstream(stream);
      } else {
        throw err;
      }
    }

    res.status(upstream.status);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', upstream.headers['content-type'] || stream.mimeType || 'video/mp4');
    res.setHeader('Accept-Ranges', upstream.headers['accept-ranges'] || 'bytes');
    if (upstream.headers['content-length']) res.setHeader('Content-Length', upstream.headers['content-length']);
    if (upstream.headers['content-range']) res.setHeader('Content-Range', upstream.headers['content-range']);

    upstream.data.pipe(res);
    req.on('close', () => upstream.data.destroy());
  } catch (err) {
    console.error('video-stream proxy error:', err.message);
    if (!res.headersSent) res.status(502).json({ error: 'Failed to proxy HD video stream' });
  }
});

// ─── Multi-Video HD Download + Progress Tracker ──────────────────────────────
const videoDownloads = new Map();

async function waitWhilePausedOrAborted(job) {
  while (job.paused && !job.cancelled) {
    await new Promise((r) => setTimeout(r, 250));
  }
  if (job.cancelled) {
    const err = new Error('Download cancelled');
    err.isCancelled = true;
    throw err;
  }
}

async function downloadStreamToFile(streamObj, destPath, job, onBytes) {
  const total = Number(streamObj.contentLength) || 0;
  const CHUNK = 2 * 1024 * 1024;
  const ws = fs.createWriteStream(destPath);
  try {
    if (total > 0) {
      let start = 0;
      while (start < total) {
        await waitWhilePausedOrAborted(job);
        const end = Math.min(start + CHUNK - 1, total - 1);
        job.abortController = new AbortController();
        try {
          const chunkRes = await axios.get(streamObj.url, {
            headers: { 'User-Agent': streamObj.ua, Range: `bytes=${start}-${end}` },
            responseType: 'arraybuffer',
            timeout: 30000,
            signal: job.abortController.signal,
          });
          const buf = Buffer.from(chunkRes.data);
          ws.write(buf);
          if (onBytes) onBytes(buf.length);
          start += CHUNK;
        } catch (err) {
          if (job.cancelled) {
            const cErr = new Error('Download cancelled');
            cErr.isCancelled = true;
            throw cErr;
          }
          if (job.paused && (err.name === 'CanceledError' || err.code === 'ERR_CANCELED')) {
            // Re-try this same chunk once resumed
            continue;
          }
          throw err;
        }
      }
    } else {
      await waitWhilePausedOrAborted(job);
      job.abortController = new AbortController();
      const fullRes = await axios.get(streamObj.url, {
        headers: { 'User-Agent': streamObj.ua },
        responseType: 'arraybuffer',
        timeout: 45000,
        signal: job.abortController.signal,
      });
      const buf = Buffer.from(fullRes.data);
      ws.write(buf);
      if (onBytes) onBytes(buf.length);
    }
    await new Promise((resolve, reject) => {
      ws.end(resolve);
      ws.on('error', reject);
    });
  } catch (err) {
    ws.destroy();
    if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
    throw err;
  }
}

function runFfmpegMux(args, job) {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath) return reject(new Error('ffmpeg binary not available'));
    const proc = spawn(ffmpegPath, args, { windowsHide: true });
    if (job) job.ffmpegProc = proc;
    let stderr = '';
    proc.stderr?.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (job) job.ffmpegProc = null;
      if (job?.cancelled) {
        const err = new Error('Download cancelled');
        err.isCancelled = true;
        return reject(err);
      }
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}: ${stderr.slice(-200)}`));
    });
  });
}

function serializeJob(job) {
  return {
    jobId: job.jobId,
    videoId: job.videoId,
    title: job.title,
    artist: job.artist,
    quality: job.quality,
    status: job.status,
    progress: job.progress,
    downloadedBytes: job.downloadedBytes,
    totalBytes: job.totalBytes,
    filePath: job.filePath,
    error: job.error,
    duration: job.duration,
    thumbnail: job.thumbnail,
    itag: job.itag,
  };
}

function startVideoDownloadJob(job) {
  (async () => {
    const tempFiles = [];
    try {
      await waitWhilePausedOrAborted(job);
      const vData = await getYouTubeVideoStreams(job.videoId);
      if (!vData?.qualities?.length) throw new Error('No 720p or higher stream available');
      const requestedItag = Number(job.itag) || 0;
      const vStream =
        (requestedItag && vData.qualities.find((q) => q.itag === requestedItag)) ||
        vData.qualities.find((q) => q.height === 1080) ||
        vData.qualities.find((q) => q.height === 720) ||
        vData.qualities[0];

      job.quality = vStream.label;
      const aStream = vStream.hasAudio ? null : await getYouTubeAudioStream(job.videoId);
      if (!vStream.hasAudio && !aStream?.url) throw new Error('No audio stream found to mux with HD video');

      const vTotal = Number(vStream.contentLength) || 0;
      const aTotal = Number(aStream?.contentLength) || 0;
      job.totalBytes = vTotal + aTotal;
      job.status = job.paused ? 'paused' : 'downloading';

      const videoDir = await getDownloadDir('video');

      const safeName = `${job.title} - ${job.artist}`
        .replace(/[<>:"/\\|?*]+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 110);

      const isMp4Combo = vStream.mimeType?.includes('mp4') && (!aStream || aStream.mimeType?.includes('mp4'));
      const outExt = isMp4Combo ? '.mp4' : '.mkv';
      const finalPath = path.join(videoDir, `${safeName} [${job.videoId} ${vStream.label}]${outExt}`);

      const onBytes = (n) => {
        job.downloadedBytes += n;
        if (job.totalBytes > 0) {
          job.progress = Math.min(92, Math.round((job.downloadedBytes / job.totalBytes) * 92));
        }
      };

      if (vStream.hasAudio) {
        await downloadStreamToFile(vStream, finalPath, job, onBytes);
      } else {
        const tempV = path.join(videoDir, `.tmp-${job.jobId}.video`);
        const tempA = path.join(videoDir, `.tmp-${job.jobId}.audio`);
        tempFiles.push(tempV, tempA);
        await Promise.all([
          downloadStreamToFile(vStream, tempV, job, onBytes),
          downloadStreamToFile(aStream, tempA, job, onBytes),
        ]);
        await waitWhilePausedOrAborted(job);
        job.status = 'merging';
        job.progress = 95;
        const muxArgs = ['-y', '-i', tempV, '-i', tempA, '-c', 'copy'];
        if (outExt === '.mp4') muxArgs.push('-movflags', '+faststart');
        muxArgs.push(finalPath);
        await runFfmpegMux(muxArgs, job);
      }

      const stat = fs.statSync(finalPath);
      await Media.findOneAndUpdate(
        { filePath: finalPath },
        {
          id: `vdownload-${job.videoId}`,
          title: job.title,
          artist: job.artist,
          album: `Video Songs (${vStream.label})`,
          duration: Number(job.duration) || 0,
          filePath: finalPath,
          fileName: path.basename(finalPath),
          fileSize: stat.size,
          format: outExt.slice(1),
          type: 'video',
          thumbnail: job.thumbnail || `https://i.ytimg.com/vi/${job.videoId}/hqdefault.jpg`,
          isDownloaded: true,
          dateAdded: new Date().toISOString(),
        },
        { upsert: true, new: true }
      );

      job.filePath = finalPath;
      job.progress = 100;
      job.status = 'done';
    } catch (err) {
      if (job.cancelled || err?.isCancelled) {
        videoDownloads.delete(job.jobId);
      } else {
        job.status = 'error';
        job.error = err.message || 'Video download failed';
      }
    } finally {
      job.abortController = null;
      for (const f of tempFiles) {
        try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {}
      }
    }
  })();
}

app.get('/api/online/video-downloads', (req, res) => {
  res.json({ ok: true, jobs: Array.from(videoDownloads.values()).map(serializeJob).reverse() });
});

app.post('/api/online/video-download', async (req, res) => {
  try {
    const { id, title, artist, duration, thumbnail, itag } = req.body || {};
    const videoId = extractVideoId(id);
    if (!videoId) return res.status(400).json({ ok: false, error: 'Invalid video ID' });

    const jobId = `vdl-${videoId}-${Date.now()}`;
    const job = {
      jobId,
      videoId,
      title: title || 'Video Song',
      artist: artist || 'YouTube',
      duration: Number(duration) || 0,
      thumbnail: thumbnail || null,
      itag: itag || null,
      quality: '720p+',
      status: 'resolving',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      filePath: null,
      error: null,
      paused: false,
      cancelled: false,
      abortController: null,
      ffmpegProc: null,
    };
    videoDownloads.set(jobId, job);

    if (videoDownloads.size > 40) {
      const oldest = videoDownloads.keys().next().value;
      videoDownloads.delete(oldest);
    }

    startVideoDownloadJob(job);
    res.json({ ok: true, jobId });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/online/video-download/:jobId/pause', (req, res) => {
  const job = videoDownloads.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found' });
  job.paused = true;
  if (job.status === 'downloading' || job.status === 'resolving') {
    job.status = 'paused';
  }
  try { job.abortController?.abort(); } catch (_) {}
  res.json({ ok: true, job: serializeJob(job) });
});

app.post('/api/online/video-download/:jobId/resume', (req, res) => {
  const job = videoDownloads.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found' });
  job.paused = false;
  if (job.status === 'paused') {
    job.status = 'downloading';
  }
  res.json({ ok: true, job: serializeJob(job) });
});

app.post('/api/online/video-download/:jobId/retry', (req, res) => {
  const job = videoDownloads.get(req.params.jobId);
  if (!job) return res.status(404).json({ ok: false, error: 'Job not found' });
  job.status = 'resolving';
  job.progress = 0;
  job.downloadedBytes = 0;
  job.totalBytes = 0;
  job.error = null;
  job.paused = false;
  job.cancelled = false;
  startVideoDownloadJob(job);
  res.json({ ok: true, job: serializeJob(job) });
});

app.delete('/api/online/video-download/:jobId', async (req, res) => {
  const job = videoDownloads.get(req.params.jobId);
  if (!job) return res.json({ ok: true });
  job.cancelled = true;
  job.paused = false;
  try { job.abortController?.abort(); } catch (_) {}
  try { job.ffmpegProc?.kill('SIGKILL'); } catch (_) {}
  if (req.query.deleteFile === 'true' && job.filePath && fs.existsSync(job.filePath)) {
    try { fs.unlinkSync(job.filePath); } catch (_) {}
    try { await Media.deleteOne({ filePath: job.filePath }); } catch (_) {}
  }
  videoDownloads.delete(req.params.jobId);
  res.json({ ok: true });
});

app.post('/api/online/open-video-folder', async (req, res) => {
  const videoDir = await getDownloadDir('video');
  try {
    spawn('explorer.exe', [videoDir], { detached: true, stdio: 'ignore' }).unref();
    res.json({ ok: true, path: videoDir });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

const CATEGORY_RULES = [
  { name: 'Bhojpuri',   keywords: ['bhojpuri', 'pawan singh', 'khesari', 'nirahua', 'shilpi raj', 'neelkamal', 'ritesh pandey', 'pramod premi', 'arvind akela', 'kallu', 'ankush raja'] },
  { name: 'Magahi',     keywords: ['magahi', 'magadhi'] },
  { name: 'Khortha',    keywords: ['khortha'] },
  { name: 'Punjabi',    keywords: ['punjabi', 'diljit', 'sidhu moose', 'ap dhillon', 'karan aujla', 'guru randhawa', 'jass manak', 'badshah', 'honey singh', 'ammy virk', 'babbu maan'] },
  { name: 'Bollywood',  keywords: ['bollywood', 't-series', 'yash raj', 'yrf', 'dharma', 'zeemusic', 'zee music', 'tips official', 'sony music india', 'saregama', 'eros now'] },
  { name: 'Devotional', keywords: ['bhajan', 'aarti', 'chalisa', 'mantra', 'bhakti', 'hanuman', 'krishna', 'shiv', 'chhath', 'devi geet'] },
  { name: 'Lo-Fi',      keywords: ['lofi', 'lo-fi', 'slowed', 'reverb', 'chillhop'] },
  { name: 'Hindi',      keywords: ['hindi', 'arijit', 'jubin', 'shreya ghoshal', 'atif aslam', 'neha kakkar', 'sonu nigam', 'udit narayan', 'alka yagnik', 'kumar sanu', 'darshan raval', 'armaan malik', 'b praak', 'vishal mishra'] },
  { name: 'English',    keywords: ['english', 'taylor swift', 'weeknd', 'ed sheeran', 'billie eilish', 'justin bieber', 'drake', 'eminem', 'ariana grande', 'dua lipa', 'coldplay', 'alan walker', 'marshmello', 'imagine dragons'] },
];

function detectSongCategory({ title = '', artist = '', album = '', categoryHint = '', searchQuery = '' }) {
  const haystack = `${categoryHint} ${searchQuery} ${title} ${artist} ${album}`.toLowerCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return rule.name;
    }
  }
  return 'Other Downloads';
}

async function getDownloadDir(kind = 'audio') {
  const key = kind === 'video' ? 'videoDownloadsDir' : 'audioDownloadsDir';
  try {
    const doc = await Settings.findOne({ key });
    if (doc?.value && typeof doc.value === 'string' && doc.value.trim()) {
      const custom = doc.value.trim();
      if (!fs.existsSync(custom)) fs.mkdirSync(custom, { recursive: true });
      return custom;
    }
  } catch (_) {}
  const fallback =
    kind === 'video'
      ? (process.env.VIDEO_DOWNLOADS_DIR || path.join(os.homedir(), 'Videos', 'Music Hub Video Downloads'))
      : (process.env.DOWNLOADS_DIR || path.join(os.homedir(), 'Music', 'Music Hub Downloads'));
  if (!fs.existsSync(fallback)) fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

async function downloadThumbnailToTemp(thumbUrl, videoId) {
  const candidates = [
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    thumbUrl,
    `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  ].filter(Boolean);
  for (const url of candidates) {
    try {
      const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 8000 });
      if (res.data && res.data.byteLength > 1000) {
        const tmpImg = path.join(os.tmpdir(), `mh-thumb-${videoId}-${Date.now()}.jpg`);
        fs.writeFileSync(tmpImg, Buffer.from(res.data));
        return tmpImg;
      }
    } catch (_) {}
  }
  return null;
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath) return reject(new Error('ffmpeg binary not available'));
    const proc = spawn(ffmpegPath, args, { stdio: 'ignore' });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });
}

const ALLOWED_AUDIO_FORMATS = new Set(['mp3', 'm4a', 'original']);
const ALLOWED_AUDIO_BITRATES = new Set(['320k', '256k', '192k', '128k']);

async function embedAudioCoverAndTags(rawPath, targetPath, { videoId, title, artist, album, category, thumbUrl, format = 'mp3', bitrate = '320k' }) {
  const tmpThumb = await downloadThumbnailToTemp(thumbUrl, videoId);
  try {
    const args = ['-y', '-i', rawPath];
    if (tmpThumb) {
      args.push('-i', tmpThumb, '-map', '0:a:0', '-map', '1:v:0', '-c:v', 'mjpeg', '-disposition:v:0', 'attached_pic');
    } else {
      args.push('-map', '0:a:0');
    }

    if (format === 'mp3') {
      args.push('-c:a', 'libmp3lame', '-b:a', bitrate, '-id3v2_version', '3');
    } else {
      args.push('-c:a', 'aac', '-b:a', bitrate, '-movflags', '+faststart');
    }

    args.push(
      '-metadata', `title=${title || ''}`,
      '-metadata', `artist=${artist || ''}`,
      '-metadata', `album=${album || category || ''}`,
      '-metadata', `genre=${category || ''}`,
      targetPath
    );
    await runFfmpeg(args);
    return true;
  } finally {
    if (tmpThumb && fs.existsSync(tmpThumb)) {
      try { fs.unlinkSync(tmpThumb); } catch (_) {}
    }
  }
}

function findExistingDownloadedFile(rootDir, videoId) {
  const token = `[${videoId}]`;
  try {
    const entries = fs.readdirSync(rootDir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(rootDir, entry.name);
      if (entry.isFile() && entry.name.includes(token)) {
        return full;
      }
      if (entry.isDirectory()) {
        const subEntries = fs.readdirSync(full, { withFileTypes: true });
        for (const sub of subEntries) {
          if (sub.isFile() && sub.name.includes(token)) {
            return path.join(full, sub.name);
          }
        }
      }
    }
  } catch (_) {}
  return null;
}

// ─── YouTube Engine (yt-dlp) Status & 1-Click Update ────────────────────────
app.get('/api/online/engine-status', async (req, res) => {
  const version = await getYtDlpVersion();
  res.json({ ok: true, engine: version ? 'yt-dlp' : 'fallback', version });
});

app.post('/api/online/update-engine', async (req, res) => {
  try {
    const result = await updateYtDlpBinary();
    res.json(result);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Failed to update yt-dlp' });
  }
});

// ─── Download YouTube Track to PC ────────────────────────────────────────────
app.post('/api/online/download', async (req, res) => {
  try {
    const { id, trackId, title, artist, album, duration, thumbnail, categoryHint, searchQuery, format: reqFormat, bitrate: reqBitrate } = req.body || {};
    const targetFormat = ALLOWED_AUDIO_FORMATS.has(String(reqFormat || '').toLowerCase())
      ? String(reqFormat).toLowerCase()
      : 'mp3';
    const targetBitrate = ALLOWED_AUDIO_BITRATES.has(String(reqBitrate || '').toLowerCase())
      ? String(reqBitrate).toLowerCase()
      : '320k';
    let videoId = extractVideoId(id || trackId);
    if (!videoId && (title || artist)) {
      videoId = await findYouTubeVideoId(title || '', artist || '');
    }
    if (!videoId) {
      return res.status(400).json({ ok: false, error: 'Could not resolve YouTube video ID' });
    }

    const category = detectSongCategory({ title, artist, album, categoryHint, searchQuery });
    const baseDownloadsDir = await getDownloadDir('audio');
    const safeCategory = category.replace(/[<>:"/\\|?*]+/g, '').trim() || 'Other Downloads';
    const categoryDir = path.join(baseDownloadsDir, safeCategory);
    if (!fs.existsSync(categoryDir)) fs.mkdirSync(categoryDir, { recursive: true });

    // Auto-skip duplicate downloads (check DB record + existing file in root or any category folder)
    const existingMedia = await Media.findOne({ id: `download-${videoId}` });
    if (existingMedia?.filePath && fs.existsSync(existingMedia.filePath)) {
      return res.json({
        ok: true,
        skipped: true,
        media: existingMedia,
        filePath: existingMedia.filePath,
        category: existingMedia.category || category,
        message: 'Already downloaded — skipped',
      });
    }

    const existingDiskFile = findExistingDownloadedFile(baseDownloadsDir, videoId);
    if (existingDiskFile) {
      const stat = fs.statSync(existingDiskFile);
      const ext = path.extname(existingDiskFile);
      const syncedMedia = await Media.findOneAndUpdate(
        { filePath: existingDiskFile },
        {
          id: `download-${videoId}`,
          title: title || path.basename(existingDiskFile, ext),
          artist: artist || 'YouTube',
          album: album || category,
          category,
          duration: Number(duration) || 0,
          filePath: existingDiskFile,
          fileName: path.basename(existingDiskFile),
          fileSize: stat.size,
          format: ext.slice(1) || 'm4a',
          type: 'audio',
          thumbnail: thumbnail || `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
          isDownloaded: true,
          dateAdded: new Date().toISOString(),
        },
        { upsert: true, new: true }
      );
      return res.json({
        ok: true,
        skipped: true,
        media: syncedMedia,
        filePath: existingDiskFile,
        category,
        message: 'Already downloaded — skipped',
      });
    }

    const safeName = `${title || 'Track'} - ${artist || 'YouTube'}`
      .replace(/[<>:"/\\|?*]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);

    let rawFilePath = null;
    let ext = '.m4a';
    let downloadedViaYtDlp = false;

    // Primary: Download directly via yt-dlp (immune to most YouTube 403 / PO-token blocks)
    try {
      const ytdlpRaw = path.join(categoryDir, `.tmp-${videoId}-${Date.now()}.m4a`);
      const ok = await downloadWithYtDlp(videoId, ytdlpRaw);
      if (ok) {
        rawFilePath = ytdlpRaw;
        ext = '.m4a';
        downloadedViaYtDlp = true;
      } else if (fs.existsSync(ytdlpRaw)) {
        fs.unlinkSync(ytdlpRaw);
      }
    } catch (ytErr) {
      console.warn(`yt-dlp download failed for ${videoId}, falling back to HTTP stream:`, ytErr.message);
    }

    if (!downloadedViaYtDlp) {
      let stream = null;
      let lastDlErr = null;

      for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt > 0) invalidateStreamCache(videoId);
        stream = await getYouTubeAudioStream(videoId, { skipYtdl: attempt > 0 });
        if (!stream?.url) {
          if (attempt === 1) {
            return res.status(404).json({ ok: false, error: 'No downloadable audio stream found' });
          }
          continue;
        }

        ext = stream.mimeType?.includes('webm') ? '.webm' : '.m4a';
        rawFilePath = path.join(categoryDir, `.tmp-${videoId}-${Date.now()}${ext}`);
        const total = Number(stream.contentLength) || 0;
        const CHUNK = 1024 * 1024;
        const writeStream = fs.createWriteStream(rawFilePath);

        try {
          if (total > 0) {
            for (let start = 0; start < total; start += CHUNK) {
              const end = Math.min(start + CHUNK - 1, total - 1);
              const chunkRes = await axios.get(stream.url, {
                headers: { 'User-Agent': stream.ua, Range: `bytes=${start}-${end}` },
                responseType: 'arraybuffer',
                timeout: 20000,
              });
              writeStream.write(Buffer.from(chunkRes.data));
            }
          } else {
            const fullRes = await axios.get(stream.url, {
              headers: { 'User-Agent': stream.ua },
              responseType: 'arraybuffer',
              timeout: 30000,
            });
            writeStream.write(Buffer.from(fullRes.data));
          }
          await new Promise((resolve, reject) => {
            writeStream.end(resolve);
            writeStream.on('error', reject);
          });
          lastDlErr = null;
          break;
        } catch (dlErr) {
          writeStream.destroy();
          if (rawFilePath && fs.existsSync(rawFilePath)) fs.unlinkSync(rawFilePath);
          lastDlErr = dlErr;
          if (dlErr?.response?.status === 403 && attempt === 0) {
            console.warn(`403 on download for ${videoId}, refreshing stream and retrying...`);
            continue;
          }
          throw dlErr;
        }
      }

      if (lastDlErr) throw lastDlErr;
    }

    const outExt = targetFormat === 'original' ? ext : `.${targetFormat}`;
    const targetOutPath = path.join(categoryDir, `${safeName} [${videoId}]${outExt}`);
    let filePath = path.join(categoryDir, `${safeName} [${videoId}]${ext}`);
    let finalFormat = ext.slice(1);

    if (targetFormat === 'original') {
      fs.renameSync(rawFilePath, filePath);
    } else {
      // Convert to selected format/bitrate + embed YouTube cover art & metadata
      try {
        await embedAudioCoverAndTags(rawFilePath, targetOutPath, {
          videoId,
          title: title || safeName,
          artist: artist || 'YouTube',
          album: album || category,
          category,
          thumbUrl: thumbnail,
          format: targetFormat,
          bitrate: targetBitrate,
        });
        if (fs.existsSync(rawFilePath)) fs.unlinkSync(rawFilePath);
        filePath = targetOutPath;
        finalFormat = targetFormat;
      } catch (embedErr) {
        console.warn('Convert/embed skipped, keeping raw audio:', embedErr.message);
        if (fs.existsSync(targetOutPath)) {
          try { fs.unlinkSync(targetOutPath); } catch (_) {}
        }
        fs.renameSync(rawFilePath, filePath);
      }
    }

    const stat = fs.statSync(filePath);
    const mediaDoc = await Media.findOneAndUpdate(
      { filePath },
      {
        id: `download-${videoId}`,
        title: title || safeName,
        artist: artist || 'YouTube',
        album: album || category,
        category,
        duration: Number(duration) || 0,
        filePath,
        fileName: path.basename(filePath),
        fileSize: stat.size,
        format: finalFormat,
        type: 'audio',
        thumbnail: thumbnail || `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
        isDownloaded: true,
        dateAdded: new Date().toISOString(),
      },
      { upsert: true, new: true }
    );

    // Auto-organize into a matching category playlist while keeping the track in All Music
    const catSlug = category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const catPlaylistId = `cat-${catSlug}`;
    const allPlaylists = await Playlist.find({});
    let catPlaylist = allPlaylists.find(
      (p) => p.id === catPlaylistId || (p.name || '').toLowerCase() === category.toLowerCase()
    );
    if (!catPlaylist) {
      catPlaylist = await Playlist.create({
        id: catPlaylistId,
        name: category,
        description: `Auto-saved ${category} downloads`,
        mediaIds: [mediaDoc.id],
        createdAt: new Date().toISOString(),
      });
    } else {
      const existingDoc = await Playlist.findOne({ id: catPlaylist.id });
      if (existingDoc && !existingDoc.mediaIds.includes(mediaDoc.id)) {
        existingDoc.mediaIds.push(mediaDoc.id);
        await existingDoc.save();
        catPlaylist = existingDoc;
      }
    }

    return res.json({ ok: true, media: mediaDoc, filePath, category, playlist: catPlaylist });
  } catch (err) {
    console.error('Download error:', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

const LOCAL_MIME_TYPES = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wma': 'audio/x-ms-wma',
  '.webm': 'audio/webm',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.mov': 'video/quicktime',
};

// ─── Local File Streaming Route (Desktop App — Range + Unicode/# safe) ───────
app.get('/api/local-file', async (req, res) => {
  const filePath = req.query.path;
  if (!filePath || typeof filePath !== 'string') {
    return res.status(400).json({ error: 'Missing file path' });
  }
  let resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    // Fallback: if the user moved/reorganized a downloaded song, find it by [videoId] inside current downloads dir
    const idMatch = path.basename(filePath).match(/\[([a-zA-Z0-9_-]{11})\]/);
    if (idMatch) {
      const baseDir = await getDownloadDir('audio');
      const relocated = findExistingDownloadedFile(baseDir, idMatch[1]);
      if (relocated && fs.existsSync(relocated)) {
        resolved = relocated;
      }
    }
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return res.status(404).json({ error: 'File not found' });
  }

  const stat = fs.statSync(resolved);
  const fileSize = stat.size;
  const ext = path.extname(resolved).toLowerCase();
  const contentType = LOCAL_MIME_TYPES[ext] || 'application/octet-stream';

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', contentType);

  const range = req.headers.range;
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? Math.min(parseInt(parts[1], 10), fileSize - 1) : fileSize - 1;
    if (isNaN(start) || start >= fileSize || start > end) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', end - start + 1);
    const stream = fs.createReadStream(resolved, { start, end });
    stream.on('error', () => { if (!res.headersSent) res.status(500).end(); });
    return stream.pipe(res);
  }

  res.setHeader('Content-Length', fileSize);
  const stream = fs.createReadStream(resolved);
  stream.on('error', () => { if (!res.headersSent) res.status(500).end(); });
  return stream.pipe(res);
});

// ─── Server Start ────────────────────────────────────────────────────────────
export async function startServer({ port = PORT, userDataDir = null } = {}) {
  await connectDb(userDataDir);
  return new Promise((resolve) => {
    const server = app.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      console.log(`Server listening on http://127.0.0.1:${actualPort}`);
      resolve({ server, port: actualPort });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
