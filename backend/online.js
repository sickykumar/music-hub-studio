import axios from 'axios';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execFile, spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { Ytdl } from '@distube/ytdl-core';

const __onlineDir = path.dirname(fileURLToPath(import.meta.url));
const ytdl = new Ytdl();

export function getYtDlpPath() {
  const candidates = [
    process.env.YTDLP_PATH,
    path.join(__onlineDir, 'bin', 'yt-dlp.exe'),
    path.join(__onlineDir, 'bin', 'yt-dlp'),
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function runYtDlp(args, timeout = 25000) {
  return new Promise((resolve, reject) => {
    const bin = getYtDlpPath();
    if (!bin) return reject(new Error('yt-dlp binary not found'));
    execFile(bin, args, { timeout, maxBuffer: 8 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr?.trim() || err.message));
      resolve({ stdout: String(stdout || '').trim(), stderr: String(stderr || '').trim() });
    });
  });
}

async function resolveAudioWithYtDlp(videoId) {
  const bin = getYtDlpPath();
  if (!bin) return null;
  const { stdout } = await runYtDlp([
    '--no-warnings',
    '--no-playlist',
    '-f', 'bestaudio[ext=m4a]/bestaudio',
    '--print', '%(url)s\n%(ext)s\n%(filesize,filesize_approx)s\n%(http_headers.User-Agent)s',
    `https://www.youtube.com/watch?v=${videoId}`,
  ], 20000);
  const lines = stdout.split(/\r?\n/).map((l) => l.trim());
  const url = lines[0];
  if (!url || !url.startsWith('http')) return null;
  const ext = (lines[1] || 'm4a').toLowerCase();
  const sizeVal = Number(lines[2]);
  const realUa = lines[3] && lines[3] !== 'NA'
    ? lines[3]
    : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';
  return {
    url,
    ua: realUa,
    mimeType: ext === 'webm' ? 'audio/webm' : 'audio/mp4',
    contentLength: Number.isFinite(sizeVal) && sizeVal > 0 ? String(sizeVal) : null,
    engine: 'yt-dlp',
  };
}

