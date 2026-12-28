import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { browserSpeak } from '../services/groqVoices.js';

// Real three-stage voice loop:
// browser MediaRecorder -> backend /api/groq/transcribe (Groq Whisper)
// -> /api/groq/chat (Groq LLM + authoritative backend tools)
// -> /api/groq/speak (Groq Orpheus TTS, or browser hi-IN voice for Hindi).
const SPEECH_START_THRESHOLD = 0.035;
const INTERRUPT_THRESHOLD = 0.09;
const SPEECH_STOP_MS = 1200;
const CHECK_IN_MS = 10000;
const SILENCE_END_MS = 30000;
const DEVANAGARI = /[\u0900-\u097F]/;

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = () => reject(new Error('Could not read recorded audio'));
    reader.readAsDataURL(blob);
  });
}

function detectLanguage(text) {
  const t = String(text || '');
  if (DEVANAGARI.test(t)) return 'Hindi';
  if (/\b(mera|meri|kahan|hai|hain|kya|bataiye|kripya|nahi|haan|sir|madad|order)\b/i.test(t)
      && /\b(the|is|are|please|my)\b/i.test(t)) return 'Hinglish';
  return /[a-z]/i.test(t) ? 'English' : null;
}

function inferIntent(text) {
  const t = String(text || '').toLowerCase();
  if (/cancel/.test(t)) return 'cancel_order';
  if (/damag|broken|leak/.test(t)) return 'damaged_product';
  if (/return|refund/.test(t)) return 'returns';
  if (/human|agent|manager|person|representative|support team/.test(t)) return 'human_support';
  if (/discount|coupon|offer/.test(t)) return 'discounts';
  if (/doctor|medical|acne|rash|allergy/.test(t)) return 'medical';
  if (/track|order|status|verify|delivery|shipping|courier/.test(t)) return 'order_status';
  return 'general_support';
}

function inferSentiment(text) {
  const t = String(text || '').toLowerCase();
  if (/angry|terrible|worst|unacceptable|complain|refund|damaged|broken|frustrat/.test(t)) return 'negative';
  if (/thank|great|good|happy|awesome|perfect/.test(t)) return 'positive';
  return 'neutral';
}

function deriveCallMetadata(transcripts, tools) {
  const userText = transcripts.filter((t) => t.role === 'user').map((t) => t.text).join(' ');
  const handoff = tools.includes('transfer_to_human');
  const orderMatch = userText.match(/ORD-\d{3}/i);
  return {
    order_id: orderMatch ? orderMatch[0].toUpperCase() : null,
    customer_intent: inferIntent(userText),
    language: detectLanguage(userText) || 'English',
    customer_sentiment: inferSentiment(userText),
    tools_used: tools,
    verification_status: tools.includes('get_order_details') ? 'verified' : 'unverified',
    resolution_status: handoff ? 'handoff' : userText ? 'resolved' : 'incomplete',
    human_handoff_status: handoff ? 'pending' : 'none',
    summary: userText
      ? `Customer discussed ${inferIntent(userText).replaceAll('_', ' ')}. Tools used: ${tools.length ? tools.join(', ') : 'none'}.`
      : 'Call ended with no customer speech captured.',
  };
}

