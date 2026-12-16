// Inventory, part picker and achievements pages of the main menu.
// Reads and writes plain-TS progress state only (no Phaser).
import { useState, type ReactNode } from 'react';
import { ACHIEVEMENTS, PARTS, equip, isPartUnlocked, partDef, progress, type PartDef, type PartSlot } from '../state/progress';
import { LEVELS, levelInfo, type LevelId } from '../state/levels';
import { JET_SKINS } from '../game/theme/loadoutTheme';
import { PLAYER_JET, type JetPalette } from '../game/theme/factions';
import { ACCENT, GLOW, MONO, MenuButton, Panel, resetBtn } from './menuKit';
import { armory, gunDef, SLOT_COUNT, type GunId } from '../state/armory';
import { ArmorIcon, kitSummary } from './KitPages';
import { ItemIcon } from './WeaponHud';
import { ACH, isEarned, stat, type AchTier } from '../state/achievements';

const SLOTS: { slot: PartSlot; label: string }[] = [
  { slot: 'jet',  label: 'Jet' },
  { slot: 'gun',  label: 'Gun' },
  { slot: 'bomb', label: 'Bomb' },
];

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

// ── Inventory: the plane's parts, then the soldier's kit ────────────────────

export type KitSection = 'guns' | 'tools' | 'armor';

const invCard = {
  ...resetBtn, textAlign: 'left' as const, borderRadius: 10, padding: '10px 14px 12px',
  background: 'rgba(8,14,22,0.92)', border: '2px solid rgba(136,204,255,0.3)',
  display: 'flex', flexDirection: 'column' as const, gap: 4, minWidth: 0,
};

function SectionLabel({ children }: { children: ReactNode }) {
  return <div style={{ fontFamily: MONO, fontSize: 16, color: '#7f97ad', letterSpacing: 3, margin: '4px 0 8px' }}>{children}</div>;
}

function CardHead({ label, right }: { label: string; right?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 15, color: '#6f879c' }}>
      <span>{label.toUpperCase()}</span>{right && <span>{right}</span>}
    </div>
  );
}

