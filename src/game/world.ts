import { RIG_RISER } from '../art/rig';
import { ZONES, type ZoneDef, type CreatureSpawn, type CavePassage } from '../data/zones';
import { ITEMS, ITEM_KINDS, type ItemKind } from '../data/items';
import { CREATURES, type CreatureKind, isSchoolFish, isReefFish, WALKERS, type Walker, SHADE_COUNT, tintFor } from '../data/creatures';
import { MONSTER_TRAIL, PX_PER_M, SCENERY_DENSITY, SHIP_MARGIN } from '../config';
import { BONE_KINDS, BONE_WEIGHTS, type BoneKind } from '../art/bones';
import { clamp, money, mulberry32, rand, type Rng } from '../util';
import { cling } from './crawl';
import { CATALOG, GIANT_KELP_SIZES } from '../data/catalog';
import { createWreckFx } from './wreckfx';
import { shelfContains } from '../art/polar';
import type { WreckFx } from '../art/scenery';
import type { Loadout } from '../data/upgrades';
import type { SkinId } from '../data/skins';

/** The numbers of the map zones whose creature lists include any of these kinds, joined with " | ", or "all map zones" when every zone with creatures has one. */
function foundIn(kinds: CreatureKind[]) {
  const spawning = ZONES.map((z, i) => ({ n: i + 1, kinds: (z.creatures ?? []).map((s) => s.kind) })).filter((z) => z.kinds.length);
  const has = spawning.filter((z) => z.kinds.some((k) => kinds.includes(k)));
  if (!has.length) return '';
  return has.length === spawning.length ? 'all map zones' : has.map((z) => z.n).join(' | ');
}

/** Compacts zone numbers into "1-3, 5", or "all zones" when every zone with items has it. */
function zoneList(nums: number[], all: number[]) {
  if (nums.length === all.length) return 'all zones';
  const out: string[] = [];
  for (let i = 0; i < nums.length; ) {
    let j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    out.push(j - i >= 2 ? `${nums[i]}\u2013${nums[j]}` : nums.slice(i, j + 1).join(', '));
    i = j + 1;
  }
  return `${nums.length > 1 ? 'zones' : 'zone'} ${out.join(', ')}`;
}

/** Short notes on where an item turns up, worked out from the zone data: the open sea floor, caves, wrecks and junk spots. */
function foundItem(kind: ItemKind): string[] {
  const d = ITEMS[kind];
  const zones = ZONES.map((z, i) => ({ z, n: i + 1 })).filter(({ z }) => !z.catalog);
  if (d.trash) {
    const junk = zones.filter(({ z }) => (z.trash ?? 0) > 0).map(({ n }) => n);
    const lines = d.cargo ? [] : [`Junk: ${zoneList(junk, zones.map(({ n }) => n))}`];
    if (d.cargo || ['canister', 'tire', 'jug', 'can', 'boot', 'bottle', 'sack'].includes(kind)) {
      const w = zones.filter(({ z }) => z.wrecks.some((x) => (d.cargo ? ['freighter', 'containers'] : ['freighter']).includes(x.kind))).map(({ n }) => n);
      if (w.length) lines.push(`Wrecks: ${zoneList(w, zones.map(({ n }) => n))}`);
    }
    return lines;
  }
  const allowed = (n: number, cave: boolean) => {
    const where = d.where?.[n - 1] ?? 'both';
    return where === 'both' || where === (cave ? 'cave' : 'floor');
  };
  const withItems = zones.filter(({ z }) => z.items > 0 || z.floorLoot?.length);
  const overlaps = (lo: number, hi: number) => hi >= d.minDepth && lo <= d.maxDepth;
  const forced = zones.filter(({ z }) => z.floorLoot?.some((f) => f.kind === kind)).map(({ n }) => n);
  const floor = d.weight > 0 || forced.length ? withItems.filter(({ z, n }) => z.floorLoot?.some((f) => f.kind === kind) || d.weight > 0 && z.items > 0 && allowed(n, false) && overlaps(Math.max(15, Math.min(...z.floor)), Math.min(Math.max(...z.floor), z.lootCap ?? Infinity))).map(({ n }) => n) : [];
  const cave = zones.filter(({ z, n }) =>
    (kind === 'idol' && z.caveIdol) || (z.caves ?? []).some((c) =>
      c.passages.some((p) => {
        if (!p.loot) return false;
        const deepest = Math.max(...p.pts.map((q) => q[1]));
        if (kind === 'coin' && deepest > COIN_CAVE_LIMIT) return false;
        if (p.kinds) return p.kinds.includes(kind);
        const depth = Math.min(deepest, 890);
        const w = d.caveWeight ?? d.weight;
        return allowed(n, true) && w > 0 && !d.wreckOnly && (d.treasure || false) && (!!d.caveWeight || (depth >= d.minDepth && depth <= d.maxDepth));
      }),
    ),
  ).map(({ n }) => n);
  const wreckKinds: Record<string, ItemKind[]> = { sloop: ['wheel', 'anchor', 'coin'], galleon: ['wheel', 'anchor', 'chest'] };
  const wreck = zones.filter(({ z }) => z.wrecks.some((w) => wreckKinds[w.kind]?.includes(kind))).map(({ n }) => n);
  const all = zones.map(({ n }) => n);
  const lines: string[] = [];
  if (floor.length) lines.push(`Sea floor: ${zoneList(floor, withItems.map(({ n }) => n))}`);
  if (cave.length) lines.push(`Caves: ${zoneList(cave, all)}`);
  if (wreck.length) lines.push(`Wrecks: ${zoneList(wreck, all)}`);
  if (kind === 'coin') lines.push('Beside some chests');
  if (cave.length && !floor.length && !wreck.length) lines.push('Only in caves');
  else if (!cave.length && (floor.length || wreck.length)) lines.push('Not in caves');
  return lines;
}

/** The sea floor never rises above this depth in px, so kelp, creatures and the ship stay clear of the surface. */
const MIN_FLOOR = 15 * PX_PER_M;
/** The shoreline: where the floor under its nose is this shallow (px), about when its propeller leaves the water, the sub can go no further and slides back. */
/** Nothing is laid within this many px of the shoreline, so all of it can be reached. */
const SHORE_LOOT_GAP = 150;
const SUB_SHORE_DEPTH = 28;
/** How far ahead of the sub's center its nose meets the floor. */
const SUB_NOSE = 66;
/** How gently the floor eases into MIN_FLOOR instead of flattening abruptly. */
const FLOOR_SOFTNESS = 25;

/** Closest two surface items may spawn to each other, in px. */
const CORAL_SPACING = 150;
const STARFISH_SLOPE = 0.35;
/** Kelp, seagrass and coral are never laid on floor deeper than this (m): no sunlight below it. */
const PLANT_DEPTH = 250;
const ITEM_SPACING = 160;
/** Loot slot numbers: cave loot takes 0 and up, then floor items and wreck chests start here. */
export const FLOOR_SLOT = 100;
export const CHEST_SLOT = 500;
/** Share of randomly rolled gold coins that are laid; the rest leave their spot empty, so nothing pricier takes their place. */
const COIN_KEEP = 0.6;
/** Caves deeper than this (m) never hold gold coins on their own, only beside a chest. */
const COIN_CAVE_LIMIT = 1200;
const CAVE_COIN_SLOT = 300;
const WRECK_COIN_SLOT = 800;
const CAVE_IDOL_SLOT = 400;
const VALLEY_SLOT = 401;
const CAVE_IDOL_CHANCE = 0.5;

export interface Salvage {
  zone: number;
  x: number;
  y: number;
  cargo: Partial<Record<ItemKind, number>>;
}
const TRASH_SPACING = 140;
const FLOATING_TRASH: ItemKind[] = ['bottle', 'boot', 'can', 'jug', 'canister'];
const TRASH_SINK_SPEED = 6;
const TRASH_SPIN = (Math.PI * 2) / 60;
const WRECK_TRASH_SPACING = 70;
const FREIGHTER_TRASH = 9;
const FREIGHTER_BOXES = 9;
const CONTAINER_BOXES = 4;
const BOX_SINK = 7;
const restY = (kind: ItemKind, floor: number) => floor - ITEMS[kind].size * 0.45 + (ITEMS[kind].cargo ? BOX_SINK : 0);
const NAV_CELL = 120;
const NAV_CLEAR = 130;

/** A sub that was wrecked here, resting on the bottom. */
export interface Hulk {
  x: number;
  y: number;
  facing: number;
  tilt: number;
  up: Loadout;
  skin: SkinId;
}

/** A piece of a sub that imploded, resting on the bottom. */
export interface Scrap {
  x: number;
  y: number;
  rot: number;
  w: number;
  h: number;
  color: string;
}

const MAX_HULKS = 6;
const MAX_SCRAPS = 60;

/** Steepest ground (rise over run) that can be climbed by sliding along it. */
export const MAX_SLOPE = Math.tan((30 * Math.PI) / 180);
const EASY_SLOPE = Math.tan((15 * Math.PI) / 180);
/** Share of normal speed left on a slope just short of MAX_SLOPE. */
const STEEPEST_PACE = 0.5;
/** Slope is judged over this many px, so small bumps never stop the sub. */
export const CLIMB_PROBE = 24;
/** Speed factor for climbing `rise` px over CLIMB_PROBE; 0 means too steep. */
export function climbPace(rise: number) {
  const slope = rise / CLIMB_PROBE;
  if (slope > MAX_SLOPE) return 0;
  return 1 - (1 - STEEPEST_PACE) * clamp((slope - EASY_SLOPE) / (MAX_SLOPE - EASY_SLOPE), 0, 1);
}

/**
 * Background mountain layers, far to near. `p` is how much of the camera's sideways
 * motion the layer follows: smaller means farther away and slower. `alpha` fades distant layers into the water.
 */
export const BACK_LAYERS = [
  { p: 0.45, lift: 260, amp: 90, offset: 2200, dark: 0.12, alpha: 0.45 },
  { p: 0.7, lift: 170, amp: 70, offset: 900, dark: 0.26, alpha: 1 },
  { p: 0.88, lift: 90, amp: 60, offset: 400, dark: 0.4, alpha: 1 },
];

export interface ItemInst {
  kind: ItemKind;
  x: number;
  y: number;
  alive: boolean;
  phase: number;
  /** Index of the wreck this item belongs to, or -1. */
  wreck: number;
  /** Cargo lost in a wreck, which can be taken back from where the sub sank. */
  salvage?: boolean;
  /** Which of the zone's fixed trash spots this is, for junk that never respawns. */
  trash?: number;
  /** Which of the zone's loot slots this is; once taken it never comes back. */
  cave?: number;
  /** Junk drifting down through open water until it lands on the floor. */
  sinking?: boolean;
  /** How far floating junk has turned, in radians; it stops turning once it touches the floor. */
  spin?: number;
  /** Junk that never lands: it wanders around this spot, up to ax and ay px away, at this speed. */
  drift?: { x: number; y: number; ax: number; ay: number; speed: number };
}

/** One round piece of tunnel; a cave is the union of many overlapping blobs. */
export interface CaveBlob {
  x: number;
  y: number;
  r: number;
}

/** Distance in px between blobs along a tunnel. */
const BLOB_SPACING = 22;
/** Tunnels (not round rooms) are drawn this many times wider than their listed radius. */
const TUNNEL_WIDEN = 1;
export interface AirPocket {
  x: number;
  from: number;
  at: number;
  level: number;
  r: number;
}

