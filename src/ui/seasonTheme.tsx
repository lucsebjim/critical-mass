// Season themes (t54): during Halloween or Christmas the menu takes the festive look over the
// level's own: colours, button decorations and hover effects, plus title-screen art.
// Pure CSS + SVG: no game state, no Math.random.
import type { CSSProperties } from 'react';
import type { Season } from '../state/season';

const V: Record<Season, Record<string, string>> = {
  halloween: {
    '--menu-accent': '#ff9a2e', '--menu-glow': 'rgba(255,140,40,0.5)', '--menu-ink': '#1a0800',
    '--menu-btn-bg': 'rgba(30,10,40,0.9)', '--menu-btn-border': 'rgba(255,150,50,0.5)',
    '--menu-panel-bg': 'rgba(20,6,28,0.9)', '--menu-panel-border': 'rgba(255,150,50,0.38)',
  },
  christmas: {
    '--menu-accent': '#ff5a5a', '--menu-glow': 'rgba(255,80,80,0.45)', '--menu-ink': '#1a0404',
    '--menu-btn-bg': 'rgba(12,40,22,0.9)', '--menu-btn-border': 'rgba(255,220,140,0.55)',
    '--menu-panel-bg': 'rgba(8,28,16,0.9)', '--menu-panel-border': 'rgba(255,220,140,0.4)',
  },
};

export function seasonVars(s: Season): CSSProperties { return V[s] as CSSProperties; }

function svg(markup: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' ${markup}</svg>`)}")`;
}

const WEB = svg(`width='48' height='48' viewBox='0 0 48 48'><g stroke='#e8e0f0' stroke-width='0.9' fill='none' opacity='0.85'><path d='M0 0 L48 48 M0 0 L48 20 M0 0 L20 48 M0 0 L48 2 M0 0 L2 48'/><path d='M10 2 Q8 8 2 10 M20 4 Q16 16 4 20 M32 6 Q26 24 6 32 M44 10 Q34 34 10 44'/></g>`);
const SPIDER = svg(`width='20' height='40' viewBox='0 0 20 40'><path d='M10 0 V22' stroke='#e8e0f0' stroke-width='0.8'/><g stroke='#120818' stroke-width='1.4' fill='none'><path d='M10 28 L2 22 M10 28 L1 28 M10 30 L2 36 M10 28 L18 22 M10 28 L19 28 M10 30 L18 36'/></g><ellipse cx='10' cy='29' rx='5' ry='6' fill='#120818'/><circle cx='8' cy='27' r='1' fill='#ff5a20'/><circle cx='12' cy='27' r='1' fill='#ff5a20'/>`);
const PUMPKINS = svg(`width='120' height='26' viewBox='0 0 120 26'><g><ellipse cx='18' cy='16' rx='12' ry='9' fill='#ff8a20'/><path d='M18 7 V3' stroke='#3a6a2a' stroke-width='2'/><path d='M12 13 L15 11 L15 14 Z M24 13 L21 11 L21 14 Z' fill='#ffe060'/><path d='M12 18 Q18 23 24 18' stroke='#ffe060' stroke-width='1.6' fill='none'/></g><g><ellipse cx='88' cy='18' rx='9' ry='7' fill='#e87010'/><path d='M88 11 V7' stroke='#3a6a2a' stroke-width='2'/><path d='M84 16 L86 14 L86 17 Z M92 16 L90 14 L90 17 Z' fill='#ffe060'/></g>`);
const LIGHTS = svg(`width='120' height='26' viewBox='0 0 120 26'><path d='M0 4 Q15 12 30 4 T60 4 T90 4 T120 4' stroke='#1e3a22' stroke-width='1.5' fill='none'/><g><ellipse cx='15' cy='12' rx='3.2' ry='4.5' fill='#ff4040'/><ellipse cx='45' cy='12' rx='3.2' ry='4.5' fill='#ffd040'/><ellipse cx='75' cy='12' rx='3.2' ry='4.5' fill='#40c8ff'/><ellipse cx='105' cy='12' rx='3.2' ry='4.5' fill='#50e060'/></g>`);
const LIGHTS2 = svg(`width='120' height='26' viewBox='0 0 120 26'><g><ellipse cx='15' cy='12' rx='6' ry='7' fill='#ff4040' opacity='0.5'/><ellipse cx='75' cy='12' rx='6' ry='7' fill='#40c8ff' opacity='0.5'/></g>`);
const SNOWCAP = svg(`width='140' height='16' viewBox='0 0 140 16'><path d='M0 16 V9 Q10 2 22 7 Q32 0 46 6 Q58 1 70 7 Q84 0 96 6 Q108 2 120 7 Q130 3 140 8 V16 Z' fill='#ffffff'/>`);
const HOLLY = svg(`width='40' height='26' viewBox='0 0 40 26'><path d='M4 14 Q10 2 18 12 Q12 10 10 18 Z' fill='#2a8a3a'/><path d='M36 14 Q30 2 22 12 Q28 10 30 18 Z' fill='#2a8a3a'/><circle cx='17' cy='16' r='3' fill='#e02a2a'/><circle cx='23' cy='16' r='3' fill='#e02a2a'/><circle cx='20' cy='12' r='3' fill='#ff3a3a'/>`);

