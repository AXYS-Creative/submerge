import { PX_PER_M } from "../config";

export type UpgradeId =
  | "plating"
  | "oxygen"
  | "battery"
  | "hull"
  | "light"
  | "sonar"
  | "propeller"
  | "cargo";
export type Loadout = Record<UpgradeId, number>;

export interface UpgradeLevel {
  name: string;
  cost: number;
  effect: string;
  gain?: string;
  /** What this level costs in battery, shown as a badge in the shop. */
  drain?: string;
  /** A new ability this level unlocks, shown as a green badge in the shop; `key` is drawn as a keyboard key (not on touch). */
  perk?: { text: string; key?: string };
  /** Found in the world, not bought; shops hide the upgrade while this is the next level. */
  found?: boolean;
  /** Only the test panel gives it for now, so completion doesn't count it. */
  testOnly?: boolean;
}

/** One unit of stock: one of the named shops can sell this upgrade once, whichever level the player is up to. A slot naming two shops is a fork in the route. */
export interface StockSlot {
  zones: number[];
  shop: string | string[];
}

export interface UpgradeDef {
  title: string;
  blurb: string;
  levels: UpgradeLevel[];
  /** One slot per purchasable level; buying uses up the first unused slot that matches the shop. */
  stock: StockSlot[];
}

export interface LightSpec {
  range: number;
  spread: number;
  glow: number;
  rgb: string;
}

const COVE = "Coral Cove";
const GULL = "Gull Rock";
const PEARL = "Pearl Atoll";
const DOCK = "Driftwood Dock";
const LANTERN = "Lantern Isle";
const LAST_LIGHT = "Last Light Atoll";
const PALM = "Palm Atoll";
const PIER = "Trench Pier";

const slotHere = (slot: StockSlot, zone: number, island: string) =>
  slot.zones.includes(zone) && [slot.shop].flat().includes(island);

/** Upgrades whose level 0 is having none, so it gets no level light. */
export const STARTS_EMPTY: UpgradeId[] = ["hull", "light", "sonar"];

/** Whether a shop stocks the upgrade at all, and which unused slot a purchase there would use (-1 when sold out). */
export function stockAt(id: UpgradeId, used: number[], zone: number, island: string) {
  const here = UPGRADES[id].stock
    .map((slot, i) => (slotHere(slot, zone, island) ? i : -1))
    .filter((i) => i >= 0);
  const open = here.filter((i) => !used.includes(i));
  return { stocked: here.length > 0, open: open[0] ?? -1, left: open.length };
}

export const UPGRADE_ORDER: UpgradeId[] = [
  "oxygen",
  "plating",
  "battery",
  "propeller",
  "cargo",
  "hull",
  "light",
  "sonar",
];

export const STATS = {
  depthRating: [250, 700, 1500, 5000, 11050],
  /** Meters before the depth rating where the first "too deep" warning appears, per plating level. */
  deepWarning: [20, 40, 60, 250, 250],
  oxygen: [30, 60, 120, 480, 960],
  battery: [8000, 16000, 64000, 240000, 960000],
  maxHull: [0, 1, 2, 3],
  /** How many items the hold carries, per cargo level. */
  cargo: [10, 25],
  speed: [1, 1.3, 1.6],
  /** Battery spent per pixel travelled, per propeller level; stronger props burn more charge for the same distance. */
  driveDrain: [1, 1.3, 1.65],
  /** Battery spent per second while the spotlight is lit, per lamp level. */
  lampDrain: [0, 9, 15, 21],
  /** Battery spent per sonar ping, per sonar level. */
  sonarPingCost: [0, 60, 90, 120],
  sonarRange: [0, 900, 1400, 2000],
  /** Sonar levels that give the ship its treasure alert and its depth readout (a range, then the exact figure once the ship has been stopped `soundingSettle` s), and how deep in m each reads before ???. */
  shipDetectorLevel: 1,
  sounderLevel: 2,
  preciseSounderLevel: 3,
  soundingSettle: 3,
  /** Floors shallower than this in m read at once: exact at the precise level, to the nearest 5 m below it. */
  shallowSounding: 30,
  sounderLimit: [0, 0, 3000, 6000],
  /** World px the ship's downward ping travels, per sonar level. */
  shipPingReach: [0, 150, 230, 320],
  /** Dive camera zoom while the sonar is on, per sonar level; smaller shows more. */
  sonarZoom: [1, 0.76, 0.64, 0.55],
  /** Dive camera zoom while the spotlight is lit, per lamp level; the sonar's zoom wins when it reaches further. */
  lampZoom: [1, 0.94, 0.9, 0.86],
  /** How far back toward normal zoom the camera comes inside a cave with the sonar on. */
  caveZoomPull: 0.2,
  /** Seconds between sonar pings (also the ping sound). */
  sonarInterval: [0, 5, 4.25, 3.5],
  /** Seconds a sonar reading stays visible after the ping reaches it. */
  sonarLinger: [0, 2, 2.5, 3],
  light: [
    null,
    { range: 300, spread: 0.4, glow: 170, rgb: "255,205,90" },
    { range: 440, spread: 0.48, glow: 220, rgb: "240,248,255" },
    { range: 580, spread: 0.56, glow: 280, rgb: "235,245,255" },
  ] as (LightSpec | null)[],
};

