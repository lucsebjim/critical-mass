import { creatureBolt, creatureFor, creaturePalette, drawCreature, isCaster, type CreatureKind } from '../models/Creatures';
import { ATMOS } from '../theme/atmosphere';
import { drawDogBody } from '../models/Dog';
import { drawGroundDetail } from '../effects/GroundDetail';
import { enablePixelStyle, pixelStyleOn } from '../effects/PixelLayer';
import { Atmosphere } from '../effects/Atmosphere';
import { drawCover } from '../models/Cover';
// Ground Assault — after the attack run the pilot ejects and parachutes in as a soldier.
// 2D side-scroller: fight through enemy troops and machine-gun nests, past crates and sandbag
// walls, to the launch-control bunker and press the big red button (T) to abort the launch.
//
// Enemies come in types (FOES in tuning): riflemen who take cover beside crates and peek,
// SMG and shotgun rushers, machine gunners who hold ground, and pistol grenadiers who lob
// grenades. Unaware they patrol and glance around; on spotting you they show "!", then fight,
// duck, reload, flinch, run from grenades and fall when killed. Enemies stay on open ground.
//
// The player crouches beside cover to hide; holding fire pops up over it. J throws the side
// item (frag, firebomb, medkit), Q switches it. Everyone uses the animated SoldierRig.
import Phaser from 'phaser';
import { InputRouter } from '../../input/InputRouter';
import { TouchControls } from '../../input/TouchControls';
import { PauseController } from '../PauseController';
import { missionState } from '../../state/MissionState';
import { debugInfo } from '../../state/debugInfo';
import { gameUi } from '../../state/gameUi';
import {
  BUILDINGS, FOE_AI, FOES, GROUND, ITEMS, KIT, RIDES, SCORE, SOLDIER_ANIM, STEALTH, TUNING, type FoeKind, type FoeStats, type GunStats,
  HEADSHOT, NEAR_JETS,
} from '../../state/tuning';
import { createRng, type Rng } from '../../state/rng';
import { segRect } from '../../state/geom';
import { addCredits, armory, gunDef, gunStats, gunTier, startingLoadout, SLOT_COUNT, type GunId } from '../../state/armory';
import { earnLevelAchievement, progress } from '../../state/progress';
import { drawJet } from '../models/Vehicles';
import { Motion, walkAdvance } from '../models/Motion';
import { antlers, buildingFestive, pumpkinHead, santaHat, treat as drawTreat, witchHat } from '../models/Festive';
import { ALLY_JET } from '../theme/factions';
import { playerJet } from '../theme/loadoutTheme';
import { foeRoster, foeTier } from '../../state/foes';
import { settings, haptic } from '../../state/settings';
import { showStageIntro } from '../../state/stageIntros';
import { getBiome, type Biome } from '../theme/biomes';
import { GROUND_FX as C } from '../theme/groundAssault';
import { soldierLook, type SoldierLook } from '../theme/troops';
import { Backdrop, hash01 } from '../effects/Backdrop';
import { Effects } from '../effects/Effects';
import { BattleLayer } from '../effects/BattleLayer';
import { Xform } from '../models/shapes';
import { drawGun } from '../models/Guns';
import { basePose, drawSoldierRig, rigHand, rigHead, rigJoints, rigMuzzle, type SoldierPose } from '../models/SoldierRig';
import { Ragdoll, type RagdollWorld } from '../models/Ragdoll';
import {
  ceilAt, doorXs, DOOR_W, drawBuildingBack, drawBuildingFront, SLAB_T, TIPPABLE, STORY_H, styleHeight, type GBuilding, type Prop, type PropKind, type Upper,
} from '../models/GroundBuildings';
import { kit, toolLoadout, toolDef } from '../../state/soldierKit';
import type { SoldierPalette } from '../theme/factions';
import { MusicTrack } from '../audio/MusicTrack';
import { playExplosion } from '../audio/ExplosionSound';
import { playedMap, record as recordStat, setAtLeast } from '../../state/achievements';
import { seasonOf, type Season } from '../../state/season';
import { playBark, playReload, playRicochet, playShot } from '../audio/GunSound';
import { playUiChime } from '../audio/UiSound';
import { captureFrame, fadeFromCapture } from '../crossfade';

const W = 1280, H = 720;
const FIXED_DT = 1 / 60;
const GROUND_BASE = 610;
const SEG = 160;
const START_X = 230;
const FOE_HALF_W = 18;
/** Kick swing time, s (animation only). */
const KICK_ANIM = 0.3;
const FOE_GUN = { body: C.foeGun, accent: C.foeGunAccent };

interface SceneData { launchIndex: number }

/** 'slab' = a building's second floor (stand on it; blocks bullets; not cover, not drawn as a box). */
type BoxKind = 'crate' | 'sandbag' | 'barrel' | 'slab';
/** t33: how far below an upper floor's edge you can be and still step onto it (from the stairs). */
const SLAB_STEP = SLAB_T + 12;
interface Box { x: number; w: number; top: number; bottom: number; kind: BoxKind; seed: number; /** t44: building it's inside (upper floors), or undefined = outdoors. */ room?: number }

/** Enterable building (t25, styles t27): walk-through, doors at both ends, front wall fades inside. */
type Building = GBuilding;

type FoeState = 'idle' | 'patrol' | 'alert' | 'move' | 'cover' | 'peek' | 'fight' | 'reload' | 'throw' | 'flee' | 'dead';

interface Enemy {
  kind: FoeKind;
  /** Gun post (t24): the sandbag wall this machine gunner is dug in behind; null for other troops. */
  post: Box | null;
  /** Seconds until this soldier can kick again (close combat), and the kick swing timer. */
  kickCd: number;
  kickT: number;
  /** Stealth: suspicion 0…1 while he watches you; full = alerted. */
  sus: number;
  /** Inside a building: busy without a gun until alerted, then grabs it from the rack. */
  armed: boolean;
  activity: 'sit' | 'work' | 'chat' | null;
  rackX: number;
  pickT: number;
  /** Upstairs in a two-story house: stands on this floor and stays on it. */
  upper: Upper | null;
  /** t44: building he's in (he stays there), or -1 outdoors. */
  room: number;
  st: FoeStats;
  look: SoldierLook;
  /** t75: spooky / festive creature drawn instead of a soldier in seasonal levels. */
  creature: CreatureKind | null;
  x: number; y: number; vx: number; home: number;
  /** Patrol limits: open ground between the nearest boxes. */
  lo: number; hi: number;
  hp: number; maxHp: number;
  face: 1 | -1;
  aware: boolean;
  state: FoeState;
  stateT: number;
  /** "!" mark timer after spotting the player. */
  alertT: number;
  goal: number;
  coverBox: Box | null;
  fireT: number; burstLeft: number; burstT: number; bursts: number;
  throwCd: number; throwT: number; thrown: boolean;
  aim: number; flash: number;
  walk: number; move: number; crouch: number; kneel: boolean;
  hitT: number; flinchT: number; recoilT: number; lookT: number;
  deadT: number; deadDir: 1 | -1;
  walkDir: 1 | -1;
  /** Set when killed: the body goes limp. */
  rag: Ragdoll | null;
  /** t54: frozen by a snowball: moves and shoots slowly for this long. */
  frozenT?: number;
  /** t59: springy secondary motion. */
  motion?: Motion;
}

interface Bullet {
  x: number; y: number; vx: number; vy: number; life: number;
  dmg: number; enemy: boolean; gun: GunId | null;
  pierce: boolean; splash: number; hit: Set<Enemy>;
  /** t44: which space it was fired in (building index, or -1 outdoors). It only meets things there. */
  room: number;
  /** Where the bullet was last step: hits are tested along the whole path, not just the tip. */
  ox: number; oy: number;
  /** t39: a timed headshot: kills this enemy outright if it hits him. */
  head?: Enemy;
  /** t52: fired by the attack drone. */
  drone?: boolean;
  /** t54: freezes what it hits (snowballs). */
  freeze?: number;
  /** t75: a creature's magic bolt (orb of this colour) or a toy-gun shot tinted this colour. */
  bolt?: { color: number; orb: boolean };
  /** t48: falls at this many px/s² (bolts, grenades). */
  grav?: number;
  /** t48: flame (burns, sets the ground alight). */
  flame?: boolean;
  /** t48: beam (railgun): where it started, drawn as a line to the tip. */
  beam?: { x: number; y: number };
}
/** t48: a railgun beam left hanging in the air for a moment after the shot. */
interface Beam { x0: number; y0: number; x1: number; y1: number; t: number }

type ItemKind = 'frag' | 'molotov' | 'medkit' | 'smoke' | 'mine' | 'drone' | 'airstrike';
type ThrowKind = 'frag' | 'molotov' | 'smoke' | 'mine' | 'airstrike';
/** t50: attack drone hunting outdoors. */
interface Drone { x: number; y: number; vx: number; vy: number; t: number; fireT: number; face: 1 | -1 }
/** t50: an airstrike on its way: waits, then a jet passes and drops bombs. */
interface Strike { x: number; t: number; jetT: number; dropped: number }
interface Bomb { x: number; y: number; vx: number; vy: number }

interface Throwable {
  kind: ThrowKind; enemy: boolean;
  x: number; y: number; vx: number; vy: number; rot: number; fuse: number; resting: boolean;
  t: number;
  /** t44: thrown inside building `room` (bounces off its walls), or -1 outdoors. */
  room: number;
}
interface Smoke { x: number; y: number; t: number; seed: number }
interface Scorch { x: number; w: number; t: number }
interface Fire { x: number; w: number; t: number; tick: number; /** t44: building it burns in, or -1 */ room: number }

/** t40: a close plane: whizzes past, or comes down burning and crashes ahead of you. */
interface NearJet { x: number; y: number; vx: number; vy: number; side: 'blue' | 'red'; crash: boolean; smokeT: number }
/** t54: seasonal pickup dropped by a defeated enemy: candy (Halloween) or a present (Christmas). */
interface Treat { x: number; y: number; vx: number; vy: number; t: number; rest: boolean; room: number; seed: number }
interface Drop { x: number; y: number; vx: number; vy: number; rot: number; vr: number; gun: GunId; face: 1 | -1; t: number; rest: boolean; room: number }

interface GunState { id: GunId; ammo: number; reloadT: number }
/** On your side (t29): Chinook teammates who follow and shoot, or UFO aliens who draw fire. */
interface Ally {
  /** t59: springy secondary motion. */
  motion?: Motion;
  /** t60: stuck detection (trying to move but not getting anywhere). */
  stuckT?: number;
  kind: 'trooper' | 'alien';
  x: number; y: number; vx: number; face: 1 | -1;
  hp: number; maxHp: number; hitT: number;
  fireT: number; aim: number; flash: number; recoilT: number;
  walk: number; move: number; slot: number; t: number;
  rag: Ragdoll | null; deadT: number;
  /** t44: building the teammate is in, or -1 outdoors. */
  room: number;
  /** t46 fire-team drill: what he's doing, for how long, and where he's heading. */
  mode: MarineMode; modeT: number; goalX: number;
  ammo: number; reloadT: number; burstLeft: number; burstT: number;
  /** 0 standing … 1 kneeling / crouched; raised-fist signal timer; callout icon and its timer. */
  kneel: number; signalT: number; call: Callout | null; callT: number;
}
/** t46: a marine's job in the drill. */
type MarineMode = 'patrol' | 'overwatch' | 'bound' | 'stack' | 'enter' | 'clear' | 'exit';
/** t46: the little icon over a marine's head. */
type Callout = 'contact' | 'reload' | 'moving' | 'covering' | 'stack';
/** Spent shell casing (t28): flies out of the ejection port, bounces once, fades. */
interface Casing { x: number; y: number; vx: number; vy: number; rot: number; vr: number; t: number; bounced: boolean; big: boolean }

export class GroundAssaultScene extends Phaser.Scene {
  private launchIndex = 0;
  private biome!: Biome;
  private rng!: Rng;
  private backdrop!: Backdrop;
  private fx!: Effects;
  /** Dogfights, bomber formations and flak far behind (sky only, t28). */
  private skyBattle!: BattleLayer;
  private skyGfx!: Phaser.GameObjects.Graphics;
  private worldGfx!: Phaser.GameObjects.Graphics;
  private actorGfx!: Phaser.GameObjects.Graphics;
  /** t44: people inside buildings (drawn behind the front walls). */
  private roomGfx!: Phaser.GameObjects.Graphics;
  /** Crates and sandbags draw over soldiers, so anyone beside cover is behind it. */
  private coverGfx!: Phaser.GameObjects.Graphics;
  /** Building fronts (and roofs) draw over everyone inside. */
  private facadeGfx!: Phaser.GameObjects.Graphics;
  private bulletGfx!: Phaser.GameObjects.Graphics;
  private fxGfx!: Phaser.GameObjects.Graphics;
  private touchControls!: TouchControls;
  private pauseCtl!: PauseController;
  private visibilityHandler!: () => void;
  private music = new MusicTrack();

  private heights: number[] = [];
  private boxes: Box[] = [];
  private buildings: Building[] = [];
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private throwables: Throwable[] = [];
  private fires: Fire[] = [];
  private nearJets: NearJet[] = [];
  /** t43: camera x the sky was last scrolled to (parallax). */
  private skyCamX = 0;
  /** t46: fire team: which man rushes next in a bounding overwatch, when, and whether contact was called. */
  private boundSlot = 0;
  private boundT = 0;
  private teamContact = false;
  private nearT = 5;
  private nearGfx!: Phaser.GameObjects.Graphics;
  private drops: Drop[] = [];
  private casings: Casing[] = [];
  private allies: Ally[] = [];
  /** How you arrived: parachute (jet), the Chinook landing, or the UFO beaming you down. */
  private ride: 'jet' | 'chinook' | 'ufo' = 'jet';
  private rideT = 0;
  private bunkerX = 0;
  private camX = 0;
  private accumulator = 0;
  /** t36: button presses waiting for the next fixed step. */
  private carry = { fire: false, action: false, interact: false, item: false };
  /** t44: building you're in (you go in and out by the doors), or -1 outdoors. */
  private room = -1;
  /** Seconds left on the door you just used (it shows open). */
  private doorAnim: { b: number; d: number; t: number } | null = null;
  private time0 = 0;
  private simT = 0;

  // Player.
  private px = START_X;
  private py = 0;
  private vx = 0;
  private vy = 0;
  private face: 1 | -1 = 1;
  private onGround = false;
  private coyote = 0;
  private crouch = false;
  /** t33: holding up (take the stairs) / down (step off the stairs). */
  private climbWant = false;
  private dropWant = false;
  private crouchV = 0;
  private peekT = 0;
  private cover: Box | null = null;
  /** 'knocked': kicked down by a soldier, lying as a ragdoll until getting back up. */
  private state: 'chute' | 'live' | 'knocked' | 'down' | 'won' = 'chute';
  private knockT = 0;
  /** The soldier who kicked you shoots once while you are down. */
  private kickShot: { e: Enemy; t: number } | null = null;
  private hits: number = GROUND.playerHits;
  private maxHits: number = GROUND.playerHits;
  private prevInteract = false;
  private invuln = 0;
  private phase = 0;
  private aim = 0;
  /** t39: the enemy the auto-aim is locked on, and the headshot meter's clock for him. */
  private aimTarget: Enemy | null = null;
  private hsT = 0;
  /** Headshot meter flash after a successful timed shot (s). */
  private hsFlash = 0;
  private flash = 0;
  private endT = 0;
  private landT = 0;
  private recoilT = 0;
  private flinchT = 0;
  private throwT: number | null = null;
  private thrown = false;

  // Guns and items.
  private guns: (GunState | null)[] = [];
  private cur = 0;
  private fireT = 0;
  private burstLeft = 0;
  /** t48: minigun barrel spin (0..1). */
  private spin = 0;
  /** t52: what is doing the damage right now (for achievement stats), kills in the current blast, hit taken this assault. */
  private cause: 'gun' | 'blast' | 'mine' | 'strike' | 'fire' | 'crossbow' | 'drone' = 'gun';
  private blastKills = 0;
  private tookHit = false;
  /** t58: seconds since you last went through a door (kick grace). */
  private roomT = 99;
  /** t59: springy secondary motion for the player. */
  private motion = new Motion();
  /** t60: seconds you've been sitting behind the same cover (enemies adapt: suppress, push, grenades). */
  private coverT = 0;
  /** t54: festive season for this assault, and the treats lying around. */
  private season: Season | null = null;
  private treats: Treat[] = [];
  private beams: Beam[] = [];
  private burstT = 0;
  private wheelHi = -1;
  private items: Record<ItemKind, number> = { frag: 0, molotov: 0, medkit: 0, smoke: 0, mine: 0, drone: 0, airstrike: 0 };
  private drones: Drone[] = [];
  private strikes: Strike[] = [];
  private bombs: Bomb[] = [];
  /** Side tools picked in the Inventory, in slot order. */
  private itemOrder: ItemKind[] = [];
  private itemSel: ItemKind = 'frag';
  private itemCd = 0;
  /** Holding J with a throwable: seconds held (power grows), null = not aiming. */
  private aimT: number | null = null;
  /** Throw power locked in at release. */
  private throwPow = 1;
  private smokes: Smoke[] = [];
  private scorches: Scorch[] = [];
  private playerRag: Ragdoll | null = null;
  /** Kit: armor level and the character's palette. */
  private armor: 0 | 1 | 2 = 0;
  private pal!: SoldierPalette;

  private prevFire = false;
  private prevAction = false;
  private prevUp = false;
  private prevWheel = false;
  private prevItem = false;

  constructor() { super({ key: 'GroundAssaultScene' }); }

  init(data: Partial<SceneData>): void {
    this.launchIndex = data.launchIndex ?? 0;
    this.nearJets = []; this.nearT = NEAR_JETS.everyMin * 0.6; this.skyCamX = this.camX;
    this.room = -1; this.doorAnim = null;
    this.bullets = []; this.throwables = []; this.fires = []; this.drops = []; this.casings = []; this.allies = [];
    const jet = progress.loadout.jet;
    this.ride = jet === 'chinook' ? 'chinook' : jet === 'ufo' ? 'ufo' : 'jet';
    this.rideT = 0;
    this.accumulator = 0; this.simT = 0;
    this.state = 'chute';
    this.knockT = 0; this.kickShot = null;
    this.armor = kit.armor === 'heavy' ? 2 : kit.armor === 'light' ? 1 : 0;
    this.maxHits = (missionState.endless ? GROUND.endlessHits : GROUND.playerHits) + KIT.armorHits[kit.armor];
    this.hits = this.maxHits;
    this.invuln = 0;
    this.prevInteract = true;
    this.vx = 0; this.vy = 0; this.face = 1; this.crouch = false; this.crouchV = 0; this.peekT = 0; this.cover = null;
    this.fireT = 0; this.burstLeft = 0; this.spin = 0; this.beams = []; this.cause = 'gun'; this.tookHit = false; this.motion = new Motion(); this.season = seasonOf(missionState.level); this.treats = []; this.wheelHi = -1; this.endT = 0;
    this.landT = 0; this.recoilT = 0; this.flinchT = 0; this.throwT = null;
    this.items = { frag: 0, molotov: 0, medkit: 0, smoke: 0, mine: 0, drone: 0, airstrike: 0 };
    this.drones = []; this.strikes = []; this.bombs = [];
    const tools = toolLoadout();
    for (const t of tools) this.items[t.id] = t.count;
    this.itemOrder = tools.map(t => t.id);
    this.itemSel = this.itemOrder[0] ?? 'frag'; this.itemCd = 0; this.aimT = null; this.throwPow = 1;
    this.smokes = []; this.scorches = []; this.playerRag = null;
    this.carry = { fire: false, action: false, interact: false, item: false };
    this.prevFire = true; this.prevAction = true; this.prevUp = true; this.prevWheel = false; this.prevItem = true;
    gameUi.hull = this.hits; gameUi.hullMax = this.maxHits; gameUi.hullLabel = 'Health';
    gameUi.interactPrompt = null;
    gameUi.wheel = null;
    gameUi.stageResult = null;
    gameUi.inCover = false;
  }

  create(): void {
    playedMap(missionState.level);
    this.biome = getBiome(missionState.level);
    // The player wears the region's kit (only the starter character for now).
    this.pal = this.biome.troops.blue;
    this.rng = createRng(missionState.seed + this.launchIndex * 977 + 5150);
    this.buildLevel();

    this.backdrop = new Backdrop(
      this.add.graphics().setDepth(0), this.add.graphics().setDepth(0.1), this.add.graphics().setDepth(0.5),
      this.biome, (missionState.seed % 1000) + this.launchIndex * 7 + 3,
    );
    this.skyGfx = this.add.graphics().setDepth(0.3);
    this.skyBattle = new BattleLayer(
      createRng(missionState.seed + this.launchIndex * 53 + 909), this.biome.enemyJet, this.biome.troops,
      { offset: () => 0, floorY: () => H }, { fill: this.biome.ground.fill, edge: this.biome.ground.surface },
    );
    // t47: searchlights at night, birds by day, horizon behind the hills.
    { const moon = missionState.level === 'moon', night = this.biome.body.kind === 'moon' || moon || missionState.level === 'volcano';
      this.skyBattle.setAmbience({ night: night && !moon, birds: !night, horizonY: 430 }); }
    this.worldGfx  = this.add.graphics().setDepth(1);
    // t44: inside people → front walls → outside people (they pass in front of buildings) → cover.
    this.roomGfx   = this.add.graphics().setDepth(1.9);
    this.facadeGfx = this.add.graphics().setDepth(1.95);
    this.actorGfx  = this.add.graphics().setDepth(2);
    this.coverGfx  = this.add.graphics().setDepth(2.5);
    this.bulletGfx = this.add.graphics().setDepth(3);
    this.fxGfx     = this.add.graphics().setDepth(4);
    this.nearGfx   = this.add.graphics().setDepth(4.2);
    this.fx = new Effects(this.fxGfx, (wx) => this.groundY(wx), createRng(missionState.seed + 77), () => undefined, this.biome.enemyJet);

    // Carried guns, each with a full magazine; you always start with the Service Pistol in hand.
    const load = startingLoadout(armory.slots);
    this.guns = load.slots.map(id => (id ? { id, ammo: gunStats(id).mag, reloadT: 0 } : null));
    this.cur = load.start;

    // Parachute in from above the landing zone.
    this.px = START_X;
    this.py = this.groundY(this.px) - GROUND.chuteStartHeight;
    this.camX = 0;
    if (this.ride !== 'jet') {
      // Dropped off on the ground: teammates step off the Chinook, or aliens beam down with you.
      this.state = 'live'; this.py = this.groundY(this.px); this.onGround = true; this.landT = SOLDIER_ANIM.landTime;
      const n = this.ride === 'chinook' ? RIDES.allies : RIDES.aliens;
      for (let i = 0; i < n; i++) {
        const trooper = this.ride === 'chinook';
        const x = trooper ? START_X - RIDES.allyGap * (i + 1) : START_X + 70 + i * 55;
        const hp = trooper ? RIDES.allyHp : RIDES.alienHp;
        this.allies.push({
          kind: trooper ? 'trooper' : 'alien', x, y: this.groundY(x), vx: 0, face: 1, hp, maxHp: hp, hitT: 0,
          fireT: 1 + i * 0.4, aim: 0, flash: 0, recoilT: 0, walk: i, move: 0, slot: i, t: i * 0.7, rag: null, deadT: 0, room: -1,
          mode: 'patrol', modeT: 0, goalX: x, ammo: RIDES.allyMag, reloadT: 0, burstLeft: 0, burstT: 0,
          kneel: 0, signalT: 0, call: null, callT: 0,
        });
      }
    }

    this.touchControls = new TouchControls(this, { move: 'MOVE', fire: 'SHOOT', action: 'JUMP', inventory: 'GUNS', item: 'ITEM' });
    this.pauseCtl = new PauseController(this);

    gameUi.mapActive = false;
    gameUi.progressStep = 'ground';
    gameUi.launchNumber = this.launchIndex + 1;
    gameUi.objective = missionState.endless ? 'Fight through to the hangar and board your plane' : 'Fight to the launch bunker and hit the button';
    gameUi.contextualHint = null;
    const how = this.ride === 'chinook' ? 'LANDED WITH YOUR TEAM!' : this.ride === 'ufo' ? 'BEAMED DOWN WITH ALIENS!' : 'EJECTED!';
    missionState.hudCue = missionState.endless ? `${how} FIGHT TO THE HANGAR` : `${how} FIGHT TO THE LAUNCH BUTTON`;
    showStageIntro(missionState.endless ? 'ground_endless' : 'ground');
    this.syncUi();

    this.visibilityHandler = () => { if (document.hidden) this.scene.pause(); else this.scene.resume(); };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.events.once('shutdown', this.shutdown, this);

    fadeFromCapture(this, 1000, 500);
    // t65: built per assault so it picks the level's song (the event levels play festive music).
    this.music.stop(); this.music = new MusicTrack();
    this.music.start();
    // t70: pixel-art look and the level's atmosphere (light beams, particles, framing).
    if (pixelStyleOn()) enablePixelStyle(this, new Atmosphere(this, missionState.level, 'ground'), () => this.camX);
  }

  // ── Level ────────────────────────────────────────────────────────────────

