import axios from 'axios';

const FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
];

export function isGeminiEnabled(settings) {
  return Boolean(settings?.geminiApiKey && String(settings.geminiApiKey).trim().length > 10);
}

async function callGeminiRaw(apiKey, preferredModel, promptOrParts) {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error('Gemini API key is not configured.');

  const parts = Array.isArray(promptOrParts) ? promptOrParts : [{ text: promptOrParts }];

  const modelsToTry =
    preferredModel && preferredModel !== 'auto'
      ? [preferredModel, ...FALLBACK_MODELS.filter((m) => m !== preferredModel)]
      : FALLBACK_MODELS;

  let lastError = null;
  for (const model of modelsToTry) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await axios.post(
        url,
        {
          contents: [{ parts }],
          generationConfig: { temperature: 0.7 },
        },
        { timeout: 15000 }
      );
      const text = res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return { text, modelUsed: model };
    } catch (err) {
      lastError = err;
      const status = err.response?.status;
      // Invalid API key or quota/auth error — don't waste retries on other models
      if (status === 400 || status === 401 || status === 403) {
        throw new Error(err.response?.data?.error?.message || 'Invalid or unauthorized Gemini API key');
      }
    }
  }
  throw new Error(lastError?.response?.data?.error?.message || lastError?.message || 'Gemini request failed');
}

function extractJson(text) {
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {}

  const firstObj = cleaned.indexOf('{');
  const firstArr = cleaned.indexOf('[');

  // If an array starts before any object (e.g. [{"id":...}, {"id":...}]), parse the outer array
  if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
    const lastArr = cleaned.lastIndexOf(']');
    if (lastArr > firstArr) {
      return JSON.parse(cleaned.slice(firstArr, lastArr + 1));
    }
  }

  if (firstObj !== -1) {
    const lastObj = cleaned.lastIndexOf('}');
    if (lastObj > firstObj) {
      return JSON.parse(cleaned.slice(firstObj, lastObj + 1));
    }
  }

  return JSON.parse(cleaned);
}

