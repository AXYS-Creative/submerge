import { CREATURES, CREATURE_EXTENT, JELLY_SCALE, TURTLE_SCALES, type CreatureKind, SHADE_COUNT, tintFor } from './creatures';
import { ITEMS, ITEM_KINDS, type ItemKind } from './items';
import type { BoneKind } from '../art/bones';
import type { KeeperId } from './zones';
import { DEPTH_ZONES, zoneIndexAt } from './depthZones';

type DecoKind = 'kelp' | 'giantkelp' | 'coral' | 'rock' | 'starfish' | 'plank' | 'barrel' | 'lungsub' | 'gem' | 'vent' | BoneKind;

export interface CatalogTerrain {
  x: number;
  label: string;
  deco?: { kind: DecoKind; size: number; tint: number };
  item?: ItemKind;
  /** Items hovering above this spot, floating and turning, instead of resting on the floor. */
  floating?: ItemKind[];
  /** A portal standing on the water's surface above this spot. */
  portal?: boolean;
}

export interface CatalogCreature {
  kind: CreatureKind;
  x: number;
  y: number;
  /** Where the name tag floats, above the animal. */
  tagY: number;
  tint: number;
  label: string;
  /** A walking animal that moves about on the floor between these x positions. */
  walk?: [number, number];
}

/** Meters of depth the animals of each kind are found at in the zones (the giant squid has no zone yet, so it shares the colossal squid's range). */
const KIND_DEPTH: Record<CreatureKind, [number, number]> = {
  fish: [5, 400],
  bluetang: [5, 150],
  clownfish: [5, 110],
  jelly: [25, 1300],
  moonjelly: [40, 1300],
  turtle: [5, 150],
  shark: [40, 350],
  hammerhead: [20, 350],
  angler: [400, 2500],
  stingray: [10, 100],
  manta: [60, 800],
  squid: [180, 1300],
  colossal: [1000, 1450],
  giant: [1000, 1450],
  bigfin: [1050, 1300],
  whale: [5, 1500],
  orca: [60, 450],
  orcacalf: [60, 450],
  whitewhale: [5, 1500],
  bluewhale: [25, 300],
  humpback: [25, 300],
  bluecalf: [25, 300],
  humpbackcalf: [25, 300],
  narwhal: [20, 200],
  penguin: [5, 60],
  leopardseal: [5, 60],
  silverfish: [3, 40],
  viperfish: [200, 2600],
  crab: [5, 3999],
  spidercrab: [50, 600],
  whaleshark: [30, 300],
  leviathan: [250, 400],
};
/** The narrowest a column is laid out, so the sub fits beside the animals. */
const MIN_COLUMN_EXTENT = 100;
const SHALLOW_M = 23;
/** The raised floor under the walking animals, whose columns come first. */
const WALK_M = 112;
const WALKER_KINDS: CreatureKind[] = ['crab', 'spidercrab'];
const WALK_REACH = 130;
const DEEP_M = 200;
/** TEMPORARY test stage for sperm whale hunting, in deep open water under the keepers' deck; the terrain starts after it. */
const STAGE_END = 3000;
const STAGE_M = 100;
const TERRAIN_START = 5400;
const PALM_START = 3300;
const PALM_GAP = 200;
const PALM_NAMES = ['Coconut palm', 'Torn broad-leaf palm', 'Starburst palm', 'Dark feather palm', 'Rounded broad-leaf palm', 'Light feather palm', 'Banana tree', 'Spiky palm', 'Bulbous broad-leaf palm', 'Bulbous fan palm'];
const TERRAIN_GAP = 200;
const RAMP = 700;
/** Depth in px of the first animal in each species column, and the gap between stacked variants. */
const COLUMN_TOP = 500;
const ROW_GAP = 220;

