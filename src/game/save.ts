import { canWriteSlot, slot, slotKey } from './players';
import { GEAR, TRASH_GIFTS, UPGRADES, topLevel, UPGRADE_ORDER, type Loadout, type UpgradeId } from '../data/upgrades';
import { SKINS, HIDDEN_SKINS, type SkinId } from '../data/skins';
import { ITEM_KINDS, type ItemKind } from '../data/items';
import { ZONES, VESSEL_ICE } from '../data/zones';
import { BESTIARY } from '../data/bestiary';
import type { CreatureKind } from '../data/creatures';
import { PORTALS } from '../data/routes';
import { START_DAY } from '../render/daylight';
import type { Salvage } from './world';

export type SwitchMode = 'off' | 'on' | 'auto';

export type GearToggle = 'scrubbers' | 'electrolysis' | 'weights' | 'radio';
export const GEAR_TOGGLES: GearToggle[] = ['scrubbers', 'electrolysis', 'weights', 'radio'];

export type Difficulty = 'kid' | 'casual' | 'challenge';

export interface SaveData {
  v: 1;
  difficulty: Difficulty;
  money: number;
  upgrades: Loadout;
  /** Levels worn below the bought one, chosen in settings; an upgrade not listed uses its bought level. */
  equipped: Partial<Record<UpgradeId, number>>;
  /** Which stock slots of each upgrade's shops have been used up. */
  stock: Record<UpgradeId, number[]>;
  /** The submarine's look. */
  skin: SkinId;
  /** Skins the player has earned and can pick in settings. */
  skins: SkinId[];
  zone: number;
  shipX: number;
  day: number;
  /** Total game days played, which the weather follows. */
  days: number;
  cargo: Partial<Record<ItemKind, number>>;
  /** Whether the one-time dive weights have been bought. */
  weights: boolean;
  /** The spotlight and sonar switches: auto turns each on once the water is dark enough. */
  lamp: SwitchMode;
  sonar: SwitchMode;
  candles: number;
  scrubbers: boolean;
  electrolysis: boolean;
  /** Explored map cells per zone index, as base64 bitsets. */
  explored: Record<number, string>;
  /** Trash spots already collected per zone index. */
  trash: Record<number, number[]>;
  /** Loot slots already taken per zone index (cave loot, floor items and chests); nothing restocks. */
  caveLoot: Record<number, number[]>;
  /** Per-zone seed that lays out the same loot every visit. */
  lootSeed: Record<number, number>;
  /** Cargo lost in the last wreck, waiting where the sub sank. */
  salvage: Salvage | null;
  /** Whether the portal stone has been taken, opening the portals between Abyssal Plains and Crimson Sea. */
  portal: boolean;
  /** Which of the research vessel's ice chunks have been freed in Frozen Expanse. */
  vesselIce: number[];
  /** Whether the Crimson Sea monster has started chasing, which brings back that zone's portal. */
  monsterWoke: boolean;
  /** Zones the player has sailed or portaled into. */
  visited: number[];
  /** Names of the island shops the player has entered. */
  shopsVisited: string[];
  /** Earned achievement ids, such as 'trash-0'. */
  achievements: string[];
  /** Animals seen so far, in the order they were first spotted. */
  seen: CreatureKind[];
  /** Zones whose free oxygen candle, a thank-you for clearing the trash, has been taken from a shop. */
  candleClaimed: number[];
  /** The ship radio, a thank-you for cleaning up Coral Gardens: it calls the ship to a surfaced sub. */
  radio: boolean;
  /** Whether the one-time pointer at the trash tracker has been shown. */
  trashTip: boolean;
  /** Whether the one-time pause at half oxygen has been shown. */
  airTip: boolean;
  /** Whether the one-time pause at the first crab to climb aboard has been shown. */
  crabTip: boolean;
  /** Whether the one-time pause at the first shark hit, which never sinks the sub, has been shown. */
  sharkTip: boolean;
  /** Owned gear the player has switched off in settings. */
  gearOff: Partial<Record<GearToggle, true>>;
  /** How many of the carried oxygen candles are switched off in settings. */
  candlesOff: number;
  stats: { dives: number; earned: number; deepest: number; deaths: number };
}

/** Whether every achievement (one clean-up per zone with trash, plus Fully Loaded) has been earned. */
export function allAchievementsEarned(s: SaveData) {
  return ['upgraded', 'bestiary', 'friends'].every((a) => s.achievements.includes(a)) && ZONES.every((z, i) => !z.trash || s.achievements.includes(`trash-${i}`));
}

/** Whether every upgrade is maxed and every piece of gear is owned, including the candles and dive weights. */
export function fullyUpgraded(s: SaveData) {
  return (
    UPGRADE_ORDER.every((id) => s.upgrades[id] >= topLevel(id)) &&
    s.candles >= GEAR.candles.max &&
    s.scrubbers &&
    s.electrolysis &&
    s.weights &&
    s.radio
  );
}

