// HUD themes (t32): the in-game panels, labels and banners take the look of the level being
// played. Every theme sets the same CSS custom properties on the HUD wrapper; panel styles read
// them through `var(--hud-…)`, so a component only needs PANEL / LABEL / ACCENT below.
//
// Status colours (health, timer, rarity, warnings) stay the same in every theme so they always
// mean the same thing; the theme changes the frame, texture and accent around them.
import type { CSSProperties } from 'react';
import type { LevelId } from '../state/levels';
import { seasonOf } from '../state/season';

interface Theme {
  /** Panel fill (top → bottom). */
  top: string; bottom: string;
  /** Hairline border and corner-bracket colour. */
  border: string; bracket: string;
  /** Accent: banner text, current stage, highlights. */
  accent: string; accentGlow: string;
  /** Small caps label colour. */
  label: string;
  /** Extra background texture layer (CSS gradient), or 'none'. */
  texture: string;
  /** Outer glow / shadow. */
  shadow: string;
  /** Panel corner radius in px. */
  radius: number;
}

// Corner brackets drawn with gradients: two short strokes at each corner.
function brackets(c: string, len = 12, w = 2): string {
  const h = `linear-gradient(${c}, ${c})`;
  return [
    `${h} top left / ${len}px ${w}px no-repeat`, `${h} top left / ${w}px ${len}px no-repeat`,
    `${h} top right / ${len}px ${w}px no-repeat`, `${h} top right / ${w}px ${len}px no-repeat`,
    `${h} bottom left / ${len}px ${w}px no-repeat`, `${h} bottom left / ${w}px ${len}px no-repeat`,
    `${h} bottom right / ${len}px ${w}px no-repeat`, `${h} bottom right / ${w}px ${len}px no-repeat`,
  ].join(', ');
}

const THEMES: Record<Exclude<LevelId, 'halloween' | 'christmas'>, Theme> = {
  // Night forest op: dark steel-navy, cool blue brackets, faint scan lines like a night scope.
  coldfront: {
    top: 'rgba(14,24,38,0.86)', bottom: 'rgba(7,13,22,0.78)',
    border: 'rgba(130,180,230,0.22)', bracket: 'rgba(150,205,255,0.75)',
    accent: '#9fd4ff', accentGlow: 'rgba(120,190,255,0.45)', label: 'rgba(170,200,230,0.75)',
    texture: 'repeating-linear-gradient(0deg, rgba(160,210,255,0.035) 0 1px, transparent 1px 4px)',
    shadow: '0 6px 18px rgba(0,0,0,0.4)', radius: 6,
  },
  // Desert: sun-baked leather and brass, warm orange accent, hazard-tape stripe along the top.
  desert: {
    top: 'rgba(58,34,16,0.88)', bottom: 'rgba(34,19,8,0.8)',
    border: 'rgba(240,180,110,0.35)', bracket: 'rgba(255,196,120,0.85)',
    accent: '#ffb65c', accentGlow: 'rgba(255,160,70,0.5)', label: 'rgba(245,210,160,0.8)',
    texture: 'repeating-linear-gradient(135deg, rgba(255,190,100,0.16) 0 6px, rgba(30,16,6,0.16) 6px 12px) top / 100% 3px no-repeat',
    shadow: '0 6px 18px rgba(40,16,0,0.45)', radius: 4,
  },
  // Swamp: murky moss-green glass, lime accent, soft spore dots.
  swamp: {
    top: 'rgba(20,34,22,0.88)', bottom: 'rgba(10,20,12,0.8)',
    border: 'rgba(150,200,110,0.3)', bracket: 'rgba(180,230,120,0.75)',
    accent: '#bde86e', accentGlow: 'rgba(170,230,90,0.45)', label: 'rgba(190,215,160,0.78)',
    texture: 'radial-gradient(rgba(190,230,140,0.08) 1px, transparent 1.6px) 0 0 / 9px 9px',
    shadow: '0 6px 18px rgba(0,10,0,0.45)', radius: 14,
  },
  // Snow: frosted slate glass with an icy rim and a bright frost highlight along the top edge.
  snow: {
    top: 'rgba(40,58,80,0.82)', bottom: 'rgba(22,34,50,0.74)',
    border: 'rgba(225,242,255,0.5)', bracket: 'rgba(240,250,255,0.9)',
    accent: '#d6f0ff', accentGlow: 'rgba(200,235,255,0.6)', label: 'rgba(215,232,248,0.85)',
    texture: 'linear-gradient(180deg, rgba(255,255,255,0.16), rgba(255,255,255,0) 40%)',
    shadow: '0 6px 20px rgba(10,25,45,0.4), 0 0 12px rgba(210,240,255,0.15)', radius: 10,
  },
  // Moon: sci-fi console, near-black with cyan glow and scan lines.
  moon: {
    top: 'rgba(6,10,18,0.86)', bottom: 'rgba(3,6,12,0.8)',
    border: 'rgba(90,240,255,0.38)', bracket: 'rgba(110,245,255,0.95)',
    accent: '#6ff4ff', accentGlow: 'rgba(90,240,255,0.55)', label: 'rgba(150,230,240,0.8)',
    texture: 'repeating-linear-gradient(0deg, rgba(110,245,255,0.06) 0 1px, transparent 1px 3px)',
    shadow: '0 0 16px rgba(90,240,255,0.18), 0 6px 18px rgba(0,0,0,0.5)', radius: 3,
  },
  // t51 Jungle: deep leaf-green glass, bright green accent, leaf-vein texture.
  jungle: {
    top: 'rgba(12,36,18,0.88)', bottom: 'rgba(6,22,10,0.8)',
    border: 'rgba(120,220,130,0.3)', bracket: 'rgba(140,235,150,0.8)',
    accent: '#7ee08a', accentGlow: 'rgba(110,224,130,0.45)', label: 'rgba(180,225,180,0.8)',
    texture: 'repeating-linear-gradient(60deg, rgba(140,230,150,0.05) 0 1px, transparent 1px 7px)',
    shadow: '0 6px 18px rgba(0,16,4,0.45)', radius: 12,
  },
  // t51 City: concrete grey with an amber warning accent and hazard stripes along the top.
  ruins: {
    top: 'rgba(34,30,32,0.9)', bottom: 'rgba(20,18,20,0.82)',
    border: 'rgba(220,160,120,0.3)', bracket: 'rgba(255,170,100,0.8)',
    accent: '#ffa860', accentGlow: 'rgba(255,150,80,0.45)', label: 'rgba(225,205,190,0.78)',
    texture: 'repeating-linear-gradient(135deg, rgba(255,170,90,0.18) 0 6px, rgba(20,16,18,0.18) 6px 12px) top / 100% 3px no-repeat',
    shadow: '0 6px 18px rgba(0,0,0,0.5)', radius: 2,
  },
  // t51 Volcano: black glass with a molten orange rim glow.
  volcano: {
    top: 'rgba(30,10,8,0.9)', bottom: 'rgba(14,4,2,0.84)',
    border: 'rgba(255,110,50,0.38)', bracket: 'rgba(255,130,50,0.9)',
    accent: '#ff7a30', accentGlow: 'rgba(255,100,30,0.55)', label: 'rgba(240,190,160,0.8)',
    texture: 'linear-gradient(0deg, rgba(255,90,20,0.14), rgba(255,90,20,0) 45%)',
    shadow: '0 0 14px rgba(255,90,20,0.2), 0 6px 18px rgba(0,0,0,0.5)', radius: 5,
  },
};

