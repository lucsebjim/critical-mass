import { useEffect, useRef } from 'react';
import { gameUi, type StageIntroData } from '../state/gameUi';

interface Props {
  intro: StageIntroData | null;
  device: 'keyboard' | 'touch' | 'gamepad';
}

const AUTO_DISMISS_MS = 6000;

export function StageIntroCard({ intro, device }: Props) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function dismiss() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    gameUi.stageIntro = null;
  }

  useEffect(() => {
    if (!intro) return;

    // Auto-dismiss after 6s
    timerRef.current = setTimeout(dismiss, AUTO_DISMISS_MS);

    // Dismiss on Space keydown
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener('keydown', onKey);
    };
  }, [intro]);

  if (!intro) return null;

  const controls = device === 'touch' ? intro.touch : intro.keyboard;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.75)',
        pointerEvents: 'auto',
        zIndex: 90,
      }}
      onClick={dismiss}
    >
      <div style={{
        // t41: themed like the level's HUD, popping in.
        background: 'var(--hud-bg, rgba(0,0,0,0.85))',
        border: 'var(--hud-border, 1px solid rgba(80,160,255,0.35))',
        boxShadow: 'var(--hud-shadow)',
        borderRadius: 0,
        animation: 'cm-card-in 320ms cubic-bezier(.2,1.3,.5,1) both',
        padding: '36px 48px',
        maxWidth: 580,
        width: '100%',
        textAlign: 'center',
      }}>
        <div style={{
          fontFamily: "'Critical Pixel', 'Tiny5', sans-serif",
          fontSize: 11,
          letterSpacing: 4,
          color: 'var(--hud-label, #556677)',
          textTransform: 'uppercase',
          marginBottom: 8,
        }}>
          STAGE
        </div>

        <div className="px-fat" style={{
          fontFamily: "'Critical Pixel', 'Tiny5', sans-serif",
          fontSize: 30,
          fontWeight: 700,
          color: 'var(--hud-accent, #88ccff)',
          textShadow: '0 0 14px var(--hud-accent-glow, transparent)',
          letterSpacing: 3,
          marginBottom: 16,
        }}>
          {intro.stageName}
        </div>

        <div style={{
          fontFamily: "'Critical Pixel', 'Tiny5', sans-serif",
          fontSize: 18,
          color: '#ffffff',
          marginBottom: 24,
        }}>
          {intro.goal}
        </div>

        <div style={{
          borderTop: '1px solid var(--hud-border-color, rgba(80,160,255,0.2))',
          paddingTop: 20,
          marginBottom: 20,
        }}>
          {controls.map((line, i) => (
            <div key={i} style={{
              fontFamily: "'Critical Pixel', 'Tiny5', sans-serif",
              fontSize: 15,
              color: '#d0d8e0',
              marginBottom: 6,
            }}>
              {line}
            </div>
          ))}
        </div>

        <div style={{
          fontFamily: "'Critical Pixel', 'Tiny5', sans-serif",
          fontSize: 12,
          color: 'var(--hud-label, #556677)',
          letterSpacing: 1,
          animation: 'cm-hud-pulse 1.6s ease-in-out infinite',
        }}>
          TAP / SPACE / FIRE TO DISMISS
        </div>
      </div>
    </div>
  );
}