  private buildLevel(): void {
    const len = GROUND.levelLength;
    this.bunkerX = len;
    const segs = Math.ceil((len + W) / SEG) + 2;
    this.heights = Array.from({ length: segs }, (_, i) => {
      const flat = i * SEG < 600 || Math.abs(i * SEG - len) < 500; // flat landing zone and bunker yard
      return GROUND_BASE + (flat ? 0 : (this.rng.next() - 0.5) * GROUND.hillHeight);
    });

    // Buildings between the landing zone and the gun posts, on flattened ground.
    this.buildings = [];
    const bStart = 1400, bEnd = len - 2300, bSpan = (bEnd - bStart) / BUILDINGS.count;
    // t33: each building in the level gets a different style from the biome's list, shuffled.
    const styles = [...this.biome.building.variants];
    for (let i = styles.length - 1; i > 0; i--) { const j = this.rng.nextInt(i + 1); [styles[i], styles[j]] = [styles[j], styles[i]]; }
    for (let i = 0; i < BUILDINGS.count; i++) {
      const style = styles[i % styles.length];
      // One-story huts are a bit narrower than the big houses.
      const small = style !== 'adobe' && style !== this.biome.building.kind;
      const w = Math.round((BUILDINGS.minW + this.rng.next() * (BUILDINGS.maxW - BUILDINGS.minW)) * (small ? BUILDINGS.hutScale : 1));
      const x = Math.round(bStart + i * bSpan + this.rng.next() * Math.max(0, bSpan - w - 300));
      const level = this.heights[Math.round((x + w / 2) / SEG)] ?? GROUND_BASE;
      for (let j = Math.floor(x / SEG) - 1; j <= Math.ceil((x + w) / SEG) + 1; j++) if (j >= 0 && j < segs) this.heights[j] = level;
      // t38: each level's main building has two floors (stairs inside); the huts have one.
      const tall = !small;
      const b: Building = {
        style, x, w, top: level - styleHeight(style) - (tall && style !== 'adobe' ? STORY_H : 0), floor: level,
        fade: 0, seed: this.rng.nextInt(1000), props: [], upper: null, stairs: null,
      };
      if (tall) {
        const top = level - STORY_H;
        // t45: not a plain block. Barracks, base and adobe: a tall part with a roof terrace
        // beside it (the stairs climb toward the tall side). Cabins: a top floor under sloped roofs.
        b.shape = style === 'logcabin' || style === 'cabin' ? 'mansard' : 'setback';
        if (b.shape === 'setback') {
          b.split = x + Math.max(440, Math.round(w * 0.68));
          const sx1 = b.split - 24, sx0 = sx1 - 250;
          b.stairs = { x0: sx0, x1: sx1, y0: top, y1: level };      // top at the left end
          b.upper = { x: x + 16, w: sx0 - (x + 16), top, bottom: top + SLAB_T };
        } else {
          const sx0 = x + 104, sx1 = sx0 + 250, inset = Math.round(w * 0.2 * 0.7);
          b.stairs = { x0: sx0, x1: sx1, y0: level, y1: top };
          b.upper = { x: sx1, w: x + w - inset - sx1, top, bottom: top + SLAB_T };
        }
      }
      this.buildings.push(b);
    }
    const inBuilding = (x0: number, x1: number) => this.buildings.some(b => x1 > b.x - 60 && x0 < b.x + b.w + 60);

    // Gun posts near the bunker first: a machine gunner dug in behind a sandbag wall that faces
    // the player's way in. Then a few low sandbag walls along the way, clear of the posts. No
    // crates or barrels (t24: they were in the way).
    this.boxes = [];
    const sandbag = (x: number, w: number): Box => {
      const bottom = this.lowestGround(x, x + w) + 6; // sits on the lowest ground under it
      return { x, w, top: bottom - GROUND.sandbagHeight - 6, bottom, kind: 'sandbag', seed: this.rng.nextInt(1000) };
    };
    const posts = Array.from({ length: GROUND.posts }, (_, n) => {
      const gx = len - 1500 + n * 800 + this.rng.next() * 200;
      const wall = sandbag(gx - FOE_HALF_W - 8 - GROUND.postWallW, GROUND.postWallW);
      this.boxes.push(wall);
      return { x: gx, wall };
    });
    const postXs = posts.map(p => p.x);
    const gap = (len - 1400) / GROUND.walls;
    for (let i = 0; i < GROUND.walls; i++) {
      const x = 900 + i * gap + this.rng.next() * gap * 0.5, w = 130 + this.rng.nextInt(50);
      if (postXs.some(px => x + w > px - 400 && x < px + 140) || inBuilding(x, x + w)) continue;
      this.boxes.push(sandbag(x, w));
    }

    // Enemy troops: only on open ground, never on or in front of cover or a nest.
    this.enemies = [];
    const harder = missionState.endless
      ? Math.min(GROUND.endlessMaxScale, 0.8 + missionState.endlessStage * GROUND.endlessStageScale)
      : 0.8 + this.launchIndex * 0.15;
    const count = Math.round((len / 1000) * GROUND.enemiesPer1000 * harder);
    const roster = foeRoster(this.rng, count, foeTier(this.launchIndex, missionState.endless, missionState.endlessStage));
    const clear = (ex: number) =>
      ex < len - 200 &&
      !this.boxes.some(b => ex + FOE_HALF_W + 30 > b.x && ex - FOE_HALF_W - 30 < b.x + b.w) &&
      !postXs.some(nx => Math.abs(ex - nx) < 140) &&
      !inBuilding(ex - FOE_HALF_W, ex + FOE_HALF_W) &&
      !this.enemies.some(o => Math.abs(o.x - ex) < 220);
    roster.forEach((kind, i) => {
      const want = 1000 + (i + this.rng.next() * 0.7) * ((len - 1300) / count);
      let ex = want;
      for (let d = 0; d < 400 && !clear(ex); d += 20) {
        if (clear(want + d)) { ex = want + d; break; }
        if (clear(want - d)) { ex = want - d; break; }
      }
      if (clear(ex)) this.enemies.push(this.newEnemy(kind, ex));
    });
    for (const p of posts) this.enemies.push(this.newEnemy('gunner', p.x, p.wall));
    // Inside each building: the second floor (if any), soldiers busy on each floor with their guns
    // racked beside them, and military clutter (ammo, maps, radios, cots, a banner).
    const kinds: FoeKind[] = ['rifleman', 'smg', 'shotgun'];
    for (const [bi, b] of this.buildings.entries()) {
      const u = b.upper;
      if (u) this.boxes.push({ x: u.x, w: u.w, top: u.top, bottom: u.bottom, kind: 'slab', seed: b.seed, room: bi });
      const st = b.stairs;
      // Ground floor: clear of the stairs (left of them for a setback, right of them otherwise).
      const gx0 = st && b.shape === 'setback' ? b.x + 130 : st ? st.x1 + 50 : b.x + 130;
      const gx1 = st && b.shape === 'setback' ? st.x0 - 30 : b.x + b.w - 130;
      const floors: { y: number; x0: number; x1: number; upper: Upper | null }[] = u
        ? [{ y: b.floor, x0: gx0, x1: Math.max(gx0 + 10, gx1), upper: null }, { y: u.top, x0: u.x + Math.min(60, u.w * 0.3), x1: u.x + u.w - Math.min(60, u.w * 0.3), upper: u }]
        : [{ y: b.floor, x0: b.x + 130, x1: b.x + b.w - 130, upper: null }];
      const n = BUILDINGS.troopsMin + this.rng.nextInt(BUILDINGS.troopsMax - BUILDINGS.troopsMin + 1);
      const perFloor = u ? [n - 1, 1] : [n];
      floors.forEach((f, fi) => {
        const m = perFloor[fi], span = f.x1 - f.x0;
        const step = span / Math.max(1, m - 1);
        const taken: number[] = [];
        for (let j = 0; j < m; j++) {
          const x = Math.round(f.x0 + (m === 1 ? span * (0.3 + this.rng.next() * 0.4) : j * step));
          const e = this.newEnemy(kinds[this.rng.nextInt(kinds.length)], x);
          e.armed = false;
          e.upper = f.upper;
          e.y = f.y;
          e.activity = j === m - 1 && m > 1 && step < 260 ? 'chat' : this.rng.chance(0.5) ? 'sit' : 'work';
          e.face = e.activity === 'chat' ? -1 : this.rng.chance(0.5) ? 1 : -1;
          if (e.activity === 'chat' && j > 0) {
            const o = this.enemies[this.enemies.length - 1];
            o.activity = 'chat'; o.face = 1;
          }
          if (e.activity === 'sit') b.props.push({ kind: 'table', x: x + e.face * 46, y: f.y }, { kind: 'chair', x: x - e.face * 4, y: f.y });
          if (e.activity === 'work') b.props.push({ kind: this.rng.chance(0.5) ? 'console' : 'radio', x: x + e.face * 42, y: f.y });
          e.rackX = x - e.face * 52;
          b.props.push({ kind: 'rack', x: e.rackX, y: f.y });
          e.lo = e.hi = x;
          taken.push(x, e.rackX, x + e.face * 46);
          this.enemies.push(e);
        }
        // Clutter where nobody is working.
        const decor: PropKind[] = b.style === 'adobe' && fi === 0 ? ['pots', 'ammo', 'map', 'jerry'] : ['ammo', 'map', 'cot', 'locker', 'jerry', 'banner'];
        for (let k = 0; k < 6 && decor.length; k++) {
          const px = Math.round((fi === 0 && u && b.shape !== 'setback' ? b.stairs!.x1 + 30 : f.x0 - 70) + this.rng.next() * (f.x1 - f.x0 + 140));
          if (taken.some(t => Math.abs(t - px) < 80) || px < b.x + 100 || px > b.x + b.w - 100) continue;
          const kind = decor.splice(this.rng.nextInt(decor.length), 1)[0];
          b.props.push({ kind, x: px, y: f.y });
          taken.push(px);
        }
        if (b.style === 'adobe') b.props.push({ kind: 'rug', x: Math.round((f.x0 + f.x1) / 2), y: f.y });
      });
      // Walls first, then furniture, so wall hangings sit behind.
      const order: Record<PropKind, number> = { banner: 0, map: 0, rug: 1, locker: 2, cot: 3, pots: 3, jerry: 3, ammo: 3, rack: 4, console: 4, radio: 4, table: 5, chair: 6 };
      b.props.sort((p1: Prop, p2: Prop) => order[p1.kind] - order[p2.kind]);
    }
    // Patrol stretches never reach a neighbour's.
    const troops = this.enemies.filter(e => !e.post).sort((a, b) => a.x - b.x);
    troops.forEach((e, i) => {
      const prev = troops[i - 1], next = troops[i + 1];
      if (prev) e.lo = Math.max(e.lo, (prev.x + e.x) / 2 + FOE_AI.personalSpace / 2);
      if (next) e.hi = Math.min(e.hi, (e.x + next.x) / 2 - FOE_AI.personalSpace / 2);
    });
  }

  private newEnemy(kind: FoeKind, x: number, post: Box | null = null): Enemy {
    const st = FOES[kind];
    const hp = st.hp;
    // Patrol only over the open ground between the nearest cover on each side.
    let lo = x - 90, hi = x + 90;
    for (const b of this.boxes) {
      if (b.kind === 'slab') continue;
      if (b.x + b.w <= x) lo = Math.max(lo, b.x + b.w + FOE_HALF_W + 8);
      if (b.x >= x) hi = Math.min(hi, b.x - FOE_HALF_W - 8);
    }
    if (post) { lo = x; hi = x; } // a posted gunner stays at his post
    const look = soldierLook(this.biome.troops.red, Math.floor(x * 7.31) + this.launchIndex * 101);
    if (st.bulk) look.scale *= st.bulk;
    if (st.armor) look.pal = { ...look.pal, headgear: look.pal.headgear === 'spacesuit' ? 'spacesuit' : 'helmet', gear: 0x2a2c2e };
    const creature = creatureFor(this.season, kind);
    if (creature) look.pal = creaturePalette(creature, look.pal); // ragdoll colours match the creature
    return {
      creature, kind, post, kickCd: 0, kickT: 0, sus: 0, armed: true, activity: null, rackX: x, pickT: 0, upper: null, room: this.spaceOf(x), st, look,
      x, y: this.groundY(x), vx: 0, home: x, lo, hi,
      hp, maxHp: hp, face: -1, aware: false, state: 'idle', stateT: 0.5 + this.rng.next() * 2, alertT: 0,
      goal: x, coverBox: null,
      fireT: 0.6 + this.rng.next() * st.fireInterval, burstLeft: 0, burstT: 0, bursts: 0,
      throwCd: st.throwInterval * (0.4 + this.rng.next() * 0.5), throwT: 0, thrown: false,
      aim: Math.PI, flash: 0, walk: this.rng.next() * 6, move: 0, crouch: 0, kneel: false,
      hitT: 0, flinchT: 0, recoilT: 0, lookT: FOE_AI.lookMin + this.rng.next() * 2,
      deadT: 0, deadDir: -1, walkDir: this.rng.chance(0.5) ? 1 : -1, rag: null,
    };
  }

  /** Ground surface height at world x: smooth rolling hills (no sharp kinks). */
  private groundY(wx: number): number {
    const f = Math.max(0, wx) / SEG;
    const i = Math.floor(f), t = f - i, s = t * t * (3 - 2 * t);
    const a = this.heights[Math.min(i, this.heights.length - 1)] ?? GROUND_BASE;
    const b = this.heights[Math.min(i + 1, this.heights.length - 1)] ?? GROUND_BASE;
    return a + (b - a) * s;
  }

  /** Lowest ground (largest y) between x0 and x1. */
  private lowestGround(x0: number, x1: number): number {
    let y = -Infinity;
    for (let x = x0; x <= x1; x += 8) y = Math.max(y, this.groundY(x));
    return Math.max(y, this.groundY(x1));
  }

  private slopeAt(x: number): number { return (this.groundY(x + 8) - this.groundY(x - 8)) / 16; }

  // ── Loop ─────────────────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    this.touchControls.update();
    const input = InputRouter.read();
    if (this.pauseCtl.update(input.pause)) { this.music.fadeOut(0.3); return; }
    this.music.start();

    // Weapon wheel: slows the game while held; the stick picks a slot, releasing equips it.
    const wheel = input.inventory && this.state !== 'down' && this.state !== 'won';
    if (wheel) {
      const m = Math.hypot(input.moveX, input.moveY);
      if (m > 0.5) {
        const a = Math.atan2(input.moveY, input.moveX); // 0 = right
        const slot = Math.abs(a) < Math.PI / 4 ? 1 : a >= Math.PI / 4 && a < (3 * Math.PI) / 4 ? 2 : Math.abs(a) >= (3 * Math.PI) / 4 ? 3 : 0;
        if (this.guns[slot]) this.wheelHi = slot;
      }
    } else if (this.prevWheel && this.wheelHi >= 0) {
      this.equip(this.wheelHi);
    }
    if (wheel && !this.prevWheel) this.wheelHi = this.cur;
    this.prevWheel = wheel;
    if (input.slot >= 1 && input.slot <= SLOT_COUNT) this.equip(input.slot - 1);
    if (input.itemNext) this.nextItem();