/** Shop owners, standing on a deck above the water beside the ship. The ukulele player has no id. */
const KEEPERS: { id?: KeeperId; label: string }[] = [
  { label: 'Uncle Lele' },
  { id: 'curls', label: 'Carly' },
  { id: 'redcurls', label: 'Carly (auburn)' },
  { id: 'aloha', label: 'Dex' },
  { id: 'blueshirt', label: 'Dex (blue shirt)' },
  { id: 'violet', label: 'Pearl' },
  { id: 'blonde', label: 'Pearl (blonde)' },
  { id: 'mustache', label: 'Walt' },
];
/** The giant kelp heights in meters; Kelp Canyons' forests grow these same three. */
export const GIANT_KELP_SIZES = [24, 28, 32].map((m) => (m * 10 - 260) / 260);

const KEEPER_START = 700;
const KEEPER_GAP = 260;

const BONES: BoneKind[] = ['skull', 'fish', 'ribs', 'spine', 'bone', 'skeleton'];
const WRECKS = [
  { kind: 'sloop', gap: 900 },
  { kind: 'galleon', gap: 1300 },
  { kind: 'containers', gap: 1000 },
  { kind: 'freighter', gap: 3200 },
  { kind: 'titanic', gap: 2300 },
] as const;
/** One column per species group, left to right; the kinds in a column stack top to bottom. */
const CREATURE_COLUMNS: CreatureKind[][] = [
  ['crab'], ['spidercrab'], ['fish'], ['bluetang'], ['clownfish'], ['jelly'], ['moonjelly'], ['turtle'], ['hammerhead'], ['shark'], ['angler'], ['viperfish'], ['stingray'], ['manta'],
  ['squid'], ['giant'], ['colossal'], ['bigfin'],
  ['whaleshark'], ['orca', 'orcacalf'], ['humpback', 'humpbackcalf'], ['whale', 'whitewhale'], ['bluewhale', 'bluecalf'], ['narwhal'], ['penguin'], ['leopardseal'], ['silverfish'], ['leviathan'],
];
/** Half the sideways width a kind actually covers, where that differs from how far it is drawn (upright squid and jellyfish are narrow, a fish school is wide), so every column gets the same gap. */
const COLUMN_EXTENT: Partial<Record<CreatureKind, number>> = { fish: 110, spidercrab: 180, bluetang: 160, clownfish: 160, jelly: 45 * JELLY_SCALE, moonjelly: 35, turtle: 55 * TURTLE_SCALES[TURTLE_SCALES.length - 1], stingray: 55, manta: 98, angler: 55, squid: 26, colossal: 60, giant: 50, bigfin: 35, penguin: 115, leopardseal: 90, silverfish: 100 };
/** Kinds shown once instead of in three tints. */
const SINGLE_VARIANT: CreatureKind[] = ['penguin', 'leopardseal', 'silverfish', 'colossal', 'giant', 'orcacalf', 'narwhal', 'bluecalf', 'humpbackcalf'];
/** Where column headings sit, and how far above its own tallest animal a heading is pushed up to when that animal reaches higher. */
const HEADER_Y = 365;
const HEADER_CLEAR = 95;
/** Space between the edges of neighboring columns. */
const COLUMN_GAP = 180;
/** How far above a tall kind its name tag floats. */
const TAG_ABOVE: Partial<Record<CreatureKind, number>> = { colossal: 138, giant: 110, bigfin: 55, whale: 120, whitewhale: 160, orca: 135, whaleshark: 175 };
/** Extra space above a kind stacked under another in its column. */
const ROW_EXTRA: Partial<Record<CreatureKind, number>> = { whitewhale: 180 };

