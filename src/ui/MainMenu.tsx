// MainMenu — title screen, level select and settings (PRD F-01, F-23, T-01).
// React only writes plain-TS state (gameUi.menuRequest / menuPreview, settings);
// MenuScene picks the request up and starts the mission.
import { useEffect, useRef, useState } from 'react';
import { gameUi } from '../state/gameUi';
import { availableLevels, levelInfo, type LevelId } from '../state/levels';
import { settings, updateSettings, type Settings } from '../state/settings';
import type { Difficulty } from '../state/tuning';
import type { PartSlot } from '../state/progress';
import { ACCENT, GLOW, FONT, MONO, MenuButton, Panel, resetBtn } from './menuKit';
import { AchievementsPage, InventoryPage, PartsPage } from './LoadoutPages';
import { TutorialPage } from './TutorialPage';
import { MENU_CSS, menuVars } from './menuTheme';
import { GunsPage, StorePage } from './ArmoryPages';
import { ArmorPage, ToolsPage } from './KitPages';
import { isTutorialDone, markTutorialDone } from '../state/tutorial';
import { seasonAvailable, seasonOf, SEASONS, typeSeasonKey } from '../state/season';
import { stat } from '../state/achievements';
import { SEASON_CSS, SeasonArt, seasonVars } from './seasonTheme';

type Page = 'title' | 'levels' | 'settings' | 'inventory' | 'parts' | 'achievements' | 'tutorial' | 'guns' | 'store' | 'tools' | 'armor';


const DIFFICULTIES: { id: Difficulty; label: string; note: string }[] = [
  { id: 'cadet',    label: 'Cadet',    note: 'More planes, slower enemies' },
  { id: 'pilot',    label: 'Pilot',    note: 'The intended challenge' },
  { id: 'suicidal', label: 'Suicidal', note: 'Fewer planes, aggressive fire' },
];

