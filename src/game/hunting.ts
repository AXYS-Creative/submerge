import type { Creature, World } from './world';
import { CHEW_TIME, SQUID_PIECE_LIFE } from '../art/creatures';
import { COLOSSAL_SCALE, GIANT_SCALE, WHALE_SCALE, whalePitch } from '../data/creatures';
import { CATALOG } from '../data/catalog';
import { clamp, damp } from '../util';

/**
 * Planned, not built: sleeping. A sleeping sperm whale hangs upright like a pillar with its eyes shut, Z's rising and now
 * and then a bubble. It is a fourth state that takes turns with swimming, hunting (`c.stalk`) and surfacing (`c.surf`), about
 * 15 to 20% of a whale's time. Sleepers gather: whales in the zone swim to one another, fast enough that the wide zone doesn't
 * make it drag, and sleep together as a herd.
 */
const HUNT_FIRST = [10, 40];
const HUNT_BREAK = [25, 60];
const HUNT_LIMIT = 150;
const HUNT_SPEED = 150;
const CATCH_CHANCE = 0.8;
const GRAB_REACH = 60;
const LUNGE_RANGE = 360;
const LUNGE_SPEED = 340;
const NOTICE = 480;
const FLEE_SPEED = 95;
const JET_SPEED = 430;
const JET_TIME = 1.7;
const CRACK = 0.4;
const HELD_TIME = 7.2;
const CARRY_SPEED = 70;
const REPLACE_WAIT = [8, 20];
const SHED_AT = 0.55;

const rand = ([lo, hi]: number[]) => lo + Math.random() * (hi - lo);

type Squid = 'giant' | 'colossal';
const isSquid = (c: Creature): c is Creature & { kind: Squid } => c.kind === 'giant' || c.kind === 'colossal';

/** The middle of the gap between a sperm whale's open jaws, just inside the snout, which turns with its tilt. */
function mouthTip(c: Creature) {
  const p = whalePitch(c);
  return { x: c.x + c.facing * WHALE_SCALE * (210 * Math.cos(p) - 46 * Math.sin(p)), y: c.y + WHALE_SCALE * (210 * Math.sin(p) + 46 * Math.cos(p)) };
}

/** Keeps a sperm whale's jaws shut until it hunts: cracked open once it is after a squid, wide for the lunge and the hold, shut again after (`Creature.mouth`, read by `whale` in `art/creatures.ts`). */
export function easeJaws(c: Creature, dt: number) {
  if (c.kind !== 'whale') return;
  const m = c.mouth ?? 0;
  if (c.chew && c.stalk) c.chew = null;
  if (c.chew) {
    c.chew.t += dt;
    if (c.chew.t >= CHEW_TIME) c.chew = null;
  }
  const chewGoal = c.chew ? 0.3 + 0.25 * Math.sin((c.chew.t * Math.PI * 2) / 1.4) : 0;
  const goal = !c.stalk ? chewGoal : c.stalk.stage === 'grab' || c.stalk.lunging ? 1 : CRACK;
  if (m !== goal) c.mouth = Math.abs(goal - m) < 0.01 ? goal : m + (goal - m) * damp(c.chew ? 8 : 3, dt);
}

function nearestSquid(c: Creature, world: World) {
  let best: Creature | null = null;
  let gap = Infinity;
  for (const o of world.creatures) {
    if (!isSquid(o) || o.state === 'dead' || o.prey || (world.def.catalog && !o.free)) continue;
    const d = Math.hypot(o.x - c.x, o.y - c.y);
    if (d < gap && world.clearLine(c.x, c.y, o.x, o.y)) {
      best = o;
      gap = d;
    }
  }
  return best;
}

function finish(c: Creature) {
  const s = c.stalk;
  if (s?.prey.prey?.by === c) s.prey.prey = null;
  c.stalk = null;
  c.huntWait = rand(HUNT_BREAK);
}