export function InventoryPage({ onBack, onOpenSlot, onOpenKit }: {
  onBack: () => void; onOpenSlot: (s: PartSlot) => void; onOpenKit: (k: KitSection) => void;
}) {
  const k = kitSummary();
  const guns = armory.slots.filter((g): g is GunId => g !== null);
  return (
    <Panel title="Inventory" onBack={onBack}>
      <SectionLabel>PLANE</SectionLabel>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
        {SLOTS.map(({ slot, label }, i) => {
          const part = partDef(progress.loadout[slot]);
          const all = PARTS.filter(p => p.slot === slot);
          const open = all.filter(p => isPartUnlocked(p.id)).length;
          return (
            <button key={slot} data-nav data-autofocus={i === 0 ? '' : undefined} onClick={() => onOpenSlot(slot)} className="cm-card" style={invCard}>
              <CardHead label={label} right={`${open}/${all.length}`} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 96, height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <PartIcon part={part} />
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: '#fff', minWidth: 0 }}>{part.name}</div>
              </div>
            </button>
          );
        })}
      </div>
      <SectionLabel>SOLDIER</SectionLabel>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
        <button data-nav onClick={() => onOpenKit('guns')} className="cm-card" style={invCard}>
          <CardHead label="Guns" right={`${guns.length}/${SLOT_COUNT}`} />
          <div style={{ minHeight: 72, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
            {guns.slice(0, 4).map(g => <span key={g} style={{ fontSize: 17, color: '#d8e2ec' }}>▸ {gunDef(g).name}</span>)}
          </div>
          <div style={{ fontSize: 16, color: ACCENT, letterSpacing: 2 }}>CHANGE ›</div>
        </button>
        <button data-nav onClick={() => onOpenKit('tools')} className="cm-card" style={invCard}>
          <CardHead label="Side tools" right={`${k.tools.filter(Boolean).length}/${k.tools.length}`} />
          <div style={{ minHeight: 72, display: 'flex', alignItems: 'center', gap: 8 }}>
            {k.tools.map((t, i) => t
              ? <ItemIcon key={i} kind={t} size={40} />
              : <span key={i} style={{ width: 40, height: 40, borderRadius: 6, border: '2px dashed rgba(136,204,255,0.25)' }} />)}
          </div>
          <div style={{ fontSize: 16, color: ACCENT, letterSpacing: 2 }}>CHANGE ›</div>
        </button>
        <button data-nav onClick={() => onOpenKit('armor')} className="cm-card" style={invCard}>
          <CardHead label="Armor" />
          <div style={{ minHeight: 72, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ArmorIcon id={k.armor.id} size={56} />
            <span style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{k.armor.name}</span>
          </div>
          <div style={{ fontSize: 16, color: ACCENT, letterSpacing: 2 }}>CHANGE ›</div>
        </button>
      </div>
      <MenuButton onClick={onBack} style={{ width: 240 }}>Back</MenuButton>
    </Panel>
  );
}

// ── Part picker for one slot ────────────────────────────────────────────────

export function PartsPage({ slot, onBack }: { slot: PartSlot; onBack: () => void }) {
  const parts = PARTS.filter(p => p.slot === slot);
  const [, bump] = useState(0);
  const [focus, setFocus] = useState<PartDef>(partDef(progress.loadout[slot]));
  const label = SLOTS.find(s => s.slot === slot)!.label;
  const pick = (p: PartDef) => { if (equip(p.id)) bump(n => n + 1); setFocus(p); };
  const unlocked = isPartUnlocked(focus.id);
  const isOn = progress.loadout[slot] === focus.id;
  const compact = parts.length > 5;

  return (
    <Panel title={`Choose ${label.toLowerCase()}`} onBack={onBack}>
      {/* t62: wraps into rows of up to 5 (compact cards when there are many) so nothing runs off screen. */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(5, Math.max(parts.length, 3))}, 1fr)`, gap: compact ? 10 : 14, marginBottom: compact ? 12 : 20 }}>
        {parts.map(p => {
          const open = isPartUnlocked(p.id);
          const on = progress.loadout[slot] === p.id;
          return (
            <button key={p.id} data-nav data-autofocus={on ? '' : undefined}
              onClick={() => pick(p)} onFocus={() => setFocus(p)} onMouseEnter={() => setFocus(p)}
              className="cm-card"
              style={{
                ...resetBtn, textAlign: 'left', borderRadius: 10, padding: compact ? '8px 12px 10px' : '14px 16px 16px', position: 'relative', minWidth: 0,
                background: open ? 'rgba(8,14,22,0.92)' : 'rgba(8,14,22,0.6)',
                border: `2px ${open ? 'solid' : 'dashed'} ${on ? ACCENT : focus.id === p.id ? 'rgba(136,204,255,0.6)' : 'rgba(136,204,255,0.2)'}`,
                boxShadow: on ? `0 0 22px ${GLOW}` : 'none',
                cursor: open ? 'pointer' : 'not-allowed',
              }}>
              <div style={{ height: compact ? 58 : 96, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', filter: open ? 'none' : 'grayscale(1) brightness(0.55)' }}>
                <PartIcon part={p} />
              </div>
              <div style={{ fontSize: compact ? 21 : 26, fontWeight: 700, color: open ? '#fff' : '#8195a8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
              <div style={{ fontSize: compact ? 15 : 18, color: on ? ACCENT : open ? '#9fb2c3' : '#6f879c' }}>
                {on ? 'EQUIPPED' : open ? 'Tap to equip' : p.unlock!.startsWith('ach:') ? 'Seasonal event reward' : `Beat ${levelInfo(p.unlock as LevelId).name} to unlock`}
              </div>
              {!open && <div style={{ position: 'absolute', top: 12, right: 14 }}><LockIcon /></div>}
            </button>
          );
        })}
      </div>
      {/* Details of the highlighted part. */}
      <div style={{
        display: 'flex', gap: 24, alignItems: 'center', padding: '14px 20px', borderRadius: 8, marginBottom: 22,
        background: 'rgba(136,204,255,0.06)', borderLeft: `4px solid ${unlocked ? ACCENT : '#55677a'}`, minHeight: 100,
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 30, fontWeight: 700, color: '#fff' }}>
            {focus.name} {isOn && <span style={{ fontSize: 20, color: ACCENT, letterSpacing: 2, marginLeft: 8 }}>EQUIPPED</span>}
          </div>
          <div style={{ fontSize: 22, color: '#b9cad8' }}>{focus.desc}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontFamily: MONO, fontSize: 19, color: unlocked ? '#cfe6f8' : '#6f879c' }}>
          {focus.stats.map(s => <span key={s}>▸ {s}</span>)}
        </div>
      </div>
      <MenuButton onClick={onBack} style={{ width: 240 }}>Back</MenuButton>
    </Panel>
  );
}

// ── Achievements: 3D coins with a diorama of each level ────────────────────

const TIER_COLOR: Record<AchTier, string> = { bronze: '#d08a4a', silver: '#c8d2dc', gold: '#f2c94c' };

/** t52: the challenge list: every lifetime goal with a progress bar and its credit reward. */
function ChallengeList() {
  const done = ACH.filter(d => isEarned(d.id)).length;
  return (
    <>
      <div style={{ fontFamily: MONO, fontSize: 20, color: '#7f97ad', marginBottom: 12 }}>
        {done}/{ACH.length} DONE · Each pays store credits once
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, maxHeight: 420, overflowY: 'auto', paddingRight: 6, marginBottom: 18 }}>
        {ACH.map(d => {
          const earned = isEarned(d.id), v = Math.min(d.goal, stat(d.stat)), f = v / d.goal;
          return (
            <div key={d.id} className="cm-card" tabIndex={0} data-nav style={{
              padding: '10px 12px', borderRadius: 8, display: 'flex', gap: 12, alignItems: 'center',
              background: earned ? 'rgba(242,201,76,0.08)' : 'rgba(136,204,255,0.04)',
              border: `1px solid ${earned ? TIER_COLOR[d.tier] : 'rgba(136,204,255,0.14)'}`, opacity: earned ? 1 : 0.92,
            }}>
              <div style={{
                width: 40, height: 40, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: earned ? `radial-gradient(circle at 35% 30%, #fff8, ${TIER_COLOR[d.tier]} 45%, #0006)` : 'rgba(255,255,255,0.06)',
                border: `2px solid ${TIER_COLOR[d.tier]}`, fontFamily: MONO, fontSize: 16, color: earned ? '#1a1406' : TIER_COLOR[d.tier],
              }}>{earned ? '✓' : d.tier[0].toUpperCase()}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 19, fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.name}</span>
                  <span style={{ fontFamily: MONO, fontSize: 14, color: ACCENT, whiteSpace: 'nowrap' }}>+{d.reward}</span>
                </div>
                <div style={{ fontSize: 14, color: '#9fb2c4', margin: '2px 0 6px' }}>{d.desc}</div>
                <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                  <div style={{ width: `${f * 100}%`, height: '100%', background: earned ? TIER_COLOR[d.tier] : ACCENT, transition: 'width 400ms' }} />
                </div>
                <div style={{ fontFamily: MONO, fontSize: 12, color: '#7f97ad', marginTop: 3 }}>{v} / {d.goal}</div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function AchievementsPage({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<'medals' | 'challenges'>('medals');
  if (tab === 'challenges') return (
    <Panel title="Achievements" onBack={onBack}>
      <style>{COIN_CSS}</style>
      <AchTabs tab={tab} setTab={setTab} />
      <ChallengeList />
      <MenuButton autoFocus onClick={onBack} style={{ width: 240 }}>Back</MenuButton>
    </Panel>
  );
  return <MedalsPage onBack={onBack} tab={tab} setTab={setTab} />;
}

function AchTabs({ tab, setTab }: { tab: 'medals' | 'challenges'; setTab: (t: 'medals' | 'challenges') => void }) {
  const b = (t: 'medals' | 'challenges', label: string) => (
    <button data-nav onClick={() => setTab(t)} style={{
      ...resetBtn, padding: '8px 18px', borderRadius: 6, fontSize: 18, letterSpacing: 2, cursor: 'pointer',
      background: tab === t ? ACCENT : 'transparent', color: tab === t ? '#06121e' : ACCENT, border: `1px solid ${ACCENT}`,
    }}>{label}</button>
  );
  return <div style={{ display: 'flex', gap: 10, marginBottom: 14, marginTop: -8 }}>{b('medals', 'LEVEL MEDALS')}{b('challenges', 'CHALLENGES')}</div>;
}

function MedalsPage({ onBack, tab, setTab }: { onBack: () => void; tab: 'medals' | 'challenges'; setTab: (t: 'medals' | 'challenges') => void }) {
  const [active, setActive] = useState<LevelId | null>(null);
  const earnedCount = ACHIEVEMENTS.filter(a => progress.achieved.includes(a.level)).length;
  const shown = ACHIEVEMENTS.find(a => a.level === active) ?? null;

  return (
    <Panel title="Achievements" onBack={onBack}>
      <style>{COIN_CSS}</style>
      <AchTabs tab={tab} setTab={setTab} />
      <div style={{ fontFamily: MONO, fontSize: 20, color: '#7f97ad', marginBottom: 14 }}>
        {earnedCount}/{ACHIEVEMENTS.length} EARNED · Beat a level to earn its medal
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px 10px', marginBottom: 14, justifyItems: 'center' }}>
        {ACHIEVEMENTS.map(a => {
          const earned = progress.achieved.includes(a.level);
          const on = active === a.level;
          return (
            <button key={a.level} data-nav
              aria-label={`${a.name}${earned ? '' : ' (locked)'}`}
              className={`cm-coin${on ? ' spin' : ''}${earned ? '' : ' locked'}`}
              onMouseEnter={() => setActive(a.level)} onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(a.level)} onBlur={() => setActive(null)}
              onClick={() => setActive(a.level)}
              style={{ ...resetBtn, background: 'none', border: 'none' }}>
              <div className="cm-coin-body">
                {RIM_LAYERS.map(z => <div key={z} className="cm-coin-rim" style={{ transform: `translateZ(${z}px)` }} />)}
                <div className="cm-coin-face front"><Diorama level={a.level} /></div>
                <div className="cm-coin-face back"><Emblem /></div>
              </div>
              {!earned && <div className="cm-coin-lock"><LockIcon /></div>}
            </button>
          );
        })}
      </div>
      {/* Tooltip for the hovered / focused / tapped coin. */}
      <div style={{
        minHeight: 110, padding: '12px 20px', borderRadius: 8, marginBottom: 16,
        background: 'rgba(136,204,255,0.06)', borderLeft: `4px solid ${shown ? (progress.achieved.includes(shown.level) ? '#f2c94c' : '#55677a') : 'transparent'}`,
      }}>
        {shown ? (() => {
          const earned = progress.achieved.includes(shown.level);
          const prize = partDef(shown.unlocks);
          return (
            <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 32, fontWeight: 700, color: '#fff' }}>
                  {shown.name}
                  <span style={{ fontFamily: MONO, fontSize: 18, marginLeft: 12, letterSpacing: 2, color: earned ? '#f2c94c' : '#7f97ad' }}>
                    {earned ? 'EARNED' : 'LOCKED'}
                  </span>
                </div>
                <div style={{ fontSize: 22, color: '#b9cad8' }}>{shown.desc}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 17, letterSpacing: 2, color: '#7f97ad' }}>UNLOCKS</div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: earned ? ACCENT : '#cfd8e0' }}>{prize.name}</div>
                  <div style={{ fontSize: 17, color: '#8ea3b6' }}>{SLOTS.find(s => s.slot === prize.slot)!.label}</div>
                </div>
                <div style={{ width: 120, display: 'flex', justifyContent: 'center' }}><PartIcon part={prize} /></div>
              </div>
            </div>
          );
        })() : (
          <div style={{ fontSize: 22, color: '#6f879c', paddingTop: 34 }}>Hover or tap a medal to see what it is for.</div>
        )}
      </div>
      <MenuButton autoFocus onClick={onBack} style={{ width: 240 }}>Back</MenuButton>
    </Panel>
  );
}