export function MainMenu({ show, device }: { show: boolean; device: 'keyboard' | 'touch' | 'gamepad' }) {
  const [page, setPage]   = useState<Page>('title');
  /** Where Back from the Guns page goes (the title, or the Inventory it was opened from). */
  const [gunsBack, setGunsBack] = useState<Page>('title');
  // t55: a seasonal level picked last time is only kept while its season is on.
  const canPlay = (id: LevelId): boolean => { const sz = seasonOf(id); return !sz || seasonAvailable(sz); };
  const [level, setLevel] = useState<LevelId>(canPlay(settings.lastLevel) ? settings.lastLevel : 'coldfront');
  /** Level highlighted while browsing the level page (not chosen until clicked). */
  const [browse, setBrowse] = useState<LevelId>(canPlay(settings.lastLevel) ? settings.lastLevel : 'coldfront');
  const [diff, setDiff]   = useState<Difficulty>(settings.lastDifficulty);
  const [prefs, setPrefs] = useState<Settings>({ ...settings });
  const [slot, setSlot]   = useState<PartSlot>('jet');
  /** Tutorial opened again from Settings (no game starts afterwards). */
  const [replay, setReplay] = useState(false);
  // t54/t55: seasonal levels (Haunted Hollow, Frost Village): festive menu while one is shown.
  const [, setSeasonTick] = useState(0);
  const [codeFlash, setCodeFlash] = useState(0);
  const season = seasonOf(page === 'levels' ? browse : level);
  const levels = availableLevels(canPlay);
  const eventLevel = levels.find(l => l.seasonal && l.id !== level);
  useEffect(() => { if (!codeFlash) return; const id = window.setTimeout(() => setSeasonTick(n => n + 1), 2600); return () => window.clearTimeout(id); }, [codeFlash]);
  const rootRef = useRef<HTMLDivElement>(null);

  // Scenery behind the menu shows the chosen level, or the one being browsed.
  useEffect(() => { gameUi.menuPreview = page === 'levels' ? browse : level; }, [level, browse, page]);

  // Back to the title page whenever the menu reappears (e.g. after game over).
  useEffect(() => { if (show) { setPage('title'); } }, [show]);

  // Focus the first item on each page so keyboard players can start right away.
  useEffect(() => {
    if (!show) return;
    const first = rootRef.current?.querySelector<HTMLElement>('[data-nav][data-autofocus]')
      ?? rootRef.current?.querySelector<HTMLElement>('[data-nav]');
    first?.focus();
  }, [page, show]);

  // Arrow keys move focus, Enter/Space press, Escape goes back. Phaser captures arrows
  // and Space, so the menu handles them itself instead of relying on browser defaults.
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (page === 'title' && typeSeasonKey(e.key)) { setSeasonTick(n => n + 1); setCodeFlash(Date.now()); return; }
      const items = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-nav]') ?? []);
      if (!items.length) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
        e.preventDefault();
        const active = items[i];
        // Sliders use left/right for their value.
        if (active?.tagName === 'INPUT' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          const input = active as HTMLInputElement;
          const step = e.key === 'ArrowRight' ? 0.1 : -0.1;
          input.value = String(Math.min(1, Math.max(0, Number(input.value) + step)));
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return;
        }
        const fwd = e.key === 'ArrowDown' || e.key === 'ArrowRight';
        items[(i + (fwd ? 1 : -1) + items.length) % items.length].focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (i >= 0 && items[i].tagName === 'BUTTON') { e.preventDefault(); items[i].click(); }
      } else if (e.key === 'Escape' && page !== 'title') {
        e.preventDefault(); setPage(page === 'parts' || page === 'tools' || page === 'armor' ? 'inventory' : page === 'guns' ? gunsBack : page === 'store' ? 'guns' : page === 'tutorial' && replay ? 'settings' : 'title');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, page, replay, gunsBack]);

  if (!show) return null;

  const setPref = (patch: Partial<Settings>) => {
    updateSettings(patch);
    setPrefs({ ...settings });
  };
  // First Play ever: the tutorial, then an easier practice run.
  const play = () => {
    if (!isTutorialDone()) { setReplay(false); setPage('tutorial'); return; }
    gameUi.menuRequest = { level, difficulty: diff };
  };
  const playEndless = () => { gameUi.menuRequest = { level, difficulty: diff, endless: true }; };
  const finishTutorial = (practice: boolean) => {
    markTutorialDone();
    if (replay) { setPage('settings'); return; }
    gameUi.menuRequest = { level, difficulty: practice ? 'tutorial' : diff };
  };
  const chooseLevel = (id: LevelId) => {
    setLevel(id);
    updateSettings({ lastLevel: id, lastDifficulty: diff });
    setPage('title');
  };
  const openLevels = () => { setBrowse(level); setPage('levels'); };
  const info = levelInfo(level);
  const levelNo = levels.findIndex(l => l.id === level) + 1;

  return (
    <div ref={rootRef} data-menu={page === 'levels' ? browse : level} data-season={season ?? undefined} style={{
      ...menuVars(page === 'levels' ? browse : level),
      ...(season ? seasonVars(season) : {}),
      position: 'absolute', inset: 0, zIndex: 120, pointerEvents: 'auto',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      fontFamily: FONT, color: '#dde8f2',
      background: page === 'title'
        ? 'linear-gradient(90deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.25) 50%, rgba(0,0,0,0.05) 100%)'
        : 'rgba(0,0,0,0.35)',
    }}>
      <style>{MENU_CSS}</style>
      <style>{SEASON_CSS}</style>
      {season && page === 'title' && <SeasonArt season={season} />}
      {page === 'title' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', padding: '0 72px', gap: 56 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: 96, fontWeight: 700, letterSpacing: 8, color: '#ffffff', lineHeight: 1,
              textShadow: `0 0 40px ${GLOW}`, marginBottom: 36,
            }}>
              CRITICAL<br />MASS
            </div>
            {/* The chosen level, shown over its own scenery. */}
            <div style={{
              display: 'inline-block', padding: '18px 24px', borderRadius: 8, maxWidth: 560,
              background: 'var(--menu-panel-bg)', borderLeft: `4px solid ${ACCENT}`,
            }}>
              <div style={{ fontFamily: MONO, fontSize: 20, color: ACCENT, letterSpacing: 2 }}>
                LEVEL {levelNo} · {DIFFICULTIES.find(d => d.id === diff)?.label.toUpperCase()}
              </div>
              <div style={{ fontSize: 44, fontWeight: 700, color: '#fff', lineHeight: 1.15 }}>{info.name}</div>
              <div style={{ fontSize: 22, color: '#b9cad8', lineHeight: 1.35 }}>{info.premise}</div>
            </div>
            {season && (
              <div className="cm-season-banner" style={{ marginTop: 18, maxWidth: 560 }}>
                <div style={{ fontFamily: MONO, fontSize: 18, letterSpacing: 3, color: ACCENT }}>{SEASONS[season].banner}</div>
                <div style={{ fontSize: 19, color: '#e8dccc', lineHeight: 1.35 }}>
                  {season === 'halloween'
                    ? <>Enemies drop candy. Collect 25 for the <b>Pumpkin Launcher</b> and the <b>Night Witch</b> jet.</>
                    : <>Enemies drop presents. Collect 25 for the <b>Snowball Cannon</b> and the <b>Sleigh</b> jet.</>}
                  <span style={{ fontFamily: MONO, color: ACCENT, marginLeft: 8 }}>{Math.min(25, stat(season === 'halloween' ? 'treats' : 'gifts'))}/25</span>
                </div>
              </div>
            )}
            {!season && eventLevel && (
              <button data-nav className="cm-season-banner" onClick={() => chooseLevel(eventLevel.id)} style={{
                ...resetBtn, display: 'block', marginTop: 16, maxWidth: 560, textAlign: 'left', cursor: 'pointer', color: '#fff',
              }}>
                <div style={{ fontFamily: MONO, fontSize: 16, letterSpacing: 3, color: eventLevel.id === 'halloween' ? '#ff9a2e' : '#ff6a6a' }}>
                  {SEASONS[seasonOf(eventLevel.id)!].banner} · NEW LEVEL
                </div>
                <div style={{ fontSize: 22, fontWeight: 700 }}>Play {eventLevel.name} ›</div>
              </button>
            )}
            {Date.now() - codeFlash < 2500 && (
              <div className="cm-code-flash" style={{ marginTop: 12, fontFamily: MONO, fontSize: 20, letterSpacing: 3, color: ACCENT }}>SEASONAL LEVELS UNLOCKED</div>
            )}
          </div>
          <div className="cm-stagger" style={{ display: 'flex', flexDirection: 'column', gap: 24, width: 400, flexShrink: 0 }}>
            <MenuButton primary autoFocus onClick={play}>Play</MenuButton>
            <MenuButton onClick={openLevels}>Select level</MenuButton>
            <MenuButton onClick={() => setPage('inventory')}>Inventory</MenuButton>
            <MenuButton onClick={() => { setGunsBack('title'); setPage('guns'); }}>Guns &amp; store</MenuButton>
            <MenuButton onClick={() => setPage('achievements')}>Achievements</MenuButton>
            <MenuButton onClick={() => setPage('settings')}>Settings</MenuButton>
          </div>
        </div>
      )}

      {page === 'levels' && (
        <Panel title="Select level" onBack={() => setPage('title')}>
          <div className="cm-stagger" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10, marginBottom: 10 }}>
            {levels.map((l, i) => {
              const selected = l.id === browse;
              return (
                <button
                  key={l.id}
                  data-nav
                  data-autofocus={l.id === level ? '' : undefined}
                  onClick={() => chooseLevel(l.id)}
                  onFocus={() => setBrowse(l.id)}
                  onMouseEnter={() => setBrowse(l.id)}
                  className="cm-btn"
                  style={{
                    ...resetBtn, textAlign: 'left', borderRadius: 8, overflow: 'hidden',
                    border: `2px solid ${selected ? ACCENT : 'rgba(255,255,255,0.12)'}`,
                    background: 'var(--menu-btn-bg)',
                    boxShadow: selected ? `0 0 24px ${GLOW}` : 'none',
                    transform: selected ? 'translateY(-4px)' : 'none',
                    transition: 'transform 120ms, box-shadow 120ms, border-color 120ms',
                  }}
                >
                  <span className="cm-fx" aria-hidden="true" />
                  <div style={{ height: 30, background: `linear-gradient(180deg, ${l.preview[0]} 0%, ${l.preview[0]} 55%, ${l.preview[1]} 55%, ${l.preview[1]} 100%)` }} />
                  <div style={{ padding: '6px 12px 8px' }}>
                    <div style={{ fontFamily: MONO, fontSize: 20, color: l.seasonal ? (l.id === 'halloween' ? '#ff9a2e' : '#ff6a6a') : '#6f879c', marginBottom: 2 }}>{l.seasonal ? 'EVENT' : `LEVEL ${i + 1}`}</div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#fff', lineHeight: 1.1 }}>{l.name}</div>
                    {l.id === level && <div style={{ fontSize: 15, color: ACCENT, marginTop: 2 }}>CURRENT</div>}
                  </div>
                </button>
              );
            })}
          </div>
          <button data-nav onClick={playEndless} style={{
            ...resetBtn, width: '100%', textAlign: 'left', borderRadius: 8, padding: '6px 18px', marginBottom: 10,
            display: 'flex', alignItems: 'center', gap: 18,
            border: '2px solid rgba(255,215,106,0.55)',
            background: 'linear-gradient(90deg, rgba(255,215,106,0.16), rgba(8,14,22,0.92) 60%)',
          }}>
            <span style={{ fontSize: 44, fontWeight: 700, color: '#ffd76a', lineHeight: 1 }}>∞</span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 28, fontWeight: 700, color: '#fff' }}>Endless</span>
              <span style={{ display: 'block', fontSize: 16, color: '#c9b98a' }}>Random biomes back to back. More health, no missile clock. Reach the hangar to fly again. Every enemy is 100 points; each 1000 points earns 5 store credits.</span>
            </span>
            <span style={{ fontSize: 22, color: '#ffd76a', letterSpacing: 2 }}>PLAY ›</span>
          </button>
          <div style={{ fontSize: 20, color: '#b9cad8', minHeight: 26, marginBottom: 8 }}>{levelInfo(browse).premise} <span style={{ color: '#6f879c' }}>· Tap a level to choose it</span></div>
          <div style={{ fontSize: 20, letterSpacing: 3, color: '#7f97ad', marginBottom: 10 }}>DIFFICULTY</div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
            {DIFFICULTIES.map(d => (
              <button key={d.id} data-nav className="cm-btn" onClick={() => { setDiff(d.id); updateSettings({ lastDifficulty: d.id }); }} style={{
                ...resetBtn, flex: 1, padding: '10px 16px', borderRadius: 6, textAlign: 'left',
                border: `2px solid ${d.id === diff ? ACCENT : 'rgba(255,255,255,0.12)'}`,
                background: d.id === diff ? 'color-mix(in srgb, var(--menu-accent) 14%, var(--menu-btn-bg))' : 'var(--menu-btn-bg)',
              }}>
                <span className="cm-fx" aria-hidden="true" />
                <div style={{ fontSize: 26, fontWeight: 700, color: '#fff' }}>{d.label}</div>
                <div style={{ fontSize: 20, color: '#9fb2c3' }}>{d.note}</div>
              </button>
            ))}
            <MenuButton onClick={() => setPage('title')} style={{ width: 170, alignSelf: 'stretch' }}>Back</MenuButton>
          </div>
        </Panel>
      )}

      {page === 'settings' && (
        <Panel title="Settings" onBack={() => setPage('title')} narrow>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22, marginBottom: 32 }}>
            <Slider label="Music volume" value={prefs.musicVolume} onChange={v => setPref({ musicVolume: v })} autoFocus />
            <Slider label="Sound effects volume" value={prefs.sfxVolume} onChange={v => setPref({ sfxVolume: v })} />
            <Toggle label="Vibration" note="Buzz on crashes and big blasts (phones only)"
              value={prefs.haptics} onChange={v => setPref({ haptics: v })} />
            <Toggle label="Reduced flashing" note="No white explosion flashes or screen shake"
              value={prefs.reducedFlashing} onChange={v => setPref({ reducedFlashing: v })} />
            <Choice label="Graphics" note="Glow, colour and vignette. Lower it if the game runs slowly."
              value={prefs.graphics} options={[['high', 'High'], ['low', 'Low'], ['off', 'Off']]}
              onChange={v => setPref({ graphics: v as Settings['graphics'] })} />
          </div>
          <div style={{ display: 'flex', gap: 14 }}>
            <MenuButton onClick={() => setPage('title')} style={{ flex: 1 }}>Done</MenuButton>
            <MenuButton onClick={() => { setReplay(true); setPage('tutorial'); }} style={{ flex: 1 }}>How to play</MenuButton>
          </div>
        </Panel>
      )}

      {page === 'tutorial' && (
        <TutorialPage
          device={device}
          finishLabel={replay ? 'Done' : 'Start practice run'}
          onDone={() => finishTutorial(true)}
          onSkip={() => (replay ? setPage('settings') : finishTutorial(false))}
          onCancel={() => setPage(replay ? 'settings' : 'title')}
        />
      )}

      {page === 'inventory' && (
        <InventoryPage onBack={() => setPage('title')} onOpenSlot={sl => { setSlot(sl); setPage('parts'); }}
          onOpenKit={k => { if (k === 'guns') setGunsBack('inventory'); setPage(k); }} />
      )}

      {page === 'parts' && <PartsPage slot={slot} onBack={() => setPage('inventory')} />}

      {page === 'achievements' && <AchievementsPage onBack={() => setPage('title')} />}

      {page === 'guns' && <GunsPage onBack={() => setPage(gunsBack)} onStore={() => setPage('store')} />}

      {page === 'tools' && <ToolsPage onBack={() => setPage('inventory')} />}
      {page === 'armor' && <ArmorPage onBack={() => setPage('inventory')} />}

      {page === 'store' && <StorePage onBack={() => setPage('guns')} />}

      {page === 'title' && device !== 'touch' && (
        <div style={{ position: 'absolute', bottom: 18, right: 72, fontSize: 20, color: '#8ea3b6', letterSpacing: 2 }}>
          ARROWS / TAB TO MOVE · ENTER TO SELECT
        </div>
      )}
    </div>
  );
}