export const SEASON_CSS = `
/* ── Halloween: cobweb corners, a spider that drops on hover, pumpkins under the button. ── */
[data-season="halloween"] .cm-btn > .cm-deco { background: ${WEB} no-repeat left 6px top 6px / 34px 34px !important; animation: none !important; }
[data-season="halloween"] .cm-btn > .cm-deco::before { left: auto !important; right: 26px !important; top: 6px !important; bottom: auto !important; width: 20px !important; height: 40px !important;
  background: ${SPIDER} no-repeat !important; background-size: 20px 40px !important; transform-origin: top; transform: scaleY(0.35) !important; transition: transform 500ms cubic-bezier(.3,1.5,.6,1) !important; filter: none !important; animation: none !important; opacity: 1 !important; }
[data-season="halloween"] .cm-btn:hover > .cm-deco::before, [data-season="halloween"] .cm-btn:focus-visible > .cm-deco::before { transform: scaleY(1.15) !important; animation: cm-spider 1.4s ease-in-out 500ms infinite alternate !important; }
[data-season="halloween"] .cm-btn > .cm-deco::after { top: auto !important; bottom: 18px !important; left: 6px !important; right: auto !important; width: 120px !important; height: 26px !important;
  background: ${PUMPKINS} no-repeat !important; background-size: 120px 26px !important; opacity: 0.55; transform: none !important; animation: none !important; transition: opacity 300ms, filter 300ms; }
[data-season="halloween"] .cm-btn:hover > .cm-deco::after, [data-season="halloween"] .cm-btn:focus-visible > .cm-deco::after { opacity: 1; filter: drop-shadow(0 0 6px rgba(255,160,40,0.9)); animation: cm-flick 0.9s steps(2) infinite !important; }
[data-season="halloween"] .cm-btn > .cm-fx {
  background: radial-gradient(ellipse 60% 120% at 50% 120%, rgba(255,120,30,0.5), transparent 70%),
    radial-gradient(ellipse 50px 18px at 25% 70%, rgba(150,80,190,0.45), transparent 75%),
    radial-gradient(ellipse 70px 20px at 75% 40%, rgba(120,60,170,0.4), transparent 75%) !important;
  background-size: 100% 100%, 220px 100%, 260px 100% !important;
  animation: cm-hfog 4s linear infinite !important;
}
[data-season="halloween"] .cm-btn > .cm-fx::before { background: none !important; animation: none !important; }
[data-season="halloween"] .cm-btn > .cm-fx::after { background: rgba(255,140,40,0.12) !important; animation: cm-flick 1.7s steps(1) infinite !important; box-shadow: none !important; }
@keyframes cm-spider { from { transform: scaleY(1.15); } to { transform: scaleY(0.85); } }
@keyframes cm-flick { 0%, 70%, 100% { opacity: 1; } 75% { opacity: 0.45; } }
@keyframes cm-hfog { from { background-position: 0 0, 0 0, 0 0; } to { background-position: 0 0, 220px 0, -260px 0; } }

/* ── Christmas: twinkling lights along the top, snow piled on, holly in the corner, snowfall. ── */
[data-season="christmas"] .cm-btn > .cm-deco { background: ${HOLLY} no-repeat right 2px bottom 18px / 40px 26px !important; animation: none !important; }
[data-season="christmas"] .cm-btn > .cm-deco::before { top: 2px !important; bottom: auto !important; left: 10px !important; right: 10px !important; height: 26px !important; width: auto !important;
  background: ${LIGHTS2} repeat-x, ${LIGHTS} repeat-x !important; background-size: 120px 26px !important; transform: none !important; filter: none !important; opacity: 1 !important;
  animation: cm-twinkle 1.2s steps(1) infinite !important; }
[data-season="christmas"] .cm-btn:hover > .cm-deco::before, [data-season="christmas"] .cm-btn:focus-visible > .cm-deco::before { animation-duration: 0.4s !important; filter: drop-shadow(0 0 4px rgba(255,220,140,0.9)) !important; }
[data-season="christmas"] .cm-btn > .cm-deco::after { top: 8px !important; bottom: auto !important; height: 16px !important; width: auto !important; left: 8px !important; right: 8px !important;
  background: ${SNOWCAP} repeat-x !important; background-size: 140px 16px !important; opacity: 0.95; transform: none !important; animation: none !important; z-index: -1; }
[data-season="christmas"] .cm-btn > .cm-fx {
  background: radial-gradient(circle 2.5px at 10% 20%, #fff, transparent 80%), radial-gradient(circle 2px at 35% 60%, #fff, transparent 80%),
    radial-gradient(circle 3px at 62% 35%, #fff, transparent 80%), radial-gradient(circle 2px at 85% 75%, #fff, transparent 80%),
    linear-gradient(180deg, rgba(255,80,80,0.15), rgba(40,140,70,0.3)) !important;
  background-size: 110px 70px, 110px 70px, 110px 70px, 110px 70px, 100% 100% !important;
  animation: cm-xsnow 2.4s linear infinite !important;
}
[data-season="christmas"] .cm-btn > .cm-fx::before { background: repeating-linear-gradient(135deg, rgba(255,255,255,0.14) 0 10px, rgba(220,40,40,0.18) 10px 20px) !important; animation: cm-cane 1.2s linear infinite !important; background-size: 28px 28px !important; }
[data-season="christmas"] .cm-btn > .cm-fx::after { background: none !important; box-shadow: none !important; animation: none !important; }
@keyframes cm-twinkle { 0% { background-position: 0 0, 0 0; } 50% { background-position: 60px 0, 0 0; } }
@keyframes cm-xsnow { from { background-position: 0 0, 0 0, 0 0, 0 0, 0 0; } to { background-position: 20px 70px, -10px 70px, 15px 70px, -20px 70px, 0 0; } }
@keyframes cm-cane { from { background-position: 0 0; } to { background-position: 28px 0; } }

.cm-season-banner { padding: 12px 18px; border-radius: 8px; background: var(--menu-panel-bg); border: 1px dashed var(--menu-accent); animation: cm-banner 2.6s ease-in-out infinite alternate; }
@keyframes cm-banner { from { box-shadow: 0 0 6px var(--menu-glow); } to { box-shadow: 0 0 24px var(--menu-glow); } }
.cm-code-flash { animation: cm-codeflash 0.5s steps(2) 5; }
@keyframes cm-codeflash { 50% { opacity: 0.2; } }
@keyframes cm-bob { from { transform: translateY(0); } to { transform: translateY(14px); } }
@keyframes cm-glowface { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
@keyframes cm-bulb { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.35; } }
@media (prefers-reduced-motion: reduce) { [data-season] .cm-deco::before, [data-season] .cm-deco::after, [data-season] .cm-fx, .cm-season-art * { animation: none !important; } }
`;