/** Depths (px) of the stacked discs that give the coin its thickness. */
const RIM_LAYERS = [-7, -5.5, -4, -2.5, -1, 0.5, 2, 3.5, 5, 6.5];

const COIN_CSS = `
.cm-card { transition: transform 120ms, box-shadow 120ms, border-color 120ms; }
.cm-card:hover, .cm-card:focus-visible { transform: translateY(-4px); }
.cm-coin { position: relative; width: 118px; height: 118px; perspective: 900px; outline-offset: 6px; border-radius: 50%; }
.cm-coin-body { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateY(0deg); }
.cm-coin.spin .cm-coin-body { animation: cm-spin 2.4s linear infinite; }
@keyframes cm-spin { from { transform: rotateX(8deg) rotateY(0deg); } to { transform: rotateX(8deg) rotateY(360deg); } }
.cm-coin-rim { position: absolute; inset: 0; border-radius: 50%; background: #a8781e; box-shadow: inset 0 0 0 3px #7a5512; }
.cm-coin-face { position: absolute; inset: 0; border-radius: 50%; overflow: hidden; backface-visibility: hidden;
  border: 8px solid #e8b83c; box-shadow: inset 0 0 0 3px #8a6418, inset 0 0 18px rgba(0,0,0,0.45); box-sizing: border-box; }
.cm-coin-face.front { transform: translateZ(8px); }
.cm-coin-face.back { transform: rotateY(180deg) translateZ(8px); background: radial-gradient(circle at 40% 35%, #ffe08a, #d8a12c 60%, #9a6c16); }
.cm-coin-face svg { width: 100%; height: 100%; display: block; }
.cm-coin:not(.spin) .cm-coin-rim { visibility: hidden; }
.cm-coin.locked .cm-coin-face { filter: grayscale(1) brightness(0.5); }
.cm-coin.locked .cm-coin-face, .cm-coin.locked .cm-coin-rim { border-color: #8a8f96; }
.cm-coin-lock { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%) scale(1.6); pointer-events: none;
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.8)); }
.cm-coin.spin .cm-coin-lock { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .cm-coin.spin .cm-coin-body { animation-duration: 6s; } }
`;

