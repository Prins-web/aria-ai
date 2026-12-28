import { useCallback, useEffect, useRef, useState } from 'react';
import Vapi from '@vapi-ai/web';
import { api } from '../services/api.js';
import { buildAssistantOverrides } from '../services/vapiConfig.js';

const PUBLIC_KEY = import.meta.env.VITE_VAPI_PUBLIC_KEY || '';
const ASSISTANT_ID = import.meta.env.VITE_VAPI_ASSISTANT_ID || '';
const BACKEND_URL = import.meta.env.VITE_BACKEND_PUBLIC_URL || window.location.origin;

function detectLanguage(text) {
  const t = String(text || '');
  if (/[\u0900-\u097F]/.test(t)) return 'Hindi';
  if (/\b(mera|meri|kahan|hai|hain|kya|order|bataiye|kripya|nahi|haan|sir|madad)\b/i.test(t) && /\b(the|is|are|please)\b/i.test(t)) return 'Hinglish';
  if (/[a-z]/i.test(t) && /\b(mera|meri|kahan|hai|hain|kya|bataiye|kripya|haan|madad|order)\b/i.test(t)) return 'Hinglish';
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
  const succeededCancel = tools.includes('cancel_order');
  const orderMatch = userText.match(/ORD-\d{3}/i);
  return {
    order_id: orderMatch ? orderMatch[0].toUpperCase() : null,
    customer_intent: inferIntent(userText),
    language: detectLanguage(userText) || 'English',
    customer_sentiment: inferSentiment(userText),
    tools_used: tools,
    verification_status: tools.includes('get_order_details') ? 'verified' : 'unverified',
    resolution_status: handoff ? 'handoff' : succeededCancel ? 'resolved' : userText ? 'resolved' : 'incomplete',
    human_handoff_status: handoff ? 'pending' : 'none',
    summary: userText
      ? `Customer discussed ${inferIntent(userText).replaceAll('_', ' ')}. Tools used: ${tools.length ? tools.join(', ') : 'none'}.`
      : 'Call ended with no customer speech captured (possibly interrupted or abandoned).',
  };
}