export function useVoiceAgent(settings) {
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const connectedRef = useRef(false);
  const busyRef = useRef(false);
  const speakingRef = useRef(false);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const recorderRef = useRef(null);
  const audioElsRef = useRef([]);
  const playbackResolveRef = useRef(null);
  const monitorTimerRef = useRef(null);
  const speechStopTimerRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const checkInTimerRef = useRef(null);
  const callIdRef = useRef(null);
  const transcriptsRef = useRef([]);
  const historyRef = useRef([]);
  const toolsRef = useRef([]);
  const speechHeardRef = useRef(false);
  const lastSpeechAtRef = useRef(Date.now());
  const responseStartRef = useRef(null);
  const processTurnRef = useRef(null);

  const [configured, setConfigured] = useState(false);
  const [checkingConfig, setCheckingConfig] = useState(true);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | listening | thinking | speaking
  const [volume, setVolume] = useState(0);
  const [localVolume, setLocalVolume] = useState(0);
  const [transcripts, setTranscripts] = useState([]);
  const [responseMs, setResponseMs] = useState(null);
  const [interruptions, setInterruptions] = useState(0);
  const [silenceDetected, setSilenceDetected] = useState(false);
  const [callId, setCallId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api.status()
      .then((data) => { if (alive) setConfigured(Boolean(data?.config?.groqConfigured)); })
      .catch(() => { if (alive) setConfigured(false); })
      .finally(() => { if (alive) setCheckingConfig(false); });
    return () => { alive = false; };
  }, []);

  const appendTranscript = useCallback((role, text) => {
    const entry = { role, text, timestamp: new Date().toISOString() };
    transcriptsRef.current = [...transcriptsRef.current, entry];
    setTranscripts(transcriptsRef.current);
    historyRef.current = [...historyRef.current, { role, content: text }].slice(-20);
    if (callIdRef.current) {
      api.appendTranscript(callIdRef.current, entry).catch(() => { /* offline resilience */ });
    }
  }, []);

  const finalizeCall = useCallback(async () => {
    const id = callIdRef.current;
    if (!id) return;
    callIdRef.current = null;
    const duration = Math.round((Date.now() - new Date(id.started_at).getTime()) / 1000);
    const meta = deriveCallMetadata(transcriptsRef.current, toolsRef.current);
    try {
      await api.updateCall(id.id || id, { ...meta, ended_at: new Date().toISOString(), duration_seconds: Math.max(0, duration) });
    } catch { /* keep local state */ }
  }, []);

  const stopPlayback = useCallback(() => {
    for (const el of audioElsRef.current) {
      try { el.pause(); el.src = ''; } catch { /* ignore */ }
    }
    audioElsRef.current = [];
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    const resolve = playbackResolveRef.current;
    playbackResolveRef.current = null;
    resolve?.();
  }, []);

  const playAudioBase64 = useCallback((b64) => new Promise((resolve) => {
    const audio = new Audio(`data:audio/wav;base64,${b64}`);
    audioElsRef.current.push(audio);
    playbackResolveRef.current = resolve;
    audio.onended = () => {
      playbackResolveRef.current = null;
      resolve();
    };
    audio.onerror = () => {
      playbackResolveRef.current = null;
      resolve();
    };
    audio.play().catch(() => {
      playbackResolveRef.current = null;
      resolve();
    });
  }), []);

  const speakReply = useCallback(async (text) => {
    if (!connectedRef.current || !text) return;
    speakingRef.current = true;
    setStatus('speaking');
    const cur = settingsRef.current || {};
    const rate = Number(cur.speaking_speed) || 1;
    const hindi = DEVANAGARI.test(text) || cur.language === 'Hindi';

    if (hindi) {
      // Groq Orpheus supports English/Arabic only — use browser hi-IN TTS for Hindi.
      await new Promise((resolve) => {
        browserSpeak(text, {
          lang: 'hi-IN',
          rate,
          onEnd: resolve,
          onError: resolve,
        });
      });
    } else {
      try {
        const { chunks } = await api.groqSpeak(text, cur.voice || 'Hannah');
        for (const b64 of chunks || []) {
          if (!speakingRef.current || !connectedRef.current) break;
          await playAudioBase64(b64);
        }
      } catch (err) {
        // Fall back to browser TTS so errors are audible and not silent.
        setError(`Groq TTS fallback active: ${err.message}`);
        await new Promise((resolve) => {
          browserSpeak(text, {
            lang: 'en-IN',
            rate,
            onEnd: resolve,
            onError: resolve,
          });
        });
      }
    }
    speakingRef.current = false;
  }, [playAudioBase64]);

  const stopRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') rec.stop();
  }, []);

  const startRecording = useCallback(() => {
    if (!connectedRef.current || !streamRef.current || typeof MediaRecorder === 'undefined') return;
    if (recorderRef.current && recorderRef.current.state === 'recording') return;
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg']
      .find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(streamRef.current, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    rec.onstop = () => {
      recorderRef.current = null;
      if (!connectedRef.current || !chunks.length) return;
      const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
      blobToBase64(blob)
        .then((b64) => processTurnRef.current?.(b64, blob.type))
        .catch((err) => setError(err.message));
    };
    recorderRef.current = rec;
    rec.start();
  }, []);

  const processTurn = useCallback(async (audioBase64, mimeType) => {
    if (!connectedRef.current || busyRef.current) return;
    busyRef.current = true;
    setStatus('thinking');
    clearTimeout(silenceTimerRef.current);
    clearTimeout(checkInTimerRef.current);

    try {
      const { text } = await api.transcribeAudio(audioBase64, mimeType, settingsRef.current?.language);
      if (!text) {
        setStatus('listening');
        return;
      }
      speechHeardRef.current = true;
      lastSpeechAtRef.current = Date.now();
      setSilenceDetected(false);
      appendTranscript('user', text);
      responseStartRef.current = Date.now();

      const { reply, toolsUsed } = await api.groqChat(text, historyRef.current, callIdRef.current?.id || callIdRef.current);
      if (responseStartRef.current) {
        setResponseMs(Date.now() - responseStartRef.current);
        responseStartRef.current = null;
      }
      for (const name of toolsUsed || []) {
        if (!toolsRef.current.includes(name)) toolsRef.current = [...toolsRef.current, name];
      }
      appendTranscript('assistant', reply);
      await speakReply(reply);
    } catch (err) {
      setError(err.message || 'Groq voice pipeline error.');
    } finally {
      busyRef.current = false;
      if (connectedRef.current) {
        setStatus('listening');
        startRecording();
      }
    }
  }, [appendTranscript, speakReply, startRecording]);

  processTurnRef.current = processTurn;

  const end = useCallback(() => {
    if (!connectedRef.current) return;
    connectedRef.current = false;
    stopPlayback();
    stopRecording();
    clearInterval(monitorTimerRef.current);
    clearTimeout(speechStopTimerRef.current);
    clearTimeout(silenceTimerRef.current);
    clearTimeout(checkInTimerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }
    analyserRef.current = null;
    setConnected(false);
    setConnecting(false);
    setStatus('idle');
    setVolume(0);
    setLocalVolume(0);
    setSilenceDetected(false);
    window.dispatchEvent(new Event('aria:call-end'));
    finalizeCall();
  }, [finalizeCall, stopPlayback, stopRecording]);

  const start = useCallback(async () => {
    setError('');
    if (!configured) {
      setError('GROQ_API_KEY is not configured on the backend. Add it to backend/.env and restart the server.');
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Microphone recording is unavailable. Use HTTPS or localhost in a modern browser.');
      return false;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
      setError(denied
        ? 'Microphone permission denied. Allow microphone access in your browser address bar and try again.'
        : `Microphone unavailable: ${err?.message || 'No input device found'}`);
      return false;
    }

    setConnecting(true);
    transcriptsRef.current = [];
    historyRef.current = [];
    toolsRef.current = [];
    setTranscripts([]);
    setResponseMs(null);
    setInterruptions(0);
    setSilenceDetected(false);
    speechHeardRef.current = false;
    lastSpeechAtRef.current = Date.now();
    busyRef.current = false;
    speakingRef.current = false;

    try {
      const current = settingsRef.current || {};
      streamRef.current = stream;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
        const source = audioCtxRef.current.createMediaStreamSource(stream);
        analyserRef.current = audioCtxRef.current.createAnalyser();
        analyserRef.current.fftSize = 1024;
        source.connect(analyserRef.current);
      }

      const call = await api.createCall({
        language: current.language || 'Auto',
        resolution_status: 'open',
        voice_settings: {
          speaking_speed: current.speaking_speed,
          tone: current.tone,
          voice: current.voice,
          language: current.language,
          reply_length: current.reply_length,
        },
      });
      callIdRef.current = call.call;
      setCallId(call.call?.id || null);

      connectedRef.current = true;
      setConnected(true);
      setConnecting(false);
      setStatus('listening');
      window.dispatchEvent(new Event('aria:call-start'));

      const buffer = new Uint8Array(analyserRef.current?.fftSize || 1024);
      monitorTimerRef.current = setInterval(() => {
        if (!connectedRef.current || !analyserRef.current) return;
        analyserRef.current.getByteTimeDomainData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const v = (buffer[i] - 128) / 128;
          sum += v * v;
        }
        const level = Math.min(1, Math.sqrt(sum / buffer.length) * 6);
        setLocalVolume(level);
        setVolume(speakingRef.current ? Math.max(level, 0.35) : level);

        if (speakingRef.current && level > INTERRUPT_THRESHOLD) {
          stopPlayback();
          speakingRef.current = false;
          setInterruptions((n) => n + 1);
          startRecording();
          return;
        }

        if (!busyRef.current && !speakingRef.current) {
          if (level > SPEECH_START_THRESHOLD) {
            speechHeardRef.current = true;
            lastSpeechAtRef.current = Date.now();
            setSilenceDetected(false);
            clearTimeout(speechStopTimerRef.current);
            clearTimeout(silenceTimerRef.current);
            clearTimeout(checkInTimerRef.current);
          } else if (recorderRef.current?.state === 'recording' && speechHeardRef.current) {
            clearTimeout(speechStopTimerRef.current);
            speechStopTimerRef.current = setTimeout(() => {
              speechHeardRef.current = false;
              stopRecording();
            }, SPEECH_STOP_MS);
          }
        }

        const quietFor = Date.now() - lastSpeechAtRef.current;
        if (!busyRef.current && !speakingRef.current && quietFor > CHECK_IN_MS && !silenceTimerRef.current) {
          setSilenceDetected(true);
          silenceTimerRef.current = setTimeout(() => { silenceTimerRef.current = null; }, 8000);
          const msg = settingsRef.current?.language === 'Hindi'
            ? 'क्या आप अभी भी हैं? कृपया बताएं मैं कैसे मदद कर सकती हूँ।'
            : 'Are you still there? Please let me know how I can help.';
          browserSpeak(msg, { lang: settingsRef.current?.language === 'Hindi' ? 'hi-IN' : 'en-IN' });
        }
        if (quietFor > SILENCE_END_MS) {
          setError('Call ended after 30 seconds of silence.');
          end();
        }
      }, 100);

      startRecording();
      return true;
    } catch (err) {
      connectedRef.current = false;
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setConnecting(false);
      setError(err.message || 'Could not start the call. Check that the backend is running.');
      return false;
    }
  }, [configured, end, startRecording, stopPlayback, stopRecording]);

  useEffect(() => () => {
    connectedRef.current = false;
    clearInterval(monitorTimerRef.current);
    clearTimeout(speechStopTimerRef.current);
    clearTimeout(silenceTimerRef.current);
    clearTimeout(checkInTimerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioCtxRef.current?.close().catch(() => {});
  }, []);

  return {
    configured, checkingConfig, connected, connecting, status, volume, localVolume,
    transcripts, responseMs, interruptions, silenceDetected, callId, error,
    start, end,
  };
}