/** CSS custom properties for the HUD wrapper of the given level. */
export function hudVars(level: LevelId): CSSProperties {
  const base = (level === 'halloween' ? THEMES.swamp : level === 'christmas' ? THEMES.snow : THEMES[level]) ?? THEMES.coldfront;
  // t54/t55: festive accent colours on the seasonal levels.
  const season = seasonOf(level);
  const t: Theme = season === 'halloween'
    ? { ...base, bracket: 'rgba(255,150,50,0.9)', accent: '#ff9a2e', accentGlow: 'rgba(255,130,40,0.55)', border: 'rgba(170,90,220,0.45)', top: 'rgba(32,12,44,0.88)', bottom: 'rgba(16,6,24,0.82)' }
    : season === 'christmas'
      ? { ...base, bracket: 'rgba(255,220,140,0.9)', accent: '#ff6a6a', accentGlow: 'rgba(255,90,90,0.5)', border: 'rgba(90,200,120,0.45)', top: 'rgba(12,40,22,0.88)', bottom: 'rgba(6,24,12,0.82)' }
      : base;
  return {
    '--hud-bg': `${brackets(t.bracket)}, ${t.texture}, linear-gradient(180deg, ${t.top}, ${t.bottom})`,
    '--hud-border': `1px solid ${t.border}`,
    '--hud-border-color': t.border,
    '--hud-shadow': `${t.shadow}, inset 0 1px 0 rgba(255,255,255,0.06)`,
    '--hud-radius': '0px', // t72: square pixel panels
    '--hud-accent': t.accent,
    '--hud-accent-glow': t.accentGlow,
    '--hud-label': t.label,
  } as CSSProperties;
}

/** Shared themed panel (layout props are added by each component). */
export const PANEL: CSSProperties = {
  background: 'var(--hud-bg)',
  border: 'var(--hud-border)',
  borderRadius: 'var(--hud-radius)' as unknown as number,
  boxShadow: 'var(--hud-shadow)',
};

export const ACCENT = 'var(--hud-accent)';
export const ACCENT_GLOW = 'var(--hud-accent-glow)';
export const LABEL_COLOR = 'var(--hud-label)';
