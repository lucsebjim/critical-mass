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
  // t55 seasonal levels (their buttons are decorated by seasonTheme.tsx).
  halloween: {
    accent: '#ff9a2e', glow: 'rgba(255,140,40,0.5)', ink: '#1a0800',
    btnBg: 'rgba(30,10,40,0.9)', btnBorder: 'rgba(255,150,50,0.5)',
    panelBg: 'rgba(20,6,28,0.9)', panelBorder: 'rgba(255,150,50,0.38)',
  },
  christmas: {
    accent: '#ff5a5a', glow: 'rgba(255,80,80,0.45)', ink: '#1a0404',
    btnBg: 'rgba(12,40,22,0.9)', btnBorder: 'rgba(255,220,140,0.55)',
    panelBg: 'rgba(8,28,16,0.9)', panelBorder: 'rgba(255,220,140,0.4)',
  },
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
  // t51
  jungle: {
    accent: '#7ee08a', glow: 'rgba(110,224,130,0.42)', ink: '#06180a',
    btnBg: 'rgba(10,30,16,0.88)', btnBorder: 'rgba(120,220,130,0.42)',
    panelBg: 'rgba(6,22,10,0.86)', panelBorder: 'rgba(120,220,130,0.3)',
  },
  ruins: {
    accent: '#ffa860', glow: 'rgba(255,150,80,0.4)', ink: '#1e0e06',
    btnBg: 'rgba(30,24,28,0.9)', btnBorder: 'rgba(220,160,120,0.4)',
    panelBg: 'rgba(20,16,18,0.88)', panelBorder: 'rgba(220,160,120,0.3)',
  },
  volcano: {
    accent: '#ff7a30', glow: 'rgba(255,100,30,0.5)', ink: '#1e0602',
    btnBg: 'rgba(28,10,8,0.9)', btnBorder: 'rgba(255,110,50,0.48)',
    panelBg: 'rgba(18,6,4,0.88)', panelBorder: 'rgba(255,110,50,0.34)',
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

/** Inline SVG as a CSS url(). */
function svg(markup: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' ${markup}</svg>`)}")`;
}

// ── t35: decorations hanging around the outside of the buttons ───────────────
const ICICLES = svg(`width='120' height='34' viewBox='0 0 120 34'><defs><linearGradient id='i' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffffff'/><stop offset='1' stop-color='#a9dcff' stop-opacity='0.85'/></linearGradient></defs><path d='M0 0 H120 V3 L116 3 L113 20 L110 3 L101 3 L97 30 L93 3 L84 3 L81 14 L78 3 L66 3 L62 26 L58 3 L49 3 L46 17 L43 3 L32 3 L28 33 L24 3 L15 3 L12 12 L9 3 L0 3 Z' fill='url(#i)' stroke='#e8f6ff' stroke-width='0.8'/><path d='M27 6 L28 24 M61 6 L62 19 M96 6 L97 22' stroke='#ffffff' stroke-width='1.2' opacity='0.8'/>`);
const SNOWCAP = svg(`width='140' height='16' viewBox='0 0 140 16'><path d='M0 16 V9 Q10 2 22 7 Q32 0 46 6 Q58 1 70 7 Q84 0 96 6 Q108 2 120 7 Q130 3 140 8 V16 Z' fill='#ffffff'/><path d='M0 12 Q35 9 70 12 T140 12' stroke='#cfe8ff' stroke-width='1.5' fill='none'/>`);
const VINE_SIDE = svg(`width='34' height='150' viewBox='0 0 34 150'><path d='M17 0 C4 20 30 38 16 58 C4 76 28 92 15 112 C8 124 20 136 14 150' stroke='#476b2a' stroke-width='3' fill='none'/><path d='M17 0 C4 20 30 38 16 58 C4 76 28 92 15 112' stroke='#73a33f' stroke-width='1.2' fill='none'/><g fill='#5f9436'><ellipse cx='8' cy='22' rx='7' ry='3.5' transform='rotate(-30 8 22)'/><ellipse cx='26' cy='44' rx='7' ry='3.5' transform='rotate(25 26 44)'/><ellipse cx='7' cy='72' rx='7' ry='3.5' transform='rotate(-25 7 72)'/><ellipse cx='26' cy='98' rx='6' ry='3' transform='rotate(30 26 98)'/><ellipse cx='9' cy='126' rx='6' ry='3' transform='rotate(-30 9 126)'/></g><g fill='#91c75a'><circle cx='20' cy='86' r='2'/><circle cx='12' cy='36' r='1.6'/></g>`);
const VINE_HANG = svg(`width='160' height='40' viewBox='0 0 160 40'><path d='M0 2 Q40 8 80 2 T160 2' stroke='#476b2a' stroke-width='3' fill='none'/><path d='M30 5 C26 14 36 22 30 34' stroke='#476b2a' stroke-width='2' fill='none'/><path d='M112 4 C118 12 106 18 112 28' stroke='#476b2a' stroke-width='2' fill='none'/><g fill='#5f9436'><ellipse cx='24' cy='16' rx='5' ry='2.6' transform='rotate(-30 24 16)'/><ellipse cx='35' cy='26' rx='5' ry='2.6' transform='rotate(30 35 26)'/><ellipse cx='117' cy='13' rx='5' ry='2.6' transform='rotate(30 117 13)'/><ellipse cx='60' cy='7' rx='6' ry='3' transform='rotate(10 60 7)'/><ellipse cx='140' cy='6' rx='6' ry='3' transform='rotate(-10 140 6)'/></g><circle cx='30' cy='35' r='2.2' fill='#91c75a'/>`);
const DUNE = svg(`width='220' height='18' viewBox='0 0 220 18'><path d='M0 18 V12 Q30 4 62 10 Q96 15 128 7 Q164 0 196 9 Q210 12 220 10 V18 Z' fill='#d9a464'/><path d='M0 12 Q30 4 62 10 Q96 15 128 7 Q164 0 196 9' stroke='#f2c88c' stroke-width='1.5' fill='none'/>`);
const CACTUS = svg(`width='26' height='40' viewBox='0 0 26 40'><path d='M10 40 V8 Q13 2 16 8 V40 Z M10 24 H5 V14 Q7 10 9 14 V20 H10 Z M16 20 H21 V10 Q19 6 17 10 V16 H16 Z' fill='#4e8a46' stroke='#2f5c2b' stroke-width='1'/>`);
const DRIPS = svg(`width='90' height='40' viewBox='0 0 90 40'><g fill='#a9d4ff'><path d='M14 0 Q17 7 14 9 Q11 7 14 0Z'/><path d='M52 0 Q56 9 52 11 Q48 9 52 0Z'/><path d='M76 0 Q78 5 76 7 Q74 5 76 0Z'/></g>`);
// t51
const LEAF = svg(`width='46' height='40' viewBox='0 0 46 40'><path d='M2 38 C6 18 22 4 44 2 C40 22 26 34 2 38 Z' fill='#3f8a3a' stroke='#2a5e26' stroke-width='1'/><path d='M2 38 C14 26 26 16 40 6' stroke='#8fd07a' stroke-width='1.4' fill='none'/><path d='M12 28 L10 20 M20 22 L18 13 M28 16 L27 8 M14 30 L22 30 M22 24 L30 23 M30 17 L37 15' stroke='#6ab25a' stroke-width='1' fill='none'/>`);
const LIANA = svg(`width='150' height='44' viewBox='0 0 150 44'><path d='M0 3 Q38 14 75 4 T150 3' stroke='#5a3a22' stroke-width='3' fill='none'/><path d='M44 9 C40 20 50 28 44 42' stroke='#3a6a2a' stroke-width='2' fill='none'/><path d='M104 7 C110 16 98 24 104 36' stroke='#3a6a2a' stroke-width='2' fill='none'/><g fill='#4f9a40'><ellipse cx='38' cy='20' rx='6' ry='3' transform='rotate(-30 38 20)'/><ellipse cx='50' cy='31' rx='6' ry='3' transform='rotate(30 50 31)'/><ellipse cx='110' cy='18' rx='6' ry='3' transform='rotate(30 110 18)'/><ellipse cx='20' cy='9' rx='7' ry='3' transform='rotate(10 20 9)'/><ellipse cx='130' cy='8' rx='7' ry='3' transform='rotate(-10 130 8)'/></g><circle cx='44' cy='42' r='2.4' fill='#ff5a5a'/><circle cx='104' cy='36' r='2' fill='#ffd040'/>`);
const RUBBLE = svg(`width='200' height='22' viewBox='0 0 200 22'><path d='M0 22 L4 14 L16 12 L22 6 L34 9 L40 15 L54 13 L60 4 L76 7 L82 14 L98 12 L104 8 L120 10 L128 3 L142 8 L150 15 L166 12 L172 6 L188 9 L200 14 V22 Z' fill='#6a6266' stroke='#3a3436' stroke-width='1'/><path d='M22 6 L30 18 M60 4 L66 16 M128 3 L134 14 M172 6 L176 16' stroke='#3a3436' stroke-width='1'/><path d='M88 12 L92 -2 M94 13 L100 0' stroke='#8a5a3a' stroke-width='1.6'/>`);
const CRACKS = svg(`width='120' height='40' viewBox='0 0 120 40'><path d='M6 0 L12 10 L8 18 L16 30 M60 0 L56 8 L64 16 L58 26 M104 0 L110 12 L106 20' stroke='#ffb070' stroke-width='1.3' fill='none' opacity='0.9'/>`);
const LAVA_DRIP = svg(`width='100' height='36' viewBox='0 0 100 36'><defs><linearGradient id='l' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffe060'/><stop offset='0.4' stop-color='#ff7a20'/><stop offset='1' stop-color='#c02a0a'/></linearGradient></defs><path d='M0 0 H100 V3 L94 3 Q92 14 89 3 L72 3 Q70 26 64 30 Q60 26 60 3 L38 3 Q35 12 33 3 L18 3 Q16 22 12 24 Q8 22 8 3 L0 3 Z' fill='url(#l)'/>`);
const CRUST = svg(`width='140' height='14' viewBox='0 0 140 14'><path d='M0 14 V8 L10 4 L22 7 L30 2 L44 6 L58 3 L70 7 L84 2 L96 6 L110 3 L124 7 L140 4 V14 Z' fill='#2a1a16' stroke='#ff6a20' stroke-width='0.8'/><path d='M30 4 L34 12 M84 4 L88 12' stroke='#ff8a30' stroke-width='1'/>`);
const ANTENNA = svg(`width='30' height='36' viewBox='0 0 30 36'><path d='M15 36 V12 M8 20 L15 12 L22 20' stroke='#89e9f5' stroke-width='2' fill='none'/><circle cx='15' cy='8' r='4' fill='#6ff4ff'/>`);

// Shared layer rules, then one block per level. `.cm-fx` is the effect layer inside each themed
// button; its ::before / ::after give two more layers.
export const MENU_CSS = `
.cm-btn { position: relative; overflow: visible; isolation: isolate; transition: transform 140ms, box-shadow 160ms, border-color 160ms; }
.cm-btn > .cm-fx, .cm-btn > .cm-fx::before, .cm-btn > .cm-fx::after {
  position: absolute; inset: 0; pointer-events: none; content: '';
}
.cm-btn > .cm-fx { z-index: -1; opacity: 0; transition: opacity 260ms ease; overflow: hidden; border-radius: inherit; }
.cm-btn:hover > .cm-fx, .cm-btn:focus-visible > .cm-fx, .cm-btn:active > .cm-fx { opacity: 1; }
.cm-btn:hover, .cm-btn:focus-visible { transform: translateY(-2px); box-shadow: 0 0 22px var(--menu-glow); border-color: var(--menu-accent) !important; }
/* t41: press squash, a light sweep on hover, a ring on click, a breathing Play button, and the
   title buttons sliding in one after another. */
.cm-btn:active { transform: translateY(1px) scale(0.96) !important; transition-duration: 60ms; }
.cm-btn::before, .cm-btn::after { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 1; }
.cm-btn::before {
  background: linear-gradient(115deg, transparent 38%, rgba(255,255,255,0.32) 50%, transparent 62%);
  background-size: 260% 100%; background-position: 160% 0; opacity: 0;
}
.cm-btn:hover::before, .cm-btn:focus-visible::before { animation: cm-shine 0.75s ease-out; }
.cm-btn::after { box-shadow: 0 0 0 0 var(--menu-accent); opacity: 0; }
.cm-btn:active::after { animation: cm-ring-out 0.45s ease-out; }
.cm-btn.cm-primary { animation: cm-breathe 2.6s ease-in-out infinite; }
.cm-stagger > * { animation: cm-in 0.5s cubic-bezier(.2,1.25,.5,1) backwards; }
.cm-stagger > :nth-child(2) { animation-delay: 0.06s; } .cm-stagger > :nth-child(3) { animation-delay: 0.12s; }
.cm-stagger > :nth-child(4) { animation-delay: 0.18s; } .cm-stagger > :nth-child(5) { animation-delay: 0.24s; }
.cm-stagger > :nth-child(6) { animation-delay: 0.30s; }
@keyframes cm-shine { 0% { opacity: 1; background-position: 160% 0; } 100% { opacity: 1; background-position: -60% 0; } }
@keyframes cm-ring-out { 0% { opacity: 0.9; box-shadow: 0 0 0 0 var(--menu-accent); } 100% { opacity: 0; box-shadow: 0 0 0 14px var(--menu-accent); } }
@keyframes cm-breathe { 0%, 100% { box-shadow: 0 0 6px var(--menu-glow); } 50% { box-shadow: 0 0 26px var(--menu-glow), 0 0 2px var(--menu-accent); } }
@keyframes cm-in { from { opacity: 0; transform: translateX(40px) scale(0.96); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .cm-btn, .cm-btn::before, .cm-btn::after, .cm-stagger > * { animation: none !important; } }
@media (prefers-reduced-motion: reduce) { .cm-fx, .cm-fx::before, .cm-fx::after, .cm-deco, .cm-deco::before, .cm-deco::after { animation: none !important; } }
/* t35: decorations around the outside. Always faintly there; they grow and move on hover. */
.cm-btn > .cm-deco, .cm-btn > .cm-deco::before, .cm-btn > .cm-deco::after { position: absolute; pointer-events: none; content: ''; }
.cm-btn > .cm-deco { inset: -14px -14px -30px -14px; z-index: 2; opacity: 0.8; transition: opacity 260ms; }
.cm-btn:hover > .cm-deco, .cm-btn:focus-visible > .cm-deco, .cm-btn:active > .cm-deco { opacity: 1; }
.cm-btn > .cm-deco::before { left: 10px; right: 10px; }
.cm-btn > .cm-deco::after { left: 8px; right: 8px; }

/* White Out: snow piled on top, icicles hanging under, growing longer and dripping on hover. */
[data-menu="snow"] .cm-deco::after { top: 4px; height: 16px; background: ${SNOWCAP} repeat-x; background-size: 140px 16px; }
[data-menu="snow"] .cm-deco::before { bottom: 0; height: 34px; background: ${ICICLES} repeat-x; background-size: 120px 34px;
  transform-origin: top; transform: scaleY(0.55); transition: transform 500ms cubic-bezier(.3,1.4,.6,1); }
[data-menu="snow"] .cm-btn:hover > .cm-deco::before, [data-menu="snow"] .cm-btn:focus-visible > .cm-deco::before { transform: scaleY(1); animation: cm-drip 2.4s ease-in-out 500ms infinite; }
@keyframes cm-drip { 0%, 100% { filter: none; } 50% { filter: drop-shadow(0 3px 2px rgba(200,235,255,0.8)); } }

/* Black Bayou: vines climbing down both sides and hanging under the button, swaying. */
[data-menu="swamp"] .cm-deco { background: ${VINE_SIDE} no-repeat left -4px top -6px / 30px 130px, ${VINE_SIDE} no-repeat right -4px top -6px / 30px 130px; }
[data-menu="swamp"] .cm-deco::before { bottom: 2px; height: 40px; background: ${VINE_HANG} repeat-x; background-size: 160px 40px; transform-origin: top; transform: scaleY(0.6); transition: transform 500ms; }
[data-menu="swamp"] .cm-btn:hover > .cm-deco::before, [data-menu="swamp"] .cm-btn:focus-visible > .cm-deco::before { transform: scaleY(1); animation: cm-sway 2.6s ease-in-out infinite alternate; }
[data-menu="swamp"] .cm-btn:hover > .cm-deco, [data-menu="swamp"] .cm-btn:focus-visible > .cm-deco { animation: cm-vine 3s ease-in-out infinite alternate; }
@keyframes cm-sway { from { transform: scaleY(1) skewX(-5deg); } to { transform: scaleY(1.08) skewX(5deg); } }
@keyframes cm-vine { from { background-position: left -6px top -6px, right -2px top -6px; } to { background-position: left -2px top -2px, right -6px top -2px; } }

/* Red Dunes: a sand drift piled along the bottom and a little cactus at the corner. */
[data-menu="desert"] .cm-deco::before { bottom: 22px; height: 18px; background: ${DUNE} repeat-x; background-size: 220px 18px; transition: transform 400ms; transform-origin: bottom; transform: scaleY(0.7); }
[data-menu="desert"] .cm-deco::after { right: 2px; left: auto; bottom: 26px; width: 26px; height: 40px; background: ${CACTUS} no-repeat; transform-origin: bottom; transform: scale(0.8); transition: transform 400ms cubic-bezier(.3,1.6,.6,1); }
[data-menu="desert"] .cm-btn:hover > .cm-deco::before, [data-menu="desert"] .cm-btn:focus-visible > .cm-deco::before { transform: scaleY(1); animation: cm-dune 1.2s linear infinite; }
[data-menu="desert"] .cm-btn:hover > .cm-deco::after, [data-menu="desert"] .cm-btn:focus-visible > .cm-deco::after { transform: scale(1.1); }
@keyframes cm-dune { from { background-position: 0 0; } to { background-position: -220px 0; } }

/* Cold Front: rain dripping off the bottom edge. */
[data-menu="coldfront"] .cm-deco::before { bottom: 0; height: 40px; background: ${DRIPS} repeat-x; background-size: 90px 40px; opacity: 0.5; }
[data-menu="coldfront"] .cm-btn:hover > .cm-deco::before, [data-menu="coldfront"] .cm-btn:focus-visible > .cm-deco::before { opacity: 1; animation: cm-drops 0.9s linear infinite; }
@keyframes cm-drops { from { background-position: 0 0; } to { background-position: 0 40px; } }

/* Far Side: a little antenna on top with a blinking light, and a glow ring. */
[data-menu="moon"] .cm-deco::after { right: 22px; left: auto; top: -18px; width: 30px; height: 36px; background: ${ANTENNA} no-repeat; opacity: 0; transform: translateY(10px); transition: opacity 250ms, transform 350ms cubic-bezier(.3,1.6,.6,1); animation: cm-blink 1.4s steps(1) infinite; }
[data-menu="moon"] .cm-btn:hover > .cm-deco::after, [data-menu="moon"] .cm-btn:focus-visible > .cm-deco::after { opacity: 1; transform: none; }
[data-menu="moon"] .cm-btn:hover > .cm-deco::before, [data-menu="moon"] .cm-btn:focus-visible > .cm-deco::before { top: 10px; bottom: 26px; left: 10px; right: 10px; border-radius: 8px; box-shadow: 0 0 0 1px rgba(110,245,255,0.5), 0 0 18px rgba(110,245,255,0.5); animation: cm-ring 1.6s ease-in-out infinite alternate; }
@keyframes cm-blink { 0%, 60% { filter: none; } 61%, 100% { filter: brightness(0.4); } }
@keyframes cm-ring { from { opacity: 0.4; } to { opacity: 1; } }

/* t51 Green Hell: big leaves at the corners, a liana with fruit hanging under, swaying. */
[data-menu="jungle"] .cm-deco { background: ${LEAF} no-repeat left -6px top -4px / 40px 34px; }
[data-menu="jungle"] .cm-deco::after { left: auto; right: -2px; top: auto; bottom: 18px; width: 40px; height: 34px; background: ${LEAF} no-repeat; transform: scaleX(-1) rotate(10deg); transform-origin: bottom right; transition: transform 500ms cubic-bezier(.3,1.6,.6,1); }
[data-menu="jungle"] .cm-deco::before { bottom: 0; height: 44px; background: ${LIANA} repeat-x; background-size: 150px 44px; transform-origin: top; transform: scaleY(0.6); transition: transform 500ms; }
[data-menu="jungle"] .cm-btn:hover > .cm-deco::before, [data-menu="jungle"] .cm-btn:focus-visible > .cm-deco::before { transform: scaleY(1); animation: cm-sway 2.2s ease-in-out infinite alternate; }
[data-menu="jungle"] .cm-btn:hover > .cm-deco::after, [data-menu="jungle"] .cm-btn:focus-visible > .cm-deco::after { transform: scaleX(-1) rotate(-12deg) scale(1.15); }

/* t51 Dead City: a rubble heap with rebar along the bottom; glowing cracks spread on hover. */
[data-menu="ruins"] .cm-deco::before { bottom: 20px; height: 22px; background: ${RUBBLE} repeat-x; background-size: 200px 22px; transform-origin: bottom; transform: scaleY(0.7); transition: transform 400ms; }
[data-menu="ruins"] .cm-deco::after { top: 12px; height: 40px; background: ${CRACKS} repeat-x; background-size: 120px 40px; opacity: 0; transition: opacity 300ms; }
[data-menu="ruins"] .cm-btn:hover > .cm-deco::before, [data-menu="ruins"] .cm-btn:focus-visible > .cm-deco::before { transform: scaleY(1); animation: cm-rumble 0.25s steps(2) 3; }
[data-menu="ruins"] .cm-btn:hover > .cm-deco::after, [data-menu="ruins"] .cm-btn:focus-visible > .cm-deco::after { opacity: 0.85; animation: cm-flicker 1.6s steps(1) infinite; }
@keyframes cm-rumble { 0% { transform: translateX(-1px) scaleY(1); } 50% { transform: translateX(1px) scaleY(1); } }
@keyframes cm-flicker { 0%, 40%, 44%, 100% { opacity: 0.85; } 42% { opacity: 0.3; } }

/* t51 Ash Peak: a cracked rock crust on top and lava dripping off the bottom, glowing. */
[data-menu="volcano"] .cm-deco::after { top: 4px; height: 14px; background: ${CRUST} repeat-x; background-size: 140px 14px; }
[data-menu="volcano"] .cm-deco::before { bottom: 0; height: 36px; background: ${LAVA_DRIP} repeat-x; background-size: 100px 36px; transform-origin: top; transform: scaleY(0.5); transition: transform 600ms cubic-bezier(.3,1.4,.6,1); filter: drop-shadow(0 0 4px rgba(255,110,30,0.8)); }
[data-menu="volcano"] .cm-btn:hover > .cm-deco::before, [data-menu="volcano"] .cm-btn:focus-visible > .cm-deco::before { transform: scaleY(1); animation: cm-lava 1.8s ease-in-out infinite alternate; }
@keyframes cm-lava { from { filter: drop-shadow(0 0 3px rgba(255,110,30,0.6)); } to { filter: drop-shadow(0 0 10px rgba(255,160,40,1)); } }

/* ── t51 Green Hell: falling leaves, light shafts through the canopy, dripping water. ── */
[data-menu="jungle"] .cm-fx {
  background:
    linear-gradient(100deg, transparent 20%, rgba(220,255,180,0.22) 26%, transparent 32%, transparent 58%, rgba(220,255,180,0.18) 63%, transparent 68%),
    linear-gradient(180deg, rgba(20,60,20,0.2), rgba(10,40,14,0.55));
  animation: cm-shafts 4s ease-in-out infinite alternate;
}
[data-menu="jungle"] .cm-fx::before {
  background:
    radial-gradient(ellipse 5px 2.5px at 15% 20%, rgba(120,200,90,0.95), transparent 80%),
    radial-gradient(ellipse 4px 2px at 48% 55%, rgba(180,210,80,0.9), transparent 80%),
    radial-gradient(ellipse 5px 2.5px at 80% 35%, rgba(100,180,70,0.95), transparent 80%);
  background-size: 130px 70px;
  animation: cm-leaves 3.2s linear infinite;
}
[data-menu="jungle"] .cm-fx::after {
  background: repeating-linear-gradient(90deg, transparent 0 22px, rgba(200,240,255,0.3) 22px 23px, transparent 23px 41px);
  background-size: 100% 30px;
  -webkit-mask: linear-gradient(180deg, #000 0 30%, transparent 70%); mask: linear-gradient(180deg, #000 0 30%, transparent 70%);
  animation: cm-drip2 1.1s linear infinite;
}
@keyframes cm-shafts { from { background-position: -40px 0, 0 0; } to { background-position: 40px 0, 0 0; } }
@keyframes cm-leaves { from { background-position: 0 0; } to { background-position: 40px 70px; } }
@keyframes cm-drip2 { from { background-position: 0 -30px; } to { background-position: 0 30px; } }

/* ── t51 Dead City: smoke rolling past, ash falling, a fire glow pulsing from below. ── */
[data-menu="ruins"] .cm-fx {
  background:
    radial-gradient(ellipse 60px 22px at 20% 40%, rgba(90,80,84,0.55), transparent 75%),
    radial-gradient(ellipse 80px 26px at 70% 60%, rgba(70,62,66,0.5), transparent 75%),
    linear-gradient(0deg, rgba(255,120,50,0.38), transparent 65%);
  background-size: 240px 100%, 300px 100%, 100% 100%;
  animation: cm-smoke 3s linear infinite;
}
[data-menu="ruins"] .cm-fx::before {
  background:
    radial-gradient(circle 1.6px at 12% 30%, rgba(210,200,196,0.9), transparent 80%),
    radial-gradient(circle 1.2px at 44% 70%, rgba(210,200,196,0.8), transparent 80%),
    radial-gradient(circle 1.6px at 76% 20%, rgba(210,200,196,0.9), transparent 80%);
  background-size: 90px 60px;
  animation: cm-ash 3.6s linear infinite;
}
[data-menu="ruins"] .cm-fx::after { background: rgba(255,140,60,0.18); animation: cm-glowpulse 1.3s ease-in-out infinite alternate; }
@keyframes cm-smoke { from { background-position: 0 0, 0 0, 0 0; } to { background-position: -240px 0, 300px 0, 0 0; } }
@keyframes cm-ash { from { background-position: 0 0; } to { background-position: -25px 60px; } }
@keyframes cm-glowpulse { from { opacity: 0.2; } to { opacity: 1; } }

/* ── t51 Ash Peak: lava welling up from the bottom, embers rising, heat shimmer. ── */
[data-menu="volcano"] .cm-fx {
  background:
    radial-gradient(ellipse 40px 14px at 25% 100%, rgba(255,220,80,0.85), transparent 75%),
    radial-gradient(ellipse 50px 16px at 75% 100%, rgba(255,200,60,0.8), transparent 75%),
    linear-gradient(0deg, rgba(255,90,20,0.85) 0%, rgba(200,40,10,0.5) 30%, transparent 62%);
  background-size: 160px 100%, 200px 100%, 100% 100%;
  animation: cm-magma 2.4s ease-in-out infinite alternate;
}
[data-menu="volcano"] .cm-fx::before {
  background:
    radial-gradient(circle 2px at 14% 50%, rgba(255,210,90,1), transparent 80%),
    radial-gradient(circle 1.5px at 42% 50%, rgba(255,150,50,1), transparent 80%),
    radial-gradient(circle 2px at 70% 50%, rgba(255,200,80,1), transparent 80%),
    radial-gradient(circle 1.5px at 90% 50%, rgba(255,130,40,1), transparent 80%);
  background-size: 100% 50px;
  animation: cm-embers 1.6s linear infinite;
}
[data-menu="volcano"] .cm-fx::after {
  background: repeating-linear-gradient(0deg, transparent 0 5px, rgba(255,160,80,0.08) 5px 6px);
  animation: cm-heat 0.5s ease-in-out infinite alternate;
}
@keyframes cm-magma { from { background-position: 0 4px, 0 6px, 0 0; } to { background-position: 60px 0, -60px 0, 0 0; } }
@keyframes cm-embers { from { background-position: 0 60px; opacity: 0.3; } 40% { opacity: 1; } to { background-position: 10px -20px; opacity: 0; } }
@keyframes cm-heat { from { transform: skewX(-1.5deg); } to { transform: skewX(1.5deg); } }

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
