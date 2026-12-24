import { Explored } from "./explored";
import { RIG_BIT_HEIGHT, RIG_RISER } from "../art/rig";
import { BONE_KINDS, type BoneKind } from "../art/bones";
import { debrisColors, sternStretch, bumperShape, hasBumpers } from "../art/sub";
import { kelpHeight } from "../art/scenery";
import { Input } from "./input";
import { World, FLOOR_SLOT, CHEST_SLOT, MAX_SLOPE, CLIMB_PROBE, climbPace, type Creature, type ItemInst } from "./world";
import { updateWreckFx } from "./wreckfx";
import { updateCreature } from "./creatures";
import { tickReplacements } from "./hunting";
import { clearShip } from "./surfacing";
import { DAY_SECONDS, NOON, START_DAY, daylight } from "../render/daylight";
import { rainAt } from "../render/weather";
import { AudioManager, distanceGain } from "./audio";
import { allAchievementsEarned, fullyUpgraded, loadSave, newSave, writeSave, type GearToggle, type Difficulty, type SaveData, type SwitchMode } from "./save";
import { CLEANUP_BONUS, GEAR, TRASH_GIFTS, STATS, UPGRADES, topLevel, UPGRADE_ORDER, WEIGHTS, stockAt, type GearId, type Loadout, type UpgradeId } from "../data/upgrades";
import { WetSub } from "../render/wetSub";
import { ULYSSES_REACH, ULYSSES_TAIL, ULYSSES_WEIGHTS } from "../art/ulysses";
import { weightMounts, WEIGHT_Y, GATE_THRUSTER_BUBBLES, ELECTROLYSIS_VENT, challengerBase, challengerWeights } from "../art/sub";
import { ITEMS, ITEM_KINDS, REGROW_KINDS, type ItemKind } from "../data/items";
import { ZONES, VESSEL_ICE, type WreckKind } from "../data/zones";
import { SKINS, SHARK_DEPTH_RATING, CAPSULE_DEATHS, ULYSSES_ZONE, ULYSSES_UNLOCKABLE, ULYSSES_DIVE_ZOOM, ULYSSES_DEPTH_RATING, CHALLENGER_DEPTH_RATING, type SkinId } from "../data/skins";
import { CREATURES, CREATURE_EXTENT, ORCA_TILT, creatureRadius, isReefFish, sonarDot, whalePitch, type CreatureKind, type SonarDot } from "../data/creatures";
import { Clingers, type Host } from "./clingers";
import { BESTIARY } from "../data/bestiary";
import { SHARK_REST_Y } from "../art/hammerhead";
import { leviathanSpine } from "../data/leviathan";
import { routesFrom, PORTALS, type Portal, type Endpoint, type Side } from "../data/routes";
import {
  BREATH_TIME,
  MAP_REVEAL_RADIUS,
  MAP_BLIND_DEPTH,
  LAMP_HOLD_TIME,
  DEPTH_HOLD_DRAIN,
  HOLD_COAST_M,
  HOLD_MOTOR_VOLUME,
  BOOST_ENGINE_VOLUME,
  BOOST_ENGINE_PITCH,
  RADIO_FX_SWITCH,
  SHIP_MARGIN,
  LAMP_PITCH_DOWN,
  LAMP_PITCH_FORWARD,
  LAMP_SWAY_IDLE,
  LAMP_SWAY_STEER,
  LAMP_TILT_RATE,
  LAMP_AIM_RATE,
  MONSTER_DEPTH,
  MONSTER_SCALE,
  MONSTER_TRAIL,
  MONSTER_WATCH_DEPTH,
  SWALLOW_CLOSE,
  GLITCH_TIME,
  BOOST_SPEED,
  SUB_BOOST_SPEED,
  HOOK_TIME,
  HOOK_RETRACT_DEPTH,
  HOOK_DROP_DEPTH,
  BOOST_ZOOM,
  DEBUG_ZOOM,
  DEATH_GLITCH_DELAY,
  CRACK_TIME,
  GLITCH_GAP,
  SWALLOW_SHUT,
  MONSTER_WAIT,
  WEIGHT_HEARING_MARGIN,
  SINK_FAST,
  SINK_RAMP_M,
  SINK_SLOW,
  IMPLODE_COLLAPSE,
  IMPLODE_MESSAGE,
  LOW_AIR,
  CANDLE_AIR,
  CANDLE_AIR_SHALLOW,
  CANDLE_MIN_DEPTH,
  FLICKER_TIME,
  LAMP_ON_DEPTH_DAY,
  LAMP_ON_DEPTH_NIGHT,
  SONAR_ON_DEPTH_DAY,
  SONAR_ON_DEPTH_NIGHT,
  SWITCH_SLACK,
  LAMP_ON_DEPTH_OPEN,
  SONAR_ON_DEPTH_OPEN,
  MAX_CANVAS_PIXELS,
  MAX_FPS,
  SPEECH_TIME,
  SPEECH_WRAP_EXTRA,
  PX_PER_M,
  SUB_DOCK_OFFSET,
  SHARK_SONAR_RANGE,
  DOCK_RANGE,
HOIST_HEIGHT,
HOIST_LOWER_TIME,
HOIST_RAISE_TIME,
HOIST_RELEASE,
  SUB_RADIUS,
  SONAR_RAYS,
  SONAR_RING_SPEED,
  TREASURE_DETECT_RANGE,
  VALUABLE_TREASURE,
  VIEW_AREA,
  CLAW_REACH,
  CLAW_MOUNT,
} from "../config";
import { clamp, damp, money, swellY, waveY, wrapBubble } from "../util";
import { Lighting } from "../render/lighting";
import { FishVision, SonarOutline, SonarShape, type ShapeSprite } from "../render/sonarOutline";
import { renderScene } from "../render/scene";
import { UI } from "../ui/ui";

export type Mode = "docked" | "diving";

export interface Sub {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  tilt: number;
  prop: number;
  hull: number;
  oxygen: number;
  battery: number;
  crankLight: number;
  invuln: number;
  stress: number;
  /** Seconds of breath-holding left once the air tank is empty. */
  breath: number;
  diveTime: number;
}

export interface Bubble {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  life: number;
}

/** A bit of the ship's wake: foam spreading on the water or a droplet thrown up from the hull. */
export interface Foam {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  spray: boolean;
  /** Water level it lands on, when not the sea. */
  water?: number;
}

export interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  /** A squid's ink: dark and growing as it fades. */
  ink?: boolean;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const WRECK_SONAR_RADIUS: Record<WreckKind, number> = { sloop: 250, galleon: 450, containers: 400, freighter: 1400, titanic: 1000 };

export interface Blip {
  x: number;
  y: number;
  danger: boolean;
  animal?: boolean;
  /** Dot size for big animals; unset is the base size. */
  dot?: SonarDot;
  life: number;
  /** Starting life, for the pulse. */
  max: number;
  /** How the creature looked when pinged, drawn as an outline instead of a dot. */
  shape?: Creature;
  /** A dropped dive weight, drawn as an outline at this tilt. */
  weight?: number;
  /** The downed submarine in the Leviathan's lair, drawn as an outline. */
  relic?: boolean;
  /** Junk, drawn as a dimmer dot than treasure. */
  trash?: boolean;
  /** A shipwreck on the sea floor, drawn as an outline. */
  wreck?: WreckKind;
  /** A skeleton piece on the sea floor, drawn as an outline. */
  bone?: { kind: BoneKind; size: number; tint: number; push: number };
  /** The outline image for `shape`, drawn the first time it is needed. */
  sprite?: ShapeSprite;
}

export type DockSpot =
  | { kind: "shop"; name: string }
  | { kind: "sail"; side: Side; name: string }
  | { kind: "portal"; portal: Portal }
  | null;

/** How long a bubble stays up: longer when its text wraps onto more lines. */
const speechLife = (text: string) => SPEECH_TIME + (wrapBubble(text).length > 1 ? SPEECH_WRAP_EXTRA : 0);

const SPOT_NOTES: Partial<Record<CreatureKind, { key: string; text: string; color: string }>> = {
  viperfish: {
    key: "viperfish",
    text: "A viperfish! Those fangs are coming for us.",
    color: "#E5484D",
  },
  shark: { key: "shark", text: "A great white! It's aggressive and will give chase. Keep your distance.", color: "#E5484D" },
  hammerhead: { key: "hammerhead", text: "A hammerhead! It patrols its patch, so steer around it.", color: "#E5484D" },
  whale: {
    key: "whale",
    text: "A sperm whale! Steer clear and don't make contact.",
    color: "#E5484D",
  },
  whitewhale: {
    key: "whitewhale",
    text: "The legendary white whale! Steer clear and don't make contact.",
    color: "#E5484D",
  },
  orca: { key: "orca", text: "An orca! Give the pod some room.", color: "#E5484D" },
  squid: { key: "squid", text: "A squid! Let's keep our distance.", color: "#E5484D" },
  colossal: {
    key: "squid",
    text: "A colossal squid! Let's keep our distance.",
    color: "#E5484D",
  },
  giant: { key: "squid", text: "A giant squid! Let's keep our distance.", color: "#E5484D" },
};

type WreckReason = CreatureKind | "pressure" | "oxygen";

const SUB_HALF_WIDTH = 66;
/** How far the hammerhead's body reaches from its center along its length and across its thickness, for bumping into terrain. */
const SHARK_REACH = { length: 50, thickness: 13.75 };
const SWING_REST = 3;
const SWING_MAX = 45;
const SWING_LENGTH = 115;
/** Items worth this much or less pick up with the small chime. */
const LOW_VALUE = 25;
const SWING_K = 8.5;
const SWING_DAMPING = 1.6;
const SWING_PUSH = 0.35;
const KELP_REACH = 100;
const KELP_PUSH = 0.85;
const KELP_STIFFNESS = 1;
const KELP_DAMPING = 0.6;
/** How deep the ship's hull reaches below the waterline, how close in px a kelp tip must be to it to be brushed, and half the hull's length. */
const SHIP_DRAFT = 26;
const KELP_SHIP_GAP = 10;
const SHIP_HALF_LENGTH = 150;
/** How far from an iceberg's edge the ship stops, in px. */
const ICE_STOP = 175;
/** How far past the shoreline the sub can push before it slides back, and how fast it slides (px/s). */
const SHORE_SLIDE = 40;
const SHORE_SLIDE_SPEED = 40;
const VESSEL_DOCK_RANGE = 70;
const ICE_DRIFT_SPEED = 70;
const ICE_DRIFT_TAU = 2;
const ICE_DRIFT_CRAWL = 8;
const VESSEL_HOOK_IN = 1;
const VESSEL_HOIST = 1.6;
const VESSEL_HOLD = 2.2;
const VESSEL_LOWER = 1.4;
const VESSEL_HOOK_OUT = 0.6;
const CLAW_EXTEND = 0.45;
const CLAW_GRAB = 0.3;
const CLAW_RETRACT = 0.45;
const CLAW_RADIUS = 36;
/** Seconds the jaws take to pull a grabbed item into their grip. */
const CLAW_HOLD = 0.12;
/** How far through the grab the jaws take what is in reach; if it was nothing they pinch shut and reopen for the rest. */
const CLAW_OPEN_AT = 0.3;
/** How far through the extension (0 to 1) the jaws start opening and are fully open. */
const CLAW_OPEN_FROM = 0.35;
const CLAW_OPEN_TO = 0.8;
/** Seagulls are heard within three island widths (an island is about 500 px across). */
const GULL_EARSHOT = 1500;
const CRUISE_LIMIT_M = 25;
const CRUISE_SURFACE_HOLD = 0.75;
const CRUISE_SURFACE_HOLD_MAX_PROP = 0.85;
const CRUISE_OFFER_AFTER = 5;
const CRUISE_OFFER_LINGER = 5;
const SINK_START = 5;
const SINK_RAMP = 60;
const SINK_MIN_RAMP = 0.55;
const SINK_ACCEL = 24;
const SINK_MAX_FACTOR = 6;
/** The sub counts as at the surface (refilling air) once it is above ENTER, until it sinks below STAY. */
const SURFACE_ENTER = 26;
const SURFACE_STAY = 38;
/** The ship direction hint appears a little deeper than the air refill zone. */
const SHIP_HINT_ENTER = SURFACE_STAY + 22;
const SHIP_HINT_STAY = SURFACE_STAY + 32;
const DEATH_FADE_END = 6;
/** The whale's bite is the bite sound played at this rate: lower and longer (a third of the speed is three times as long). */
const WHALE_BITE_RATE = 1 / 3;
const SURFACE_Y = 8;
const SURFACE_RAMP = 12;
const SURFACE_GRAVITY = 1100;
const SAIL_ZONE = SHIP_MARGIN + 100;
/** How deep the sub may be, in px, for the radio to reach the ship. */
const RADIO_MAX_Y = 100;
/** Seconds into the radio sound when it ends. */
const RADIO_FX_END = 9;
const RADIO_SHIP_SPEED = 280;
/** Farthest the ship's splashes are heard from the sub, in px (200 m). */
/** The ship on a choppy sea: fall and rise in px/s², water damping per second, fastest launch in px/s, highest and deepest it gets (px), extra swell per unit of speed, and the air in px that makes a splash on landing. */
const SHIP_GRAVITY = 420;
const SHIP_BUOYANCY = 22;
const SHIP_DRAG = 2.5;
const SHIP_LAUNCH_MAX = 150;
const SHIP_AIR_MAX = 48;
const SHIP_SINK_MAX = 20;
/** Share of gravity left at the top of a jump, and the px/s below which it starts to ease. */
const SHIP_HANG = 0.35;
const SHIP_HANG_SPEED = 90;
/** Fastest the nose swings, in rad/s, airborne and afloat. */
const SHIP_SWING_AIR = 0.12;
const SHIP_SWING_WATER = 0.3;
const SHIP_LIFT = 0.2;
const SHIP_SPLASH_AIR = 16;
/** Radians of nose tilt per px/s of rising or falling, and the most it tilts. */
const SHIP_TILT_PER_SPEED = 0.0014;
const SHIP_TILT_MAX = 0.17;
const SHIP_SPLASH_RANGE = 2000;
/** The called ship boosts until it is this close to the sub, in px. */
const RADIO_BOOST_STOP = 1500;
/** How quickly the camera eases while zooming for a zone's `shipZoom`, slower than the usual 1.6 so the pull-back is gentle. */

const SHIP_ZOOM_RATE = 0.7;
/** How far above the waterline the camera centers beside the oil rig, as a share of the view height, to fit the whole platform. */
const RIG_CAMERA_LIFT = 0.35;
/** World px of height above the waterline that the oil rig takes up. */
const RIG_HEIGHT = 1880;
const PORTAL_EARSHOT = 2500;
/** Px from the oil rig's riser or bit where their hums start to be heard, and where they are at full volume. */
const RIG_HUM_EARSHOT = 4100;
const RIG_HUM_FULL = 150;
/** Px west of the oil rig where the music is gone (it is gone everywhere east of it), and the stretch beyond that over which it turns down. */
const RIG_MUSIC_SILENT = 10000;
const RIG_MUSIC_FADE = 2000;
/** Bits of grit the drill throws up each second, and how near in px the sub has to be for them to be made. */
const DRILL_DEBRIS_RATE = 45;
const DRILL_DEBRIS_RANGE = 2000;
const UNLOCK_NOTE_DELAY = 5;
const POSE_RISE = 0.3;
/** How fast the Challenger's booms swing out or in, as fractions of a full swing per second. */
const BOOM_SPEED = 0.8;
/** Radians each of climbing, diving and sailing leans the upright Challenger skin: about 1.5 degrees, so 3 in all at most. */
const CHALLENGER_TILT = 0.026;
/** How far the huge Ulysses leans (radians, about 6 degrees at most) and how quickly it settles into the lean, against 0.35 and 6 for the other skins. */
const ULYSSES_TILT = 0.1;
const ULYSSES_TILT_RATE = 1.2;
/** An animal skin pitches this share of the angle it heads at: straight up or down gives 75 degrees and a 45 degree diagonal about 37, against 20 at most for the subs. */
const ANIMAL_PITCH = 5 / 6;
/** How far the upright Challenger skin reaches from its center, in px, matching its drawing. */
const CHALLENGER_REACH = { half: 60, above: 72, below: 81 };
const POSE_FALL = 0.8;
/** How fast the hammerhead tank's floor hatch slides, as fractions of a full slide per second. */
const HATCH_SPEED = 1 / 0.3;
/** The hammerhead is docked once its center is this far above the water line of the tank. */
const SHARK_DOCK_DEPTH = 36;
/** How often the markers for still things are refreshed for the hammerhead's night vision, in seconds. */
const SHARK_SCAN_INTERVAL = 0.15;
/** Depth in meters where the hammerhead's night vision starts, and the meters over which it fades fully in. */
/** The share of a full battery each kind of prey the hammerhead eats refills, and the charge above which it is too full to eat. */
const SHARK_PREY_ENERGY: Partial<Record<CreatureKind, number>> = { fish: 0.1, bluetang: 0.1, clownfish: 0.1, squid: 0.5 };
const SHARK_FULL = 0.95;
/** How much faster the hammerhead's tail beats at full boost: 1 is 100% faster, twice the normal speed. */
/** Seconds after launch before the hammerhead's depth lock switches on, so it dives in naturally first, and then glides to a stop. */
const SHARK_AUTO_HOLD_DELAY = 1;
const SHARK_BOOST_TAIL = 1;
const SHARK_VISION_DEPTH = 1500;
const SHARK_VISION_FADE = 60;

const WELCOMES = [
  "Welcome back!",
  "Welcome back, captain!",
  "Good to have you back!",
  "Back safe and sound!",
];