export function spawnYtDlpAudioStream(videoId) {
  const bin = getYtDlpPath();
  if (!bin) return null;
  return spawn(bin, [
    '--no-warnings',
    '--no-playlist',
    '-f', 'bestaudio[ext=m4a]/bestaudio',
    '-o', '-',
    `https://www.youtube.com/watch?v=${videoId}`,
  ], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
}

export async function downloadWithYtDlp(videoId, outputPath) {
  const bin = getYtDlpPath();
  if (!bin) return false;
  await runYtDlp([
    '--no-warnings',
    '--no-playlist',
    '--no-part',
    '-f', 'bestaudio[ext=m4a]/bestaudio',
    '-o', outputPath,
    `https://www.youtube.com/watch?v=${videoId}`,
  ], 180000);
  return fs.existsSync(outputPath) && fs.statSync(outputPath).size > 10000;
}

export async function getYtDlpVersion() {
  const bin = getYtDlpPath();
  if (!bin) return null;
  try {
    const { stdout } = await runYtDlp(['--version'], 10000);
    return stdout || null;
  } catch {
    return null;
  }
}

export async function updateYtDlpBinary() {
  const binDir = path.join(__onlineDir, 'bin');
  if (!fs.existsSync(binDir)) fs.mkdirSync(binDir, { recursive: true });
  const target = getYtDlpPath() || path.join(binDir, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');

  if (fs.existsSync(target)) {
    try {
      const { stdout, stderr } = await runYtDlp(['-U'], 120000);
      const version = await getYtDlpVersion();
      return { ok: true, version, message: stdout || stderr || 'yt-dlp updated' };
    } catch (_) {
      // Fallback: download fresh binary directly from official GitHub release
    }
  }

  const dlUrl = process.platform === 'win32'
    ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
    : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp';
  const res = await axios.get(dlUrl, { responseType: 'arraybuffer', timeout: 120000 });
  fs.writeFileSync(target, Buffer.from(res.data));
  const version = await getYtDlpVersion();
  return { ok: true, version, message: `Installed yt-dlp ${version || 'latest'}` };
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

const INVIDIOUS_INSTANCES = [
  'https://inv.zoomerville.com',
  'https://invidious.projectsegfau.lt',
  'https://invidious.no-logs.com',
  'https://iv.melmac.space',
  'https://invidious.slipfox.xyz'
];

const INNERTUBE_CLIENTS = [
  {
    context: {
      client: {
        clientName: 'IOS',
        clientVersion: '20.10.4',
        deviceModel: 'iPhone16,2',
        osName: 'iPhone',
        osVersion: '18.3.2.22D82'
      }
    },
    ua: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X)'
  },
  {
    context: {
      client: {
        clientName: 'ANDROID',
        clientVersion: '20.10.38',
        androidSdkVersion: 30,
        osName: 'Android',
        osVersion: '11'
      }
    },
    ua: 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip'
  }
];

// Cache resolved googlevideo URLs briefly so Range requests during playback don't re-query Innertube
const streamCache = new Map();
const STREAM_CACHE_TTL_MS = 5 * 60 * 1000;

export function extractVideoId(trackId) {
  if (!trackId || typeof trackId !== 'string') return null;
  const match = trackId.match(/(?:online-)?youtube-([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : (/^[a-zA-Z0-9_-]{11}$/.test(trackId) ? trackId : null);
}

export async function findYouTubeVideoId(title, artist) {
  const searchQuery = [artist, title, 'audio'].filter(Boolean).join(' ');
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`;
  const searchRes = await axios.get(searchUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    },
    timeout: 10000
  });
  const videoIdMatch = String(searchRes.data).match(/\/watch\?v=([a-zA-Z0-9_-]{11})/);
  return videoIdMatch ? videoIdMatch[1] : null;
}

export function invalidateStreamCache(videoId) {
  if (videoId) streamCache.delete(videoId);
}

export async function getYouTubeAudioStream(videoId, { skipYtdl = false } = {}) {
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

  if (!skipYtdl) {
    const cached = streamCache.get(videoId);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data;
    }

    // Primary: yt-dlp (industry-standard, solves YouTube n-challenge & PO-token — minimal 403s)
    try {
      const ytdlpData = await resolveAudioWithYtDlp(videoId);
      if (ytdlpData?.url) {
        if (streamCache.size >= 100) {
          const oldestKey = streamCache.keys().next().value;
          streamCache.delete(oldestKey);
        }
        streamCache.set(videoId, { data: ytdlpData, expiresAt: Date.now() + STREAM_CACHE_TTL_MS });
        return ytdlpData;
      }
    } catch (err) {
      console.warn('yt-dlp stream resolve failed, falling back:', err.message);
    }

    // Secondary: @distube/ytdl-core
    try {
      const info = await ytdl.getInfo(`https://www.youtube.com/watch?v=${videoId}`);
      const audioFormats = (info.formats || [])
        .filter(f => f.hasAudio && !f.hasVideo && f.url)
        .sort((a, b) => {
          const aMp4 = a.mimeType?.includes('audio/mp4') ? 1 : 0;
          const bMp4 = b.mimeType?.includes('audio/mp4') ? 1 : 0;
          if (aMp4 !== bMp4) return bMp4 - aMp4;
          return (b.audioBitrate || b.bitrate || 0) - (a.audioBitrate || a.bitrate || 0);
        });

      const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';
      for (const candidate of audioFormats) {
        try {
          // Probe 1 byte so 403 URLs are never returned or cached
          await axios.get(candidate.url, {
            headers: { 'User-Agent': ua, Range: 'bytes=0-0' },
            responseType: 'arraybuffer',
            timeout: 5000
          });
          const data = {
            url: candidate.url,
            ua,
            mimeType: candidate.mimeType?.split(';')[0] || 'audio/mp4',
            contentLength: candidate.contentLength || null
          };
          if (streamCache.size >= 100) {
            const oldestKey = streamCache.keys().next().value;
            streamCache.delete(oldestKey);
          }
          streamCache.set(videoId, { data, expiresAt: Date.now() + STREAM_CACHE_TTL_MS });
          return data;
        } catch (_) {
          // Try next ytdl format or fall through to Innertube clients
        }
      }
    } catch (err) {
      console.warn('ytdl.getInfo failed, falling back to Innertube:', err.message);
    }
  }

  // Fallback: direct Innertube clients
  for (const client of INNERTUBE_CLIENTS) {
    try {
      const res = await axios.post(
        'https://www.youtube.com/youtubei/v1/player?prettyPrint=false',
        {
          videoId,
          context: client.context,
          contentCheckOk: true,
          racyCheckOk: true
        },
        {
          headers: {
            'User-Agent': client.ua,
            'Content-Type': 'application/json'
          },
          timeout: 8000
        }
      );

      if (res.data?.playabilityStatus?.status !== 'OK') continue;

      const formats = res.data?.streamingData?.adaptiveFormats || [];
      const audioFormats = formats
        .filter(f => f.mimeType?.startsWith('audio/') && f.url)
        .sort((a, b) => {
          // Prefer audio/mp4 (m4a) for universal HTML5 Audio compatibility, then highest bitrate
          const aMp4 = a.mimeType.includes('audio/mp4') ? 1 : 0;
          const bMp4 = b.mimeType.includes('audio/mp4') ? 1 : 0;
          if (aMp4 !== bMp4) return bMp4 - aMp4;
          return (b.bitrate || 0) - (a.bitrate || 0);
        });

      for (const candidate of audioFormats) {
        try {
          // Probe 1 byte to confirm googlevideo doesn't 403 this client/format before caching
          await axios.get(candidate.url, {
            headers: {
              'User-Agent': client.ua,
              Range: 'bytes=0-0'
            },
            responseType: 'arraybuffer',
            timeout: 5000
          });

          const data = {
            url: candidate.url,
            ua: client.ua,
            mimeType: candidate.mimeType.split(';')[0] || 'audio/mp4',
            contentLength: candidate.contentLength || null
          };
          if (streamCache.size >= 100) {
            const oldestKey = streamCache.keys().next().value;
            streamCache.delete(oldestKey);
          }
          streamCache.set(videoId, { data, expiresAt: Date.now() + STREAM_CACHE_TTL_MS });
          return data;
        } catch (_) {
          // Try next audio format or next Innertube client
        }
      }
    } catch (_) {
      // Try next Innertube client
    }
  }

  return null;
}

async function resolveCobaltStream(title, artist, trackId = null) {
  try {
    let videoId = extractVideoId(trackId);
    if (!videoId) {
      videoId = await findYouTubeVideoId(title, artist);
    }
    if (!videoId) throw new Error('No YouTube video ID found');

    const stream = await getYouTubeAudioStream(videoId);
    if (!stream?.url) throw new Error('No playable audio stream found');
    return stream.url;
  } catch (err) {
    console.error('resolveCobaltStream failed:', err.message);
    return null;
  }
}

const COMPILATION_RE = /\b(jukebox|mashup|non[\s-]?stop|megamix|medley|back\s*to\s*back|full\s*album|all\s*songs|top\s*\d+|best\s*of|playlist|audio\s*jukebox|1\s*hour|30\s*min)\b/i;

function isSingleSong(track) {
  if (!track || !track.title) return false;
  if (track.duration < 60 || track.duration > 540) return false; // 1 min – 9 min single songs
  if (COMPILATION_RE.test(track.title)) return false;
  return true;
}

async function searchWithInstance(base, query, page = 1) {
  const url = `${base}/api/v1/search?q=${encodeURIComponent(query)}&type=video&fields=videoId,title,author,lengthSeconds,videoThumbnails&page=${page}`;
  const res = await axios.get(url, {
    timeout: 3000,
    headers: { 'User-Agent': 'MusicHubPlayer/2.0' },
  });
  if (!Array.isArray(res.data) || res.data.length === 0) throw new Error("Empty");
  
  return res.data.map(item => ({
    id: `youtube-${item.videoId}`,
    title: item.title || 'Unknown Title',
    artist: item.author || 'Unknown Artist',
    album: 'YouTube Release',
    thumbnail: item.videoThumbnails?.find(t => t.quality === 'medium')?.url || item.videoThumbnails?.[0]?.url || `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`,
    duration: item.lengthSeconds || 0,
    previewUrl: null,
    source: 'youtube',
  })).filter(isSingleSong).slice(0, 40);
}

async function searchWithHtml(query) {
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%3D%3D`;
  const res = await axios.get(searchUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
    },
    timeout: 5000
  });
  const html = res.data;
  const startIdx = html.indexOf('var ytInitialData = ');
  if (startIdx === -1) throw new Error('ytInitialData not found');
  const jsonStart = html.indexOf('{', startIdx);
  const scriptEndIdx = html.indexOf('</script>', jsonStart);
  let rawJson = html.slice(jsonStart, scriptEndIdx).trim();
  if (rawJson.endsWith(';')) rawJson = rawJson.slice(0, -1).trim();
  const data = JSON.parse(rawJson);
  const contents = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
    ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];

  return contents.map(item => {
    const video = item.videoRenderer;
    if (!video) return null;
    const videoId = video.videoId;
    const title = video.title?.runs?.[0]?.text || '';
    const artist = video.ownerText?.runs?.[0]?.text || 'Unknown Artist';
    const durationText = video.lengthText?.simpleText || '';
    let duration = 0;
    if (durationText) {
      const parts = durationText.split(':').map(Number);
      if (parts.length === 3) duration = parts[0] * 3600 + parts[1] * 60 + parts[2];
      else if (parts.length === 2) duration = parts[0] * 60 + parts[1];
    }
    return {
      id: `youtube-${videoId}`,
      title,
      artist,
      album: 'YouTube Release',
      thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
      duration,
      previewUrl: null,
      source: 'youtube'
    };
  }).filter(isSingleSong).slice(0, 40);
}

const PAGE_QUERY_SUFFIXES = ['', 'latest hits', 'new release', 'popular music', 'top viral', 'official audio', 'superhit', 'fresh tracks'];

export async function searchYouTube(query, page = 1) {
  const dedupe = (lists) => {
    const seen = new Set();
    const out = [];
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (item?.id && !seen.has(item.id)) {
          seen.add(item.id);
          out.push(item);
        }
      }
    }
    return out;
  };

  if (page === 1) {
    // Run 2 YouTube HTML queries + Invidious in parallel so every category starts rich (~25-40 tracks)
    const htmlTasks = [
      searchWithHtml(query),
      searchWithHtml(`${query} latest`),
    ];
    const invTasks = INVIDIOUS_INSTANCES.map((base) => searchWithInstance(base, query, 1));
    const settled = await Promise.allSettled([...htmlTasks, ...invTasks]);
    const lists = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    const merged = dedupe(lists);
    if (merged.length > 0) return merged.slice(0, 40);
    return [];
  }

  // For page > 1, combine varied HTML search + Invidious pagination so refill never dries up
  const suffix = PAGE_QUERY_SUFFIXES[(page - 1) % PAGE_QUERY_SUFFIXES.length] || `part ${page}`;
  const tasks = [
    searchWithHtml(`${query} ${suffix}`.trim()),
    ...INVIDIOUS_INSTANCES.map((base) => searchWithInstance(base, query, page)),
  ];
  const settled = await Promise.allSettled(tasks);
  const lists = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  return dedupe(lists).slice(0, 40);
}

export { resolveCobaltStream };

const videoStreamCache = new Map();

export function invalidateVideoCache(videoId) {
  if (videoId) videoStreamCache.delete(videoId);
}

export async function getYouTubeVideoStreams(videoId) {
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

  const cached = videoStreamCache.get(videoId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  try {
    const info = await ytdl.getInfo(`https://www.youtube.com/watch?v=${videoId}`);
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

    // Strictly 720p and higher (height >= 720)
    const candidates = (info.formats || []).filter(
      (f) => f.hasVideo && (f.height || 0) >= 720 && f.url
    );

    const byHeight = new Map();
    for (const f of candidates) {
      const h = f.height;
      const prev = byHeight.get(h);
      const score = (x) => {
        let s = 0;
        if (x.hasAudio) s += 100;
        if (x.codecs?.includes('avc1')) s += 50;
        else if (x.codecs?.includes('vp9')) s += 20;
        if (x.mimeType?.includes('video/mp4')) s += 15;
        return s;
      };
      if (!prev || score(f) > score(prev)) {
        byHeight.set(h, f);
      }
    }

    const qualities = Array.from(byHeight.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([h, f]) => ({
        itag: f.itag,
        label: `${h}p`,
        height: h,
        hasAudio: Boolean(f.hasAudio),
        mimeType: f.mimeType?.split(';')[0] || 'video/mp4',
        contentLength: f.contentLength || null,
        url: f.url,
        ua,
      }));

    if (qualities.length > 0) {
      const data = { qualities };
      if (videoStreamCache.size >= 50) {
        const oldestKey = videoStreamCache.keys().next().value;
        videoStreamCache.delete(oldestKey);
      }
      videoStreamCache.set(videoId, { data, expiresAt: Date.now() + STREAM_CACHE_TTL_MS });
      return data;
    }
  } catch (err) {
    console.warn('getYouTubeVideoStreams failed:', err.message);
  }
  return null;
}
