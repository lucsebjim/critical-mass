// Achievements (t52) — lifetime goals beyond the level medals: kill counts, headshots, gadget and
// weapon feats, collecting guns and visiting every map. Each one pays store credits once.
// Plain TypeScript (no Phaser or React): saved to localStorage, every access guarded.
// Game code calls record()/setAtLeast(); new unlocks go into `toasts` for the UI to show.
import { addCredits, grantGun } from './armory';

export type StatId =
  | 'kills' | 'headshots' | 'dogs' | 'shields' | 'heavies'
  | 'blastKills' | 'fireKills' | 'crossbowKills' | 'strikeKills' | 'droneKills' | 'mineKills'
  | 'railMulti' | 'blastMulti' | 'buttons' | 'flawless' | 'gunsOwned' | 'mythic'
  | 'mapsPlayed' | 'medals' | 'creditsSpent' | 'endlessStage' | 'treats' | 'gifts';

export type AchTier = 'bronze' | 'silver' | 'gold';

export interface AchDef {
  id: string;
  name: string;
  desc: string;
  stat: StatId;
  goal: number;
  reward: number;
  tier: AchTier;
}

export const ACH: readonly AchDef[] = [
  { id: 'first',     name: 'First Blood',     desc: 'Take down your first enemy.',                      stat: 'kills',        goal: 1,    reward: 20,  tier: 'bronze' },
  { id: 'soldier',   name: 'Soldier',         desc: 'Take down 100 enemies.',                           stat: 'kills',        goal: 100,  reward: 60,  tier: 'silver' },
  { id: 'warmachine', name: 'War Machine',    desc: 'Take down 1000 enemies.',                          stat: 'kills',        goal: 1000, reward: 250, tier: 'gold' },
  { id: 'sharp',     name: 'Sharpshooter',    desc: 'Land 10 timed headshots.',                         stat: 'headshots',    goal: 10,   reward: 40,  tier: 'bronze' },
  { id: 'deadeye',   name: 'Dead Eye',        desc: 'Land 100 timed headshots.',                        stat: 'headshots',    goal: 100,  reward: 150, tier: 'gold' },
  { id: 'dogs',      name: 'Dog Catcher',     desc: 'Stop 10 attack dogs.',                             stat: 'dogs',         goal: 10,   reward: 40,  tier: 'bronze' },
  { id: 'riot',      name: 'Riot Breaker',    desc: 'Take down 10 shield troopers.',                    stat: 'shields',      goal: 10,   reward: 60,  tier: 'silver' },
  { id: 'giant',     name: 'Giant Slayer',    desc: 'Take down 10 armored heavies.',                    stat: 'heavies',      goal: 10,   reward: 80,  tier: 'silver' },
  { id: 'demo',      name: 'Demolition',      desc: 'Take down 50 enemies with explosions.',            stat: 'blastKills',   goal: 50,   reward: 80,  tier: 'silver' },
  { id: 'danger',    name: 'Danger Close',    desc: 'Take down 3 enemies with one explosion.',          stat: 'blastMulti',   goal: 3,    reward: 60,  tier: 'silver' },
  { id: 'pyro',      name: 'Pyromaniac',      desc: 'Take down 25 enemies with fire.',                  stat: 'fireKills',    goal: 25,   reward: 60,  tier: 'silver' },
  { id: 'silent',    name: 'Silent Hunter',   desc: 'Take down 10 enemies with the Silent Crossbow.',   stat: 'crossbowKills', goal: 10,  reward: 60,  tier: 'silver' },
  { id: 'rail',      name: 'Lined Up',        desc: 'Take down 3 enemies with one Railgun shot.',       stat: 'railMulti',    goal: 3,    reward: 100, tier: 'gold' },
  { id: 'strike',    name: 'Air Support',     desc: 'Take down 10 enemies with airstrikes.',            stat: 'strikeKills',  goal: 10,   reward: 60,  tier: 'silver' },
  { id: 'drone',     name: 'Robot Friend',    desc: 'Your attack drone takes down 10 enemies.',         stat: 'droneKills',   goal: 10,   reward: 60,  tier: 'silver' },
  { id: 'mine',      name: 'Watch Your Step', desc: 'Landmines take down 10 enemies.',                  stat: 'mineKills',    goal: 10,   reward: 60,  tier: 'silver' },
  { id: 'button',    name: 'Button Pusher',   desc: 'Hit the launch button 10 times.',                  stat: 'buttons',      goal: 10,   reward: 80,  tier: 'silver' },
  { id: 'flawless',  name: 'Untouchable',     desc: 'Reach the launch button without getting hit.',     stat: 'flawless',     goal: 1,    reward: 100, tier: 'gold' },
  { id: 'collector', name: 'Collector',       desc: 'Own 5 guns.',                                      stat: 'gunsOwned',    goal: 5,    reward: 50,  tier: 'bronze' },
  { id: 'arsenal',   name: 'Arsenal',         desc: 'Own 10 guns.',                                     stat: 'gunsOwned',    goal: 10,   reward: 150, tier: 'gold' },
  { id: 'mythic',    name: 'Mythic',          desc: 'Own a gun at mythic tier.',                        stat: 'mythic',       goal: 1,    reward: 100, tier: 'gold' },
  { id: 'spender',   name: 'Big Spender',     desc: 'Spend 1000 credits in the store.',                 stat: 'creditsSpent', goal: 1000, reward: 100, tier: 'silver' },
  { id: 'tour',      name: 'World Tour',      desc: 'Play a mission on all 8 maps.',                    stat: 'mapsPlayed',   goal: 8,    reward: 100, tier: 'silver' },
  { id: 'medals',    name: 'Medal Case',      desc: 'Earn all 8 level medals.',                         stat: 'medals',       goal: 8,    reward: 300, tier: 'gold' },
  { id: 'endless',   name: 'No End In Sight', desc: 'Clear 10 stages in one Endless run.',              stat: 'endlessStage', goal: 10,   reward: 150, tier: 'gold' },
  // t54: seasonal. Rewards: a gun and a jet skin each (see SEASON_REWARDS).
  { id: 'treats',    name: 'Trick or Treat',  desc: 'Haunted Hollow (Halloween event): collect 25 candies dropped by enemies. Wins the Pumpkin Launcher and the Night Witch jet.', stat: 'treats', goal: 25, reward: 100, tier: 'gold' },
  { id: 'gifts',     name: 'Secret Santa',    desc: 'Frost Village (Christmas event): collect 25 presents dropped by enemies. Wins the Snowball Cannon and the Sleigh jet.',      stat: 'gifts',  goal: 25, reward: 100, tier: 'gold' },
];