/** Back of each coin: a star medal. */
function Emblem() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="34" fill="none" stroke="#8a6418" strokeWidth="2.5" />
      <polygon points="50,22 57,41 77,41 61,53 67,73 50,61 33,73 39,53 23,41 43,41" fill="#fff3c4" stroke="#8a6418" strokeWidth="2" />
    </svg>
  );
}

/** A tiny scene of the level inside the coin. */
function Diorama({ level }: { level: LevelId }) {
  const [sky, ground] = LEVELS.find(l => l.id === level)!.preview;
  const jet = (x: number, y: number, s: number, pal: JetPalette = PLAYER_JET) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}><JetShape pal={pal} /></g>
  );
  let scene: ReactNode;
  switch (level) {
    case 'swamp':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        <circle cx="72" cy="26" r="9" fill="#d7e4c0" opacity="0.85" />
        <rect y="34" width="100" height="14" fill="#9fb59a" opacity="0.18" />
        {[14, 30, 80, 92].map((x, i) => <g key={x}>
          <rect x={x - 1.5} y={46 - i % 2 * 6} width="3" height="30" fill="#141d16" />
          <ellipse cx={x} cy={44 - i % 2 * 6} rx="9" ry="7" fill="#22341f" />
          <ellipse cx={x + 3} cy={50 - i % 2 * 6} rx="6" ry="4" fill="#2d4426" />
        </g>)}
        <rect y="70" width="100" height="30" fill={ground} />
        <rect y="74" width="100" height="26" fill="#1a2a26" opacity="0.8" />
        {[20, 46, 70].map(x => <rect key={x} x={x} y={80} width="14" height="1.5" fill="#6d8a70" opacity="0.6" />)}
        {jet(52, 56, 0.6)}
      </>;
      break;
    case 'desert':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        <circle cx="30" cy="34" r="13" fill="#ffd27a" />
        <rect x="58" y="48" width="26" height="20" fill="#9a4f2c" /><rect x="54" y="46" width="34" height="4" fill="#b8613a" />
        <path d="M0 70 Q25 58 50 68 T100 64 V100 H0Z" fill={ground} />
        <path d="M0 82 Q30 72 60 80 T100 78 V100 H0Z" fill="#b0743c" />
        {/* tank */}
        <g transform="translate(34 72)">
          <rect x="-9" y="-3" width="18" height="6" rx="2" fill="#7a5a32" /><rect x="-5" y="-7" width="9" height="4" fill="#8e6a3c" />
          <rect x="4" y="-6.5" width="9" height="1.6" fill="#5a4224" /><rect x="-7" y="-5.5" width="3" height="1.2" fill="#d23a2a" />
        </g>
        {jet(66, 30, 0.5)}
        <path d="M64 33 L36 66" stroke="#ffe8a0" strokeWidth="1" strokeDasharray="3 3" opacity="0.8" />
      </>;
      break;
    case 'coldfront':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        {[[12, 14], [30, 8], [56, 18], [84, 12], [70, 28]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="0.9" fill="#cfe0ff" />)}
        <ellipse cx="62" cy="22" rx="30" ry="9" fill="#18263a" />
        <polyline points="66,26 60,40 66,40 58,56" fill="none" stroke="#e8f0ff" strokeWidth="1.6" />
        <polygon points="0,72 18,46 30,60 44,40 62,66 78,50 100,70 100,100 0,100" fill="#1e3348" />
        <polygon points="44,40 38,49 50,49" fill="#dfe8f2" /><polygon points="18,46 13,53 23,53" fill="#dfe8f2" />
        <rect y="76" width="100" height="24" fill={ground} />
        {[8, 18, 82, 92].map(x => <polygon key={x} points={`${x},66 ${x - 5},80 ${x + 5},80`} fill="#0e1c16" />)}
        {[40, 48, 56].map((x, i) => <rect key={x} x={x} y={70 - i * 3} width="6" height={10 + i * 3} fill="#0b1520" />)}
        <circle cx="47" cy="66" r="1" fill="#ffd060" />
        {jet(36, 34, 0.5)}
      </>;
      break;
    case 'snow':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        <polygon points="0,66 22,34 38,54 56,26 76,52 100,38 100,100 0,100" fill="#c6d6e4" />
        <polygon points="56,26 48,38 64,38" fill="#ffffff" /><polygon points="22,34 16,43 28,43" fill="#ffffff" />
        <rect y="70" width="100" height="30" fill={ground} />
        <path d="M0 74 Q50 66 100 76" stroke="#ffffff" strokeWidth="3" fill="none" />
        {[[10, 20], [26, 60], [44, 14], [66, 64], [80, 22], [90, 58], [56, 82], [16, 86]].map(([x, y]) =>
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill="#ffffff" opacity="0.9" />)}
        {jet(54, 50, 0.6, JET_SKINS.arctic ?? PLAYER_JET)}
      </>;
      break;
    case 'moon':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        {[[8, 10], [20, 30], [40, 8], [86, 34], [64, 14], [12, 50], [92, 8]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="#fff" />)}
        <circle cx="72" cy="28" r="13" fill="#2e6fd0" />
        <path d="M64 22 q6 -4 10 2 q-2 6 -8 4z M74 32 q5 -2 7 3 q-4 4 -7 0z" fill="#5fae5a" />
        <path d="M0 74 Q30 64 60 72 T100 70 V100 H0Z" fill={ground} />
        <ellipse cx="26" cy="82" rx="10" ry="3" fill="#4e5157" /><ellipse cx="70" cy="86" rx="7" ry="2.2" fill="#4e5157" />
        <rect x="40" y="64" width="16" height="8" rx="2" fill="#9aa0a8" /><path d="M42 64 a6 6 0 0 1 12 0z" fill="#b8bec6" />
        {jet(36, 44, 0.55, JET_SKINS.ufo ?? PLAYER_JET)}
      </>;
      break;
    case 'jungle':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        <polygon points="58,70 64,54 76,54 82,70" fill="#5a6a4a" /><polygon points="62,54 66,44 74,44 78,54" fill="#6a7a5a" /><rect x="67" y="38" width="6" height="6" fill="#7a8a6a" />
        {[8, 22, 36, 90].map((x, i) => <g key={x}>
          <rect x={x - 1.5} y={40 + i % 2 * 6} width="3" height="40" fill="#3a2a1a" />
          <ellipse cx={x} cy={40 + i % 2 * 6} rx="11" ry="8" fill="#1f5a24" /><ellipse cx={x + 4} cy={46 + i % 2 * 6} rx="7" ry="5" fill="#2e7a30" />
        </g>)}
        <path d="M30 20 Q34 34 30 46 M44 18 Q40 30 46 42" stroke="#2a5a22" strokeWidth="1.5" fill="none" />
        <rect y="74" width="100" height="26" fill={ground} />
        {jet(52, 30, 0.55, JET_SKINS.viper ?? PLAYER_JET)}
      </>;
      break;
    case 'ruins':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        <circle cx="26" cy="46" r="10" fill="#ffb070" opacity="0.8" />
        <polygon points="0,70 0,40 10,40 10,34 16,34 16,46 26,46 26,30 34,30 36,40 44,38 44,52 56,52 56,26 62,24 64,32 70,32 70,48 82,48 84,36 92,36 92,44 100,44 100,70" fill="#2e2428" />
        {[[4, 46], [20, 52], [30, 36], [60, 34], [74, 54], [96, 50]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="2" height="2" fill="#ffb060" opacity="0.8" />)}
        <path d="M62 24 Q70 10 60 2" stroke="#5a4a4e" strokeWidth="5" fill="none" opacity="0.6" />
        <rect y="70" width="100" height="30" fill={ground} />
        {jet(40, 60, 0.55, JET_SKINS.ghost ?? PLAYER_JET)}
      </>;
      break;
    case 'volcano':
      scene = <>
        <rect width="100" height="100" fill={sky} />
        <polygon points="20,72 46,26 56,26 84,72" fill="#1e1210" />
        <polygon points="46,26 56,26 54,32 48,32" fill="#ff6a20" />
        <path d="M50 30 Q48 44 42 54 Q40 62 34 72" stroke="#ff7a20" strokeWidth="2.5" fill="none" />
        <ellipse cx="54" cy="16" rx="12" ry="8" fill="#3a2a28" opacity="0.9" /><ellipse cx="62" cy="8" rx="10" ry="6" fill="#4a3634" opacity="0.8" />
        {[[40, 18], [60, 22], [52, 10]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill="#ffb040" />)}
        <rect y="72" width="100" height="28" fill={ground} />
        <ellipse cx="70" cy="84" rx="14" ry="3" fill="#ff5a14" />
        {jet(30, 46, 0.55, JET_SKINS.inferno ?? PLAYER_JET)}
      </>;
      break;
  }
  return <svg viewBox="0 0 100 100" aria-hidden="true">{scene}</svg>;
}

