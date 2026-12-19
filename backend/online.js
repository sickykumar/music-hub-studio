import axios from 'axios';
import crypto from 'crypto';
import { Ytdl } from '@distube/ytdl-core';

const ytdl = new Ytdl();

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
const STREAM_CACHE_TTL_MS = 30 * 60 * 1000;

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

export async function getYouTubeAudioStream(videoId) {
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

  const cached = streamCache.get(videoId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  // Primary: @distube/ytdl-core (handles n-challenge & PO token so all chunks play without 403)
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
