'use client';
import { useState } from 'react';
import { LiveKitRoom, RoomAudioRenderer, useVoiceAssistant } from '@livekit/components-react';

const LABELS = { listening: 'Listening', thinking: 'Thinking', speaking: 'Speaking' };

function Status() {
  const { state } = useVoiceAssistant();
  return <p className="status" role="status">{LABELS[state] ?? 'Connecting to Aria'}</p>;
}

export default function Page() {
  const [call, setCall] = useState(null);
  const [error, setError] = useState('');

  async function start() {
    setError('');
    try {
      // Ask for the mic first so a blocked mic gives a clear message
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      return setError('Microphone is blocked or missing. Allow it in the address bar, then try again.');
    }
    const res = await fetch('/api/token', { method: 'POST' }).catch(() => null);
    if (!res?.ok) return setError('Could not start the call. Check the server keys and try again.');
    setCall(await res.json());
  }

  return (
    <main>
      <h1>Aura Skincare support</h1>
      <p>Talk to Aria in English, Hindi or Hinglish.</p>
      {call ? (
        <LiveKitRoom serverUrl={call.url} token={call.token} connect audio
          onDisconnected={() => setCall(null)}
          onError={(e) => { setError(e.message); setCall(null); }}>
          <Status />
          <RoomAudioRenderer />
          <button onClick={() => setCall(null)}>End call</button>
        </LiveKitRoom>
      ) : (
        <button onClick={start}>Start call</button>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  );
}
