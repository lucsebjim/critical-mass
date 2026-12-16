// t52: a short rising three-note chime for achievement pop-ups.
import { getAudioCtx, getBus } from './audioCtx';

export function playUiChime(): void {
  const ctx = getAudioCtx(), out = getBus('sfx');
  if (!ctx || !out) return;
  const t0 = ctx.currentTime;
  [660, 880, 1320].forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * 0.09;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
  });
}