function Slider({ label, value, onChange, autoFocus }: { label: string; value: number; onChange: (v: number) => void; autoFocus?: boolean }) {
  return (
    <label style={{ display: 'grid', gridTemplateColumns: '1fr 280px 70px', alignItems: 'center', gap: 16 }}>
      <span style={{ fontSize: 28 }}>{label}</span>
      <input
        data-nav data-autofocus={autoFocus ? '' : undefined}
        type="range" min={0} max={1} step={0.05} value={value}
        onInput={e => onChange(Number((e.target as HTMLInputElement).value))}
        onChange={e => onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: ACCENT, height: 28 }}
      />
      <span style={{ fontFamily: MONO, fontSize: 24, textAlign: 'right', color: ACCENT }}>{Math.round(value * 100)}</span>
    </label>
  );
}

/** t65: a row of choice chips (one selected). */
function Choice({ label, note, value, options, onChange }: { label: string; note: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
      <span>
        <span style={{ display: 'block', fontSize: 28 }}>{label}</span>
        <span style={{ display: 'block', fontSize: 20, color: '#8ea3b6' }}>{note}</span>
      </span>
      <span style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
        {options.map(([v, l]) => (
          <button key={v} data-nav onClick={() => onChange(v)} style={{
            ...resetBtn, padding: '6px 12px', borderRadius: 6, fontSize: 18, cursor: 'pointer',
            border: `1px solid ${ACCENT}`, background: value === v ? ACCENT : 'transparent', color: value === v ? '#06121e' : '#dde8f2',
          }}>{l}</button>
        ))}
      </span>
    </div>
  );
}

function Toggle({ label, note, value, onChange }: { label: string; note: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button data-nav onClick={() => onChange(!value)} style={{
      ...resetBtn, background: 'none', border: 'none', display: 'flex', alignItems: 'center',
      justifyContent: 'space-between', gap: 16, textAlign: 'left',
    }}>
      <span>
        <span style={{ display: 'block', fontSize: 28 }}>{label}</span>
        <span style={{ display: 'block', fontSize: 20, color: '#8ea3b6' }}>{note}</span>
      </span>
      <span style={{
        width: 72, height: 38, borderRadius: 19, flexShrink: 0, position: 'relative',
        background: value ? ACCENT : 'rgba(255,255,255,0.15)', transition: 'background 120ms',
      }}>
        <span style={{
          position: 'absolute', top: 4, left: value ? 38 : 4, width: 30, height: 30, borderRadius: 15,
          background: value ? '#06121e' : '#cfd8e0', transition: 'left 120ms',
        }} />
      </span>
    </button>
  );
}