/** t54: guns given when a seasonal challenge is done (jet skins unlock from progress.ts). */
const SEASON_GUNS: Record<string, 'pumpkin' | 'snowball'> = { treats: 'pumpkin', gifts: 'snowball' };

export interface AchState {
  stats: Partial<Record<StatId, number>>;
  earned: string[];
  /** Maps played (for World Tour). */
  maps: string[];
}

const KEY = 'cm_ach_v1';

function load(): AchState {
  const a: AchState = { stats: {}, earned: [], maps: [] };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return a;
    const p = JSON.parse(raw) as Partial<AchState>;
    if (p.stats && typeof p.stats === 'object') {
      for (const [k, v] of Object.entries(p.stats)) if (typeof v === 'number' && v >= 0) a.stats[k as StatId] = v;
    }
    if (Array.isArray(p.earned)) a.earned = p.earned.filter(id => ACH.some(d => d.id === id));
    if (Array.isArray(p.maps)) a.maps = p.maps.filter(m => typeof m === 'string');
  } catch { /* storage unavailable: defaults */ }
  return a;
}

function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(achState)); } catch { /* ignore */ }
}

export const achState: AchState = load();

/** Newly earned achievements waiting to be shown (the UI shifts them off). */
export const toasts: AchDef[] = [];

export function stat(id: StatId): number { return achState.stats[id] ?? 0; }

function check(): AchDef[] {
  const out: AchDef[] = [];
  for (const d of ACH) {
    if (achState.earned.includes(d.id) || stat(d.stat) < d.goal) continue;
    achState.earned.push(d.id);
    addCredits(d.reward);
    const gun = SEASON_GUNS[d.id];
    if (gun) grantGun(gun);
    toasts.push(d);
    out.push(d);
  }
  return out;
}

/** Adds to a running total. Returns achievements earned by it. */
export function record(id: StatId, n = 1): AchDef[] {
  if (n <= 0) return [];
  achState.stats[id] = stat(id) + n;
  const got = check();
  save();
  return got;
}

/** Raises a best-ever value (e.g. most kills in one blast). */
export function setAtLeast(id: StatId, v: number): AchDef[] {
  if (v <= stat(id)) return [];
  achState.stats[id] = v;
  const got = check();
  save();
  return got;
}

/** A mission was started on this map. */
export function playedMap(level: string): AchDef[] {
  if (!achState.maps.includes(level)) achState.maps.push(level);
  return setAtLeast('mapsPlayed', achState.maps.length);
}

export function isEarned(id: string): boolean { return achState.earned.includes(id); }

/** Test helper: back to a fresh profile. */
export function resetAchievements(): void {
  achState.stats = {}; achState.earned = []; achState.maps = [];
  toasts.length = 0;
  save();
}