// ── Icons ───────────────────────────────────────────────────────────────────

function PartIcon({ part, big }: { part: PartDef; big?: boolean }) {
  if (part.slot === 'jet') return <JetIcon pal={JET_SKINS[part.id] ?? PLAYER_JET} big={big} />;
  if (part.slot === 'gun') return <GunIcon twin={part.id === 'twin'} />;
  return <BombIcon cluster={part.id === 'cluster'} />;
}

/** Side view of a fighter in the given skin, matching the in-game model. */
function JetShape({ pal }: { pal: JetPalette }) {
  const body = hex(pal.body), dark = hex(pal.dark);
  return (
    <g>
      <polygon points="-16,-5 -30,-5 -37,-23 -30,-23" fill={body} />
      <polygon points="-27,-14 -33,-14 -35.5,-21 -30.5,-21" fill={hex(pal.marking)} />
      <polygon points="38,0.5 28,-2 16,-5 0,-6.5 -22,-6.5 -32,-5 -37,-3.5 -37,3.5 -30,5.5 -6,6.5 12,6 26,3" fill={body} />
      {pal.camo.map((c, i) => <ellipse key={i} cx={-18 + i * 16} cy={-1 + (i % 2) * 2} rx="7" ry="2.6" fill={hex(c)} />)}
      <polygon points="38,0.5 30,-1.6 30,3.4" fill={dark} />
      <polygon points="22,-4.5 16,-9.5 8,-10.5 2,-6.5" fill={hex(pal.canopy)} />
      <polygon points="6,2.5 -9,2.5 -19,10.5 -13,10.5" fill={dark} />
      <polygon points="-25,2 -34,2 -39,8 -33,8" fill={dark} />
      <circle cx="-8" cy="-0.5" r="3.6" fill={hex(pal.marking)} /><circle cx="-8" cy="-0.5" r="1.8" fill={hex(pal.markingCore)} />
      <rect x="-40" y="-3.5" width="3.5" height="7" fill="#2a2e33" />
    </g>
  );
}