export function newSave(difficulty: Difficulty = 'challenge'): SaveData {
  const save: SaveData = {
    v: 1,
    difficulty,
    money: 0,
    upgrades: { plating: 0, oxygen: 0, battery: 0, hull: 0, light: 0, sonar: 0, propeller: 0, cargo: 0 },
    equipped: {},
    stock: { plating: [], oxygen: [], battery: [], hull: [], light: [], sonar: [], propeller: [], cargo: [] },
    skin: 'standard',
    skins: ['standard'],
    zone: 0,
    shipX: 900,
    day: START_DAY,
    days: START_DAY,
    cargo: {},
    weights: false,
    lamp: 'auto',
    sonar: 'auto',
    candles: 0,
    scrubbers: false,
    electrolysis: false,
    explored: {},
    trash: {},
    caveLoot: {},
    lootSeed: {},
    salvage: null,
    portal: false,
    vesselIce: [],
    visited: [0],
    shopsVisited: [],
    monsterWoke: false,
    achievements: [],
    seen: [],
    candleClaimed: [],
    radio: false,
    trashTip: false,
    airTip: false,
    crabTip: false,
    sharkTip: false,
    gearOff: {},
    candlesOff: 0,
    stats: { dives: 0, earned: 0, deepest: 0, deaths: 0 },
  };
  if (difficulty === 'kid') {
    save.upgrades.hull = 2;
    save.upgrades.battery = 4;
    save.scrubbers = true;
    save.electrolysis = true;
  }
  return save;
}

const num = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

