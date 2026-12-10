// Menu themes (t34): the title screen and every menu page take the look of the selected level
// (or the one being browsed on the level page). Colours go through CSS variables on the menu root;
// buttons carry an effect layer that comes alive on hover / keyboard focus / touch press:
//   Cold Front — rain streaks and a lightning flicker     Red Dunes — blowing sand and sun glare
//   Black Bayou — rippling water, drifting moss, bubbles  White Out — falling snow and frost
//   Far Side — drifting stars, scan lines, a cyan sweep
// Pure CSS: no game state, no Math.random.
import type { CSSProperties } from 'react';
import type { LevelId } from '../state/levels';

interface MenuTheme {
  accent: string; glow: string; ink: string;
  btnBg: string; btnBorder: string; panelBg: string; panelBorder: string;
}

const THEMES: Record<LevelId, MenuTheme> = {
  coldfront: {
    accent: '#88ccff', glow: 'rgba(136,204,255,0.4)', ink: '#06121e',
    btnBg: 'rgba(8,14,24,0.86)', btnBorder: 'rgba(136,204,255,0.38)',
    panelBg: 'rgba(4,9,16,0.84)', panelBorder: 'rgba(136,204,255,0.28)',
  },
  desert: {
    accent: '#ffb65c', glow: 'rgba(255,170,80,0.42)', ink: '#2a1404',
    btnBg: 'rgba(44,24,10,0.86)', btnBorder: 'rgba(255,190,120,0.45)',
    panelBg: 'rgba(30,16,6,0.84)', panelBorder: 'rgba(255,190,120,0.32)',
  },
  swamp: {
    accent: '#a8e06a', glow: 'rgba(160,224,100,0.4)', ink: '#0c1a08',
    btnBg: 'rgba(12,24,16,0.88)', btnBorder: 'rgba(150,210,110,0.4)',
    panelBg: 'rgba(6,16,10,0.86)', panelBorder: 'rgba(150,210,110,0.3)',
  },
  snow: {
    accent: '#cdeeff', glow: 'rgba(205,238,255,0.5)', ink: '#0a1a2a',
    btnBg: 'rgba(24,40,60,0.84)', btnBorder: 'rgba(225,242,255,0.55)',
    panelBg: 'rgba(14,26,42,0.84)', panelBorder: 'rgba(225,242,255,0.4)',
  },
  moon: {
    accent: '#6ff4ff', glow: 'rgba(90,240,255,0.45)', ink: '#021014',
    btnBg: 'rgba(4,8,14,0.9)', btnBorder: 'rgba(90,240,255,0.42)',
    panelBg: 'rgba(2,5,10,0.88)', panelBorder: 'rgba(90,240,255,0.32)',
  },
};

export function menuVars(level: LevelId): CSSProperties {
  const t = THEMES[level] ?? THEMES.coldfront;
  return {
    '--menu-accent': t.accent, '--menu-glow': t.glow, '--menu-ink': t.ink,
    '--menu-btn-bg': t.btnBg, '--menu-btn-border': t.btnBorder,
    '--menu-panel-bg': t.panelBg, '--menu-panel-border': t.panelBorder,
  } as CSSProperties;
}

/** Plain hex accent per level, for SVG attributes (which can't read CSS variables). */
export function menuAccentHex(level: LevelId): string {
  return (THEMES[level] ?? THEMES.coldfront).accent;
}