/** Rounds a multiplier for display: one decimal below 10, a whole number above. */
const times = (x: number) => `${x >= 10 ? Math.round(x) : Math.round(x * 10) / 10}×`;
const sonarEffect = (level: number) =>
  `${meters(STATS.sonarRange[level])}m range, pings every ${STATS.sonarInterval[level]}s, readings last ${STATS.sonarLinger[level]}s`;
const sonarDrain = (level: number) =>
  `Each ping uses ${meters(STATS.sonarPingCost[level])}m of driving`;
const num = (n: number) => n.toLocaleString("en-US");
const meters = (px: number) => num(Math.round(px / PX_PER_M));
const perMinute = (perSecond: number) => `${meters(perSecond * 60)}m of driving per minute`;

/** Each level's description is built from STATS, so changing a number there updates the shop everywhere. */
// Level 0 is what a new sub starts with.
export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  plating: {
    title: "Plating",
    blurb: "Dive deeper before the hull starts to buckle.",
    stock: [
      { zones: [0], shop: COVE },
      { zones: [2], shop: DOCK },
      { zones: [4], shop: PALM },
    ],
    levels: [
      { name: "Silver Shell", cost: 0, effect: `Safe to ${num(STATS.depthRating[0])}m` },
      { name: "Graphite Steel", cost: 300, effect: `Safe to ${num(STATS.depthRating[1])}m` },
      { name: "Rescue Orange", cost: 1100, effect: `Safe to ${num(STATS.depthRating[2])}m` },
      { name: "Abyssal Black", cost: 3200, effect: `Safe to ${num(STATS.depthRating[3])}m` },
      { name: "Hadal Titanium", cost: 0, found: true, testOnly: true, effect: `Safe to ${num(STATS.depthRating[4])}m` },
    ],
  },
  oxygen: {
    title: "Oxygen Tank",
    blurb: "Stay under longer. Surfacing refills it.",
    stock: [
      { zones: [0], shop: COVE },
      { zones: [2], shop: LANTERN },
      { zones: [3], shop: LAST_LIGHT },
    ],
    levels: [
      { name: "Silver Tank", cost: 0, effect: `${STATS.oxygen[0]}s of air` },
      { name: "Graphite Tank", cost: 250, effect: `${STATS.oxygen[1]}s of air` },
      { name: "Orange Tank", cost: 900, effect: `${STATS.oxygen[2]}s of air` },
      { name: "Black Tank", cost: 2000, effect: `${STATS.oxygen[3]}s of air` },
      { name: "Hadal Tank", cost: 0, found: true, testOnly: true, effect: `${STATS.oxygen[4]}s of air` },
    ],
  },
  battery: {
    title: "Battery",
    blurb: "Drive farther before you have to hand-crank. Docking recharges it.",
    stock: [
      { zones: [0], shop: GULL },
      { zones: [1], shop: PEARL },
      { zones: [4], shop: PALM },
    ],
    levels: [
      { name: "Starter Cell", cost: 0, effect: `${meters(STATS.battery[0])}m of driving` },
      {
        name: "Twin Cells",
        cost: 200,
        effect: `${times(STATS.battery[1] / STATS.battery[0])} range (${meters(STATS.battery[1])}m)`,
      },
      {
        name: "Triple Pack",
        cost: 650,
        effect: `${times(STATS.battery[2] / STATS.battery[0])} range (${meters(STATS.battery[2])}m)`,
      },
      {
        name: "Gold Core",
        cost: 1800,
        effect: `${times(STATS.battery[3] / STATS.battery[0])} range (${meters(STATS.battery[3])}m)`,
      },
      {
        name: "Fusion Core",
        cost: 0,
        found: true,
        effect: `${times(STATS.battery[4] / STATS.battery[0])} range (${meters(STATS.battery[4])}m)`,
      },
    ],
  },
  propeller: {
    title: "Propeller",
    blurb:
      "Sail and swim faster and cover more ocean per charge of air. The ship can always boost with Shift. Twin Blade, the first upgrade, unlocks boost for the sub too, burning battery for speed.",
    stock: [
      { zones: [0], shop: GULL },
      { zones: [3], shop: LAST_LIGHT },
    ],
    levels: [
      { name: "Stock Prop", cost: 0, effect: "Standard speed" },
      {
        name: "Twin Blade",
        cost: 300,
        effect: `${times(STATS.speed[1])} speed`,
        perk: { text: "Sub boost unlocked", key: "Shift" },
        drain: `Drains the battery ${times(STATS.speed[1] * STATS.driveDrain[1])} faster`,
      },
      {
        name: "Turbo Screw",
        cost: 1000,
        effect: `${times(STATS.speed[2])} speed`,
        drain: `Drains the battery ${times(STATS.speed[2] * STATS.driveDrain[2])} faster`,
      },
    ],
  },
  cargo: {
    title: "Cargo Hold",
    blurb: "Carry more before you have to head back to sell.",
    stock: [{ zones: [1], shop: PEARL }],
    levels: [
      { name: "Standard Hold", cost: 0, effect: `Carries ${STATS.cargo[0]} items` },
      { name: "Wide Hold", cost: 500, effect: `Carries ${STATS.cargo[1]} items` },
    ],
  },
  hull: {
    title: "Bumpers",
    blurb:
      "Each upgrade adds a bumper that soaks up one bump from sharks and squid. Docking repairs them.",
    stock: [
      { zones: [0], shop: GULL },
      { zones: [2], shop: LANTERN },
      { zones: [4], shop: PIER },
    ],
    levels: [
      { name: "Bare Hull", cost: 0, effect: "No bumpers, the first hit sinks you" },
      {
        name: "Bow Bumper",
        cost: 400,
        effect: `${STATS.maxHull[1]} bumper`,
        gain: `+${STATS.maxHull[1] - STATS.maxHull[0]} bumper`,
      },
      {
        name: "Full Fenders",
        cost: 1400,
        effect: `${STATS.maxHull[2]} bumpers`,
        gain: `+${STATS.maxHull[2] - STATS.maxHull[1]} ${STATS.maxHull[2] - STATS.maxHull[1] === 1 ? "bumper" : "bumpers"}`,
      },
      {
        name: "Armor Cage",
        cost: 3000,
        effect: `${STATS.maxHull[3]} bumpers`,
        gain: `+${STATS.maxHull[3] - STATS.maxHull[2]} ${STATS.maxHull[3] - STATS.maxHull[2] === 1 ? "bumper" : "bumpers"}`,
      },
    ],
  },
  light: {
    title: "Spotlight",
    blurb: "See in the dark water of the deep.",
    stock: [
      { zones: [1], shop: PEARL },
      { zones: [2], shop: LANTERN },
      { zones: [3], shop: LAST_LIGHT },
    ],
    levels: [
      { name: "Running Lights", cost: 0, effect: "Decorative only" },
      {
        name: "Amber Lamp",
        cost: 180,
        effect: `Short yellow beam, ${meters(STATS.light[1]!.range)}m`,
        perk: { text: "Spotlight unlocked", key: "L" },
        drain: `Lamp uses ${perMinute(STATS.lampDrain[1])}`,
      },
      {
        name: "White Floodlight",
        cost: 600,
        effect: `Long white beam, ${meters(STATS.light[2]!.range)}m`,
        drain: `Lamp uses ${perMinute(STATS.lampDrain[2])}`,
      },
      {
        name: "White Beam",
        cost: 1600,
        effect: `Long, wide white beam, ${meters(STATS.light[3]!.range)}m, plus a rear light`,
        drain: `Lamp uses ${perMinute(STATS.lampDrain[3])}`,
      },
    ],
  },
  sonar: {
    title: "Sonar",
    blurb: "Pings reveal what is hiding in the dark.",
    stock: [
      { zones: [2], shop: DOCK },
      { zones: [3], shop: LAST_LIGHT },
      { zones: [4], shop: PIER },
    ],
    levels: [
      { name: "No Sonar", cost: 0, effect: "Nothing detected" },
      { name: "Basic Sonar", cost: 350, effect: `${sonarEffect(1)}. The ship detects valuable treasure below`, drain: sonarDrain(1), perk: { text: "Sonar unlocked", key: "O" } },
      {
        name: "Long-Range Sonar",
        cost: 1000,
        effect: `${sonarEffect(2)}. The ship estimates the sea floor depth to ${num(STATS.sounderLimit[2])}m`,
        drain: sonarDrain(2),
      },
      {
        name: "Deep Array",
        cost: 2600,
        effect: `${sonarEffect(3)}. Stop the ship to read the exact depth, to ${num(STATS.sounderLimit[3])}m`,
        drain: sonarDrain(3),
      },
    ],
  },
};

