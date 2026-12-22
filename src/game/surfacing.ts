import type { Creature, World } from './world';
import { CREATURE_EXTENT, WHALE_SCALE, WHITE_WHALE_SCALE, creatureRadius } from '../data/creatures';
import { SHIP_MARGIN } from '../config';
import { clamp, damp, waveY } from '../util';

/** Air-breathers that come up now and then, with the speed they cruise at. */
const BASE_SPEED: Partial<Record<Creature['kind'], number>> = { whale: 42, whitewhale: 42, bluewhale: 30, humpback: 38, orca: 70, narwhal: 55 };
export const SURFACERS = new Set(Object.keys(BASE_SPEED));

const RISE_PACE = 4.2;
const FALL_PACE = 3.4;
const MAX_SPEED = 190;
const SURFACE_PACE = 0.75;
const WAIT_FIRST = [60, 360];
const WAIT_NEXT = [180, 360];
const HOLD = [4.5, 5.5];
const MIN_PITCH = 0.1;
const BLOWS = [0.6, 2.9];
const BLOW_LEN = 1.6;
const SHIP_CLEAR = 520;
const AFTER_SURFACE = [60, 120];

const rand = ([lo, hi]: number[]) => lo + Math.random() * (hi - lo);

/** Pitch in radians at `h` px from the surface: steep far away, easing to flat in a curve as it gets close. */
const arcPitch = (h: number, top: number, span: number) => Math.max(MIN_PITCH, top * Math.sin((Math.PI / 2) * clamp(h / span, 0, 1)));

/** How far along x the climb from `h0` runs, to know where the whale will break the surface. */
function riseRun(h0: number, top: number, span: number) {
  let run = 0;
  for (let h = h0; h > 5; h -= 5) run += 5 / Math.tan(arcPitch(h, top, span));
  return run;
}

/** About how thick the body is from its middle to its back. */
const bodyHalf = (c: Creature) => CREATURE_EXTENT[c.kind] * 0.16;

/** Where its middle rides: just deep enough that only the top of the back breaks the surface. */
/** Where the air comes out: a sperm whale's blowhole sits well forward on its head, and an orca's just behind its eye, other whales' about a third of the way along. */
function blowhole(c: Creature, world: World) {
  const water = waveY(c.x, world.surfaceT);
  if (c.kind === 'whale' || c.kind === 'whitewhale') {
    const k = c.kind === 'whale' ? WHALE_SCALE : WHITE_WHALE_SCALE;
    const p = c.pitch ?? 0;
    const x = 203 * Math.cos(p) + 29 * Math.sin(p);
    const y = 203 * Math.sin(p) - 29 * Math.cos(p);
    return { x: c.x + c.facing * x * k, y: Math.min(c.y + y * k, water) };
  }
  const along = c.kind === 'orca' || c.kind === 'orcacalf' ? 0.47 : 0.3;
  const lift = c.kind === 'humpback' ? bodyHalf(c) * 0.6 : 0;
  return { x: c.x + c.facing * CREATURE_EXTENT[c.kind] * along, y: Math.min(c.y - bodyHalf(c), water) - lift };
}

export const surfaceLevel = (c: Creature, world: World) => waveY(c.x, world.surfaceT) + bodyHalf(c) * 0.9;

/** A whale is at or near the surface, close enough to push a ship aside. */
const PIECES = [-0.95, -0.6, -0.25, 0.1, 0.45, 0.8];
const PIECE_COOL = 0.9;
const PIECE_SLACK = 5;

/** Points along the body with how far above the water each one's top is (positive once it has broken the surface). */
function pieces(c: Creature, world: World) {
  const ext = CREATURE_EXTENT[c.kind];
  const p = c.pitch ?? 0;
  return PIECES.map((f) => {
    const a = f * ext;
    const x = c.x + c.facing * a * Math.cos(p);
    const top = c.y + a * Math.sin(p) - bodyHalf(c) * (1 - 0.6 * Math.abs(f)) * Math.cos(p);
    return { x, up: waveY(x, world.surfaceT) - top };
  });
}

/** Some part of a surfacing whale is out of the water. */
export const atSurface = (c: Creature, world: World) => !!c.surf && pieces(c, world).some((q) => q.up > 0);

/** A splash wherever a part of the body goes through the surface, in or out. */
function splashPieces(c: Creature, world: World, dt: number) {
  const s = c.surf!;
  const qs = pieces(c, world);
  s.out ??= qs.map((q) => q.up > 0);
  s.cool ??= qs.map(() => 0);
  const r = creatureRadius(c);
  qs.forEach((q, i) => {
    s.cool![i] = Math.max(0, s.cool![i] - dt);
    const now = s.out![i] ? q.up > -PIECE_SLACK : q.up > PIECE_SLACK;
    if (now === s.out![i]) return;
    s.out![i] = now;
    if (s.cool![i] > 0) return;
    s.cool![i] = PIECE_COOL;
    world.surfFx.push({ kind: 'splash', x: q.x, y: waveY(q.x, world.surfaceT), size: r / 80 });
  });
}

function ready(c: Creature, world: World) {
  if (c.state === 'dead' || c.state === 'lunge' || c.state === 'chase' || c.hunt || c.stalk || c.plan || (world.def.catalog && !c.free)) return false;
  return c.y > surfaceLevel(c, world) + creatureRadius(c) * 2;
}