/** Tears a tentacle off a squid: it drifts a little away from the body and begins to sink. */
function shed(world: World, squid: Creature, side: number) {
  const scale = squid.kind === 'colossal' ? COLOSSAL_SCALE : GIANT_SCALE;
  const dx = -Math.cos(squid.angle);
  const dy = -Math.sin(squid.angle);
  const along = (55 + Math.random() * 40) * scale;
  const across = side * (10 + Math.random() * 14) * scale;
  world.pieces.push({
    kind: squid.kind as Squid,
    spotted: squid.tint > 0.7,
    x: squid.x + dx * along - dy * across,
    y: squid.y + dy * along + dx * across,
    vx: -dy * side * 30 + (Math.random() - 0.5) * 20,
    vy: 10,
    rot: squid.angle + Math.PI / 2 + side * (0.3 + Math.random() * 0.5),
    vr: side * (0.3 + Math.random() * 0.5),
    len: (60 + Math.random() * 25) * scale,
    width: 6 * scale,
    t: 0,
    sway: 0,
    rest: false,
    phase: Math.random() * 6,
  });
}

/** Sinks and fades the torn-off tentacles. */
function tickPieces(world: World, dt: number) {
  for (let i = world.pieces.length - 1; i >= 0; i--) {
    const p = world.pieces[i];
    p.t += dt;
    if (p.t >= SQUID_PIECE_LIFE) {
      world.pieces.splice(i, 1);
      continue;
    }
    if (p.rest) {
      const slope = Math.atan2(world.floorAt(p.x + 20) - world.floorAt(p.x - 20), 40);
      const wrap = (a: number) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      const flat = slope + Math.PI / 2;
      const goal = Math.abs(wrap(flat - p.rot)) <= Math.abs(wrap(flat - Math.PI - p.rot)) ? flat : flat - Math.PI;
      p.rot += wrap(goal - p.rot) * damp(6, dt);
      p.y = world.floorAt(p.x) - p.width * 0.4;
      continue;
    }
    p.sway += dt;
    p.vx *= Math.exp(-1.2 * dt);
    p.vy += (48 - p.vy) * damp(0.8, dt);
    p.vr *= Math.exp(-0.5 * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.y > world.floorAt(p.x) - p.width * 0.4) p.rest = true;
  }
}

/** A cloud of ink the game turns into drifting particles. */
const ink = (world: World, x: number, y: number, size: number) => world.surfFx.push({ kind: 'ink', x, y, size });

/** Ink from well down the squid's body, back along the line from its head, not from its nose. */
function inkSquid(world: World, c: Creature, size: number) {
  const back = 60 * (c.kind === 'colossal' ? COLOSSAL_SCALE : GIANT_SCALE);
  ink(world, c.x - Math.cos(c.angle) * back, c.y - Math.sin(c.angle) * back, size);
}

/** What a sperm whale hunting its nearest giant or colossal squid wants to do, or null when it is resting or cruising. */
export function huntCourse(c: Creature, dt: number, world: World): { vx: number; vy: number; k: number } | null {
  if (isSquid(c)) return preyCourse(c, dt, world);
  if (c.kind !== 'whale' || (world.def.catalog && !c.free)) return null;
  if (!world.hunting && !world.def.catalog) {
    if (c.stalk) finish(c);
    return null;
  }
  if (!c.stalk) {
    c.huntWait = (c.huntWait ?? rand(HUNT_FIRST)) - dt;
    if (c.huntWait > 0 || c.surf || c.plan || c.state === 'dead') return null;
    const prey = nearestSquid(c, world);
    if (!prey) {
      c.huntWait = 15;
      return null;
    }
    c.stalk = { prey, stage: 'chase', t: 0, escape: Math.random() >= CATCH_CHANCE };
    prey.prey = { stage: 'flee', t: 0, by: c };
  }
  const s = c.stalk!;
  const p = s.prey;
  if (c.state === 'dead' || p.state === 'dead' || p.prey?.by !== c || s.t > HUNT_LIMIT) {
    finish(c);
    return null;
  }
  s.t += dt;
  const mouth = mouthTip(c);
  const dx = p.x - mouth.x;
  const dy = p.y - mouth.y;
  const d = Math.hypot(dx, dy) || 1;

  if (s.stage === 'chase') {
    if (s.escape) {
      if (p.prey.stage === 'flee' && d < NOTICE) {
        p.prey = { stage: 'jet', t: 0, by: c };
        inkSquid(world, p, 2);
      }
    } else if (d < GRAB_REACH) {
      s.stage = 'grab';
      s.t = 0;
      s.off = { x: p.x - mouth.x, y: p.y - mouth.y };
      p.prey.stage = 'held';
      world.surfFx.push({ kind: 'bite', x: p.x, y: p.y, size: 1 });
    }
    const lunge = d < LUNGE_RANGE || p.prey.stage === 'jet';
    s.lunging = lunge;
    const speed = lunge ? LUNGE_SPEED : HUNT_SPEED;
    return { vx: (dx / d) * speed, vy: (dy / d) * speed, k: lunge ? 2.5 : 1.2 };
  }

  const off = s.off!;
  off.x -= off.x * damp(4, dt);
  off.y -= off.y * damp(4, dt);
  p.x = mouth.x + off.x;
  p.y = mouth.y + off.y;
  s.puff = (s.puff ?? 0) - dt;
  if (s.puff <= 0) {
    s.puff = 0.18;
    inkSquid(world, p, 0.7);
  }
  if (s.t >= HELD_TIME * SHED_AT && !s.shed) {
    s.shed = true;
    shed(world, p, 1);
  }
  if (s.t >= HELD_TIME) {
    shed(world, p, -1);
    inkSquid(world, p, 2.5);
    world.surfFx.push({ kind: 'bite', x: p.x, y: p.y, size: 1 });
    world.eaten.push({ kind: p.kind as Squid, wait: rand(REPLACE_WAIT) });
    p.prey = null;
    p.state = 'dead';
    p.dying = 1e3;
    c.chew = { t: 0, kind: p.kind as Squid, spotted: p.tint > 0.7 };
    finish(c);
    c.huntWait = Math.max(c.huntWait ?? 0, CHEW_TIME + 1);
    return null;
  }
  return { vx: c.facing * CARRY_SPEED, vy: Math.sin(s.t * 0.9) * 14, k: 1.5 };
}

