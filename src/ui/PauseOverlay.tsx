import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../game/config';
import { InputRouter } from '../input/InputRouter';
import { PAUSE_CENTER, PAUSE_HIT_SIZE, PAUSE_VISUAL_RADIUS } from '../input/touchLayout';

function resumeText(device: string): string {
  if (device === 'gamepad') return 'PRESS START TO RESUME';
  if (device === 'touch') return 'TAP ▶ TO RESUME';
  return 'PRESS ESC OR P TO RESUME';
}

export function PauseOverlay({ paused, device }: { paused: boolean; device: string }) {
  if (!paused) return null;
  return (
    <div style={{
      position: 'absolute', left: 0, top: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT,
      background: 'rgba(0,0,0,0.6)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18,
      fontFamily: "'Space Grotesk', system-ui, sans-serif", color: '#fff',
    }}>
      <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: '0.12em' }}>PAUSED</div>
      <div style={{ fontSize: 28, letterSpacing: '0.08em', opacity: 0.75 }}>
        {resumeText(device)}
      </div>
    </div>
  );
}

/** On-screen pause / resume button. Shown only while the touch controls are shown (touch devices),
 *  so keyboard and gamepad players never see it. Tapping toggles pause through InputRouter. */
export function TouchPauseButton({ show, paused }: { show: boolean; paused: boolean }) {
  if (!show) return null;
  const r = PAUSE_VISUAL_RADIUS;
  return (
    <button
      aria-label={paused ? 'Resume' : 'Pause'}
      onPointerDown={e => { e.preventDefault(); e.stopPropagation(); InputRouter.tapPause(); }}
      style={{
        position: 'absolute', left: PAUSE_CENTER.x - PAUSE_HIT_SIZE / 2, top: PAUSE_CENTER.y - PAUSE_HIT_SIZE / 2,
        width: PAUSE_HIT_SIZE, height: PAUSE_HIT_SIZE, padding: 0, margin: 0,
        background: 'none', border: 'none', cursor: 'pointer', pointerEvents: 'auto', touchAction: 'none',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <span style={{
        width: r * 2, height: r * 2, borderRadius: '50%',
        background: paused ? 'rgba(255,215,106,0.25)' : 'rgba(4,8,14,0.55)',
        border: `2px solid ${paused ? 'rgba(255,215,106,0.8)' : 'rgba(136,204,255,0.45)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
      }}>
        {paused ? (
          <span style={{
            width: 0, height: 0, marginLeft: 6,
            borderTop: '13px solid transparent', borderBottom: '13px solid transparent', borderLeft: '22px solid #fff',
          }} />
        ) : (
          <>
            <span style={{ width: 8, height: 26, borderRadius: 2, background: '#fff' }} />
            <span style={{ width: 8, height: 26, borderRadius: 2, background: '#fff' }} />
          </>
        )}
      </span>
    </button>
  );
}
