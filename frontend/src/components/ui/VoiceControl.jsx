import { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Loader2 } from 'lucide-react';
import { usePlayer } from '../../hooks/usePlayer.jsx';
import { useSettings } from '../../hooks/useSettings.jsx';
import { useToast } from './Toast.jsx';
import { ipc } from '../../utils/ipc.js';
import { isGeminiEnabled, interpretVoicePrompt, interpretVoiceAudio } from '../../utils/gemini.js';

const PAUSE_WORDS = /\b(stop|pause|band|bund|rok|ruk|off)\b/i;
const RESUME_WORDS = /\b(resume|chalu|chaloo|challu|start|continue)\b/i;
const FILLER_WORDS = /\b(song|songs|gaana|gana|music|ko|ka|ki|karo|kar|do|jao|please|pls|abhi|the|this|that)\b/gi;

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function VoiceControl() {
  const { isPlaying, volume, changeVolume, togglePlay, playNext, playPrev, playMedia, toggleMute } = usePlayer();
  const { settings } = useSettings();
  const toast = useToast();

  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const recRef = useRef(null);
  const stopCaptureRef = useRef(null);
  const isPlayingRef = useRef(isPlaying);
  const savedVolRef = useRef(null);

  useEffect(() => {
    return () => {
      try { recRef.current?.stop(); } catch (_) {}
      try { stopCaptureRef.current?.(); } catch (_) {}
    };
  }, []);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const restoreVolume = () => {
    if (savedVolRef.current !== null) {
      changeVolume(savedVolRef.current);
      savedVolRef.current = null;
    }
  };

  const playFromYouTube = async (query) => {
    const tracks = await ipc.online.searchYouTube(query, 1);
    if (!tracks?.length) {
      toast.warning(`No songs found for "${query}"`);
      return;
    }
    const queue = tracks.map((t) => ({
      ...t,
      id: `online-${t.id}`,
      filePath: 'online',
      type: 'audio',
      isOnline: true,
    }));
    playMedia(queue[0], queue, 0);
    toast.success(`Playing: ${queue[0].title}`);
  };

  const executeAction = async (parsed) => {
    if (!parsed) return false;
    if (parsed.action === 'pause') {
      if (isPlayingRef.current) togglePlay();
      toast.info('Playback paused');
      return true;
    }
    if (parsed.action === 'resume') {
      if (!isPlayingRef.current) togglePlay();
      toast.info('Playback resumed');
      return true;
    }
    if (parsed.action === 'next') {
      playNext();
      return true;
    }
    if (parsed.action === 'prev') {
      playPrev();
      return true;
    }
    if (parsed.action === 'mute') {
      toggleMute();
      return true;
    }
    if (parsed.query) {
      await playFromYouTube(parsed.query);
      return true;
    }
    return false;
  };

  const handleTranscript = async (raw) => {
    const text = raw.trim();
    if (!text) return;
    toast.info(`Heard: "${text}"`);

    const stripped = text.replace(FILLER_WORDS, ' ').replace(/\s+/g, ' ').trim();

    // 1. Instant Stop / Pause (handles "band karo", "gaana band kar do", "bund karo", "stop", "pause")
    if (PAUSE_WORDS.test(text) && stripped.split(' ').length <= 2) {
      if (isPlayingRef.current) togglePlay();
      toast.info('Playback paused');
      return;
    }

    // 2. Instant Resume / Play (handles "chalu karo", "song chalu kar do", "play", "resume")
    if (
      (RESUME_WORDS.test(text) && stripped.split(' ').length <= 2) ||
      /^(play|play it|play song)$/i.test(text)
    ) {
      if (!isPlayingRef.current) togglePlay();
      toast.info('Playback resumed');
      return;
    }

    // 3. Next / Previous / Mute
    if (/\b(next|agla|skip)\b/i.test(text) && stripped.split(' ').length <= 2) {
      playNext();
      return;
    }
    if (/\b(previous|prev|pichla|back)\b/i.test(text) && stripped.split(' ').length <= 2) {
      playPrev();
      return;
    }
    if (/^(mute|unmute|chup|volume off)$/i.test(text)) {
      toggleMute();
      return;
    }

    setProcessing(true);
    try {
      if (isGeminiEnabled(settings)) {
        try {
          const parsed = await interpretVoicePrompt(settings.geminiApiKey, settings.geminiModel, text);
          if (await executeAction(parsed)) return;
        } catch (_) {
          // Fallback to direct YouTube search if Gemini fails
        }
      }

      const query = text.replace(/\b(play|bajao|sunao|chalu karo|karo|song|gaana|gana|music)\b/gi, '').trim();
      await playFromYouTube(query || text);
    } catch {
      toast.error('Voice command failed');
    } finally {
      setProcessing(false);
    }
  };

  const startGeminiMicCapture = async () => {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      toast.error(err?.name === 'NotAllowedError' ? 'Microphone permission denied' : 'Could not access microphone');
      return;
    }

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    const chunks = [];
    let stopped = false;

    const cleanup = () => {
      stopCaptureRef.current = null;
      stream.getTracks().forEach((t) => t.stop());
      setListening(false);
      restoreVolume();
    };

    const stopRecording = () => {
      if (stopped) return;
      stopped = true;
      if (recorder.state !== 'inactive') {
        try { recorder.stop(); } catch (_) { cleanup(); }
      } else {
        cleanup();
      }
    };

    stopCaptureRef.current = stopRecording;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = async () => {
      cleanup();
      if (!chunks.length) return;
      const actualMime = (recorder.mimeType || mimeType || 'audio/webm').split(';')[0];
      const blob = new Blob(chunks, { type: actualMime });
      if (blob.size < 800) return;

      setProcessing(true);
      try {
        const base64 = await blobToBase64(blob);
        const parsed = await interpretVoiceAudio(settings.geminiApiKey, settings.geminiModel, base64, actualMime);
        if (parsed?.transcript) toast.info(`Heard: "${parsed.transcript}"`);
        if (!(await executeAction(parsed))) {
          toast.warning('Could not understand voice command');
        }
      } catch (err) {
        toast.error(err?.message || 'Voice command failed');
      } finally {
        setProcessing(false);
      }
    };

    setListening(true);
    if (isPlayingRef.current && volume > 18) {
      savedVolRef.current = volume;
      changeVolume(15);
    }

    recorder.start();

    // Auto-stop after ~1.4s of silence once user speaks, or max 6.5s
    const maxTimer = setTimeout(stopRecording, 6500);
    try {
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let heardSpeech = false;
      let silenceSince = null;

      const checkLevel = () => {
        if (stopped) {
          clearTimeout(maxTimer);
          ctx.close().catch(() => {});
          return;
        }
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i] - 128);
          if (v > peak) peak = v;
        }
        if (peak > 8) {
          heardSpeech = true;
          silenceSince = null;
        } else if (heardSpeech) {
          if (!silenceSince) silenceSince = Date.now();
          else if (Date.now() - silenceSince > 1400) {
            clearTimeout(maxTimer);
            ctx.close().catch(() => {});
            stopRecording();
            return;
          }
        }
        requestAnimationFrame(checkLevel);
      };
      requestAnimationFrame(checkLevel);
    } catch (_) {
      // Fallback: maxTimer will still stop recording
    }
  };

  const toggleListen = () => {
    if (listening) {
      if (stopCaptureRef.current) {
        stopCaptureRef.current();
        return;
      }
      if (recRef.current) {
        recRef.current.stop();
        return;
      }
    }

    // In Electron desktop app, webkitSpeechRecognition fails with "network" because Chrome's private API key is absent.
    // Use direct MediaRecorder + Gemini audio understanding whenever Gemini is configured.
    if (isGeminiEnabled(settings)) {
      startGeminiMicCapture();
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice search requires a Gemini API Key in Settings');
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      setListening(true);
      // Duck music volume while listening so mic hears your voice clearly
      if (isPlayingRef.current && volume > 18) {
        savedVolRef.current = volume;
        changeVolume(15);
      }
    };
    rec.onend = () => {
      setListening(false);
      restoreVolume();
    };
    rec.onerror = (e) => {
      setListening(false);
      restoreVolume();
      if (e.error === 'network') {
        toast.error('Desktop app blocks Chrome Speech API — add a Gemini API Key in Settings for Voice Search.');
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
        toast.error(`Mic error: ${e.error}`);
      }
    };
    rec.onresult = (event) => {
      // Prefer any alternative that matches a known pause/resume command
      const alts = Array.from(event.results?.[0] || []).map((r) => r.transcript?.trim() || '').filter(Boolean);
      const best =
        alts.find((a) => PAUSE_WORDS.test(a) || RESUME_WORDS.test(a)) ||
        alts[0] ||
        '';
      handleTranscript(best);
    };

    recRef.current = rec;
    rec.start();
  };

  return (
    <button
      type="button"
      onClick={toggleListen}
      disabled={processing}
      title={listening ? 'Stop Listening' : 'Voice Command (Speak song name or "band karo" / "chalu karo")'}
      className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-xl text-xs font-bold transition-all ${
        listening
          ? 'bg-rose-500/25 text-rose-200 border border-rose-400/45 animate-pulse'
          : 'bg-pink-500/15 hover:bg-pink-500/25 text-pink-200 hover:text-white border border-pink-400/30'
      }`}
    >
      {processing ? (
        <Loader2 size={14} className="animate-spin" />
      ) : listening ? (
        <MicOff size={14} />
      ) : (
        <Mic size={14} className="text-pink-300" />
      )}
      <span className="hidden md:inline">{listening ? 'Listening...' : 'Speak'}</span>
    </button>
  );
}
