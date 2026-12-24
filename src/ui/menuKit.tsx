// Shared building blocks for the menu pages (buttons, panels, colours).
import type { CSSProperties, ReactNode } from 'react';

/** Themed per selected level (t34): see menuTheme.ts. */
export const ACCENT = 'var(--menu-accent, #88ccff)';
export const GLOW = 'var(--menu-glow, rgba(136,204,255,0.4))';
export const FONT = "'Critical Pixel', 'Tiny5', sans-serif"; // t72: pixel font
export const MONO = "'Critical Pixel', 'Tiny5', sans-serif";

export const resetBtn: CSSProperties = {
  font: 'inherit', color: 'inherit', cursor: 'pointer', padding: 0, margin: 0, outlineOffset: 3,
};

export function MenuButton({ children, onClick, primary, autoFocus, style }: {
  children: ReactNode; onClick: () => void; primary?: boolean; autoFocus?: boolean; style?: CSSProperties;
}) {
  return (
    <button data-nav data-autofocus={autoFocus ? '' : undefined} onClick={onClick}
      className={primary ? 'cm-btn cm-primary' : 'cm-btn'} style={{
      ...resetBtn, fontSize: 28, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase',
      padding: '13px 24px', borderRadius: 0,
      color: primary ? 'var(--menu-ink, #06121e)' : '#eef4fa',
      background: primary ? ACCENT : 'var(--menu-btn-bg, rgba(8,14,22,0.85))',
      border: `2px solid ${primary ? ACCENT : 'var(--menu-btn-border, rgba(136,204,255,0.35))'}`,
      textShadow: primary ? 'none' : '0 1px 3px rgba(0,0,0,0.8)',
      ...style,
    }}>
      <span className="cm-fx" aria-hidden="true" />
      <span className="cm-deco" aria-hidden="true" />
      <span className="px-fat" style={{ position: 'relative', zIndex: 2 }}>{children}</span>
    </button>
  );
}

export function Panel({ title, children, onBack, narrow }: { title: string; children: ReactNode; onBack: () => void; narrow?: boolean }) {
  return (
    <div style={{
      width: narrow ? 760 : 1200, maxHeight: 680, overflowY: 'auto', overflowX: 'hidden', padding: '30px 36px', borderRadius: 0,
      background: 'var(--menu-panel-bg, rgba(4,8,14,0.82))', border: '1px solid var(--menu-panel-border, rgba(136,204,255,0.25))',
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 24 }}>
        <div className="px-fat" style={{ fontSize: 40, fontWeight: 700, letterSpacing: 3, color: '#fff' }}>{title}</div>
        <button onClick={onBack} style={{ ...resetBtn, background: 'none', border: 'none', fontSize: 22, color: '#7f97ad', letterSpacing: 2 }}>
          ESC · BACK
        </button>
      </div>
      {children}
    </div>
  );
}