function JetIcon({ pal, big }: { pal: JetPalette; big?: boolean }) {
  return (
    <svg viewBox="-44 -26 92 40" width={big ? 250 : 180} height={big ? 108 : 78} aria-hidden="true">
      {pal.heli ? <ChinookShape pal={pal} /> : pal.ufo ? <UfoShape pal={pal} /> : pal.sleigh ? <SleighShape pal={pal} /> : <JetShape pal={pal} />}
    </svg>
  );
}

/** t64: Santa's sleigh with two reindeer (matches the in-game model, scaled to fit the icon). */
function SleighShape({ pal }: { pal: JetPalette }) {
  const red = hex(pal.body), dark = hex(pal.dark), gold = hex(pal.marking);
  const deer = (cx: number, cy: number, nose: boolean) => <g>
    <path d={`M${cx + 5} ${cy + 2} l3 7 M${cx - 5} ${cy + 2} l-3 7`} stroke="#5a3a1e" strokeWidth="1.5" />
    <ellipse cx={cx} cy={cy} rx="8.5" ry="4.2" fill="#8a5a30" />
    <path d={`M${cx + 6} ${cy - 1} L${cx + 10} ${cy - 7}`} stroke="#8a5a30" strokeWidth="3.2" />
    <ellipse cx={cx + 11.5} cy={cy - 8} rx="3.6" ry="2.6" fill="#8a5a30" />
    <ellipse cx={cx + 14.5} cy={cy - 7} rx="2.4" ry="1.6" fill="#8a5a30" />
    <path d={`M${cx + 10} ${cy - 10} L${cx + 8} ${cy - 16} M${cx + 11.5} ${cy - 10.5} L${cx + 12.5} ${cy - 16}`} stroke="#6a4424" strokeWidth="1" />
    {nose && <circle cx={cx + 16.8} cy={cy - 7} r="1.6" fill="#ff3020" />}
  </g>;
  return <g transform="translate(-6 2) scale(0.8)">
    <path d="M4 -4 L24 -2 M4 -4 L46 -3" stroke="#5a3a1e" strokeWidth="0.8" />
    {deer(26, 0, false)}{deer(48, -2, true)}
    <path d="M-36 12 H6 L11 9 L10 5" stroke={gold} strokeWidth="1.6" fill="none" />
    <polygon points="-40,-14 -34,-16 -30,-8 2,-8 8,-10 6,4 0,8 -34,8 -40,2" fill={dark} />
    <polygon points="-39,-13 -34,-15 -30,-7 1,-7 7,-9 5,3 -1,7 -33,7 -39,1" fill={red} />
    <path d="M-30 -7 H1 L7 -9" stroke={gold} strokeWidth="1.4" fill="none" />
    <ellipse cx="-25" cy="-10" rx="9" ry="7" fill="#8a5a30" />
    <rect x="-31" y="-19" width="6" height="5" fill="#2a8a3a" /><rect x="-24" y="-20" width="5" height="6" fill="#2a6ad8" />
    <ellipse cx="-9" cy="-10" rx="4.5" ry="4" fill={red} /><circle cx="-8" cy="-16" r="2.6" fill="#f0c8a0" />
    <polygon points="-11,-17 -5,-17 -9,-23" fill={red} />
  </g>;
}