export function useVapiCall(settings) {
  const vapiRef = useRef(null);
  const callRecordRef = useRef(null);
  const transcriptsRef = useRef([]);
  const toolsRef = useRef([]);
  const lastUserAtRef = useRef(null);
  const pendingTranscriptsRef = useRef(new Set());
  const silenceTimerRef = useRef(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | listening | thinking | speaking
  const [volume, setVolume] = useState(0);
  const [localVolume, setLocalVolume] = useState(0);
  const [transcripts, setTranscripts] = useState([]);
  const [responseMs, setResponseMs] = useState(null);
  const [interruptions, setInterruptions] = useState(0);
  const [silenceDetected, setSilenceDetected] = useState(false);
  const [vapiCallId, setVapiCallId] = useState(null);
  const [error, setError] = useState('');

  const persistTranscript = useCallback(async (entry) => {
    const id = callRecordRef.current?.id;
    if (!id) return;
    try { await api.appendTranscript(id, entry); } catch { /* offline resilience */ }
  }, []);

  const finalizeCall = useCallback(async () => {
    const record = callRecordRef.current;
    if (!record) return;
    const endedAt = new Date().toISOString();
    const duration = Math.round((Date.now() - new Date(record.started_at).getTime()) / 1000);
    const meta = deriveCallMetadata(transcriptsRef.current, toolsRef.current);
    try {
      await api.updateCall(record.id, { ...meta, ended_at: endedAt, duration_seconds: duration });
    } catch { /* keep local state */ }
  }, []);

  useEffect(() => {
    if (!PUBLIC_KEY) return undefined;
    const vapi = new Vapi(PUBLIC_KEY);
    vapiRef.current = vapi;

    const handleCallStart = async () => {
      window.dispatchEvent(new Event('aria:call-start'));
      setConnected(true);
      setConnecting(false);
      setError('');
      setStatus('listening');
      const current = settingsRef.current || {};
      try {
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
        callRecordRef.current = call.call;
        setVapiCallId(call.call.id);
      } catch (err) {
        // Voice call can still proceed even if persistence fails
        setError(`Call connected, but saving history failed: ${err.message}`);
      }
    };

    const handleCallEnd = () => {
      window.dispatchEvent(new Event('aria:call-end'));
      setConnected(false);
      setConnecting(false);
      setStatus('idle');
      setVolume(0);
      setLocalVolume(0);
      setSilenceDetected(false);
      clearTimeout(silenceTimerRef.current);
      finalizeCall();
      callRecordRef.current = null;
    };

    const handleMessage = (message) => {
      if (!message) return;
      if (message.type === 'transcript') {
        const role = message.role === 'assistant' ? 'assistant' : 'user';
        const text = String(message.transcript || '').trim();
        if (!text || message.transcriptType === 'partial') return;
        const key = `${role}:${text}`;
        if (pendingTranscriptsRef.current.has(key)) return;
        pendingTranscriptsRef.current.add(key);
        if (pendingTranscriptsRef.current.size > 200) pendingTranscriptsRef.current.clear();

        const now = new Date().toISOString();
        const entry = { role, text, timestamp: now };
        transcriptsRef.current = [...transcriptsRef.current, entry];
        setTranscripts(transcriptsRef.current);
        persistTranscript(entry);

        if (role === 'user') {
          lastUserAtRef.current = Date.now();
          setStatus('thinking');
          setSilenceDetected(false);
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(() => setSilenceDetected(true), 10000);
        } else {
          if (lastUserAtRef.current) {
            setResponseMs(Date.now() - lastUserAtRef.current);
            lastUserAtRef.current = null;
          }
          setStatus('speaking');
          clearTimeout(silenceTimerRef.current);
        }
      } else if (message.type === 'speech-update') {
        if (message.status === 'started' && message.role === 'assistant') setStatus('speaking');
        else if (message.status === 'started' && message.role === 'user') setStatus('listening');
        else if (message.status === 'stopped') setStatus((prev) => (prev === 'speaking' ? 'listening' : prev));
      } else if (message.type === 'user-interrupted' || message.type === 'assistant.speech.interrupted') {
        setInterruptions((n) => n + 1);
        setStatus('listening');
      } else if (message.type === 'function-call' || message.type === 'tool-call') {
        const name = message.functionCall?.name || message.toolCall?.name || message.name;
        if (name && !toolsRef.current.includes(name)) {
          toolsRef.current = [...toolsRef.current, name];
        }
      }
    };

    vapi.on('call-start', handleCallStart);
    vapi.on('call-end', handleCallEnd);
    vapi.on('message', handleMessage);
    vapi.on('speech-start', () => setStatus('speaking'));
    vapi.on('speech-end', () => setStatus((prev) => (prev === 'speaking' ? 'listening' : prev)));
    vapi.on('volume-level', (v) => setVolume(Math.min(1, Number(v) || 0)));
    vapi.on('local-volume-level', (v) => setLocalVolume(Math.min(1, Number(v) || 0)));
    vapi.on('error', (err) => {
      const msg = typeof err === 'string' ? err : err?.error?.message || err?.message || 'Voice provider error';
      setError(msg);
      setConnecting(false);
    });
    vapi.on('call-start-failed', (evt) => {
      setConnecting(false);
      setConnected(false);
      setError(evt?.error || 'Vapi could not start the call. Check your public key and assistant configuration.');
    });

    return () => {
      vapi.off('call-start', handleCallStart);
      vapi.off('call-end', handleCallEnd);
      vapi.off('message', handleMessage);
      clearTimeout(silenceTimerRef.current);
      vapi.stop().catch(() => {});
    };
  }, [finalizeCall, persistTranscript]);

  const start = useCallback(async () => {
    setError('');
    if (!PUBLIC_KEY) {
      setError('VITE_VAPI_PUBLIC_KEY is missing. Add your Vapi public key to frontend/.env to enable real voice calls.');
      return false;
    }
    try {
      // Explicit microphone permission check gives a clear, actionable denial message.
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Microphone API unavailable. Use HTTPS or localhost in a modern browser.');
        return false;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'SecurityError';
      setError(denied
        ? 'Microphone permission denied. Allow microphone access in your browser address bar and try again.'
        : `Microphone unavailable: ${err?.message || 'No input device found'}`);
      return false;
    }

    setConnecting(true);
    transcriptsRef.current = [];
    toolsRef.current = [];
    pendingTranscriptsRef.current.clear();
    setTranscripts([]);
    setResponseMs(null);
    setInterruptions(0);
    setSilenceDetected(false);
    callRecordRef.current = null;

    try {
      const overrides = buildAssistantOverrides(settings || {}, BACKEND_URL);
      if (ASSISTANT_ID) {
        await vapiRef.current.start(ASSISTANT_ID, overrides);
      } else {
        await vapiRef.current.start({
          name: 'ARIA — Aura Skincare',
          ...overrides,
        });
      }
      return true;
    } catch (err) {
      setConnecting(false);
      setError(err?.message || 'Failed to start Vapi call. Check network and provider keys.');
      return false;
    }
  }, [settings]);

  const end = useCallback(() => {
    vapiRef.current?.stop().catch(() => {});
    window.dispatchEvent(new Event('aria:call-end'));
    setConnected(false);
    setConnecting(false);
    setStatus('idle');
    finalizeCall();
  }, [finalizeCall]);

  return {
    connected, connecting, status, volume, localVolume, transcripts,
    responseMs, interruptions, silenceDetected, vapiCallId, error,
    start, end, configured: Boolean(PUBLIC_KEY),
  };
}