/** Rebuilds a save from untrusted JSON, keeping only known fields within valid ranges. */
export function sanitize(raw: any): SaveData | null {
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const s = newSave();
  if (raw.difficulty === 'casual' || raw.difficulty === 'kid') s.difficulty = raw.difficulty;
  s.money = Math.floor(num(raw.money, 0, 1e9, 0));
  for (const id of UPGRADE_ORDER) {
    s.upgrades[id] = Math.floor(num(raw.upgrades?.[id], 0, UPGRADES[id].levels.length - 1, 0));
  }
  for (const id of UPGRADE_ORDER) {
    const e = raw.equipped?.[id];
    if (typeof e === 'number' && Number.isInteger(e) && e >= 0 && e < s.upgrades[id]) s.equipped[id] = e;
  }
  for (const id of UPGRADE_ORDER) {
    const slots = UPGRADES[id].stock.length;
    const used = raw.stock?.[id];
    s.stock[id] = Array.isArray(used)
      ? [...new Set<number>(used.map((n: unknown) => Math.floor(num(n, -1, slots, -1))).filter((n: number) => n >= 0 && n < slots))]
      : Array.from({ length: Math.min(s.upgrades[id], slots) }, (_, i) => i);
  }
  if (typeof raw.skin === 'string' && Object.hasOwn(SKINS, raw.skin) && !HIDDEN_SKINS.includes(raw.skin)) s.skin = raw.skin as SkinId;
  if (Array.isArray(raw.skins)) s.skins = [...new Set<SkinId>(['standard', ...raw.skins.filter((k: unknown): k is SkinId => typeof k === 'string' && Object.hasOwn(SKINS, k))])];
  if (!s.skins.includes(s.skin)) s.skins.push(s.skin);
  s.zone = Math.floor(num(raw.zone, 0, ZONES.length - 1, 0));
  s.shipX = num(raw.shipX, 0, ZONES[s.zone].width, s.shipX);
  s.day = num(raw.day, 0, 1, START_DAY) % 1;
  s.days = num(raw.days, 0, 1e6, s.day);
  for (const k of ITEM_KINDS) {
    const c = Math.floor(num(raw.cargo?.[k], 0, 9999, 0));
    if (c) s.cargo[k] = c;
  }
  s.weights = raw.weights === true;
  if (raw.lamp === 'off' || raw.lamp === 'on') s.lamp = raw.lamp;
  if (raw.sonar === 'off' || raw.sonar === 'on') s.sonar = raw.sonar;
  s.candles = Math.floor(num(raw.candles, 0, 3, 0));
  s.scrubbers = raw.scrubbers === true;
  s.electrolysis = raw.electrolysis === true;
  for (let z = 0; z < ZONES.length; z++) {
    const e = raw.explored?.[z];
    if (typeof e === 'string' && e.length < 40000 && /^[A-Za-z0-9+/=]*$/.test(e)) s.explored[z] = e;
  }
  for (let z = 0; z < ZONES.length; z++) {
    const t = raw.trash?.[z];
    if (Array.isArray(t)) s.trash[z] = [...new Set(t.map((n: unknown) => Math.floor(num(n, 0, 99, -1))).filter((n: number) => n >= 0))].slice(0, 100);
  }
  for (let z = 0; z < ZONES.length; z++) {
    const t = raw.caveLoot?.[z];
    if (Array.isArray(t)) s.caveLoot[z] = [...new Set(t.map((n: unknown) => Math.floor(num(n, 0, 999, -1))).filter((n: number) => n >= 0))].slice(0, 1000);
  }
  for (let z = 0; z < ZONES.length; z++) {
    const n = raw.lootSeed?.[z];
    if (typeof n === 'number' && Number.isFinite(n)) s.lootSeed[z] = Math.floor(n) >>> 0;
  }
  const sv = raw.salvage;
  if (sv && typeof sv === 'object' && Number.isInteger(sv.zone) && sv.zone >= 0 && sv.zone < ZONES.length) {
    const cargo: Salvage['cargo'] = {};
    for (const k of ITEM_KINDS) {
      const c = Math.floor(num(sv.cargo?.[k], 0, 9999, 0));
      if (c) cargo[k] = c;
    }
    if (Object.keys(cargo).length) s.salvage = { zone: sv.zone, x: num(sv.x, 0, ZONES[sv.zone].width, 0), y: num(sv.y, 0, 1e6, 0), cargo };
  }
  s.portal = raw.portal === true;
  if (Array.isArray(raw.vesselIce)) s.vesselIce = [...new Set<number>(raw.vesselIce.map((n: unknown) => Math.floor(num(n, 0, VESSEL_ICE.length - 1, -1))).filter((n: number) => n >= 0))];
  if (Array.isArray(raw.visited)) s.visited = [...new Set<number>([0, ...raw.visited.map((n: unknown) => Math.floor(num(n, 0, ZONES.length - 1, 0)))])];
  if (!s.visited.includes(s.zone)) s.visited.push(s.zone);
  if (Array.isArray(raw.shopsVisited)) s.shopsVisited = [...new Set<string>(raw.shopsVisited.filter((n: unknown): n is string => typeof n === 'string'))];
  s.monsterWoke = raw.monsterWoke === true || (!Array.isArray(raw.visited) && PORTALS.some((p) => p.chase && p.zone === s.zone));
  if (Array.isArray(raw.achievements)) {
    s.achievements = raw.achievements.filter((a: unknown) => typeof a === 'string' && (a === 'upgraded' || a === 'bestiary' || a === 'friends' || (/^trash-\d+$/.test(a) && Number(a.slice(6)) < ZONES.length)));
  }
  if (Array.isArray(raw.seen)) s.seen = [...new Set<CreatureKind>(raw.seen.filter((k: unknown): k is CreatureKind => BESTIARY.includes(k as CreatureKind)))];
  s.candleClaimed = Array.isArray(raw.candleClaimed)
    ? [...new Set<number>(raw.candleClaimed.map((n: unknown) => Math.floor(num(n, -1, 99, -1))).filter((n: number) => TRASH_GIFTS[n] === 'candle'))]
    : [0, 2].filter((z) => s.achievements.includes(`trash-${z}`) && s.candles >= z + 1);
  s.radio = raw.radio === true;
  s.trashTip = raw.trashTip === true || Object.values(s.trash).some((l) => l.length > 0);
  s.sharkTip = raw.sharkTip === true || (raw.sharkTip === undefined && num(raw.stats?.dives, 0, 1e9, 0) > 0);
  s.crabTip = raw.crabTip === true || (raw.crabTip === undefined && num(raw.stats?.dives, 0, 1e9, 0) > 0);
  s.airTip = raw.airTip === true || (raw.airTip === undefined && num(raw.stats?.dives, 0, 1e9, 0) > 0);
  s.candlesOff = Math.floor(num(raw.candlesOff, 0, GEAR.candles.max, 0));
  for (const id of GEAR_TOGGLES) if (raw.gearOff?.[id] === true) s.gearOff[id] = true;
  s.stats.dives = Math.floor(num(raw.stats?.dives, 0, 1e9, 0));
  s.stats.earned = Math.floor(num(raw.stats?.earned, 0, 1e12, 0));
  s.stats.deepest = Math.floor(num(raw.stats?.deepest, 0, 1e5, 0));
  s.stats.deaths = Math.floor(num(raw.stats?.deaths, 0, 1e6, 0));
  return s;
}

export function loadSave(index = slot): SaveData | null {
  try {
    const text = localStorage.getItem(slotKey(index));
    return text ? sanitize(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

export function writeSave(s: SaveData): boolean {
  if (!canWriteSlot()) return false;
  try {
    localStorage.setItem(slotKey(slot), JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

const CODE_PREFIX = 'SUBMERGE1-';

export function exportCode(s: SaveData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(s));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return CODE_PREFIX + btoa(bin);
}

export function importCode(code: string): SaveData | null {
  try {
    const c = code.trim();
    if (!c.startsWith(CODE_PREFIX)) return null;
    const bin = atob(c.slice(CODE_PREFIX.length));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    return sanitize(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