/** Tandem-rotor transport helicopter (matches the in-game model). */
function ChinookShape({ pal }: { pal: JetPalette }) {
  return <g>
    <rect x="-62" y="-17" width="72" height="2" fill="#1a1c20" opacity="0.6" /><rect x="-12" y="-15" width="72" height="2" fill="#1a1c20" opacity="0.6" />
    <polygon points="-34,-6 -30,-14 -20,-14 -18,-6" fill={hex(pal.dark)} /><polygon points="18,-6 21,-12 29,-12 30,-6" fill={hex(pal.dark)} />
    <polygon points="-40,-7 30,-7 38,-4 40,2 36,9 -30,9 -40,3" fill={hex(pal.dark)} />
    <polygon points="-39,-6 30,-6 37,-3 38,2 35,7 -30,7 -38,2" fill={hex(pal.body)} />
    <polygon points="29,-5 36,-2.5 37,1 30,1" fill={hex(pal.canopy)} />
    {[0, 1, 2, 3, 4, 5].map(i => <circle key={i} cx={-24 + i * 8} cy="-2" r="1.3" fill={hex(pal.canopy)} />)}
    <ellipse cx="-4" cy="8" rx="14" ry="3" fill={hex(pal.dark)} />
    <circle cx="4" cy="2" r="3" fill={hex(pal.marking)} /><circle cx="4" cy="2" r="1.6" fill={hex(pal.markingCore)} />
  </g>;
}