function build() {
  const terrain: CatalogTerrain[] = [];
  let x = TERRAIN_START;
  const add = (t: Omit<CatalogTerrain, 'x'>) => {
    terrain.push({ ...t, x });
    x += TERRAIN_GAP;
  };
  ([[0.7, 0.2, 'small'], [1.1, 0.8, 'medium'], [1.5, 0.2, 'large']] as const).forEach(([size, tint, name]) => add({ label: `Rock (${name})`, deco: { kind: 'rock', size, tint } }));
  ([[0.45, 'short'], [0.61875, 'medium'], [0.84375, 'tall']] as const).forEach(([size, name]) => add({ label: `Kelp stalk (${name})`, deco: { kind: 'kelp', size, tint: 0.2 } }));
  ([[1.1, 'bunch'], [1.5, 'tall bunch']] as const).forEach(([size, name]) => add({ label: `Kelp ${name}`, deco: { kind: 'kelp', size, tint: 0.5 } }));
  add({ label: 'Kelp ribbon', deco: { kind: 'kelp', size: 1.2, tint: 0.85 } });
  GIANT_KELP_SIZES.forEach((size) => add({ label: `Giant kelp (${Math.round((260 + size * 260) / 10)} m)`, deco: { kind: 'giantkelp', size, tint: 0.4 } }));
  [0.1, 0.35, 0.6, 0.85].forEach((tint, i) => add({ label: `Coral ${i + 1}`, deco: { kind: 'coral', size: 0.6, tint } }));
  [0.1, 0.5, 0.9].forEach((tint, i) => add({ label: `Starfish ${i + 1}`, deco: { kind: 'starfish', size: 1, tint } }));
  [0.2, 0.8].forEach((tint, i) => add({ label: `Wood plank ${i + 1}`, deco: { kind: 'plank', size: 1.2, tint } }));
  [0.2, 0.8].forEach((tint, i) => add({ label: `Steel barrel ${i + 1}`, deco: { kind: 'barrel', size: 1, tint } }));
  ([[0.9, 0.2, 'single'], [1.2, 0.8, 'double']] as const).forEach(([size, tint, name]) => add({ label: `Hydrothermal vent (${name})`, deco: { kind: 'vent', size, tint } }));
  for (const kind of BONES) add({ label: `Bones: ${kind}`, deco: { kind, size: 1, tint: 0.5 } });
  x += 250;
  for (const item of [...ITEM_KINDS].sort((a, b) => ITEMS[a].value - ITEMS[b].value)) {
    if (item === 'sack') add({ label: ITEMS[item].name, floating: [item] });
    else if (item === 'bottle') add({ label: ITEMS[item].name, item, floating: [item] });
    else add({ label: ITEMS[item].name, item });
  }

  const wrecks: { x: number; kind: (typeof WRECKS)[number]['kind'] }[] = [];
  x += 400;
  for (const w of WRECKS) {
    wrecks.push({ x, kind: w.kind });
    terrain.push({ x: x + (w.kind === 'freighter' ? 1400 : 0), label: `Wreck: ${w.kind}` });
    x += w.gap;
  }

  const rampFrom = x;
  const creatures: CatalogCreature[] = [];
  const perches: { x: number; label: string }[] = [];
  const columns: { x: number; y: number; label: string; zones: string; kinds: CreatureKind[] }[] = [];
  let cursor = rampFrom + RAMP + 500;
  let walkEnd = cursor;
  for (const column of CREATURE_COLUMNS) {
    const extent = Math.max(MIN_COLUMN_EXTENT, ...column.map((k) => COLUMN_EXTENT[k] ?? CREATURE_EXTENT[k]));
    const label = column.map((k) => CREATURES[k].name).join(' & ');
    const shallow = Math.min(...column.map((k) => KIND_DEPTH[k][0]));
    const deep = Math.max(...column.map((k) => KIND_DEPTH[k][1]));
    const first = DEPTH_ZONES[zoneIndexAt(shallow)].name.replace(' Zone', '');
    const last = DEPTH_ZONES[zoneIndexAt(deep)].name.replace(' Zone', '');
    const heading = { x: cursor + extent, y: HEADER_Y, label, zones: `${first === last ? first : `${first} – ${last}`} Zone`, kinds: column };
    columns.push(heading);
    let y = COLUMN_TOP;
    for (const kind of column) {
      const shades = SHADE_COUNT[kind as keyof typeof SHADE_COUNT];
      if (shades) {
        // one school per color shade, in the middle size
        for (let shade = 0; shade < shades; shade++) {
          creatures.push({ kind, x: cursor + extent, y, tagY: y - 100, tint: tintFor(1, shade, shades), label: '' });
          y += ROW_GAP;
        }
      }
      if (y > COLUMN_TOP) y += ROW_EXTRA[kind] ?? 0;
      const tints = shades ? [] : (CREATURE_EXTENT[kind] <= 200 || kind === 'shark') && !SINGLE_VARIANT.includes(kind) ? [0.15, 0.5, 0.85] : [0.5];
      tints.forEach((tint, row) => {
        const tagY = y - (TAG_ABOVE[kind] ?? Math.max(CREATURES[kind].radius, 50) + 50);
        const label = tints.length > 1 || column.length === 1 ? '' : CREATURES[kind].name;
        // a name tag, or else the animal's own top
        const top = label ? tagY - 15 : y - (TAG_ABOVE[kind] ?? Math.max(CREATURES[kind].radius, 50));
        heading.y = Math.min(heading.y, top - HEADER_CLEAR);
        creatures.push({ kind, x: cursor + extent, y, tagY, tint, label });
        y += ROW_GAP;
      });
      if (WALKER_KINDS.includes(kind)) {
        const x = cursor + extent;
        creatures.push({ kind, x, y: WALK_M * 10, tagY: WALK_M * 10, tint: 0.85, label: '', walk: [x - WALK_REACH, x + WALK_REACH] });
      }
    }
    if (column[0] === 'penguin') perches.push({ x: cursor + extent, label: 'Emperor Penguin & chick (standing)' });
    cursor += extent * 2 + COLUMN_GAP;
    // leave room for the floor to drop to full depth after the last walking column
    if (WALKER_KINDS.includes(column[0])) {
      walkEnd = cursor;
      if (!WALKER_KINDS.includes(CREATURE_COLUMNS[CREATURE_COLUMNS.indexOf(column) + 1][0])) cursor += RAMP;
    }
  }
  const rampBack = cursor + 300;
  let sx = rampBack + RAMP + 500;
  for (const entry of [
    { label: 'Lost submarine', deco: { kind: 'lungsub', size: 1, tint: 0.5 } },
    { label: 'Blood diamond', deco: { kind: 'gem', size: 1, tint: 0.5 } },
    { label: 'Portal (on the surface)', portal: true },
  ] as const) {
    terrain.push({ ...entry, x: sx });
    sx += entry.label === 'Lost submarine' ? 600 : TERRAIN_GAP;
  }
  const width = Math.ceil((sx + 1200) / 100) * 100;

  const smooth = (v: number) => v * v * (3 - 2 * v);
  const floor = Array.from({ length: width / 100 + 1 }, (_, i) => {
    const down = smooth(Math.min(1, Math.max(0, (i * 100 - rampFrom) / RAMP)));
    const up = smooth(Math.min(1, Math.max(0, (i * 100 - rampBack) / RAMP)));
    const drop = smooth(Math.min(1, Math.max(0, (i * 100 - walkEnd) / RAMP)));
    const stage = 1 - smooth(Math.min(1, Math.max(0, (i * 100 - STAGE_END) / RAMP)));
    return SHALLOW_M + ((WALK_M - SHALLOW_M) * down + (DEEP_M - WALK_M) * drop) * (1 - up) + (STAGE_M - SHALLOW_M) * stage;
  });
  const keepers = KEEPERS.map((k, i) => ({ ...k, x: KEEPER_START + i * KEEPER_GAP }));
  const palms = PALM_NAMES.map((label, variant) => ({ x: PALM_START + variant * PALM_GAP, variant, label }));
  const stage = { x0: 300, x1: STAGE_END - 300, whaleY: 450 };
  return { width, floor, wrecks, terrain, creatures, columns, keepers, palms, perches, stage };
}

/** The test zone's layout: terrain, wrecks and items on a shallow floor beside the ship, then every animal hanging in open water. */
export const CATALOG = build();
