// t52: pop-up when an achievement is earned (in a mission or in the menus). Reads the plain-TS
// toast queue, shows one at a time for a few seconds, sliding in on the left under the weapon and item panels (clear of the touch buttons).
import { useEffect, useState } from 'react';
import { toasts, type AchDef } from '../state/achievements';
import { playUiChime } from '../game/audio/UiSound';

const TIER: Record<AchDef['tier'], string> = { bronze: '#d08a4a', silver: '#c8d2dc', gold: '#f2c94c' };
const SHOW_MS = 3600;

export function AchievementToast() {
  const [cur, setCur] = useState<AchDef | null>(null);
  useEffect(() => {
    let until = 0;
    const id = window.setInterval(() => {
      const now = Date.now();
      if (now < until) return;
      const next = toasts.shift() ?? null;
      setCur(next);
      if (next) { until = now + SHOW_MS; playUiChime(); }
    }, 200);
    return () => window.clearInterval(id);
  }, []);
  if (!cur) return null;
  const c = TIER[cur.tier];
  return (
    <div key={cur.id} style={{
      position: 'absolute', top: 250, left: 16, zIndex: 50, pointerEvents: 'none',
      display: 'flex', alignItems: 'center', gap: 14, padding: '12px 18px 12px 12px', minWidth: 340,
      background: 'linear-gradient(180deg, rgba(20,18,10,0.94), rgba(8,8,6,0.94))', border: `2px solid ${c}`, borderRadius: 0,
      boxShadow: `0 0 24px ${c}66, 0 8px 22px rgba(0,0,0,0.5)`, color: '#fff', fontFamily: "'Critical Pixel', 'Tiny5', sans-serif",
      animation: `cm-toast ${SHOW_MS}ms cubic-bezier(.2,1.3,.4,1) forwards`,
    }}>
      <style>{`@keyframes cm-toast { 0% { transform: translateX(-120%); opacity: 0; } 8% { transform: none; opacity: 1; } 88% { transform: none; opacity: 1; } 100% { transform: translateX(-30%); opacity: 0; } }
@keyframes cm-medal { 0% { transform: rotateY(0) scale(0.4); } 30% { transform: rotateY(360deg) scale(1.15); } 45%, 100% { transform: rotateY(360deg) scale(1); } }`}</style>
      <div style={{
        width: 52, height: 52, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: `radial-gradient(circle at 35% 30%, #fffc, ${c} 45%, #0008)`, border: `2px solid ${c}`,
        fontSize: 26, color: '#1a1406', fontWeight: 800, animation: 'cm-medal 1.4s ease-out',
      }}>★</div>
      <div>
        <div style={{ fontSize: 12, letterSpacing: 3, color: c, fontWeight: 700, fontFamily: "'Critical Pixel', 'Tiny5', sans-serif" }}>ACHIEVEMENT UNLOCKED</div>
        <div style={{ fontSize: 22, fontWeight: 800 }}>{cur.name}</div>
        <div style={{ fontSize: 14, color: '#c8d0d8' }}>{cur.desc} <span style={{ color: c, fontWeight: 700 }}>+{cur.reward} credits</span></div>
      </div>
    </div>
  );
}