/** How a squid a whale is after moves: swimming away, jetting off in a cloud of ink, or hanging in the whale's jaws. */
function preyCourse(c: Creature, dt: number, world: World) {
  const p = c.prey;
  if (!p) return null;
  const by = p.by;
  p.t += dt;
  if (p.stage === 'held') return { vx: 0, vy: 0, k: 6 };
  let away = c.x >= by.x ? 1 : -1;
  if (world.def.catalog && (c.x < CATALOG.stage.x0 + 300 || c.x > CATALOG.stage.x1 - 300)) away = c.x < (CATALOG.stage.x0 + CATALOG.stage.x1) / 2 ? 1 : -1;
  if (p.stage === 'flee') return { vx: away * FLEE_SPEED, vy: clamp((c.homeY - c.y) * 0.3, -30, 30), k: 1.5 };
  if (p.t < 0.7 && Math.floor(p.t * 8) !== Math.floor((p.t - dt) * 8)) inkSquid(world, c, 1);
  if (p.t >= JET_TIME) {
    c.prey = null;
    c.state = 'rest';
    c.timer = 3.5;
    return null;
  }
  return { vx: away * JET_SPEED, vy: clamp((c.homeY - c.y) * 0.3, -60, 60), k: 3 };
}

/** TEMPORARY: keeps the catalog's hunting stage supplied with one squid at a time, a little above or below the whale, on either side. */
function tickStage(world: World, dt: number) {
  const { x0, x1 } = CATALOG.stage;
  const whale = world.creatures.find((c) => c.kind === 'whale' && c.free && c.x > x0 && c.x < x1);
  if (!whale) return;
  if (world.creatures.some((c) => isSquid(c) && c.free && c.state !== 'dead')) {
    stageWait = 1.5;
    return;
  }
  stageWait -= dt;
  if (stageWait > 0) return;
  const side = Math.random() < 0.5 ? -1 : 1;
  const x = clamp(whale.x + side * (600 + Math.random() * 300), x0 + 200, x1 - 200);
  const squid = world.addStageCreature(Math.random() < 0.5 ? 'giant' : 'colossal', x, whale.y + (Math.random() - 0.4) * 280);
  squid.facing = side === 1 ? -1 : 1;
  stageWait = 1.5;
}
let stageWait = 1.5;

/** Gives an eaten squid's place back, somewhere well outside the camera's view. */
export function tickReplacements(world: World, dt: number) {
  tickPieces(world, dt);
  if (world.def.catalog) {
    tickStage(world, dt);
    world.eaten.length = 0;
    return;
  }
  for (let i = world.eaten.length - 1; i >= 0; i--) {
    const e = world.eaten[i];
    e.wait -= dt;
    if (e.wait > 0) continue;
    if (world.replaceSquid(e.kind)) world.eaten.splice(i, 1);
    else e.wait = 3;
  }
}