/** How far below a pocket's water surface the sub still counts as floating in it, in px. */
const POCKET_SURFACE_REACH = 60;

/** How far a visit's random shift can move a cave point sideways in px, and up or down in meters. */
const CAVE_SHIFT_X = 90;
/** Narrowest a tunnel's wavering wall may get in px, so the sub always fits through. */
const MIN_TUNNEL_R = 100;
const CAVE_SHIFT_M = 7;
/** How far into a hidden cave its mouth shows from outside, and how far around the sub it shows from inside, in px. */
const CAVE_MOUTH_REACH = 300;
const CAVE_REVEAL = 1100;
const CAVE_REVEAL_SPEED = 1400;

/**
 * Replaces each bend with either a diagonal cut or a curve, keeping the ends fixed.
 * Sharp turns alternate between the two (`sharpTurns` carries the count across passages).
 * A bend where another passage starts or ends (`joints`) stays put so the branch still meets the tunnel.
 */
function smoothBends(pts: [number, number][], sharpTurns: { n: number }, joints: Set<string>): [number, number][] {
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [vx, vy] = pts[i];
    if (joints.has(`${vx},${vy}`)) {
      out.push(pts[i]);
      continue;
    }
    const la = Math.hypot(pts[i - 1][0] - vx, pts[i - 1][1] - vy);
    const lb = Math.hypot(pts[i + 1][0] - vx, pts[i + 1][1] - vy);
    const cut = Math.min(la, lb) * 0.45;
    const p1: [number, number] = [vx + ((pts[i - 1][0] - vx) / la) * cut, vy + ((pts[i - 1][1] - vy) / la) * cut];
    const p2: [number, number] = [vx + ((pts[i + 1][0] - vx) / lb) * cut, vy + ((pts[i + 1][1] - vy) / lb) * cut];
    const turn = Math.abs(Math.atan2(vx - pts[i - 1][0], vy - pts[i - 1][1]) - Math.atan2(pts[i + 1][0] - vx, pts[i + 1][1] - vy));
    const sharp = Math.min(turn, Math.PI * 2 - turn) > Math.PI / 3;
    if (sharp && sharpTurns.n++ % 2 === 0) {
      out.push(p1, p2);
      continue;
    }
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const w = 1 - u;
      out.push([w * w * p1[0] + 2 * w * u * vx + u * u * p2[0], w * w * p1[1] + 2 * w * u * vy + u * u * p2[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Stable pseudo-noise in -1..1 from a position along a tunnel. */
const wobble = (s: number, seed: number) =>
  (Math.sin(s * 0.011 + seed) * 0.6 + Math.sin(s * 0.037 + seed * 2.3) * 0.4);

export interface Creature {
  kind: CreatureKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  /** Where a slow swimmer is heading, which only changes now and then. */
  heading: 1 | -1;
  turnWait?: number;
  angle: number;
  homeY: number;
  minY: number;
  maxY: number;
  speed: number;
  state: 'idle' | 'chase' | 'rest' | 'lunge' | 'dead' | 'lurk';
  /** How far a great white's jaws have opened, 0 (shut) to 1, easing toward open while it chases. */
  mouth?: number;
  /** In the catalog zone, set once the animal has been clicked: it then behaves as in the game instead of holding still. */
  free?: boolean;
  /** One of the Easter egg pair; the clownfish has the blue tang it follows as `lead`. */
  duo?: { lead?: Creature };
  range?: [number, number];
  /** Limits a catalog crab's walk to this x range. */
  beat?: [number, number];
  /** An orca that was bumped and is hunting the sub. */
  hunt?: boolean;
  /** Seconds since the creature died (anglerfish and viperfish only). */
  dying: number;
  timer: number;
  phase: number;
  tint: number;
  /** A reef fish's place in its school, which patrols `range` px either side of `x`; `dx` is this fish's offset in it. */
  school?: { x: number; dx: number; range: number; rate: number; p: number; t: number };
  /** A crab's slope tilt, how far the ground under each of its 8 feet drops (image px), its leg cycle, how much it is walking and how alarmed it is. */
  tilt?: number;
  feet?: number[];
  stride?: number;
  gait?: number;
  alarm?: number;
  /** The game time before which a crab will not grab the sub again. */
  grabAfter?: number;
  /** Set on a crab holding on to cave rock: the way out from the surface it is on. */
  crawl?: { nx: number; ny: number };
  /** Seconds before the white whale can lunge again. */
  lungeWait?: number;
  /** A whale coming up to breathe: climbing, holding at the surface or sinking back; `top` is its steepest pitch and `span` the height of the curve. */
  surf?: { stage: 'rise' | 'hold' | 'fall'; t: number; top: number; span: number; hold: number; blown: number; puffing?: boolean; rest?: number; out?: boolean[]; cool?: number[] } | null;
  /** The tilt a whale is drawn at while coming up to breathe and for a moment after, eased so it never snaps. */
  pitch?: number;
  /** A sperm whale after a squid: the chase or the squid in its jaws, and whether the squid will get away. */
  stalk?: { prey: Creature; stage: 'chase' | 'grab'; t: number; escape: boolean; puff?: number; shed?: boolean; lunging?: boolean; off?: { x: number; y: number } } | null;
  /** A sperm whale chewing the last of a squid it has eaten: seconds so far, and which squid it was. */
  chew?: { t: number; kind: 'giant' | 'colossal'; spotted: boolean } | null;
  /** Seconds until a sperm whale next goes hunting. */
  huntWait?: number;
  /** A squid a whale is after: swimming off, jetting away in ink, or held in its jaws. */
  prey?: { stage: 'flee' | 'jet' | 'held'; t: number; by: Creature } | null;
  /** A sperm whale's chosen cruising depth in px, picked anew after each surfacing. */
  depthGoal?: number;
  /** Seconds until this whale next surfaces. */
  surfWait?: number;
  /** Seconds until a sperm whale's next dive. */
  nextDive: number;
  /** A sperm whale's dive in progress: how deep, whether it is going down, holding or coming up, and how long it stays down. */
  plan: { y: number; stage: 'down' | 'hold' | 'up'; hold: number } | null;
  /** Where the leviathan's head has been, newest first, which its body follows. */
  trail?: { x: number; y: number }[];
  /** How far the leviathan's jaws have closed while swallowing the sub, 0 (open) to 1; negative gapes wider. */
  bite?: number;
  /** How lit the leviathan's eyes and body lights are, 0 (asleep) to 1. */
  glow?: number;
}

/** A stalactite (hangs from the ceiling at x, y) or stalagmite (`up`, stands on the floor) in a cave room: drawn behind everything, never solid. */
export interface Formation {
  x: number;
  y: number;
  len: number;
  w: number;
  lean: number;
  up: boolean;
}

export interface Deco {
  kind: 'kelp' | 'giantkelp' | 'coral' | 'rock' | 'stone' | 'starfish' | 'plank' | 'barrel' | 'lungsub' | 'gem' | 'vent' | BoneKind;
  x: number;
  y: number;
  size: number;
  phase: number;
  tint: number;
  /** Sideways bend in px from the sub brushing past (kelp), the tilt in radians of bones and starfish, or the floor's slope for coral and planks; and its speed. */
  push: number;
  pushV: number;
}

/** A tentacle a whale has torn off a squid, sinking and fading. */
export interface SquidPiece {
  kind: 'giant' | 'colossal';
  spotted: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  len: number;
  width: number;
  t: number;
  /** Clock for the sway, which stops once the piece lies on the floor. */
  sway: number;
  rest: boolean;
  phase: number;
}

export class World {
  readonly def: ZoneDef;
  readonly width: number;
  /** Set each frame by the game: viperfish rise to shallower water after dark. */
  night = false;
  /** Set each frame by the game: the clock the waves run on, where the ship floats, and the spray and splashes whales make at the surface. */
  surfaceT = 0;
  shipX = -1e9;
  surfFx: { kind: 'blow' | 'spray' | 'splash' | 'ink' | 'bite'; x: number; y: number; size: number }[] = [];
  /** Set each frame by the game: whether sperm whales hunt squid (Classic only for now; the catalog always does). */
  hunting = false;
  /** Tentacles torn off squid being eaten, sinking away. */
  pieces: SquidPiece[] = [];
  /** Squid eaten by sperm whales, each waiting to be replaced out of sight. */
  eaten: { kind: 'giant' | 'colossal'; wait: number }[] = [];
  /** Set each frame by the game: the camera's centre and half size, widened to keep spawns out of sight. */
  sight = { x: 0, y: 0, hw: Infinity, hh: Infinity };
  private readonly layoutWidth: number;
  /** Deepest point of the sea floor and of any tunnel or cavern. */
  readonly maxFloor: number;
  /** An open cavern below the tunnels, in px, if the zone has one. */
  readonly abyss: { from: number; to: number; zoom: number; lair: { x: number; y: number }; bones: number; relic: { x: number; y: number } } | null;
  /** Deepest point of the sea floor alone. */
  readonly floorMax: number;
  readonly items: ItemInst[] = [];
  /** Loose glass and swinging cables per wreck, or null for wrecks with none. */
  readonly wreckFx: (WreckFx | null)[] = [];
  readonly creatures: Creature[] = [];
  readonly deco: Deco[] = [];
  readonly formations: Formation[] = [];
  /** Name tags drawn in the world, used by the catalog zone. */
  readonly labels: { x: number; y: number; text: string; value?: boolean; note?: boolean; harmful?: boolean }[] = [];
  /** Catalog column headings, drawn larger than the name tags. */
  readonly headers: { x: number; y: number; text: string; sub: string; found: string; harmful: boolean }[] = [];
  private readonly shape: number[];
  readonly caveBlobs: CaveBlob[] = [];
  private readonly rng: Rng;
  private readonly lootRng: Rng;
  private readonly lootSeed: number;
  private readonly coinRng: Rng;
  /** The zone's passages with this visit's random shifts applied. */
  private passages: CavePassage[] = [];
  private pockets: AirPocket[] = [];
  private pocketBlobs: CaveBlob[] = [];
  private pocketsOpen = false;

  get airPockets(): readonly AirPocket[] {
    return this.pocketsOpen ? this.pockets : [];
  }

  /** Carves or fills in the air pockets; their blobs stay at the end of `caveBlobs`. */
  setAirPockets(open: boolean) {
    if (open === this.pocketsOpen) return;
    this.pocketsOpen = open;
    if (open) this.caveBlobs.push(...this.pocketBlobs);
    else this.caveBlobs.length -= this.pocketBlobs.length;
    this.nav = null;
  }

  /** The height of the water's surface over (x, y): 0 for the sea, lower down inside an air pocket. */
  waterline(x: number, y: number): number {
    const p = this.airPockets.find((p) => Math.abs(x - p.x) < p.r * 1.25 && y > p.level - p.r * 1.5 && y < p.level + POCKET_SURFACE_REACH);
    return p?.level ?? 0;
  }

  /** The portal stone on the sea floor, if the zone has one. */
  stone: { x: number; y: number } | null = null;

  /** Wrecked subs and implosion bits left behind by earlier dives, until the zone is rebuilt. */
  readonly hulks: Hulk[] = [];
  readonly scraps: Scrap[] = [];

  addHulk(h: Hulk) {
    this.hulks.push(h);
    if (this.hulks.length > MAX_HULKS) this.hulks.shift();
  }

  /** Drops bits of an imploded sub from around (x, y) onto the ground below. */
  scatterScraps(x: number, y: number, colors: string[]) {
    for (let i = 0; i < 9; i++) {
      let px = x + (Math.random() - 0.5) * 320;
      let py = y;
      if (this.caveSolid(px, py)) px = x;
      while (py < this.maxFloor + 200 && !this.caveSolid(px, py + 2)) py += 2;
      this.scraps.push({ x: px, y: py, rot: Math.random() * 6, w: 10 + Math.random() * 14, h: 7 + Math.random() * 10, color: colors[i % colors.length] });
    }
    this.scraps.splice(0, Math.max(0, this.scraps.length - MAX_SCRAPS));
  }

  /** How many fixed trash spots this zone ended up with. */
  trashTotal = 0;

  constructor(readonly index: number, cleared: number[] = [], taken: number[] = [], lootSeed = 1, salvage: Salvage | null = null) {
    this.def = ZONES[index];
    this.width = this.def.width;
    this.layoutWidth = this.def.layoutWidth ?? this.width;
    // Terrain and scenery use a fixed seed so a zone always looks the same; loot and creatures vary.
    const layout = mulberry32(index * 9973 + 17);
    this.shape = [layout(), layout(), layout(), layout()].map((v) => v * 100);
    this.rng = mulberry32((Date.now() ^ (index * 7919)) >>> 0);
    this.lootSeed = (lootSeed ^ (index * 7919)) >>> 0;
    this.lootRng = mulberry32(this.lootSeed);
    this.coinRng = mulberry32((lootSeed ^ (index * 104729)) >>> 0);

    this.buildCave();
    this.buildFormations();
    const cave = this.def.caves?.find((c) => c.abyss);
    this.abyss = cave?.abyss
      ? { from: cave.abyss.from * PX_PER_M, to: cave.abyss.to * PX_PER_M, zoom: cave.abyss.zoom, lair: { x: cave.abyss.lair[0], y: cave.abyss.lair[1] * PX_PER_M }, bones: cave.abyss.bones, relic: { x: cave.abyss.relic[0], y: cave.abyss.relic[1] * PX_PER_M } }
      : null;

    let max = 0;
    let shade = 0;
    const gap = this.def.stretch;
    for (let x = 0; x <= this.width; x += 20) {
      const y = this.floorAt(x);
      max = Math.max(max, y);
      if (!gap || x <= gap.at || x >= gap.at + gap.by) shade = Math.max(shade, y);
    }
    // The inserted trench is left out so the rest of the zone keeps its shading.
    this.floorMax = shade;
    for (const b of this.caveBlobs) max = Math.max(max, b.y + b.r);
    if (this.abyss) max = Math.max(max, this.abyss.to + 400);
    this.maxFloor = max;

    this.buildDeco(layout);
    if (this.def.portalStone) this.stone = { x: this.def.portalStone.x, y: this.floorAt(this.def.portalStone.x) - 15 };
    this.placeTrash();
    for (let i = 0; i < this.def.items; i++) {
      const it = this.blankItem();
      it.cave = FLOOR_SLOT + i;
      this.placeItem(it);
      this.items.push(it);
    }
    let extra = this.def.items;
    for (const { kind, count } of this.def.floorLoot ?? []) {
      for (let i = 0; i < count; i++, extra++) {
        const it = this.blankItem();
        it.cave = FLOOR_SLOT + extra;
        this.placeItem(it, kind);
        this.items.push(it);
        if (kind === 'chest' && it.alive) this.coinBeside(it, WRECK_COIN_SLOT + 200 + extra, false, taken);
      }
    }
    for (const it of this.items) if (it.trash !== undefined && cleared.includes(it.trash)) it.alive = false;
    for (const it of this.items) if (it.cave !== undefined && it.cave >= FLOOR_SLOT && (taken.includes(it.cave) || (it.cave < CAVE_COIN_SLOT && this.scarceCoin(it.kind, it.cave)))) it.alive = false;
    this.placeCaveLoot(taken);
    if (this.def.caveIdol) this.placeCaveIdol(mulberry32((lootSeed ^ (index * 15485863)) >>> 0), taken);
    if (this.def.valleyLoot) this.placeValleyLoot(mulberry32((lootSeed ^ (index * 32452843)) >>> 0), taken);
    this.def.wrecks.forEach((w, i) => {
      this.wreckFx.push(createWreckFx(w.kind));
      const kinds: ItemKind[] =
        w.kind === 'sloop' ? [this.lootRng() < 0.5 ? 'wheel' : 'anchor', 'coin']
        : w.kind === 'galleon' ? ['wheel', 'anchor', 'chest']
        : [];
      const reach = w.kind === 'galleon' ? 280 : w.kind === 'sloop' ? 120 : 0;
      const stern = w.kind === 'galleon' ? -250 : -110;
      const rest: ItemKind[] = kinds.filter((k) => k !== 'wheel');
      const order = rest.map((_, j) => j).sort(() => this.lootRng() - 0.5);
      kinds.forEach((kind, j) => {
        const n = rest.indexOf(kind);
        const cell = (reach * 2) / rest.length;
        const base = w.kind === 'galleon' ? 340 : w.kind === 'sloop' ? 138 : 0;
        const dx =
          kind === 'wheel' ? stern - base + rand(this.lootRng, -25, 25)
          : rest.length > 1 ? -reach + (order[n] + 0.15 + this.lootRng() * 0.7) * cell
          : 0;
        const it = this.blankItem();
        it.kind = kind;
        it.wreck = i;
        it.cave = CHEST_SLOT + i * 8 + j;
        this.placeChest(it, dx);
        it.alive = !taken.includes(it.cave);
        this.items.push(it);
        if (kind === 'chest') this.coinBeside(it, WRECK_COIN_SLOT + i * 8 + j, false, taken);
      });
    });
    for (const spec of this.def.creatures) {
      for (let i = 0, n = spec.upTo ? Math.floor(this.rng() * (spec.count + 1)) : spec.count; i < n; i++) this.spawn(spec, i === 0 && spec.kind === 'bigfin' && this.def.rig ? this.def.rig.x + RIG_RISER : undefined);
    }
    this.spawnLeviathan();
    if (this.def.fishFriends) this.spawnFriends();
    if (this.def.crabPocket) this.spawnCrabPocket(this.def.crabPocket);
    if (this.def.caveCrabs) this.spawnCaveCrabs(this.def.caveCrabs);
    if (salvage?.zone === index) this.placeSalvage(salvage);
    if (this.def.catalog) this.buildCatalog();
  }

  /** Lays a wreck's lost cargo out on the floor, replacing any earlier pile. */
  placeSalvage(s: Salvage) {
    for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i].salvage) this.items.splice(i, 1);
    let n = 0;
    for (const k of ITEM_KINDS) n += s.cargo[k] ?? 0;
    let i = 0;
    for (const k of ITEM_KINDS) {
      for (let c = s.cargo[k] ?? 0; c > 0; c--, i++) {
        const it = this.blankItem();
        it.kind = k;
        it.salvage = true;
        it.x = s.x + (i - (n - 1) / 2) * Math.min(40, 240 / n);
        it.y = s.y - ITEMS[k].size * 0.45;
        this.items.push(it);
      }
    }
  }

  /** Puts the sleeping leviathan in its lair, fully formed with its body stretched out to the west and its lights off, if the zone has one. */
  spawnLeviathan() {
    if (!this.abyss) return;
    const { x, y } = this.abyss.lair;
    this.creatures.push({
      kind: 'leviathan',
      x,
      y,
      vx: 0,
      vy: 0,
      facing: 1,
      heading: 1,
      angle: 0,
      homeY: y,
      minY: 0,
      maxY: 1e9,
      speed: 0,
      state: 'rest',
      dying: 0,
      timer: 0,
      phase: 0,
      tint: 0.5,
      nextDive: 0,
      plan: null,
      trail: Array.from({ length: MONSTER_TRAIL }, (_, k) => ({ x: x - k * 16, y })),
      glow: 0,
    });
  }

  /** The farthest east the ship sails: the shore where the zone has land, else its edge. */
  get shipEast() {
    const land = this.def.land;
    return land ? land.from + 200 : this.width - SHIP_MARGIN;
  }

  /** The shoreline x where the sub meets the land, or the zone's edge. */
  get subEast() {
    const land = this.def.land;
    if (!land) return this.width - 60;
    this.subEastX ??= (() => {
      let x = land.from;
      while (x < this.width - 60 && this.floorAt(x + SUB_NOSE) > SUB_SHORE_DEPTH) x += 10;
      return x;
    })();
    return this.subEastX;
  }
  private subEastX?: number;

  floorAt(x: number): number {
    let y = this.terrainAt(x);
    for (const sh of this.def.shafts ?? []) {
      const ramp = 50;
      const u = clamp((sh.width / 2 + ramp - Math.abs(x - sh.x)) / ramp, 0, 1);
      const bottom = sh.depth * PX_PER_M + Math.sin(x * 0.05) * 6;
      if (u > 0 && bottom > y) y += (bottom - y) * u * u * (3 - 2 * u);
    }
    for (const v of this.def.vents ?? []) {
      const u = clamp(1 - Math.abs(x - v.x) / v.half, 0, 1);
      y -= v.height * u * u * (3 - 2 * u);
    }
    for (const { hill } of this.def.caves ?? []) {
      const u = clamp((hill.half + hill.ramp - Math.abs(x - hill.x)) / hill.ramp, 0, 1);
      y -= hill.height * PX_PER_M * u * u * (3 - 2 * u);
    }
    if (y <= MIN_FLOOR + FLOOR_SOFTNESS * 20) y = MIN_FLOOR + FLOOR_SOFTNESS * Math.log(1 + Math.exp((y - MIN_FLOOR) / FLOOR_SOFTNESS));
    const land = this.def.land;
    if (land && x > land.from) {
      const u = clamp((x - land.from) / (this.width - land.from), 0, 1);
      y += (-land.height - y) * u * u * (3 - 2 * u);
    }
    return y;
  }

  /** Height of the abyss ceiling at x: a smooth, bumpy line like the sea floor. */
  abyssTop(x: number): number {
    const [a, b, c] = this.shape;
    return this.abyss!.from + Math.sin(x * 0.0037 + a) * 55 + Math.sin(x * 0.0101 + b) * 30 + Math.sin(x * 0.027 + c) * 12;
  }

  /** Height of the cavern's bumpy floor at x, with hills that rise and fall around the abyss's depth. */
  abyssBottom(x: number): number {
    const [a, b, c] = this.shape;
    return this.abyss!.to + Math.sin(x * 0.0021 + a) * 180 + Math.sin(x * 0.0057 + b) * 110 + Math.sin(x * 0.0143 + c) * 40;
  }

  /** The cavern's outline from x0 to x1: along the ceiling, then back along the floor, each pushed outward by `extra`. */
  abyssOutline(x0: number, x1: number, step: number, extra = 0): [number, number][] {
    const pts: [number, number][] = [];
    for (let x = x0; x <= x1; x += step) pts.push([x, this.abyssTop(x) - extra]);
    for (let x = Math.floor(x1 / step) * step; x >= x0; x -= step) pts.push([x, this.abyssBottom(x) + extra]);
    return pts;
  }

  private nav: { cols: number; rows: number; open: Int8Array; dist: Int32Array; goal: number } | null = null;

  private navOpen(i: number): boolean {
    const n = this.nav!;
    if (n.open[i] === 0) {
      const x = ((i % n.cols) + 0.5) * NAV_CELL;
      const y = (Math.floor(i / n.cols) + 0.5) * NAV_CELL;
      const free = (dx: number, dy: number) => !this.caveSolid(x + dx, y + dy);
      n.open[i] = free(0, 0) && free(NAV_CLEAR, 0) && free(-NAV_CLEAR, 0) && free(0, NAV_CLEAR) && free(0, -NAV_CLEAR) ? 1 : 2;
    }
    return n.open[i] === 1;
  }

  private navCell(x: number, y: number): number {
    const n = this.nav!;
    return clamp(Math.floor(y / NAV_CELL), 0, n.rows - 1) * n.cols + clamp(Math.floor(x / NAV_CELL), 0, n.cols - 1);
  }

  /** The nearest open cell to a point, searching outward a few rings, or -1. */
  private navNear(x: number, y: number): number {
    const n = this.nav!;
    const c0 = this.navCell(x, y);
    const cx = c0 % n.cols;
    const cy = Math.floor(c0 / n.cols);
    for (let ring = 0; ring <= 4; ring++) {
      for (let dy = -ring; dy <= ring; dy++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
          const px = cx + dx;
          const py = cy + dy;
          if (px < 0 || py < 0 || px >= n.cols || py >= n.rows) continue;
          if (this.navOpen(py * n.cols + px)) return py * n.cols + px;
        }
      }
    }
    return -1;
  }

  /**
   * The next stop on the open route from (fx, fy) toward (tx, ty), a few cells ahead so the path is smooth, or null when no route exists.
   * Routes are found over a coarse grid of cells the leviathan fits through, and recomputed when the goal moves to another cell.
   */
  routeStep(fx: number, fy: number, tx: number, ty: number, ahead = 3): { x: number; y: number } | null {
    this.nav ??= (() => {
      const cols = Math.ceil(this.width / NAV_CELL);
      const rows = Math.ceil(this.maxFloor / NAV_CELL) + 1;
      return { cols, rows, open: new Int8Array(cols * rows), dist: new Int32Array(cols * rows), goal: -1 };
    })();
    const n = this.nav;
    const goal = this.navNear(tx, ty);
    if (goal < 0) return null;
    if (goal !== n.goal) {
      n.goal = goal;
      n.dist.fill(-1);
      n.dist[goal] = 0;
      const queue = [goal];
      for (let head = 0; head < queue.length; head++) {
        const i = queue[head];
        const cx = i % n.cols;
        const cy = Math.floor(i / n.cols);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const px = cx + dx;
          const py = cy + dy;
          if (px < 0 || py < 0 || px >= n.cols || py >= n.rows) continue;
          const j = py * n.cols + px;
          if (n.dist[j] >= 0 || !this.navOpen(j)) continue;
          n.dist[j] = n.dist[i] + 1;
          queue.push(j);
        }
      }
    }
    let at = this.navNear(fx, fy);
    if (at < 0 || n.dist[at] < 0) return null;
    for (let step = 0; step < ahead && n.dist[at] > 0; step++) {
      const cx = at % n.cols;
      const cy = Math.floor(at / n.cols);
      let best = at;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const px = cx + dx;
        const py = cy + dy;
        if (px < 0 || py < 0 || px >= n.cols || py >= n.rows) continue;
        const j = py * n.cols + px;
        if (n.dist[j] >= 0 && n.dist[j] < n.dist[best]) best = j;
      }
      at = best;
    }
    return { x: ((at % n.cols) + 0.5) * NAV_CELL, y: (Math.floor(at / n.cols) + 0.5) * NAV_CELL };
  }

  /** True when no rock lies on the straight line between two points. */
  clearLine(x0: number, y0: number, x1: number, y1: number): boolean {
    const len = Math.hypot(x1 - x0, y1 - y0);
    for (let d = 0; d < len; d += 60) {
      const u = d / len;
      if (this.caveSolid(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)) return false;
    }
    return true;
  }

  private mouthMemo = new Map<number, boolean>();

  /** True when something resting at (x, y) sits on the sea floor line right where a tunnel breaks through it, over the hole instead of on rock. */
  /** `caveSolid` for points within `reach` px of (x, y), checking only the rock cut nearby. */
  solidNear(x: number, y: number, reach: number) {
    const near = this.caveBlobs.filter((b) => Math.abs(b.x - x) < b.r + reach && Math.abs(b.y - y) < b.r + reach);
    return (px: number, py: number) => {
      if (this.iceSolid(px, py)) return true;
      if (py <= this.floorAt(px)) return false;
      if (!this.inCave(px)) return true;
      if (this.abyss && py > this.abyssTop(px) && py <= this.abyssBottom(px)) return false;
      return !near.some((b) => (px - b.x) ** 2 + (py - b.y) ** 2 < b.r * b.r);
    };
  }

  atMouth(x: number, y: number): boolean {
    const key = Math.round(x) * 100003 + Math.round(y);
    let hit = this.mouthMemo.get(key);
    if (hit === undefined) {
      const floor = this.floorAt(x);
      hit = this.inCave(x) && Math.abs(y - floor) < 45 && !this.caveSolid(x, floor + 10);
      this.mouthMemo.set(key, hit);
    }
    return hit;
  }

  /** How far around the sub a hidden cave currently shows; grows when the sub is in the cave and shrinks when it leaves. */
  private reveal = 0;
  private revealAt = { x: 0, y: 0 };

  trackReveal(subX: number, subY: number, dt: number) {
    const inside = !!this.def.caves?.some((c) => c.hidden && subX >= c.x0 && subX <= c.x1) && this.caveBlobs.some((b) => Math.hypot(subX - b.x, subY - b.y) < b.r);
    const step = CAVE_REVEAL_SPEED * dt;
    this.reveal = clamp(this.reveal + (inside ? step : -step), 0, CAVE_REVEAL);
    if (this.reveal > 0) this.revealAt = { x: subX, y: subY };
  }

  /** False for rock cut by a hidden cave that the sub is not in, except right at the mouth. */
  caveShown(x: number, y: number): boolean {
    const cave = this.def.caves?.find((c) => c.hidden && x >= c.x0 && x <= c.x1);
    if (!cave || y <= this.floorAt(x) + 30) return true;
    const [mx, mm] = cave.passages[0].pts[0];
    if (Math.hypot(x - mx, y - mm * PX_PER_M) < CAVE_MOUTH_REACH) return true;
    return Math.hypot(x - this.revealAt.x, y - this.revealAt.y) < this.reveal;
  }

  /** True when x is inside the headland where collision follows the tunnels. */
  inCave(x: number): boolean {
    return !!this.def.caves?.some((c) => x >= c.x0 && x <= c.x1);
  }

  /** Rock: below the sea floor and outside every tunnel. */
  caveSolid(x: number, y: number): boolean {
    if (this.iceSolid(x, y)) return true;
    if (y <= this.floorAt(x)) return false;
    if (!this.inCave(x)) return true;
    if (this.abyss && y > this.abyssTop(x) && y <= this.abyssBottom(x)) return false;
    for (const b of this.caveBlobs) {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy < b.r * b.r) return false;
    }
    return true;
  }

  /** Ice shelf: solid inside its rounded outline below the waterline, except in its tunnels. */
  iceSolid(x: number, y: number): boolean {
    const shelf = this.def.polar?.shelf;
    if (y < 0 || !shelf || !shelfContains(shelf, x, y)) return false;
    for (const b of this.caveBlobs) {
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy < b.r * b.r) return false;
    }
    return true;
  }

  /** True when a body centered at (x, y), halfWidth wide, overlaps the ice shelf. */
  iceHit(x: number, y: number, halfWidth: number, above = 24, below = 24): boolean {
    if (!this.def.polar?.shelf) return false;
    for (const dx of [-0.85, -0.45, 0, 0.45, 0.85]) {
      for (const dy of [-above, 0, below]) {
        if (Math.abs(dx) > 0.7 && dy !== 0) continue;
        if (this.iceSolid(x + dx * halfWidth, y + dy)) return true;
      }
    }
    return false;
  }

  /** True when a body centered at (x, y), halfWidth wide, overlaps rock. */
  caveHit(x: number, y: number, halfWidth: number, above = 24, below = 24): boolean {
    for (const dx of [-0.85, -0.45, 0, 0.45, 0.85]) {
      for (const dy of [-above, 0, below]) {
        if (Math.abs(dx) > 0.7 && dy !== 0) continue;
        if (this.caveSolid(x + dx * halfWidth, y + dy)) return true;
      }
    }
    return false;
  }

  /** Copies the passages with each point nudged a random amount, points sharing an x moving together so junctions and rooms stay joined; entrances stay put. */
  private shiftPassages() {
    const salt = this.rng() * 1000;
    const kick = (x: number, k: number) => Math.sin(x * 12.9898 + salt * k) * 43758.5453 % 1;
    for (const c of this.def.caves ?? []) {
      const pinned = c.abyss ? null : c.passages[0].pts[0][0];
      const a = c.airPocket;
      if (a) {
        const dx = c.fixed ? 0 : Math.round(kick(a.x, 1) * CAVE_SHIFT_X);
        const dm = c.fixed ? 0 : Math.round(kick(a.x, 2) * CAVE_SHIFT_M);
        this.pockets.push({ x: a.x + dx, from: a.from + dm, at: a.at + dm, level: (a.level + dm) * PX_PER_M, r: a.r });
      }
      for (const p of c.passages) {
        this.passages.push(c.abyss || c.fixed ? p : {
          ...p,
          pts: p.pts.map(([x, m]) => {
            if (x === pinned) return [x, m] as [number, number];
            return [Math.round(x + kick(x, 1) * CAVE_SHIFT_X), m >= 100 ? Math.round(m + kick(x, 2) * CAVE_SHIFT_M) : m] as [number, number];
          }),
        });
      }
    }
  }

  /** Turns the cave's passages into overlapping blobs with smoothed bends and a wavering rock wall. */
  private buildCave() {
    const sharpTurns = { n: 0 };
    this.shiftPassages();
    const joints = new Set(this.passages.flatMap((p) => [p.pts[0], p.pts[p.pts.length - 1]]).map(([x, m]) => `${x},${m * PX_PER_M}`));
    const carve = (p: CavePassage, n: number) => {
      const seed = n * 1.7;
      const pts = p.pts.map(([x, m]) => [x, m * PX_PER_M] as [number, number]);
      if (pts.length === 1 && p.hole) {
        const [x, y] = pts[0];
        const w = (p.r - p.hole) / 2;
        const mid = p.hole + w;
        const n = Math.ceil((Math.PI * 2 * mid) / (w * 0.5));
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          const v = wobble(k * 90, seed);
          this.caveBlobs.push({ x: x + Math.cos(a) * mid, y: y + Math.sin(a) * mid, r: w * (1 + 0.06 * v) });
        }
        return;
      }
      if (pts.length === 1) {
        const [x, y] = pts[0];
        this.caveBlobs.push({ x, y, r: p.r });
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2 + seed;
          const w = wobble(k * 90, seed);
          this.caveBlobs.push({ x: x + Math.cos(a) * p.r * (0.25 + 0.08 * w), y: y + Math.sin(a) * p.r * (0.25 + 0.08 * w), r: p.r * (0.82 + 0.1 * w) });
        }
        return;
      }
      const r = p.r * TUNNEL_WIDEN;
      const path = smoothBends(pts, sharpTurns, joints);
      let dist = 0;
      let next = 0;
      for (let i = 0; i < path.length - 1; i++) {
        const [ax, ay] = path[i];
        const [bx, by] = path[i + 1];
        const len = Math.hypot(bx - ax, by - ay);
        for (; next <= dist + len; next += BLOB_SPACING) {
          const u = len ? (next - dist) / len : 0;
          this.caveBlobs.push({ x: ax + (bx - ax) * u, y: ay + (by - ay) * u, r: p.flat ? r : Math.max(MIN_TUNNEL_R, r * (1 + 0.17 * wobble(next, seed))) });
        }
        dist += len;
      }
      const [lx, ly] = path[path.length - 1];
      this.caveBlobs.push({ x: lx, y: ly, r });
    };
    this.passages.forEach(carve);
    const start = this.caveBlobs.length;
    this.pockets.forEach((p, i) => {
      const n = this.passages.length + i * 2;
      carve({ pts: [[p.x, p.from], [p.x, p.at]], r: p.r * 0.85 }, n);
      carve({ pts: [[p.x, p.at]], r: p.r }, n + 1);
    });
    this.pocketBlobs = this.caveBlobs.splice(start);
  }

  private buildFormations() {
    this.passages.forEach((p, i) => {
      if (!p.formations || p.pts.length !== 1) return;
      const g = mulberry32(this.index * 9173 + i * 131 + 5);
      const [cx, cm] = p.pts[0];
      const cy = cm * PX_PER_M;
      p.formations.forEach((count, k) => {
        const up = k === 1;
        const dir = up ? 1 : -1;
        for (let n = 0; n < count; n++) {
          for (let tries = 0; tries < 20; tries++) {
            const x = cx + rand(g, -0.8, 0.8) * p.r;
            if (this.caveSolid(x, cy) || this.formations.some((f) => f.up === up && Math.abs(f.x - x) < 90)) continue;
            let y = cy;
            while (Math.abs(y - cy) < p.r * 1.3 && !this.caveSolid(x, y + dir * 4)) y += dir * 4;
            if (!this.caveSolid(x, y + dir * 4)) continue;
            const w = rand(g, 16, 28);
            const flat = (dx: number) => {
              let sy = cy;
              while (Math.abs(sy - cy) < p.r * 1.3 && !this.caveSolid(x + dx, sy + dir * 4)) sy += dir * 4;
              return this.caveSolid(x + dx, sy + dir * 4) ? sy : Infinity;
            };
            if (Math.abs(flat(-w) - y) > 14 || Math.abs(flat(w) - y) > 14) continue;
            this.formations.push({ x, y, len: rand(g, 40, 100), w, lean: rand(g, -8, 8), up });
            break;
          }
        }
      });
    });
  }

  /** Settled by the loot seed and slot alone, so it leaves every other find where it was. */
  private scarceCoin(kind: ItemKind, slot: number) {
    return kind === 'coin' && mulberry32((this.lootSeed ^ ((slot + 1) * 2654435761)) >>> 0)() >= COIN_KEEP;
  }

  private placeCaveLoot(taken: number[]) {
    const r = this.lootRng;
    let slot = 0;
    for (const p of [...this.passages.filter((q) => !q.late), ...this.passages.filter((q) => q.late)]) {
      if (!p.loot) continue;
      const low = p.pts.reduce((a, b) => (b[1] > a[1] ? b : a));
      for (let i = 0; i < p.loot; i++) {
        const it = this.blankItem();
        it.cave = slot++;
        const deep = low[1] > COIN_CAVE_LIMIT;
        let kind = p.kinds?.[i] ?? this.pickKind(Math.min(low[1], 890), true, true, deep);
        if (deep && kind === 'coin') kind = this.pickKind(Math.min(low[1], 890), true, true, true);
        if (!kind) continue;
        const width = p.pts.length === 1 ? p.r : p.r * TUNNEL_WIDEN;
        const reach = width * (p.pts.length === 1 ? 0.6 : 0.3);
        const cy = low[1] * PX_PER_M;
        let x = 0;
        let y = cy;
        let landed = false;
        for (let tries = 0; tries < 60 && !landed; tries++) {
          x = low[0] + rand(r, -reach, reach);
          y = cy;
          while (y < cy + width * 2.2 && !this.caveSolid(x, y + 4)) y += 4;
          landed = !this.caveSolid(x, cy) && this.caveSolid(x, y + 4);
        }
        if (!landed) continue;
        it.kind = kind;
        it.x = x;
        it.y = y - ITEMS[kind].size * 0.45;
        it.alive = !taken.includes(it.cave) && (!!p.kinds || !this.scarceCoin(kind, it.cave));
        this.items.push(it);
        if (kind === 'chest') this.coinBeside(it, CAVE_COIN_SLOT + it.cave, true, taken);
      }
    }
  }

  private placeValleyLoot(r: Rng, taken: number[]) {
    const v = this.def.valleyLoot!;
    r();
    if (r() >= v.chance) return;
    const kind = v.kinds[Math.floor(r() * v.kinds.length)];
    const x = v.x + rand(r, -150, 150);
    const it = this.blankItem();
    it.kind = kind;
    it.x = x;
    it.y = this.floorAt(x) - ITEMS[kind].size * 0.45;
    it.cave = VALLEY_SLOT;
    it.alive = !taken.includes(it.cave);
    this.items.push(it);
  }

  private placeCaveIdol(r: Rng, taken: number[]) {
    r();
    if (r() >= CAVE_IDOL_CHANCE) return;
    const chambers = this.passages.filter((p) => p.pts.length === 1 && !p.hole);
    while (chambers.length) {
      const [p] = chambers.splice(Math.floor(r() * chambers.length), 1);
      const cy = p.pts[0][1] * PX_PER_M;
      for (let tries = 0; tries < 30; tries++) {
        const x = p.pts[0][0] + rand(r, -0.6, 0.6) * p.r;
        if (this.caveSolid(x, cy)) continue;
        let y = cy;
        while (y < cy + p.r * 2.2 && !this.caveSolid(x, y + 4)) y += 4;
        if (!this.caveSolid(x, y + 4) || this.items.some((o) => Math.hypot(o.x - x, o.y - y) < 70)) continue;
        const it = this.blankItem();
        it.kind = 'idol';
        it.x = x;
        it.y = y - ITEMS.idol.size * 0.45;
        it.cave = CAVE_IDOL_SLOT;
        it.alive = !taken.includes(it.cave);
        this.items.push(it);
        return;
      }
    }
  }

  /** Half of all chests get a coin pile resting beside them. */
  private coinBeside(chest: ItemInst, slot: number, cave: boolean, taken: number[]) {
    const r = this.coinRng;
    if (r() < 0.5) return;
    const x = chest.x + (r() < 0.5 ? 1 : -1) * (30 + r() * 16);
    let y: number;
    if (cave) {
      if (this.caveSolid(x, chest.y)) return;
      y = chest.y;
      while (y < chest.y + 120 && !this.caveSolid(x, y + 4)) y += 4;
      if (!this.caveSolid(x, y + 4)) return;
    } else y = this.floorAt(x);
    const it = this.blankItem();
    it.kind = 'coin';
    it.x = x;
    it.y = y - ITEMS.coin.size * 0.45;
    it.cave = slot;
    it.alive = !taken.includes(slot);
    this.items.push(it);
  }

  private terrainAt(x: number): number {
    const f = this.def.floor;
    const n = f.length - 1;
    const [a, b, c] = this.shape;
    const rugged = this.def.rugged ?? 0;
    const xw = rugged ? x + (Math.sin(x * 0.0083 + b) * 40 + Math.sin(x * 0.03 + c) * 14 + Math.sin(x * 0.08 + a) * 4) * rugged : x;
    const t = clamp(xw / this.width, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(t));
    const u = t - i;
    const s = u * u * (3 - 2 * u);
    const m = f[i] + (f[i + 1] - f[i]) * s;
    return m * PX_PER_M + (Math.sin(x * 0.0041 + a) * 28 + Math.sin(x * 0.0113 + b) * 12 + Math.sin(x * 0.029 + c) * 5) * (this.def.calm ?? 1);
  }

  /** Highest ground point within half a body width of x, so wide bodies stop at walls. */
  clearFloorAt(x: number, halfWidth: number): number {
    let y = Infinity;
    for (let i = -3; i <= 3; i++) y = Math.min(y, this.floorAt(x + (i / 3) * halfWidth));
    return y;
  }

  /** Unit vector pointing out of the rock at (x, y), found by sampling around it; `fallback` is used when no open side is found. */
  surfaceNormal(x: number, y: number, fallback: [number, number]): [number, number] {
    let nx = 0;
    let ny = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      if (!this.caveSolid(x + cx * 18, y + cy * 18)) {
        nx += cx;
        ny += cy;
      }
    }
    const m = Math.hypot(nx, ny);
    return m < 0.5 ? fallback : [nx / m, ny / m];
  }

  /** True when moving from x0 to x1 means an animal climbing ground steeper than 45° at height y. */
  blocked(x0: number, x1: number, y: number, halfWidth: number, margin: number): boolean {
    const to = this.clearFloorAt(x1, halfWidth) - margin;
    if (y <= to) return false;
    return this.clearFloorAt(x0, halfWidth) - margin - to > Math.abs(x1 - x0) + 1;
  }

  /** Speed factor for moving from x0 to x1 along the ground at height y; 0 means it is too steep. */
  floorPace(x0: number, x1: number, y: number, halfWidth: number, margin: number): number {
    if (y <= this.clearFloorAt(x1, halfWidth) - margin) return 1;
    const ahead = x0 + Math.sign(x1 - x0) * CLIMB_PROBE;
    return climbPace(this.clearFloorAt(x0, halfWidth) - this.clearFloorAt(ahead, halfWidth));
  }

  /** Ridge height of a background layer at layer coordinate c (not world x; see BACK_LAYERS). */
  layerFloorAt(c: number, layer: number): number {
    const l = BACK_LAYERS[layer];
    return this.terrainAt(c + l.offset) - l.lift + Math.sin(c * 0.002 * (1 + layer * 0.4) + this.shape[3] + layer * 2) * l.amp;
  }

  private coralNear(x: number, gap: number) {
    return this.deco.some((d) => d.kind === 'coral' && Math.abs(d.x - x) < gap);
  }

  /** Coral only stands on an even stretch of floor, never on a corner or a steep face. */
  private coralGround(x: number) {
    const a = this.floorSlope(x - 90);
    const b = this.floorSlope(x);
    const c = this.floorSlope(x + 90);
    return Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) < 0.35 && Math.max(Math.abs(a - b), Math.abs(b - c)) < 0.12;
  }

  /** Rise of the sea floor per px sideways at x, limited so planks never lean past a steep face. */
  private floorSlope(x: number) {
    return clamp((this.floorAt(x + 30) - this.floorAt(x - 30)) / 60, -0.8, 0.8);
  }

  /** A random x in the zone's layout, `margin` px in from its ends. */
  private layoutX(r: Rng, margin: number) {
    let x = rand(r, margin, this.layoutWidth - margin);
    const s = this.def.stretch;
    if (s && x > s.at) x += s.by;
    if (this.def.land && x > this.subEast - SHORE_LOOT_GAP) x = this.subEast - SHORE_LOOT_GAP - (Math.abs(x - this.subEast) % 1500);
    return x;
  }

  private buildDeco(r: Rng) {
    const scaled = (n: number) => Math.round(n * SCENERY_DENSITY);
    const add = (kind: Deco['kind'], count: number, maxDepth: number) => {
      for (let i = 0; i < scaled(count); i++) {
        const x = this.layoutX(r, 100);
        const y = this.floorAt(x);
        if (y / PX_PER_M > maxDepth) continue;
        if (kind === 'coral' && this.coralNear(x, CORAL_SPACING)) continue;
        this.deco.push({ kind, x, y, size: rand(r, 0.7, 1.4), phase: r() * 10, tint: r(), push: kind === 'coral' ? this.floorSlope(x) : 0, pushV: 0 });
      }
    };
    this.def.vents?.forEach((v, i) => {
      const g = mulberry32(this.index * 7001 + i * 223 + 29);
      const spots = [{ x: v.x, size: rand(g, 1.3, 1.5) }];
      for (let j = 1; j <= v.flanks; j++) for (const side of [-1, 1]) spots.push({ x: v.x + side * v.half * (0.3 + 0.28 * (j - 1) + rand(g, -0.04, 0.04)) * (j === 1 ? 1 : 1.2), size: rand(g, 0.8, 1.1) });
      for (const s of spots) this.deco.push({ kind: 'vent', x: s.x, y: this.floorAt(s.x), size: s.size, phase: 0, tint: g(), push: 0, pushV: 0 });
    });
    add('rock', this.def.rocks, Infinity);
    add('kelp', this.def.kelp, 260);
    add('coral', this.def.coral ?? 0, 170);
    this.def.meadows?.forEach((m, i) => {
      const g = mulberry32(this.index * 4001 + i * 131 + 77);
      const step = (m.x1 - m.x0) / m.kelp;
      for (let j = 0; j < m.kelp; j++) {
        const x = m.x0 + (j + 0.5) * step + rand(g, -step * 0.35, step * 0.35);
        this.deco.push({ kind: 'kelp', x, y: this.floorAt(x), size: rand(g, 0.7, 1.4), phase: g() * 10, tint: g(), push: 0, pushV: 0 });
      }
    });
    this.def.forests?.forEach((f, i) => {
      const g = mulberry32(this.index * 5003 + i * 197 + 41);
      const n = scaled(f.count);
      const step = (f.x1 - f.x0) / n;
      for (let j = 0; j < n; j++) {
        const x = f.x0 + (j + 0.5) * step + rand(g, -step * 0.45, step * 0.45);
        const giant = g() < (f.giant ?? 0.7);
        const size = giant ? GIANT_KELP_SIZES[Math.floor(g() * GIANT_KELP_SIZES.length)] : rand(g, 0.5, 1.4);
        this.deco.push({ kind: giant ? 'giantkelp' : 'kelp', x, y: this.floorAt(x), size, phase: g() * 10, tint: g(), push: 0, pushV: 0 });
      }
    });
    this.def.beds?.forEach((b, i) => {
      const g = mulberry32(this.index * 6007 + i * 211 + 13);
      const put = (kind: Deco['kind'], count = 0) => {
        for (let j = 0; j < scaled(count); j++) {
          const x = rand(g, b.x0, b.x1);
          if (kind === 'coral' && (this.coralNear(x, CORAL_SPACING) || !this.coralGround(x))) continue;
          if (kind === 'starfish' && Math.abs(this.floorSlope(x)) > STARFISH_SLOPE) continue;
          this.deco.push({ kind, x, y: this.floorAt(x), size: rand(g, 0.7, 1.4), phase: g() * 10, tint: g(), push: kind === 'coral' || kind === 'starfish' ? this.floorSlope(x) : 0, pushV: 0 });
        }
      };
      put('rock', b.rocks);
      put('coral', b.coral);
      put('kelp', b.kelp);
      put('starfish', b.starfish);
    });
    this.layStarfish();
    for (let i = this.deco.length - 1; i >= 0; i--) {
      const d = this.deco[i];
      if ((d.kind === 'kelp' || d.kind === 'giantkelp' || d.kind === 'coral') && d.y / PX_PER_M > PLANT_DEPTH) this.deco.splice(i, 1);
    }
    if (this.abyss) {
      const { x, y } = this.abyss.relic;
      let ground = y;
      while (!this.caveSolid(x, ground + 4)) ground += 4;
      this.deco.push({ kind: 'lungsub', x, y: ground, size: 1, phase: 0, tint: 0.5, push: 0, pushV: 0 });
    }
    const pickBone = (): BoneKind => {
      let roll = r();
      for (const k of BONE_KINDS) {
        roll -= BONE_WEIGHTS[k];
        if (roll <= 0) return k;
      }
      return 'bone';
    };
    const lay = (x: number, ground: (v: number) => number) => {
      const slope = Math.atan2(ground(x + 40) - ground(x - 40), 80);
      this.deco.push({ kind: pickBone(), x, y: ground(x), size: rand(r, 0.8, 1.3), phase: r() * 10, tint: r(), push: clamp(slope, -0.5, 0.5), pushV: 0 });
    };
    for (let i = 0; i < scaled(this.def.bones ?? 0); i++) lay(this.layoutX(r, 100), (v) => this.floorAt(v));

    const cavern = (v: number) => this.abyssBottom(v);
    for (let i = 0; i < scaled(this.abyss?.bones ?? 0); i++) {
      const x = this.layoutX(r, 100);
      if (this.caveSolid(x, cavern(x) + 12)) lay(x, cavern);
    }

    const tunnels = this.caveBlobs.filter((b) => !this.abyss || b.y + b.r < this.abyssTop(b.x) - 40);
    const floorBelow = (x: number, y: number) => {
      let g = y;
      while (g < y + 1900 && !this.caveSolid(x, g + 4)) g += 4;
      return g;
    };
    const noFloor = (g: number, b: { y: number; r: number }) => g >= b.y + Math.max(900, b.r + 80);
    const caveBones = scaled(this.def.caves?.reduce((n, c) => n + (c.bones ?? 0), 0) ?? 0);
    for (let i = 0, placed = 0; placed < caveBones && i < caveBones * 12 && tunnels.length; i++) {
      const b = tunnels[Math.floor(r() * tunnels.length)];
      const x = b.x + rand(r, -b.r * 0.5, b.r * 0.5);
      if (this.caveSolid(x, b.y)) continue;
      const g = floorBelow(x, b.y);
      if (noFloor(g, b)) continue;
      lay(x, (v) => floorBelow(v, g - 30));
      placed++;
    }
    const WOOD: Record<string, [number, number, number]> = { sloop: [3, -212, 212], galleon: [5, -420, 420], containers: [4, -330, 300], freighter: [6, 0, 2800], titanic: [8, -900, 900] };
    for (const w of this.def.wrecks) {
      const [n, from, to] = WOOD[w.kind];
      const lootX = w.x + (w.kind === 'freighter' ? 1400 : w.kind === 'titanic' ? 0 : w.kind === 'containers' ? 200 : w.kind === 'galleon' ? 340 : 138);
      for (let i = 0; i < n; i++) {
        let x = w.x + rand(r, from, to);
        for (let tries = 0; tries < 30 && Math.abs(x - lootX) < 100; tries++) x = w.x + rand(r, from, to);
        const lean = r() < 0.4 ? (r() < 0.5 ? -1 : 1) * rand(r, 0.25, 0.55) : 0;
        this.deco.push({ kind: 'plank', x, y: this.floorAt(x), size: rand(r, 0.8, 1.4), phase: r() * 10, tint: r(), push: clamp(this.floorSlope(x) + lean, -0.9, 0.9), pushV: 0 });
      }
    }

    const dr = mulberry32(this.index * 6007 + 71);
    for (const d of this.def.debris ?? []) {
      for (let i = 0, placed = 0; placed < d.count && i < d.count * 20; i++) {
        const x = rand(dr, d.x0, d.x1);
        const slope = this.floorSlope(x);
        if (Math.abs(slope) > 0.35 || this.def.wrecks.some((w) => Math.abs(w.x - x) < WOOD[w.kind][2] * 0.6)) continue;
        const lean = dr() < 0.4 ? (dr() < 0.5 ? -1 : 1) * rand(dr, 0.25, 0.55) : 0;
        this.deco.push({ kind: 'plank', x, y: this.floorAt(x), size: rand(dr, 0.8, 1.4), phase: dr() * 10, tint: dr(), push: clamp(slope + lean, -0.9, 0.9), pushV: 0 });
        placed++;
      }
    }

    this.scatterBarrels(WOOD);

    const caveSum = (key: 'stones' | 'starfish') => scaled(this.def.caves?.reduce((n, c) => n + (c[key] ?? 0), 0) ?? 0);
    this.scatterCave(r, tunnels, floorBelow, noFloor, 'stone', caveSum('stones'), 0.5, 1.7);
    this.scatterCave(r, tunnels, floorBelow, noFloor, 'starfish', caveSum('starfish'), 0.5, 1.6);
  }

  /** Starfish on gentle open floor over the zone's layout, with a seed of their own so no other scenery moves. */
  private layStarfish() {
    const g = mulberry32(this.index * 9001 + 17);
    const n = Math.round((this.def.starfish ?? 0) * SCENERY_DENSITY);
    for (let placed = 0, tries = 0; placed < n && tries < n * 20; tries++) {
      const x = this.layoutX(g, 100);
      const slope = this.floorSlope(x);
      if (Math.abs(slope) > STARFISH_SLOPE) continue;
      this.deco.push({ kind: 'starfish', x, y: this.floorAt(x), size: rand(g, 0.7, 1.4), phase: g() * 10, tint: g(), push: slope, pushV: 0 });
      placed++;
    }
  }

  /** Lays each wreck's barrels on flat ground along it, apart from each other, with a seed of their own so no other scenery moves. */
  private scatterBarrels(span: Record<string, [number, number, number]>) {
    const r = mulberry32(this.index * 6007 + 53);
    for (const w of this.def.wrecks) {
      const [, from, to] = span[w.kind];
      const xs: number[] = [];
      for (let tries = 0; xs.length < (w.barrels ?? 0) && tries < 200; tries++) {
        const x = w.x + rand(r, from - 200, to + 200);
        const slope = this.floorSlope(x);
        if (Math.abs(slope) > 0.35 || xs.some((o) => Math.abs(o - x) < 180)) continue;
        this.deco.push({ kind: 'barrel', x, y: this.floorAt(x), size: rand(r, 0.8, 1.3), phase: 0, tint: r(), push: slope, pushV: 0 });
        xs.push(x);
      }
    }
  }

  /** Scatters decorations over the cave floors, `count` per cave that lists them. */
  private scatterCave(r: Rng, tunnels: { x: number; y: number; r: number }[], floorBelow: (x: number, y: number) => number, noFloor: (g: number, b: { y: number; r: number }) => boolean, kind: 'stone' | 'starfish', count: number, lo: number, hi: number) {
    for (let i = 0, placed = 0; placed < count && i < count * 12 && tunnels.length; i++) {
      const a = tunnels[Math.floor(r() * tunnels.length)];
      const c = tunnels[Math.floor(r() * tunnels.length)];
      const b = a.r >= c.r ? a : c;
      const x = b.x + rand(r, -b.r * 0.6, b.r * 0.6);
      if (this.caveSolid(x, b.y)) continue;
      const g = floorBelow(x, b.y);
      if (noFloor(g, b)) continue;
      const slope = Math.atan2(floorBelow(x + 40, g - 30) - floorBelow(x - 40, g - 30), 80);
      this.deco.push({ kind, x, y: floorBelow(x, g - 30), size: rand(r, lo, hi), phase: r() * 10, tint: r(), push: kind === 'starfish' ? clamp(slope, -0.5, 0.5) : 0, pushV: 0 });
      placed++;
    }
  }

  /** Lays the zone's junk at the same spots every time; cleared ones are removed after loot is placed so they don't shift it. */
  private placeTrash() {
    const r = mulberry32(this.index * 6007 + 31);
    const kinds = ITEM_KINDS.filter((k) => ITEMS[k].trash && !ITEMS[k].cargo);
    const xs: number[] = [];
    let meadowTires = 0;
    for (let i = 0; i < (this.def.trash ?? 0); i++) {
      for (let tries = 0; tries < 60; tries++) {
        const x = this.layoutX(r, 250);
        const floor = this.floorAt(x);
        if (Math.abs(this.floorAt(x + 20) - this.floorAt(x - 20)) > 20) continue;
        if (this.atMouth(x, floor)) continue;
        if (xs.some((o) => Math.abs(o - x) < TRASH_SPACING)) continue;
        let kind = kinds[Math.floor(r() * kinds.length)];
        if (kind === 'tire' && this.def.meadows?.some((m) => x >= m.x0 && x <= m.x1) && meadowTires++) {
          const others = kinds.filter((k) => k !== 'tire' && k !== 'bottle');
          kind = others[this.trashTotal % others.length];
        }
        const it = this.blankItem();
        it.kind = kind;
        it.x = x;
        this.dropTrash(it, floor, r);
        it.trash = this.trashTotal++;
        it.alive = true;
        this.items.push(it);
        xs.push(x);
        break;
      }
    }
    for (const w of this.def.wrecks) {
      const batches: { count: number; kind: (placed: number) => ItemKind }[] =
        w.kind === 'freighter'
          ? [
              { count: FREIGHTER_TRASH, kind: (n) => kinds[n % kinds.length] },
              { count: FREIGHTER_BOXES, kind: (n) => (n % 3 === 2 ? 'openbox' : 'box') },
            ]
          : w.kind === 'containers'
            ? [{ count: CONTAINER_BOXES, kind: (n) => (n % 3 === 2 ? 'openbox' : 'box') }]
            : [];
      for (const batch of batches) {
        for (let i = 0, placed = 0; placed < batch.count && i < batch.count * 40; i++) {
          const x = w.kind === 'freighter' ? w.x + rand(r, -250, 3050) : w.x + rand(r, -330, 300);
          const floor = this.floorAt(x);
          if (x < 150 || x > this.width - 150 || this.atMouth(x, floor) || xs.some((o) => Math.abs(o - x) < WRECK_TRASH_SPACING)) continue;
          const it = this.blankItem();
          it.kind = batch.kind(placed);
          it.x = x;
          this.dropTrash(it, floor, r);
          it.trash = this.trashTotal++;
          it.alive = true;
          this.items.push(it);
          xs.push(x);
          placed++;
        }
      }
    }
  }

  private dropTrash(it: ItemInst, floor: number, r: () => number) {
    if (it.kind === 'bottle' && floor / PX_PER_M > ITEMS.bottle.maxDepth) it.kind = 'boot';
    const rest = restY(it.kind, floor);
    if (it.kind === 'sack') {
      const lo = 60;
      it.y = rand(r, lo, Math.max(lo + 20, floor - 110));
      it.drift = { x: it.x, y: it.y, ax: rand(r, 45, 80), ay: rand(r, 25, 45), speed: rand(r, 0.3, 0.5) };
      return;
    }
    if (FLOATING_TRASH.includes(it.kind) && r() < 0.25) {
      it.y = rand(r, 120, floor - 80);
      it.sinking = true;
    } else it.y = rest;
  }

  /** Moves the plastic bags around their spots, never far and never into the floor. */
  driftTrash(t: number, dt: number) {
    for (const it of this.items) {
      const d = it.drift;
      if (!d || !it.alive) continue;
      it.spin = (it.spin ?? it.phase) + TRASH_SPIN * dt;
      it.x = d.x + Math.sin(t * d.speed + it.phase) * d.ax;
      it.y = Math.min(d.y + Math.sin(t * d.speed * 1.3 + it.phase * 1.7 + 1) * d.ay, this.floorAt(it.x) - 50);
    }
  }

  /** Lets floating junk drift down, landing on the floor. */
  sinkTrash(dt: number) {
    for (const it of this.items) {
      if (!it.sinking || !it.alive) continue;
      it.spin = (it.spin ?? it.phase) + TRASH_SPIN * dt;
      const rest = restY(it.kind, this.floorAt(it.x));
      it.y = Math.min(rest, it.y + TRASH_SINK_SPEED * dt);
      if (it.y >= rest) it.sinking = false;
    }
  }

  /** How many of the zone's trash spots are cleared right now. */
  trashCleared() {
    return this.items.reduce((n, it) => n + (it.trash !== undefined && !it.alive ? 1 : 0), 0);
  }

  /** Brings back every collected open-sea floor item of a kind (never cave loot or wreck chests), where it first lay. Returns the slots it revived. */
  regrow(kind: ItemKind) {
    const slots: number[] = [];
    for (const it of this.items) {
      if (it.alive || it.kind !== kind || it.cave === undefined || it.cave < FLOOR_SLOT || it.cave >= CHEST_SLOT || it.x === 0 || it.salvage || it.wreck >= 0 || it.trash !== undefined) continue;
      it.alive = true;
      slots.push(it.cave);
    }
    return slots;
  }

  private placeFar(it: ItemInst, avoid: { x0: number; x1: number }) {
    const def = ITEMS[it.kind];
    for (let tries = 0; tries < 40; tries++) {
      const x = this.layoutX(this.rng, 250);
      if (x > avoid.x0 && x < avoid.x1) continue;
      const floor = this.floorAt(x);
      if (floor / PX_PER_M < def.minDepth || floor / PX_PER_M > def.maxDepth) continue;
      if (Math.abs(this.floorAt(x + 20) - this.floorAt(x - 20)) > 20 || this.atMouth(x, floor)) continue;
      if (this.items.some((o) => o !== it && o.alive && Math.abs(o.x - x) < ITEM_SPACING)) continue;
      it.x = x;
      it.y = floor - def.size * 0.45;
      return true;
    }
    return false;
  }

  private blankItem(): ItemInst {
    return { kind: 'seaweed', x: 0, y: 0, alive: true, phase: this.rng() * 10, wreck: -1 };
  }

  private placeItem(it: ItemInst, force?: ItemKind) {
    const r = this.lootRng;
    for (let tries = 0; tries < 25; tries++) {
      const x = this.layoutX(r, 250);
      const floor = this.floorAt(x);
      if (Math.abs(this.floorAt(x + 20) - this.floorAt(x - 20)) > 20) continue;
      if (this.atMouth(x, floor)) continue;
      if (this.items.some((o) => o !== it && o.alive && Math.abs(o.x - x) < ITEM_SPACING)) continue;
            const kind = force ?? this.pickKind(Math.min(floor / PX_PER_M, this.def.lootCap ?? Infinity));
      if (!kind) continue;
      it.kind = kind;
      it.x = x;
      it.y = kind === 'bottle' && r() < 0.25 ? rand(r, 120, floor - 80) : floor - ITEMS[kind].size * 0.45;
      it.alive = true;
      return;
    }
    it.alive = false;
  }

  /** Puts a piece of a wreck's loot on the floor around the wreck's loot spot, dx px to the side of it. */
  private placeChest(it: ItemInst, dx = 0) {
    const w = this.def.wrecks[it.wreck];
    it.x = w.x + (w.kind === 'freighter' ? 1400 : w.kind === 'containers' ? 200 : w.kind === 'galleon' ? 340 : 138) + dx;
    it.y = this.floorAt(it.x) - ITEMS[it.kind].size * 0.45;
    it.alive = true;
  }

  private pickKind(depth: number, treasureOnly = false, cave = false, noCoin = false): ItemKind | null {
    const pool: [ItemKind, number][] = [];
    let total = 0;
    for (const k of ITEM_KINDS) {
      const d = ITEMS[k];
      if (noCoin && k === 'coin') continue;
      const weight = cave ? d.caveWeight ?? d.weight : d.weight;
      const where = d.where?.[this.index] ?? 'both';
      if (where === 'none' || where === (cave ? 'floor' : 'cave')) continue;
      const fits = (cave && d.caveWeight) || (depth >= d.minDepth && depth <= d.maxDepth);
      if (weight > 0 && !(cave && d.wreckOnly) && (!treasureOnly || d.treasure) && fits) {
        pool.push([k, weight]);
        total += weight;
      }
    }
    if (!total) return null;
    let roll = this.lootRng() * total;
    for (const [k, w] of pool) {
      roll -= w;
      if (roll <= 0) return k;
    }
    return pool[pool.length - 1][0];
  }

  /** Lays out the catalog zone: every kind of scenery and item resting in a row, and every animal held still in open water. */
  private buildCatalog() {
    for (const e of CATALOG.terrain) {
      const y = this.floorAt(e.x);
      if (e.deco) this.deco.push({ kind: e.deco.kind, x: e.x, y, size: e.deco.size, phase: 0, tint: e.deco.tint, push: 0, pushV: 0 });
      if (e.item) {
        const it = this.blankItem();
        it.kind = e.item;
        it.x = e.x;
        it.y = restY(e.item, y);
        this.items.push(it);
        this.labels.push({ x: e.x, y: it.y - ITEMS[e.item].size * 0.6 - 14, text: money(ITEMS[e.item].value), value: true });
      }
      for (const kind of e.floating ?? []) {
        const it = this.blankItem();
        it.kind = kind;
        it.x = e.x;
        it.y = y - 90;
        it.drift = { x: it.x, y: it.y, ax: 14, ay: 9, speed: 0.4 };
        this.items.push(it);
        if (!e.item) this.labels.push({ x: e.x, y: it.y - ITEMS[kind].size * 0.6 - 14, text: money(ITEMS[kind].value), value: true });
      }
      this.labels.push({ x: e.x, y: y + 34, text: e.label });
      const kind = e.item ?? e.floating?.[0];
      if (kind) foundItem(kind).forEach((text, i) => this.labels.push({ x: e.x, y: y + 34 + 18 * (i + 1), text, note: true }));
    }
    for (const k of CATALOG.keepers) {
      const shops = ZONES.flatMap((z, n) => z.islands.filter((i) => i.keeper === k.id).map((i) => `Zone ${n + 1} · ${i.name}`));
      this.labels.push({ x: k.x, y: 34, text: k.label });
      shops.forEach((text, i) => this.labels.push({ x: k.x, y: 34 + 18 * (i + 1), text, note: true }));
    }
    for (const p of CATALOG.palms) this.labels.push({ x: p.x, y: 34, text: p.label });
    for (const p of CATALOG.perches) this.labels.push({ x: p.x, y: 120, text: p.label });
    this.spawnStage();
    for (const col of CATALOG.columns) this.headers.push({ x: col.x, y: col.y, text: col.label, sub: col.zones, found: foundIn(col.kinds), harmful: col.kinds.some((k) => CREATURES[k].harmful) });
    for (const e of CATALOG.creatures) {
      const y = e.y;
      for (let i = 0; i < (isSchoolFish(e.kind) ? 5 : 1); i++) {
        this.creatures.push({
          kind: e.kind,
          x: e.x + (i - 2) * (isReefFish(e.kind) ? 38 : e.kind === 'fish' ? 40 : e.kind === 'silverfish' ? 36 : 0),
          y: y + (i % 2) * 24,
          vx: 0,
          vy: 0,
          facing: 1,
          heading: 1,
          angle: -Math.PI / 2,
          homeY: y,
          minY: 0,
          maxY: 1e9,
          speed: 0,
          state: 'idle',
          dying: 0,
          timer: 0,
          phase: i * 1.3,
          tint: e.tint,
          nextDive: 0,
          plan: null,
        });
      }
      if (e.walk) {
        const c = this.creatures[this.creatures.length - 1];
        c.free = true;
        c.beat = e.walk;
      }
      if (e.kind === 'leviathan') {
        const c = this.creatures[this.creatures.length - 1];
        c.state = 'rest';
        c.glow = 0.6;
        c.trail = Array.from({ length: MONSTER_TRAIL }, (_, k) => ({ x: c.x - k * 16, y }));
      }
      if (e.label) this.labels.push({ x: e.x, y: e.tagY, text: e.label, harmful: CREATURES[e.kind].harmful });
    }
  }

  private spawnFriends() {
    const x = this.layoutX(this.rng, 600);
    const heading = this.rng() < 0.5 ? 1 : -1;
    const make = (kind: 'bluetang' | 'clownfish', dx: number, duo: Creature['duo']): Creature => ({
      kind, x: x + dx, y: 40 * PX_PER_M, vx: 0, vy: 0, facing: heading, heading, angle: -Math.PI / 2, homeY: 40 * PX_PER_M, minY: 0, maxY: 80 * PX_PER_M,
      speed: 95, state: 'idle', dying: 0, timer: 0, phase: this.rng() * 10, tint: tintFor(1, 0, SHADE_COUNT[kind]), nextDive: 0, plan: null, duo,
    });
    const dory = make('bluetang', 0, {});
    this.creatures.push(dory, make('clownfish', -heading * 36, { lead: dory }));
  }

  /** Scatters crabs over the floors, walls and ceilings of the zone's caves. */
  private spawnCaveCrabs(count: number) {
    const r = this.rng;
    const placed: Creature[] = [];
    for (let tries = 0; placed.length < count && tries < count * 40 && this.caveBlobs.length; tries++) {
      const b = this.caveBlobs[Math.floor(r() * this.caveBlobs.length)];
      const a = r() * Math.PI * 2;
      const solid = this.solidNear(b.x, b.y, b.r * 2);
      let d = 0;
      while (d < b.r * 2 && !solid(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d)) d += 4;
      const x = b.x + Math.cos(a) * d;
      const y = b.y + Math.sin(a) * d;
      // only rock well below the sea floor is cave wall
      if (d >= b.r * 2 || !this.inCave(x) || y < this.floorAt(x) + 60) continue;
      if (placed.some((o) => Math.hypot(o.x - x, o.y - y) < 200)) continue;
      const facing = r() < 0.5 ? 1 : -1;
      const crab: Creature = {
        kind: 'crab', x, y, vx: 0, vy: 0, facing, heading: facing, angle: -Math.PI / 2, homeY: y, minY: 0, maxY: 3999 * PX_PER_M,
        speed: 0, state: 'idle', dying: 0, timer: rand(r, 0, 2), phase: r() * 10, tint: r(), nextDive: 0, plan: null,
      };
      if (!cling(crab, this, x, y)) continue;
      placed.push(crab);
      this.creatures.push(crab);
    }
  }

  private spawnCrabPocket({ x: at, half, count, ribs = 0 }: NonNullable<ZoneDef['crabPocket']>) {
    const r = this.rng;
    const maxDepth = 3999;
    for (let i = 0, tries = 0; i < count && tries < count * 10; tries++) {
      const x = at + rand(r, -half, half);
      if (!this.crabGround(x, maxDepth, WALKERS.crab!)) continue;
      const y = this.floorAt(x) - 20;
      const facing = r() < 0.5 ? 1 : -1;
      this.creatures.push({
        kind: 'crab', x, y, vx: 0, vy: 0, facing, heading: facing, angle: -Math.PI / 2, homeY: y, minY: 0, maxY: maxDepth * PX_PER_M,
        speed: 0, state: 'idle', dying: 0, timer: rand(r, 0, 2), phase: r() * 10, tint: r(), beat: [at - half, at + half], nextDive: 0, plan: null,
      });
      i++;
    }
    for (let n = 0, tries = 0; n < ribs && tries < ribs * 20; tries++) {
      const x = at + rand(r, -half * 1.1, half * 1.1);
      if (!this.crabGround(x, maxDepth, WALKERS.crab!) || this.deco.some((d) => d.kind === 'ribs' && Math.abs(d.x - x) < 110)) continue;
      const slope = Math.atan2(this.floorAt(x + 40) - this.floorAt(x - 40), 80);
      this.deco.push({ kind: 'ribs', x, y: this.floorAt(x), size: rand(r, 0.8, 1.3), phase: r() * 10, tint: r(), push: clamp(slope, -0.5, 0.5), pushV: 0 });
      n++;
    }
  }

  /** Whether a crab can stand at x: gentle open sea floor, not too deep and not over a cave mouth. */
  crabGround(x: number, maxDepth: number, { half, steep }: Walker) {
    const floor = this.floorAt(x);
    if (x < 200 || x > this.width - 200 || floor > maxDepth * PX_PER_M) return false;
    const edge = half + 5;
    return Math.abs(this.floorAt(x + half) - this.floorAt(x - half)) < half * 2 * steep && !this.atMouth(x - edge, this.floorAt(x - edge)) && !this.atMouth(x + edge, this.floorAt(x + edge));
  }

  /** TEMPORARY: the catalog's loop of a sperm whale hunting squid, which `tickStage` in `hunting.ts` keeps supplied with prey. */
  private spawnStage() {
    const { x0, x1, whaleY } = CATALOG.stage;
    const x = (x0 + x1) / 2;
    this.labels.push({ x, y: 60, text: 'Sperm whale hunting (test loop)' });
    this.addStageCreature('whale', x, whaleY).range = [x0 + 400, x1 - 400];
  }

  /** A free-roaming animal on the catalog's hunting stage. */
  addStageCreature(kind: 'whale' | 'giant' | 'colossal', x: number, y: number) {
    const c: Creature = {
      kind, x, y, vx: 0, vy: 0, facing: 1, heading: 1, angle: -Math.PI / 2, homeY: y, minY: 0, maxY: 1e9, speed: 55, state: 'idle', dying: 0, timer: 0,
      phase: Math.random() * 10, tint: Math.random(), nextDive: 60, plan: null, free: true,
    };
    this.creatures.push(c);
    return c;
  }

  /** Puts back an eaten squid at a random spot outside the camera's view; false if none was found. */
  replaceSquid(kind: 'giant' | 'colossal') {
    const spec = this.def.creatures.find((s) => s.kind === kind);
    if (!spec) return true;
    const before = this.creatures.length;
    const { x, y, hw, hh } = this.sight;
    this.spawn(spec, undefined, (sx, sy) => Math.abs(sx - x) > hw + 200 || Math.abs(sy - y) > hh + 200);
    return this.creatures.length > before;
  }

  /** `beside` puts the animal 25 to 70 m to one side of that x instead of anywhere in the zone. */
  private spawn(spec: CreatureSpawn, beside?: number, avoid?: (x: number, y: number) => boolean) {
    const r = this.rng;
    // spider crabs look longer: little of the Abyssal Plains is shallow enough for them
    const limit = spec.kind === 'spidercrab' ? 200 : 30;
    for (let tries = 0; tries < limit; tries++) {
      const x = spec.range ? rand(r, spec.range[0] + 300, spec.range[1] - 300) : beside === undefined ? this.layoutX(r, 300) : beside + (r() < 0.5 ? -1 : 1) * rand(r, 250, 700);
      const shy = this.def.shy;
      if (shy?.kinds.includes(spec.kind) && (x < (shy.from ?? 0) || x > (shy.to ?? Infinity))) continue;
      if (CREATURES[spec.kind].harmful && this.def.islands.some((isl) => Math.abs(isl.x - x) < 1000)) continue;
      const minY = spec.minDepth * PX_PER_M;
      const maxY = Math.min(spec.maxDepth * PX_PER_M, this.floorAt(x) - 60);
      if (maxY < minY + 10) continue;
      const walker = WALKERS[spec.kind];
      const crab = !!walker;
      if (walker && !this.crabGround(x, spec.maxDepth, walker)) continue;
      const y = crab ? this.floorAt(x) - 20 : spec.kind === 'stingray' ? this.floorAt(x) - 50 : rand(r, minY, maxY);
      if (this.iceHit(x, y, 300, 160, 160)) continue;
      if (avoid && !avoid(x, y)) continue;
      const reef = isReefFish(spec.kind);
      const n = spec.group ? Math.floor(rand(r, spec.group[0], spec.group[1] + 1)) : reef ? 5 + Math.floor(r() * 3) : spec.kind === 'fish' ? 4 + Math.floor(r() * 4) : 1;
      // a school wears one shade, in mixed sizes
      const shades = reef ? SHADE_COUNT[spec.kind as 'bluetang' | 'clownfish'] : 1;
      const shade = reef ? Math.floor(r() * shades) : 0;
      const patrolRange = reef ? rand(r, 350, 700) : 0;
      const patrol = reef ? { x, range: patrolRange, rate: rand(r, 75, 110) / patrolRange, p: r() * Math.PI * 2, t: 0 } : null;
      const tint = r();
      const [spreadX, spreadY] = spec.kind === 'silverfish' ? [90, 45] : [260, 130];
      const facing = r() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const spread = spec.group ? 1 : 0;
        const cy = Math.min(Math.max(y + (spread ? rand(r, -spreadY, spreadY) : 0), minY), Math.max(minY, this.floorAt(x) - 60));
        // A loose two-row formation, so the school's fish do not stack on each other.
        const dx = reef ? (i - (n - 1) / 2) * 32 + rand(r, -7, 7) : 0;
        const ty = reef ? Math.max(y + (i % 2 ? 16 : -16) + rand(r, -7, 7), minY) : 0;
        this.creatures.push({
          kind: spec.kind,
          x: crab ? x : reef ? x + dx : x + (spread ? rand(r, -spreadX, spreadX) : rand(r, -50, 50)),
          y: crab ? y : reef ? ty : spread ? cy : y + rand(r, -30, 30),
          vx: 0,
          vy: 0,
          facing,
          heading: facing,
          angle: -Math.PI / 2,
          homeY: reef ? ty : spread ? cy : y,
          minY,
          maxY: spec.maxDepth * PX_PER_M,
          speed: rand(r, 45, 75),
          state: 'idle',
          dying: 0,
          timer: rand(r, 0, 2),
          phase: r() * 10,
          tint: reef ? tintFor(Math.floor(r() * 3), shade, shades) : spread ? r() : tint,
          range: spec.range,
          school: patrol ? { ...patrol, dx } : undefined,
          nextDive: rand(r, 15, 70),
          plan: null,
        });
      }
      return;
    }
  }
}