// Shared layer rules, then one block per level. `.cm-fx` is the effect layer inside each themed
// button; its ::before / ::after give two more layers.
export const MENU_CSS = `
.cm-btn { position: relative; overflow: hidden; isolation: isolate; transition: transform 140ms, box-shadow 160ms, border-color 160ms; }
.cm-btn > .cm-fx, .cm-btn > .cm-fx::before, .cm-btn > .cm-fx::after {
  position: absolute; inset: 0; pointer-events: none; content: '';
}
.cm-btn > .cm-fx { z-index: -1; opacity: 0; transition: opacity 260ms ease; }
.cm-btn:hover > .cm-fx, .cm-btn:focus-visible > .cm-fx, .cm-btn:active > .cm-fx { opacity: 1; }
.cm-btn:hover, .cm-btn:focus-visible { transform: translateY(-2px); box-shadow: 0 0 22px var(--menu-glow); border-color: var(--menu-accent) !important; }
@media (prefers-reduced-motion: reduce) { .cm-fx, .cm-fx::before, .cm-fx::after { animation: none !important; } }

/* ── Black Bayou: water ripples along the bottom, moss drifting in from the top, bubbles. ── */
[data-menu="swamp"] .cm-fx {
  background:
    radial-gradient(ellipse 22px 6px at 20% 100%, rgba(150,220,200,0.35), transparent 70%),
    radial-gradient(ellipse 30px 7px at 70% 100%, rgba(150,220,200,0.3), transparent 70%),
    linear-gradient(180deg, transparent 52%, rgba(40,90,80,0.55) 60%, rgba(18,52,44,0.85) 100%);
  background-size: 120px 100%, 160px 100%, 100% 100%;
  animation: cm-water 3.2s linear infinite;
}
[data-menu="swamp"] .cm-fx::before {
  background: radial-gradient(ellipse 18px 10px at 20px 0, rgba(110,160,60,0.95), transparent 75%),
    radial-gradient(ellipse 26px 12px at 76px 0, rgba(84,130,48,0.9), transparent 75%),
    radial-gradient(ellipse 16px 9px at 124px 0, rgba(130,180,70,0.95), transparent 75%),
    radial-gradient(ellipse 24px 11px at 172px 0, rgba(90,140,50,0.9), transparent 75%),
    radial-gradient(ellipse 2.5px 26px at 12px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 16px at 31px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 32px at 47px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 20px at 66px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 28px at 83px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 18px at 104px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 36px at 122px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 22px at 141px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 30px at 163px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) ),
    radial-gradient(ellipse 2.5px 17px at 181px 0, rgba(100,146,58,0.9), rgba(100,146,58,0) );
  background-size: 200px 100%;
  background-repeat: repeat-x;
  transform-origin: top center;
  animation: cm-moss 3.4s ease-in-out infinite alternate;
}
[data-menu="swamp"] .cm-fx::after {
  background:
    radial-gradient(circle 3px at 18% 50%, rgba(200,255,230,0.7), transparent 80%),
    radial-gradient(circle 2px at 46% 50%, rgba(200,255,230,0.6), transparent 80%),
    radial-gradient(circle 3px at 77% 50%, rgba(200,255,230,0.7), transparent 80%);
  background-size: 100% 60px;
  animation: cm-bubbles 2.4s linear infinite;
}
@keyframes cm-water { from { background-position: 0 0, 0 0, 0 0; } to { background-position: 120px 0, -160px 0, 0 0; } }
@keyframes cm-moss { from { transform: skewX(-6deg) scaleY(0.92); } to { transform: skewX(6deg) scaleY(1.06); } }
@keyframes cm-bubbles { from { background-position: 0 70px; opacity: 0.2; } 50% { opacity: 1; } to { background-position: 0 -20px; opacity: 0; } }

/* ── Red Dunes: sand blowing sideways, a sun glare sweeping across, heat haze at the bottom. ── */
[data-menu="desert"] .cm-fx {
  background:
    repeating-linear-gradient(170deg, transparent 0 9px, rgba(255,200,130,0.28) 9px 10px, transparent 10px 23px),
    linear-gradient(180deg, transparent 60%, rgba(210,120,50,0.45) 100%);
  background-size: 300px 100%, 100% 100%;
  animation: cm-sand 0.9s linear infinite;
}
[data-menu="desert"] .cm-fx::before {
  background: linear-gradient(100deg, transparent 30%, rgba(255,230,170,0.45) 48%, rgba(255,250,220,0.6) 50%, rgba(255,230,170,0.45) 52%, transparent 70%);
  background-size: 260% 100%;
  animation: cm-glare 2.2s ease-in-out infinite;
}
[data-menu="desert"] .cm-fx::after {
  background:
    radial-gradient(circle 2px at 12% 60%, rgba(255,220,160,0.9), transparent 80%),
    radial-gradient(circle 1.5px at 40% 30%, rgba(255,220,160,0.8), transparent 80%),
    radial-gradient(circle 2px at 66% 75%, rgba(255,220,160,0.9), transparent 80%),
    radial-gradient(circle 1.5px at 88% 40%, rgba(255,220,160,0.8), transparent 80%);
  background-size: 140px 100%;
  animation: cm-grains 0.7s linear infinite;
}
@keyframes cm-sand { from { background-position: 0 0, 0 0; } to { background-position: -300px 0, 0 0; } }
@keyframes cm-glare { from { background-position: 120% 0; } to { background-position: -20% 0; } }
@keyframes cm-grains { from { background-position: 0 0; } to { background-position: -140px 4px; } }

/* ── Cold Front: rain streaks falling at a slant, puddle shine, a lightning flicker. ── */
[data-menu="coldfront"] .cm-fx {
  background:
    repeating-linear-gradient(105deg, transparent 0 14px, rgba(170,210,255,0.35) 14px 15px, transparent 15px 31px),
    linear-gradient(180deg, transparent 70%, rgba(80,130,190,0.35) 100%);
  background-size: 100% 120px, 100% 100%;
  animation: cm-rain 0.45s linear infinite;
}
[data-menu="coldfront"] .cm-fx::before {
  background: rgba(200,225,255,0.55);
  animation: cm-flash 3.6s steps(1) infinite;
}
[data-menu="coldfront"] .cm-fx::after {
  background: repeating-linear-gradient(95deg, transparent 0 26px, rgba(220,240,255,0.18) 26px 27px, transparent 27px 47px);
  background-size: 100% 90px;
  animation: cm-rain 0.7s linear infinite;
}
@keyframes cm-rain { from { background-position: 0 0, 0 0; } to { background-position: -30px 120px, 0 0; } }
@keyframes cm-flash { 0%, 88%, 92%, 100% { opacity: 0; } 89%, 91% { opacity: 1; } }

/* ── White Out: snowflakes falling in two layers, frost creeping in from the edges. ── */
[data-menu="snow"] .cm-fx {
  background:
    radial-gradient(circle 2.5px at 10% 20%, #fff, transparent 80%),
    radial-gradient(circle 2px at 35% 60%, #fff, transparent 80%),
    radial-gradient(circle 3px at 62% 35%, #fff, transparent 80%),
    radial-gradient(circle 2px at 85% 75%, #fff, transparent 80%);
  background-size: 110px 70px;
  animation: cm-snow 2.6s linear infinite;
}
[data-menu="snow"] .cm-fx::before {
  background:
    radial-gradient(circle 1.5px at 22% 40%, rgba(255,255,255,0.8), transparent 80%),
    radial-gradient(circle 1.5px at 74% 15%, rgba(255,255,255,0.8), transparent 80%);
  background-size: 70px 50px;
  animation: cm-snow2 4s linear infinite;
}
[data-menu="snow"] .cm-fx::after {
  box-shadow: inset 0 0 18px rgba(230,245,255,0.75), inset 0 -10px 16px rgba(255,255,255,0.35);
  animation: cm-frost 2.8s ease-in-out infinite alternate;
}
@keyframes cm-snow { from { background-position: 0 0; } to { background-position: 30px 70px; } }
@keyframes cm-snow2 { from { background-position: 0 0; } to { background-position: -20px 50px; } }
@keyframes cm-frost { from { opacity: 0.55; } to { opacity: 1; } }

/* ── Far Side: stars drifting past, scan lines, a cyan beam sweeping across. ── */
[data-menu="moon"] .cm-fx {
  background:
    radial-gradient(circle 1.5px at 15% 30%, #fff, transparent 80%),
    radial-gradient(circle 1px at 45% 70%, #cfe, transparent 80%),
    radial-gradient(circle 2px at 72% 20%, #fff, transparent 80%),
    radial-gradient(circle 1px at 90% 60%, #cfe, transparent 80%);
  background-size: 120px 100%;
  animation: cm-stars 3s linear infinite;
}
[data-menu="moon"] .cm-fx::before {
  background: repeating-linear-gradient(0deg, rgba(110,245,255,0.12) 0 1px, transparent 1px 4px);
  animation: cm-scan 1.2s linear infinite;
}
[data-menu="moon"] .cm-fx::after {
  background: linear-gradient(90deg, transparent 40%, rgba(110,245,255,0.45) 50%, transparent 60%);
  background-size: 250% 100%;
  animation: cm-glare 1.6s linear infinite;
}
@keyframes cm-stars { from { background-position: 0 0; } to { background-position: -120px 0; } }
@keyframes cm-scan { from { background-position: 0 0; } to { background-position: 0 8px; } }
`;
