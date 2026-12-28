import { useEffect, useRef } from 'react';

/** Live audio visualiser driven by the browser microphone analyser + idle motion. */
export default function Waveform({ volume = 0, active = false, status = 'idle', bars = 36 }) {
  const phases = useRef(Array.from({ length: bars }, (_, i) => i * 0.42));
  const raf = useRef(null);
  const levels = useRef(Array(bars).fill(8));

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame += 1;
      const base = active ? 14 : 6;
      const energy = active ? (status === 'speaking' ? 0.55 : 0.35) + volume * 0.65 : 0.08;
      levels.current = levels.current.map((prev, i) => {
        const wave = Math.sin(frame * 0.08 + phases.current[i]) * 0.5 + 0.5;
        const noise = Math.sin(frame * 0.17 + i * 1.3) * 0.5 + 0.5;
        const target = base + (wave * 0.65 + noise * 0.35) * energy * 68;
        return prev + (target - prev) * 0.25;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [active, status, volume, bars]);

  const speaking = status === 'speaking';
  return (
    <div className="flex h-24 items-center justify-center gap-[3px]" aria-label="Live audio waveform">
      {levels.current.map((h, i) => (
        <div
          key={i}
          className="wave-bar w-1.5 rounded-full"
          style={{
            height: `${Math.max(5, h)}px`,
            background: speaking
              ? 'linear-gradient(180deg, #A78BFA, #60A5FA)'
              : active
                ? 'linear-gradient(180deg, #8B5CF6, #6366F1)'
                : 'rgba(148,163,184,0.22)',
            opacity: active ? 0.55 + (i / bars) * 0.45 : 0.45,
          }}
        />
      ))}
    </div>
  );
}