export class Game {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly input = new Input();
  readonly lighting = new Lighting();
  readonly ui: UI;
  save: SaveData;
  world: World;
  hasSave: boolean;
  mode: Mode = "docked";
  day = START_DAY;
  days = START_DAY;
  /** How hard it is raining now, 0 to 1. */
  rain = 0;
  /** Forces rain on or off from the dev panel; null follows the weather cycle. */
  debugRain: boolean | null = null;
  audio = new AudioManager();
  underwater = false;
  private driving = false;
  private lastBump = 0;
  atSurface = false;
  /** Whether the ship is sailing over to the surfaced sub after a radio call. */
  radioCall = false;
  /** Seconds since the radio call began, or -1: the sub crackles with static at first, then the ship's side does. */
  radioFx = -1;
  /** The ship's answer over the radio, shown over the ship or from the screen edge it is coming from. */
  radioReply: { text: string; age: number; life: number; side: 1 | -1 } | null = null;
  private airLow = false;
  private holdingBreath = false;
  /** The grabber arm: t is seconds since it was fired (-1 when stowed), dir is its world direction. */
  claw: { t: number; dirX: number; dirY: number; grabbed: boolean; load: { kind: ItemKind; dx: number; dy: number }[] } = { t: -1, dirX: 0, dirY: 1, grabbed: false, load: [] };
  dust: Dust[] = [];
  /** Crabs holding on to the sub or sinking off it. */
  readonly clingers = new Clingers();
  /** 0 for the light HUD theme, 1 for dark: night, or deep water by day. Eases between the two. */
  uiDark = 0;
  private pinged = new Set<object>();
  private swing = { gap: SWING_REST, vel: 0 };
  private swingFacing: 1 | -1 = 1;
  private deepWarned = false;
  private halfAir = false;
  private halfBattery = false;
  private lowAir = false;
  private lowBattery = false;
  /** Short messages shown over the sub, newest first. */
  speech: { text: string; color: string; life: number; age: number; key?: string; from?: "edge" | "vessel" }[] = [];
  flicker = 0;
  warning = false;
  /** 0..1, how strongly the ship's mast light signals valuable treasure below. */
  treasureAlert = 0;
  valuableBelow = false;
  /** Seconds the ship has been sitting still. */
  private shipStill = 0;
  /** When the ship's last downward ping went out. */
  pingAt = -99;
  /** Switched off with L / O from the ship; both come back on at the next dive. */
  shipLampOff = false;
  private shipLampsOn: boolean | null = null;
  shipSonarOff = false;
  private shipLampLevel = 1;
  private shipFlicker = 0;
  /** Where the depth readout sits above the mast, in CSS px, and how tall it is (0 when hidden). */
  readonly mast = { x: 0, y: 0 };
  sounderHeight = 0;
  /** The dive weights are strapped on, and whether they were let go this dive. */
  /** Whether the spotlight is switched on right now, and how bright it is (it eases in and out). */
  lampOn = false;
  lampLevel = 0;
  /** Seconds the spotlight has been on, which times its beam sweeps. */
  lampClock = 0;
  /** The beam's remembered aim in degrees below the sub's heading, how wide it sways around it, and how far it has swung to straight below the sub. */
  lampPitch = LAMP_PITCH_FORWARD;
  private lampAim = LAMP_PITCH_FORWARD;
  lampSway = LAMP_SWAY_IDLE;
  lampDown = 0;
  private downHeld = 0;
  sonarOnline = false;
  weightsOn = false;
  weightsDropped = false;
  /** Weights that have been dropped and are sinking or resting on the bottom. */
  weightFx: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
    rest: boolean;
  }[] = [];
  shipHint = false;
  ship: { x: number; vx: number; facing: 1 | -1 } = { x: 0, vx: 0, facing: 1 };
  sub!: Sub;
  cam = { x: 0, y: 0 };
  /** `ui` is the scale for screen-space drawing; `scale` also includes the dive zoom. */
  view = { w: 1280, h: 720, scale: 1, dpr: 1, ui: 1, zoom: 1 };
  private zoom = 1;
  t = 0;
  paused = true;
  /** True while the splash and title screen are up: a bare sky and sea with no ship, sub or islands. */
  intro = true;
  /** True while the skins list is open in the menu: the camera drifts left so the sub and ship sit clear of the menu. */
  skinPreview = false;
  private previewShift = 0;
  bubbles: Bubble[] = [];
  foam: Foam[] = [];
  /** The waterline of the air pocket the sub is floating in, or 0. */
  private pocketLevel = 0;
  private pocketSplashAt = 0;
  private rippleIn = 0;
  /** How far the ship's bow is lifted (negative) or dipped, in radians. */
  shipPitch = 0;
  /** How far the ship's boost is engaged, 0 to 1, which also widens the camera. */
  boost = 0;
  /** How far the submarine's boost is engaged, 0 to 1. */
  subBoost = 0;
  /** How strong the sub's wake swirl is, 0 to 1: faint while driving, full while boosting. */
  subSwirl = 0;
  private bubbleTime = 0;
  private bubbleDist = 0;
  private ventWait = 0;
  /** How far the crane hook is reeled up, 0 (down at the sub's mount) to 1 (up under the crane tip). */
  reel = 0;
  /** How far the crane has lifted the docked sub out of the water, 0 (at the waterline) to 1. */
  private hoist = 1;
  wet = new WetSub();
  /** The ship's propeller spin, purely cosmetic. */
  shipProp = 0;
  private hoistDir = 0;
  /** Set by pressing dive; the crane then lowers the sub into the water on its own. */
  private lowering = false;
  private reelDir = 0;
  private reelSoundAt = -1;
  /** Set when the sub ran out of air and had to hold its breath during a dive, for the ship's remark on return. */
  private alarmed = false;
  /** Docks left before the ship says welcome back. */
  private welcomeIn = 3;
  /** Seconds of sailing left before the sub suggests the boost, and whether the player has used it. */
  private boostTipWait = 12;
  private boostUsed = false;
  /** How much the lowered hook is reaching for the sub itself rather than the ship's mounting spot, 0 to 1. */
  hookGrip = 0;
  popups: Popup[] = [];
  blips: Blip[] = [];
  sonarOutline = new SonarOutline();
  sonarShape = new SonarShape();
  fishVision = new FishVision();
  /** Pings still fading, oldest first: where each started, when, and how far each ray went before hitting rock (-1 for none). */
  sonarPings: {
    x: number;
    y: number;
    start: number;
    range: number;
    linger: number;
    hits: number[];
    scanned: number;
  }[] = [];
  sonar = { timer: 1, ring: -1 };
  private sharkScan = 0;
  /** The hammerhead's tail clock: runs faster while boosting. */
  sharkPhase = 0;

  /** How strongly the hammerhead's night vision shows, 0 above 1,500 m to 1 a little below. */
  get sharkVision() {
    return this.isShark && this.mode === "diving" ? clamp((this.depthM - SHARK_VISION_DEPTH) / SHARK_VISION_FADE, 0, 1) : 0;
  }

  /** The hammerhead skin has no arm, propeller sound or lights, and sees by a constant sonar outline. */
  get isShark() {
    return this.save.skin === "hammerhead";
  }
  shake = 0;
  implode: { t: number; x: number; y: number } | null = null;
  debris: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    vr: number;
    w: number;
    h: number;
    color: string;
    life: number;
  }[] = [];
  /** Bumpers knocked off by hits, tumbling down in the water. */
  lostBumpers: { skin: SkinId; piece: number; x: number; y: number; tilt: number; facing: number; stretch: number; vx: number; vy: number; rot: number; vr: number; cx: number; cy: number; rest: boolean; settle: number }[] = [];
  private electrolysisOn = false;
  private spotted = new Set<string>();
  /** Kinds of animal the player can actually see this frame, worked out when the scene is drawn. */
  readonly inSight = new Set<CreatureKind>();
  /** Remarks made once per game session, not once per dive. */
  private said = new Set<string>();
  /** The Crimson Sea monster: it wakes deep in the cavern, then rises from below and chases. */
  /** The sub being eaten by the leviathan: seconds since the mouth took it, and whether the wreck message has been shown. */
  swallow: { t: number; done: boolean } | null = null;
  /** The sub's stop at the polar research vessel: hook down, hoist, hold, lower, hook back up. `hook` is how far the hook is down (0 at the crane tip, 1 on the sub). */
  vesselVisit: { t: number; x0: number; y0: number; hook: number; paid: boolean; unlock: boolean } | null = null;
  private vesselArmed = true;
  private iceBumpAt = -99;
  private iceGone = new Set<number>();
  private iceFreedAt: Record<number, number> = {};
  private vesselCallT = 0;
  private vesselGreeted = false;
  private distress = { t: -1, stage: 0 };
  /** The ship's radio static while a distress call comes in, 0 when quiet. */
  distressFx = 0;
  private monster: { stage: "idle" | "wait" | "chase" | "watch"; t: number } = { stage: "idle", t: 0 };
  private growlTimer = 0;
  /** Seconds of instrument glitching left in the Crimson Sea, and the wait until the next one. */
  glitch = 0;
  /** Whether the depth meter's dashed zone and landmark lines are drawn across the screen. */
  depthLines = false;
  /** Debug mode, from the test panel: the sub is four times as fast, passes through the terrain and harmful creatures, never runs out of air or battery, the water is fully lit, the camera is zoomed far out, the minimap is fully shown and the glitches are off. */
  debugFast = false;
  private deathGlitch: number | null = null;
  /** After an implosion the instruments stay glitched until the sub is recovered. */
  glitchHeld = false;
  private glitchWait = 0;
  private switchStash: { lamp: SwitchMode; sonar: SwitchMode } | null = null;
  /** Candles left this dive; docking restocks them to what the upgrade allows. */
  candlesLeft = 0;
  private sinkSpeed: number | null = null;
  private implodeMessage: (() => void) | null = null;
  private deathReason: WreckReason | null = null;
  private lostCargo: Game["save"]["cargo"] | null = null;
  /** Seconds since a fatal hit cracked the front glass; null otherwise. */
  crack: number | null = null;
  private crackMessage: (() => void) | null = null;
  hitFlash = 0;
  travel: { to: Endpoint; x?: number; t: number; switched: boolean } | null = null;
  private saveTimer = 0;
  /** How upright the Challenger skin stands: 0 lying on the ship, 1 upright in the water. */
  subPose = 0;
  /** How far the hammerhead tank's floor hatch has slid open, 0 shut (hoisted) to 1 open (in the water). */
  hatch = 0;
  /** How far the Challenger's boom lights have swung up, 0 to 1, while the sub climbs. */
  boomLift = 0;
  /** How far the Challenger's boom lights have swung out, 0 folded to 1 extended; they follow the lights switching on. */
  boomOut = 0;
  /** A skin earned on arrival, announced a few seconds into the next dive. */
  private unlockNote: SkinId | null = null;
  explored: Explored | null = null;
  private exploredZone = -1;
  depthHeld = false;
  /** Cruise control: -1 rising, 1 sinking, 0 off. */
  cruise: -1 | 0 | 1 = 0;
  /** The direction offered after holding up or down, 0 when none. */
  cruiseOffer: -1 | 0 | 1 = 0;
  private cruiseHeld = 0;
  private cruiseHeldDir = 0;
  private cruiseOfferLeft = 0;
  private cruiseAge = 0;
  private cruiseStill = 0;
  private cruiseSurfaceT = 0;
  private cruiseNeedsRelease = false;
  /** Surface cruise control: -1 sailing left, 1 sailing right, 0 off. */
  shipCruise: -1 | 0 | 1 = 0;
  private shipCruiseNeedsRelease = false;
  /** Set at launch for the hammerhead: the depth lock switches on by itself as soon as it is under the surface. */
  private autoHold = false;
  private holdY = 0;
  private holdRate = 6;
  private holdSteering = false;
  private holdHinted = false;
  private fullNoticeAt = -99;
  private invalidAt = -99;
  private batteryBeep = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    const loaded = loadSave();
    this.hasSave = !!loaded;
    this.save = loaded ?? newSave();
    this.world = this.enterZone(this.save.zone);
    this.applyZoneSwitches(true);
    this.ship.x = clamp(this.save.shipX, SHIP_MARGIN, this.world.shipEast);
    this.day = this.save.day;
    this.days = this.save.days;
    this.resetSub();
    this.snapCamera();
    this.resize();
    addEventListener("resize", () => this.resize());
    canvas.addEventListener("pointerdown", (e) => this.freeCatalogCreature(e));
    const flush = () => this.hasSave && this.persist();
    addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => document.hidden && flush());
    this.ui = new UI(this);
  }

  /** The upgrades in effect: everything maxed while the Ulysses or the hammerhead is worn, otherwise what was bought. */
  get up(): Loadout {
    if (this.save.skin === "ulysses" || this.isShark) return this.maxedUp;
    const eq = this.save.equipped;
    if (!Object.keys(eq).length) return this.save.upgrades;
    return Object.fromEntries(
      UPGRADE_ORDER.map((id) => [id, Math.min(eq[id] ?? Infinity, this.save.upgrades[id])]),
    ) as Loadout;
  }

  /** Wears a bought level of an upgrade (docked only). Returns why it could not, or null. */
  equip(id: UpgradeId, level: number) {
    if (this.mode !== "docked") return "Return to the ship to change your loadout.";
    if (level < 0 || level > this.owned[id]) return "You haven't bought that level yet.";
    if (id === "cargo" && this.cargoCount() > STATS.cargo[level]) return "Sell some of your haul first: it won't fit in that hold.";
    if (level === this.owned[id]) delete this.save.equipped[id];
    else this.save.equipped[id] = level;
    this.resetSub();
    this.persist();
    return null;
  }
  /** What the player has actually bought, which the shop and the achievements go by. */
  get owned() {
    return this.save.upgrades;
  }
  private readonly maxedUp = Object.fromEntries(UPGRADE_ORDER.map((id) => [id, topLevel(id)])) as Loadout;
  /** The air gear in effect: all of it while the Ulysses is worn, and all but the dive weights (it has nowhere to hang them) for the hammerhead. */
  get gear() {
    const all = this.save.skin === "ulysses" || this.isShark;
    const off = this.save.gearOff;
    return {
      candles: all ? GEAR.candles.max : Math.max(0, this.save.candles - this.save.candlesOff),
      scrubbers: all || (this.save.scrubbers && !off.scrubbers),
      electrolysis: all || (this.save.electrolysis && !off.electrolysis),
      weights: this.isShark ? false : all || (this.save.weights && !off.weights),
      radio: all || (this.save.radio && !off.radio),
    };
  }
  /** Sets how many of the carried oxygen candles are on (docked only). Returns why it could not, or null. */
  setCandlesOn(n: number) {
    if (this.mode !== "docked") return "Return to the ship to change your loadout.";
    this.save.candlesOff = Math.max(0, this.save.candles - Math.max(0, Math.min(this.save.candles, n)));
    this.resetSub();
    this.persist();
    return null;
  }
  /** Switches an owned piece of gear off or on (docked only). Returns why it could not, or null. */
  toggleGear(id: GearToggle) {
    if (this.mode !== "docked") return "Return to the ship to change your loadout.";
    if (this.save.gearOff[id]) delete this.save.gearOff[id];
    else this.save.gearOff[id] = true;
    this.resetSub();
    this.persist();
    return null;
  }
  /** How far the sub's body reaches sideways, up and down from its center, for bumping into terrain; the tall Challenger skin reaches further up and down once it stands. */
  private get subHalf() {
    if (this.isShark) return this.sharkReach(true);
    if (this.save.skin === "ulysses") return ULYSSES_REACH.half;
    return this.save.skin === "challenger" ? SUB_HALF_WIDTH + (CHALLENGER_REACH.half - SUB_HALF_WIDTH) * this.subPose : SUB_HALF_WIDTH;
  }
  private get subAbove() {
    if (this.isShark) return this.sharkReach(false);
    if (this.save.skin === "ulysses") return ULYSSES_REACH.above;
    return this.save.skin === "challenger" ? 24 + (CHALLENGER_REACH.above - 24) * this.subPose : 24;
  }
  private get subBelow() {
    if (this.isShark) return this.sharkReach(false);
    if (this.save.skin === "ulysses") return ULYSSES_REACH.below;
    return this.save.skin === "challenger" ? 26 + (CHALLENGER_REACH.below - 26) * this.subPose : 26;
  }
  /** The shark's slim body as a box that turns with its pitch: sideways when it is level, up and down when it points steeply. */
  private sharkReach(sideways: boolean, tilt = this.sub.tilt) {
    const c = Math.abs(Math.cos(tilt));
    const n = Math.abs(Math.sin(tilt));
    return sideways ? SHARK_REACH.length * c + SHARK_REACH.thickness * n : SHARK_REACH.length * n + SHARK_REACH.thickness * c;
  }
  /** The propeller level that sets speed and boost: the Challenger skin always has the stock one, whatever was bought. */
  get propellerLevel() {
    return this.save.skin === "challenger" ? 0 : this.up.propeller;
  }
  /** Boost comes with owning any propeller upgrade, even while the Challenger skin keeps the stock speed. */
  get canBoost() {
    return this.up.propeller >= 1;
  }
  /** The ship's estimate of the floor depth under the crane, with a hull warning, or null without the sonar for it. */
  get sounding() {
    const level = this.up.sonar;
    if (level < STATS.sounderLevel) return null;
    const depth = this.world.floorAt(this.sub.x) / PX_PER_M;
    const limit = STATS.sounderLimit[level];
    const rating = this.depthRating;
    const deeper = "Deeper than your hull";
    const m = (n: number) => n.toLocaleString("en-US");
    if (depth > limit) return { text: "???", warn: rating < limit ? deeper : "" };
    const shallow = depth < STATS.shallowSounding;
    if (level >= STATS.preciseSounderLevel && (shallow || this.shipStill >= STATS.soundingSettle)) return { text: `${m(Math.round(depth))} m`, warn: depth > rating ? deeper : "" };
    if (shallow) return { text: `≈ ${m(Math.round(depth / 5) * 5)} m`, warn: depth > rating ? deeper : "" };
    const band = depth < 200 ? 20 : depth < 1000 ? 50 : 200;
    const low = Math.floor(depth / band) * band;
    return { text: `${m(low)}–${m(low + band)} m`, warn: low >= rating ? deeper : low + band > rating ? "Could be too deep" : "" };
  }

  /** 0..1 strength of the ship's two spotlights, flickering as they come on like the sub's. */
  get shipLampPower() {
    const elapsed = FLICKER_TIME - this.shipFlicker;
    const dip = this.shipFlicker > 0 && ((elapsed > 0.05 && elapsed < 0.15) || (elapsed > 0.27 && elapsed < 0.37));
    return this.shipLampsOn && !this.intro ? this.shipLampLevel * (dip ? 0.2 : 1) : 0;
  }

  get shipBoosting() {
    return this.boost > 0.1;
  }

  get depthRating() {
    return this.save.skin === "ulysses" ? ULYSSES_DEPTH_RATING : this.isShark ? SHARK_DEPTH_RATING : this.save.skin === "challenger" ? CHALLENGER_DEPTH_RATING : STATS.depthRating[this.up.plating];
  }
  get maxOxygen() {
    return STATS.oxygen[this.up.oxygen];
  }
  get maxBattery() {
    return STATS.battery[this.up.battery];
  }
  get cargoCap() {
    return STATS.cargo[this.up.cargo];
  }
  get maxHull() {
    return STATS.maxHull[this.up.hull];
  }
  get depthM() {
    return this.mode === "diving" ? Math.max(0, this.sub.y / PX_PER_M) : 0;
  }
  /** 0..1 spotlight strength: follows the battery, or the hand crank once the battery is dead. */
  get lightPower() {
    const s = this.sub;
    return Math.max(Math.min(1, s.battery / this.maxBattery / 0.2), s.crankLight);
  }
  /** Rides the waves while the sub floats at the surface. */
  get surfaceBob() {
    if (this.mode !== "diving") return 0;
    return waveY(this.sub.x, this.t) * 0.9 * clamp(1 - (this.sub.y - 4) / 22, 0, 1);
  }
  get shipBob() {
    return this.shipHeave + Math.sin(this.t * 1.3) * 3 - Math.abs(Math.sin(this.shipHop)) * 11 * this.boost;
  }
  private shipHop = 0;
  private shipHeave = 0;
  private shipFall = 0;
  /** The ship's tilt from rising and falling on the swell; positive is nose down. */
  shipDip = 0;
  private shipDipSpeed = 0;
  private shipAir = 0;
  private floatedWorld: World | null = null;
  private waterUnderShip = 0;

  /** Floats the ship with weight of its own on the swell, so it can leave the water, dig in on landing and lag behind the slope. */
  private floatShip(dt: number) {
    const x = this.ship.x;
    const t = this.t;
    const speed = Math.min(1.8, Math.abs(this.ship.vx) / 280);
    const water = ((swellY(x - 120, t) + swellY(x, t) + swellY(x + 120, t)) / 3) * (1 + SHIP_LIFT * speed);
    if (this.floatedWorld !== this.world || dt <= 0) {
      this.floatedWorld = this.world;
      this.waterUnderShip = this.shipHeave = water;
      this.shipFall = this.shipDip = this.shipDipSpeed = this.shipAir = 0;
      return;
    }
    const waterSpeed = (water - this.waterUnderShip) / dt;
    this.waterUnderShip = water;
    const gap = water - this.shipHeave;
    const wet = clamp(1 - gap / 8, 0, 1);
    // gravity eases near the top of a jump so the ship hangs there
    const flying = 1 - wet;
    const apex = flying * clamp(1 - Math.abs(this.shipFall) / SHIP_HANG_SPEED, 0, 1);
    const gravity = SHIP_GRAVITY * (1 - (1 - SHIP_HANG) * apex);
    this.shipFall += (Math.min(gravity, SHIP_BUOYANCY * gap) + SHIP_DRAG * (waterSpeed - this.shipFall) * wet) * dt;
    // the climb slows toward the height limit instead of stopping dead at it
    const room = Math.max(0, SHIP_AIR_MAX - gap);
    const climb = -Math.min(SHIP_LAUNCH_MAX, Math.sqrt(SHIP_GRAVITY * room));
    if (this.shipFall < climb) this.shipFall += (climb - this.shipFall) * damp(7, dt);
    this.shipHeave += this.shipFall * dt;
    if (this.shipHeave > water + SHIP_SINK_MAX) {
      this.shipHeave = water + SHIP_SINK_MAX;
      this.shipFall = Math.min(this.shipFall, waterSpeed);
    }
    const dip = clamp(this.shipFall * SHIP_TILT_PER_SPEED, -SHIP_TILT_MAX, SHIP_TILT_MAX);
    const turn = 14 + 96 * wet;
    this.shipDipSpeed += ((dip - this.shipDip) * turn - this.shipDipSpeed * (7 + 13 * wet)) * dt;
    const swing = SHIP_SWING_AIR + (SHIP_SWING_WATER - SHIP_SWING_AIR) * wet;
    this.shipDipSpeed = clamp(this.shipDipSpeed, -swing, swing);
    this.shipDip += this.shipDipSpeed * dt;
    this.shipAir = Math.max(this.shipAir, water - this.shipHeave);
    if (this.shipHeave >= water && this.shipAir > 0) {
      if (this.shipAir > SHIP_SPLASH_AIR) this.splashShip(Math.min(1, this.shipAir / 45));
      this.shipAir = 0;
    }
  }

  /** Spray at bow and stern as the hull hits the water. */
  private splashShip(power: number) {
    const f = this.ship.facing;
    for (const x of [this.ship.x + f * 150, this.ship.x - f * 140]) {
      for (let i = 0; i < 9; i++) {
        this.foam.push({
          x: x + (Math.random() - 0.5) * 50,
          y: waveY(x, this.t) + 2,
          vx: (Math.random() - 0.5) * 160 + this.ship.vx * 0.3,
          vy: -(70 + Math.random() * 150) * power,
          r: 1.6 + Math.random() * 2.2,
          life: 0.7 + Math.random() * 0.4,
          max: 1.1,
          spray: true,
        });
      }
    }
    const near = this.mode === "docked" ? 1 : 1 - Math.abs(this.ship.x - this.sub.x) / SHIP_SPLASH_RANGE;
    const dim = this.mode === "docked" ? distanceGain(this.vista) : 1;
    if (near > 0) this.audio.play("splash", 0.15 * power * near * dim);
  }

  /** Scales the canvas resolution down when frames run slow; 1 is full resolution. */
  private quality = 1;
  private maxQuality = 1;

  start() {
    let last = performance.now();
    let prev = last;
    let vsync = 1000 / 60;
    let sum = 0;
    let frames = 0;
    let calm = 0;
    let sinceRaise = Infinity;
    const frame = (now: number) => {
      requestAnimationFrame(frame);
      const gap = now - prev;
      prev = now;
      if (gap > 2) vsync = gap < vsync ? gap : vsync + (gap - vsync) * 0.01;
      const elapsed = now - last;
      if (elapsed < 1000 / MAX_FPS - vsync / 2) return;
      last = now;
      this.step(Math.min(0.05, elapsed / 1000));
      renderScene(this);
      this.ui.update();
      this.input.endFrame();

      if (document.hidden || elapsed > 200) return;
      sum += elapsed;
      if (++frames < 90) return;
      const avg = sum / frames;
      sum = 0;
      frames = 0;
      sinceRaise++;
      if (avg > Math.max(24, vsync * 1.45) && this.quality > 0.5) {
        if (sinceRaise <= 3) this.maxQuality = this.quality;
        this.quality = Math.max(0.5, this.quality * 0.85);
        calm = 0;
        this.resize();
      } else if (avg < Math.max(18, vsync * 1.1) && this.quality < this.maxQuality) {
        if (++calm >= 8) {
          this.quality = Math.min(this.maxQuality, this.quality / 0.9);
          calm = 0;
          sinceRaise = 0;
          this.resize();
        }
      } else calm = 0;
    };
    requestAnimationFrame(frame);
  }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.max(
      0.5,
      Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PIXELS / (w * h))) * this.quality,
    );
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.view.ui = Math.sqrt((w * h) / VIEW_AREA);
    this.view.dpr = dpr;
    this.applyView();
    this.lighting.resize(this.canvas.width, this.canvas.height);
  }

  /** Dive zoom: zoomed out by the lamp and the sonar (the wider one wins), pulled back in a little inside caves. */
  private diveZoomBase() {
    // A last ping finishes fading before the camera comes back in.
    const pinging = this.sonarOnline && (this.sonarPings.length > 0 || this.sub.battery >= STATS.sonarPingCost[this.up.sonar]);
    let z = (this.world.def.baseZoom ?? 1) * Math.min(this.lampOn ? STATS.lampZoom[this.up.light] : 1, pinging ? STATS.sonarZoom[this.up.sonar] : 1);
    if (this.underground()) z += (1 - z) * STATS.caveZoomPull;
    return this.save.skin === "ulysses" ? Math.min(z, ULYSSES_DIVE_ZOOM) : z;
  }

  /** The docked camera's pull-out for the scenery in view, 1 when there is none. */
  private vista = 1;
  private shipZoomedOut = false;
  private shelfSky = 0;

  /** Zoom factor for the ship's position in zones that zoom out when something big comes into view: 1 until the ship reaches the zone's trigger spot, then the zone's zoom, with a little give so it does not flicker at the spot. */
  private shipZoom() {
    const sz = this.world.def.polar?.shipZoom;
    if (!sz) return 1;
    if (this.ship.x >= sz.at) {
      if (!this.shipZoomedOut && this.mode === "docked" && !this.said.has("ice")) {
        this.said.add("ice");
        this.say("An ice shelf blocks the way.", "#6CC5F0");
      }
      this.shipZoomedOut = true;
    } else if (this.ship.x < sz.at - 200) this.shipZoomedOut = false;
    return this.shipZoomedOut ? sz.zoom : 1;
  }

  /** Whether the ship is in the oil rig's area, with a little give at the edge. */
  rigNear = false;
  private rigSky = 0;
  private rigHeard = false;
  /** Where the waterline sat on screen, and how far the camera had risen, when the ship started leaving the rig. */
  private rigLeave: { from: number; sky: number } | null = null;

  private rigZoom() {
    const rig = this.world.def.rig;
    this.rigNear = !!rig && Math.abs(this.ship.x - rig.x) < rig.near + (this.rigNear ? 200 : 0);
    if (!this.rigNear) return 1;
    const fit = (innerHeight * (0.5 + RIG_CAMERA_LIFT)) / (this.view.ui * RIG_HEIGHT);
    return Math.min(rig!.zoom, fit);
  }

  /** Every scenery pull-out goes through here, so its sounds fade with it; `boost` is the ship's boost pull-out. */
  private pullOut(boost = 1) {
    return Math.min(boost * this.shipZoom(), this.rigZoom()) * (this.world.def.dockZoom ?? 1);
  }

  /** Sizes the visible world area from the screen, the base scale and the current dive zoom. */
  private applyView() {
    const scale = this.view.ui * this.zoom;
    this.view = {
      ...this.view,
      w: innerWidth / scale,
      h: innerHeight / scale,
      scale,
      zoom: this.zoom,
    };
  }

  /** Clicking an animal in the catalog zone sets it loose to wander and hunt as it would in the game. */
  private freeCatalogCreature(e: PointerEvent) {
    if (!this.world.def.catalog) return;
    const x = this.cam.x - this.view.w / 2 + e.clientX / this.view.scale;
    const y = this.cam.y - this.view.h / 2 + e.clientY / this.view.scale;
    let best: Creature | null = null;
    let bestD = Infinity;
    for (const c of this.world.creatures) {
      if (c.free || c.state === "dead") continue;
      const d = Math.hypot(c.x - x, c.y - y) / Math.max(creatureRadius(c), CREATURE_EXTENT[c.kind] * 0.4);
      if (d < 1 && d < bestD) {
        best = c;
        bestD = d;
      }
    }
    if (!best) return;
    best.free = true;
    best.speed = 45 + Math.random() * 30;
    best.heading = best.facing;
    best.nextDive = 15 + Math.random() * 55;
  }

  // ---- Saves -------------------------------------------------------------

  private updateExplored() {
    const w = this.world;
    if (this.exploredZone !== w.index) {
      this.syncExplored();
      this.exploredZone = w.index;
      this.explored = new Explored(w.width, w.maxFloor + 100, this.save.explored[w.index], w.def.stretch);
    }
    const diving = this.mode === "diving";
    const x = diving ? this.sub.x : this.ship.x;
    const y = diving ? this.sub.y : 0;
    const spot = STATS.light[this.up.light];
    const lit = this.isShark ? SHARK_SONAR_RANGE : spot ? spot.range * this.lampLevel : 0;
    const [dim, full] = this.world.def.darkness;
    const dark =
      this.debugFast || !diving
        ? 0
        : clamp((this.depthM - dim) / ((full - dim) * MAP_BLIND_DEPTH), 0, 1);
    this.explored!.reveal(x, y, MAP_REVEAL_RADIUS + (lit - MAP_REVEAL_RADIUS) * dark);
    if (diving && this.sonarOnline && this.sonar.ring > 0)
      this.explored!.reveal(x, y, this.sonar.ring);
  }

  private syncExplored() {
    if (this.explored) this.save.explored[this.exploredZone] = this.explored.encode();
  }

  persist() {
    if (this.hasSave && !this.save.achievements.includes("upgraded") && fullyUpgraded(this.save)) {
      this.save.achievements.push("upgraded");
      this.audio.play("chime1");
      this.say("Achievement: Fully Loaded!", "#FFD95A");
      this.ui.toast("Achievement unlocked: Fully Loaded · every upgrade owned");
      if (this.unlockSkin("challenger")) this.ui.toast(`Unlocked: ${SKINS.challenger.name} · equip it in Settings`);
    }
    this.syncExplored();
    this.save.shipX = this.ship.x;
    this.save.day = this.day;
    this.save.days = this.days;
    writeSave(this.save);
    this.hasSave = true;
  }

  loadGame(s: SaveData) {
    this.save = s;
    this.implode = null;
    this.sinkSpeed = null;
    this.crack = null;
    this.crackMessage = null;
    this.electrolysisOn = false;
    this.debris = [];
    this.lostBumpers = [];
    this.implodeMessage = null;
    this.explored = null;
    this.exploredZone = -1;
    this.world = this.enterZone(s.zone);
    this.switchStash = null;
    this.applyZoneSwitches(true);
    this.ship.x = clamp(s.shipX, SHIP_MARGIN, this.world.shipEast);
    this.day = s.day;
    this.days = s.days;
    this.ship.vx = 0;
    this.mode = "docked";
    this.hoist = 1;
    this.lowering = false;
    this.travel = null;
    this.bubbles = [];
    this.popups = [];
    this.blips = [];
    this.resetSub();
    this.snapCamera();
    this.persist();
  }

  newGame(difficulty: Difficulty) {
    this.loadGame(newSave(difficulty));
  }

  get kid() {
    return this.save.difficulty === "kid";
  }

  get airPocketsOpen() {
    return this.save.difficulty !== "challenge";
  }

  setDifficulty(difficulty: Difficulty) {
    if (this.kid || difficulty === "kid") return;
    this.save.difficulty = difficulty;
    const s = this.sub;
    const w = this.world;
    const buried = () => w.caveHit(s.x, s.y, this.subHalf, this.subAbove, this.subBelow);
    const pocket = w.airPockets.find((p) => Math.abs(s.x - p.x) < p.r * 1.5);
    const wasBuried = buried();
    w.setAirPockets(this.airPocketsOpen);
    // Filling in a pocket around the sub would bury it, so it drops back to the tunnel below.
    if (this.mode === "diving" && pocket && !wasBuried && w.inCave(s.x) && buried()) {
      s.x = pocket.x;
      s.y = pocket.from * PX_PER_M;
      s.vx = s.vy = 0;
      this.depthHeld = false;
      this.pocketLevel = 0;
      this.snapCamera();
    }
    this.persist();
  }

  // ---- Economy -----------------------------------------------------------

  cargoValue() {
    let v = 0;
    for (const k of ITEM_KINDS) v += (this.save.cargo[k] ?? 0) * ITEMS[k].value;
    return v;
  }

  cargoCount() {
    let n = 0;
    for (const k of ITEM_KINDS) n += this.save.cargo[k] ?? 0;
    return n;
  }

  sellAll() {
    const v = this.cargoValue();
    if (!v) return 0;
    this.save.money += v;
    this.save.stats.earned += v;
    this.save.cargo = {};
    this.persist();
    return v;
  }

  /** The x range of the world on screen plus a margin, where nothing may appear. */
  /** Price of the next purchase of an item, or null when it is fully bought. */
  gearCost(id: Exclude<GearId, "candles">) {
    return this.save[id] ? null : GEAR[id].cost;
  }

  buyGear(id: Exclude<GearId, "candles">) {
    const cost = this.gearCost(id);
    if (cost === null || this.save.money < cost) return false;
    this.save.money -= cost;
    this.save[id] = true;
    this.audio.play("chime1");
    this.persist();
    return true;
  }

  /** Adds or removes air gear without a purchase (for the test panel); `all` sets the whole range instead of one step. */
  setGear(id: GearId, step: number, all = false) {
    if (id === "candles")
      this.save.candles = clamp(
        all ? (step > 0 ? GEAR.candles.max : 0) : this.save.candles + step,
        0,
        GEAR.candles.max,
      );
    else this.save[id] = step > 0;
    this.candlesLeft = this.gear.candles;
    this.persist();
  }

  /**
   * The airless Crimson Sea starts with the spotlight and sonar off every time you arrive, whatever you chose before;
   * leaving it puts your choices back. `fresh` is a game load, where the saved values may be this zone's own and are not trusted.
   */
  private applyZoneSwitches(fresh: boolean) {
    if (!this.save.visited.includes(this.save.zone)) this.save.visited.push(this.save.zone);
    const space = !!this.world.def.space;
    if (space && !this.switchStash) {
      this.switchStash = fresh
        ? { lamp: "auto", sonar: "auto" }
        : { lamp: this.save.lamp, sonar: this.save.sonar };
      this.save.lamp = "off";
      this.save.sonar = "off";
    } else if (!space && this.switchStash) {
      this.save.lamp = this.switchStash.lamp;
      this.save.sonar = this.switchStash.sonar;
      this.switchStash = null;
    }
  }

  setSwitch(key: "lamp" | "sonar", mode: SwitchMode) {
    this.save[key] = mode;
    this.persist();
  }

  buyWeights() {
    if (this.save.weights || this.save.money < WEIGHTS.cost) return false;
    this.save.money -= WEIGHTS.cost;
    this.save.weights = true;
    this.audio.play("chime1");
    if (this.mode === "docked") this.resetSub(this.monster.stage === "watch");
    this.persist();
    return true;
  }

  /** Gives or takes away the dive weights without a purchase (for the test panel). */
  setSkin(skin: SkinId) {
    this.save.skin = skin;
    if (this.mode === "docked") this.resetSub();
    this.persist();
  }

  /** Adds a skin to the player's collection; true if it was new. */
  unlockSkin(skin: SkinId) {
    if (this.save.skins.includes(skin)) return false;
    this.save.skins.push(skin);
    this.persist();
    return true;
  }

  /** Logs an animal in the catalog the first time the player really sees it. */
  noteSeen(kind: CreatureKind) {
    if (this.mode !== "diving" || this.save.seen.includes(kind) || !BESTIARY.includes(kind)) return;
    this.save.seen.push(kind);
    this.ui.toast(`New creature: ${CREATURES[kind].name} · ${this.save.seen.length}/${BESTIARY.length} in the catalog`);
    if (this.save.seen.length >= BESTIARY.length && !this.save.achievements.includes("bestiary")) {
      this.save.achievements.push("bestiary");
      if (this.unlockSkin("hammerhead")) this.ui.toast(`Unlocked: ${SKINS.hammerhead.name} · equip it in Settings`);
      setTimeout(() => this.ui.showAchievement("Achievement unlocked: Marine Biologist", "Every animal spotted and added to the catalog."), 2500);
    }
    this.persist();
  }

  setWeights(on: boolean) {
    this.save.weights = on;
    this.weightsOn = on;
    this.weightsDropped = false;
    this.weightFx = [];
    this.persist();
  }

  /** Lets both weights go: they drop away with a burst of bubbles, and the sub shoots upward. */
  private stopCruise(why: string) {
    if (!this.cruise) return;
    this.cruise = 0;
    this.audio.play("menuTick");
    this.say(why, "#9AA7C2");
  }

  /** Inside a headland's rock, as opposed to open water above it. */
  private underground() {
    return this.world.inCave(this.sub.x) && this.sub.y > this.world.floorAt(this.sub.x) + 20;
  }

  /** Which limit the sub is within CRUISE_LIMIT_M of going down: the depth rating, or sea floor already on the map. Cruising up runs all the way to the surface. */
  private cruiseLimit(dir: -1 | 1) {
    const s = this.sub;
    const margin = CRUISE_LIMIT_M * PX_PER_M;
    if (dir < 0) return null;
    if (this.depthM > this.depthRating - CRUISE_LIMIT_M) return "deep";
    const floor = this.world.clearFloorAt(s.x, this.subHalf);
    if (floor - this.subBelow - s.y < margin && this.explored?.has(s.x, floor)) return "close to the sea floor";
    return null;
  }

  private cruiseToDepthLock() {
    const s = this.sub;
    this.cruise = 0;
    this.depthHeld = true;
    this.holdY = s.y;
    this.holdRate = 6;
    this.holdSteering = true;
    this.audio.play("menuTick");
    this.say("Cruise off: depth locked", "#9CF2C4");
  }

  private updateCruise(dt: number, a: { x: number; y: number }, airborne: boolean) {
    const s = this.sub;
    const dir = Math.abs(a.y) > 0.5 ? Math.sign(a.y) : 0;
    const blocked = this.underground() || s.battery <= 0 || this.atSurface || airborne;
    if (this.cruise) {
      this.cruiseAge += dt;
      const manual = Math.abs(a.y) > 0.1;
      if (!manual) this.cruiseNeedsRelease = false;
      if (manual && !this.cruiseNeedsRelease) return this.stopCruise("Cruise off");
      if (s.battery <= 0) return this.stopCruise("Cruise off: battery empty");
      if (this.underground()) return this.stopCruise("Cruise off: no cruising in caves");
      if (this.cruise < 0 && (this.atSurface || airborne)) {
        this.cruiseStill = 0;
        if ((this.cruiseSurfaceT += dt) > (this.propellerLevel >= STATS.speed.length - 1 ? CRUISE_SURFACE_HOLD_MAX_PROP : CRUISE_SURFACE_HOLD)) return this.stopCruise("Cruise off: surfaced");
        return;
      }
      if (this.cruiseLimit(this.cruise)) return this.cruiseToDepthLock();
      this.cruiseStill = Math.abs(s.vy) < 6 && this.cruiseAge > 0.6 ? this.cruiseStill + dt : 0;
      if (this.cruiseStill > 0.5) return this.stopCruise("Cruise off: blocked");
    }
    if (this.cruise || blocked) {
      this.cruiseHeld = 0;
      this.cruiseOffer = 0;
    } else {
      if (dir && dir === this.cruiseHeldDir) this.cruiseHeld += dt;
      else this.cruiseHeld = 0;
      this.cruiseHeldDir = dir;
      if (this.cruiseHeld >= CRUISE_OFFER_AFTER) {
        this.cruiseOffer = dir as -1 | 1;
        this.cruiseOfferLeft = CRUISE_OFFER_LINGER;
      } else if (this.cruiseOffer && !dir && (this.cruiseOfferLeft -= dt) <= 0) this.cruiseOffer = 0;
      else if (this.cruiseOffer && dir && dir !== this.cruiseOffer) this.cruiseOffer = 0;
    }
    if (!this.input.pressed("cruise")) return;
    if (this.cruise) return this.stopCruise("Cruise off");
    if (this.underground()) return this.say("No cruising in caves", "#9AA7C2");
    if (s.battery <= 0) return this.say("No battery to cruise", "#9AA7C2");
    if (airborne) return;
    const heading = Math.abs(s.vy) > 20 ? (Math.sign(s.vy) as -1 | 1) : this.atSurface ? 1 : -1;
    const want = (dir || this.cruiseOffer || heading) as -1 | 1;
    if (want < 0 && this.atSurface) return this.say("Already at the surface", "#9AA7C2");
    const limit = this.cruiseLimit(want);
    if (limit) return this.say(`Too ${limit} to cruise ${want < 0 ? "up" : "down"}`, "#9AA7C2");
    this.cruise = want;
    this.cruiseOffer = 0;
    this.cruiseHeld = 0;
    this.cruiseAge = 0;
    this.cruiseStill = 0;
    this.cruiseSurfaceT = 0;
    this.cruiseNeedsRelease = Math.abs(a.y) > 0.1;
    this.depthHeld = false;
    this.audio.play("chime1");
    this.say(want < 0 ? "Cruising up" : "Cruising down", "#9CF2C4");
  }

  private releaseDepth() {
    this.depthHeld = false;
    this.audio.play("menuTick");
    this.say("Depth released", "#9AA7C2");
  }

  private dropWeights() {
    const s = this.sub;
    this.weightsOn = false;
    this.weightsDropped = true;
    s.vy -= WEIGHTS.kick;
    const cos = Math.cos(s.tilt);
    const sin = Math.sin(s.tilt);
    const mounts =
      this.save.skin === "challenger"
        ? challengerWeights(this.subPose)
        : this.save.skin === "ulysses"
          ? ULYSSES_WEIGHTS
          : weightMounts(this.up.cargo).map((x) => ({ x, y: WEIGHT_Y }));
    for (const { x: lx, y: ly } of mounts) {
      this.weightFx.push({
        x: s.x + s.facing * (lx * cos - ly * sin),
        y: s.y + lx * sin + ly * cos,
        vx: s.vx * 0.3 + lx * 0.9,
        vy: 30,
        rot: s.tilt,
        vr: (Math.random() - 0.5) * 5,
        rest: false,
      });
    }
    this.emitBubbles(s.x, s.y + 24, 26, 70);
    this.audio.play("clank2", 0.9);
    this.audio.play("splash", 0.4);
    this.shake = Math.max(this.shake, 0.18);
    this.popup(s.x, s.y - 60, "Weights dropped!", "#FFD34D");
  }

  buy(id: UpgradeId, island: string) {
    const next = UPGRADES[id].levels[this.owned[id] + 1];
    if (!next || next.found || this.save.money < next.cost) return false;
    const slot = stockAt(id, this.save.stock[id], this.save.zone, island).open;
    if (slot < 0) return false;
    this.save.stock[id].push(slot);
    this.save.money -= next.cost;
    this.owned[id]++;
    delete this.save.equipped[id];
    this.audio.play("chime1");
    if (this.mode === "docked") this.resetSub();
    this.persist();
    return true;
  }

  /** The Challenger skin lies flat on the ship, and slowly rights itself once the tether has gone back up after launch; it lies down again as the tether drops near the surface. */
  private updatePose(dt: number) {
    const climb = this.save.skin === "challenger" && this.mode === "diving" ? clamp(-this.sub.vy / 150, 0, 1) : 0;
    this.boomLift += (climb - this.boomLift) * damp(5, dt);
    const out = this.mode === "diving" && this.lampOn && this.up.light > 0 ? 1 : 0;
    this.boomOut += clamp(out - this.boomOut, -BOOM_SPEED * dt, BOOM_SPEED * dt);
    const shark = this.save.skin === "hammerhead";
    this.sharkPhase += dt * (1 + SHARK_BOOST_TAIL * this.subBoost);
    const hatchTo = shark && this.mode === "diving" ? 1 : 0;
    this.hatch += clamp(hatchTo - this.hatch, -HATCH_SPEED * dt, HATCH_SPEED * dt);
    if (shark && this.mode === "diving") this.hoist = Math.max(0, this.hoist - dt / HOIST_LOWER_TIME);
    if (this.mode === "docked") {
      this.subPose = 0;
      return;
    }
    if (this.reelDir < 0) this.subPose = Math.max(0, this.subPose - POSE_FALL * dt);
    else if (this.reel >= 1) this.subPose = Math.min(1, this.subPose + POSE_RISE * dt);
  }

  /** The open portal hums on a loop, louder and panned toward it as you get closer, and silent beyond earshot. */
  private portalHum(listenX: number) {
    const portal = this.openPortal();
    if (!portal || this.travel) return this.audio.setPortal(0, 0);
    const dx = portal.x - listenX;
    this.audio.setPortal(1 - clamp(Math.abs(dx) / PORTAL_EARSHOT, 0, 1), clamp(dx / 1500, -1, 1) * 0.7);
  }

  private rigSounds(dt: number) {
    const rig = this.world.def.rig;
    const live = !this.intro && !this.travel;
    let pipe = 0;
    let drill = 0;
    let pan = 0;
    if (rig && live && this.underwater) {
      const x = rig.x + RIG_RISER;
      const dx = x - this.sub.x;
      const heard = (d: number) => clamp((RIG_HUM_EARSHOT - d) / (RIG_HUM_EARSHOT - RIG_HUM_FULL), 0, 1);
      pipe = heard(Math.abs(dx));
      drill = heard(Math.hypot(dx, this.world.floorAt(x) - RIG_BIT_HEIGHT - this.sub.y));
      pan = clamp(dx / 1500, -1, 1) * 0.7;
    }
    const listenX = this.mode === "diving" ? this.sub.x : this.ship.x;
    const approach = rig && live ? clamp((RIG_MUSIC_SILENT + RIG_MUSIC_FADE - (rig.x - listenX)) / RIG_MUSIC_FADE, 0, 1) : 0;
    this.rigHeard = !!rig && live && Math.abs(listenX - rig.x) < rig.near + (this.rigHeard ? 200 : 0);
    const aboard = this.mode === "docked" && this.rigNear;
    this.audio.rigTick(dt, this.rigHeard, aboard, !this.underwater, pipe, drill, pan, approach);
    // The sub never zooms out for the rig, but its rig loop still needs the room.
    const heardZoom = !live ? 1 : this.mode === "docked" ? this.vista : this.rigHeard ? rig!.zoom : 1;
    this.audio.setDistance(distanceGain(heardZoom), !this.underwater);
  }

  /** A zone's name, or question marks for a secret zone not yet visited. */
  zoneName(zone: number) {
    return ZONES[zone].secret && !this.save.visited.includes(zone) ? "???" : ZONES[zone].name;
  }

  /** The portal in this zone, if it is open. */
  openPortal() {
    return PORTALS.find((p) => p.zone === this.save.zone && (!p.sealed || this.save.portal) && (!p.chase || this.save.monsterWoke));
  }

  dockSpot(): DockSpot {
    if (this.mode !== "docked") return null;
    const x = this.ship.x;
    for (const isl of this.world.def.islands)
      if (Math.abs(isl.x - x) < 200) return { kind: "shop", name: isl.name };
    const z = this.save.zone;
    const portal = this.openPortal();
    if (portal && Math.abs(portal.x - x) < 200) return { kind: "portal", portal };
    if (x > this.world.width - SAIL_ZONE && routesFrom(z, "east", this.owned).length)
      return { kind: "sail", side: "east", name: "the route map" };
    if (x < SAIL_ZONE && routesFrom(z, "west", this.owned).length)
      return { kind: "sail", side: "west", name: "the route map" };
    return null;
  }

  // ---- Main update -------------------------------------------------------

  private step(dt: number) {
    if (this.input.pressed("menu")) this.ui.onMenuKey();
    this.t += dt;
    this.floatShip(dt);
    this.underwater = this.mode === "diving" && this.sub.y > (this.underwater ? 16 : 30);
    this.updateGear(dt);
    this.audio.setScene(this.underwater ? "dive" : "surface");
    this.audio.setSailing(
      (this.mode === "docked" && !this.paused && !this.travel && (this.shipCruise !== 0 || Math.abs(this.input.axis().x) > 0.2)) ||
        (this.radioCall && !this.paused && this.shipInView()),
      1 + BOOST_ENGINE_VOLUME * this.boost,
      1 + BOOST_ENGINE_PITCH * this.boost,
    );
    this.audio.setMenu(this.intro);
    this.audio.setMusicOff(!!this.world.def.space);
    if (this.mode !== "diving") this.audio.zenPause();
    this.audio.setNightMusic(daylight(this.day).night > 0.5);
    this.audio.setCrimson(
      !!this.world.def.space && this.underwater,
      this.world.abyss !== null && this.sub.y > this.world.abyssTop(this.sub.x),
    );
    this.flicker = Math.max(0, this.flicker - dt);
    this.shipFlicker = Math.max(0, this.shipFlicker - dt);
    this.shipLampLevel += ((this.shipLampOff ? 0 : 1) - this.shipLampLevel) * damp(14, dt);
    const dark = !!this.world.def.space || daylight(this.day).night > 0.5;
    if (dark !== this.shipLampsOn) {
      if (this.shipLampsOn !== null && this.mode === 'docked' && !this.shipLampOff) this.audio.shipLightSwitch();
      this.shipLampsOn = dark;
    }
    if (this.radioFx >= 0) {
      const before = this.radioFx;
      this.radioFx += dt;
      if (before < RADIO_FX_SWITCH && this.radioFx >= RADIO_FX_SWITCH) {
        this.radioReply = {
          text: this.shipInView() ? "Coming in!" : "On my way!",
          age: 0,
          life: SPEECH_TIME,
          side: this.ship.x > this.sub.x ? 1 : -1,
        };
      }
      if (this.radioFx > RADIO_FX_END) this.radioFx = -1;
    }
    if (this.radioReply) {
      this.radioReply.age += dt;
      if ((this.radioReply.life -= dt) <= 0) this.radioReply = null;
    }
    this.glitch = this.glitchHeld ? GLITCH_TIME : Math.max(0, this.glitch - dt);
    if (this.deathGlitch !== null && (this.deathGlitch -= dt) <= 0) {
      this.deathGlitch = null;
      this.startGlitch();
      if (this.crack !== null) this.sinkSpeed = 0;
    }
    if (this.crack !== null) this.tickCrack(dt);
    if (this.lostBumpers.length) this.tickLostBumpers(dt);
    if (this.implode) this.tickImplode(dt);
    if (this.sinkSpeed !== null) this.tickSink(dt);
    if (this.intro) this.speech = [];
    if (this.speech.length) {
      for (const b of this.speech) {
        b.life -= dt;
        b.age += dt;
      }
      this.speech = this.speech.filter((b) => b.life > 0);
    }
    const listenX = this.mode === "diving" ? this.sub.x : this.ship.x;
    this.portalHum(listenX);
    this.rigSounds(dt);
    this.updatePose(dt);
    const islandDist = Math.min(
      Infinity,
      ...this.world.def.islands.map((isl) => Math.abs(isl.x - listenX)),
    );
    const daytime = !this.world.def.space && daylight(this.day).night < 0.5;
    this.audio.gulls(dt, daytime && !this.intro ? clamp(1 - islandDist / GULL_EARSHOT, 0, 1) : 0);
    this.audio.musicTick(dt, this.depthM);
    this.audio.gullMuffleTick(dt, this.depthM);
    const [dim, full] = this.world.def.darkness;
    const deep = this.mode === "diving" && this.depthM > dim + (full - dim) * 0.25;
    const wantDark = this.world.def.space || daylight(this.day).night > 0.5 || deep;
    this.uiDark += ((wantDark ? 1 : 0) - this.uiDark) * damp(2.5, dt);
    this.audio.setPropeller(
      this.mode === "diving" && !this.isShark && (this.driving || this.depthHeld),
      this.driving ? 1 + BOOST_ENGINE_VOLUME * this.subBoost : HOLD_MOTOR_VOLUME,
      1 + BOOST_ENGINE_PITCH * this.subBoost,
    );
    this.audio.setHeartbeat(
      this.mode === "diving" &&
        !this.paused &&
        (this.holdingBreath || this.monster.stage === "chase"),
    );
    this.audio.tick(dt, this.warning && !this.paused);
    this.audio.setBatteryBeep(this.mode === "diving" && !this.paused && this.batteryBeep);
    let whaleDist = Infinity;
    let whaleDx = 0;
    if (this.mode === "diving" && !this.paused) {
      for (const c of this.world.creatures) {
        if (c.kind !== "whale" && c.kind !== "bluewhale" && c.kind !== "whitewhale") continue;
        const d = Math.hypot(c.x - this.sub.x, c.y - this.sub.y);
        if (d < whaleDist) {
          whaleDist = d;
          whaleDx = c.x - this.sub.x;
        }
      }
    }
    this.audio.whales(dt, whaleDist, whaleDx);
    if (this.mode === "diving" && !this.paused) {
      this.spotCreatures();
      this.updateMonster(dt);
      this.updateGlitch(dt);
    }
    this.driving = false;
    this.warning = false;
    if (this.world.def.catalog) this.day = NOON;
    else if (!this.paused) {
      this.day = (this.day + dt / DAY_SECONDS) % 1;
      this.days += dt / DAY_SECONDS;
    }
    const dry = this.world.def.space || this.world.def.catalog || !!this.world.def.polar;
    const wantRain = dry ? 0 : this.debugRain === null ? rainAt(this.days) : this.debugRain ? 1 : 0;
    this.rain += clamp(wantRain - this.rain, -dt * 0.25, dt * 0.25);
    this.audio.rainTick(dt, this.rain, this.depthM);
    const live = !this.paused && !this.travel;
    const cavern = this.world.abyss?.zoom;
    const inAbyss =
      cavern !== undefined &&
      this.sub.y > this.world.abyssTop(this.sub.x) &&
      this.sub.y < this.world.abyssBottom(this.sub.x);
    this.vista = this.mode === "docked" ? this.pullOut() : 1;
    const zoomTarget =
      this.mode === "diving"
        ? this.debugFast
          ? DEBUG_ZOOM
          : inAbyss
            ? cavern
            : this.diveZoomBase() * (1 - (1 - BOOST_ZOOM) * 0.5 * this.subBoost)
        : this.pullOut(1 - (1 - BOOST_ZOOM) * this.boost);
    if (Math.abs(zoomTarget - this.zoom) > 0.001) {
      const step = damp(this.mode === "docked" && (this.world.def.polar?.shipZoom || this.world.def.rig) ? SHIP_ZOOM_RATE : this.mode === "diving" ? 1.2 : 1.6, dt);
      // Easing the view's size instead makes pulling in from the oil rig look as slow as pulling out.
      if (this.mode === "docked" && this.rigSky > 0.01 && zoomTarget > this.zoom) this.zoom = 1 / (1 / this.zoom + (1 / zoomTarget - 1 / this.zoom) * step);
      else this.zoom += (zoomTarget - this.zoom) * step;
      this.applyView();
    }

    if (live) {
      if (this.mode === "docked") this.updateDocked(dt);
      else this.updateDiving(dt);
    } else if (this.mode === "docked") {
      this.placeDockedSub();
    }
    if (this.travel) this.updateTravel(dt);

    const target = this.mode === "diving" && live ? { x: this.sub.x, y: this.sub.y } : null;
    const watch = live
      ? { x: this.ship.x, y: MONSTER_WATCH_DEPTH * PX_PER_M }
      : null;
    const creatures = this.world.creatures;
    this.world.hunting = this.save.difficulty === "challenge";
    this.world.night = daylight(this.day).night > 0.5;
    this.world.surfaceT = this.t;
    this.world.shipX = this.ship.x;
    for (const c of creatures) {
      if (this.world.def.catalog && !c.free) c.phase += dt;
      else updateCreature(c, dt, this.world, c.state === "lurk" ? watch : target);
    }
    for (let i = creatures.length - 1; i >= 0; i--) {
      if (creatures[i].state === "dead" && creatures[i].dying > DEATH_FADE_END)
        creatures.splice(i, 1);
    }
    this.world.sight = { x: this.cam.x, y: this.cam.y, hw: this.view.w / 2, hh: this.view.h / 2 };
    tickReplacements(this.world, dt);
    this.updateWhaleFx(dt);
    this.world.trackReveal(this.sub.x, this.sub.y, dt);
    this.updateExplored();
    this.updateEffects(dt);
    this.updateCamera(dt);
  }

  /** Moves the ship from the path of a surfacing whale, and turns the spray, splashes and blows it makes into particles and sound. */
  private updateWhaleFx(dt: number) {
    this.ship.x = clearShip(this.world, this.ship.x, dt);
    const fx = this.world.surfFx;
    if (!fx.length) return;
    const listenX = this.mode === "diving" ? this.sub.x : this.ship.x;
    const under = this.mode === "diving" && this.sub.y > 40;
    const burst = (x: number, y: number, count: number, up: number, side: number, r: number) => {
      for (let i = 0; i < count; i++) {
        const life = 0.8 + Math.random() * 0.7;
        this.foam.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * side, vy: -up * (0.6 + Math.random() * 0.6), r: r * (0.6 + Math.random() * 0.8), life, max: life, spray: true });
      }
    };
    for (const e of fx) {
      const reach = Math.max(0, 1 - Math.abs(e.x - listenX) / 2600);
      const pan = clamp((e.x - listenX) / 1500, -1, 1);
      if (e.kind === "spray") burst(e.x, e.y, 2, 340 * Math.sqrt(e.size), 70 * e.size, 3.2);
      else if (e.kind === "blow") this.audio.blow(reach * reach, pan, under);
      else if (e.kind === "bite") this.audio.play("bite", reach * reach, pan, WHALE_BITE_RATE);
      else if (e.kind === "ink") {
        for (let i = 0, n = Math.round(6 * e.size); i < n; i++) {
          const life = 2.5 + Math.random() * 2;
          const a = Math.random() * Math.PI * 2;
          const v = 20 + Math.random() * 60 * e.size;
          this.dust.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 10 + Math.random() * 14 * Math.sqrt(e.size), life, max: life, ink: true });
        }
      } else {
        burst(e.x, e.y, Math.round(10 + 14 * e.size), 260 * Math.sqrt(e.size), 220 * e.size, 3);
        const level = waveY(e.x, this.t);
        this.foam.push({ x: e.x, y: level, vx: 0, vy: 0, r: 8 * e.size, life: 1.6, max: 1.6, spray: false });
      }
    }
    fx.length = 0;
  }

  private stopShipCruise(why: string) {
    if (!this.shipCruise) return;
    this.shipCruise = 0;
    this.audio.play("menuTick");
    this.say(why, "#9AA7C2");
  }

  /** Surface cruise control: C sails the ship left or right on its own until a key, C or the end of the sea. Returns the steering to use, or 0 for none. */
  private updateShipCruise(raw: number) {
    const held = Math.abs(raw) > 0.2;
    if (this.shipCruise) {
      if (!held) this.shipCruiseNeedsRelease = false;
      if (held && !this.shipCruiseNeedsRelease) this.stopShipCruise("Cruise off");
    }
    if (this.input.pressed("cruise")) {
      if (this.shipCruise) this.stopShipCruise("Cruise off");
      else {
        this.shipCruise = held ? (Math.sign(raw) as -1 | 1) : (this.ship.facing as -1 | 1);
        this.shipCruiseNeedsRelease = held;
        this.audio.play("chime1");
        this.say(this.shipCruise < 0 ? "Cruising left" : "Cruising right", "#9CF2C4");
      }
    }
    return this.shipCruise;
  }

  private tickSurfaceWet(dt: number) {
    const s = this.sub;
    const top = s.y + this.surfaceBob - (this.save.skin === "ulysses" ? 64 : 22);
    const wy = waveY(s.x, this.t);
    if (top > wy + 4) this.wet.stop();
    else if (!this.wet.active && !this.wet.needDive && top < wy - 2) this.wet.start(true);
    if (this.wet.active) this.wet.update(dt, top < wy, { x: s.x, y: s.y + this.surfaceBob, facing: s.facing, tilt: s.tilt }, (x) => waveY(x, this.t));
  }

  private updateDocked(dt: number) {
    this.wet.update(dt, this.hoist >= 1, { x: this.sub.x, y: this.sub.y + this.surfaceBob, facing: this.sub.facing, tilt: this.sub.tilt }, (x) => waveY(x, this.t));
    this.tickDistress(dt);
    const raw = this.input.axis().x;
    const ax = this.updateShipCruise(raw) || raw;
    if (Math.abs(ax) > 0.2) this.ship.facing = ax > 0 ? 1 : -1;
    const prevVx = this.ship.vx;
    const boosting = this.input.isDown("boost") && Math.abs(ax) > 0.2;
    this.boost += ((boosting ? 1 : 0) - this.boost) * damp(2.5, dt);
    if (boosting) this.boostUsed = true;
    if (
      Math.abs(ax) > 0.2 &&
      !this.boostUsed &&
      !this.speech.length &&
      (this.boostTipWait -= dt) <= 0
    ) {
      this.boostTipWait = 25 + Math.random() * 20;
      this.say(
        this.ui.touch
          ? "Hold the Boost button to sail faster!"
          : "Hold 'Shift' or ',' to boost the ship!",
        "#6CC5F0",
      );
    }
    this.ship.vx +=
      (ax * 280 * STATS.speed[this.propellerLevel] * (1 + (BOOST_SPEED - 1) * this.boost) - this.ship.vx) * damp(Math.abs(ax) > 0.2 ? 2.5 + this.boost : 1.1, dt);
    const x = this.ship.x + this.ship.vx * dt;
    const shelf = this.world.def.polar?.shelf;
    const lo = shelf && this.ship.x > shelf.x1 ? shelf.x1 + ICE_STOP : SHIP_MARGIN;
    const hi = shelf && this.ship.x < shelf.x0 ? shelf.x0 - ICE_STOP : this.world.shipEast;
    this.ship.x = clamp(x, lo, hi);
    if (this.ship.x !== x) {
      this.ship.vx = 0;
      if (this.shipCruise) this.stopShipCruise("Cruise off: end of the line");
      if (shelf && this.ship.x !== SHIP_MARGIN && this.ship.x !== this.world.shipEast && this.t - this.iceBumpAt > 5) {
        this.iceBumpAt = this.t;
        this.say("An ice shelf blocks the way.", "#6CC5F0");
      }
    }
    const accel = (this.ship.vx - prevVx) / dt;
    this.updateSwing(dt, accel);
    const pitchTo = clamp(
      -0.035 * Math.abs(this.ship.vx / 280) - 0.00007 * accel * this.ship.facing,
      -0.17,
      0.05,
    );
    this.shipPitch += (pitchTo - this.shipPitch) * damp(4, dt);
    if (Math.abs(ax) > 0.2 || Math.abs(this.ship.vx) > 8)
      this.shipProp += (0.6 + Math.abs(this.ship.vx) * 0.012) * dt * 10;
    this.emitWake(dt, Math.abs(this.ship.vx) / 280);
    this.placeDockedSub();

    const lampsLit = !!this.world.def.space || daylight(this.day).night > 0.5;
    if (this.input.pressed("lamp") && this.up.light >= 1 && lampsLit) {
      this.shipLampOff = !this.shipLampOff;
      this.shipFlicker = this.shipLampOff ? 0 : FLICKER_TIME * 0.8;
      this.audio.shipLightSwitch();
    }
    if (this.input.pressed("sonar") && this.up.sonar >= 1) {
      this.ui.cycleShipSonar();
      this.audio.play("menuTick");
    }

    const over = !this.shipSonarOff && this.up.sonar >= STATS.shipDetectorLevel && this.world.items.some(
      (it) =>
        it.alive &&
        ITEMS[it.kind].value >= VALUABLE_TREASURE &&
        Math.abs(it.x - this.ship.x) < TREASURE_DETECT_RANGE,
    );
    this.shipStill = Math.abs(this.ship.vx) < 15 ? this.shipStill + dt : 0;
    this.valuableBelow = over;
    if (!this.shipSonarOff && !this.shipBoosting && this.t - this.pingAt >= STATS.sonarInterval[this.up.sonar]) this.pingAt = this.t;
    this.pinSpeech("treasure", over && !this.ui.sounderOpen && !this.shipBoosting, "Something valuable below!", "#F6C445");
    this.treasureAlert += ((over ? 1 : 0) - this.treasureAlert) * damp(6, dt);

    if (this.input.pressed("dive") || this.input.pressed("down")) this.lowering = true;
    const lowering = this.lowering;
    const dir = lowering ? -1 : this.hoist < 1 ? 1 : 0;
    if (dir !== this.hoistDir) {
      this.hoistDir = dir;
      if (dir) {
        this.audio.stop("tetherReel");
        this.audio.stop("tetherHydraulic");
        this.audio.play("tetherReel");
        this.audio.play("tetherHydraulic");
      }
    }
    this.hoist = clamp(this.hoist + (lowering ? -dt / HOIST_LOWER_TIME : dt / HOIST_RAISE_TIME), 0, 1);
    if (lowering && this.hoist <= HOIST_RELEASE) {
      this.lowering = false;
      this.launch();
      return;
    }
    if (this.input.pressed("action")) this.useDockSpot();

    this.saveTimer += dt;
    if (this.saveTimer > 8 && this.hasSave) {
      this.saveTimer = 0;
      this.persist();
    }
  }

  /** Starts the trip to a zone end picked on the route map. */
  sailTo(dest: Endpoint, x?: number) {
    if (this.mode !== "docked" || this.travel) return;
    if (x !== undefined) this.save.portal = true;
    this.travel = { to: dest, x, t: 0, switched: false };
  }

  useDockSpot() {
    const spot = this.dockSpot();
    if (!spot) return;
    if (spot.kind === "shop") this.ui.openShop(spot.name);
    else if (spot.kind === "portal") {
      this.audio.play("portal3");
      this.ui.openRouteMap({ zone: this.save.zone, side: "east" }, spot.portal);
    } else this.ui.openRouteMap({ zone: this.save.zone, side: spot.side });
  }

  launch() {
    if (this.mode !== "docked") return;
    this.mode = "diving";
    this.wet.stop(true);
    this.shipLampOff = false;
    this.shipSonarOff = false;
    this.shipCruise = 0;
    this.radioCall = false;
    this.hookGrip = 0;
    this.alarmed = false;
    this.audio.play("splash");
    this.treasureAlert = 0;
    const x = this.dockedX();
    const watched = this.monster.stage === "watch";
    this.resetSub(watched);
    if (watched) {
      this.monster = { stage: "chase", t: 0 };
      const hunter = this.world.creatures.find((c) => c.kind === "leviathan");
      if (hunter) hunter.state = "idle";
      this.growlTimer = 2;
    }
    const s = this.sub;
    s.x = x;
    s.y = this.hoistedY() + (this.save.skin === "hammerhead" ? SHARK_REST_Y : 0);
    s.vy = 150;
    s.vx = this.ship.vx * 0.5;
    if (this.save.skin === "challenger") s.facing = this.ship.facing > 0 ? -1 : 1;
    this.depthHeld = false;
    this.cruise = 0;
    this.cruiseOffer = 0;
    this.cruiseHeld = 0;
    this.autoHold = this.isShark;
    this.holdHinted = false;
    this.sonar = { timer: 0.6, ring: -1 };
    this.sonarPings = [];
    this.airLow = false;
    this.holdingBreath = false;
    this.electrolysisOn = false;
    this.spotted.clear();
    if (this.world.def.space && !this.said.has("blood")) {
      this.said.add("blood");
      this.say("Is this... blood?", "#E5484D");
    }
    this.save.stats.dives++;
    this.emitBubbles(s.x, s.y + 10, 14, 40);
    this.emitSplash(s.x);
  }

  /** Splashes and ripples as the sub breaks, rides and leaves the water in an air pocket. */
  private updatePocketWater(dt: number) {
    const s = this.sub;
    const level = this.world.waterline(s.x, s.y);
    const was = this.pocketLevel;
    const afloat = level > 0 && s.y < level + (was ? 55 : 30);
    this.pocketLevel = afloat ? level : 0;
    if (afloat !== was > 0) {
      if (this.t - this.pocketSplashAt < 0.6) return;
      this.pocketSplashAt = this.t;
      const power = clamp(0.4 + Math.abs(s.vy) / 250, 0.4, 1) * (afloat ? 1 : 0.6);
      this.emitPocketSplash(s.x, afloat ? level : was, power);
      this.audio.play("splash", 0.7 * power, 0, 1.25, 0, true);
    } else if (afloat && (this.rippleIn -= dt) <= 0) {
      const moving = Math.abs(s.vx) > 30;
      this.rippleIn = moving ? 0.18 : 0.9;
      const x = s.x - (moving ? Math.sign(s.vx) : Math.random() - 0.5) * 40;
      this.foam.push({ x, y: level, vx: (Math.random() - 0.5) * 20, vy: 0, r: 6 + Math.random() * 5, life: 1.2, max: 1.2, spray: false, water: level });
    }
  }

  private emitPocketSplash(x: number, water: number, power: number) {
    for (let i = 0; i < Math.round(36 * power); i++) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const life = 0.5 + Math.random() * 0.5;
      this.foam.push({ x: x + (Math.random() - 0.5) * 60, y: water - 2, vx: dir * (15 + Math.random() * 90), vy: -(90 + Math.random() * 170) * power, r: 2.2 + Math.random() * 2.8, life, max: life, spray: true, water });
    }
    for (let i = 0; i < 8; i++) {
      const dir = i % 2 ? 1 : -1;
      const life = 0.8 + Math.random() * 0.8;
      this.foam.push({ x: x + dir * (10 + Math.random() * 30), y: water, vx: dir * (30 + Math.random() * 70) * power, vy: 0, r: 6 + Math.random() * 7, life, max: life, spray: false, water });
    }
  }

  private emitSplash(x: number) {
    const surface = (px: number) => waveY(px, this.t) + 4;
    for (let i = 0; i < 38; i++) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const out = Math.random();
      this.foam.push({
        x: x + (Math.random() - 0.5) * 70,
        y: surface(x) - 2,
        vx: dir * (30 + out * 150),
        vy: -(140 + Math.random() * 260) * (1 - out * 0.4),
        r: 1.8 + Math.random() * 2.6,
        life: 0.9 + Math.random() * 0.5,
        max: 1.4,
        spray: true,
      });
    }
    for (let i = 0; i < 14; i++) {
      const px = x + (Math.random() - 0.5) * 90;
      const life = 1.4 + Math.random() * 1.2;
      this.foam.push({
        x: px,
        y: surface(px),
        vx: (px < x ? -1 : 1) * (40 + Math.random() * 90),
        vy: 0,
        r: 8 + Math.random() * 10,
        life,
        max: life,
        spray: false,
      });
    }
  }

  /** Whether a radio call would go out: a surfaced sub and a ship that is out of sight. */
  get radioReady() {
    return this.mode === "diving" && this.gear.radio && !this.radioCall && this.sub.y <= RADIO_MAX_Y && !this.shipInView();
  }

  /** Radio: sends the ship sailing over to a sub that is at the surface. */
  private callShip() {
    if (this.radioCall) return this.say("The ship is already on its way!", "#6CC5F0");
    if (this.sub.y > RADIO_MAX_Y) {
      this.audio.play("invalid");
      return this.say("We need to be near the surface to reach the ship.", "#6CC5F0");
    }
    if (this.shipInView()) return this.say("The ship is right there, no need for the radio!", "#6CC5F0");
    this.radioCall = true;
    this.radioReply = null;
    this.audio.radioCall();
    this.radioFx = 0;
    this.say("I need a pickup.", "#6CC5F0");
  }

  /** While a radio call is active the ship sails to where the sub can mount it. */
  private updateRadioShip(dt: number) {
    if (!this.radioCall) return;
    const s = this.sub;
    const ship = this.ship;
    if (s.y > RADIO_MAX_Y) {
      this.radioCall = false;
      return;
    }
    const mountFor = (f: number) => s.x - SUB_DOCK_OFFSET * f;
    if ((mountFor(ship.facing) - ship.x) * ship.facing < -40) ship.facing = ship.facing === 1 ? -1 : 1;
    const f = ship.facing;
    const tx = mountFor(f);
    const prevVx = ship.vx;
    const boosting = (tx - ship.x) * f > RADIO_BOOST_STOP;
    this.boost += ((boosting ? 1 : 0) - this.boost) * damp(boosting ? 2.5 : 5, dt);
    const want = f * clamp((tx - ship.x) * f * 2.2, 0, RADIO_SHIP_SPEED * STATS.speed[this.propellerLevel] * (1 + (BOOST_SPEED - 1) * this.boost));
    ship.vx += (want - ship.vx) * damp(3.5, dt);
    if (ship.vx * f < 0) ship.vx = 0;
    const x = ship.x + ship.vx * dt;
    const shelf = this.world.def.polar?.shelf;
    const lo = shelf && ship.x > shelf.x1 ? shelf.x1 + ICE_STOP : SHIP_MARGIN;
    const hi = shelf && ship.x < shelf.x0 ? shelf.x0 - ICE_STOP : this.world.shipEast;
    ship.x = clamp(x, lo, hi);
    if (ship.x !== x && Math.abs(tx - ship.x) > 60) {
      ship.vx = 0;
      this.radioCall = false;
      this.say("The ship can't get any closer. Meet it at the edge!", "#6CC5F0");
    }
    const accel = (ship.vx - prevVx) / dt;
    this.updateSwing(dt, accel);
    this.shipPitch += (clamp(-0.035 * Math.abs(ship.vx / 280) - 0.00007 * accel * ship.facing, -0.17, 0.05) - this.shipPitch) * damp(4, dt);
    this.shipProp += (0.6 + Math.abs(ship.vx) * 0.012) * dt * 10;
    this.emitWake(dt, Math.abs(ship.vx) / 280);
  }

  /** True when the sub has settled in at the ship's mounting spot at the surface, ready for the hook to come down. */
  private inDockPosition() {
    const s = this.sub;
    return (
      s.diveTime > 1.5 &&
      s.y < (this.save.skin === "hammerhead" ? SHARK_DOCK_DEPTH : 50) &&
      Math.abs(s.x - (this.ship.x + SUB_DOCK_OFFSET * this.ship.facing)) < DOCK_RANGE
    );
  }

  /** Throws any junk in the hold overboard when the sub mounts the ship. */
  private disposeTrash() {
    let n = 0;
    for (const k of ITEM_KINDS) {
      if (!ITEMS[k].trash || !this.save.cargo[k]) continue;
      n += this.save.cargo[k]!;
      delete this.save.cargo[k];
    }
    if (!n) return;
    this.popup(
      this.ship.x + SUB_DOCK_OFFSET * this.ship.facing,
      -105,
      `Trash disposed (${n})`,
      "#B8D7F5",
    );
  }

  private dock() {
    this.audio.play("clank1");
    if (this.airLow) this.audio.play("breathResurface");
    this.airLow = false;
    this.clingers.release(this.crabHost);
    this.mode = "docked";
    this.radioCall = false;
    this.hoist = 0;
    this.wet.start();
    this.lowering = false;
    const beast = this.monster.stage === "chase" || this.monster.stage === "watch";
    this.resetSub(beast);
    if (beast) {
      this.monster = { stage: "watch", t: 0 };
      const lurker = this.world.creatures.find((c) => c.kind === "leviathan");
      if (lurker) lurker.state = "lurk";
    }
    this.blips = [];
    this.popup(
      this.ship.x + SUB_DOCK_OFFSET * this.ship.facing,
      -70,
      "Docked! Recharged",
      "#9CF2C4",
    );
    this.disposeTrash();
    this.persist();
    if (this.cargoCount() > 0 && this.world.def.islands.length) {
      this.ui.toast("Sail to an island shop to sell your haul");
    }
    if (this.alarmed) {
      this.alarmed = false;
      this.welcomeIn = 3 + Math.floor(Math.random() * 2);
      this.say("That was a close one back there!", "#F6C445");
    } else if (--this.welcomeIn <= 0) {
      this.welcomeIn = 3 + Math.floor(Math.random() * 2);
      this.say(WELCOMES[Math.floor(Math.random() * WELCOMES.length)], "#9CF2C4");
    }
  }

  private tickSwallow(dt: number, sw: { t: number; done: boolean }) {
    const s = this.sub;
    const beast = this.world.creatures.find((c) => c.kind === "leviathan");
    sw.t += dt;
    s.vx = 0;
    s.vy = 0;
    if (!beast) return;
    const into = (70 - 60 * clamp(sw.t / SWALLOW_CLOSE, 0, 1)) * MONSTER_SCALE;
    const tx = beast.x + Math.cos(beast.angle) * into;
    const ty = beast.y + Math.sin(beast.angle) * into;
    const pull = damp(sw.t < SWALLOW_CLOSE ? 2.5 : 8, dt);
    s.x += (tx - s.x) * pull;
    s.y += (ty - s.y) * pull;
    s.tilt +=
      (Math.atan2(Math.sin(beast.angle) * s.facing, Math.abs(Math.cos(beast.angle))) * 0.5 -
        s.tilt) *
      damp(3, dt);
    const shut = clamp((sw.t - SWALLOW_CLOSE) / SWALLOW_SHUT, 0, 1);
    beast.bite = shut > 0 ? -0.25 + 1.25 * shut : -0.25 * clamp(sw.t / 0.5, 0, 1);
    if (sw.t >= SWALLOW_CLOSE + SWALLOW_SHUT && !sw.done) {
      sw.done = true;
      this.shake = 0.6;
      this.audio.hit();
      this.sub.hull = 0;
      this.wreck("leviathan");
    }
  }

  private updateDiving(dt: number) {
    this.tickSurfaceWet(dt);
    const s = this.sub;
    if (this.swallow) return this.tickSwallow(dt, this.swallow);
    if (this.vesselVisit) return this.tickVessel(dt, this.vesselVisit);
    const inp = this.input;
    s.diveTime += dt;
    if (this.gear.radio && inp.pressed("radio")) this.callShip();
    this.updateRadioShip(dt);
    if (this.unlockNote && s.diveTime >= UNLOCK_NOTE_DELAY) {
      this.ui.toast(`Skin unlocked: ${SKINS[this.unlockNote].name} · equip it in Settings`);
      this.unlockNote = null;
    }
    const a = inp.axis();
    const waterY = this.world.waterline(s.x, s.y);
    this.updateCruise(dt, a, s.y < waterY + SURFACE_Y);
    if (this.cruise) a.y = this.cruise;
    const moving = Math.hypot(a.x, a.y) > 0.1;
    const cranks = inp.takeCranks();
    const boosting = inp.isDown("boost") && this.canBoost && s.battery > 0 && moving;
    this.subBoost += ((boosting ? 1 : 0) - this.subBoost) * damp(2.5, dt);
    const speed =
      STATS.speed[this.propellerLevel] *
      (this.debugFast ? 4 : this.clingers.pace) *
      (1 + (SUB_BOOST_SPEED - 1) * this.subBoost);
    if (this.debugFast) {
      s.oxygen = this.maxOxygen;
      s.battery = this.maxBattery;
    }
    const airborne = s.y < waterY + SURFACE_Y;
    if (inp.pressed("drop") && this.weightsOn) this.dropWeights();
    for (const [action, key, owned] of [
      ["lamp", "lamp", this.up.light],
      ["sonar", "sonar", this.up.sonar],
    ] as const) {
      if (!inp.pressed(action) || owned < 1) continue;
      const modes: SwitchMode[] = ["off", "on", "auto"];
      const next = modes[(modes.indexOf(this.save[key]) + 1) % modes.length];
      this.setSwitch(key, next);
      this.audio.play("menuTick");
    }
    if (this.autoHold) {
      if (inp.pressed("hold")) this.autoHold = false;
      else if (!this.depthHeld && !this.atSurface && !airborne && s.battery > 0 && s.diveTime > SHARK_AUTO_HOLD_DELAY) {
        this.autoHold = false;
        this.depthHeld = true;
        this.holdY = s.y;
        this.holdRate = 6;
        this.holdSteering = true;
        this.say("Depth locked", "#9CF2C4");
      }
    }
    if (this.depthHeld && (s.battery <= 0 || airborne)) this.releaseDepth();
    else if (inp.pressed("hold")) {
      if (this.depthHeld) this.releaseDepth();
      else if (!this.atSurface && !airborne && s.battery > 0) {
        this.depthHeld = true;
        this.holdY = s.y;
        this.holdRate = 6;
        this.holdSteering = false;
        this.audio.play("menuTick");
        this.say("Depth locked", "#9CF2C4");
      }
    }
    const fall = this.weightsOn ? WEIGHTS.descent : 1;
    const rise = this.weightsDropped ? WEIGHTS.ascent : 1;
    if (cranks && s.battery <= 0 && !this.audio.isPlaying("rudders")) this.audio.play("rudders");
    s.crankLight = Math.max(0, Math.min(0.8, s.crankLight + cranks * 0.18 - dt * 0.15));

    if (s.battery > 0) {
      if (moving) {
        s.vx += a.x * 560 * speed * dt;
        const ay = airborne ? Math.max(0, a.y) : a.y;
        s.vy += ay * 560 * speed * (ay > 0 ? fall : rise) * dt;
      }
    } else if (cranks) {
      const dx = moving ? a.x : s.facing;
      const dy = moving ? a.y : 0;
      const m = Math.hypot(dx, dy) || 1;
      s.vx += (dx / m) * 75 * cranks;
      s.vy += ((airborne ? Math.max(0, dy) : dy) / m) * 75 * cranks;
    }

    if (this.weightsOn) s.vy += WEIGHTS.pull * dt;
    if (s.y < waterY + SURFACE_Y)
      s.vy += SURFACE_GRAVITY * clamp((waterY + SURFACE_Y - s.y) / SURFACE_RAMP, 0, 1) * dt;

    const drag = Math.exp(-2.4 * dt);
    const top = 250 * speed;
    s.vx *= drag;
    s.vy *= drag;
    const sp = Math.hypot(s.vx, s.vy);
    const limit = top * (s.vy > 0 ? fall : s.vy < 0 ? rise : 1);
    if (sp > limit) {
      s.vx *= limit / sp;
      s.vy *= limit / sp;
    }

    const sinkDepth = (s.y - waterY) / PX_PER_M;
    if (this.depthHeld) {
      const steering = Math.abs(a.y) > 0.1;
      if (steering) this.holdSteering = true;
      else {
        if (this.holdSteering) {
          this.holdSteering = false;
          const lead = HOLD_COAST_M * PX_PER_M * Math.min(1, Math.abs(s.vy) / top);
          this.holdY = Math.max(waterY + SURFACE_Y + 1, s.y + Math.sign(s.vy) * lead);
          this.holdRate = lead > 1 ? Math.abs(s.vy) / lead : 6;
        }
        s.vy = (this.holdY - s.y) * this.holdRate;
      }
      s.battery = Math.max(
        0,
        s.battery - DEPTH_HOLD_DRAIN * (this.weightsOn ? WEIGHTS.holdDrain : 1) * dt,
      );
    } else if (sinkDepth > SINK_START) {
      if (!this.holdHinted && this.depthM >= 250) {
        this.holdHinted = true;
        this.say(
          this.ui.touch
            ? "Tap the depth to lock it"
            : "Press 'E' or '?', or click the depth, to lock it",
          "#9CF2C4",
        );
      }
      const ramp =
        SINK_MIN_RAMP + (1 - SINK_MIN_RAMP) * Math.min(1, (sinkDepth - SINK_START) / SINK_RAMP);
      s.vy +=
        SINK_ACCEL *
        ramp *
        Math.min(SINK_MAX_FACTOR, 1 + Math.max(0, sinkDepth - SINK_START - SINK_RAMP) / 300) *
        dt;
    }

    const px = s.x;
    const py = s.y;
    s.x = clamp(s.x + s.vx * dt, 60, this.world.subEast + SHORE_SLIDE);
    if (this.world.def.land && s.x > this.world.subEast) s.vx = Math.min(s.vx, -SHORE_SLIDE_SPEED - (s.x - this.world.subEast) * 6);
    s.y += s.vy * dt;
    if (s.battery > 0 && moving) {
      s.battery = Math.max(0, s.battery - Math.hypot(s.x - px, s.y - py) * STATS.driveDrain[this.propellerLevel]);
    }

    if (s.y < -90) {
      s.y = -90;
      s.vy = Math.max(0, s.vy);
    }
    if (this.debugFast) {
      // Debug mode passes through terrain.
    } else if (this.world.inCave(s.x) && this.world.inCave(px)) {
      this.collideCave(px, py);
    } else {
      const pace = this.world.floorPace(px, s.x, s.y, this.subHalf, this.subBelow);
      if (pace > 0) s.x = px + (s.x - px) * pace;
      else {
        this.bump(Math.abs(s.vx));
        const cx = px + Math.sign(s.vx) * this.subHalf;
        const fy = this.world.floorAt(cx);
        const cy = fy > s.y - this.subAbove && fy < s.y + this.subBelow ? fy - 2 : s.y;
        const [nx, ny] = this.world.surfaceNormal(cx, cy, [-Math.sign(s.vx), 0]);
        this.kickUpDust(cx, cy, nx, ny, Math.abs(s.vx));
        s.x = px;
        s.vx = 0;
      }
      const clearAt = (x: number) => this.world.clearFloorAt(x, this.subHalf) - this.subBelow;
      if (s.y > clearAt(s.x)) {
        const steep = Math.abs(clearAt(s.x + CLIMB_PROBE / 2) - clearAt(s.x - CLIMB_PROBE / 2)) > CLIMB_PROBE;
        let pushed = false;
        for (let d = 4; steep && !pushed && d <= 64; d += 4) {
          for (const dir of [1, -1]) {
            if (s.y <= clearAt(s.x + dir * d)) {
              s.x += dir * d;
              pushed = true;
              break;
            }
          }
        }
        if (!pushed) {
          s.y = clearAt(s.x);
          if (s.vy > 0) {
            this.bump(s.vy);
            const fy = s.y + this.subBelow;
            const [nx, ny] = this.world.surfaceNormal(s.x, fy - 2, [0, -1]);
            this.kickUpDust(s.x, fy, nx, ny, s.vy);
            s.vy *= -0.2;
          }
          s.vx *= 0.97;
        }
      }
    }

    if (!this.debugFast) this.collideIce(px, py);

    // Never lifts a sub that is already deeper, which could put it inside rock.
    const kidFloor = Math.max(this.depthRating * PX_PER_M, py);
    if (this.kid && !this.debugFast && s.y > kidFloor) {
      s.y = kidFloor;
      s.vy = Math.min(0, s.vy);
    }

    if (this.depthHeld && !this.holdSteering && Math.abs(s.y - this.holdY) > 120) this.releaseDepth();
    if (Math.abs(a.x) > 0.2) s.facing = a.x > 0 ? 1 : -1;
    const lean =
      this.save.skin === "challenger"
        ? clamp(s.vy / 240, -1, 1) * CHALLENGER_TILT + clamp((s.vx * s.facing) / 400, -1, 1) * CHALLENGER_TILT
        : this.isShark
          ? this.animalLean(a)
          : clamp(s.vy / 240, -1, 1) * (this.save.skin === "ulysses" ? ULYSSES_TILT : 0.35);
    const tilt = s.tilt + (lean - s.tilt) * damp(this.save.skin === "ulysses" ? ULYSSES_TILT_RATE : 6, dt);
    if (!this.isShark || this.debugFast || !this.world.inCave(s.x) || !this.world.caveHit(s.x, s.y, this.sharkReach(true, tilt), this.sharkReach(false, tilt), this.sharkReach(false, tilt))) s.tilt = tilt;
    const spin =
      moving && s.battery > 0 ? 0.6 + sp * 0.012 : this.depthHeld ? 0.08 : cranks ? 0.4 : 0;
    s.prop += spin * dt * 10;
    if (airborne) this.bubbleTime = this.bubbleDist = 0;
    else {
      this.bubbleTime += dt;
      this.bubbleDist += Math.hypot(s.vx, s.vy) * dt;
    }
    const bubbleFade = 1 - clamp(Math.max(this.bubbleTime / 10, this.bubbleDist / (200 * PX_PER_M)), 0, 1);
    if (moving && s.battery > 0 && Math.random() < dt * 14 * bubbleFade) this.emitPropBubbles(1, 8);
    else if (this.depthHeld && Math.random() < dt * 1.2 * bubbleFade) this.emitPropBubbles(1, 8);
    const swirlTarget = moving && s.battery > 0 && !airborne ? 0.3 + 0.7 * this.subBoost : 0;
    this.subSwirl += (swirlTarget - this.subSwirl) * damp(3, dt);

    this.driving = moving && s.battery > 0;
    const wasSurfaced = this.atSurface;
    this.atSurface = s.y < this.world.waterline(s.x, s.y) + (this.atSurface ? SURFACE_STAY : SURFACE_ENTER);
    this.shipHint = s.y < (this.shipHint ? SHIP_HINT_STAY : SHIP_HINT_ENTER);
    const surfaced = this.atSurface;
    if (surfaced && !wasSurfaced && this.airLow)
      this.audio.play("breathResurface", 1, 0, 1, 0, this.world.waterline(s.x, s.y) > 0);
    if (surfaced) this.airLow = false;
    else if (s.oxygen <= this.maxOxygen * LOW_AIR) this.airLow = true;
    this.updatePocketWater(dt);
    if (this.lampOn) s.battery = Math.max(0, s.battery - STATS.lampDrain[this.up.light] * dt);
    const electrolysis = this.gear.electrolysis && s.battery > 0;
    if (this.electrolysisOn && !electrolysis && !surfaced)
      this.say("Electrolysis offline: out of battery", "#E5484D");
    this.electrolysisOn = electrolysis;
    if (electrolysis && !surfaced && !this.isShark && (this.ventWait -= dt) <= 0) {
      this.ventWait = 2 + Math.random();
      this.emitVentBubble();
    }
    if (surfaced) s.oxygen = Math.min(this.maxOxygen, s.oxygen + 30 * dt);
    else if (electrolysis) {
      s.battery = Math.max(0, s.battery - GEAR.electrolysis.drain * dt);
      s.oxygen = Math.min(this.maxOxygen, s.oxygen + GEAR.electrolysis.rate * dt);
    } else {
      const scrubbing = this.gear.scrubbers && s.battery > 0;
      if (scrubbing) s.battery = Math.max(0, s.battery - GEAR.scrubbers.batteryDrain * dt);
      s.oxygen = Math.max(0, s.oxygen - dt * (scrubbing ? GEAR.scrubbers.drain : 1));
    }
    const needsCandle =
      s.oxygen < this.maxOxygen * (s.y / PX_PER_M >= CANDLE_MIN_DEPTH ? CANDLE_AIR : CANDLE_AIR_SHALLOW);
    if (needsCandle && !surfaced && !electrolysis && this.candlesLeft > 0) {
      this.candlesLeft--;
      s.oxygen = Math.min(this.maxOxygen, s.oxygen + GEAR.candles.seconds);
      this.audio.candle();
      this.say("Lit an oxygen candle!", "#F6C445");
    }
    const holding = s.oxygen <= 0 && !surfaced;
    if (holding && !this.holdingBreath) this.audio.play("holdBreath");
    this.holdingBreath = holding;
    if (holding) this.alarmed = true;
    if (holding) {
      s.breath -= dt;
      this.shake = Math.max(this.shake, 0.08);
      if (s.breath <= 0) return this.wreck("oxygen");
    } else if (s.oxygen > 0) s.breath = BREATH_TIME;
    this.pinSpeech("breath", holding, "Holding my breath!", "#E5484D");

    const depth = s.y / PX_PER_M;
    this.save.stats.deepest = Math.max(this.save.stats.deepest, Math.floor(depth));
    this.warning =
      (!surfaced && s.oxygen < this.airWarnAt) ||
      (!this.kid && depth > this.depthRating - 10);
    this.audio.depthCreaks(this.depthRating - depth);
    this.pinSpeech(
      "rudders",
      s.battery <= 0,
      this.ui.touch
        ? "Battery dead! Use the rudders: tap Crank"
        : "Battery dead! Use the rudders with {U}{I}",
      "#E5484D",
    );
    const metersLeft = this.depthRating - depth;
    if (metersLeft > STATS.deepWarning[this.up.plating] || s.vy < -10) this.deepWarned = false;
    else if (s.vy > 10) this.deepWarned = true;
    if (this.kid)
      this.pinSpeech(
        "depth",
        metersLeft <= 1,
        this.up.plating < topLevel("plating") ? "That's as deep as we can go. We need more plating!" : "That's as deep as we can go!",
        "#6CC5F0",
      );
    else
      this.pinSpeech(
        "depth",
        metersLeft <= 0 || this.deepWarned,
        metersLeft <= 0 ? "Too deep! Head up now!" : "We're going too deep!",
        "#E5484D",
      );
    const airFrac = s.oxygen / this.maxOxygen;
    const batteryFrac = s.battery / this.maxBattery;
    const candles = this.candlesLeft;
    const candleNote = !this.gear.candles
      ? ""
      : candles
        ? ` ${candles} oxygen ${candles === 1 ? "candle" : "candles"} left`
        : " No oxygen candles left";
    this.halfAir = this.sayAtLevel(airFrac, 0.5, this.halfAir, `Oxygen is at 50%!${candleNote}`, "#2AA6C9");
    if (airFrac <= 0.5 && !this.save.airTip && !this.ui.modalOpen) {
      this.save.airTip = true;
      this.persist();
      this.ui.showAirTip();
    }
    if (batteryFrac <= 0.5 && !this.halfBattery) this.audio.batteryBlip();
    this.halfBattery = this.sayAtLevel(
      batteryFrac,
      0.5,
      this.halfBattery,
      this.isShark ? "Energy is at 50%! Eat a fish to recharge" : "Battery is at 50%!",
      "#D9A21E",
    );
    this.lowAir = this.sayAtLevel(
      airFrac,
      0.2,
      this.lowAir,
      this.candlesLeft ? "Oxygen is at 20%! We'll have to use a candle soon" : "Oxygen is at 20%!",
      "#E5484D",
    );
    this.lowBattery = batteryFrac <= 0.2;
    this.pinSpeech("battery", this.lowBattery && s.battery > 0, "Battery is at 20%!", "#E5484D");
    this.batteryBeep = this.lowBattery && s.battery > 0;
    if (depth > this.depthRating && !this.kid) {
      s.stress += dt;
      this.shake = Math.max(this.shake, 0.08);
      if (s.stress >= 3) {
        s.stress = 0;
        if (this.damage(null)) return;
      }
    } else {
      s.stress = Math.max(0, s.stress - dt * 2);
    }

    s.invuln = Math.max(0, s.invuln - dt);
    this.updateRiders(dt);
    if (this.isShark && !this.world.def.catalog) this.eatFish();
    for (const c of this.world.creatures) {
      if (this.debugFast || this.world.def.catalog || c.state === "dead") continue;
      if (this.save.skin === "ulysses") continue;
      if (!CREATURES[c.kind].harmful || c.prey?.stage === "held") continue;
      if (c.kind === "leviathan") {
        if (c.state === "rest") continue;
        if (Math.hypot(c.x - s.x, c.y - s.y) < CREATURES.leviathan.radius * 0.8 + SUB_RADIUS) {
          this.swallow = { t: 0, done: false };
          this.audio.play("monster", 1, 0, 0.8);
          return;
        }
        if (s.invuln <= 0) {
          const { n, at, radius } = leviathanSpine(c);
          for (let k = 6; k < n; k += 2) {
            const p = at(k);
            if (Math.hypot(c.x + p.x - s.x, c.y + p.y - s.y) < radius(k) * 0.8 + SUB_RADIUS * 0.7) {
              if (this.damage(c)) return;
              break;
            }
          }
        }
        continue;
      }
      if (s.invuln > 0) continue;
      const circles = this.creatureCircles(c);
      if (circles.some(([x, y, r]) => (x - s.x) ** 2 + (y - s.y) ** 2 < (r + SUB_RADIUS) ** 2)) {
        if (this.damage(c)) return;
      }
    }

    if (!this.isShark && this.claw.t < 0 && this.input.pressed("dive")) {
      if (s.battery > 0) this.fireClaw(a);
      else this.denyClaw();
    }
    this.updateClaw(dt);

    this.world.sinkTrash(dt);
    this.world.driftTrash(this.t, dt);
    for (const it of this.world.items) {
      if (!it.alive) continue;
      const r = SUB_RADIUS + ITEMS[it.kind].size * 0.5;
      const foot = s.y + this.subBelow - 26;
      if ((it.x - s.x) ** 2 + (it.y - s.y) ** 2 < r * r || (it.x - s.x) ** 2 + (it.y - foot) ** 2 < r * r) this.collect(it);
    }
    const stone = this.world.stone;
    if (stone && !this.save.portal && allAchievementsEarned(this.save) && [s.y, s.y + this.subBelow - 26].some((y) => Math.hypot(stone.x - s.x, stone.y - y) < SUB_RADIUS + 30)) this.takeStone(stone);

    this.updateSonar(dt);

    if (this.inDockPosition() && this.reel <= 0) this.dock();
    else this.checkVessel(dt);
  }

  /** The x the sub hangs at when docked on the research vessel, or null where the zone has none. */
  vesselMountX() {
    const v = this.world.def.polar?.vessel;
    return v ? v.x + SUB_DOCK_OFFSET : null;
  }

  get vesselFreed() {
    return this.save.vesselIce.length >= VESSEL_ICE.length;
  }

  /** The vessel's ice chunks with their current positions; a freed one drifts sideways, slowing to a crawl, and is dropped once it is off screen. */
  iceChunks() {
    const v = this.world.def.polar?.vessel;
    if (!v) return [];
    const out: { i: number; x: number; y: number; r: number; rot: number; alpha: number }[] = [];
    VESSEL_ICE.forEach((c, i) => {
      const freed = this.save.vesselIce.includes(i);
      const wob = Math.sin(this.t * 0.9 + i * 2) * 2;
      let x = v.x + c.dx;
      let rot = Math.sin(i * 3.1) * 0.3;
      if (freed) {
        const at = this.iceFreedAt[i];
        if (at === undefined || this.iceGone.has(i)) return;
        const age = this.t - at;
        const dir = c.dx < 0 ? -1 : 1;
        x += dir * (ICE_DRIFT_SPEED * ICE_DRIFT_TAU * (1 - Math.exp(-age / ICE_DRIFT_TAU)) + ICE_DRIFT_CRAWL * age);
        rot += dir * Math.min(age, 4) * 0.12 + Math.sin(this.t * 0.5 + i) * 0.05;
        if (age > 1.5 && Math.abs(x - this.cam.x) > this.view.w / 2 + 150) {
          this.iceGone.add(i);
          return;
        }
      }
      out.push({ i, x, y: c.dy + wob, r: c.r, rot, alpha: 1 });
    });
    return out;
  }

  private freeIce(i: number) {
    const v = this.world.def.polar!.vessel!;
    const c = VESSEL_ICE[i];
    this.save.vesselIce.push(i);
    this.iceFreedAt[i] = this.t;
    this.audio.hit(0.6);
    this.audio.play("splash", 0.5);
    this.emitBubbles(v.x + c.dx, c.dy, 18, 60);
    this.shake = Math.max(this.shake, 0.12);
    if (this.vesselFreed) {
      this.vesselCallT = 1.2;
      this.vesselGreeted = true;
      this.audio.play("chime1");
      this.shout("vessel", "We're free! Thank you so much! How can we repay you?", "#9CF2C4");
    }
    this.persist();
  }

  private checkVessel(dt: number) {
    const mount = this.vesselMountX();
    const s = this.sub;
    if (mount === null || this.mode !== "diving") return;
    const v = this.world.def.polar!.vessel!;
    const dx = Math.abs(s.x - mount);
    const near = Math.abs(s.x - v.x) < this.view.w / 2 + 100 && this.cam.y - this.view.h / 2 < 40;
    if (dx > 1500 || s.y > 200) this.vesselGreeted = this.vesselFreed ? false : this.vesselGreeted;
    if (!this.vesselFreed) {
      if (near && (this.vesselCallT -= dt) <= 0) {
        this.vesselCallT = 3.5;
        this.shout("vessel", "Help, we're stuck!", "#F6C445");
      }
      if (s.y < 50 && dx < VESSEL_DOCK_RANGE && !this.said.has("vesselIce")) {
        this.said.add("vesselIce");
        this.say("The claw can break the ice loose. Chip away at the chunks!", "#6CC5F0");
      }
      return;
    }
    if (dx > 200 || s.y > 120) this.vesselArmed = true;
    if (!this.vesselGreeted && near && s.y < 120 && dx < 700) {
      this.vesselGreeted = true;
      this.shout("vessel", ["Ahoy there!", "Ahoy, friend! Come aboard!", "Good to see you again!"][Math.floor(Math.random() * 3)], "#9CF2C4");
    }
    if (this.vesselArmed && s.diveTime > 1.5 && s.y < 50 && dx < VESSEL_DOCK_RANGE) {
      this.vesselArmed = false;
      this.vesselVisit = { t: 0, x0: s.x, y0: s.y, hook: 0, paid: false, unlock: this.owned.battery < 4 };
      this.depthHeld = false;
      this.cruise = 0;
    }
  }

  /** The ship's remarks on the way across Frozen Expanse: a look at the ice, then a distress call every so often until the vessel is freed. */
  private tickDistress(dt: number) {
    const polar = this.world.def.polar;
    if (!polar?.vessel) return;
    const x = this.ship.x;
    if (!this.said.has("iceLook") && x > (polar.iceFrom ?? 0) + 200) {
      this.said.add("iceLook");
      this.say("Look at all that ice!", "#6CC5F0");
    }
    const d = this.distress;
    this.distressFx = d.stage === 1 ? 1 : Math.max(0, this.distressFx - dt * 6);
    if (this.vesselFreed || !polar.shelf || x < polar.shelf.x0 - 2600) {
      d.t = -1;
      return;
    }
    if (d.t < 0) d.t = d.stage = 0;
    d.t += dt;
    const wait = this.said.has("distress") ? 16 : 1.5;
    if (d.stage === 0 && d.t >= wait) {
      d.stage = 1;
      this.said.add("distress");
      this.audio.radioCall();
      this.shout("edge", "Help, we're stuck in the ice! Is anyone there?", "#F6C445");
    } else if (d.stage === 1 && d.t >= wait + 1.6) {
      d.stage = 2;
      this.say("We're picking up another ship stuck out here.", "#6CC5F0");
    } else if (d.stage === 2 && d.t >= wait + 5) {
      d.t = d.stage = 0;
    }
  }

  private tickVessel(dt: number, v: NonNullable<Game["vesselVisit"]>) {
    const s = this.sub;
    const mount = this.vesselMountX()!;
    v.t += dt;
    s.vx = 0;
    s.vy = 0;
    const smooth = (k: number) => {
      const c = clamp(k, 0, 1);
      return c * c * (3 - 2 * c);
    };
    const settle = smooth(v.t / VESSEL_HOOK_IN);
    const lift = smooth((v.t - VESSEL_HOOK_IN) / VESSEL_HOIST) - smooth((v.t - VESSEL_HOOK_IN - VESSEL_HOIST - VESSEL_HOLD) / VESSEL_LOWER);
    s.x = v.x0 + (mount - v.x0) * settle;
    s.y = v.y0 + (-2 - v.y0) * settle - HOIST_HEIGHT * lift;
    const end = VESSEL_HOOK_IN + VESSEL_HOIST + VESSEL_HOLD + VESSEL_LOWER;
    v.hook = v.t < end ? settle : 1 - smooth((v.t - end) / VESSEL_HOOK_OUT);
    if (!v.paid && v.t >= VESSEL_HOOK_IN + VESSEL_HOIST) {
      v.paid = true;
      this.audio.play("clank1");
      s.battery = this.maxBattery;
      s.oxygen = this.maxOxygen;
      if (v.unlock) {
        this.owned.battery = 4;
        delete this.save.equipped.battery;
        s.battery = this.maxBattery;
        this.audio.play("chime1");
        this.popup(s.x, -90, "Fusion Core installed!", "#FFFFFF");
        this.ui.toast("Fusion Core battery unlocked");
      } else this.popup(s.x, -70, "Docked! Recharged", "#9CF2C4");
      this.persist();
    }
    if (v.t >= end + VESSEL_HOOK_OUT) {
      this.vesselVisit = null;
      s.y = -2;
      s.vy = 40;
    }
  }

  /** Returns true when the hit wrecked the sub. */
  /** Shows a speech bubble over the sub. */
  /** Seconds of air left below which the low-air alarm sounds. */
  private get airWarnAt() {
    return Math.min(20, this.maxOxygen * 0.25);
  }

  private takeStone(stone: { x: number; y: number }) {
    this.save.portal = true;
    this.audio.play("portal1");
    this.emitBubbles(stone.x, stone.y, 24, 80);
    this.popup(stone.x, stone.y - 60, "Ruby gem!", "#FF8A94");
    this.say("The gem hums... a portal just opened on the surface!", "#FF8A94");
    this.ui.toast("A portal has opened above Abyssal Plains");
    this.persist();
  }

  private say(text: string, color: string) {
    this.speech.unshift({ text, color, life: speechLife(text), age: 0 });
  }

  /** A bubble from someone else: the right edge of the screen (a radio call) or the research vessel. */
  private shout(from: "edge" | "vessel", text: string, color = "#B8D7F5") {
    this.speech.unshift({ text, color, life: speechLife(text), age: 0, from });
  }

  /** Posts a message the first time `frac` drops to `level`; returns the new "already said" flag. */
  private sayAtLevel(frac: number, level: number, said: boolean, text: string, color: string) {
    if (frac > level) return false;
    if (!said) this.speech.unshift({ text, color, life: speechLife(text), age: 0 });
    return true;
  }

  /** Keeps a bubble up for as long as `on` is true. */
  private pinSpeech(key: string, on: boolean, text: string, color: string) {
    const existing = this.speech.find((b) => b.key === key);
    if (!on) {
      if (existing) this.speech = this.speech.filter((b) => b !== existing);
    } else if (existing) {
      existing.text = text;
      existing.color = color;
    } else this.speech.unshift({ text, color, life: Infinity, age: 0, key });
  }

  private denyClaw() {
    this.audio.play("invalid");
    if (this.t - this.fullNoticeAt > 4) {
      this.fullNoticeAt = this.t;
      this.say("The battery's dead, so the claw won't move!", "#F7C948");
    }
  }

  /** The way the claw would go out for this stick aim. */
  clawDir(aim: { x: number; y: number } = this.input.axis()) {
    const strong = Math.hypot(aim.x, aim.y) > 0.3;
    if (strong && aim.y < -0.3) return { x: Math.abs(aim.x) > 0.3 ? Math.sign(aim.x) : this.sub.facing, y: 0 };
    const x = strong ? aim.x : this.sub.facing * Math.tan((15 * Math.PI) / 180);
    const y = Math.max(strong ? aim.y : 1, 0.3);
    const m = Math.hypot(x, y);
    return { x: x / m, y: y / m };
  }

  private fireClaw(aim: { x: number; y: number }) {
    const d = this.clawDir(aim);
    this.claw = { t: 0, dirX: d.x, dirY: d.y, grabbed: false, load: [] };
    this.audio.play("clawHydraulic");
  }

  /** Where the claw's mount and tip are in the world, how far its arm is out (0 to 1) and how open its jaws are (1 open, 0 shut). Idle, only the mount shows. */
  clawState() {
    if (this.isShark) return null;
    const c = this.claw;
    const s = this.sub;
    const cos = Math.cos(s.tilt);
    const sin = Math.sin(s.tilt);
    const px = s.x + s.facing * (CLAW_MOUNT.x * cos - CLAW_MOUNT.y * sin);
    const py = s.y + CLAW_MOUNT.x * sin + CLAW_MOUNT.y * cos;
    const grabEnd = CLAW_EXTEND + CLAW_GRAB;
    const idle = c.t < 0;
    let ext = idle ? 0 : 1;
    let open = 0;
    if (!idle && c.t < CLAW_EXTEND) {
      ext = c.t / CLAW_EXTEND;
      const v = Math.min(1, Math.max(0, (ext - CLAW_OPEN_FROM) / (CLAW_OPEN_TO - CLAW_OPEN_FROM)));
      open = v * v * (3 - 2 * v);
    } else if (!idle && c.t < grabEnd) {
      const u = (c.t - CLAW_EXTEND) / CLAW_GRAB;
      open = u < CLAW_OPEN_AT || c.load.length || this.clingers.pinched.length ? 1 : 1 - Math.sin(Math.PI * ((u - CLAW_OPEN_AT) / (1 - CLAW_OPEN_AT)));
    } else if (!idle) {
      const r = Math.min(1, (c.t - grabEnd) / CLAW_RETRACT);
      ext = 1 - r;
      open = c.load.length || this.clingers.pinched.length ? 1 : 1 - r;
    }
    const len = CLAW_REACH * ext;
    const dirX = idle ? s.facing : c.dirX;
    const dirY = idle ? 0 : c.dirY;
    const tx = px + dirX * len;
    const ty = py + dirY * len;
    const hold = Math.min(1, Math.max(0, (c.t - CLAW_EXTEND - CLAW_GRAB * CLAW_OPEN_AT) / CLAW_HOLD));
    const n = c.load.length;
    const gap = n > 1 ? Math.min(11, 26 / (n - 1)) : 0;
    const load = c.load.map((l, i) => {
      const side = (i - (n - 1) / 2) * gap;
      return {
        kind: l.kind,
        x: tx + l.dx * (1 - hold) + (dirX * 6 - dirY * side) * hold,
        y: ty + l.dy * (1 - hold) + (dirY * 6 + dirX * side) * hold,
      };
    });
    return {
      px,
      py,
      tx,
      ty,
      dirX,
      dirY,
      open,
      ext,
      reach: CLAW_REACH,
      load,
    };
  }

  private updateClaw(dt: number) {
    const c = this.claw;
    if (c.t < 0) return;
    c.t += dt;
    if (!c.grabbed && c.t >= CLAW_EXTEND + CLAW_GRAB * CLAW_OPEN_AT) {
      c.grabbed = true;
      const st = this.clawState()!;
      let got = false;
      for (const it of this.world.items) {
        if (!it.alive) continue;
        const r = CLAW_RADIUS + ITEMS[it.kind].size * 0.5;
        if ((it.x - st.tx) ** 2 + (it.y - st.ty) ** 2 < r * r) {
          if (this.collect(it)) {
            got = true;
            c.load.push({ kind: it.kind, dx: it.x - st.tx, dy: it.y - st.ty });
          }
        }
      }
      const vessel = this.world.def.polar?.vessel;
      if (vessel) {
        for (const ch of this.iceChunks()) {
          if (this.save.vesselIce.includes(ch.i)) continue;
          if ((ch.x - st.tx) ** 2 + (ch.y - st.ty) ** 2 < (CLAW_RADIUS + ch.r) ** 2) {
            this.freeIce(ch.i);
            got = true;
          }
        }
      }
      const stone = this.world.stone;
      if (stone && !this.save.portal && allAchievementsEarned(this.save) && Math.hypot(stone.x - st.tx, stone.y - st.ty) < CLAW_RADIUS + 11) {
        this.takeStone(stone);
        got = true;
      }
      if (this.crabsCling && this.clingers.pinch(this.world, st.tx, st.ty, CLAW_RADIUS)) got = true;
      this.audio.hit(got ? 0.4 : 0.25);
    }
    const tip = this.clawState()!;
    this.clingers.carry(dt, tip.tx, tip.ty);
    if (c.t >= CLAW_EXTEND + CLAW_GRAB + CLAW_RETRACT) {
      c.t = -1;
      c.load = [];
      this.clingers.stow(this.crabHost, this.gentleCrabs);
    }
  }

  /** Puffs of grit away from a surface (normal nx, ny) the sub just hit. */
  private kickUpDust(x: number, y: number, nx: number, ny: number, speed: number) {
    if (speed < 30) return;
    const n = Math.min(40, 12 + Math.floor(speed / 10));
    for (let i = 0; i < n; i++) {
      const away = 25 + Math.random() * 125;
      const side = (Math.random() - 0.5) * 200;
      const life = (1.1 + Math.random() * 1.2) * 3;
      this.dust.push({
        x: x - ny * (Math.random() - 0.5) * 70,
        y: y + nx * (Math.random() - 0.5) * 70,
        vx: nx * away - ny * side,
        vy: ny * away + nx * side,
        r: 1.5 + Math.random() * 3.5,
        life,
        max: life,
      });
    }
  }

  private get crabHost(): Host {
    const s = this.sub;
    return { x: s.x, y: s.y, vx: s.vx, facing: s.facing, tilt: s.tilt, half: this.subHalf, above: this.subAbove, below: this.subBelow };
  }

  private get crabsCling() {
    return !this.debugFast && !this.world.def.catalog;
  }

  private get gentleCrabs() {
    return this.save.difficulty !== "challenge";
  }

  private updateRiders(dt: number) {
    const host = this.crabHost;
    if (this.crabsCling) this.clingers.grab(this.world, host, this.t, this.gentleCrabs);
    this.clingers.ride(dt, host);
    if (this.clingers.aboard && !this.save.crabTip && !this.ui.modalOpen) {
      this.save.crabTip = true;
      this.persist();
      const { view, cam } = this;
      const w = (host.half * 2 + 40) * view.scale;
      const h = (host.above + host.below + 40) * view.scale;
      const cx = (host.x - cam.x + view.w / 2) * view.scale;
      const cy = (host.y - cam.y + view.h / 2) * view.scale;
      this.ui.showCrabTip(new DOMRect(cx - w / 2, cy - h / 2, w, h));
    }
  }

  private tickFallers(dt: number) {
    this.clingers.fall(dt, this.world, this.t, (x, y) => {
      for (let i = 0; i < 14; i++) {
        const side = Math.random() * 2 - 1;
        const life = 0.8 + Math.random() * 1.2;
        this.dust.push({
          x: x + side * 14,
          y: y - Math.random() * 4,
          vx: side * (30 + Math.random() * 60),
          vy: -(10 + Math.random() * 60),
          r: 1.5 + Math.random() * 2.5,
          life,
          max: life,
        });
      }
    });
  }

  /** Grit churning out from both sides of the oil rig's wellhead while the drill works. */
  private drillDust(dt: number) {
    const rig = this.world.def.rig;
    if (!rig || this.mode !== "diving" || this.paused) return;
    const x = rig.x + RIG_RISER;
    const floor = this.world.floorAt(x);
    if (Math.hypot(this.sub.x - x, this.sub.y - floor) > DRILL_DEBRIS_RANGE) return;
    for (let n = dt * DRILL_DEBRIS_RATE; n > Math.random(); n--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const life = 1.5 + Math.random() * 2.5;
      const dx = side * (30 + Math.random() * 40);
      this.dust.push({
        x: x + dx,
        y: this.world.floorAt(x + dx) - Math.random() * 14,
        vx: side * (40 + Math.random() * 220),
        vy: -(40 + Math.random() * 260),
        r: 1.5 + Math.random() * 4.5,
        life,
        max: life,
      });
    }
  }

  private bump(speed: number) {
    if (speed < 40 || this.t - this.lastBump < 0.35) return;
    this.lastBump = this.t;
    this.flicker = FLICKER_TIME;
    this.audio.hit(clamp(speed / 200, 0.4, 1));
  }

  /** Keeps the sub out of the ice shelf: a blocked axis is undone, and a sub already inside is pushed out sideways. */
  private collideIce(px: number, py: number) {
    const s = this.sub;
    const w = this.world;
    const hit = (x: number, y: number) => w.iceHit(x, y, this.subHalf, this.subAbove, this.subBelow);
    if (!hit(s.x, s.y)) return;
    if (hit(px, py)) {
      const shelf = w.def.polar!.shelf!;
      const dir = s.x < (shelf.x0 + shelf.x1) / 2 ? -1 : 1;
      for (let i = 0; i < 700 && hit(s.x, s.y); i++) s.x += dir * 8;
      s.vx = 0;
      return;
    }
    if (!hit(px, s.y)) {
      this.bump(Math.abs(s.vx));
      s.x = px;
      s.vx = 0;
    } else if (!hit(s.x, py)) {
      this.bump(Math.abs(s.vy));
      s.y = py;
      s.vy *= -0.2;
    } else {
      s.x = px;
      s.y = py;
      s.vx = 0;
      s.vy = 0;
    }
  }

  /** Slides the sub along tunnel walls: each axis is tried alone, a blocked one is undone, and gentle rises are climbed. */
  private collideCave(px: number, py: number) {
    const s = this.sub;
    const w = this.world;
    const [half, above, below] = [this.subHalf, this.subAbove, this.subBelow];
    if (w.caveHit(px, py, half, above, below)) return;
    let nx = s.x;
    const ny = s.y;
    s.y = py;
    let lift = 0;
    if (w.caveHit(nx, py, half, above, below)) {
      const climb = this.caveClimb(px, py, nx);
      lift = climb.lift;
      if (lift >= 0) s.x = nx = climb.x;
    }
    if (lift < 0) {
      lift = 0;
      this.bump(Math.abs(s.vx));
      const cx = px + Math.sign(s.vx) * half;
      const [nx, ny] = w.surfaceNormal(cx, s.y, [-Math.sign(s.vx), 0]);
      this.kickUpDust(cx, s.y, nx, ny, Math.abs(s.vx));
      s.x = px;
      s.vx = 0;
    }
    s.y = ny - lift;
    if (w.caveHit(s.x, s.y, half, above, below)) {
      this.bump(Math.abs(s.vy));
      const cy = py + Math.sign(s.vy) * (s.vy > 0 ? below : above);
      const [nx, ny] = w.surfaceNormal(s.x, cy, [0, -Math.sign(s.vy)]);
      this.kickUpDust(s.x, cy, nx, ny, Math.abs(s.vy));
      s.y = py - lift;
      s.vy *= -0.2;
    }
  }

  /** Where a move from px to nx up a rise ends and how far it lifts the sub; a lift of -1 means too steep. */
  private caveClimb(px: number, py: number, nx: number) {
    const max = CLIMB_PROBE * MAX_SLOPE;
    const lift = (x: number) => {
      for (let d = 0; d <= max; d += 0.5) {
        if (!this.world.caveHit(x, py - d, this.subHalf, this.subAbove, this.subBelow)) return d;
      }
      return -1;
    };
    const rise = lift(px + Math.sign(nx - px) * CLIMB_PROBE);
    if (rise < 0) return { x: px, lift: -1 };
    const x = px + (nx - px) * climbPace(rise);
    return { x, lift: lift(x) };
  }

  /** The circles that make up an animal's body for bumping into. */
  private creatureCircles(c: Creature) {
    const def = CREATURES[c.kind];
    const pitch =
      c.kind === "whale" || c.kind === "whitewhale"
        ? whalePitch(c)
        : c.kind === "orca"
          ? whalePitch(c) + ORCA_TILT
          : 0;
    return def.body
      ? def.body.map(([dx, r]) => [c.x + c.facing * dx * Math.cos(pitch), c.y + dx * Math.sin(pitch), r] as const)
      : [[c.x, c.y, creatureRadius(c)] as const];
  }

  private damage(c: Creature | null): boolean {
    const s = this.sub;
    const firstShark = !!c && (c.kind === "shark" || c.kind === "hammerhead") && !this.save.sharkTip;
    const sunk = (s.hull <= 0 || !c) && !firstShark;
    if (firstShark) {
      this.save.sharkTip = true;
      this.persist();
    }
    if (!sunk) {
      if (s.hull > 0) s.hull--;
      if (c && s.hull < this.up.hull && hasBumpers(this.save.skin)) {
        this.lostBumpers.push({
          skin: this.save.skin,
          piece: s.hull,
          x: s.x,
          y: s.y,
          tilt: s.tilt,
          facing: s.facing,
          stretch: sternStretch(this.up.cargo),
          vx: (s.x - c.x) * 0.6 + s.vx * 0.3,
          vy: -60,
          rot: 0,
          vr: (Math.random() - 0.5) * 6,
          cx: 0,
          cy: 0,
          rest: false,
          settle: 0,
        });
      }
    }
    this.flicker = FLICKER_TIME;
    if (c) this.stopCruise("Cruise off: hit");
    if (c || !sunk) this.audio.hit();
    s.invuln = 2;
    this.shake = 0.45;
    this.hitFlash = 0.35;
    if (c) {
      const dx = s.x - c.x;
      const dy = s.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      s.vx += (dx / d) * 280;
      s.vy += (dy / d) * 280;
      c.vx = (-dx / d) * 220;
      c.vy = (-dy / d) * 220;
      if (c.kind === "angler" || c.kind === "viperfish") {
        c.state = "dead";
        c.dying = 0;
      } else {
        c.state = "rest";
        c.timer = 2.5;
        if (c.kind === "orca") c.hunt = true;
      }
    }
    if (sunk) {
      this.wreck(c ? c.kind : "pressure");
      return true;
    }
    this.popup(s.x, s.y - 50, c ? "Ouch!" : "Creeeak!", "#FF8A8E");
    if (firstShark) {
      this.ui.showSharkTip(this.maxHull);
      return false;
    }
    if (s.hull === 0) this.say("We can't take another hit!", "#FF8A8E");
    return false;
  }

  /** After suffocating, the wrecked sub drifts down behind the message: it rests on the bottom or implodes once past its depth rating. */
  /** The first time each kind of big animal comes on screen in a dive, or the cavern is entered, the sub says something about it. */
  private spotCreatures() {
    const ab = this.world.abyss;
    if (ab && !this.spotted.has("cavern") && this.sub.y > this.world.abyssTop(this.sub.x)) {
      this.spotted.add("cavern");
      this.say("Whoa, a huge underground cavern!", "#6CC5F0");
    }
    for (const c of this.world.creatures) {
      const note = SPOT_NOTES[c.kind];
      if (!note || c.state === "dead" || this.spotted.has(note.key)) continue;
      if (!this.inSight.has(c.kind)) continue;
      this.spotted.add(note.key);
      this.say(note.text, note.color);
    }
    if (!this.spotted.has("friends") && this.world.creatures.some((c) => c.duo && Math.hypot(c.x - this.sub.x, c.y - this.sub.y) < 260)) {
      this.spotted.add("friends");
      this.save.achievements.push("friends");
      this.audio.play("chime1");
      this.unlockSkin("blue");
      this.ui.showAchievement("Achievement unlocked: Just Keep Swimming", `Found Dory and Marlin. Skin unlocked: ${SKINS.blue.name} · equip it in Settings.`);
      this.persist();
      this.say("Wait, is that those two? Just keep swimming!", "#6CC5F0");
    }
  }

  private updateGlitch(dt: number) {
    if (!this.world.def.space || !this.underwater) return;
    this.glitchWait -= dt;
    if (this.glitchWait > 0) return;
    this.glitchWait = GLITCH_GAP[0] + Math.random() * (GLITCH_GAP[1] - GLITCH_GAP[0]);
    this.startGlitch();
  }

  private startImplodeGlitch() {
    if (this.glitchHeld) return;
    this.startGlitch();
    this.glitchHeld = true;
    this.glitch = GLITCH_TIME;
  }

  private startGlitch() {
    if (this.debugFast) return;
    this.glitch = GLITCH_TIME;
    this.audio.play("static");
  }

  private updateMonster(dt: number) {
    const m = this.monster;
    const lair = this.world.abyss?.lair;
    if (!lair) return;
    if (m.stage === "idle") {
      if (this.depthM >= MONSTER_DEPTH) {
        this.monster = { stage: "wait", t: 0 };
        this.audio.play("monster");
      }
      return;
    }
    m.t += dt;
    const beast = this.world.creatures.find((c) => c.kind === "leviathan");
    if (beast && m.stage === "wait") beast.glow = clamp(m.t / MONSTER_WAIT, 0, 1);
    if (beast && m.stage === "wait" && m.t >= MONSTER_WAIT) {
      beast.state = "idle";
      this.monster = { stage: "chase", t: 0 };
      if (!this.save.monsterWoke) {
        this.save.monsterWoke = true;
        this.persist();
      }
      this.say("A portal just opened at the surface. Run!", "#FF8A94");
      this.growlTimer = 2;
    } else if (m.stage === "chase") {
      this.growlTimer -= dt;
      if (this.growlTimer <= 0 && beast) {
        const dx = beast.x - this.sub.x;
        const near = 1 - clamp(Math.hypot(dx, beast.y - this.sub.y) / 3000, 0, 0.75);
        this.audio.play(
          "monster",
          near,
          clamp(dx / 1500, -1, 1) * 0.7,
          0.85 + Math.random() * 0.15,
        );
        this.growlTimer = 7 + Math.random() * 6;
      }
    }
  }

  private tickSink(dt: number) {
    const s = this.sub;
    const w = this.world;
    const py = s.y;
    const ease = clamp(this.depthM / SINK_RAMP_M, 0, 1);
    const target = SINK_SLOW + (SINK_FAST - SINK_SLOW) * ease * ease * (3 - 2 * ease);
    this.sinkSpeed = this.sinkSpeed! + clamp(target - this.sinkSpeed!, -40 * dt, 12 * dt);
    s.vx *= Math.exp(-1.5 * dt);
    s.x += s.vx * dt;
    s.y += this.sinkSpeed * dt;
    s.tilt += (0.35 - s.tilt) * damp(1, dt);
    if (Math.random() < dt * 5) this.emitBubbles(s.x, s.y - 20, 1, 10);
    const landed = w.inCave(s.x)
      ? w.caveHit(s.x, s.y, this.subHalf, this.subAbove, this.subBelow)
      : s.y > w.clearFloorAt(s.x, this.subHalf) - this.subBelow;
    if (landed) {
      s.y = py;
      this.sinkSpeed = null;
      this.audio.hit(0.5);
    } else if (this.depthM > this.depthRating && !this.kid) {
      this.sinkSpeed = null;
      this.audio.play("implosion", 1, 0, 1.5);
      this.startImplodeGlitch();
      this.implode = { t: 0, x: s.x, y: s.y };
    }
  }

  private tickCrack(dt: number) {
    this.crack! += dt;
    if (this.crackMessage && this.crack! >= CRACK_TIME) {
      this.crackMessage();
      this.crackMessage = null;
    }
  }

  private bumperPoints(b: Game["lostBumpers"][number]) {
    const { pts, hw } = bumperShape(b.skin, b.piece, b.stretch)!;
    const r = b.tilt + b.rot;
    const c = Math.cos(r);
    const sn = Math.sin(r);
    return pts.map(([lx, ly]) => {
      const dx = lx - b.cx;
      const dy = ly - b.cy;
      return { x: b.x + b.facing * (dx * c - dy * sn), y: b.y + dx * sn + dy * c + hw };
    });
  }

  /** How far the lowest-touching point of a bumper is above the ground (negative once it sinks in). */
  private bumperGap(b: Game["lostBumpers"][number]) {
    let gap = Infinity;
    for (const p of this.bumperPoints(b)) {
      const g = this.world.inCave(p.x) ? (this.world.caveSolid(p.x, p.y) ? -1 : 1) : this.world.floorAt(p.x) - p.y;
      gap = Math.min(gap, g);
    }
    return gap;
  }

  /** Moves a bumper up or down until it just touches the ground. */
  private seatBumper(b: Game["lostBumpers"][number]) {
    if (!this.world.inCave(b.x)) {
      b.y += this.bumperGap(b);
      return;
    }
    let n = 0;
    while (this.bumperGap(b) > 0 && n++ < 40) b.y++;
    while (this.bumperGap(b) < 0 && n++ < 80) b.y--;
  }

  private tickLostBumpers(dt: number) {
    for (const b of this.lostBumpers) {
      if (b.rest) {
        b.settle += dt;
        if (b.settle < 1) continue;
        const { flat, period } = bumperShape(b.skin, b.piece, b.stretch)!;
        const r = b.tilt + b.rot;
        const slope = this.world.inCave(b.x) ? 0 : Math.atan2(this.world.floorAt(b.x + 16) - this.world.floorAt(b.x - 16), 32);
        const base = flat + b.facing * slope;
        const want = base + period * Math.round((r - base) / period);
        if (Math.abs(want - r) < 0.002) continue;
        b.rot += (want - r) * (1 - Math.exp(-2.5 * dt));
        this.seatBumper(b);
        continue;
      }
      b.vx *= Math.exp(-1.5 * dt);
      b.vy = Math.min(260, b.vy + 120 * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      if (this.bumperGap(b) <= 0) {
        const { center } = bumperShape(b.skin, b.piece, b.stretch)!;
        const r = b.tilt + b.rot;
        const c = Math.cos(r);
        const sn = Math.sin(r);
        b.x += b.facing * (center[0] * c - center[1] * sn);
        b.y += center[0] * sn + center[1] * c;
        b.cx = center[0];
        b.cy = center[1];
        b.rest = true;
        this.seatBumper(b);
        this.emitBubbles(b.x, b.y, 4, 16);
      }
    }
  }

  private tickImplode(dt: number) {
    const im = this.implode!;
    const before = im.t;
    im.t += dt;
    if (before < IMPLODE_COLLAPSE && im.t >= IMPLODE_COLLAPSE) {
      this.shake = 0.6;
      this.emitBubbles(im.x, im.y, 40, 140);
      const colors = debrisColors(this.up.plating);
      this.debris = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + Math.random() * 0.6;
        const v = 90 + Math.random() * 170;
        return {
          x: im.x,
          y: im.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v * 0.6,
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 8,
          w: 10 + Math.random() * 14,
          h: 7 + Math.random() * 10,
          color: colors[i % colors.length],
          life: 3.5 + Math.random() * 1.5,
        };
      });
    }
    for (const d of this.debris) {
      const drag = Math.exp(-1.8 * dt);
      d.vx *= drag;
      d.vy = d.vy * drag + 70 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;
      d.life -= dt;
    }
    this.debris = this.debris.filter((d) => d.life > 0);
    if (this.implodeMessage && im.t >= IMPLODE_MESSAGE) {
      this.implodeMessage();
      this.implodeMessage = null;
    }
  }

  private wreck(reason: WreckReason) {
    this.clingers.release(this.crabHost);
    this.deathReason = reason;
    if (reason === "pressure") this.audio.play("implosion", 1, 0, 1.5);
    if (reason === "oxygen") {
      this.audio.play("wheeze");
      this.sinkSpeed = 0;
    }
    const lostValue = this.cargoValue();
    const lostCount = this.cargoCount();
    this.lostCargo = lostCount && !this.kid && reason !== "leviathan" ? { ...this.save.cargo } : null;
    if (!this.kid) this.save.cargo = {};
    this.persist();
    const titles: Record<WreckReason, string> = {
      shark: "Great white attack!",
      hammerhead: "Hammerhead attack!",
      squid: "Squeezed by a squid!",
      angler: "Anglerfish ambush!",
      whale: "Hit by a whale!",
      whitewhale: "Hit by the white whale!",
      orca: "Hit by an orca!",
      orcacalf: "",
      bluecalf: "",
      humpbackcalf: "",
      narwhal: "",
      penguin: "",
      leopardseal: "",
      silverfish: "",
      viperfish: "Viperfish attack!",
      crab: "",
      spidercrab: "",
      stingray: "",
      manta: "",
      turtle: "",
      bluewhale: "",
      humpback: "",
      whaleshark: "",
      bigfin: "",
      leviathan: "Swallowed whole!",
      colossal: "Caught by a colossal squid!",
      giant: "Caught by a giant squid!",
      fish: "Bonked by a fish!",
      bluetang: "Bonked by a fish!",
      clownfish: "Bonked by a fish!",
      jelly: "Stung!",
      moonjelly: "Stung!",
      pressure: "Hull crushed!",
      oxygen: "Ran out of oxygen!",
    };
    const tips: Record<WreckReason, string> = {
      shark:
        "Great whites give chase, but even a stock propeller outswims them. Bumper upgrades help you survive a hit.",
      hammerhead: "Hammerheads patrol back and forth. Steer around them.",
      squid: "Squid lunge when you get close. Give them room.",
      angler: "Anglerfish hunt by their glowing lure. Sonar spots them early.",
      stingray: "",
      manta: "",
      turtle: "",
      bluewhale: "",
      humpback: "",
      whaleshark: "",
      bigfin: "",
      leviathan:
        "Something enormous lives at the bottom of the Crimson Sea. When it shows itself, run for the surface.",
      colossal:
        "Colossal squid ambush from the dark and lunge from far away. Sonar spots them early; give them a wide berth.",
      giant: "Giant squid ambush from the dark and lunge from far away. Sonar spots them early; give them a wide berth.",
      whale: "Sperm whales ignore you, but they are enormous and slow to turn. Keep clear of them.",
      whitewhale: "Legend or not, he is still a sperm whale: enormous and slow to turn. Keep clear of him.",
      orca: "Orcas cruise in a pod, but bump one and it will chase you until you dock or outrun it. Give them room.",
      orcacalf: "",
      bluecalf: "",
      humpbackcalf: "",
      viperfish: "Viperfish drift after you slowly, so you can easily swim clear. A bump takes one out.",
      narwhal: "",
      penguin: "",
      leopardseal: "",
      silverfish: "",
      crab: "",
      spidercrab: "",
      fish: "",
      bluetang: "",
      clownfish: "",
      jelly: "",
      moonjelly: "",
      pressure: `Your plating is only safe to ${this.depthRating} m. Upgrade it to go deeper.`,
      oxygen:
        "A sealed sub has no endless air. Once the oxygen runs out, carbon dioxide (CO₂) builds up to toxic levels and the cabin becomes unbreathable. Head back up to refill your air.",
    };
    const lost = this.kid
      ? lostCount ? "Your haul is safe." : ""
      : lostCount
      ? `You lost ${lostCount} ${lostCount === 1 ? "item" : "items"} worth ${money(lostValue)}.${reason === "leviathan" ? "" : " You can salvage them from the wreck."}`
      : "Luckily your hold was empty.";
    this.save.stats.deaths++;
    this.persist();
    const unlocked: SkinId[] = [];
    // HIDDEN: OceanGate unlock
    // if (reason === "pressure" && this.unlockSkin("oceangate")) unlocked.push("oceangate");
    if (this.save.stats.deaths >= CAPSULE_DEATHS && this.unlockSkin("capsule")) unlocked.push("capsule");
    const show = () => {
      if (reason !== "pressure") this.deathGlitch = DEATH_GLITCH_DELAY;
      this.ui.showMessage(
        titles[reason],
        `Return to the ship. ${lost}`.trim(),
        tips[reason],
        () => this.recover(),
        () => {
          this.recover();
          this.ui.showTitle();
        },
        unlocked.length
          ? {
              title: `${unlocked.length > 1 ? "Skins" : "Skin"} unlocked: ${unlocked.map((id) => SKINS[id].name).join(" and ")}`,
              note: `Equip ${unlocked.length > 1 ? "them" : "it"} any time in Settings.`,
            }
          : null,
      );
    };
    if (reason === "pressure") {
      this.paused = true;
      this.startImplodeGlitch();
      this.implode = { t: 0, x: this.sub.x, y: this.sub.y };
      this.implodeMessage = show;
    } else if (reason !== "oxygen" && reason !== "leviathan") {
      this.paused = true;
      this.crack = 0;
      this.crackMessage = show;
    } else show();
  }

  /** Leaves the dead sub (or, after an implosion, its scattered bits) on the bottom where it died. */
  private leaveWreck() {
    const reason = this.deathReason;
    this.deathReason = null;
    if (!reason || reason === "leviathan") return;
    const s = this.sub;
    const w = this.world;
    let y = s.y;
    const landed = (yy: number) =>
      w.inCave(s.x) ? w.caveHit(s.x, yy, this.subHalf, this.subAbove, this.subBelow) : yy > w.clearFloorAt(s.x, this.subHalf) - this.subBelow;
    while (y < w.maxFloor + 200 && !landed(y + 4)) y += 4;
    const at = this.implode ?? { x: s.x, y };
    if (this.lostCargo) this.save.salvage = { zone: this.save.zone, x: s.x, y, cargo: this.lostCargo };
    this.lostCargo = null;
    if (this.save.salvage) w.placeSalvage(this.save.salvage);
    if (reason === "pressure" || this.implode || y / PX_PER_M > this.depthRating)
      w.scatterScraps(at.x, at.y, debrisColors(this.up.plating));
    else w.addHulk({ x: s.x, y, facing: s.facing, tilt: 0.35, up: { ...this.up }, skin: this.save.skin });
  }

  /** Moves the wrecked sub back to the ship once the player dismisses the wreck message. */
  private recover() {
    this.wet.stop();
    this.leaveWreck();
    this.crack = null;
    this.crackMessage = null;
    this.implode = null;
    this.sinkSpeed = null;
    this.debris = [];
    this.mode = "docked";
    this.resetSub();
    this.blips = [];
    this.snapCamera();
    this.persist();
  }

  /** Builds a zone with the same loot and trash as last time, minus what was taken. */
  private enterZone(zone: number) {
    this.clingers.clear();
    const kept = (this.save.trash[zone] ??= []);
    const seed = (this.save.lootSeed[zone] ??= (Math.random() * 0x100000000) >>> 0);
    const world = new World(zone, kept, this.save.caveLoot[zone] ?? [], seed, this.save.salvage);
    if (!this.save.achievements.includes("friends") && !world.def.catalog) world.creatures.splice(0, world.creatures.length, ...world.creatures.filter((c) => c.duo || !isReefFish(c.kind)));
    const back = REGROW_KINDS.flatMap((k) => world.regrow(k));
    if (back.length) this.save.caveLoot[zone] = (this.save.caveLoot[zone] ?? []).filter((s) => !back.includes(s));
    world.setAirPockets(this.airPocketsOpen);
    return world;
  }

  /** The zone's clean-up progress, or null when it has no trash. */
  get trashStatus() {
    const total = this.world.trashTotal;
    if (!total) return null;
    return {
      got: this.world.trashCleared(),
      total,
      earned: this.save.achievements.includes(`trash-${this.save.zone}`),
    };
  }

  private noteTrash(index: number) {
    const zone = this.save.zone;
    const list = (this.save.trash[zone] ??= []);
    if (!list.includes(index)) list.push(index);
    const id = `trash-${zone}`;
    if (list.length < this.world.trashTotal || this.save.achievements.includes(id)) return;
    this.save.achievements.push(id);
    const gift = this.trashGift();
    setTimeout(
      () =>
        this.ui.showAchievement(
          `Achievement unlocked: ${ZONES[zone].trashAward}`,
          gift ? "A thank-you gift is waiting in the island shops." : "Every piece of trash collected.",
        ),
      1500,
    );
    this.persist();
  }

  /** The free gift waiting in this zone's shops for clearing its trash, if it has not been taken. */
  trashGift() {
    const zone = this.save.zone;
    const gift = TRASH_GIFTS[zone];
    if (!gift || !this.save.achievements.includes(`trash-${zone}`)) return null;
    return (gift === "radio" ? this.save.radio : this.save.candleClaimed.includes(zone)) ? null : gift;
  }

  /** Whether the gift waiting here is the only one not yet taken, so it comes with the cleanup bonus. */
  lastGift() {
    if (!this.trashGift()) return false;
    const waiting = Object.entries(TRASH_GIFTS).filter(([zone, gift]) =>
      gift === "radio" ? !this.save.radio : !this.save.candleClaimed.includes(Number(zone)),
    );
    return waiting.length === 1;
  }

  claimGift() {
    const bonus = this.lastGift() ? CLEANUP_BONUS : 0;
    const gift = this.trashGift();
    if (!gift) return null;
    if (gift === "radio") this.save.radio = true;
    else {
      this.save.candleClaimed.push(this.save.zone);
      this.save.candles = Math.max(this.save.candles, this.save.candleClaimed.length);
      this.candlesLeft = this.gear.candles;
    }
    this.save.money += bonus;
    this.audio.play("chime1");
    this.persist();
    return { gift, bonus };
  }

  private collect(it: ItemInst) {
    if (this.cargoCount() >= this.cargoCap) {
      if (this.t - this.invalidAt > 1) {
        this.invalidAt = this.t;
        this.audio.play("invalid");
      }
      if (this.t - this.fullNoticeAt > 4) {
        this.fullNoticeAt = this.t;
        this.say("Hold full! Let's sell what we've collected.", "#F7C948");
      }
      return false;
    }
    const def = ITEMS[it.kind];
    it.alive = false;
    this.audio.play(def.trash ? "chime4" : def.value <= LOW_VALUE ? "chime3" : "chime2");
    if (it.salvage && this.save.salvage) {
      const left = this.save.salvage.cargo;
      if (!--left[it.kind]!) delete left[it.kind];
      if (!Object.keys(left).length) this.save.salvage = null;
    }
    if (it.trash !== undefined) {
      this.noteTrash(it.trash);
      if (!this.save.trashTip) {
        this.save.trashTip = true;
        this.persist();
        this.ui.showTrashTip();
      }
    }
    if (it.cave !== undefined) (this.save.caveLoot[this.save.zone] ??= []).push(it.cave);
    this.save.cargo[it.kind] = (this.save.cargo[it.kind] ?? 0) + 1;
    this.popup(
      it.x,
      it.y - 30,
      def.trash ? def.name : `+${money(def.value)} ${def.name}`,
      def.trash ? "#B8C7D9" : def.value <= LOW_VALUE ? "#FFFFFF" : "#FFD95A",
    );
    this.emitBubbles(it.x, it.y, 6, 20);
    if (this.cargoCount() === this.cargoCap - 1) this.say("Room for one more. Let's make it count.", "#F7C948");
    return true;
  }

  /** Test panel: jumps to midnight of the next or previous moon phase. */
  stepMoon(step: number) {
    const night = Math.round(this.days - this.day) + (this.day >= 0.5 ? 1 : 0);
    this.days = night + step < 0 ? night + step + 8 : night + step;
    this.day = 0;
  }

  /** True when it is dark at the surface: night, or always on a moon. */
  private get surfaceDark() {
    return !!this.world.def.space || daylight(this.day).night > 0.5;
  }

  /** The spotlight and sonar switch on by themselves once the sub is deep enough; the depth is shallower at night. */
  private updateGear(dt: number) {
    const depth = this.mode === "diving" ? this.depthM : 0;
    const diving = this.mode === "diving";
    const inCave = diving && this.underground();
    const openDay = !this.surfaceDark && !inCave;
    const auto =
      depth >
      (this.surfaceDark ? LAMP_ON_DEPTH_NIGHT : openDay ? LAMP_ON_DEPTH_OPEN : LAMP_ON_DEPTH_DAY) -
        (this.lampOn ? SWITCH_SLACK : 0);
    const mode = this.save.lamp;
    const lampWanted = diving && !this.isShark && this.up.light > 0 && (mode === "auto" ? auto : mode === "on");
    if (lampWanted !== this.lampOn) {
      this.lampOn = lampWanted;
      this.audio.play("lightSwitch");
      if (diving) {
        if (lampWanted) this.flicker = FLICKER_TIME * 0.8;
        this.say(
          lampWanted ? "Spotlight activated!" : "Spotlight disabled",
          lampWanted ? "#F7C948" : "#9AA7C2",
        );
      }
    }
    const a = this.input.axis();
    const steering = diving && Math.hypot(a.x, a.y) > 0.1;
    const pushDown = diving && a.y > 0.1;
    const cruiseDown = diving && this.cruise > 0 && Math.abs(a.x) <= 0.1;
    const down = pushDown || cruiseDown;
    this.downHeld = down ? this.downHeld + dt : 0;
    if (pushDown || (cruiseDown && this.downHeld >= LAMP_HOLD_TIME)) this.lampAim = LAMP_PITCH_DOWN;
    else if (steering) this.lampAim = LAMP_PITCH_FORWARD;
    this.lampPitch += (this.lampAim - this.lampPitch) * damp(LAMP_AIM_RATE, dt);
    const straightDown = this.downHeld >= LAMP_HOLD_TIME;
    this.lampDown += ((straightDown ? 1 : 0) - this.lampDown) * damp(LAMP_TILT_RATE, dt);
    const sway = straightDown ? 0 : steering ? LAMP_SWAY_STEER : LAMP_SWAY_IDLE;
    this.lampSway += (sway - this.lampSway) * damp(LAMP_TILT_RATE, dt);
    this.lampClock = this.lampOn ? this.lampClock + (this.paused ? 0 : dt) : 0;
    this.lampLevel += ((this.lampOn ? 1 : 0) - this.lampLevel) * damp(14, dt);
    const sonarDepth = this.surfaceDark ? SONAR_ON_DEPTH_NIGHT : openDay ? SONAR_ON_DEPTH_OPEN : SONAR_ON_DEPTH_DAY;
    const sonarAuto = depth > sonarDepth - (this.sonarOnline ? SWITCH_SLACK : 0);
    const sonarMode = this.save.sonar;
    const online =
      diving && !this.isShark && this.up.sonar > 0 && (sonarMode === "auto" ? sonarAuto : sonarMode === "on");
    if (online && !this.sonarOnline) {
      this.sonar.timer = Math.min(this.sonar.timer, 0.6);
      this.say("Sonar activated!", "#4FC98E");
    } else if (!online && this.sonarOnline && diving) {
      this.say("Sonar disabled", "#9AA7C2");
    }
    this.sonarOnline = online;
  }

  private updateSonar(dt: number) {
    if (this.isShark) return this.scanAsShark(dt);
    const level = this.up.sonar;
    this.sonarPings = this.sonarPings.filter(
      (p) => this.t - p.start < 1 / SONAR_RING_SPEED + p.linger,
    );
    if (!level || !this.sonarOnline) {
      this.sonar.ring = -1;
      if (!level) this.blips = [];
      return;
    }
    const range = STATS.sonarRange[level];
    if (this.sonar.ring >= 0) {
      this.sonar.ring += range * dt * SONAR_RING_SPEED;
      this.markSonarContacts();
      if (this.sonarDark > 0.15) this.markSonarWalls();
      if (this.sonar.ring > range) this.sonar.ring = -1;
    }
    this.sonar.timer -= dt;
    if (this.sonar.timer > 0) return;
    const cost = STATS.sonarPingCost[level];
    if (this.sub.battery < cost) {
      this.sonar.timer = 1;
      return;
    }
    this.sub.battery -= cost;
    this.sonar.timer = STATS.sonarInterval[level];
    this.sonar.ring = 0;
    this.sonarPings.push({
      x: this.sub.x,
      y: this.sub.y,
      start: this.t,
      range,
      linger: STATS.sonarLinger[level],
      hits: new Array(SONAR_RAYS).fill(-1),
      scanned: 0,
    });
    this.pinged.clear();
    this.audio.play("sonar");
  }

  /** How far the animal skin leans: by the keys held while steering (so only straight up or down reaches the full pitch), by its drift otherwise, and not at all while it is hardly moving. */
  private animalLean(a: { x: number; y: number }) {
    const s = this.sub;
    const steering = Math.hypot(a.x, a.y) > 0.1;
    const angle = steering ? Math.atan2(a.y, Math.abs(a.x)) : Math.atan2(s.vy, Math.abs(s.vx));
    return angle * ANIMAL_PITCH * clamp(Math.hypot(s.vx, s.vy) / 100, 0, 1);
  }

  /** The hammerhead eats the fish and squid it overlaps, refilling battery, but only while the battery is at 95% or less. */
  private eatFish() {
    const s = this.sub;
    if (s.battery > this.maxBattery * SHARK_FULL) return;
    const fish = this.world.creatures;
    for (let i = fish.length - 1; i >= 0; i--) {
      const c = fish[i];
      const energy = SHARK_PREY_ENERGY[c.kind];
      if (!energy || c.state === "dead" || c.duo) continue;
      if (!this.creatureCircles(c).some(([x, y, r]) => (x - s.x) ** 2 + (y - s.y) ** 2 < (r + SUB_RADIUS) ** 2)) continue;
      fish.splice(i, 1);
      s.battery = Math.min(this.maxBattery, s.battery + this.maxBattery * energy);
      this.audio.play("bite");
      this.audio.play("chime1");
      if (s.battery > this.maxBattery * SHARK_FULL) return;
    }
  }

  /** Night vision draws rock and animals live in the scene; this only refreshes the markers for still things like wrecks and bones. */
  private scanAsShark(dt: number) {
    this.sonar.ring = -1;
    this.sonarPings = [];
    if (this.sharkVision <= 0) {
      this.blips = [];
      return;
    }
    if ((this.sharkScan -= dt) > 0) return;
    this.sharkScan = SHARK_SCAN_INTERVAL;
    this.sonarPings = [
      { x: this.sub.x, y: this.sub.y, start: this.t, range: SHARK_SONAR_RANGE, linger: 1.2, hits: [], scanned: 0 },
    ];
    this.blips = [];
    this.pinged.clear();
    this.sonar.ring = SHARK_SONAR_RANGE;
    this.markSonarContacts();
    this.sonar.ring = -1;
  }

  /** How dark the water is at the sub's depth, 0 near the surface to 1 well into the dark. */
  get sonarDark() {
    const [dim, full] = this.world.def.darkness;
    return clamp((this.depthM - dim) / ((full - dim) * 0.5), 0, 1);
  }

  /** Finds how far each ray from the ping's origin goes before it first meets rock, checking the ground the ring crossed since last frame. */
  private markSonarWalls() {
    const ping = this.sonarPings[this.sonarPings.length - 1];
    if (!ping) return;
    const ring = this.sonar.ring;
    const rock = (cos: number, sin: number, d: number) =>
      ping.y + sin * d >= 0 && this.world.caveSolid(ping.x + cos * d, ping.y + sin * d);
    for (let i = 0; i < SONAR_RAYS; i++) {
      if (ping.hits[i] >= 0) continue;
      const cos = Math.cos((i / SONAR_RAYS) * Math.PI * 2);
      const sin = Math.sin((i / SONAR_RAYS) * Math.PI * 2);
      let lo = ping.scanned;
      for (let d = lo + 24; ; d += 24) {
        const at = Math.min(d, ring);
        if (rock(cos, sin, at)) {
          let hi = at;
          for (let k = 0; k < 5; k++) {
            const mid = (lo + hi) / 2;
            if (rock(cos, sin, mid)) hi = mid;
            else lo = mid;
          }
          ping.hits[i] = hi;
          break;
        }
        lo = at;
        if (at >= ring) break;
      }
    }
    ping.scanned = ring;
  }

  /** Adds a blip for any danger or treasure (and, from level 2, every animal) the expanding ping ring has just reached, where it was at that moment. */
  private markSonarContacts() {
    const ping = this.sonarPings[this.sonarPings.length - 1];
    if (!ping) return;
    const reach = this.sonar.ring;
    const hit = (x: number, y: number, radius: number) =>
      Math.hypot(x - ping.x, y - ping.y) - radius <= reach;
    for (const c of this.isShark ? [] : [...this.world.creatures, ...this.clingers.sinking]) {
      const harmful = CREATURES[c.kind].harmful;
      if (c.state === "dead" || this.pinged.has(c) || (!harmful && this.up.sonar < 2)) continue;
      if (c.crawl && !this.world.caveShown(c.x, c.y)) continue;
      if (hit(c.x, c.y, creatureRadius(c))) {
        this.pinged.add(c);
        this.blips.push({
          x: c.x,
          y: c.y,
          danger: harmful && this.save.skin !== "ulysses",
          animal: true,
          dot: sonarDot(c.kind),
          life: ping.linger,
          max: ping.linger,
          shape:
            this.up.sonar >= 3 || c.kind === "leviathan"
              ? { ...c, trail: c.trail?.map((p) => ({ ...p })) }
              : undefined,
        });
      }
    }
    const remains = this.isShark || this.up.sonar >= 2;
    for (const w of remains ? this.world.def.wrecks : []) {
      const y = this.world.floorAt(w.x) + 16;
      if (this.pinged.has(w) || !hit(w.x, y, WRECK_SONAR_RADIUS[w.kind])) continue;
      this.pinged.add(w);
      this.blips.push({ x: w.x, y, danger: false, life: ping.linger, max: ping.linger, wreck: w.kind });
    }
    for (const w of remains ? this.weightFx : []) {
      if (this.pinged.has(w) || !hit(w.x, w.y, 10)) continue;
      this.pinged.add(w);
      this.blips.push({
        x: w.x,
        y: w.y,
        danger: false,
        life: ping.linger,
        max: ping.linger,
        weight: w.rot,
      });
    }
    for (const d of remains ? this.world.deco : []) {
      if (d.kind !== "lungsub" || this.pinged.has(d) || !hit(d.x, d.y - 60, 180)) continue;
      this.pinged.add(d);
      this.blips.push({
        x: d.x,
        y: d.y,
        danger: false,
        life: ping.linger,
        max: ping.linger,
        relic: true,
      });
    }
    for (const d of remains ? this.world.deco : []) {
      if (
        !BONE_KINDS.includes(d.kind as BoneKind) ||
        this.pinged.has(d) ||
        !hit(d.x, d.y - 40 * d.size, 120 * d.size)
      )
        continue;
      this.pinged.add(d);
      this.blips.push({
        x: d.x,
        y: d.y,
        danger: false,
        life: ping.linger,
        max: ping.linger,
        bone: { kind: d.kind as BoneKind, size: d.size, tint: d.tint, push: d.push },
      });
    }
    for (const it of this.world.items) {
      if (this.pinged.has(it) || !it.alive || !(ITEMS[it.kind].treasure || ITEMS[it.kind].trash))
        continue;
      if (hit(it.x, it.y, ITEMS[it.kind].size * 0.45)) {
        this.pinged.add(it);
        this.blips.push({
          x: it.x,
          y: it.y,
          danger: false,
          life: ping.linger,
          max: ping.linger,
          trash: !!ITEMS[it.kind].trash,
        });
      }
    }
  }

  private updateTravel(dt: number) {
    const tr = this.travel!;
    tr.t += dt;
    if (tr.t >= 0.5 && !tr.switched) {
      tr.switched = true;
      this.save.zone = tr.to.zone;
      this.world = this.enterZone(this.save.zone);
      this.applyZoneSwitches(false);
      this.ship.x = tr.x ?? (tr.to.side === "west" ? SHIP_MARGIN + 40 : this.world.shipEast - 40);
      this.ship.facing = tr.to.side === "west" ? 1 : -1;
      this.ship.vx = 0;
      this.resetSub();
      this.bubbles = [];
      this.popups = [];
      this.snapCamera();
      this.persist();
      this.ui.toast(`Welcome to ${this.world.def.name}`);
      if (this.world.def.space && this.unlockSkin("sm13")) this.unlockNote = "sm13";
      // HIDDEN: Ulysses unlock (also off via ULYSSES_UNLOCKABLE)
      if (ULYSSES_UNLOCKABLE && this.save.zone === ULYSSES_ZONE && this.save.stats.deaths === 0 && this.unlockSkin("ulysses")) this.unlockNote = "ulysses";
      if (this.world.def.space && !this.said.has("arrive")) {
        this.said.add("arrive");
        this.say("What is this place? Where are we?", "#E5484D");
      }
    }
    if (tr.t >= 1) this.travel = null;
  }

  private updateWreckFx(dt: number) {
    const sub = this.mode === "diving" ? this.sub : null;
    this.world.def.wrecks.forEach((w, i) => {
      const fx = this.world.wreckFx[i];
      if (fx) updateWreckFx(fx, w.x, this.world.floorAt(w.x) + 16, sub, dt, (x) => this.world.floorAt(x));
    });
  }

  /** Kelp near the sub bends with the water the sub pushes past it, then springs back. */
  private updateKelp(dt: number) {
    const s = this.sub;
    const near = this.mode === "diving";
    for (const d of this.world.deco) {
      if (d.kind !== "kelp" && d.kind !== "giantkelp") continue;
      const height = kelpHeight(d.kind, d.size);
      const dx = d.x - s.x;
      if (near && Math.abs(dx) < KELP_REACH && !this.world.atMouth(d.x, d.y)) {
        if (s.y > d.y - height - 20 && s.y < d.y + 10) {
          const influence = 1 - Math.abs(dx) / KELP_REACH;
          const drag = s.vx * 0.9 + Math.sign(dx) * Math.abs(s.vy) * 0.4;
          d.pushV += drag * influence * KELP_PUSH * dt;
        }
      }
      if (
        this.mode === "docked" &&
        Math.abs(this.ship.vx) > 5 &&
        d.y - height < SHIP_DRAFT + KELP_SHIP_GAP
      ) {
        const edge = Math.max(0, Math.abs(d.x - this.ship.x) - SHIP_HALF_LENGTH);
        if (edge < KELP_REACH) d.pushV += this.ship.vx * 0.9 * (1 - edge / KELP_REACH) * KELP_PUSH * dt;
      }
      const stiff = 1 + (d.push / 60) ** 2;
      d.pushV += (-d.push * KELP_STIFFNESS * stiff - d.pushV * KELP_DAMPING) * dt;
      d.push = clamp(d.push + d.pushV * dt, -140, 140);
    }
  }

  private coastShip(dt: number) {
    if (dt <= 0) return;
    const ship = this.ship;
    this.boost -= this.boost * damp(2.5, dt);
    if (this.boost < 0.01) this.boost = 0;
    const prevVx = ship.vx;
    ship.vx -= ship.vx * damp(1.1, dt);
    if (Math.abs(ship.vx) < 1) ship.vx = 0;
    const shelf = this.world.def.polar?.shelf;
    const lo = shelf && ship.x > shelf.x1 ? shelf.x1 + ICE_STOP : SHIP_MARGIN;
    const hi = shelf && ship.x < shelf.x0 ? shelf.x0 - ICE_STOP : this.world.shipEast;
    const x = ship.x + ship.vx * dt;
    ship.x = clamp(x, lo, hi);
    if (ship.x !== x) ship.vx = 0;
    const accel = (ship.vx - prevVx) / dt;
    this.updateSwing(dt, accel);
    this.shipPitch +=
      (clamp(-0.035 * Math.abs(ship.vx / 280) - 0.00007 * accel * ship.facing, -0.17, 0.05) - this.shipPitch) * damp(4, dt);
    if (Math.abs(ship.vx) > 8) this.shipProp += (0.6 + Math.abs(ship.vx) * 0.012) * dt * 10;
    this.emitWake(dt, Math.abs(ship.vx) / 280);
  }

  private hopShip(dt: number) {
    const prev = Math.floor(this.shipHop / Math.PI);
    this.shipHop += dt * (2.6 + 1.4 * this.boost) * this.boost;
    if (this.boost > 0.25 && Math.floor(this.shipHop / Math.PI) > prev) this.splashShip(this.boost);
  }

  private emitWake(dt: number, speed: number) {
    this.hopShip(dt);
    if (speed < 0.1) return;
    const f = this.ship.facing;
    const stern = this.ship.x - f * 150;
    const bow = this.ship.x + f * 165;
    const surface = (x: number) => waveY(x, this.t) + 4;
    const kick = 1 + 0.4 * (speed - 1 > 0 ? speed - 1 : 0);
    const add = (x: number, vx: number, vy: number, r: number, life: number, spray: boolean) =>
      this.foam.push({
        x,
        y: surface(x) - (spray ? 2 : 0),
        vx: vx * (spray ? kick : 1),
        vy: vy * (spray ? kick : 1),
        r: r * (spray ? 1 : Math.min(1.6, kick)),
        life,
        max: life,
        spray,
      });
    if (Math.random() < dt * 45 * speed)
      add(
        stern - f * Math.random() * 40,
        -f * (15 + Math.random() * 40),
        0,
        7 + Math.random() * 10,
        1.8 + Math.random() * 1.4,
        false,
      );
    if (Math.random() < dt * 30 * speed)
      add(
        stern,
        -f * (40 + Math.random() * 90),
        -(90 + Math.random() * 150),
        1.6 + Math.random() * 2,
        1,
        true,
      );
    if (Math.random() < dt * 30 * speed)
      add(
        bow,
        f * (25 + Math.random() * 60),
        -(70 + Math.random() * 120),
        1.5 + Math.random() * 2,
        0.9,
        true,
      );
    if (Math.random() < dt * 18 * speed)
      add(
        bow,
        f * (10 + Math.random() * 30),
        0,
        5 + Math.random() * 6,
        1.2 + Math.random() * 0.8,
        false,
      );
  }

  private updateEffects(dt: number) {
    this.updateKelp(dt);
    this.updateWreckFx(dt);
    for (const p of this.foam) {
      p.life -= dt;
      p.x += p.vx * dt;
      if (p.spray) {
        p.vy += 520 * dt;
        p.y += p.vy * dt;
        if (p.vy > 0 && p.y > (p.water ?? waveY(p.x, this.t)) + 4) p.life = 0;
      } else {
        p.vx *= Math.exp(-1.2 * dt);
        p.r += 14 * dt;
        p.y = (p.water ?? waveY(p.x, this.t)) + 4;
      }
    }
    this.foam = this.foam.filter((p) => p.life > 0);
    if (this.mode !== "docked") {
      if (!this.radioCall) this.coastShip(dt);
      const ready = this.inDockPosition();
      const down = ready || this.sub.y < (this.reelDir > 0 ? HOOK_DROP_DEPTH : HOOK_RETRACT_DEPTH) * PX_PER_M;
      const dir = down ? -1 : 1;
      if (dir !== this.reelDir && this.save.skin !== "hammerhead") {
        this.reelDir = dir;
        if ((dir < 0 ? this.reel > 0 : this.reel < 1) && this.t - this.reelSoundAt > 0.5) {
          this.reelSoundAt = this.t;
          if (this.shipInView()) {
            this.audio.play("tetherReel");
            this.audio.play("tetherHydraulic");
          }
        }
      }
      this.reel = clamp(this.reel + dir * (dt / HOOK_TIME), 0, 1);
      if (ready) this.hookGrip += (1 - this.hookGrip) * damp(8, dt);
      else if (down) this.hookGrip += (0 - this.hookGrip) * damp(8, dt);
      else if (this.reel >= 1) this.hookGrip = 0;
      if (this.save.skin === "hammerhead") {
        this.reel = 0;
        this.reelDir = 0;
        this.hookGrip = 1;
      }
    } else {
      this.reelDir = 0;
      this.reel += (0 - this.reel) * damp(7, dt);
      this.hookGrip = 1;
    }
    for (const w of this.weightFx) {
      if (w.rest) continue;
      w.vy = Math.min(420, w.vy + 520 * dt) * Math.exp(-0.3 * dt);
      w.vx *= Math.exp(-1.4 * dt);
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.rot += w.vr * dt;
      if (Math.random() < dt * 12) this.emitBubbles(w.x, w.y - 8, 1, 6);
      const landed = this.world.inCave(w.x)
        ? this.world.caveSolid(w.x, w.y + 8)
        : w.y > this.world.floorAt(w.x) - 8;
      if (landed) {
        w.rest = true;
        w.vr = 0;
        this.emitBubbles(w.x, w.y, 6, 20);
        const dx = w.x - this.cam.x;
        const away = Math.hypot(
          Math.max(0, Math.abs(dx) - this.view.w / 2),
          Math.max(0, Math.abs(w.y - this.cam.y) - this.view.h / 2),
        );
        if (away < WEIGHT_HEARING_MARGIN) {
          this.audio.play(
            "clank1",
            0.4 * (1 - 0.7 * (away / WEIGHT_HEARING_MARGIN)),
            clamp(dx / (this.view.w / 2), -1, 1) * 0.6,
          );
        }
      }
    }
    this.drillDust(dt);
    if (!this.paused) this.tickFallers(dt);
    const drag = Math.exp(-2.5 * dt);
    for (const d of this.dust) {
      d.vx *= drag;
      d.vy = d.vy * drag + 10 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
    for (const b of this.bubbles) {
      b.vy -= 40 * dt;
      b.x += (b.vx + Math.sin(b.life * 6 + b.r) * 10) * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    this.bubbles = this.bubbles.filter((b) => b.life > 0 && b.y > (this.world.waterline(b.x, b.y) || waveY(b.x, this.t)) + 4);
    for (const p of this.popups) {
      p.y -= 30 * dt;
      p.life -= dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
    for (const b of this.blips) b.life -= dt;
    this.blips = this.blips.filter((b) => b.life > 0);
    this.shake = Math.max(0, this.shake - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
  }

  private updateCamera(dt: number) {
    if (this.intro) return this.snapCamera();
    const docked = this.mode === "docked";
    this.previewShift += ((this.skinPreview ? 1 : 0) - this.previewShift) * damp(4, dt);
    const tx = (docked ? this.ship.x - 60 : this.sub.x) - this.view.w * 0.15 * this.previewShift;
    this.rigSky += ((docked && this.rigNear ? 1 : 0) - this.rigSky) * damp(SHIP_ZOOM_RATE, dt);
    const ty = docked ? -80 - this.rigSky * Math.max(0, this.view.h * RIG_CAMERA_LIFT - 80) : this.sub.y;
    const f = damp(docked ? 4 : 6, dt);
    this.shelfSky += ((docked && this.shipZoomedOut ? 1 : 0) - this.shelfSky) * damp(1.5, dt);
    this.cam.x += (tx - this.cam.x) * f;
    this.cam.y += (ty - this.cam.y) * f;
    this.clampCamera();
    this.settleFromRig(docked);
    if (docked && this.world.def.rig) this.cam.y = Math.min(this.cam.y, this.view.h * (0.5 - this.restWaterline()));
  }

  /** How far down the screen the waterline sits for the docked ship at normal zoom, 0 to 1. */
  private restWaterline() {
    const h = innerHeight / this.view.ui;
    return Math.min(400, h / 2 + 80) / h;
  }

  /** Leaving the oil rig, brings the waterline back the way it went down, gently at first, without overshooting. */
  private settleFromRig(docked: boolean) {
    if (!docked || this.rigNear || !this.world.def.rig || this.rigSky <= 0.001) {
      this.rigLeave = null;
      return;
    }
    const { h } = this.view;
    this.rigLeave ??= { from: (h / 2 - this.cam.y) / h, sky: this.rigSky };
    const rest = this.restWaterline();
    const left = Math.min(1, this.rigSky / this.rigLeave.sky);
    const line = this.rigLeave.from - (this.rigLeave.from - rest) * (1 - left) ** 2;
    this.cam.y = h * (0.5 - line);
  }

  private snapCamera() {
    if (this.intro) {
      this.cam.x = this.ship.x - 60;
      this.cam.y = this.view.h * -0.12;
      return;
    }
    const docked = this.mode === "docked";
    this.cam.x = (docked ? this.ship.x - 60 : this.sub.x) - this.view.w * 0.15 * this.previewShift;
    this.cam.y = docked ? -80 : this.sub.y;
    this.clampCamera();
  }

  private clampCamera() {
    const hw = this.view.w / 2;
    const hh = this.view.h / 2;
    this.cam.x = clamp(this.cam.x, hw - 400, this.world.width - hw + 400);
    const shelf = this.world.def.polar?.shelf;
    const rigRoom = this.rigSky * Math.max(0, this.view.h * (0.5 + RIG_CAMERA_LIFT) - 400);
    const minY = hh - (400 + rigRoom + (shelf ? shelf.height * 0.6 * this.shelfSky : 0));
    this.cam.y = clamp(this.cam.y, minY, Math.max(minY, this.world.maxFloor + 160 - hh));
  }

  private resetSub(keepBeast = false) {
    this.pocketLevel = 0;
    this.deepWarned = false;
    this.weightsOn = this.gear.weights;
    this.lostBumpers = [];
    this.candlesLeft = this.gear.candles;
    if (!keepBeast) this.monster = { stage: "idle", t: 0 };
    this.swallow = null;
    this.vesselVisit = null;
    this.vesselArmed = true;
    this.iceFreedAt = {};
    this.iceGone.clear();
    this.distress = { t: -1, stage: 0 };
    this.distressFx = 0;
    this.glitch = 0;
    this.glitchHeld = false;
    this.deathGlitch = null;
    this.glitchWait = GLITCH_GAP[0] + Math.random() * (GLITCH_GAP[1] - GLITCH_GAP[0]);
    this.audio.stop("static");
    if (!keepBeast && !this.world.def.catalog) {
      this.audio.stop("monster");
      const beasts = this.world.creatures;
      for (let i = beasts.length - 1; i >= 0; i--)
        if (beasts[i].kind === "leviathan") beasts.splice(i, 1);
      this.world.spawnLeviathan();
    }
    this.weightsDropped = false;
    this.weightFx = [];
    this.halfAir = false;
    this.halfBattery = false;
    this.lowAir = false;
    this.lowBattery = false;
    this.speech = [];
    this.swing = { gap: SWING_REST, vel: 0 };
    this.claw.t = -1;
    this.sub = {
      x: this.ship.x + SUB_DOCK_OFFSET * this.ship.facing,
      y: -2,
      vx: 0,
      vy: 0,
      facing: this.ship.facing,
      tilt: 0,
      prop: 0,
      hull: this.maxHull,
      oxygen: this.maxOxygen,
      battery: this.maxBattery,
      crankLight: 0,
      invuln: 0,
      stress: 0,
      breath: BREATH_TIME,
      diveTime: 0,
    };
  }

  /** Where the hanging sub is, including how far it has swung back from the ship. */
  dockedX() {
    return this.ship.x + this.ship.facing * (SUB_DOCK_OFFSET - (this.swing.gap - SWING_REST));
  }

  private shipInView() {
    return (
      Math.abs(this.ship.x - this.cam.x) < this.view.w / 2 + 100 &&
      this.cam.y - this.view.h / 2 < 40
    );
  }

  hoistedY() {
    const h = this.hoist;
    return -2 + this.shipBob - HOIST_HEIGHT * h * h * (3 - 2 * h);
  }

  private placeDockedSub() {
    this.sub.x = this.dockedX();
    this.sub.y = this.hoistedY();
    this.sub.tilt = ((this.swing.gap - SWING_REST) / SWING_LENGTH) * 0.8;
    this.sub.facing = this.ship.facing;
  }

  /** The sub hangs from the crane like a pendulum: it trails the ship and bumps the stern when the ship stops. */
  private updateSwing(dt: number, accel: number) {
    const w = this.swing;
    if (this.swingFacing !== this.ship.facing) {
      this.swingFacing = this.ship.facing;
      w.gap = SWING_REST;
      w.vel = 0;
      return;
    }
    const forward = accel * this.ship.facing;
    w.vel += (-SWING_K * (w.gap - SWING_REST) - SWING_DAMPING * w.vel + forward * SWING_PUSH) * dt;
    w.gap += w.vel * dt;
    if (w.gap > SWING_MAX) {
      w.gap = SWING_MAX;
      w.vel = Math.min(0, w.vel);
    }
    if (w.gap < 0) {
      const impact = -w.vel;
      w.gap = 0;
      w.vel = impact * 0.35;
      if (impact > 30 && this.t - this.lastBump > 0.35) {
        this.lastBump = this.t;
        this.audio.hit(Math.min(0.5, impact / 120));
      }
    }
  }

  /** Bubbles from the propeller: at the stern, or above the top thruster on the OceanGate skin. */
  private emitPropBubbles(n: number, spread: number) {
    const s = this.sub;
    if (this.save.skin === "oceangate") {
      this.emitBubbles(s.x + s.facing * GATE_THRUSTER_BUBBLES.x, s.y + GATE_THRUSTER_BUBBLES.y, n, spread);
    } else if (this.save.skin === "ulysses") {
      this.emitBubbles(s.x + s.facing * ULYSSES_TAIL.x, s.y + ULYSSES_TAIL.y, n, spread);
    } else if (this.save.skin === "challenger") {
      const b = challengerBase(this.subPose);
      this.emitBubbles(s.x + s.facing * b.x, s.y + b.y, n, spread);
    } else this.emitBubbles(s.x - s.facing * 72, s.y, n, spread);
  }

  /** Gas vented by the electrolysis unit: from its box, or with the prop bubbles on skins that don't show it. */
  private emitVentBubble() {
    const s = this.sub;
    if (!["standard", "blue", "capsule"].includes(this.save.skin)) return this.emitPropBubbles(1, 0);
    const cos = Math.cos(s.tilt);
    const sin = Math.sin(s.tilt);
    const { x, y } = ELECTROLYSIS_VENT;
    this.emitBubbles(s.x + s.facing * (x * cos - y * sin), s.y + x * sin + y * cos, 1, 0);
  }

  emitBubbles(x: number, y: number, n: number, spread: number) {
    for (let i = 0; i < n; i++) {
      this.bubbles.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread,
        r: 2 + Math.random() * 4,
        vx: (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 40,
        life: 1.5 + Math.random() * 1.5,
      });
    }
  }

  popup(x: number, y: number, text: string, color: string) {
    this.popups.push({ x, y, text, color, life: 1.6 });
  }
}