export async function testGeminiConnection(apiKey, preferredModel = 'auto') {
  try {
    const { modelUsed } = await callGeminiRaw(apiKey, preferredModel, 'Reply with just the word: OK');
    return { ok: true, modelUsed };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function generateAiPlaylist(apiKey, preferredModel, userPrompt) {
  const prompt = `You are an expert music curator. Create a playlist of 8 real, popular songs matching this request: "${userPrompt}".
Return ONLY valid JSON with this exact shape:
{"title":"Short catchy playlist name","vibe":"2-4 word vibe tag","tracks":[{"title":"Song Title","artist":"Artist Name"}]}`;
  const { text, modelUsed } = await callGeminiRaw(apiKey, preferredModel, prompt);
  const parsed = extractJson(text);
  return {
    title: parsed.title || 'AI Custom Mix',
    vibe: parsed.vibe || 'Curated by Gemini',
    tracks: Array.isArray(parsed.tracks) ? parsed.tracks.slice(0, 10) : [],
    modelUsed,
  };
}

export async function generateAiUpNext(apiKey, preferredModel, currentTrack, recentHistory = []) {
  const recent = recentHistory.slice(0, 5).map((h) => `${h.title}`).join(', ');
  const prompt = `Suggest 5 real songs that flow naturally right after "${currentTrack.title}" by "${currentTrack.artist || 'Unknown'}".
${recent ? `Avoid repeating these recent tracks: ${recent}.` : ''}
Return ONLY a valid JSON array: [{"title":"Song Title","artist":"Artist Name"}]`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  const parsed = extractJson(text);
  return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
}

export async function generateMusicRecap(apiKey, preferredModel, stats) {
  const prompt = `Create a fun, modern Music Recap for a listener with these stats:
- Total tracks in library: ${stats.libraryCount}
- Total plays in history: ${stats.historyCount}
- Favorites count: ${stats.favoritesCount}
- Top artists: ${stats.topArtists.join(', ') || 'Various'}
- Recent songs: ${stats.recentTitles.join(', ') || 'None yet'}

Return ONLY valid JSON with this exact shape:
{"persona":"2-3 word Music Persona title","headline":"Short punchy 1-line music recap headline","topVibe":"2-3 word vibe","summary":"2 concise sentences describing their listening taste","mixQueries":["search query 1","search query 2","search query 3"]}`;
  const { text, modelUsed } = await callGeminiRaw(apiKey, preferredModel, prompt);
  const parsed = extractJson(text);
  return { ...parsed, modelUsed };
}

export async function generateTrackInsights(apiKey, preferredModel, track) {
  const prompt = `Give brief music metadata for "${track.title}" by "${track.artist || 'Unknown'}".
Return ONLY valid JSON: {"mood":"2-3 words","genre":"Genre","story":"1-2 interesting sentences about this track or its vibe"}`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  return extractJson(text);
}

export async function interpretVoicePrompt(apiKey, preferredModel, transcript) {
  const prompt = `You are a voice music assistant. Interpret this spoken user command (may be English, Hindi, or Hinglish): "${transcript}".
Return ONLY valid JSON with one of these actions:
- {"action":"pause"} (if user wants to stop/pause music, e.g. "band karo", "stop", "pause", "ruk jao")
- {"action":"resume"} (if user wants to resume/start current song, e.g. "chalu karo", "resume", "play again")
- {"action":"next"} (if user wants next song, e.g. "next", "agla gana")
- {"action":"prev"} (if user wants previous song, e.g. "previous", "pichla")
- {"action":"play_query","query":"clean YouTube search query for the song/artist/mood"} (if user is asking for a specific song, artist, or mood)`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  return extractJson(text);
}

export async function findSongFromMemory(apiKey, preferredModel, clue) {
  const prompt = `A user remembers a song vaguely by broken lyrics, scene, or story: "${clue}".
Identify the single most likely real song (Hindi, Bhojpuri, Magahi, Khortha, or English).
Return ONLY valid JSON:
{"title":"Exact Song Title","artist":"Artist Name","reason":"1 short sentence explaining why this matches","searchQuery":"Best YouTube search query for this exact song"}`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  return extractJson(text);
}

export async function findSameVibeCrossLanguage(apiKey, preferredModel, track, targetLanguage) {
  const prompt = `The user is listening to "${track.title}" by "${track.artist || 'Unknown'}".
Suggest 6 real ${targetLanguage} songs that match the EXACT same mood, tempo, and emotional vibe.
Return ONLY a valid JSON array: [{"title":"Song Title","artist":"Artist Name"}]`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  const parsed = extractJson(text);
  return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
}

export async function recommendAutoEq(apiKey, preferredModel, track) {
  const prompt = `Choose the best audio equalizer preset and spatial setting for "${track.title}" by "${track.artist || 'Unknown'}".
Allowed presetId values ONLY: "crystal-bass", "flat", "bass-booster", "vocal-booster", "rock", "electronic", "jazz".
Allowed atmosMode values ONLY: "music", "movie", "spatial".
Return ONLY valid JSON:
{"presetId":"crystal-bass","dolbyAtmos":false,"atmosMode":"music","reason":"Short 1-line sound engineering reason"}`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  return extractJson(text);
}

export async function generateRjIntro(apiKey, preferredModel, track) {
  const prompt = `Write a short, warm 1-sentence radio RJ intro (natural Hinglish/English, max 18 words) introducing the song "${track.title}" by "${track.artist || 'Unknown'}".
Return ONLY valid JSON: {"line":"RJ intro sentence"}`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  return extractJson(text);
}

export async function buildRoutineMix(apiKey, preferredModel, routinePrompt) {
  const prompt = `Create a music routine based on: "${routinePrompt}".
Extract the timer duration in minutes (default 20 if not specified, min 5, max 120) and 6 real songs matching the routine mood.
Return ONLY valid JSON:
{"title":"Routine Title","durationMinutes":20,"tracks":[{"title":"Song Title","artist":"Artist Name"}]}`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  return extractJson(text);
}

export async function generateDualMoodMix(apiKey, preferredModel, moodA, moodB) {
  const prompt = `Blend two music vibes equally: 50% "${moodA}" and 50% "${moodB}".
Create an 8-song playlist that transitions smoothly between both vibes.
Return ONLY valid JSON:
{"title":"Fusion Mix Title","tracks":[{"title":"Song Title","artist":"Artist Name"}]}`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  const parsed = extractJson(text);
  return {
    title: parsed.title || `${moodA} × ${moodB}`,
    tracks: Array.isArray(parsed.tracks) ? parsed.tracks.slice(0, 8) : [],
  };
}

export async function cleanLibraryMetadata(apiKey, preferredModel, items) {
  const compact = items.slice(0, 15).map((m) => ({ id: m.id, raw: m.fileName || m.title }));
  const prompt = `Clean these messy local music filenames into proper Song Title and Artist Name (remove bitrate, brackets, underscores, website tags, ".mp3", etc.).
Input: ${JSON.stringify(compact)}
Return ONLY a valid JSON array: [{"id":"same id","title":"Clean Song Title","artist":"Clean Artist Name"}]`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  const parsed = extractJson(text);
  return Array.isArray(parsed) ? parsed : [];
}

export async function generateTimeOfDayMix(apiKey, preferredModel, timeSlot, localTimeStr) {
  const prompt = `It is currently ${timeSlot} (${localTimeStr}). Create a 7-song playlist (mix of Hindi, Bhojpuri, or English hits) that fits this exact time of day.
Return ONLY valid JSON:
{"title":"Playlist Title","vibe":"2-3 word vibe","greeting":"Short 1-line Hinglish/English greeting for ${timeSlot}","tracks":[{"title":"Song Title","artist":"Artist Name"}]}`;
  const { text } = await callGeminiRaw(apiKey, preferredModel, prompt);
  const parsed = extractJson(text);
  return {
    title: parsed.title || `${timeSlot} Smart Mix`,
    vibe: parsed.vibe || timeSlot,
    greeting: parsed.greeting || `Perfect ${timeSlot} vibes ready!`,
    tracks: Array.isArray(parsed.tracks) ? parsed.tracks.slice(0, 8) : [],
  };
}

export async function interpretVoiceAudio(apiKey, preferredModel, audioBase64, mimeType = 'audio/webm') {
  const prompt = `Listen to this voice command for a music player (it may be in Hindi, Hinglish, Bhojpuri, or English).
Transcribe what the user said and map it to one action:
- "pause" (e.g. "band karo", "pause", "stop", "ruk jao")
- "resume" (e.g. "chalu karo", "resume", "play")
- "next" (e.g. "next", "agla gaana", "skip")
- "prev" (e.g. "previous", "pichla", "back")
- "mute" (e.g. "mute", "unmute", "chup")
- "play" with a clean YouTube search query if they asked for a song/artist/mood.
Return ONLY valid JSON:
{"transcript":"what user said","action":"play|pause|resume|next|prev|mute","query":"clean song search query if action is play else empty"}`;

  const { text } = await callGeminiRaw(apiKey, preferredModel, [
    { text: prompt },
    { inlineData: { mimeType, data: audioBase64 } },
  ]);
  return extractJson(text);
}