/** Saucer (matches the in-game model). */
function UfoShape({ pal }: { pal: JetPalette }) {
  return <g>
    <ellipse cx="0" cy="7" rx="20" ry="5" fill={hex(pal.canopy)} opacity="0.35" />
    <path d="M-11 -6 a13 11 0 0 1 26 0z" fill={hex(pal.canopy)} opacity="0.85" />
    <ellipse cx="0" cy="2" rx="38" ry="7" fill={hex(pal.dark)} />
    <ellipse cx="0" cy="-1" rx="38" ry="6.5" fill={hex(pal.body)} />
    {[0, 1, 2, 3, 4, 5, 6].map(k => <circle key={k} cx={-30 + k * 10} cy="1.5" r="1.9" fill={hex(k % 2 ? pal.markingCore : pal.marking)} />)}
  </g>;
}

function GunIcon({ twin }: { twin?: boolean }) {
  const barrel = (y: number) => <g key={y} transform={`translate(0 ${y})`}>
    <rect x="4" y="12" width="34" height="8" rx="2" fill="#8ea3b6" />
    <rect x="36" y="13" width="20" height="3" fill="#cfd8e0" /><rect x="36" y="17" width="20" height="2" fill="#cfd8e0" />
  </g>;
  return (
    <svg viewBox="0 0 60 30" width="140" height="70" aria-hidden="true">
      {twin ? [-6, 6].map(barrel) : barrel(0)}
      {!twin && <><rect x="40" y="6" width="10" height="3" rx="1" fill="#ffd060" /><rect x="40" y="22" width="10" height="3" rx="1" fill="#ffd060" /></>}
      {twin && <><rect x="56" y="7" width="3" height="2" fill="#ffd060" /><rect x="56" y="19" width="3" height="2" fill="#ffd060" /></>}
    </svg>
  );
}

function BombIcon({ cluster }: { cluster?: boolean }) {
  if (cluster) {
    return (
      <svg viewBox="-24 -12 48 24" width="140" height="70" aria-hidden="true">
        <polygon points="-10,0 -20,-9 -22,-9 -18,0 -22,9 -20,9" fill="#6b7660" />
        <polygon points="-14,-5 6,-7 12,-5 16,0 12,5 6,7 -14,5" fill="#55604a" />
        <line x1="-2" y1="-6.5" x2="-2" y2="6.5" stroke="#2f362b" strokeWidth="0.8" />
        {[[-8, -2], [-4, 2], [2, -2], [6, 2]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" fill="#d8c040" />)}
        {[[18, -8], [21, -3], [20, 6]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill="#4a5444" />)}
      </svg>
    );
  }
  return (
    <svg viewBox="-24 -10 44 20" width="130" height="62" aria-hidden="true">
      <polygon points="-10,0 -20,-9 -22,-9 -18,0 -22,9 -20,9" fill="#6b7660" />
      <polygon points="-14,-4 6,-6 12,-4 16,0 12,4 6,6 -14,4" fill="#4a5444" />
      <polygon points="10,-4.5 14,-2.5 16,0 14,2.5 10,4.5" fill="#2f362b" />
      <rect x="-4" y="-5.6" width="3" height="11.2" fill="#d8c040" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 20 24" width="22" height="26" aria-hidden="true">
      <path d="M5 10 V7 a5 5 0 0 1 10 0 V10" fill="none" stroke="#cfd8e0" strokeWidth="2.4" />
      <rect x="2" y="10" width="16" height="12" rx="2" fill="#cfd8e0" />
      <rect x="9" y="14" width="2" height="4" fill="#3a4654" />
    </svg>
  );
}