/** One-time purchase sold in zone 5: strapped on at every launch, dropped with a key for a fast ride back up. */
export const WEIGHTS = {
  name: "Dive Weights",
  cost: 1500,
  blurb:
    "Lead weights that drag you down fast. Drop them for a quick ride back up. They are strapped back on every time you dock.",
  /** Speed multiplier for going down while the weights are on. */
  descent: 1.8,
  /** Speed multiplier for going up once they are dropped. */
  ascent: 1.1,
  /** Extra downward pull in px/s² while they are on. */
  pull: 90,
  /** Multiplier on the battery cost of holding depth while they are on. */
  holdDrain: 2,
  /** Upward kick in px/s when they are let go. */
  kick: 170,
};

const SCRUBBER_DRAIN = 0.65;
const SCRUBBER_BATTERY = 5;
const ELECTROLYSIS_BATTERY = 45;

/** What cleaning up all the trash in a zone earns, as a free gift in that zone's shops. */
export const TRASH_GIFTS: Record<number, "candle" | "radio"> = {
  0: "candle",
  1: "radio",
  2: "candle",
  3: "candle",
};

/** Cash paid with the last free gift, once every zone's gift has been taken. */
export const CLEANUP_BONUS = 2500;

export const RADIO = {
  name: "Ship Radio",
  blurb:
    "Press R while the sub is at the surface to call the ship over. It sails over on its own, so a dead battery or a long swim home is no trouble.",
};