    const scale = wheel ? GROUND.wheelTimeScale : 1;
    this.accumulator += delta * 0.001 * scale;
    // t36: a tap read in a frame with no fixed step is carried to the next step instead of lost.
    const c = this.carry;
    c.fire ||= input.fire; c.action ||= input.action; c.interact ||= input.interact; c.item ||= input.item;
    while (this.accumulator >= FIXED_DT) {
      this.step(FIXED_DT, wheel ? 0 : input.moveX, wheel ? 0 : input.moveY, (c.fire || input.fire) && !wheel, (c.action || input.action) && !wheel, (c.interact || input.interact) && !wheel, (c.item || input.item) && !wheel);
      c.fire = c.action = c.interact = c.item = false;
      this.fx.update(FIXED_DT, this.camX);
      this.skyBattle.updateSky(FIXED_DT);
      this.skyBattle.scrollSky(this.camX - this.skyCamX); this.skyCamX = this.camX;
      this.accumulator -= FIXED_DT;
    }
    this.time0 = time;
    this.syncUi(wheel);
    this.render(time);
    this.drawNearJets(this.camX, time);
    debugInfo.fps = Math.round(this.game.loop.actualFps);
  }

  private step(dt: number, mx: number, my: number, fire: boolean, action: boolean, interact = false, item = false): void {
    this.simT += dt;
    const fireJust = fire && !this.prevFire, actionJust = action && !this.prevAction;
    const interactJust = interact && !this.prevInteract, itemJust = item && !this.prevItem;
    this.prevInteract = interact; this.prevItem = item;
    const up = my < -0.6, upJust = up && !this.prevUp;
    this.prevFire = fire; this.prevAction = action; this.prevUp = up;
    this.landT = Math.max(0, this.landT - dt);
    this.recoilT = Math.max(0, this.recoilT - dt);
    this.flinchT = Math.max(0, this.flinchT - dt);

    if (this.state === 'down' || this.state === 'won') {
      this.endT += dt;
      this.vy += GROUND.gravity * dt; this.py = Math.min(this.py + this.vy * dt, this.supportY(this.px, this.py));
      this.stepEnemies(dt); this.stepBullets(dt); this.stepThrowables(dt); this.stepDrops(dt); this.stepProps(dt); this.stepNearJets(dt);
      if (this.playerRag) this.playerRag.step(dt, this.ragWorld());
      return;
    }

    if (missionState.tickImpactClock(dt)) { this.finish(false); return; }
    this.invuln = Math.max(0, this.invuln - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.itemCd = Math.max(0, this.itemCd - dt);

    if (this.state === 'knocked') {
      this.stepKnocked(dt);
      if ((this.state as string) === 'down') return; // put down by the kick or the shot
    } else if (this.state === 'chute') {
      this.vx = mx * GROUND.chuteDrift;
      this.px = Math.max(60, this.px + this.vx * dt);
      this.py += GROUND.chuteSinkSpeed * dt;
      if (Math.abs(mx) > 0.2) this.face = mx > 0 ? 1 : -1;
      const sy = this.supportY(this.px, this.py - 10);
      if (this.py >= sy) { this.py = sy; this.state = 'live'; this.onGround = true; this.motion.landKick(this.vy); this.vy = 0; this.landT = SOLDIER_ANIM.landTime; haptic(40); }
    } else {
      this.stepPlayer(dt, mx, my, actionJust || upJust);
    }

    // Cover: crouched right beside a crate, sandbags or a barrel you face. Holding fire pops
    // you up over it for a moment.
    { const was = this.cover; this.cover = this.findPlayerCover(); this.coverT = this.cover && this.cover === was ? this.coverT + dt : 0; }
    if (this.cover && fire) this.peekT = SOLDIER_ANIM.peekHold;
    else this.peekT = Math.max(0, this.peekT - dt);
    const low = this.crouch && !(this.cover && this.peekT > 0);
    this.crouchV += ((low ? 1 : 0) - this.crouchV) * (1 - Math.exp(-14 * dt));

    if (this.state !== 'knocked') {
      this.stepGun(dt, fire, fireJust);
      this.stepItem(dt, itemJust, item);
    }
    this.stepEnemies(dt);
    this.stepAllies(dt);
    this.rideT += dt;
    this.checkKick();
    this.stepBullets(dt);
    this.stepThrowables(dt);
    this.stepDrops(dt); this.stepProps(dt); this.stepNearJets(dt);
    this.stepCasings(dt);

    // Building fronts fade out while you're inside.
    const inside = this.room;
    this.buildings.forEach((b, i) => { b.fade += ((i === inside ? 1 : 0) - b.fade) * (1 - Math.exp(-BUILDINGS.fadeSpeed * dt)); });

    // Camera follows with a lead to the right.
    const want = Phaser.Math.Clamp(this.px - W * GROUND.cameraLead, 0, this.bunkerX + 380 - W);
    this.camX += (want - this.camX) * (1 - Math.exp(-6 * dt));

    // At the button (or, in Endless, the hangar)? Show the "Press T" pop-up; T presses it.
    const near = this.state === 'live' && this.onGround && Math.abs(this.px - this.buttonX()) < GROUND.buttonReach;
    gameUi.interactPrompt = near ? (missionState.endless ? 'Board your plane' : 'Press the launch abort button') : null;
    if (near && interactJust) this.win();
    // t44: at a door? T (or tapping the pop-up) takes you in or out.
    const door = near ? null : this.nearDoor();
    if (door) {
      gameUi.interactPrompt = this.room >= 0 ? 'Go outside' : 'Go inside';
      if (interactJust) this.useDoor(door.b, door.d);
    }
    if (this.doorAnim) { this.doorAnim.t -= dt; if (this.doorAnim.t <= 0) this.doorAnim = null; }
    for (const b of this.buildings) if (b.doorOpen) for (let i = 0; i < b.doorOpen.length; i++) b.doorOpen[i] = Math.max(0, b.doorOpen[i] - dt);
  }

  /** t44: the door you're standing at (on the ground floor of that building, or outside it). */
  private nearDoor(): { b: number; d: number } | null {
    if (this.state !== 'live' || !this.onGround) return null;
    for (let i = 0; i < this.buildings.length; i++) {
      if (this.room !== -1 && this.room !== i) continue;
      const b = this.buildings[i];
      if (Math.abs(this.py - b.floor) > 8) continue;
      const ds = doorXs(b);
      for (let d = 0; d < ds.length; d++) if (Math.abs(this.px - (ds[d] + DOOR_W / 2)) < BUILDINGS.doorReach) return { b: i, d };
    }
    return null;
  }

  /** Go through a door: in from the street, or back out. */
  private useDoor(bi: number, d: number): void {
    const b = this.buildings[bi];
    this.room = this.room === bi ? -1 : bi;
    this.roomT = 0;
    this.px = doorXs(b)[d] + DOOR_W / 2; this.vx = 0;
    b.doorOpen ??= doorXs(b).map(() => 0);
    b.doorOpen[d] = BUILDINGS.doorOpenSecs;
    this.doorAnim = { b: bi, d, t: BUILDINGS.doorOpenSecs };
    haptic(20);
  }

  private stepPlayer(dt: number, mx: number, my: number, jump: boolean): void {
    this.roomT += dt;
    this.crouch = this.onGround && my > 0.6;
    this.climbWant = my < -0.5;
    this.dropWant = my > 0.6;
    const speed = GROUND.walkSpeed * (this.crouch ? 0.35 : 1) * (this.armor === 2 ? KIT.heavySpeed : 1) * (gunStats(this.gun().id).carrySpeed ?? 1);
    this.vx += (mx * speed - this.vx) * (1 - Math.exp(-GROUND.walkResponse * dt));
    if (Math.abs(mx) > 0.15) this.face = mx > 0 ? 1 : -1;
    this.motion.step(dt, this.vx, this.face, this.aim, this.onGround);
    if (this.onGround && Math.abs(this.vx) > 20) { const ph0 = this.phase; this.phase += walkAdvance(Math.abs(this.vx), dt, GROUND.soldierScale, Math.min(1, Math.abs(this.vx) / GROUND.walkSpeed), this.crouchV); this.footDust(this.px, this.py, ph0, this.phase, Math.abs(this.vx)); }

    // Horizontal move with crate sides blocking.
    let nx = this.px + this.vx * dt;
    const head = this.py - this.height();
    for (const b of this.boxes) {
      if (this.py <= b.top + 2 || head >= b.bottom) continue;
      if ((b.room ?? -1) !== this.room) continue;
      // t33: the top of the stairs meets the upper floor a step below its edge: step up, don't bump.
      if (b.kind === 'slab' && this.py <= b.top + SLAB_STEP) continue;
      if (nx + GROUND.playerHalfW > b.x && nx - GROUND.playerHalfW < b.x + b.w) {
        nx = this.px <= b.x + b.w / 2 ? b.x - GROUND.playerHalfW : b.x + b.w + GROUND.playerHalfW;
        this.vx = 0;
      }
    }
    // Soldiers are solid: you stop against them (you can't push them), but can always step away.
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.room !== this.room || Math.abs(e.y - this.py) > 50) continue;
      const d = Math.abs(nx - e.x);
      if (d < GROUND.playerHalfW + FOE_HALF_W && d < Math.abs(this.px - e.x)) { nx = this.px; this.vx = 0; }
    }
    this.px = Phaser.Math.Clamp(nx, 40, this.bunkerX + 300);
    // t44: inside, the walls are solid: you leave by a door, not through the wall.
    if (this.room >= 0) {
      const b = this.buildings[this.room];
      const lo = b.x + BUILDINGS.wallPad, hi = b.x + b.w - BUILDINGS.wallPad;
      if (this.px < lo || this.px > hi) { this.px = Phaser.Math.Clamp(this.px, lo, hi); this.vx = 0; }
    }

    // Jump (with a little coyote time after stepping off a ledge).
    this.coyote = this.onGround ? GROUND.coyoteTime : Math.max(0, this.coyote - dt);
    if (jump && this.coyote > 0) { this.vy = -GROUND.jumpSpeed; this.onGround = false; this.coyote = 0; this.crouch = false; this.motion.jump(); }

    // Gravity and landing on the ground or a crate top.
    this.vy += GROUND.gravity * dt;
    const ny = this.py + this.vy * dt;
    const sy = this.supportY(this.px, this.py, true);
    if (this.vy >= 0 && ny >= sy) {
      if (!this.onGround && this.vy > 400) { this.landT = SOLDIER_ANIM.landTime; this.fx.dust(this.px, sy, 8, 1.5, this.dustColor()); }
      if (!this.onGround && this.vy > 150) this.motion.landKick(this.vy);
      this.py = sy; this.vy = 0; this.onGround = true;
    } else { this.py = ny; this.onGround = false; }
  }

  /** Highest surface under x that feet at `fromY` can stand on. */
  private supportY(x: number, fromY: number, player = false, room?: number): number {
    let y = this.groundY(x);
    // t44: the player stands only on floors of the space he's in (outdoors he walks past in front).
    const rm = player ? this.room : room;
    for (const b of this.boxes) {
      if (x + GROUND.playerHalfW * 0.6 < b.x || x - GROUND.playerHalfW * 0.6 > b.x + b.w) continue;
      if (rm !== undefined && (b.room ?? -1) !== rm) continue;
      if (b.top >= fromY - (b.kind === 'slab' && player ? SLAB_STEP : 4) && b.top < y) y = b.top;
    }
    // Stairs: a ramp you walk up (steep enough per step to stay under the step-up allowance).
    // t33: from the ground you only step onto them while holding up, so you can walk past and
    // under them; holding down while on them steps off (drop to the floor below).
    const ground = this.groundY(x);
    for (let bi = 0; bi < this.buildings.length; bi++) {
      const s = this.buildings[bi].stairs;
      if (!s || x < s.x0 || x > s.x1 || (rm !== undefined && rm !== bi)) continue;
      const ry = s.y0 + (s.y1 - s.y0) * ((x - s.x0) / (s.x1 - s.x0));
      if (player && fromY >= ground - 2 && !this.climbWant) continue;
      if (player && this.dropWant && fromY < ground - 2) continue;
      if (ry >= fromY - 8 && ry < y) y = ry;
    }
    return y;
  }

  /** Standing on the ground (not a crate top): feet follow the slope. */
  private onSlope(x: number, y: number): boolean { return Math.abs(y - this.groundY(x)) < 2; }

  private height(): number { return this.crouchV > 0.5 ? GROUND.playerH * 0.62 : GROUND.playerH; }

  private findPlayerCover(): Box | null {
    if (this.state !== 'live' || !this.onGround || !this.crouch) return null;
    const crouchTop = this.py - GROUND.playerH * 0.62;
    for (const b of this.boxes) {
      if ((b.room ?? -1) !== this.room) continue;
      if (b.top > crouchTop + 12 || b.bottom < this.py - 4) continue; // too low, or up on a stack
      const gap = this.face === 1 ? b.x - (this.px + GROUND.playerHalfW) : this.px - GROUND.playerHalfW - (b.x + b.w);
      if (gap >= -3 && gap < FOE_AI.coverGap) return b;
    }
    return null;
  }

  // ── Guns ─────────────────────────────────────────────────────────────────

  private gun(): GunState { return this.guns[this.cur] ?? this.guns.find(g => g)!; }

  private equip(slot: number): void {
    const g = this.guns[slot];
    if (!g || slot === this.cur) return;
    const old = this.gun();
    if (old.reloadT > 0) old.reloadT = 0; // reload interrupted: still empty
    this.cur = slot;
    this.burstLeft = 0;
    this.fireT = Math.max(this.fireT, 0.2);
    if (g.ammo === 0) this.startReload(g);
  }

  private startReload(g: GunState): void { g.reloadT = gunStats(g.id).reload; playReload(); }

  private stepGun(dt: number, fire: boolean, fireJust: boolean): void {
    const g = this.gun(), st = gunStats(g.id);
    this.fireT -= dt;
    if (g.reloadT > 0) {
      g.reloadT -= dt;
      if (g.reloadT <= 0) { g.reloadT = 0; g.ammo = st.mag; }
      return;
    }
    if (this.throwT !== null) return;
    // Aim straight ahead, or at the nearest enemy in front within a small angle.
    this.aim = this.autoAim();
    this.hsFlash = Math.max(0, this.hsFlash - dt);
    if (this.aimTarget) this.hsT += dt;
    if (this.burstLeft > 0) {
      this.burstT -= dt;
      if (this.burstT <= 0) { this.shoot(g, st); this.burstLeft--; this.burstT = 0.065; }
      return;
    }
    // In cover, the first moment of holding fire is spent popping up.
    if (this.cover && this.crouchV > 0.5) return;
    const trigger = st.auto ? fire : fireJust;
    // t48: the minigun only fires once its barrels are spinning.
    if (st.spinUp) {
      this.spin = fire && g.ammo > 0 ? Math.min(1, this.spin + dt / st.spinUp) : Math.max(0, this.spin - dt / (st.spinUp * 1.5));
      if (this.spin < 1) return;
    }
    if (trigger && this.fireT <= 0 && g.ammo > 0) {
      this.fireT = st.fireInterval;
      this.shoot(g, st);
      this.burstLeft = st.burst - 1; this.burstT = 0.065;
    }
  }

  private autoAim(): number {
    const base = this.face === 1 ? 0 : Math.PI;
    const m = this.playerMuzzle(base);
    let best = Infinity, ang = base, target: Enemy | null = null;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.room !== this.room) continue;
      const dx = e.x - m.x;
      if (Math.sign(dx) !== this.face || Math.abs(dx) > GROUND.enemySight) continue;
      // Aim at the chest; if cover is in the way, aim over it at the head instead.
      let ty = e.st.melee ? e.y - 20 : e.y - (44 - e.crouch * 14);
      if (this.blocked(m.x, m.y, e.x, ty, this.room)) {
        const head = e.y - (this.foeH(e) - 10) * (1 - e.crouch * 0.33);
        if (this.blocked(m.x, m.y, e.x, head, this.room)) continue;
        ty = head;
      }
      const a = Math.atan2(ty - m.y, Math.abs(dx));
      if (Math.abs(a) > GROUND.autoAimAngle) continue;
      if (Math.abs(dx) < best) { best = Math.abs(dx); ang = this.face === 1 ? a : Math.PI - a; target = e; }
    }
    if (target !== this.aimTarget) { this.aimTarget = target; this.hsT = 0; }
    return ang;
  }

  /** t39: needle position on the headshot meter, 0…1 (sweeps across and back). */
  private hsNeedle(): number {
    const ph = (this.hsT / HEADSHOT.period) % 1;
    return ph < 0.5 ? ph * 2 : 2 - ph * 2;
  }

  private hsInZone(): boolean {
    return Math.abs(this.hsNeedle() - 0.5) <= HEADSHOT.zone / 2;
  }

  /** Head centre of an enemy in world space. */
  /** t49: hitbox height (dogs are low). */
  private foeH(e: Enemy): number { return e.st.melee ? 40 : 74 * e.look.scale; }

  private foeHead(e: Enemy): { x: number; y: number } {
    if (e.st.melee) return { x: e.x + e.face * 26, y: e.y - 30 };
    return rigHead(e.x, e.y, e.face, GROUND.soldierScale * e.look.scale, this.foePose(e, this.simT));
  }

  /** Is a crate, sandbag wall or barrel between these two points? */
  /**
   * Does cover, a floor or a wall block the line between two points in `room`? (t44: outdoors,
   * buildings never block, since everyone outside is in front of them; inside, the line must
   * stay within that building's walls and floors.)
   */
  private blocked(x0: number, y0: number, x1: number, y1: number, room = -1): boolean {
    if (this.boxes.some(b => (b.room ?? -1) === room && segRect(x0, y0, x1, y1, b.x, b.top, b.x + b.w, b.bottom) !== null)) return true;
    return room >= 0 && this.leavesRoom(x0, y0, x1, y1, room) !== null;
  }

  /** t44: fraction along the segment where it leaves building `room`'s walls / roof, or null. */
  private leavesRoom(x0: number, y0: number, x1: number, y1: number, room: number): number | null {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (this.insideBuilding(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, room) !== room) return Math.max(0, (i - 0.5) / n);
    }
    return null;
  }

  /** Is (x, y) inside a building's walls (under its roof or shell)? Returns its index or -1. */
  private insideBuilding(x: number, y: number, only?: number): number {
    if (only !== undefined && only >= 0) {
      const b = this.buildings[only];
      return x > b.x && x < b.x + b.w && y < b.floor + 6 && y > ceilAt(b, x) ? only : -1;
    }
    return this.buildings.findIndex(b => x > b.x && x < b.x + b.w && y < b.floor + 4 && y > ceilAt(b, x));
  }


  private playerMuzzle(a: number): { x: number; y: number } {
    const p = this.playerPose(this.simT);
    p.aim = a; p.recoil = 0;
    return rigMuzzle(this.px, this.py, this.face, GROUND.soldierScale, p);
  }

  private shoot(g: GunState, st: GunStats): void {
    if (g.ammo <= 0) return;
    g.ammo--;
    // Shots are loud: every enemy on screen hears it.
    // t37: soldiers inside a building don't hear it (or notice anything) until you come in.
    const here = this.room;
    if (!st.silent) for (const o of this.enemies) {
      if (o.hp <= 0 || o.aware || o.x < this.camX - 40 || o.x > this.camX + W + 40) continue;
      const room = o.room;
      if (room >= 0 && room !== here) continue;
      this.alertFoe(o, 0.25 + this.rng.next() * 0.3);
    }
    const m = this.playerMuzzle(this.aim);
    // t39: timed right, the shot goes to the locked-on enemy's head and can't miss him.
    let head: Enemy | undefined;
    let aimA = this.aim;
    const tgt = this.aimTarget;
    if (tgt && tgt.hp > 0 && st.splash === 0 && !st.flame && !st.gravity && this.hsInZone()) {
      const h = this.foeHead(tgt);
      if (!this.blocked(m.x, m.y, h.x, h.y, this.room)) { head = tgt; aimA = Math.atan2(h.y - m.y, h.x - m.x); this.hsFlash = 0.35; }
    }
    this.hsT = 0;
    for (let p = 0; p < st.pellets; p++) {
      const a = (head ? aimA : this.aim) + (head ? 0 : (this.rng.next() - 0.5) * 2 * st.spread);
      this.bullets.push({
        x: m.x, y: m.y, vx: Math.cos(a) * st.bulletSpeed, vy: Math.sin(a) * st.bulletSpeed, life: st.life,
        dmg: st.damage, enemy: false, gun: g.id, pierce: st.pierce, splash: st.splash, hit: new Set(),
        // The first sweep starts at the shooter's body, so an enemy right in front of the gun is hit too.
        ox: this.px, oy: m.y, head, room: this.room,
        grav: st.gravity, flame: st.flame, beam: st.beam ? { x: m.x, y: m.y } : undefined, freeze: st.freeze,
      });
    }
    this.recoilT = SOLDIER_ANIM.recoilTime * (st.flame ? 0.3 : 1);
    if (!st.flame && !st.silent) { this.flash = 0.06; this.fx.muzzleFlash(m.x, m.y, this.aim); }
    this.fx.glow(m.x, this.py, st.flame ? 70 : 48); // t47: the flash lights the ground
    const heavy = ['shotgun', 'rocket', 'sniper', 'revolver', 'gl', 'railgun', 'pumpkin'].includes(g.id);
    if (!settings.reducedFlashing && !st.flame && !st.silent) this.cameras.main.shake(45, heavy ? 0.003 : 0.0012);
    if (['pistol', 'smg', 'shotgun', 'rifle', 'burst', 'sniper', 'lmg', 'minigun'].includes(g.id)) this.ejectCasing(m.x, m.y, this.aim, this.face, g.id === 'sniper' || g.id === 'lmg' || g.id === 'shotgun' || g.id === 'minigun');
    playShot(g.id);
    if (g.ammo === 0) this.startReload(g);
  }

  // ── Side items (J) ───────────────────────────────────────────────────────

  private nextItem(): void {
    const order = this.itemOrder;
    if (order.length === 0) return;
    const i = order.indexOf(this.itemSel);
    for (let k = 1; k <= order.length; k++) {
      const n = order[(i + k) % order.length];
      if (this.items[n] > 0 || k === order.length) { this.itemSel = n; return; }
    }
  }

  /** Throw power for the current hold: grows from aimMinPower to 1 over aimFullTime. */
  private aimPower(): number {
    const f = Math.min(1, (this.aimT ?? 0) / ITEMS.aimFullTime);
    return ITEMS.aimMinPower + (1 - ITEMS.aimMinPower) * f;
  }

  /** Where and how fast a throw leaves the hand at this power. */
  private throwStart(pow: number): { x: number; y: number; vx: number; vy: number } {
    const p = this.playerPose(this.simT);
    p.throwT = 0.55;
    const h = rigHand(this.px, this.py, this.face, GROUND.soldierScale, p);
    return { x: h.x, y: h.y, vx: this.face * ITEMS.throwSpeed * pow + this.vx * 0.3, vy: -ITEMS.throwLift * (0.65 + 0.35 * pow) };
  }

  private stepItem(dt: number, press: boolean, held: boolean): void {
    if (this.throwT !== null) {
      this.throwT += dt / SOLDIER_ANIM.throwTime;
      if (!this.thrown && this.throwT >= 0.55) {
        this.thrown = true;
        const kind = this.itemSel as ThrowKind;
        const v = this.throwStart(this.throwPow);
        this.throwables.push({
          kind, enemy: false, ...v, rot: 0, resting: false, t: 0, room: this.room,
          fuse: this.fuseOf(kind),
        });
        if (this.items[this.itemSel] === 0) this.nextItem();
      }
      if (this.throwT >= 1) this.throwT = null;
      return;
    }
    // Aiming a throwable: hold J to see the arc and the red landing marker, release to throw.
    if (this.aimT !== null) {
      if (this.state !== 'live') { this.aimT = null; return; }
      if (held) { this.aimT += dt; return; }
      this.throwPow = this.aimPower();
      this.aimT = null;
      this.items[this.itemSel]--;
      this.itemCd = ITEMS.cooldown;
      this.throwT = 0; this.thrown = false;
      return;
    }
    if (!press || this.itemCd > 0 || this.state !== 'live' || this.itemOrder.length === 0) return;
    const kind = this.itemSel;
    if (this.items[kind] <= 0) { missionState.hudCue = 'NO ITEMS LEFT'; return; }
    if (kind === 'drone') {
      this.itemCd = ITEMS.cooldown;
      if (this.room >= 0) { missionState.hudCue = 'DRONES ONLY FLY OUTSIDE'; return; }
      this.items.drone--;
      this.drones.push({ x: this.px, y: this.py - 90, vx: 0, vy: -200, t: ITEMS.droneSecs, fireT: 1, face: this.face });
      missionState.hudCue = 'DRONE UP';
      if (this.items.drone === 0) this.nextItem();
      return;
    }
    if (kind === 'medkit') {
      this.itemCd = ITEMS.cooldown;
      if (this.hits >= this.maxHits) { missionState.hudCue = 'HEALTH FULL'; return; }
      this.items.medkit--;
      this.hits = Math.min(this.maxHits, this.hits + ITEMS.medkitHeal);
      gameUi.hull = this.hits;
      missionState.hudCue = '+HEALTH';
      playReload();
      if (this.items.medkit === 0) this.nextItem();
    } else {
      this.aimT = 0;
    }
  }

  /** One physics step for a thrown item (shared by the real throw and the aim preview).
   *  Returns true when a firebomb shatters (on its first touch). */
  private moveThrowable(t: Throwable, dt: number): boolean {
    if (t.resting) return false;
    t.vy += ITEMS.gravity * dt;
    t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vx * dt * 0.03;
    // t44: inside, a throw bounces off the walls and ceiling.
    if (t.room >= 0) {
      const bl = this.buildings[t.room];
      if (t.x < bl.x + 8 || t.x > bl.x + bl.w - 8) { t.x = Phaser.Math.Clamp(t.x, bl.x + 8, bl.x + bl.w - 8); t.vx *= -0.4; }
      const c = ceilAt(bl, t.x) + 8;
      if (t.y < c) { t.y = c; t.vy = Math.abs(t.vy) * 0.3; }
    }
    const box = this.boxes.find(b => (b.room ?? -1) === t.room && t.x > b.x && t.x < b.x + b.w && t.y > b.top && t.y < b.bottom);
    if (box) {
      if (t.kind === 'molotov') { t.y = Math.min(t.y, box.top); return true; }
      const fromSide = t.y - t.vy * dt > box.top + 4;
      if (fromSide) { t.vx *= -0.4; t.x = t.vx > 0 ? box.x + box.w + 2 : box.x - 2; }
      else { t.y = box.top; t.vy *= -0.35; t.vx *= 0.6; if (Math.abs(t.vy) < 60) { t.resting = true; t.vy = 0; } }
    }
    const gy = this.groundY(t.x);
    if (!t.resting && t.y >= gy) {
      t.y = gy;
      if (t.kind === 'molotov') return true;
      t.vy *= -0.35; t.vx *= 0.6;
      if (Math.abs(t.vy) < 60) { t.resting = true; t.vy = 0; }
    }
    return false;
  }

  /** Aim preview: the path a throw at this power will take and where it ends up. */
  private predictThrow(pow: number): { pts: { x: number; y: number }[]; end: { x: number; y: number } } {
    const v = this.throwStart(pow);
    const kind = this.itemSel as ThrowKind;
    const t: Throwable = { kind, enemy: false, ...v, rot: 0, resting: false, t: 0, fuse: 0, room: this.room };
    const fuse = this.fuseOf(kind);
    const pts: { x: number; y: number }[] = [];
    const dt = FIXED_DT;
    for (let i = 0; i < 240; i++) {
      const burst = this.moveThrowable(t, dt);
      if (i % 3 === 0) pts.push({ x: t.x, y: t.y });
      if (burst || t.resting || (kind !== 'molotov' && (i + 1) * dt >= fuse) || t.y > H + 100) break;
    }
    return { pts, end: { x: t.x, y: t.y } };
  }

  private stepThrowables(dt: number): void {
    for (const t of this.throwables) {
      t.t += dt;
      if (this.moveThrowable(t, dt)) { this.burst(t); continue; }
      if (t.kind === 'mine') { this.stepMine(t); continue; }
      if (t.kind === 'airstrike') {
        t.fuse -= dt;
        if (t.fuse <= 0) {
          t.fuse = -99;
          if (t.room >= 0) missionState.hudCue = 'NO SKY INDOORS';
          else { this.strikes.push({ x: t.x, t: ITEMS.strikeDelay, jetT: -1, dropped: 0 }); missionState.hudCue = 'AIRSTRIKE INBOUND'; }
        }
        continue;
      }
      if (t.kind === 'frag' || t.kind === 'smoke') {
        t.fuse -= dt;
        if (t.kind === 'frag' && !t.resting && this.rng.chance(0.3)) this.fx.smokePuff(t.x, t.y - 8, 2);
        if (t.fuse <= 0) {
          t.fuse = -99;
          if (t.kind === 'smoke') {
            this.smokes.push({ x: t.x, y: t.y, t: ITEMS.smokeSecs, seed: this.rng.nextInt(1000) });
            playExplosion(12);
          } else {
            this.blast(t.x, t.y - 10, ITEMS.fragRadius, t.enemy ? 0 : ITEMS.fragDamage, ITEMS.fragPlayerHits, t.room);
          }
        }
      }
    }
    this.throwables = this.throwables.filter(t => t.fuse > -50 && t.y < H + 200);
    for (const sm of this.smokes) sm.t -= dt;
    this.smokes = this.smokes.filter(sm => sm.t > 0);
    for (const sc of this.scorches) sc.t -= dt;
    this.scorches = this.scorches.filter(sc => sc.t > 0);

    // Fire patches burn enemies standing in them (who run out of them).
    for (const f of this.fires) {
      f.t -= dt; f.tick -= dt;
      const tick = f.tick <= 0;
      if (tick) f.tick = ITEMS.burnTick;
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.room !== f.room || Math.abs(e.x - f.x) > f.w / 2) continue;
        if (tick) { this.cause = 'fire'; this.damageEnemy(e, ITEMS.burnDamage, f.x, false); this.cause = 'gun'; }
        if (e.hp > 0 && e.state !== 'flee') this.flee(e, f.x);
      }
      if (tick && this.rng.chance(0.5)) this.fx.smokePuff(f.x + (this.rng.next() - 0.5) * f.w, this.groundY(f.x) - 30, 10);
    }
    this.fires = this.fires.filter(f => f.t > 0);
    this.stepDrones(dt);
    this.stepStrikes(dt);
    this.stepTreats(dt);
  }

  /** t54: treats bounce down, then wait to be walked over: +5 credits and a seasonal stat each. */
  private stepTreats(dt: number): void {
    for (const t of this.treats) {
      t.t += dt;
      if (!t.rest) {
        t.vy += 1500 * dt; t.x += t.vx * dt; t.y += t.vy * dt;
        const gy = t.room >= 0 ? this.buildings[t.room].floor : this.groundY(t.x);
        if (t.y >= gy) { t.y = gy; if (Math.abs(t.vy) < 120) { t.rest = true; t.vy = 0; } else { t.vy *= -0.35; t.vx *= 0.5; } }
      }
      if (this.state === 'live' && this.room === t.room && Math.abs(this.px - t.x) < 36 && Math.abs(this.py - t.y) < 60 && t.t > 0.3) {
        t.t = -1;
        addCredits(5);
        recordStat(this.season === 'halloween' ? 'treats' : 'gifts');
        missionState.hudCue = this.season === 'halloween' ? '+1 CANDY · +5 CREDITS' : '+1 PRESENT · +5 CREDITS';
        this.fx.sparks(t.x, t.y - 10, 1, 8);
        playUiChime();
      }
    }
    this.treats = this.treats.filter(t => t.t >= 0 && t.t < 40);
  }

  private fuseOf(kind: ThrowKind): number {
    return kind === 'smoke' ? ITEMS.smokeFuse : kind === 'airstrike' ? ITEMS.strikeFuse : kind === 'mine' ? 99 : ITEMS.fragFuse;
  }

  /** t50: a resting landmine arms, then goes off under the first enemy that reaches it. */
  private stepMine(t: Throwable): void {
    if (!t.resting || t.t < ITEMS.mineArm) return;
    const e = this.enemies.find(o => o.hp > 0 && o.room === t.room && Math.abs(o.x - t.x) < ITEMS.mineReach && Math.abs(o.y - t.y) < 40);
    if (!e) return;
    t.fuse = -99;
    this.blast(t.x, t.y - 10, ITEMS.mineRadius, ITEMS.mineDamage, 0, t.room, 'mine');
  }

  /** t50: drones climb, then hover off the shoulder of the nearest enemy outdoors and shoot down at him. */
  private stepDrones(dt: number): void {
    for (const d of this.drones) {
      d.t -= dt;
      let tx = this.px - this.face * 60, ty = this.py - ITEMS.droneHover - 40;
      let target: Enemy | null = null, best: number = ITEMS.droneRange;
      if (d.t > 0) for (const e of this.enemies) {
        if (e.hp <= 0 || e.room >= 0) continue;
        const dd = Math.abs(e.x - d.x);
        if (dd < best) { best = dd; target = e; }
      }
      if (d.t <= 0) { tx = d.x + d.face * 400; ty = -200; }
      else if (target) { const side = this.px < target.x ? -1 : 1; tx = target.x + side * 140; ty = target.y - ITEMS.droneHover; }
      const k = 1 - Math.exp(-2.2 * dt);
      d.vx += ((tx - d.x) * 2.4 - d.vx) * k; d.vy += ((ty - d.y) * 2.4 - d.vy) * k;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (Math.abs(d.vx) > 20) d.face = d.vx > 0 ? 1 : -1;
      d.fireT -= dt;
      if (target && d.t > 0 && d.fireT <= 0 && Math.abs(target.x - d.x) < 360) {
        d.fireT = ITEMS.droneFire;
        const tyy = target.y - this.foeH(target) * 0.5, a = Math.atan2(tyy - d.y, target.x - d.x), sp = 1400;
        this.bullets.push({ x: d.x, y: d.y + 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, dmg: ITEMS.droneDamage, enemy: false, gun: 'smg',
          pierce: false, splash: 0, hit: new Set(), ox: d.x, oy: d.y + 8, room: -1, drone: true });
        this.fx.muzzleFlash(d.x, d.y + 8, a);
        playShot('smg');
      }
    }
    this.drones = this.drones.filter(d => d.y > -180);
  }

  /** t50: after the wait a jet sweeps in from behind the marker and drops a stick of bombs across it. */
  private stepStrikes(dt: number): void {
    for (const s of this.strikes) {
      if (s.t > 0) {
        s.t -= dt;
        if (this.rng.chance(0.35)) this.fx.smokePuff(s.x + (this.rng.next() - 0.5) * 10, this.groundY(s.x) - 10, 6);
        if (s.t <= 0) s.jetT = 0;
        continue;
      }
      s.jetT += dt;
      const jx = this.strikeJetX(s);
      const first = s.x - ((ITEMS.strikeBombs - 1) / 2) * ITEMS.strikeSpacing - 260;
      while (s.dropped < ITEMS.strikeBombs && jx >= first + s.dropped * ITEMS.strikeSpacing) {
        this.bombs.push({ x: jx, y: 150, vx: 520, vy: 60 });
        s.dropped++;
      }
    }
    this.strikes = this.strikes.filter(s => s.t > 0 || this.strikeJetX(s) < s.x + 1600);
    for (const b of this.bombs) {
      b.vy += 900 * dt; b.vx *= Math.exp(-0.5 * dt);
      b.x += b.vx * dt; b.y += b.vy * dt;
      const gy = this.groundY(b.x);
      if (b.y >= gy) { b.y = 9999; this.blast(b.x, gy - 10, ITEMS.strikeRadius, ITEMS.strikeDamage, 0, -1, 'strike'); }
    }
    this.bombs = this.bombs.filter(b => b.y < 9000);
  }

  private strikeJetX(s: Strike): number { return s.x - 1300 + s.jetT * 1300; }

  /** A firebomb shatters into a fire patch on the ground. */
  private burst(t: Throwable): void {
    t.fuse = -99;
    this.fires.push({ x: t.x, w: ITEMS.burnWidth, t: ITEMS.burnSecs, tick: 0, room: t.room });
    playExplosion(25);
  }

  /** Does a smoke cloud sit between these two points? (Enemies can't see or aim through it.) */
  private smokeBetween(x0: number, y0: number, x1: number, y1: number): boolean {
    const r = ITEMS.smokeRadius;
    for (const sm of this.smokes) {
      if (sm.t < 0.4) continue;
      const cy = sm.y - r * 0.45;
      if (segRect(x0, y0, x1, y1, sm.x - r * 0.8, cy - r * 0.6, sm.x + r * 0.8, sm.y + 10) !== null) return true;
      if (Math.abs(x0 - sm.x) < r * 0.8 && y0 > cy - r * 0.6) return true; // standing inside it
    }
    return false;
  }

  /** Grenade blast: damages enemies (player grenades only) and the player inside it, throws
   *  bodies, and leaves a scorch mark. */
  private blast(x: number, y: number, r: number, enemyDmg: number, playerHits: number, room = -1, cause: 'blast' | 'mine' | 'strike' = 'blast'): void {
    const was = this.cause; this.cause = cause; this.blastKills = 0;
    this.blastBody(x, y, r, enemyDmg, playerHits, room);
    setAtLeast('blastMulti', this.blastKills);
    this.cause = was;
  }

  private blastBody(x: number, y: number, r: number, enemyDmg: number, playerHits: number, room: number): void {
    this.fx.explosion(x, y, r * 0.45, 14, true, true);
    this.fx.glow(x, this.groundY(x), r * 0.9, 0.4);
    this.scorches.push({ x, w: r * 0.9, t: GROUND.scorchSecs });
    playExplosion(50);
    if (!settings.reducedFlashing) this.cameras.main.shake(160, 0.006);
    const throwBody = (bx: number, by: number) => {
      const dx = bx - x, dy = by - y, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / (r * 1.3));
      return { vx: (dx / d) * GROUND.blastThrow * f, vy: -GROUND.blastThrow * (0.5 + 0.5 * f) * f };
    };
    for (const e of this.enemies) {
      if (e.room !== room) continue;
      if (e.hp > 0) {
        if (enemyDmg > 0 && Math.hypot(e.x - x, e.y - 35 - y) < r) {
          this.damageEnemy(e, enemyDmg, x, true, throwBody(e.x, e.y - 35));
        }
      } else if (e.rag && Math.hypot(e.x - x, e.y - y) < r * 1.3) {
        const v = throwBody(e.rag.center().x, e.rag.center().y);
        e.rag.push(v.vx * 0.6, v.vy * 0.6, FIXED_DT);
      }
    }
    if (playerHits > 0 && this.state === 'live' && this.room === room && Math.hypot(this.px - x, this.py - this.height() / 2 - y) < r * 0.75) {
      this.hitPlayer(playerHits);
      if (this.playerRag) { const v = throwBody(this.px, this.py - 30); this.playerRag.push(v.vx, v.vy, FIXED_DT); }
    }
  }

  /** What ragdolls collide with. */
  private ragWorld(): RagdollWorld {
    return { gravity: ITEMS.gravity, ground: (x) => this.groundY(x), boxes: this.boxes };
  }

  /** A spent casing pops out of the ejection port (behind the muzzle), up and back. */
  private ejectCasing(mx: number, my: number, aim: number, face: 1 | -1, big: boolean): void {
    const back = 34;
    this.casings.push({
      x: mx - Math.cos(aim) * back, y: my - Math.sin(aim) * back - 4,
      vx: -face * (90 + this.rng.next() * 90), vy: -220 - this.rng.next() * 140,
      rot: this.rng.next() * 6, vr: (this.rng.next() - 0.5) * 40, t: 0, bounced: false, big,
    });
    if (this.casings.length > 80) this.casings.shift();
  }

  private stepCasings(dt: number): void {
    for (const c of this.casings) {
      c.t += dt;
      c.vy += GROUND.gravity * 0.8 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      const gy = this.supportY(c.x, c.y - 6);
      if (c.y >= gy) {
        c.y = gy;
        if (!c.bounced && c.vy > 120) { c.vy *= -0.35; c.vx *= 0.5; c.vr *= 0.5; c.bounced = true; }
        else { c.vy = 0; c.vx *= 0.8; c.vr = 0; }
      }
    }
    this.casings = this.casings.filter(c => c.t < 3);
  }

  private stepDrops(dt: number): void {
    for (const d of this.drops) {
      d.t += dt;
      if (d.rest) continue;
      d.vy += ITEMS.gravity * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt;
      const gy = this.groundY(d.x) - 4;
      if (d.y >= gy) {
        d.y = gy; d.vy *= -0.3; d.vx *= 0.5; d.vr *= 0.4;
        if (Math.abs(d.vy) < 50) { d.rest = true; d.rot = Math.atan(this.slopeAt(d.x)) + (d.face === 1 ? 0 : Math.PI); }
      }
    }
    this.drops = this.drops.filter(d => d.t < 7);
  }

  // ── Enemies ──────────────────────────────────────────────────────────────

  private stepEnemies(dt: number): void {
    const rate = TUNING[missionState.difficulty].enemyFireRate;
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.hp <= 0) { e.deadT += dt; e.rag?.step(dt, this.ragWorld()); continue; }
      this.stepFoe(e, dt, rate);
    }
  }

  /** Can be seen, shot and hit (not while lying kicked down: only the kicker's shot lands then). */
  /** Which space a point is in: a building's index, or -1 outside. */
  private spaceOf(x: number): number {
    return this.buildings.findIndex(b => x > b.x && x < b.x + b.w);
  }

  private playerOk(): boolean { return this.state === 'live' || this.state === 'chute'; }

  private playerCenterY(): number { return this.py - this.height() * 0.55; }

  private alertFoe(e: Enemy, delay: number = FOE_AI.alertTime): void {
    if (e.aware || e.hp <= 0) return;
    e.aware = true;
    e.sus = 1;
    if (e.activity) e.activity = null;
    e.alertT = delay;
    e.state = 'alert';
    e.vx = 0;
    // t60: a human reaction: the first shot comes a moment after he spots you, not instantly.
    e.fireT = Math.max(e.fireT, FOE_AI.reactMin + this.rng.next() * (FOE_AI.reactMax - FOE_AI.reactMin));
  }

  private flee(e: Enemy, fromX: number): void {
    if (!e.aware) this.alertFoe(e, 0.15);
    e.state = 'flee';
    e.walkDir = e.x >= fromX ? 1 : -1;
    e.stateT = 0.9;
    e.burstLeft = 0;
    e.coverBox = null;
  }

  /** Cover for a foe: the far side of a crate / sandbag wall from the player, close by. */
  private pickCover(e: Enemy): Box | null {
    const side = this.px < e.x ? -1 : 1;
    let best: Box | null = null, bd = 380;
    for (const b of this.boxes) {
      if (b.bottom - b.top < 48 || b.bottom < this.groundY(b.x + b.w / 2) - 8) continue; // short or stacked
      if (side < 0 ? this.px > b.x : this.px < b.x + b.w) continue; // must be between us
      const gx = this.coverSpot(b, side);
      if (this.boxes.some(o => o !== b && gx + FOE_HALF_W > o.x && gx - FOE_HALF_W < o.x + o.w)) continue;
      if (this.enemies.some(o => o !== e && o.hp > 0 && (o.coverBox === b || Math.abs(o.x - gx) < FOE_AI.personalSpace))) continue; // taken
      const d = Math.abs(gx - e.x);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  private coverSpot(b: Box, playerSide: number): number {
    return playerSide < 0 ? b.x + b.w + FOE_HALF_W + 6 : b.x - FOE_HALF_W - 6;
  }

  private stepFoe(e: Enemy, dt: number, rate: number): void {
    if (e.frozenT && e.frozenT > 0) { e.frozenT -= dt; dt *= 0.3; }
    const st = e.st;
    e.flinchT = Math.max(0, e.flinchT - dt);
    e.recoilT = Math.max(0, e.recoilT - dt);
    e.alertT = Math.max(0, e.alertT - dt);
    e.kickCd = Math.max(0, e.kickCd - dt);
    e.kickT = Math.max(0, e.kickT - dt);
    const dx = this.px - e.x, adx = Math.abs(dx);
    let want = 0, crouch = 0;

    // Run from a live grenade nearby.
    if (e.state !== 'flee') {
      const nade = this.throwables.find(t => t.kind === 'frag' && !t.enemy && Math.abs(t.x - e.x) < FOE_AI.fleeRadius);
      if (nade) this.flee(e, nade.x);
    }

    if (!e.aware) {
      // Stealth: he only sees what's in front of him, not as far if you crouch, and only in the
      // same space (inside the same building, or both outside). Watching you fills his meter.
      const low = this.crouchV > 0.5;
      const same = e.room === this.room;
      const range = low ? STEALTH.crouchSight : Math.max(st.range, GROUND.enemySight);
      const sees = this.playerOk() && same && adx < range && Math.sign(dx) === e.face &&
        !this.smokeBetween(e.x, e.y - 50, this.px, this.playerCenterY()) &&
        !this.blocked(e.x, e.y - 64, this.px, this.playerCenterY(), e.room); // sandbags hide a crouched player; floors block sight
      // Teammates and aliens are seen too (aliens are hard to miss).
      const seesAlly = this.allies.some(a => a.hp > 0 && a.room === e.room &&
        Math.sign(a.x - e.x) === e.face && Math.abs(a.x - e.x) < GROUND.enemySight * (a.kind === 'alien' ? 1.2 : 0.8) &&
        !this.blocked(e.x, e.y - 64, a.x, a.y - 30, e.room));
      if (sees) e.sus += dt * (1 + 1.5 * Math.max(0, 1 - adx / range)) / (low ? STEALTH.noticeCrouch : STEALTH.noticeStand);
      else if (seesAlly) e.sus += dt / STEALTH.noticeStand;
      else e.sus = Math.max(0, e.sus - dt * STEALTH.forget);
      if (e.sus >= 1 || (this.playerOk() && same && adx < STEALTH.feelRange && Math.abs(this.py - e.y) < 60)) {
        this.alertFoe(e);
        // t60: he shouts; nearby troops react fast, farther ones a little later.
        for (const o of this.enemies) {
          const d = Math.abs(o.x - e.x);
          if (o !== e && d < FOE_AI.shoutRange && o.room === e.room) this.alertFoe(o, FOE_AI.alertTime + 0.25 + d / 900);
        }
      }
    }

    if (!e.aware) {
      // Patrol a short stretch of open ground, stop, glance around.
      e.stateT -= dt;
      if (e.state === 'patrol') {
        want = e.walkDir * GROUND.enemyWalk;
        e.face = e.walkDir;
        if ((e.walkDir > 0 && e.x >= e.hi) || (e.walkDir < 0 && e.x <= e.lo) || e.stateT <= 0) {
          e.state = 'idle'; e.stateT = 1 + this.rng.next() * 1.8;
        }
      } else {
        e.lookT -= dt;
        if (e.lookT <= 0 && !e.activity) { e.face = e.face === 1 ? -1 : 1; e.lookT = FOE_AI.lookMin + this.rng.next() * (FOE_AI.lookMax - FOE_AI.lookMin); }
        if (e.stateT <= 0 && e.hi - e.lo > 30) {
          e.state = 'patrol'; e.stateT = 2.5;
          e.walkDir = e.x > (e.lo + e.hi) / 2 ? -1 : 1;
        }
      }
    } else {
      // Fight the nearest target: you, a teammate, or (preferably) an alien.
      const tg = this.foeTarget(e);
      const tdx = tg.x - e.x, tadx = Math.abs(tdx);
      const face: 1 | -1 = tdx > 0 ? 1 : -1;
      if (!e.armed) {
        // Run to the rack and grab the gun.
        const d = e.rackX - e.x;
        if (Math.abs(d) > 6) { want = Math.sign(d) * st.moveSpeed; e.face = want > 0 ? 1 : -1; }
        else {
          e.face = face; crouch = 0.6;
          e.pickT += dt;
          if (e.pickT >= BUILDINGS.pickupTime) { e.armed = true; e.activity = null; e.state = 'fight'; e.stateT = 0.4; playReload(); }
        }
      } else switch (e.state) {
        case 'alert':
          e.face = face;
          if (e.alertT <= 0) this.decide(e);
          break;
        case 'move':
          want = Math.sign(e.goal - e.x) * st.moveSpeed;
          e.face = want > 0 ? 1 : -1;
          if (Math.abs(e.goal - e.x) < 8) { e.vx = 0; e.state = e.coverBox ? 'cover' : 'fight'; e.stateT = this.duckTime(); }
          break;
        case 'cover':
          e.face = face; crouch = 1;
          e.stateT -= dt;
          if (e.post && dx > 0) { this.decide(e); break; } // you got past his wall
          if (e.stateT <= 0) { e.state = 'peek'; e.stateT = FOE_AI.peekTime; }
          break;
        case 'peek':
          e.face = face;
          e.stateT -= dt;
          if (e.stateT <= 0 && e.burstLeft === 0) { e.state = 'cover'; e.stateT = this.duckTime(); }
          break;
        case 'fight':
          e.face = face;
          crouch = e.kneel ? 1 : 0;
          // t60: you've been behind the same cover a while: rushers push up to it, grenadiers get ready.
          if (this.coverT > FOE_AI.campTime && tg.ally === null && this.cover && this.cover.room === undefined && e.room < 0) {
            if (st.style === 'rush' && !st.melee) {
              const c = this.cover, edge = e.x > c.x + c.w / 2 ? c.x + c.w + FOE_HALF_W + 10 : c.x - FOE_HALF_W - 10;
              if (Math.abs(edge - e.x) > 20) { e.goal = edge; e.state = 'move'; e.coverBox = null; }
            }
            if (st.throwInterval > 0) e.throwCd = Math.min(e.throwCd, 0.4);
          }
          e.stateT -= dt;
          if (e.stateT <= 0) { e.kneel = st.style !== 'rush' && this.rng.chance(0.5); e.stateT = 1.5 + this.rng.next() * 2; }
          if (st.style === 'rush' && tadx > (st.melee ? GROUND.playerHalfW + FOE_HALF_W + 4 : FOE_AI.rushStop + 30)) want = face * st.moveSpeed;
          break;
        case 'reload':
          e.face = face;
          crouch = e.coverBox || e.kneel ? 1 : 0;
          e.stateT -= dt;
          if (e.stateT <= 0) { e.bursts = 0; e.state = e.coverBox ? 'cover' : 'fight'; e.stateT = 0.3; }
          break;
        case 'throw':
          e.face = face;
          e.throwT += dt / 0.55;
          if (!e.thrown && e.throwT >= 0.55) { e.thrown = true; this.foeThrow(e); }
          if (e.throwT >= 1) { e.state = e.coverBox ? 'cover' : 'fight'; e.stateT = 0.6; }
          break;
        case 'flee':
          want = e.walkDir * st.moveSpeed * 1.3;
          e.face = e.walkDir;
          e.stateT -= dt;
          if (e.stateT <= 0) this.decide(e);
          break;
        default:
          this.decide(e);
      }

      // t49: dogs bite whoever they reach.
      if (st.melee) {
        e.fireT -= dt * rate;
        e.recoilT = Math.max(0, e.recoilT - dt);
        const reach = GROUND.playerHalfW + FOE_HALF_W + 22;
        if (e.state === 'fight' && e.fireT <= 0 && tadx < reach && Math.abs(tg.y - e.y) < 60 && (tg.ally ? tg.ally.room : this.room) === e.room && (tg.ally !== null || this.playerOk())) {
          e.fireT = st.fireInterval; e.recoilT = 0.25;
          if (tg.ally) this.damageAlly(tg.ally, st.damage, e.x); else this.hitPlayer(st.damage);
          playBark();
        }
      }
      // Shooting: only standing up out of cover, or in the open.
      const canShoot = !st.melee && e.armed && (e.state === 'peek' || e.state === 'fight') &&
        e.flinchT <= 0 && (tg.ally !== null || this.playerOk()) && tadx < st.range &&
        (tg.ally ? tg.ally.room : this.room) === e.room && // t44: only in the same space
        (!this.blocked(e.x, e.y - 50, tg.x, tg.y, e.room) || this.suppressing(e, tg.ally)) && // not through a floor or wall
        !this.smokeBetween(e.x, e.y - 50, tg.x, tg.y);
      if (canShoot) {
        if (e.burstLeft > 0) {
          e.burstT -= dt;
          if (e.burstT <= 0) {
            if (this.suppressing(e, tg.ally) && this.cover) this.foeShoot(e, this.cover.x + this.cover.w / 2, this.cover.top - 6 - this.rng.next() * 10);
            else this.foeShoot(e, tg.x, tg.y);
            e.burstLeft--; e.burstT = st.burstGap;
            if (e.burstLeft === 0 && ++e.bursts >= FOE_AI.burstsPerReload) { e.state = 'reload'; e.stateT = FOE_AI.reloadTime; playReload(); }
          }
        } else {
          e.fireT -= dt * rate;
          e.throwCd -= dt * rate;
          if (st.throwInterval > 0 && e.throwCd <= 0 && adx > 160 && tg.ally === null) {
            e.throwCd = st.throwInterval * (0.85 + this.rng.next() * 0.3);
            e.state = 'throw'; e.throwT = 0; e.thrown = false;
          } else if (e.fireT <= 0) {
            e.fireT = st.fireInterval * (0.85 + this.rng.next() * 0.3);
            e.burstLeft = st.burst; e.burstT = 0;
          }
        }
      } else if (e.state !== 'peek' && e.state !== 'fight' || !e.armed) {
        e.burstLeft = 0;
      }
    }

    // Movement on open ground only: cover stops them (they never climb on it).
    e.vx += (want - e.vx) * (1 - Math.exp(-10 * dt));
    let nx = e.x + e.vx * dt;
    for (const b of this.boxes) {
      if (b.kind === 'slab' || (b.room ?? -1) !== e.room) continue;
      if (nx + FOE_HALF_W > b.x && nx - FOE_HALF_W < b.x + b.w) {
        nx = e.x <= b.x + b.w / 2 ? b.x - FOE_HALF_W : b.x + b.w + FOE_HALF_W;
        e.vx = 0;
        if (e.state === 'move' || e.state === 'flee') { e.state = 'fight'; e.coverBox = null; e.stateT = 1; }
        else if (e.state === 'patrol') { e.state = 'idle'; e.stateT = 1; }
      }
    }
    // Never overlap: keep at least personalSpace from other troops and from the player. Moving
    // toward someone stops at that distance; if already too close, step apart.
    for (const o of this.enemies) {
      if (o === e || o.hp <= 0 || o.room !== e.room || e.st.melee || o.st.melee) continue; // t49: dogs run between legs
      const space = FOE_AI.personalSpace;
      const d = nx - o.x;
      if (Math.abs(d) >= space) continue;
      const side = Math.sign(d || (e.home - o.home) || 1);
      const was = Math.abs(e.x - o.x);
      nx = was >= space ? o.x + side * space : e.x + side * Math.min(120 * dt, space - was);
      if (e.state === 'move' && Math.abs(e.goal - o.x) < space) { e.state = 'fight'; e.coverBox = null; e.stateT = 1; }
    }
    // The player is solid: a soldier never walks into you (and you can't push him either).
    const touch = GROUND.playerHalfW + FOE_HALF_W;
    if (this.state !== 'down' && this.room === e.room && Math.abs(this.py - e.y) < 40 && Math.abs(nx - this.px) < touch && Math.abs(nx - this.px) < Math.abs(e.x - this.px)) {
      nx = e.x;
    }
    for (const b of this.boxes) if (b.kind !== 'slab' && (b.room ?? -1) === e.room && nx + FOE_HALF_W > b.x && nx - FOE_HALF_W < b.x + b.w) nx = e.x;
    if (e.upper) nx = Phaser.Math.Clamp(nx, e.upper.x + 24, e.upper.x + e.upper.w - 24); // stays upstairs
    if (e.room >= 0) { const bl = this.buildings[e.room]; nx = Phaser.Math.Clamp(nx, bl.x + BUILDINGS.wallPad, bl.x + bl.w - BUILDINGS.wallPad); } // t44: walls
    e.x = Phaser.Math.Clamp(nx, 40, this.bunkerX - 40);
    e.y = e.upper ? e.upper.top : this.groundY(e.x);
    e.motion ??= new Motion();
    e.motion.step(dt, e.vx, e.face, e.aware ? e.aim : (e.face === 1 ? 0.15 : Math.PI - 0.15), true);
    { const w0 = e.walk; e.walk += walkAdvance(Math.abs(e.vx), dt, GROUND.soldierScale * e.look.scale, e.move, e.crouch); this.footDust(e.x, e.y, w0, e.walk, Math.abs(e.vx)); }
    e.move += (Math.min(1, Math.abs(e.vx) / 200) - e.move) * (1 - Math.exp(-10 * dt));
    e.crouch += (crouch - e.crouch) * (1 - Math.exp(-10 * dt));
  }

  private duckTime(): number { return FOE_AI.coverDuckMin + this.rng.next() * (FOE_AI.coverDuckMax - FOE_AI.coverDuckMin); }

  /** Next move after spotting the player or finishing a run. */
  private decide(e: Enemy): void {
    e.coverBox = null;
    if (e.post) {
      // Back to the post if he left it (a grenade); behind the wall while you're in front of it.
      const spot = e.post.x + e.post.w + FOE_HALF_W + 8;
      if (Math.abs(e.x - spot) > 10) { e.coverBox = e.post; e.goal = spot; e.state = 'move'; return; }
      if (this.px < e.post.x) { e.coverBox = e.post; e.state = 'cover'; e.stateT = this.duckTime(); return; }
    }
    if (e.st.style === 'cover') {
      const b = this.pickCover(e);
      if (b) {
        e.coverBox = b;
        e.goal = this.coverSpot(b, this.px < e.x ? -1 : 1);
        e.state = 'move';
        return;
      }
    }
    e.state = 'fight';
    e.kneel = e.st.style !== 'rush' && this.rng.chance(0.5);
    e.stateT = 1 + this.rng.next() * 2;
  }

  private foePose(e: Enemy, time: number): SoldierPose {
    const p = basePose(e.st.gun, e.aware ? e.aim : (e.face === 1 ? 0.15 : Math.PI - 0.15), time);
    p.walk = e.walk; p.move = e.move; p.crouch = e.crouch;
    p.recoil = e.recoilT / SOLDIER_ANIM.recoilTime;
    p.flinch = e.flinchT / FOE_AI.flinchTime;
    p.relaxed = !e.aware || e.state === 'alert' || e.state === 'flee' || e.state === 'move';
    p.reload = e.state === 'reload' ? 1 - e.stateT / FOE_AI.reloadTime : null;
    p.throwT = e.state === 'throw' ? Math.min(1, e.throwT) : null;
    p.flash = e.flash > 0;
    p.slope = this.slopeAt(e.x);
    p.pack = e.look.pack;
    p.gunTint = FOE_GUN;
    p.kick = e.kickT > 0 ? 1 - e.kickT / KICK_ANIM : 0;
    p.armed = e.armed;
    p.activity = e.armed ? null : e.activity;
    if (e.activity === 'sit' && !e.aware) p.crouch = 0.85;
    if (!e.armed) p.relaxed = false;
    if (e.hp > 0) { e.motion?.apply(p); p.flinch *= 0.4; }
    if (e.hp <= 0) {
      p.dead = e.deadT / 0.4; p.deadDir = e.deadDir; p.move = 0; p.relaxed = true; p.flinch = 0;
      p.alpha = e.deadT > 3 ? Math.max(0, 1 - (e.deadT - 3)) : 1;
    }
    return p;
  }

  /** t60: pinning you down: you're hiding behind cover he can see, so he fires at its top edge
   *  (sandbags spark, you're kept down) instead of holding fire. */
  private suppressing(e: Enemy, ally: Ally | null): boolean {
    if (ally !== null || !this.cover || this.room !== e.room || e.st.style !== 'cover') return false; // t63: riflemen and grenadiers only
    const c = this.cover;
    return Math.abs(e.x - c.x) < e.st.range && !this.blocked(e.x, e.y - 50, c.x + c.w / 2, c.top - 8, e.room);
  }

  private foeShoot(e: Enemy, tx = this.px, ty = this.playerCenterY()): void {
    const st = e.st, k = GROUND.soldierScale * e.look.scale;
    const pose = this.foePose(e, this.simT);
    pose.recoil = 0;
    pose.aim = Math.atan2(ty - (e.y - 46), tx - e.x);
    const m0 = rigMuzzle(e.x, e.y, e.face, k, pose);
    e.aim = Math.atan2(ty - m0.y, tx - m0.x);
    pose.aim = e.aim;
    const m = rigMuzzle(e.x, e.y, e.face, k, pose);
    for (let i = 0; i < st.pellets; i++) this.foeBullet(e, m.x, m.y, st.spread, st.bulletSpeed, st.damage);
    e.recoilT = SOLDIER_ANIM.recoilTime;
    if (Math.abs(m.x - this.px) < W) { playShot(st.gun); this.ejectCasing(m.x, m.y, e.aim, e.face, st.gun === 'lmg' || st.gun === 'shotgun'); }
  }

  private foeBullet(e: Enemy, x: number, y: number, spread: number, speed: number, dmg: number): void {
    // t60: harder to hit you while you're sprinting, a little easier while you stand still.
    const run = Math.min(1, Math.abs(this.vx) / GROUND.walkSpeed);
    spread *= 1 + run * 0.9; // t63: never tighter than before
    const a = e.aim + (this.rng.next() - 0.5) * 2 * spread;
    this.bullets.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 2.2,
      dmg, enemy: true, gun: null, pierce: false, splash: 0, hit: new Set(), ox: x, oy: y, room: e.room,
      bolt: e.creature ? { color: creatureBolt(e.creature), orb: isCaster(e.creature) } : undefined,
    });
    e.flash = 0.07;
    this.fx.glow(x, e.y, 40);
  }

  /** Grenadier lob: a ballistic arc landing at the player's feet. */
  private foeThrow(e: Enemy): void {
    const h = rigHand(e.x, e.y, e.face, GROUND.soldierScale * e.look.scale, this.foePose(e, this.simT));
    const T = ITEMS.foeThrowTime, g = ITEMS.gravity;
    const tx = this.px + this.vx * 0.4, ty = this.py - 6;
    this.throwables.push({
      kind: 'frag', enemy: true, x: h.x, y: h.y,
      vx: (tx - h.x) / T, vy: (ty - h.y - 0.5 * g * T * T) / T,
      rot: 0, fuse: T + 0.6, resting: false, t: 0, room: e.room,
    });
  }

  private damageEnemy(e: Enemy, dmg: number, fromX: number, knock = true, fling?: { vx: number; vy: number }): void {
    if (e.hp <= 0) return;
    e.hp -= dmg; e.hitT = 0.12;
    e.motion?.hitKick(Math.min(2, 0.8 + dmg * 0.15));
    // t60: badly hurt, a soldier who isn't a charger breaks off and falls back to cover.
    if (e.hp > 0 && e.hp < e.maxHp * 0.4 && e.aware && e.armed && e.st.style !== 'rush' && !e.coverBox && !e.post && e.state === 'fight' && this.rng.chance(0.6)) this.decide(e);
    e.flinchT = FOE_AI.flinchTime;
    const push = e.x >= fromX ? 1 : -1;
    if (knock) e.vx += push * FOE_AI.knockback;
    if (!e.aware) this.alertFoe(e, 0.2);
    if (e.hp > 0) return;
    if (e.st.melee) {
      // t49: a dog drops where it is (no ragdoll, no gun).
      e.state = 'dead'; e.deadT = 0; e.vx = 0; e.deadDir = push === e.face ? 1 : -1;
      this.killStats(e);
      const pts = missionState.addKill(GROUND.scoreKill);
      missionState.hudCue = `+${pts}`;
      return;
    }
    // Goes limp: a ragdoll from the last live pose, thrown by the shot or the blast.
    // t75: a ghost gets no ragdoll; it rises and fades away (drawn in drawEnemy).
    const k = GROUND.soldierScale * e.look.scale;
    const live = this.foePose(e, this.simT);
    live.dead = null; live.alpha = 1; live.flinch = 0;
    const v = fling ?? { vx: push * GROUND.shotThrow, vy: -GROUND.shotThrow * 0.35 };
    if (e.creature !== 'ghost') e.rag = new Ragdoll(rigJoints(e.x, e.y, e.face, k, live), v.vx + e.vx * 0.5, v.vy, e.look.pal, k, e.face, e.look.pack, 0, FIXED_DT);
    e.state = 'dead';
    e.deadT = 0;
    e.vx = 0;
    e.deadDir = push === e.face ? 1 : -1; // falls away from the shot
    this.killStats(e);
    this.knockProps(e.x, e.y, push);
    const pts = missionState.addKill(e.post ? GROUND.scoreNest : GROUND.scoreKill);
    missionState.hudCue = `+${pts}`;
    // The gun drops and clatters to the ground (a racked gun stays on the rack).
    const m = rigMuzzle(e.x, e.y, e.face, k, live);
    if (e.armed) this.drops.push({
      x: (m.x + e.x) / 2, y: m.y, vx: push * (80 + this.rng.next() * 80), vy: -260 - this.rng.next() * 120,
      rot: e.face === 1 ? 0 : Math.PI, vr: push * (6 + this.rng.next() * 6), gun: e.st.gun, face: e.face, t: 0, rest: false, room: e.room,
    });
    for (const o of this.enemies) if (o !== e && Math.abs(o.x - e.x) < 350 && o.room === e.room) this.alertFoe(o, 0.3);
  }

  /** t52: achievement stats for a kill, by enemy type and by what did it. */
  private killStats(e: Enemy): void {
    // t54: in a season every enemy drops a candy or a present.
    if (this.season) this.treats.push({ x: e.x, y: e.y - 40, vx: (this.rng.next() - 0.5) * 160, vy: -320, t: 0, rest: false, room: e.room, seed: this.rng.nextInt(1000) });
    if (missionState.started === false) return;
    recordStat('kills');
    if (e.kind === 'dog') recordStat('dogs');
    else if (e.kind === 'shield') recordStat('shields');
    else if (e.kind === 'heavy') recordStat('heavies');
    const c = this.cause;
    if (c === 'blast' || c === 'mine' || c === 'strike') { recordStat('blastKills'); this.blastKills++; }
    if (c === 'mine') recordStat('mineKills');
    else if (c === 'strike') recordStat('strikeKills');
    else if (c === 'fire') recordStat('fireKills');
    else if (c === 'crossbow') recordStat('crossbowKills');
    else if (c === 'drone') recordStat('droneKills');
  }

  /** t39: a timed headshot drops him on the spot: limp, barely pushed, knocking things over. */
  private headshot(e: Enemy, fromX: number): void {
    if (e.hp <= 0) return;
    const push = e.x >= fromX ? 1 : -1;
    this.damageEnemy(e, e.hp, fromX, false, { vx: push * HEADSHOT.throw, vy: -HEADSHOT.throw * 0.2 });
    missionState.addScore(missionState.endless ? 0 : HEADSHOT.bonus);
    missionState.hudCue = 'HEADSHOT';
    recordStat('headshots');
    const h = this.foeHead(e);
    this.fx.smokePuff(h.x, h.y, 3);
    // t47: his helmet (or cap) flies off with a spark where the round struck.
    if (e.look.pal.headgear !== 'spacesuit') this.fx.chunk(h.x, h.y - 6, push * (140 + this.rng.next() * 80), -420 - this.rng.next() * 120, e.look.pal.helmet, 7);
    this.fx.sparks(h.x, h.y - 4, push, 7);
  }

  /** t39: a body coming down knocks nearby furniture and crates over, away from the shot. */
  private knockProps(x: number, y: number, dir: number): void {
    for (const b of this.buildings) {
      if (x < b.x - 20 || x > b.x + b.w + 20) continue;
      for (const p of b.props) {
        if (p.tip || !TIPPABLE.has(p.kind) || Math.abs(p.y - y) > 20 || Math.abs(p.x - x) > HEADSHOT.knockRange) continue;
        p.tip = { a: 0, v: 1.5 + this.rng.next() * 1.5, dir: (p.x === x ? dir : Math.sign(p.x - x)) as 1 | -1, rest: false };
      }
    }
  }

  private stepProps(dt: number): void {
    for (const b of this.buildings) for (const p of b.props) {
      const t = p.tip;
      if (!t || t.rest) continue;
      t.v += 14 * dt; t.a += t.v * dt;
      if (t.a >= Math.PI / 2) { t.a = Math.PI / 2; if (t.v > 3) { t.v *= -0.25; } else { t.rest = true; } }
    }
  }

  // ── Close planes (t40) ───────────────────────────────────────────────────

  private stepNearJets(dt: number): void {
    this.nearT -= dt;
    if (this.nearT <= 0 && this.state === 'live') {
      this.nearT = NEAR_JETS.everyMin + this.rng.next() * (NEAR_JETS.everyMax - NEAR_JETS.everyMin);
      this.spawnNearJet();
    }
    for (const j of this.nearJets) {
      if (j.crash) j.vy += NEAR_JETS.gravity * dt;
      j.x += j.vx * dt; j.y += j.vy * dt;
      j.smokeT -= dt;
      if (j.crash && j.smokeT <= 0) { j.smokeT = 0.035; this.fx.smokePuff(j.x - Math.sign(j.vx) * 30, j.y, 11); }
      if (j.crash && j.y >= this.groundY(j.x) - 6) this.crashNearJet(j);
    }
    this.nearJets = this.nearJets.filter(j => j.y < 9999 && j.x > this.camX - 400 && j.x < this.camX + W + 400);
  }

  private spawnNearJet(): void {
    const dir = this.rng.chance(0.5) ? 1 : -1;
    const x = dir > 0 ? this.camX - 160 : this.camX + W + 160;
    const y = 130 + this.rng.next() * 130;
    const vx = dir * (NEAR_JETS.speedMin + this.rng.next() * (NEAR_JETS.speedMax - NEAR_JETS.speedMin));
    const j: NearJet = { x, y, vx, vy: (this.rng.next() - 0.5) * 60, side: this.rng.chance(0.5) ? 'blue' : 'red', crash: false, smokeT: 0 };
    if (this.rng.chance(NEAR_JETS.crashChance)) {
      // Pick a spot on screen, clear of you and the buildings, and dive so it lands right there.
      for (let k = 0; k < 8; k++) {
        const cx = this.camX + 260 + this.rng.next() * (W - 520);
        if (Math.abs(cx - this.px) < NEAR_JETS.minDistToPlayer || Math.sign(cx - x) !== dir) continue;
        if (this.buildings.some(b => cx > b.x - 80 && cx < b.x + b.w + 80)) continue;
        const T = (cx - x) / vx, gy = this.groundY(cx);
        j.vy = (gy - y - 0.5 * NEAR_JETS.gravity * T * T) / T;
        j.crash = true;
        break;
      }
    }
    this.nearJets.push(j);
  }

  private crashNearJet(j: NearJet): void {
    const gy = this.groundY(j.x);
    j.y = 99999; // removed next filter
    this.fx.explosion(j.x, gy - 10, NEAR_JETS.blast, 22, true, true);
    for (let k = 0; k < 4; k++) this.fx.smokePuff(j.x + (this.rng.next() - 0.5) * 120, gy - 30, 18, k * 0.2);
    this.fx.wreck(j.x, 'plane', 90, 40, j.vx > 0 ? 1 : -1, j.side === 'blue' ? ALLY_JET : this.biome.enemyJet);
    this.scorches.push({ x: j.x, w: 200, t: GROUND.scorchSecs * 2 });
    this.fires.push({ x: j.x, w: NEAR_JETS.burnWidth, t: NEAR_JETS.burnSecs, tick: 0, room: -1 });
    playExplosion(90);
    if (!settings.reducedFlashing) this.cameras.main.shake(380, 0.012);
    if (this.playerOk() && Math.abs(this.px - j.x) < NEAR_JETS.hurtRadius) this.hitPlayer(1);
    for (const e of this.enemies) if (e.hp > 0 && Math.abs(e.x - j.x) < NEAR_JETS.hurtRadius && e.room < 0) {
      this.damageEnemy(e, e.hp, j.x, true, { vx: Math.sign(e.x - j.x || 1) * 420, vy: -380 });
    }
  }

  private drawNearJets(cx: number, time: number): void {
    const g = this.nearGfx;
    g.clear();
    for (const j of this.nearJets) {
      const f = j.vx > 0 ? 1 : -1, ang = Math.atan2(j.vy, Math.abs(j.vx));
      const sx = j.x - cx;
      // Speed lines behind a clean pass; fire streaming off a burning one.
      if (!j.crash) {
        g.lineStyle(2, 0xffffff, 0.18);
        for (let k = 0; k < 3; k++) g.lineBetween(sx - f * (60 + k * 30), j.y - 8 + k * 8, sx - f * (140 + k * 40), j.y - 8 + k * 8);
      } else {
        const fl = 0.6 + 0.4 * Math.sin(time * 0.05);
        g.fillStyle(0xff7a1a, 0.75); g.fillCircle(sx - f * 34, j.y - 2, 12 * fl + 6);
        g.fillStyle(0xffe08a, 0.9); g.fillCircle(sx - f * 30, j.y - 2, 6 * fl + 3);
      }
      drawJet(g, sx, j.y, j.side === 'blue' ? ALLY_JET : this.biome.enemyJet, {
        facing: f, rot: f * ang, scale: NEAR_JETS.scale, thrust: j.crash ? 0.2 : 1, time,
      });
    }
  }

  // ── Bullets ──────────────────────────────────────────────────────────────

  private stepBullets(dt: number): void {
    for (const b of this.bullets) {
      b.life -= dt;
      if (b.gun === 'rocket') { b.vy += 120 * dt; if (this.rng.chance(0.5)) this.fx.smokePuff(b.x - b.vx * 0.03, b.y - b.vy * 0.03, 1); }
      if (b.grav) b.vy += b.grav * dt;
      if (b.gun === 'gl' && this.rng.chance(0.3)) this.fx.smokePuff(b.x - b.vx * 0.02, b.y - b.vy * 0.02, 1);
      if (b.flame) { const k = Math.exp(-2.2 * dt); b.vx *= k; b.vy = b.vy * k - 90 * dt; }
      const x0 = b.ox, y0 = b.oy;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.ox = b.x; b.oy = b.y;
      if (b.life <= 0) continue;
      // Sweep the whole path this step: the first thing it crosses stops it (cover, ground,
      // the player or an enemy), so fast bullets can't skip past a target between frames.
      let stop = Infinity;
      for (const bx of this.boxes) {
        if ((bx.room ?? -1) !== b.room) continue;
        const t = segRect(x0, y0, b.x, b.y, bx.x, bx.top, bx.x + bx.w, bx.bottom);
        if (t !== null && t < stop) stop = t;
      }
      if (b.y > this.groundY(b.x)) stop = Math.min(stop, 1);
      // t44: a shot fired inside stops at that building's walls / ceiling; outdoors, buildings
      // are behind everyone, so they never stop a shot.
      if (b.room >= 0) { const wt = this.leavesRoom(x0, y0, b.x, b.y, b.room); if (wt !== null && wt < stop) stop = wt; }
      if (b.enemy) {
        let hitA: Ally | null = null, at = Infinity;
        for (const a of this.allies) {
          if (a.hp <= 0 || a.room !== b.room) continue;
          const hh = a.kind === 'alien' ? 50 : 74;
          const t = segRect(x0, y0, b.x, b.y, a.x - 16, a.y - hh, a.x + 16, a.y);
          if (t !== null && t <= stop && t < at) { at = t; hitA = a; }
        }
        if (hitA) { b.life = 0; this.damageAlly(hitA, b.dmg, x0); this.fx.smokePuff(x0 + (b.x - x0) * at, y0 + (b.y - y0) * at, 3); continue; }
        if (!this.playerOk() || this.room !== b.room) { if (stop <= 1) this.impactAt(b, x0, y0, stop); continue; }
        let top = this.py - this.height();
        // Crouched in cover, only what shows above the cover can be hit.
        if (this.cover && this.crouchV > 0.5) top = Math.max(top, this.cover.top);
        const t = top < this.py ? segRect(x0, y0, b.x, b.y, this.px - GROUND.playerHalfW, top, this.px + GROUND.playerHalfW, this.py) : null;
        if (t !== null && t <= stop) { b.life = 0; this.hitPlayer(b.dmg); continue; }
      } else {
        const hits: { e: Enemy; t: number }[] = [];
        for (const e of this.enemies) {
          if (e.hp <= 0 || b.hit.has(e) || e.room !== b.room) continue;
          const hw = e.st.melee ? 28 : FOE_HALF_W, hh = this.foeH(e) * (1 - e.crouch * 0.33);
          const t = segRect(x0, y0, b.x, b.y, e.x - hw, e.y - hh, e.x + hw, e.y);
          if (t !== null && t <= stop) hits.push({ e, t });
        }
        hits.sort((p, q) => p.t - q.t);
        let done = false;
        for (const h of hits) {
          const hx = x0 + (b.x - x0) * h.t, hy = y0 + (b.y - y0) * h.t;
          this.cause = b.flame ? 'fire' : b.gun === 'crossbow' ? 'crossbow' : b.drone ? 'drone' : 'gun';
          if (b.splash > 0) { b.x = hx; b.y = hy; this.impact(b); done = true; break; }
          // t49: a riot shield stops shots from the front (not fire, beams or a timed headshot).
          if (h.e.st.shield && b.head !== h.e && !b.flame && !b.beam && Math.sign(b.vx) === -h.e.face) {
            this.fx.sparks(hx, hy, -Math.sign(b.vx) || 1, 6); playRicochet();
            b.life = 0; done = true; break;
          }
          if (b.head === h.e) this.headshot(h.e, hx - b.vx * 0.05);
          else this.damageEnemy(h.e, b.dmg * (h.e.st.armor ?? 1), hx - b.vx * 0.05, !b.flame && !h.e.st.armor);
          if (b.flame) { b.hit.add(h.e); continue; }
          if (b.freeze) { h.e.frozenT = b.freeze; this.fx.dust(hx, hy, 6, 1.2, 0xf4f8fc); }
          this.fx.smokePuff(hx, hy, 4);
          this.fx.sparks(hx, hy, Math.sign(b.vx) || 1, 3);
          this.fx.dust(hx, hy, 2, 0.6, h.e.look.pal.uniform);
          if (b.pierce) b.hit.add(h.e); else { b.life = 0; done = true; break; }
        }
        this.cause = 'gun';
        if (b.beam) { let n = 0; for (const e of b.hit) if (e.hp <= 0) n++; setAtLeast('railMulti', n); }
        if (done) continue;
      }
      if (stop <= 1) this.impactAt(b, x0, y0, stop);
    }
    for (const b of this.bullets) {
      if (b.beam && (b.life <= 0 || b.x < this.camX - 200 || b.x > this.camX + W + 400)) this.beams.push({ x0: b.beam.x, y0: b.beam.y, x1: b.x, y1: b.y, t: 0.35 });
    }
    for (const bm of this.beams) bm.t -= dt;
    this.beams = this.beams.filter(bm => bm.t > 0);
    this.bullets = this.bullets.filter(b => b.life > 0 && b.x > this.camX - 200 && b.x < this.camX + W + 400);
  }

  /** Bullet stopped at fraction t of this step's path. */
  private impactAt(b: Bullet, x0: number, y0: number, t: number): void {
    b.x = x0 + (b.x - x0) * t; b.y = y0 + (b.y - y0) * t;
    this.impact(b);
  }

  private impact(b: Bullet): void {
    b.life = 0;
    if (b.splash > 0) {
      this.fx.explosion(b.x, b.y, 60, 10, false, true);
      playExplosion(50);
      this.cause = 'blast'; this.blastKills = 0;
      for (const e of this.enemies) {
        if (e.hp > 0 && e.room === b.room && Math.hypot(e.x - b.x, e.y - 30 - b.y) < b.splash) this.damageEnemy(e, b.dmg, b.x);
      }
      setAtLeast('blastMulti', this.blastKills); this.cause = 'gun';
      if (!settings.reducedFlashing) this.cameras.main.shake(120, 0.004);
    } else if (b.freeze) {
      this.fx.dust(b.x, b.y, 7, 1.4, 0xf4f8fc);
    } else if (b.flame) {
      // t48: flame that reaches the ground can start a small fire.
      if (b.y >= this.groundY(b.x) - 4 && this.rng.chance(0.12) && !this.fires.some(f => Math.abs(f.x - b.x) < 40 && f.room === b.room)) {
        this.fires.push({ x: b.x, w: ITEMS.burnWidth * 0.5, t: ITEMS.burnSecs * 0.5, tick: 0, room: b.room });
      }
    } else {
      this.fx.smokePuff(b.x, b.y, 3);
      // t47: dirt kicks up off the ground; anything hard throws sparks back the way it came.
      if (b.y >= this.groundY(b.x) - 4) this.fx.dust(b.x, b.y, 4, 1.1, this.dustColor());
      else this.fx.sparks(b.x, b.y, -Math.sign(b.vx) || 1, 5);
    }
  }

  // ── Teammates and aliens (t29) ───────────────────────────────────────────

  /** The enemy's target: the nearest of you and your side; aliens count as closer (bait). */
  private foeTarget(e: Enemy): { x: number; y: number; ally: Ally | null } {
    let best: { x: number; y: number; ally: Ally | null } = { x: this.px, y: this.playerCenterY(), ally: null };
    let bd = this.playerOk() ? Math.abs(this.px - e.x) : Infinity;
    const sp = e.room;
    for (const a of this.allies) {
      if (a.hp <= 0 || a.room !== sp) continue;
      const d = Math.abs(a.x - e.x) * (a.kind === 'alien' ? RIDES.alienBait : 1);
      if (d < bd) { bd = d; best = { x: a.x, y: a.y - (a.kind === 'alien' ? 28 : 40), ally: a }; }
    }
    return best;
  }

  private allyPose(a: Ally, time: number): SoldierPose {
    const p = basePose('rifle', a.aim, time);
    p.walk = a.walk; p.move = a.move; p.recoil = a.recoilT / SOLDIER_ANIM.recoilTime;
    p.flash = a.flash > 0; p.slope = this.slopeAt(a.x); p.relaxed = false;
    // t46: kneeling / crouched, magazine changes and hand signals.
    if (a.kind === 'trooper') {
      p.crouch = a.kneel;
      if (a.reloadT > 0) p.reload = 1 - a.reloadT / RIDES.allyReload;
      if (a.signalT > 0) p.signal = Math.min(1, a.signalT * 4);
      a.motion?.apply(p);
    }
    return p;
  }

  private stepAllies(dt: number): void {
    for (const a of this.allies) {
      if (a.hp <= 0) { a.deadT += dt; a.rag?.step(dt, this.ragWorld()); continue; }
      a.t += dt; a.hitT = Math.max(0, a.hitT - dt); a.flash = Math.max(0, a.flash - dt); a.recoilT = Math.max(0, a.recoilT - dt);
      let want = 0;
      if (a.kind === 'trooper') {
        want = this.stepMarine(a, dt);
      } else {
        // Alien: wander toward the nearest enemy ahead and dance in front of it.
        let tgt: Enemy | null = null, td = 1400;
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.x < a.x - 200) continue;
          const d = Math.abs(e.x - a.x);
          if (d < td) { td = d; tgt = e; }
        }
        if (tgt && td > 170) want = Math.sign(tgt.x - a.x) * RIDES.alienSpeed;
        else if (!tgt && a.x < this.px + 200) want = RIDES.alienSpeed;
        if (tgt) a.face = tgt.x > a.x ? 1 : -1;
      }
      a.vx += (want - a.vx) * (1 - Math.exp(-8 * dt));
      const x0 = a.x;
      let nx = a.x + a.vx * dt;
      for (const e of this.enemies) if (e.hp > 0 && e.room === a.room && Math.abs(nx - e.x) < 40 && Math.abs(nx - e.x) < Math.abs(a.x - e.x) && Math.abs(e.y - a.y) < 50) nx = a.x;
      a.x = Phaser.Math.Clamp(nx, 40, this.bunkerX - 60);
      if (a.room >= 0) { const bl = this.buildings[a.room]; a.x = Phaser.Math.Clamp(a.x, bl.x + BUILDINGS.wallPad, bl.x + bl.w - BUILDINGS.wallPad); a.y = bl.floor; }
      else a.y = this.supportY(a.x, a.y - 4, false, -1);
      // t60: never stuck: if he's been trying to move and going nowhere, or fell far behind, he
      // catches up out of sight right behind you (same space as you).
      a.stuckT = Math.abs(want) > 30 && Math.abs(a.x - x0) < 0.3 ? (a.stuckT ?? 0) + dt : 0;
      const far = Math.abs(a.x - this.px) > 900 && a.room === this.room;
      const off = a.x < this.camX - 60 || a.x > this.camX + W + 60;
      if (a.kind === 'trooper' && this.state === 'live' && ((a.stuckT > 1.5 && off) || (far && off) || a.stuckT > 3)) {
        const gap = RIDES.patrolGaps[Math.min(a.slot, RIDES.patrolGaps.length - 1)];
        a.room = this.room; a.x = this.px - this.face * gap; a.vx = 0; a.stuckT = 0;
        if (a.room >= 0) { const bl = this.buildings[a.room]; a.x = Phaser.Math.Clamp(a.x, bl.x + BUILDINGS.wallPad, bl.x + bl.w - BUILDINGS.wallPad); a.y = bl.floor; }
        else a.y = this.supportY(a.x, this.py - 4, false, -1);
      }
      a.motion ??= new Motion();
      a.motion.step(dt, a.vx, a.face, a.aim, true);
      { const w0 = a.walk; a.walk += walkAdvance(Math.abs(a.vx), dt, GROUND.soldierScale, a.move, a.kind === 'trooper' ? a.kneel : 0); if (a.kind === 'trooper') this.footDust(a.x, a.y, w0, a.walk, Math.abs(a.vx)); }
      a.move += (Math.min(1, Math.abs(a.vx) / 200) - a.move) * (1 - Math.exp(-10 * dt));
    }
  }

  // ── Marine fire team (t46) ────────────────────────────────────────────────
  // Based on real infantry drills: on patrol they walk a staggered column behind you with
  // weapons at the low ready, the last man checking behind. On contact they signal, then use
  // bounding overwatch: one man kneels (behind cover if there is any) and fires controlled
  // 3-round bursts while the other rushes forward a few seconds, then they swap. Reloads are
  // called, and the other man covers. When you crouch to sneak they crouch and hold fire until
  // the enemy knows you're there. At a building they stack beside the door you used, go in one
  // after another, spread to the corners, and follow you back out.

  private setCall(a: Ally, c: Callout, secs = 1.4): void { a.call = c; a.callT = secs; }

  /** Nearest enemy this marine can see and reach, or null. */
  private marineTarget(a: Ally): Enemy | null {
    // t60: your target first: whoever you're locked onto, if he can see him.
    const yours = this.aimTarget;
    if (yours && yours.hp > 0 && yours.room === a.room && Math.abs(yours.x - a.x) < RIDES.allyRange * 1.2 &&
      !this.blocked(a.x, a.y - 50, yours.x, yours.y - 44, a.room) && !this.smokeBetween(a.x, a.y - 50, yours.x, yours.y - 44)) return yours;
    let tgt: Enemy | null = null, td: number = RIDES.allyRange;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.room !== a.room) continue;
      const d = Math.abs(e.x - a.x);
      if (d < td && !this.blocked(a.x, a.y - 50, e.x, e.y - 44, a.room) && !this.smokeBetween(a.x, a.y - 50, e.x, e.y - 44)) { td = d; tgt = e; }
    }
    return tgt;
  }

  /** Cover (sandbags) within reach on the enemy's side of x, or null. */
  private coverNear(x: number, toward: number): Box | null {
    let best: Box | null = null, bd: number = RIDES.coverReach;
    for (const b of this.boxes) {
      if (b.kind === 'slab' || b.room !== undefined) continue;
      const edge = toward > 0 ? b.x : b.x + b.w, d = (edge - x) * toward;
      if (d > -20 && d < bd) { bd = d; best = b; }
    }
    return best;
  }

  /** t47: colour of dust kicked off this level's ground. */
  private dustColor(): number {
    const c = this.biome.ground.fill;
    const ch = (sh: number) => Math.min(255, Math.round(((c >> sh) & 255) * 0.5 + 140));
    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
  }

  /** t47: a puff of dust when a foot comes down (walk phase crosses a step). */
  private footDust(x: number, y: number, before: number, after: number, speed: number): void {
    if (speed < 140 || Math.floor(before * 2 / Math.PI) === Math.floor(after * 2 / Math.PI)) return;
    if (x < this.camX - 60 || x > this.camX + W + 60) return;
    this.fx.dust(x, y, 2, 0.7 + Math.min(0.6, speed / 600), this.dustColor());
  }

  /** One marine's step; returns the speed he wants to move at. */
  private stepMarine(a: Ally, dt: number): number {
    a.modeT += dt; a.callT = Math.max(0, a.callT - dt); if (a.callT === 0) a.call = null;
    a.signalT = Math.max(0, a.signalT - dt);
    a.burstT -= dt; a.fireT -= dt;
    let want = 0, kneel = 0;

    // Reloading: magazine change, called out; nothing else until it's done.
    if (a.reloadT > 0) {
      a.reloadT -= dt;
      if (a.reloadT <= 0) { a.ammo = RIDES.allyMag; playReload(); }
    }

    // ── Door drill: follow you in and out of buildings.
    if (this.room !== a.room && this.state !== 'won') {
      if (a.room === -1) {
        // You went in: stack outside the door you used, then go in one after another.
        const bi = this.room, b = this.buildings[bi];
        const ds = doorXs(b), di = this.doorAnim && this.doorAnim.b === bi ? this.doorAnim.d : (Math.abs(ds[0] - a.x) < Math.abs(ds[1] - a.x) ? 0 : 1);
        const dc = ds[di] + DOOR_W / 2, side = a.x < dc ? -1 : 1;
        const spot = dc + side * (DOOR_W / 2 + 6 + RIDES.stackGap * a.slot);
        if (a.mode !== 'stack') { a.mode = 'stack'; a.modeT = 0; this.setCall(a, 'stack', 1.2); }
        if (Math.abs(spot - a.x) > 8) { want = Math.sign(spot - a.x) * RIDES.sprintSpeed; a.modeT = 0; } // the pause starts once he's in place
        else {
          kneel = 0.6; a.face = side > 0 ? -1 : 1;
          if (a.modeT > RIDES.stackPause * (a.slot + 1.5)) {
            // "Next man in."
            a.room = bi; a.x = dc; a.mode = 'clear'; a.modeT = 0;
            b.doorOpen ??= ds.map(() => 0); b.doorOpen[di] = BUILDINGS.doorOpenSecs;
            a.goalX = a.slot % 2 === 0 ? b.x + b.w - BUILDINGS.wallPad - 70 : b.x + BUILDINGS.wallPad + 70;
          }
        }
      } else {
        // You went out: head for the nearest door and follow you out.
        const b = this.buildings[a.room], ds = doorXs(b);
        const di = Math.abs(ds[0] + DOOR_W / 2 - a.x) < Math.abs(ds[1] + DOOR_W / 2 - a.x) ? 0 : 1, dc = ds[di] + DOOR_W / 2;
        a.mode = 'exit';
        if (Math.abs(dc - a.x) > 10) want = Math.sign(dc - a.x) * RIDES.sprintSpeed;
        else { a.room = -1; a.mode = 'patrol'; a.modeT = 0; b.doorOpen ??= ds.map(() => 0); b.doorOpen[di] = BUILDINGS.doorOpenSecs; }
      }
      a.kneel += (kneel - a.kneel) * (1 - Math.exp(-10 * dt));
      a.aim = a.face === 1 ? 0.25 : Math.PI - 0.25;
      return want;
    }

    // His own target, or (to move up and support) the one his buddy is engaging.
    const own = this.marineTarget(a);
    let tgt = own;
    if (!tgt) for (const o of this.allies) if (o !== a && o.kind === 'trooper' && o.hp > 0 && o.room === a.room) { const t2 = this.marineTarget(o); if (t2) { tgt = t2; break; } }
    const sneaking = this.crouch && !this.enemies.some(e => e.hp > 0 && e.aware && e.room === a.room);
    const fight = tgt !== null && !sneaking;

    if (a.room >= 0 && !fight) {
      // Inside, all quiet: hold your corner, kneeling, covering the room.
      if (a.mode !== 'clear') { a.mode = 'clear'; const b = this.buildings[a.room]; a.goalX = a.slot % 2 === 0 ? b.x + b.w - BUILDINGS.wallPad - 70 : b.x + BUILDINGS.wallPad + 70; }
      if (Math.abs(a.goalX - a.x) > 12) want = Math.sign(a.goalX - a.x) * RIDES.allySpeed;
      else { kneel = 0.55; a.face = a.goalX > this.buildings[a.room].x + this.buildings[a.room].w / 2 ? -1 : 1; }
    } else if (fight && tgt) {
      const toward = Math.sign(tgt.x - a.x) || 1;
      if (!this.teamContact) {
        this.teamContact = true;
        missionState.hudCue = 'CONTACT FRONT';
        a.signalT = 0.7; this.setCall(a, 'contact');
        this.boundT = 0.8; this.boundSlot = a.slot === 0 ? 1 : 0;
      }
      // Bounding overwatch: one rushes while the other covers. Alone, he just covers.
      const team = this.allies.filter(o => o.kind === 'trooper' && o.hp > 0 && o.room === a.room);
      const bounder = team.length > 1 && a.slot === this.boundSlot && a.reloadT <= 0;
      if (bounder && a.mode !== 'bound' && this.boundT <= 0) {
        a.mode = 'bound'; a.modeT = 0;
        const cv = this.coverNear(a.x + toward * 40, toward);
        const ahead = Math.min(this.px + 260, Math.max(this.px - 260, a.x + toward * RIDES.boundDist));
        a.goalX = cv ? (toward > 0 ? cv.x - 30 : cv.x + cv.w + 30) : ahead;
        if (Math.abs(a.goalX - tgt.x) < 200) a.goalX = tgt.x - toward * 220;
        this.setCall(a, 'moving', RIDES.boundSecs);
      }
      if (a.mode === 'bound') {
        if (Math.abs(a.goalX - a.x) > 10 && a.modeT < RIDES.boundSecs) want = Math.sign(a.goalX - a.x) * RIDES.sprintSpeed;
        else {
          // Bound done: get down, take over the overwatch, and the other man goes next.
          a.mode = 'overwatch'; a.modeT = 0;
          const nxt = team.find(o => o !== a);
          if (nxt) { this.boundSlot = nxt.slot; this.boundT = 0.6 + this.rng.next() * 0.6; }
        }
      } else {
        if (a.mode !== 'overwatch') { a.mode = 'overwatch'; a.modeT = 0; this.setCall(a, 'covering', 1); }
        // Stay roughly with you; get behind cover if it's right there.
        const cv = this.coverNear(a.x, toward);
        const keep = this.px - toward * (60 + a.slot * 70);
        if (cv && Math.abs((toward > 0 ? cv.x - 26 : cv.x + cv.w + 26) - a.x) > 8) want = Math.sign((toward > 0 ? cv.x - 26 : cv.x + cv.w + 26) - a.x) * RIDES.allySpeed;
        else if (!cv && Math.abs(keep - a.x) > 240) want = Math.sign(keep - a.x) * RIDES.allySpeed;
        kneel = cv ? 1 : 0.55;
      }
      this.boundT -= dt / Math.max(1, team.length);
      a.face = toward > 0 ? 1 : -1;
      // Controlled bursts, only when set (not mid-rush) and not reloading.
      const set = own !== null && (a.mode !== 'bound' || Math.abs(tgt.x - a.x) < 150);
      const k = GROUND.soldierScale;
      a.aim = Math.atan2(tgt.y - 44 - (a.y - 48 + a.kneel * 14), tgt.x - a.x);
      if (set && a.reloadT <= 0 && this.state !== 'won') {
        if (a.burstLeft <= 0 && a.fireT <= 0) { a.burstLeft = RIDES.allyBurst; a.fireT = RIDES.allyBurstMin + this.rng.next() * (RIDES.allyBurstMax - RIDES.allyBurstMin); }
        if (a.burstLeft > 0 && a.burstT <= 0) {
          a.burstLeft--; a.burstT = RIDES.allyBurstGap; a.ammo--;
          const m = rigMuzzle(a.x, a.y, a.face, k, this.allyPose(a, this.simT));
          const spread = (a.kneel > 0.5 ? 0.03 : 0.07) * (this.rng.next() - 0.5) * 2;
          const ang = Math.atan2(tgt.y - 44 - m.y, tgt.x - m.x) + spread;
          this.bullets.push({
            x: m.x, y: m.y, vx: Math.cos(ang) * 1500, vy: Math.sin(ang) * 1500, life: 1.1,
            dmg: RIDES.allyDamage, enemy: false, gun: 'rifle', pierce: false, splash: 0, hit: new Set(), ox: a.x, oy: m.y, room: a.room,
          });
          a.flash = 0.06; a.recoilT = SOLDIER_ANIM.recoilTime; this.fx.glow(m.x, a.y, 40);
          playShot('rifle');
          this.ejectCasing(m.x, m.y, ang, a.face, false);
          for (const o of this.enemies) if (o.hp > 0 && !o.aware && o.x > this.camX - 40 && o.x < this.camX + W + 40 && o.room === a.room) this.alertFoe(o, 0.3 + this.rng.next() * 0.3);
          if (a.ammo <= 0) { a.burstLeft = 0; a.reloadT = RIDES.allyReload; this.setCall(a, 'reload', RIDES.allyReload); }
        }
      }
    } else {
      // Patrol: staggered column behind you, weapons at the low ready, rear man checks behind.
      if (a.mode !== 'patrol') { a.mode = 'patrol'; a.modeT = 0; }
      if (!this.enemies.some(e => e.hp > 0 && e.room === a.room && Math.abs(e.x - a.x) < 900)) this.teamContact = false;
      // Top up the magazine in a lull.
      if (a.ammo < RIDES.allyMag * 0.5 && a.reloadT <= 0) { a.reloadT = RIDES.allyReload; this.setCall(a, 'reload', RIDES.allyReload); }
      const gap = RIDES.patrolGaps[Math.min(a.slot, RIDES.patrolGaps.length - 1)];
      const goal = this.px - this.face * gap;
      if (Math.abs(goal - a.x) > 26) want = Math.sign(goal - a.x) * (Math.abs(goal - a.x) > 260 ? RIDES.sprintSpeed : RIDES.allySpeed);
      if (sneaking) { want *= 0.4; kneel = 0.7; }
      const rear = a.slot === this.allies.length - 1 && Math.abs(want) < 20;
      a.face = Math.abs(want) > 20 ? (want > 0 ? 1 : -1) : rear && Math.sin(a.t * 0.6) > 0.55 ? (-this.face as 1 | -1) : this.face;
      a.aim = a.face === 1 ? 0.35 : Math.PI - 0.35; // low ready
    }
    a.kneel += (kneel - a.kneel) * (1 - Math.exp(-10 * dt));
    return want;
  }

  /** t46: a small speech bubble with an icon (no text): contact, reloading, moving, covering, stacking. */
  private drawCallout(g: Phaser.GameObjects.Graphics, x: number, y: number, a: Ally): void {
    const al = Math.min(1, a.callT * 4);
    g.fillStyle(0x0c1218, 0.78 * al); g.fillRoundedRect(x - 15, y - 12, 30, 22, 6);
    g.fillTriangle(x - 4, y + 10, x + 4, y + 10, x, y + 16);
    g.lineStyle(1.5, 0x9fd4ff, 0.8 * al); g.strokeRoundedRect(x - 15, y - 12, 30, 22, 6);
    switch (a.call) {
      case 'contact':
        g.fillStyle(0xff5a4a, al); g.fillRect(x - 2, y - 8, 4, 10); g.fillCircle(x, y + 5, 2.2); break;
      case 'reload': {
        const k = 1 - a.reloadT / RIDES.allyReload;
        g.fillStyle(0xd8c070, al); g.fillRoundedRect(x - 4, y - 8, 8, 15, 2);
        g.lineStyle(2.5, 0x7dff9a, al); g.beginPath(); g.arc(x, y - 1, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, k))); g.strokePath();
        break;
      }
      case 'moving': {
        const f = a.face;
        g.fillStyle(0x9fd4ff, al); g.fillTriangle(x + f * 9, y - 1, x - f * 3, y - 8, x - f * 3, y + 6); g.fillRect(f > 0 ? x - 9 : x + 3, y - 3, 6, 4);
        break;
      }
      case 'covering':
        g.lineStyle(2, 0x9fd4ff, al); g.strokeCircle(x, y - 1, 6);
        g.lineBetween(x - 10, y - 1, x + 10, y - 1); g.lineBetween(x, y - 11, x, y + 9); break;
      case 'stack':
        g.fillStyle(0x9fd4ff, al); for (let i = 0; i < 3; i++) g.fillCircle(x - 7 + i * 7, y - 1, 2.6); break;
    }
  }

  private damageAlly(a: Ally, dmg: number, fromX: number): void {
    if (a.hp <= 0) return;
    a.hp -= dmg; a.hitT = 0.15;
    a.motion?.hitKick(1.2);
    if (a.hp > 0) return;
    const push = a.x >= fromX ? 1 : -1;
    if (a.kind === 'trooper') {
      const pose = this.allyPose(a, this.simT);
      a.rag = new Ragdoll(rigJoints(a.x, a.y, a.face, GROUND.soldierScale, pose), push * GROUND.shotThrow, -GROUND.shotThrow * 0.35, this.pal, GROUND.soldierScale, a.face, true, 0, FIXED_DT);
      missionState.hudCue = 'TEAMMATE DOWN';
    } else {
      this.fx.smokePuff(a.x, a.y - 24, 10);
      this.fx.explosion(a.x, a.y - 20, 22, 6, false, true);
    }
  }

  private drawAlly(g: Phaser.GameObjects.Graphics, a: Ally, cx: number, t: number): void {
    const x = a.x - cx;
    if (a.hp <= 0) {
      if (a.rag) { const fade = a.deadT > GROUND.bodyFadeAt ? Math.max(0, 1 - (a.deadT - GROUND.bodyFadeAt)) : 1; if (fade > 0) a.rag.draw(g, cx, fade); }
      return;
    }
    this.shadow(g, x, a.x, a.y, a.kind === 'alien' ? 36 : 55);
    if (a.kind === 'trooper') {
      const p = this.allyPose(a, t);
      if (a.hitT > 0) p.alpha = 0.6;
      drawSoldierRig(g, x, a.y, a.face, GROUND.soldierScale, this.pal, p);
      // Small blue chevron so you can tell your team apart.
      const h = rigHead(x, a.y, a.face, GROUND.soldierScale, p);
      if (this.season === 'christmas') santaHat(g, h.x, h.y, a.face, 1, p.alpha);
      else if (this.season === 'halloween') witchHat(g, h.x, h.y, a.face, 1, p.alpha);
      g.fillStyle(C.chuteStripe, 0.9); g.fillTriangle(h.x - 7, h.y - 26 - (this.season ? 18 : 0), h.x + 7, h.y - 26 - (this.season ? 18 : 0), h.x, h.y - 18 - (this.season ? 18 : 0));
      if (a.call) this.drawCallout(g, h.x, h.y - 50, a);
    } else {
      // Alien (original design): thin grey-green body, big head with dark eyes, waving arms.
      const dance = a.move < 0.2, bob = Math.sin(a.t * (dance ? 7 : 10)) * (dance ? 3 : 1.5), f = a.face;
      const skin = a.hitT > 0 ? 0xffffff : C.alienSkin, dark = C.alienDark, y = a.y;
      const step = Math.sin(a.walk * 2) * 6 * a.move;
      g.lineStyle(4, dark, 1);
      g.lineBetween(x - 4, y - 20, x - 6 + step, y); g.lineBetween(x + 4, y - 20, x + 6 - step, y);
      g.fillStyle(skin, 1); g.fillEllipse(x, y - 28 + bob * 0.3, 18, 22);
      const wave = Math.sin(a.t * 8) * (dance ? 10 : 3);
      g.lineStyle(3.5, skin, 1);
      g.lineBetween(x - 7, y - 34, x - 16, y - 46 - wave); g.lineBetween(x + 7, y - 34, x + 16, y - 46 + wave);
      g.fillStyle(skin, 1); g.fillEllipse(x + f * 2, y - 54 + bob, 30, 34);
      g.fillStyle(dark, 1);
      g.fillEllipse(x + f * 8, y - 56 + bob, 9, 13); g.fillEllipse(x - f * 3, y - 56 + bob, 8, 12);
      g.fillStyle(0xffffff, 0.8); g.fillCircle(x + f * 9, y - 59 + bob, 1.6);
      g.lineStyle(2, dark, 1); g.lineBetween(x + f * 2, y - 70 + bob, x + f * 6, y - 82 + bob);
      g.fillStyle(C.alienGlow, 0.6 + 0.4 * Math.sin(a.t * 6)); g.fillCircle(x + f * 6, y - 83 + bob, 3.5);
    }
  }

  /** The ride that dropped you off: the Chinook on the ground then lifting off, or the UFO hovering
   *  with a light beam then zooming away. */
  private drawRide(g: Phaser.GameObjects.Graphics, cx: number, time: number): void {
    if (this.ride === 'jet' || this.rideT > RIDES.landTime + 3) return;
    const lift = Math.max(0, this.rideT - RIDES.landTime);
    const wx = START_X + 20, gy = this.groundY(wx);
    if (this.ride === 'chinook') {
      const s = 2.6, y = gy - 13 * s - lift * lift * 110, x = wx - cx - lift * lift * 90;
      drawJet(g, x, y, playerJet(), { facing: 1, rot: lift * 0.1, scale: s, time, thrust: 1 });
      if (lift === 0) { g.fillStyle(C.chuteLine, 0.25); g.fillEllipse(x, gy + 2, 260, 16); } // rotor wash dust
    } else {
      const s = 2.4, y = gy - 270 - lift * lift * 160, x = wx - cx + 40;
      if (lift === 0) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.01);
        g.fillStyle(C.alienGlow, 0.14 + 0.06 * pulse); g.fillTriangle(x - 30, y + 14, x + 30, y + 14, x + 110, gy); g.fillTriangle(x - 30, y + 14, x - 110, gy, x + 110, gy);
      }
      drawJet(g, x, y, playerJet(), { facing: 1, rot: 0, scale: s, time, thrust: 1 });
    }
  }

  private hitPlayer(n = 1): void {
    if (this.invuln > 0 || !this.playerOk()) return;
    if (this.loseHits(n, 'HIT!')) this.invuln = GROUND.hitInvuln;
  }

  /** Takes hits off the player's health; false if that put the soldier down. */
  private loseHits(n: number, cue: string): boolean {
    this.hits -= n;
    this.motion.hitKick(1 + n * 0.3);
    if (n > 0) this.tookHit = true;
    gameUi.hull = Math.max(0, this.hits);
    this.flinchT = FOE_AI.flinchTime;
    haptic(90);
    if (!settings.reducedFlashing) this.cameras.main.shake(140, 0.005);
    if (this.hits <= 0) { this.goDown(); return false; }
    missionState.hudCue = this.hits === 1 ? 'ONE HIT LEFT!' : cue;
    return true;
  }

  // ── Close combat (t24) ───────────────────────────────────────────────────

  /** Walk up to a soldier and he kicks you down. */
  private checkKick(): void {
    if (this.state !== 'live' || this.invuln > 0) return;
    // t58: never the moment you come through a door; only a soldier who has already seen you,
    // got over the surprise, has his gun and is facing you can kick.
    if (this.roomT < FOE_AI.doorGrace) return;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.kickCd > 0 || e.state === 'flee' || e.state === 'throw' || e.room !== this.room) continue;
      if (!e.aware || e.alertT > 0 || !e.armed || e.st.melee || e.face !== (this.px >= e.x ? 1 : -1)) continue;
      if (Math.abs(e.x - this.px) > FOE_AI.kickRange || Math.abs(e.y - this.py) > 40) continue;
      this.kick(e);
      return;
    }
  }

  /** Kicked: 1 hit, thrown back as a ragdoll; the kicker shoots once while you're down (1 more). */
  private kick(e: Enemy): void {
    const dir: 1 | -1 = this.px >= e.x ? 1 : -1;
    e.face = dir; e.kickCd = FOE_AI.kickCooldown; e.kickT = KICK_ANIM; e.burstLeft = 0;
    if (!e.aware) { e.aware = true; e.alertT = 0; e.state = 'fight'; e.stateT = 1; }
    const live = this.playerPose(this.simT);
    live.dead = null; live.flinch = 0;
    this.playerRag = new Ragdoll(
      rigJoints(this.px, this.py, this.face, GROUND.soldierScale, live),
      dir * FOE_AI.kickThrow, -FOE_AI.kickThrow * 0.45, this.pal, GROUND.soldierScale, this.face, live.pack, this.armor, FIXED_DT,
    );
    this.fx.smokePuff(this.px - dir * 10, this.py - 40, 5);
    this.state = 'knocked';
    this.knockT = FOE_AI.knockdownTime;
    this.kickShot = { e, t: FOE_AI.kickShotDelay };
    this.throwT = null; this.aimT = null; this.burstLeft = 0;
    this.crouch = false; this.crouchV = 0; this.vx = 0; this.cover = null;
    this.loseHits(1, 'KICKED!');
  }

  /** Lying kicked down: the body tumbles, the kicker fires once, then you get back up. */
  private stepKnocked(dt: number): void {
    const rag = this.playerRag;
    if (!rag) { this.state = 'live'; return; }
    rag.step(dt, this.ragWorld());
    const c = rag.center();
    this.px = Phaser.Math.Clamp(c.x, 40, this.bunkerX + 300);
    if (this.kickShot) {
      this.kickShot.t -= dt;
      if (this.kickShot.t <= 0) {
        const e = this.kickShot.e;
        this.kickShot = null;
        if (e.hp > 0 && e.armed) {
          e.face = c.x >= e.x ? 1 : -1;
          const k = GROUND.soldierScale * e.look.scale, pose = this.foePose(e, this.simT);
          pose.recoil = 0; pose.kick = 0;
          pose.aim = Math.atan2(c.y - (e.y - 46), c.x - e.x);
          const m = rigMuzzle(e.x, e.y, e.face, k, pose);
          e.aim = Math.atan2(c.y - m.y, c.x - m.x);
          this.foeBullet(e, m.x, m.y, 0, e.st.bulletSpeed, 0); // the tracer you see; the hit is applied here
          e.recoilT = SOLDIER_ANIM.recoilTime;
          playShot(e.st.gun);
          if (!this.loseHits(1, 'SHOT!')) return;
        }
      }
    }
    this.knockT -= dt;
    if (this.knockT <= 0 && !this.kickShot && (rag.resting || this.knockT < -0.8)) {
      // Back on your feet where the body landed.
      this.playerRag = null;
      this.state = 'live';
      this.py = this.supportY(this.px, c.y - 20);
      this.vx = 0; this.vy = 0; this.onGround = true;
      this.landT = SOLDIER_ANIM.landTime;
      this.invuln = GROUND.hitInvuln;
    }
  }

  // ── Endings ──────────────────────────────────────────────────────────────

  private goDown(): void {
    // Already a ragdoll if kicked down: keep that body.
    if (!this.playerRag) {
      const live = this.playerPose(this.simT);
      live.dead = null; live.flinch = 0;
      this.playerRag = new Ragdoll(
        rigJoints(this.px, this.py, this.face, GROUND.soldierScale, live),
        -this.face * GROUND.shotThrow, -GROUND.shotThrow * 0.5, this.pal, GROUND.soldierScale, this.face, live.pack, this.armor, FIXED_DT,
      );
    }
    this.kickShot = null;
    this.state = 'down';
    this.endT = 0;
    this.vy = -300;
    this.throwT = null;
    this.aimT = null;
    missionState.hudCue = 'SOLDIER DOWN';
    this.music.fadeOut(0.8);
    this.time.delayedCall(1600, () => {
      missionState.losePlane();
      if (missionState.planes > 0) this.scene.restart({ launchIndex: this.launchIndex });
      else this.scene.start('GameOverScene');
    });
  }

  private buttonX(): number { return this.bunkerX + 150; }

  private win(): void {
    this.state = 'won';
    this.endT = 0;
    this.vx = 0;
    gameUi.interactPrompt = null;
    missionState.addScore(GROUND.scoreButton);
    recordStat('buttons');
    if (!this.tookHit) recordStat('flawless');
    if (missionState.endless) { this.boardPlane(); return; }
    missionState.siteDestroyed();
    missionState.hudCue = '';
    haptic(150);
    // Beating the level earns its medal the first time (guns only come from the store, t26).
    const earned = earnLevelAchievement(missionState.level);
    setAtLeast('medals', progress.achieved.length);
    if (earned) {
      gameUi.callout = `ACHIEVEMENT UNLOCKED: ${earned.name.toUpperCase()}`;
      gameUi.calloutExpiry = Date.now() + 4000;
    }
    this.time.delayedCall(900, () => this.finish(true));
  }

  /** Endless: stage cleared at the hangar. Credits, then on to the next random biome's hangar. */
  private boardPlane(): void {
    const cleared = missionState.endlessStage + 1;
    setAtLeast('endlessStage', cleared);
    missionState.hudCue = '';
    gameUi.callout = `STAGE ${cleared} CLEARED`;
    gameUi.calloutExpiry = Date.now() + 1800;
    haptic(150);
    this.music.fadeOut(1);
    this.time.delayedCall(1600, () => {
      missionState.nextEndlessStage();
      gameUi.endlessStage = missionState.endlessStage + 1;
      captureFrame(this, () => this.scene.start('HangarScene', { launchIndex: missionState.endlessStage }));
    });
  }

  /** End of the level: launch aborted (button pressed) or the clock ran out (city lost).
   *  A short result card, then back to the menu. */
  private finish(aborted: boolean): void {
    if (this.endT < 0) return;
    this.endT = -1;
    if (this.state !== 'won') this.state = 'down';
    gameUi.interactPrompt = null;
    if (aborted && missionState.impactClock > 0) {
      missionState.addScore(Math.floor(missionState.impactClock) * SCORE.impactClockSecond);
    }
    if (!aborted) missionState.cityLost();
    this.music.fadeOut(1);
    if (missionState.isGameOver) { this.scene.start('GameOverScene'); return; }
    const left = this.hits / this.maxHits;
    const medal = !aborted ? null : left >= 1 ? 'Gold medal' : left >= 0.5 ? 'Silver medal' : 'Bronze medal';
    gameUi.stageResult = {
      headline: aborted ? 'LAUNCH ABORTED' : 'LAUNCH SUCCEEDED: CITY LOST',
      details: [
        aborted ? 'You hit the button in time' : 'The clock ran out',
        `Score ${missionState.score.toLocaleString('en-US')}`,
        ...(medal ? [medal] : []),
      ],
      next: 'Back to menu',
    };
    this.time.delayedCall(3200, () => {
      gameUi.stageResult = null;
      missionState.endMission();
      this.scene.start('MenuScene');
    });
  }

  // ── HUD state ────────────────────────────────────────────────────────────

  private syncUi(wheel = false): void {
    const g = this.gun(), st = gunStats(g.id), d = gunDef(g.id);
    gameUi.weapon = {
      name: d.name, rarity: gunTier(g.id), ammo: g.ammo, mag: st.mag,
      reload: g.reloadT > 0 ? 1 - g.reloadT / st.reload : -1, slot: this.cur,
    };
    gameUi.wheel = wheel ? {
      slots: this.guns.map(s => s ? { name: gunDef(s.id).name, rarity: gunTier(s.id), ammo: s.ammo, mag: gunStats(s.id).mag } : { name: '', rarity: '', ammo: 0, mag: 0 }),
      highlight: this.wheelHi, equipped: this.cur,
    } : null;
    const it = gameUi.item;
    const count = this.items[this.itemSel];
    if (this.itemOrder.length === 0) gameUi.item = null;
    else if (!it || it.kind !== this.itemSel || it.count !== count || it.all.length !== this.itemOrder.length ||
      it.all.some(a => a.count !== this.items[a.kind as ItemKind])) {
      gameUi.item = {
        kind: this.itemSel, name: toolDef(this.itemSel).name, count,
        all: this.itemOrder.map(k => ({ kind: k, count: this.items[k] })),
      };
    }
    gameUi.inCover = this.cover !== null && this.crouchV > 0.5;
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  private render(time: number): void {
    const cx = this.camX;
    this.backdrop.draw(cx, time);
    this.skyBattle.drawSky(this.skyGfx, time);
    const g = this.worldGfx;
    g.clear();
    this.drawGround(g, cx);
    drawGroundDetail(g, cx, x => this.groundY(x), this.biome.ground, ATMOS[missionState.level] ?? undefined); // t71
    if (missionState.endless) this.drawHangar(g, this.bunkerX - cx, time);
    else this.drawBunker(g, this.bunkerX - cx, time);
    for (const b of this.buildings) if (b.x + b.w > cx - 40 && b.x < cx + W + 40) this.drawBuildingBack(g, b, cx, time);
    this.drawRide(g, cx, time);
    for (const f of this.fires) this.drawScorch(g, f, cx);
    for (const sc of this.scorches) {
      const fade = Math.min(1, sc.t / 2);
      g.fillStyle(C.scorch, 0.45 * fade); g.fillEllipse(sc.x - cx, this.groundY(sc.x) + 2, sc.w, 14);
      g.fillStyle(C.scorch, 0.3 * fade); g.fillEllipse(sc.x - cx, this.groundY(sc.x) + 1, sc.w * 0.55, 8);
    }
    const fg = this.facadeGfx;
    fg.clear();
    for (const b of this.buildings) if (b.x + b.w > cx - 40 && b.x < cx + W + 40) this.drawBuildingFront(fg, b, cx);
    const cg = this.coverGfx;
    cg.clear();
    for (const b of this.boxes) if (b.kind !== 'slab' && b.x + b.w > cx - 20 && b.x < cx + W + 20) this.drawBox(cg, b, cx);

    const a = this.actorGfx, rg = this.roomGfx;
    a.clear(); rg.clear();
    const t = time / 1000;
    const layer = (room: number) => (room >= 0 ? rg : a);
    for (const d of this.drops) this.drawDrop(layer(d.room), d, cx);
    if (this.season) { const season = this.season; for (const tr of this.treats) drawTreat(layer(tr.room), tr.x - cx, tr.y, season, tr.seed, time); }
    for (const e of this.enemies) if (e.x > cx - 120 && e.x < cx + W + 120) this.drawEnemy(layer(e.room), e, cx, t);
    for (const al of this.allies) if (al.x > cx - 120 && al.x < cx + W + 120) this.drawAlly(layer(al.room), al, cx, t);
    this.drawPlayer(layer(this.room), cx, time);

    const bg = this.bulletGfx;
    bg.clear();
    for (const f of this.fires) this.drawFire(bg, f, cx, time);
    for (const th of this.throwables) this.drawDanger(bg, th, cx, time);
    for (const th of this.throwables) this.drawThrowable(bg, th, cx, time);
    this.drawGadgets(bg, cx, time);
    if (this.aimT !== null) this.drawAim(bg, cx, time);
    for (const c of this.casings) this.drawCasing(bg, c, cx);
    for (const bm of this.beams) this.drawBeam(bg, bm.x0 - cx, bm.y0, bm.x1 - cx, bm.y1, bm.t / 0.35);
    for (const b of this.bullets) this.drawBullet(bg, b, cx);
    this.fx.render(cx, time);
    const sg = this.fxGfx;
    for (const sm of this.smokes) this.drawSmoke(sg, sm, cx, time);
  }

  private drawGround(g: Phaser.GameObjects.Graphics, cx: number): void {
    const gr = this.biome.ground;
    // Sample on a world-fixed grid so the drawn surface matches groundY exactly.
    const pts: { x: number; y: number }[] = [];
    for (let wx = Math.floor((cx - SEG) / 10) * 10; wx <= cx + W + SEG; wx += 10) pts.push({ x: wx - cx, y: this.groundY(wx) });
    g.fillStyle(gr.fill, 1);
    g.beginPath(); g.moveTo(pts[0].x, H);
    for (const p of pts) g.lineTo(p.x, p.y);
    g.lineTo(pts[pts.length - 1].x, H); g.closePath(); g.fillPath();
    g.lineStyle(6, gr.surface, 1);
    g.beginPath(); g.moveTo(pts[0].x, pts[0].y + 2);
    for (const p of pts) g.lineTo(p.x, p.y + 2);
    g.strokePath();
    g.fillStyle(gr.band, 1);
    for (let i = 0; i < pts.length; i += 2) g.fillRect(pts[i].x, pts[i].y + 30, 20, 6);
    // Tufts / stones.
    for (let wx = Math.floor(cx / 70) * 70; wx < cx + W + 70; wx += 70) {
      const h = hash01(wx * 0.13);
      if (h < 0.45) continue;
      const sx = wx - cx + h * 30, sy = this.groundY(wx + h * 30) + 1;
      g.fillStyle(gr.decorColor, 1);
      g.fillTriangle(sx - 5, sy, sx, sy - 8 - h * 8, sx + 5, sy);
    }
  }

  private drawBox(g: Phaser.GameObjects.Graphics, b: Box, cx: number): void {
    drawCover(g, b.kind, b.x - cx, b.top, b.w, b.bottom - b.top, this.biome.hangar.local.kit);
  }

  /** Endless goal: an open, lit hangar. */
  private drawHangar(g: Phaser.GameObjects.Graphics, x: number, time: number): void {
    if (x > W + 50 || x < -500) return;
    const gy = this.lowestGround(this.bunkerX - 10, this.bunkerX + 410) + 4, top = gy - 220;
    g.fillStyle(C.concreteDark, 1); g.fillRect(x - 10, top + 40, 420, gy - top - 40);
    g.fillStyle(C.concreteLight, 1);
    g.beginPath(); g.arc(x + 200, top + 120, 215, Math.PI * 1.12, Math.PI * 1.88, false); g.closePath(); g.fillPath();
    g.fillStyle(C.concrete, 1); g.fillRect(x, top + 50, 400, gy - top - 50);
    // Open door and the lit bay inside.
    const dx = x + 40, dw = 300, dt = gy - 150;
    g.fillStyle(C.doorDark, 1); g.fillRect(dx, dt, dw, gy - dt);
    g.fillStyle(C.lamp, 0.12); g.fillTriangle(dx + dw / 2, dt + 6, dx, gy, dx + dw, gy);
    for (let i = 0; i < 3; i++) { g.fillStyle(C.lamp, 1); g.fillRect(dx + 40 + i * 100, dt + 4, 24, 5); }
    for (let i = 0; i < 12; i++) { g.fillStyle(i % 2 ? C.hazard : C.hazardDark, 1); g.fillRect(x + i * 33, top + 52, 33, 10); }
    if (this.state !== 'won') {
      const ay = dt - 40 + Math.sin(time * 0.006) * 6;
      g.fillStyle(C.hazard, 1);
      g.fillTriangle(this.buttonX() - this.camX - 16, ay, this.buttonX() - this.camX + 16, ay, this.buttonX() - this.camX, ay + 22);
    }
  }

  private drawBunker(g: Phaser.GameObjects.Graphics, x: number, time: number): void {
    if (x > W + 50 || x < -500) return;
    const gy = this.lowestGround(this.bunkerX - 20, this.bunkerX + 400) + 4;
    const top = gy - 230;
    // Concrete bunker with a sloped roof, hazard band and open doorway.
    g.fillStyle(C.concreteDark, 1); g.fillRect(x - 10, top + 20, 400, gy - top - 20);
    g.fillStyle(C.concrete, 1); g.fillRect(x, top + 26, 380, gy - top - 26);
    g.fillStyle(C.concreteLight, 1);
    g.fillTriangle(x - 20, top + 30, x + 190, top - 30, x + 400, top + 30);
    for (let i = 0; i < 12; i++) {
      g.fillStyle(i % 2 ? C.hazard : C.hazardDark, 1);
      g.fillRect(x + i * 32, top + 34, 32, 12);
    }
    // Doorway with the console and the big red button inside.
    const dx = x + 90, dw = 140, dt = gy - 150;
    g.fillStyle(C.doorDark, 1); g.fillRect(dx, dt, dw, gy - dt);
    g.fillStyle(C.lamp, 0.15); g.fillTriangle(dx + dw / 2, dt + 6, dx, gy, dx + dw, gy);
    g.fillStyle(C.lamp, 1); g.fillRect(dx + dw / 2 - 10, dt + 4, 20, 5);
    const bx = this.buttonX() - this.camX, fy = this.groundY(this.buttonX());
    g.fillStyle(C.console, 1); g.fillRect(bx - 34, fy - 62, 68, 62 + (gy - fy));
    g.fillStyle(C.consoleLight, 1); g.fillRect(bx - 38, fy - 66, 76, 8);
    g.fillStyle(C.screen, 0.8); g.fillRect(bx - 24, fy - 50, 48, 18);
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.008);
    g.fillStyle(C.buttonGlow, 0.25 + 0.3 * pulse); g.fillCircle(bx, fy - 74, 26);
    g.fillStyle(C.buttonRim, 1); g.fillEllipse(bx, fy - 70, 34, 12);
    const pressed = this.state === 'won' ? 4 : 0;
    g.fillStyle(C.button, 1); g.fillEllipse(bx, fy - 76 + pressed, 26, 12);
    g.fillRect(bx - 13, fy - 76 + pressed, 26, 6 - pressed);
    // Arrow sign pointing at the door until the button is pressed.
    if (this.state !== 'won') {
      const ay = dt - 40 + Math.sin(time * 0.006) * 6;
      g.fillStyle(C.hazard, 1);
      g.fillTriangle(dx + dw / 2 - 16, ay, dx + dw / 2 + 16, ay, dx + dw / 2, ay + 22);
    }
  }

  private shadow(a: Phaser.GameObjects.Graphics, sx: number, wx: number, y: number, w: number): void {
    const gy = this.supportY(wx, y);
    const fade = Math.max(0, 1 - (gy - y) / 400);
    a.fillStyle(C.shadow, 0.24 * fade); a.fillEllipse(sx, gy + 1, w * (0.6 + 0.4 * fade), w * 0.22);
  }

  private drawEnemy(a: Phaser.GameObjects.Graphics, e: Enemy, cx: number, t: number): void {
    const x = e.x - cx;
    if (e.creature === 'ghost' && e.hp <= 0 && !e.rag) {
      // t75: a ghost doesn't fall: it rises, stretches and fades away.
      const f = Math.max(0, 1 - e.deadT * 1.2);
      if (f <= 0) return;
      const k = GROUND.soldierScale * e.look.scale;
      const pose = this.foePose(e, t); pose.alpha = f; pose.dead = null;
      drawCreature(a, 'ghost', x, e.y - e.deadT * 60, e.face, k * (1 + e.deadT * 0.4), pose, e.look.pal, t);
      return;
    }
    if (e.rag) {
      const fade = e.deadT > GROUND.bodyFadeAt ? Math.max(0, 1 - (e.deadT - GROUND.bodyFadeAt)) : 1;
      if (fade > 0) e.rag.draw(a, cx, fade);
      return;
    }
    if (e.st.melee) { this.drawDog(a, e, x, t); return; }
    const pose = this.foePose(e, t);
    if (pose.alpha <= 0) return;
    const k = GROUND.soldierScale * e.look.scale;
    if (e.hp > 0) this.shadow(a, x, e.x, e.y, 12 * k);
    if (e.hitT > 0) pose.alpha *= 0.6;
    if (e.creature) drawCreature(a, e.creature, x, e.y, e.face, k, pose, e.look.pal, t);
    else drawSoldierRig(a, x, e.y, e.face, k, e.look.pal, pose);
    if (e.hp <= 0) return;
    const head = rigHead(x, e.y, e.face, k, pose);
    if (!e.creature) {
      if (e.st.armor) this.drawHeavyArmor(a, head.x, head.y, e.face, k, pose.alpha);
      if (this.season === 'christmas') santaHat(a, head.x, head.y, e.face, k / GROUND.soldierScale, pose.alpha);
      else if (this.season === 'halloween') pumpkinHead(a, head.x, head.y, e.face, k / GROUND.soldierScale, t, pose.alpha);
    }
    if (e.frozenT && e.frozenT > 0) this.drawFrozen(a, x, e.y, this.foeH(e));
    if (e.st.shield) this.drawShield(a, x, e.y, e.face, e.crouch, pose.alpha, e.creature);
    if (e.alertT > 0) this.alertMark(a, head.x, head.y - 34, e.alertT);
    else if (!e.aware && e.sus > 0.04) this.suspicionMark(a, head.x, head.y - 34, e.sus);
    if (e.hp < e.maxHp) this.hpBar(a, x, head.y - 26, e.hp / e.maxHp);
    if (e === this.aimTarget && this.state === 'live' && this.gun().reloadT <= 0) this.headshotMeter(a, head.x, head.y - (e.alertT > 0 || (!e.aware && e.sus > 0.04) ? 74 : 44));
  }

  /** t54: snowball-frozen enemy: an icy blue sheen with frost on top. */
  private drawFrozen(a: Phaser.GameObjects.Graphics, x: number, y: number, h: number): void {
    a.fillStyle(0xa8dcff, 0.35); a.fillRoundedRect(x - 20, y - h - 4, 40, h + 4, 10);
    a.fillStyle(0xffffff, 0.8);
    for (let i = 0; i < 4; i++) a.fillTriangle(x - 16 + i * 10, y - h - 4, x - 10 + i * 10, y - h - 4, x - 13 + i * 10, y - h + 6);
  }

  /** t49: riot shield carried in front: dark panel, lit edge, a viewing slit and a scuffed logo. */
  private drawShield(a: Phaser.GameObjects.Graphics, x: number, y: number, face: 1 | -1, crouch: number, alpha: number, creature: CreatureKind | null = null): void {
    const sx = x + face * 20, top = y - 70 + crouch * 22, bot = y - 4;
    const x0 = face === 1 ? sx - 4 : sx - 8;
    if (creature === 'skeleton') {
      // t75: a coffin lid with a cross and rusty nails.
      a.fillStyle(0x4a2e1e, 0.97 * alpha); a.fillTriangle(x0 - 2, top + 14, x0 + 14, top + 14, x0 + 6, top - 2); a.fillRect(x0 - 2, top + 14, 16, bot - top - 14);
      a.fillStyle(0x2a1a10, alpha); a.fillRect(x0 + 5, top + 12, 3, 22); a.fillRect(x0 + 1, top + 18, 11, 3);
      a.fillStyle(0x8a7a6a, alpha); for (const ny of [top + 8, bot - 6]) { a.fillRect(x0, ny, 2, 2); a.fillRect(x0 + 10, ny, 2, 2); }
      return;
    }
    if (creature === 'elf') {
      // t75: a big gingerbread-man shield with icing and gumdrop buttons.
      const cx = x0 + 6, h = bot - top;
      a.fillStyle(0xb8742e, 0.97 * alpha); a.fillCircle(cx, top + 8, 8); a.fillRoundedRect(cx - 9, top + 14, 18, h - 14, 6);
      a.lineStyle(2, 0xffffff, alpha); a.strokeCircle(cx, top + 8, 6); a.lineBetween(cx - 7, bot - 10, cx + 7, bot - 10);
      a.fillStyle(0xff3a3a, alpha); a.fillCircle(cx, top + 22, 2.4); a.fillStyle(0x3ac86a, alpha); a.fillCircle(cx, top + 30, 2.4);
      a.fillStyle(0x1a1010, alpha); a.fillRect(cx - 3, top + 6, 2, 2); a.fillRect(cx + 2, top + 6, 2, 2);
      return;
    }
    a.fillStyle(0x1e2328, 0.95 * alpha); a.fillRoundedRect(x0, top, 12, bot - top, 4);
    a.fillStyle(0x4a5560, 0.9 * alpha); a.fillRect(face === 1 ? x0 + 9 : x0, top + 3, 3, bot - top - 6);
    a.fillStyle(0x9ab8cc, 0.55 * alpha); a.fillRect(x0 + 3, top + 8, 6, 5);
    a.lineStyle(1.5, 0xd0d4d8, 0.35 * alpha); a.strokeRect(x0 + 3, top + 24, 6, 10);
  }

  /** t49: heavy's plate carrier and face visor over the normal soldier. */
  private drawHeavyArmor(a: Phaser.GameObjects.Graphics, hx: number, hy: number, face: 1 | -1, k: number, alpha: number): void {
    const s = k / GROUND.soldierScale;
    a.fillStyle(0x2a2c2e, 0.95 * alpha); a.fillRoundedRect(hx - 13 * s + face * 2, hy + 12 * s, 26 * s, 30 * s, 5 * s);
    a.fillStyle(0x4a4e52, alpha); a.fillRect(hx - 11 * s + face * 2, hy + 14 * s, 22 * s, 3 * s);
    for (let i = 0; i < 3; i++) { a.fillStyle(0x3c3f42, alpha); a.fillRect(hx - 10 * s + face * 2 + i * 7 * s, hy + 24 * s, 5 * s, 8 * s); }
    a.fillStyle(0x15181a, alpha); a.fillRoundedRect(hx + (face === 1 ? -2 : -9) * s, hy - 4 * s, 11 * s, 8 * s, 2 * s);
    a.fillStyle(0xff5040, 0.8 * alpha); a.fillRect(hx + (face === 1 ? 4 : -7) * s, hy - 1 * s, 3 * s, 2 * s);
  }

  /** t49: attack dog, side view: running gait, open jaw when biting, lies down when killed. */
  private drawDog(a: Phaser.GameObjects.Graphics, e: Enemy, x: number, t: number): void {
    const f = e.face, y = e.y, fur = 0x5a4430, dark = 0x2a2018;
    if (e.hp <= 0) {
      const fade = e.deadT > GROUND.bodyFadeAt ? Math.max(0, 1 - (e.deadT - GROUND.bodyFadeAt)) : 1;
      if (fade <= 0) return;
      a.fillStyle(fur, fade); a.fillEllipse(x, y - 9, 54, 16);
      a.fillStyle(fur, fade); a.fillEllipse(x + f * 30, y - 8, 18, 12);
      a.lineStyle(4, dark, fade);
      for (const lx of [-14, -6, 10, 18]) a.lineBetween(x + f * lx, y - 4, x + f * (lx + 8), y - 1);
      a.lineBetween(x - f * 26, y - 10, x - f * 40, y - 4);
      return;
    }
    this.shadow(a, x, e.x, y, 26);
    const al = e.hitT > 0 ? 0.6 : 1;
    const { hx, hy } = drawDogBody(a, x, y, f, e.move, e.walk, e.recoilT, t, al);
    const head = { x: hx, y: hy };
    if (this.season === 'christmas') antlers(a, hx, hy, f, al);
    if (e.frozenT && e.frozenT > 0) this.drawFrozen(a, x, y, 44);
    if (e.alertT > 0) this.alertMark(a, head.x, head.y - 30, e.alertT);
    if (e.hp < e.maxHp) this.hpBar(a, x, head.y - 24, e.hp / e.maxHp);
    if (e === this.aimTarget && this.state === 'live' && this.gun().reloadT <= 0) this.headshotMeter(a, head.x, head.y - (e.alertT > 0 ? 70 : 40));
  }

  /** t39: the timing meter over the locked-on enemy: a sweeping needle and a green zone. */
  private headshotMeter(a: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const w = HEADSHOT.meterW, h = HEADSHOT.meterH, x0 = x - w / 2;
    const zone = HEADSHOT.zone * w, inZone = this.hsInZone();
    a.fillStyle(0x0a0e12, 0.75); a.fillRoundedRect(x0 - 3, y - 3, w + 6, h + 6, 4);
    a.fillStyle(0x3a4450, 0.9); a.fillRect(x0, y, w, h);
    a.fillStyle(inZone ? 0x7dff9a : 0x2fbf5a, 1); a.fillRect(x - zone / 2, y, zone, h);
    // Crosshair head mark on the left so it reads as "headshot".
    a.lineStyle(1.5, 0xffffff, 0.8); a.strokeCircle(x0 - 12, y + h / 2, 5);
    a.lineBetween(x0 - 19, y + h / 2, x0 - 5, y + h / 2); a.lineBetween(x0 - 12, y + h / 2 - 7, x0 - 12, y + h / 2 + 7);
    const nx = x0 + this.hsNeedle() * w;
    a.fillStyle(0xffffff, 1); a.fillRect(nx - 1.5, y - 4, 3, h + 8);
    if (this.hsFlash > 0) { a.fillStyle(0x7dff9a, this.hsFlash * 1.6); a.fillRoundedRect(x0 - 6, y - 6, w + 12, h + 12, 6); }
  }

  /** Yellow "!" over a soldier who just spotted you (drawn with shapes, not text). */
  private alertMark(a: Phaser.GameObjects.Graphics, x: number, y: number, t: number): void {
    const pop = Math.min(1, Math.max(0.4, (FOE_AI.alertTime - t) * 8 + 0.4));
    const s = 1.5 * pop;
    a.fillStyle(C.alertEdge, 0.9); a.fillRoundedRect(x - 6 * s, y - 13 * s, 12 * s, 27 * s, 3 * s);
    a.fillStyle(C.alertMark, 1);
    a.fillRect(x - 2.5 * s, y - 11 * s, 5 * s, 14 * s);
    a.fillCircle(x, y + 8 * s, 2.8 * s);
  }

  /** Stealth meter over an enemy who is watching you: an outlined "!" that fills from the bottom. */
  private suspicionMark(a: Phaser.GameObjects.Graphics, x: number, y: number, f: number): void {
    const s = 1.3;
    a.fillStyle(C.alertEdge, 0.75); a.fillRoundedRect(x - 6 * s, y - 13 * s, 12 * s, 27 * s, 3 * s);
    a.fillStyle(C.alertMark, 0.28);
    a.fillRect(x - 2.5 * s, y - 11 * s, 5 * s, 14 * s); a.fillCircle(x, y + 8 * s, 2.8 * s);
    // Filled part: the dot first, then the bar upward.
    const h = 14 * s, fill = Math.min(1, f);
    a.fillStyle(C.alertMark, 1);
    if (fill > 0.15) a.fillCircle(x, y + 8 * s, 2.8 * s);
    const bar = Math.max(0, (fill - 0.15) / 0.85) * h;
    if (bar > 0) a.fillRect(x - 2.5 * s, y - 11 * s + h - bar, 5 * s, bar);
  }

  // ── Buildings (drawing lives in models/GroundBuildings) ─────────────────

  private rackGun = (x: number): GunId | null => {
    for (const e of this.enemies) if (!e.armed && e.rackX === x) return e.st.gun;
    return null;
  };

  private drawBuildingBack(g: Phaser.GameObjects.Graphics, b: Building, cx: number, time: number): void {
    drawBuildingBack(g, b, cx, time, this.biome.building, this.rackGun, FOE_GUN);
  }

  private drawBuildingFront(g: Phaser.GameObjects.Graphics, b: Building, cx: number): void {
    drawBuildingFront(g, b, cx, this.biome.building, BUILDINGS.fade, BUILDINGS.doorH);
    if (this.season) {
      buildingFestive(g, this.season, b.x - cx, b.w, sx => ceilAt(b, sx + cx) - 12, b.floor, doorXs(b).map(d => d - cx), BUILDINGS.doorH, this.time0, 1 - b.fade * BUILDINGS.fade);
    }
  }

  private hpBar(a: Phaser.GameObjects.Graphics, x: number, y: number, f: number): void {
    a.fillStyle(0x000000, 0.5); a.fillRect(x - 22, y, 44, 6);
    a.fillStyle(f > 0.5 ? 0x5fd17a : f > 0.25 ? 0xffc23d : 0xff4b3e, 1); a.fillRect(x - 21, y + 1, 42 * f, 4);
  }

  private playerPose(time: number): SoldierPose {
    const g = this.gun(), st = gunStats(g.id);
    const p = basePose(g.id, this.state === 'won' ? (this.face === 1 ? 0.5 : Math.PI - 0.5) : this.aim, time);
    p.walk = this.phase;
    p.move = this.onGround ? Math.min(1, Math.abs(this.vx) / GROUND.walkSpeed) : 0;
    p.crouch = this.crouchV;
    p.air = this.state === 'chute' ? 0.4 : this.onGround || this.state === 'down' ? null : Phaser.Math.Clamp(this.vy / 900, -1, 1);
    p.recoil = this.recoilT / SOLDIER_ANIM.recoilTime;
    p.flinch = this.flinchT / FOE_AI.flinchTime;
    p.land = this.landT / SOLDIER_ANIM.landTime;
    p.throwT = this.throwT;
    p.reload = g.reloadT > 0 ? 1 - g.reloadT / st.reload : null;
    p.relaxed = this.state === 'won';
    p.dead = this.state === 'down' ? this.endT / 0.4 : null;
    p.deadDir = -1;
    p.flash = this.flash > 0;
    p.slope = this.onGround && this.onSlope(this.px, this.py) ? this.slopeAt(this.px) : 0;
    p.armor = this.armor;
    this.motion.apply(p);
    return p;
  }

  private drawPlayer(a: Phaser.GameObjects.Graphics, cx: number, time: number): void {
    if (this.invuln > 0 && this.state === 'live' && Math.floor(time / 80) % 2 === 0) return;
    if (this.playerRag) { this.playerRag.draw(a, cx, 1); return; }
    const x = this.px - cx, y = this.py, pal = this.pal, k = GROUND.soldierScale;
    if (this.state !== 'down') this.shadow(a, x, this.px, y, 12 * k);
    if (this.state === 'chute') {
      // Canopy and lines.
      const sway = Math.sin(time * 0.003) * 6;
      const top = y - 23 * k;
      a.lineStyle(2.5, C.chuteLine, 0.9);
      a.lineBetween(x - 2.5 * k, y - 13 * k, x - 16 * k + sway, top);
      a.lineBetween(x + 2.5 * k, y - 13 * k, x + 16 * k + sway, top);
      a.fillStyle(C.chute, 1); a.slice(x + sway, top + 4, 17 * k, Math.PI, 0, false); a.fillPath();
      a.fillStyle(C.chuteStripe, 1);
      a.beginPath(); a.slice(x + sway, top + 4, 17 * k, Math.PI * 1.4, Math.PI * 1.6, false); a.closePath(); a.fillPath();
    }
    const pp = this.playerPose(time / 1000);
    drawSoldierRig(a, x, y, this.face, k, pal, pp);
    if (this.season) {
      const h = rigHead(x, y, this.face, k, pp);
      if (this.season === 'christmas') santaHat(a, h.x, h.y, this.face, k / GROUND.soldierScale, pp.alpha);
      else witchHat(a, h.x, h.y, this.face, k / GROUND.soldierScale, pp.alpha);
    }
  }

  private drawDrop(a: Phaser.GameObjects.Graphics, d: Drop, cx: number): void {
    if (d.t > 7) return;
    const t = new Xform(a, d.x - cx, d.y, d.rot, 1, GROUND.soldierScale * 0.8);
    drawGun(t, d.gun, 0, FOE_GUN);
  }

  private drawThrowable(g: Phaser.GameObjects.Graphics, t: Throwable, cx: number, time: number): void {
    const x = t.x - cx, y = t.y - 8;
    const c = Math.cos(t.rot), s = Math.sin(t.rot);
    const at = (lx: number, ly: number) => ({ x: x + lx * c - ly * s, y: y + lx * s + ly * c });
    if (t.kind === 'frag') {
      // Ribbed body, fuse cap, spoon lever and pull ring; a spark fizzes from the fuse.
      g.fillStyle(C.grenadeDark, 1); g.fillEllipse(x, y + 1, 15, 18);
      g.fillStyle(C.grenade, 1); g.fillEllipse(x, y, 13, 16);
      g.fillStyle(C.grenadeHi, 1); g.fillEllipse(x - 2.5, y - 3, 4, 6);
      g.lineStyle(1.2, C.grenadeDark, 0.9);
      for (const ly of [-3, 1.5]) { const p0 = at(-6, ly), p1 = at(6, ly); g.lineBetween(p0.x, p0.y, p1.x, p1.y); }
      const p0 = at(0, -6), p1 = at(0, 7); g.lineBetween(p0.x, p0.y, p1.x, p1.y);
      const cap = at(0, -9);
      g.fillStyle(C.grenadeBand, 1); g.fillRect(cap.x - 3.5, cap.y - 2.5, 7, 5);
      const l0 = at(2, -10), l1 = at(6, -3);
      g.lineStyle(2, C.grenadeLever, 1); g.lineBetween(l0.x, l0.y, l1.x, l1.y);
      if (t.enemy || t.t < 0.25) { const r = at(-4, -10); g.lineStyle(1.4, C.grenadePin, 1); g.strokeCircle(r.x, r.y, 2.4); }
      const sp = at(0, -12), fl = Math.sin(time * 0.06) * 0.5 + 0.5;
      g.fillStyle(C.spark, 0.9); g.fillCircle(sp.x, sp.y, 1.6 + fl * 1.4);
      // Blinks faster as the fuse runs down.
      if (Math.sin(time * 0.001 * (8 + (2 - Math.max(0, t.fuse)) * 14)) > 0.3) { g.fillStyle(C.fuseLight, 1); g.fillCircle(sp.x, sp.y, 2.4); }
    } else if (t.kind === 'mine') {
      // t50: flat disc with pressure plate; blinks red once armed.
      const yy = t.y - 4;
      g.fillStyle(0x2e3324, 1); g.fillEllipse(x, yy, 26, 10);
      g.fillStyle(0x4a5236, 1); g.fillEllipse(x, yy - 2, 20, 7);
      g.fillStyle(0x6a6e5a, 1); g.fillRect(x - 4, yy - 6, 8, 3);
      const armed = t.resting && t.t >= ITEMS.mineArm;
      if (armed && Math.sin(time * 0.012) > 0.3) { g.fillStyle(0xff3020, 0.35); g.fillCircle(x + 8, yy - 3, 6); g.fillStyle(0xff3020, 1); g.fillCircle(x + 8, yy - 3, 2); }
    } else if (t.kind === 'airstrike') {
      // t50: red smoke marker can.
      const p0 = at(0, -8), p1 = at(0, 8);
      g.lineStyle(11, 0x8a2a22, 1); g.lineBetween(p0.x, p0.y, p1.x, p1.y);
      const b0 = at(-5.5, -1), b1 = at(5.5, -1);
      g.lineStyle(3, 0xf0d0c0, 1); g.lineBetween(b0.x, b0.y, b1.x, b1.y);
      if (t.fuse < ITEMS.strikeFuse * 0.6) { const cap = at(0, -10); g.fillStyle(0xd84a3a, 0.6); g.fillCircle(cap.x, cap.y - 4, 4 + Math.sin(time * 0.02) * 1.5); }
    } else if (t.kind === 'smoke') {
      const p0 = at(0, -8), p1 = at(0, 8);
      g.lineStyle(11, C.smokeCan, 1); g.lineBetween(p0.x, p0.y, p1.x, p1.y);
      const b0 = at(-5.5, -1), b1 = at(5.5, -1);
      g.lineStyle(3, C.smokeBand, 1); g.lineBetween(b0.x, b0.y, b1.x, b1.y);
      const cap = at(0, -10); g.fillStyle(C.grenadeBand, 1); g.fillCircle(cap.x, cap.y, 2.6);
      if (t.fuse < ITEMS.smokeFuse * 0.6) { g.fillStyle(C.smoke, 0.6); g.fillCircle(cap.x, cap.y - 4, 4 + Math.sin(time * 0.02) * 1.5); }
    } else {
      g.lineStyle(7, C.bottle, 1); g.lineBetween(x - c * 9, t.y - s * 9, x + c * 9, t.y + s * 9);
      g.fillStyle(C.bottleRag, 1); g.fillCircle(x + c * 10, t.y + s * 10, 2.5);
      g.fillStyle(C.fireMid, 0.9); g.fillCircle(x + c * 13, t.y + s * 13, 4 + Math.sin(time * 0.05) * 1.5);
    }
  }

  /** Red danger ring on the ground showing a live frag's blast area (yours and theirs). */
  private drawDanger(g: Phaser.GameObjects.Graphics, t: Throwable, cx: number, time: number): void {
    if (t.kind !== 'frag') return;
    const gx = t.x - cx, gy = this.groundY(t.x) + 2, r = ITEMS.fragRadius;
    const urgent = 1 - Math.max(0, Math.min(1, t.fuse / ITEMS.fragFuse));
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.001 * (6 + urgent * 18));
    g.fillStyle(C.dangerFill, 0.08 + 0.1 * pulse); g.fillEllipse(gx, gy, r * 2, r * 0.36);
    g.lineStyle(3, C.dangerRing, 0.55 + 0.4 * pulse); g.strokeEllipse(gx, gy, r * 2, r * 0.36);
    g.lineStyle(2, C.dangerRing, 0.9); g.strokeEllipse(gx, gy, 26, 8);
  }

  /** Holding J: dotted arc and a red marker where the throw will land. */
  private drawAim(g: Phaser.GameObjects.Graphics, cx: number, time: number): void {
    const pr = this.predictThrow(this.aimPower());
    pr.pts.forEach((p, i) => {
      const f = 1 - i / Math.max(1, pr.pts.length);
      g.fillStyle(C.aimDot, 0.35 + 0.5 * f); g.fillCircle(p.x - cx, p.y, 3);
    });
    const ex = pr.end.x - cx, ey = pr.end.y + 2;
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.01);
    if (this.itemSel === 'frag') {
      const r = ITEMS.fragRadius;
      g.fillStyle(C.dangerFill, 0.12); g.fillEllipse(ex, ey, r * 2, r * 0.36);
      g.lineStyle(2, C.dangerRing, 0.5); g.strokeEllipse(ex, ey, r * 2, r * 0.36);
    } else if (this.itemSel === 'molotov') {
      g.fillStyle(C.dangerFill, 0.12); g.fillEllipse(ex, ey, ITEMS.burnWidth, 18);
    } else if (this.itemSel === 'smoke') {
      g.lineStyle(2, C.smoke, 0.6); g.strokeEllipse(ex, ey, ITEMS.smokeRadius * 1.6, 30);
    }
    g.lineStyle(4, C.dangerRing, 0.95); g.strokeEllipse(ex, ey, 34 + pulse * 6, 11 + pulse * 2);
    g.fillStyle(C.dangerRing, 1); g.fillCircle(ex, ey, 4);
    g.lineStyle(2, C.dangerRing, 0.9);
    g.lineBetween(ex, ey - 26, ex, ey - 10);
    g.fillTriangle(ex - 6, ey - 14, ex + 6, ey - 14, ex, ey - 6);
  }

  /** A drifting smoke cloud: overlapping soft puffs that thin out at the end. */
  private drawSmoke(g: Phaser.GameObjects.Graphics, sm: Smoke, cx: number, time: number): void {
    const age = ITEMS.smokeSecs - sm.t, r = ITEMS.smokeRadius;
    const grow = Math.min(1, age / 0.8), fade = Math.min(1, sm.t / 1.5);
    for (let i = 0; i < 14; i++) {
      const h1 = hash01(sm.seed + i * 3.7), h2 = hash01(sm.seed + i * 9.1);
      const ox = (h1 - 0.5) * r * 1.5 * grow + Math.sin(time * 0.0006 + i) * 10;
      const oy = -h2 * r * 0.9 * grow - age * 4;
      const rad = (28 + h2 * 34) * (0.5 + 0.5 * grow);
      const col = i % 3 === 0 ? C.smokeDark : C.smoke;
      g.fillStyle(col, 0.22 * fade); g.fillCircle(sm.x - cx + ox, sm.y + oy, rad * 1.3);
      g.fillStyle(col, 0.38 * fade); g.fillCircle(sm.x - cx + ox, sm.y + oy, rad * 0.85);
    }
  }

  private drawScorch(g: Phaser.GameObjects.Graphics, f: Fire, cx: number): void {
    g.fillStyle(C.scorch, 0.35); g.fillEllipse(f.x - cx, this.groundY(f.x) + 2, f.w, 12);
  }

  private drawFire(g: Phaser.GameObjects.Graphics, f: Fire, cx: number, time: number): void {
    const fade = Math.min(1, f.t / 0.8);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const wx = f.x - f.w / 2 + (i + 0.5) * (f.w / n);
      const gy = this.groundY(wx) + 2, sx = wx - cx;
      const fl = Math.sin(time * 0.012 + i * 1.7) * 0.5 + 0.5;
      const h = (30 + fl * 26) * fade * (1 - Math.abs(i - (n - 1) / 2) / n);
      g.fillStyle(C.fireOuter, 0.85); g.fillTriangle(sx - 12, gy, sx + 12, gy, sx + (fl - 0.5) * 8, gy - h);
      g.fillStyle(C.fireMid, 0.9); g.fillTriangle(sx - 8, gy, sx + 8, gy, sx + (fl - 0.5) * 6, gy - h * 0.7);
      g.fillStyle(C.fireCore, 0.9); g.fillTriangle(sx - 4, gy, sx + 4, gy, sx, gy - h * 0.4);
      if (fl > 0.85) { g.fillStyle(C.ember, 0.9); g.fillCircle(sx + (fl - 0.9) * 40, gy - h - 8, 1.8); }
    }
  }

  /** t50: drones, red marker smoke and the strike jet with its falling bombs. */
  private drawGadgets(g: Phaser.GameObjects.Graphics, cx: number, time: number): void {
    for (const s of this.strikes) {
      if (s.t > 0) {
        // Red smoke billowing up from the marker.
        const gy = this.groundY(s.x), x = s.x - cx;
        for (let i = 0; i < 7; i++) {
          const k = ((time * 0.0006 + i / 7) % 1), r = 8 + k * 30;
          g.fillStyle(0xd84a3a, 0.45 * (1 - k)); g.fillCircle(x + Math.sin(i * 2.3 + time * 0.002) * 12 * k + k * 30, gy - 10 - k * 150, r);
        }
      } else {
        drawJet(g, this.strikeJetX(s) - cx, 140, ALLY_JET, { facing: 1, rot: 0, scale: NEAR_JETS.scale, thrust: 1, time });
      }
    }
    for (const b of this.bombs) {
      const x = b.x - cx, a = Math.atan2(b.vy, b.vx), ca = Math.cos(a), sa = Math.sin(a);
      g.lineStyle(8, 0x3a4030, 1); g.lineBetween(x - ca * 10, b.y - sa * 10, x + ca * 8, b.y + sa * 8);
      g.fillStyle(0x3a4030, 1); g.fillCircle(x + ca * 8, b.y + sa * 8, 4);
      g.fillStyle(0x6a705a, 1); g.fillTriangle(x - ca * 10, b.y - sa * 10, x - ca * 16 - sa * 6, b.y - sa * 16 + ca * 6, x - ca * 16 + sa * 6, b.y - sa * 16 - ca * 6);
    }
    for (const d of this.drones) {
      const x = d.x - cx, y = d.y, tilt = Phaser.Math.Clamp(d.vx / 600, -0.35, 0.35);
      const c = Math.cos(tilt), s = Math.sin(tilt);
      const at = (lx: number, ly: number) => ({ x: x + lx * c - ly * s, y: y + lx * s + ly * c });
      const l = at(-18, -4), r = at(18, -4);
      g.lineStyle(3, 0x30343a, 1); g.lineBetween(l.x, l.y, r.x, r.y);
      for (const p of [l, r]) {
        g.fillStyle(0xc8d0d8, 0.35); g.fillEllipse(p.x, p.y - 3, 22 + Math.sin(time * 0.09) * 3, 4);
        g.fillStyle(0x30343a, 1); g.fillRect(p.x - 1.5, p.y - 4, 3, 4);
      }
      g.fillStyle(0x3c424a, 1); g.fillRoundedRect(x - 10, y - 6, 20, 10, 3);
      g.fillStyle(0x5a626c, 1); g.fillRect(x - 8, y - 6, 16, 2);
      const cam = at(d.face * 4, 7); g.fillStyle(0x15181c, 1); g.fillCircle(cam.x, cam.y, 3.5);
      g.fillStyle(0x66d0ff, 1); g.fillCircle(cam.x + d.face, cam.y, 1.3);
      if (Math.sin(time * 0.015) > 0) { g.fillStyle(d.t < 3 ? 0xff4030 : 0x40ff70, 1); g.fillCircle(x - d.face * 8, y - 2, 1.6); }
    }
  }

  /** Tracers (t28): a soft glow, a tail that fades out behind, and a white-hot head. Rockets have a
   *  body with fins, a flickering exhaust and a smoke trail (puffs added while flying). */
  private drawBullet(g: Phaser.GameObjects.Graphics, b: Bullet, cx: number): void {
    const x = b.x - cx, sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, nx = -uy, ny = ux;
    if (b.gun === 'rocket') {
      const fl = 6 + Math.sin(this.time0 * 0.06) * 2.5;
      g.fillStyle(C.rocketFlame, 0.35); g.fillCircle(x - ux * 22, b.y - uy * 22, fl * 1.8);
      g.fillStyle(C.rocketFlame, 0.95); g.fillTriangle(x - ux * 16 + nx * 3, b.y - uy * 16 + ny * 3, x - ux * 16 - nx * 3, b.y - uy * 16 - ny * 3, x - ux * (22 + fl), b.y - uy * (22 + fl));
      g.lineStyle(7, C.rocket, 1); g.lineBetween(x - ux * 16, b.y - uy * 16, x - ux * 2, b.y - uy * 2);
      g.fillStyle(C.rocket, 1); g.fillTriangle(x, b.y, x - ux * 6 + nx * 3.5, b.y - uy * 6 + ny * 3.5, x - ux * 6 - nx * 3.5, b.y - uy * 6 - ny * 3.5);
      g.fillStyle(C.gunMetal, 1);
      g.fillTriangle(x - ux * 13, b.y - uy * 13, x - ux * 18 + nx * 7, b.y - uy * 18 + ny * 7, x - ux * 17, b.y - uy * 17);
      g.fillTriangle(x - ux * 13, b.y - uy * 13, x - ux * 18 - nx * 7, b.y - uy * 18 - ny * 7, x - ux * 17, b.y - uy * 17);
      return;
    }
    if (b.beam) { this.drawBeam(g, b.beam.x - cx, b.beam.y, x, b.y, 1); return; }
    if (b.flame) {
      // t48: a ball of fire that grows, cools from white-yellow to red and turns to smoke.
      const age = 1 - Math.max(0, b.life) / 0.48, r = 5 + age * 16, fl = Math.sin(this.time0 * 0.05 + b.x * 0.1) * 0.15;
      if (age > 0.7) { g.fillStyle(0x3a3430, 0.25 * (1 - age) * 3); g.fillCircle(x, b.y - 4, r * 1.2); }
      g.fillStyle(C.fireOuter, 0.35 * (1 - age * 0.6)); g.fillCircle(x, b.y, r * (1.25 + fl));
      g.fillStyle(C.fireMid, 0.7 * (1 - age * 0.7)); g.fillCircle(x, b.y, r * 0.8);
      if (age < 0.6) { g.fillStyle(C.fireCore, 0.9 * (1 - age)); g.fillCircle(x, b.y, r * 0.45); }
      return;
    }
    if (b.gun === 'crossbow') {
      // Bolt: shaft, broadhead and red fletching along its (falling) flight path.
      g.lineStyle(2.4, 0x8a6a3a, 1); g.lineBetween(x - ux * 26, b.y - uy * 26, x, b.y);
      g.fillStyle(0xd0d4da, 1); g.fillTriangle(x + ux * 6, b.y + uy * 6, x + nx * 3, b.y + ny * 3, x - nx * 3, b.y - ny * 3);
      g.fillStyle(0xc84a3a, 1);
      g.fillTriangle(x - ux * 26, b.y - uy * 26, x - ux * 19 + nx * 4, b.y - uy * 19 + ny * 4, x - ux * 19, b.y - uy * 19);
      g.fillTriangle(x - ux * 26, b.y - uy * 26, x - ux * 19 - nx * 4, b.y - uy * 19 - ny * 4, x - ux * 19, b.y - uy * 19);
      return;
    }
    if (b.gun === 'pumpkin') {
      // t54: a tumbling lit jack-o-lantern trailing sparks.
      const r = 9, sp = this.time0 * 0.015;
      g.fillStyle(0xff9a30, 0.25); g.fillCircle(x, b.y, r * 1.8);
      g.fillStyle(0xd86a10, 1); g.fillEllipse(x - 4, b.y, r * 1.1, r * 1.8); g.fillEllipse(x + 4, b.y, r * 1.1, r * 1.8);
      g.fillStyle(0xff8a20, 1); g.fillEllipse(x, b.y, r * 1.3, r * 1.9);
      g.fillStyle(0x3a6a2a, 1); g.fillRect(x + Math.cos(sp) * 6 - 1.5, b.y + Math.sin(sp) * 6 - 9, 3, 4);
      g.fillStyle(0xffe060, 1); g.fillTriangle(x - 5, b.y - 1, x - 1, b.y - 1, x - 3, b.y - 5); g.fillTriangle(x + 1, b.y - 1, x + 5, b.y - 1, x + 3, b.y - 5);
      g.fillTriangle(x - 5, b.y + 2, x + 5, b.y + 2, x, b.y + 6);
      return;
    }
    if (b.gun === 'snowball') {
      g.fillStyle(0xffffff, 0.3); g.fillCircle(x - ux * 8, b.y - uy * 8, 6);
      g.fillStyle(0xf4f8fc, 1); g.fillCircle(x, b.y, 6);
      g.fillStyle(0xc8dcec, 1); g.fillCircle(x + 1.5, b.y + 1.5, 3.5);
      return;
    }
    if (b.gun === 'gl') {
      // Tumbling grenade shell with a blinking fuse light.
      const r = this.time0 * 0.02, ca = Math.cos(r) * 7, sa = Math.sin(r) * 7;
      g.lineStyle(9, 0x4a5236, 1); g.lineBetween(x - ca, b.y - sa, x + ca, b.y + sa);
      g.fillStyle(0xb0a070, 1); g.fillCircle(x + ca, b.y + sa, 4.5);
      if (Math.sin(this.time0 * 0.04) > 0) { g.fillStyle(0xff4030, 1); g.fillCircle(x - ca * 0.6, b.y - sa * 0.6, 2); }
      return;
    }
    if (b.bolt?.orb) {
      // t75: a creature's magic bolt: glowing orb with a sparkly fading trail.
      const c = b.bolt.color, wob = Math.sin(this.time0 * 0.03 + b.ox) * 2;
      for (let i = 4; i >= 1; i--) { g.fillStyle(c, 0.12 * (5 - i)); g.fillCircle(x - ux * i * 7, b.y - uy * i * 7 + wob * (i / 4), 6 - i); }
      g.fillStyle(c, 0.3); g.fillCircle(x, b.y, 9);
      g.fillStyle(c, 1); g.fillCircle(x, b.y, 4.5);
      g.fillStyle(0xffffff, 1); g.fillCircle(x, b.y, 2);
      return;
    }
    const laser = b.gun === 'laser';
    const len = laser ? 70 : Math.min(46, sp * 0.028) + (b.enemy ? 6 : 10);
    const col = laser ? C.laser : b.bolt ? b.bolt.color : b.enemy ? C.enemyBullet : C.playerBullet;
    // Glow, then the tail in 3 fading steps, then the hot core at the head.
    g.lineStyle(laser ? 10 : 7, col, 0.14); g.lineBetween(x - ux * len, b.y - uy * len, x, b.y);
    for (let i = 0; i < 3; i++) {
      const a0 = len * (1 - i / 3), a1 = len * (1 - (i + 1) / 3);
      g.lineStyle(laser ? 3.4 : 2.6, col, 0.25 + i * 0.3);
      g.lineBetween(x - ux * a0, b.y - uy * a0, x - ux * a1, b.y - uy * a1);
    }
    g.lineStyle(laser ? 2.4 : 2, 0xffffff, 0.95); g.lineBetween(x - ux * len * 0.28, b.y - uy * len * 0.28, x, b.y);
    g.fillStyle(0xffffff, 0.9); g.fillCircle(x, b.y, laser ? 2.2 : 1.6);
  }

  /** t48: railgun beam: wide blue glow, white core and a spiral of small rings along it; k fades it out. */
  private drawBeam(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, k: number): void {
    g.lineStyle(18 * k + 4, 0x7ab8ff, 0.18 * k); g.lineBetween(x0, y0, x1, y1);
    g.lineStyle(6 * k + 1, 0x9ad8ff, 0.6 * k); g.lineBetween(x0, y0, x1, y1);
    g.lineStyle(2, 0xffffff, k); g.lineBetween(x0, y0, x1, y1);
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d;
    g.lineStyle(1.5, 0xc8ecff, 0.7 * k);
    for (let s = 20; s < d; s += 26) {
      const w = Math.sin(s * 0.25 + this.time0 * 0.02) * 7 * (1.4 - k);
      g.strokeCircle(x0 + ux * s - uy * w, y0 + uy * s + ux * w, 3 + (1 - k) * 6);
    }
  }

  private drawCasing(g: Phaser.GameObjects.Graphics, c: Casing, cx: number): void {
    const a = c.t > 2.2 ? Math.max(0, 1 - (c.t - 2.2) / 0.8) : 1;
    const l = c.big ? 7 : 5, w = c.big ? 3 : 2.2;
    const x = c.x - cx, ca = Math.cos(c.rot) * l / 2, sa = Math.sin(c.rot) * l / 2;
    g.lineStyle(w, C.brass, a); g.lineBetween(x - ca, c.y - sa, x + ca, c.y + sa);
    g.lineStyle(w * 0.5, C.brassHi, a); g.lineBetween(x - ca * 0.6, c.y - sa * 0.6 - 0.6, x + ca * 0.6, c.y + sa * 0.6 - 0.6);
  }

  shutdown(): void {
    this.music.stop();
    gameUi.hullMax = 0;
    gameUi.hullLabel = 'Hull';
    gameUi.weapon = null;
    gameUi.wheel = null;
    gameUi.item = null;
    gameUi.inCover = false;
    gameUi.interactPrompt = null;
    gameUi.contextualHint = null;
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.touchControls?.destroy();
  }
}