/** Title-screen art: Halloween — a moonlit spider web, a dangling spider and jack-o-lanterns;
 *  Christmas — a string of twinkling lights across the top and a decorated tree in the corner. */
export function SeasonArt({ season }: { season: Season }) {
  const base: CSSProperties = { position: 'absolute', pointerEvents: 'none' };
  if (season === 'halloween') return (
    <div className="cm-season-art" style={{ ...base, inset: 0 }} aria-hidden>
      <svg width="220" height="220" viewBox="0 0 220 220" style={{ ...base, left: 0, top: 0 }}>
        <g stroke="#d8d0e8" strokeWidth="1.2" fill="none" opacity="0.7">
          {[0, 15, 30, 45, 60, 75, 90].map(a => <line key={a} x1="0" y1="0" x2={220 * Math.cos(a * Math.PI / 180)} y2={220 * Math.sin(a * Math.PI / 180)} />)}
          {[40, 80, 120, 160].map(r => <path key={r} d={`M${r} 0 ${[15, 30, 45, 60, 75].map(a => `Q${r * 0.8 * Math.cos((a - 7.5) * Math.PI / 180)} ${r * 0.8 * Math.sin((a - 7.5) * Math.PI / 180)} ${r * Math.cos(a * Math.PI / 180)} ${r * Math.sin(a * Math.PI / 180)}`).join(' ')} Q${r * 0.8 * Math.cos(82.5 * Math.PI / 180)} ${r * 0.8 * Math.sin(82.5 * Math.PI / 180)} 0 ${r}`} />)}
        </g>
      </svg>
      <div style={{ ...base, left: 120, top: 0, animation: 'cm-bob 2.2s ease-in-out infinite alternate' }}>
        <svg width="40" height="190" viewBox="0 0 40 190">
          <line x1="20" y1="0" x2="20" y2="160" stroke="#d8d0e8" strokeWidth="1" />
          <g stroke="#120818" strokeWidth="2.4" fill="none"><path d="M20 168 L4 156 M20 168 L2 170 M20 172 L4 184 M20 168 L36 156 M20 168 L38 170 M20 172 L36 184" /></g>
          <ellipse cx="20" cy="170" rx="9" ry="11" fill="#120818" /><circle cx="16" cy="166" r="1.8" fill="#ff5a20" /><circle cx="24" cy="166" r="1.8" fill="#ff5a20" />
        </svg>
      </div>
      {[[20, 652, 0.8], [96, 668, 0.6], [1180, 600, 0.9]].map(([x, y, k]) => (
        <svg key={x} width={90 * k} height={80 * k} viewBox="0 0 90 80" style={{ ...base, left: x, top: y }}>
          <ellipse cx="45" cy="78" rx="40" ry="5" fill="#000" opacity="0.35" />
          <ellipse cx="28" cy="48" rx="20" ry="27" fill="#d86a10" /><ellipse cx="62" cy="48" rx="20" ry="27" fill="#d86a10" />
          <ellipse cx="45" cy="48" rx="22" ry="29" fill="#ff8a20" />
          <path d="M45 20 Q44 10 50 4" stroke="#3a6a2a" strokeWidth="5" fill="none" />
          <g fill="#ffe060" style={{ animation: 'cm-glowface 1.1s ease-in-out infinite' }}>
            <path d="M28 40 L38 34 L38 46 Z" /><path d="M62 40 L52 34 L52 46 Z" />
            <path d="M24 56 L32 62 L38 56 L45 63 L52 56 L58 62 L66 56 Q45 78 24 56 Z" />
          </g>
        </svg>
      ))}
    </div>
  );
  const bulbs = Array.from({ length: 22 }, (_, i) => i);
  const cols = ['#ff4040', '#ffd040', '#40c8ff', '#50e060'];
  return (
    <div className="cm-season-art" style={{ ...base, inset: 0 }} aria-hidden>
      <svg width="1280" height="70" viewBox="0 0 1280 70" style={{ ...base, left: 0, top: 0 }}>
        <path d={`M0 10 ${bulbs.map(i => `Q${i * 60 + 30} 46 ${(i + 1) * 60} 10`).join(' ')}`} stroke="#1e3a22" strokeWidth="3" fill="none" />
        {bulbs.map(i => (
          <g key={i} style={{ animation: `cm-bulb 1.2s steps(1) ${(i % 3) * 0.4}s infinite` }}>
            <circle cx={i * 60 + 30} cy={34} r={11} fill={cols[i % 4]} opacity={0.35} />
            <rect x={i * 60 + 27} y={22} width={6} height={5} fill="#5a5a5a" />
            <ellipse cx={i * 60 + 30} cy={34} rx={5} ry={7} fill={cols[i % 4]} />
          </g>
        ))}
      </svg>
      <svg width="128" height="173" viewBox="0 0 170 230" style={{ ...base, right: 16, bottom: 46 }}>
        <rect x="74" y="196" width="22" height="26" fill="#5a3a22" />
        {[[85, 40, 60], [85, 90, 75], [85, 140, 85]].map(([cx, y, w], i) => <path key={i} d={`M${cx} ${y - 50} L${cx + w} ${y + 50} L${cx - w} ${y + 50} Z`} fill={i === 1 ? '#1e7a34' : '#1a6a2e'} />)}
        <path d="M85 0 L90 12 L103 12 L93 20 L97 33 L85 25 L73 33 L77 20 L67 12 L80 12 Z" fill="#ffd040" style={{ animation: 'cm-glowface 1.4s ease-in-out infinite' }} />
        {[[70, 70, 0], [100, 95, 1], [60, 125, 2], [110, 140, 3], [85, 160, 0], [50, 180, 1], [120, 182, 2], [92, 118, 3]].map(([x, y, c], i) => (
          <circle key={i} cx={x} cy={y} r="6" fill={cols[c]} style={{ animation: `cm-bulb 1s steps(1) ${(i % 2) * 0.5}s infinite` }} />
        ))}
        <rect x="18" y="200" width="34" height="26" fill="#d82a2a" /><rect x="32" y="200" width="6" height="26" fill="#ffd040" />
        <rect x="118" y="206" width="30" height="20" fill="#2a6ad8" /><rect x="130" y="206" width="6" height="20" fill="#f4f8fc" />
      </svg>
    </div>
  );
}