export type GearId = "candles" | "scrubbers" | "electrolysis";

/** Air gear sold at the one island whose `gear` lists it (see `src/data/zones.ts`); candles are instead unlocked by cleaning up zones 1 to 3. */
export const GEAR = {
  candles: {
    name: "Oxygen Candles",
    max: 3,
    /** Seconds of air one candle adds. */
    seconds: 20,
    blurb:
      "Chemical candles that burn out extra air. One lights itself when your air is nearly gone. Cleaning up the trash in Sunny Shallows, Kelp Canyons and Midnight Trench lets you carry one more, and docking restocks them all.",
  },
  scrubbers: {
    name: "CO₂ Scrubbers",
    cost: 1400,
    /** Fraction of the normal air use while they run. */
    drain: SCRUBBER_DRAIN,
    /** Battery spent per second while they run; with a dead battery they stop. */
    batteryDrain: SCRUBBER_BATTERY,
    batteryNote: `Uses ${perMinute(SCRUBBER_BATTERY)}`,
    blurb: `Filters out the carbon dioxide that makes stale air toxic, so your tank lasts about ${Math.round((1 / SCRUBBER_DRAIN - 1) * 100)}% longer. They run on the battery, and stop when it is empty.`,
  },
  electrolysis: {
    name: "RO Electrolysis Unit",
    cost: 6000,
    /** Battery spent per second to make air. */
    drain: ELECTROLYSIS_BATTERY,
    /** Air made per second. */
    rate: 6,
    batteryNote: `Uses ${perMinute(ELECTROLYSIS_BATTERY)}`,
    blurb:
      "Turns seawater into fresh water, then splits it into oxygen, so you never run out of air below the surface. It runs on the battery: when the battery is empty, you are back to your tank.",
  },
};

/** The highest level a player can get in the game. */
export const topLevel = (id: UpgradeId) => UPGRADES[id].levels.filter((l) => !l.testOnly).length - 1;