/** Picks a direction for the climb that keeps the surfacing clear of the ship and the ice; null if none suits. */
function begin(c: Creature, world: World) {
  const level = surfaceLevel(c, world);
  const h0 = c.y - level;
  const top = clamp(Math.atan(h0 / 1500), 0.35, 1.25);
  const span = Math.min(clamp(CREATURE_EXTENT[c.kind] * 0.6, 220, 520), h0 * 0.8);
  const run = riseRun(h0, top, span);
  const dirs: (1 | -1)[] = [c.facing, c.facing === 1 ? -1 : 1];
  let best: { dir: 1 | -1; gap: number } | null = null;
  for (const dir of dirs) {
    const x = c.x + dir * run;
    const [west, east] = c.range ?? [SHIP_MARGIN, world.width - SHIP_MARGIN];
    if (x < Math.max(west, 300) || x > Math.min(east, world.width - 300)) continue;
    if (world.iceHit(x, level, 300, 200, 200)) continue;
    const gap = Math.abs(x - world.shipX);
    if (!best || (best.gap < SHIP_CLEAR && gap > best.gap)) best = { dir, gap };
    if (gap >= SHIP_CLEAR) break;
  }
  if (!best) return null;
  if (best.dir !== c.facing && (c.turnWait ?? 0) > 0) return undefined;
  return { dir: best.dir, top, span };
}

/** The velocity a surfacing whale wants, or null when it is not surfacing and should go about its ordinary swimming. */
export function surfaceCourse(c: Creature, dt: number, world: World): { vx: number; vy: number; k: number } | null {
  const base = BASE_SPEED[c.kind];
  if (!base) return null;
  if (c.pitch !== undefined && !c.surf) {
    const calm = clamp(Math.atan2(c.vy, Math.max(Math.abs(c.vx), 30)), -0.14, 0.14);
    c.pitch += (calm - c.pitch) * damp(1.5, dt);
    if (Math.abs(calm - c.pitch) < 0.01) c.pitch = undefined;
  }
  if (!c.surf) {
    c.surfWait ??= rand(WAIT_FIRST);
    c.surfWait -= dt;
    if (c.surfWait > 0) return null;
    if (!ready(c, world)) {
      c.surfWait = 10;
      return null;
    }
    const start = begin(c, world);
    if (start === undefined) {
      c.surfWait = 2;
      return null;
    }
    if (!start) {
      c.surfWait = 60;
      return null;
    }
    c.heading = start.dir;
    c.surf = { stage: 'rise', t: 0, top: start.top, span: start.span, hold: rand(HOLD), blown: 0 };
  }
  const s = c.surf!;
  if (c.hunt || c.state === 'dead' || c.state === 'chase' || s.t > 600) {
    c.surf = null;
    c.surfWait = rand(WAIT_NEXT);
    return null;
  }
  s.t += dt;
  splashPieces(c, world, dt);
  const level = surfaceLevel(c, world);
  const h = c.y - level;
  const dir = c.heading;
  const r = creatureRadius(c);
  const tilt = (target: number) => {
    c.pitch ??= 0;
    c.pitch += (target - c.pitch) * damp(2, dt);
  };
  const speed = (pace: number) => (pace > SURFACE_PACE ? Math.min(base * pace, MAX_SPEED) : base * pace);
  const swim = (pace: number, pitch: number, climbing: boolean) => ({ vx: dir * speed(pace) * Math.cos(pitch), vy: (climbing ? -1 : 1) * speed(pace) * Math.sin(pitch), k: 2.5 });

  if (s.stage === 'rise') {
    if (h < 6) {
      s.stage = 'hold';
      s.t = 0;
      s.rest = c.y;
    } else {
      const pitch = arcPitch(h, s.top, s.span);
      tilt(-pitch);
      return swim(RISE_PACE, pitch, true);
    }
  }
  if (s.stage === 'hold') {
    const phase = s.blown < BLOWS.length ? s.t - BLOWS[s.blown] : -1;
    if (phase >= 0) {
      if (!s.puffing) {
        s.puffing = true;
        world.surfFx.push({ kind: 'blow', ...blowhole(c, world), size: r / 70 });
      }
      if (phase < BLOW_LEN) world.surfFx.push({ kind: 'spray', ...blowhole(c, world), size: r / 70 });
      else {
        s.blown++;
        s.puffing = false;
      }
    }
    if (s.t >= s.hold) {
      s.stage = 'fall';
      s.t = 0;
    } else {
      tilt(0);
      return { vx: dir * base * SURFACE_PACE, vy: ((s.rest ?? c.y) - c.y) * 1.5, k: 2.5 };
    }
  }
  const depth = c.y - level;
  if (depth >= Math.max(s.span, c.homeY - level - 80)) {
    c.surf = null;
    c.surfWait = rand(WAIT_NEXT);
    c.nextDive = 45 + Math.random() * 75;
    c.depthGoal = undefined;
    c.huntWait = Math.max(c.huntWait ?? 0, rand(AFTER_SURFACE));
    return null;
  }
  const pitch = arcPitch(depth, Math.min(s.top, 1), s.span);
  tilt(pitch);
  return swim(FALL_PACE, pitch, false);
}

/** Eases a ship out of the way of a whale coming up through it. */
export function clearShip(world: World, shipX: number, dt: number) {
  let x = shipX;
  for (const c of world.creatures) {
    if (!c.surf || !atSurface(c, world)) continue;
    const half = creatureRadius(c) * 1.3 + 190;
    const dx = x - c.x;
    if (Math.abs(dx) < half) x += (dx < 0 ? -1 : 1) * (half - Math.abs(dx)) * Math.min(1, dt * 1.2);
  }
  return clamp(x, SHIP_MARGIN, world.width - SHIP_MARGIN);
}
