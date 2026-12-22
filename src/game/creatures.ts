import type { Creature, World } from './world';
import { CREATURES, CREATURE_EXTENT, FISH_FULL_SPEED, creatureRadius, sharkPace, isSchoolFish, WALKERS, type Walker } from '../data/creatures';
import { MONSTER_SPEED, MONSTER_SURGE, MONSTER_TRAIL, ORCA_CHASE_SPEED, ORCA_LOSE_RANGE, PX_PER_M } from '../config';
import { clamp, damp } from '../util';
import { crawlCrab } from './crawl';
import { surfaceCourse } from './surfacing';
import { huntCourse, easeJaws } from './hunting';

export interface Target {
  x: number;
  y: number;
}

function steer(c: Creature, tvx: number, tvy: number, k: number, dt: number) {
  const f = damp(k, dt);
  c.vx += (tvx - c.vx) * f;
  c.vy += (tvy - c.vy) * f;
}

/** Switches a crab between strolling and pausing when its time is up. */
function stroll(c: Creature) {
  if (c.timer > 0) return;
  c.state = c.state === 'rest' ? 'idle' : 'rest';
  c.timer = c.state === 'rest' ? 1 + Math.random() * 3 : 2 + Math.random() * 5;
  if (c.state === 'idle' && Math.random() < 0.5) c.heading = c.heading === 1 ? -1 : 1;
}

/** Walks a crab along the sea floor: it strolls and pauses, raises its claws at a nearby sub and scuttles off if the sub gets close. */
function walkCrab(c: Creature, spec: Walker, dt: number, world: World, dx: number, d: number) {
  c.phase += dt;
  c.timer -= dt;
  const alarmed = d < spec.notice;
  c.alarm = (c.alarm ?? 0) + (Number(alarmed) - (c.alarm ?? 0)) * damp(6, dt);
  stroll(c);
  const fleeing = d < spec.flee;
  if (fleeing) c.heading = dx > 0 ? -1 : 1;
  const speed = fleeing ? spec.scuttle : alarmed || c.state === 'rest' ? 0 : spec.walk;
  c.vx += (c.heading * speed - c.vx) * damp(8, dt);
  const nx = c.x + c.vx * dt;
  // the floor depth limit has slack, so a crab never gets stuck at the edge of its range
  const inBeat = !c.beat || (nx >= c.beat[0] && nx <= c.beat[1]);
  const deepest = c.maxY / PX_PER_M + 20;
  // one dropped on ground it would never walk onto may walk off it
  if (inBeat && (world.crabGround(nx, deepest, spec) || !world.crabGround(c.x, deepest, spec))) c.x = nx;
  else {
    c.vx = 0;
    if (!fleeing) c.heading = c.heading === 1 ? -1 : 1;
  }
  c.gait = (c.gait ?? 0) + (Math.min(1, Math.abs(c.vx) / spec.walk) - (c.gait ?? 0)) * damp(8, dt);
  // longer legs take longer steps
  c.stride = (c.stride ?? 0) + c.vx * dt * (10 / spec.half);
  standCrab(c, spec, world, damp(10, dt));
}

/** Sits a crab on the floor, tilted to the slope, and notes how the ground under each foot differs from that slope. */
function standCrab(c: Creature, spec: Walker, world: World, ease: number) {
  const k = spec.scale(c.tint);
  const ground = (spec.ground - spec.center[1]) * k;
  const floor = world.floorAt(c.x);
  const slope = Math.atan2(world.floorAt(c.x + spec.half) - world.floorAt(c.x - spec.half), spec.half * 2);
  c.tilt = (c.tilt ?? slope) + (slope - (c.tilt ?? slope)) * ease;
  const cos = Math.cos(c.tilt);
  const sin = Math.sin(c.tilt);
  c.y = floor - ground / cos;
  c.feet = spec.feet.map((foot) => {
    const u = (foot - spec.center[0]) * k;
    const x = c.x + u * cos - ground * sin;
    const line = floor + (x - c.x) * Math.tan(c.tilt!);
    return clamp(((world.floorAt(x) - line) * cos) / k, -spec.maxDrop, spec.maxDrop);
  });
}

const TURN_COOLDOWN = 2;

/** Depth bands in meters the viperfish keep to after dark and by day, and how fast their preferred depth shifts (px/s). */
const VIPER_NIGHT = [200, 600];
const VIPER_DAY = [500, 2500];
const VIPER_DRIFT = 25;

/** Depth bands in meters a sperm whale settles in, three times in four the midnight zone, and how fast its depth shifts (px/s). */
const SPERM_MIDNIGHT = [1000, 1600];
const SPERM_TWILIGHT = [500, 950];
const SPERM_DRIFT = 25;
const SPERM_SPEED = 1.45;

export function updateCreature(c: Creature, dt: number, world: World, target: Target | null) {
  const facing = c.facing;
  moveCreature(c, dt, world, target);
  c.turnWait = Math.max(0, (c.turnWait ?? 0) - dt);
  // attacks and the dead are free to turn at once
  if (c.state === 'lunge' || c.state === 'dead') return;
  if (c.turnWait > 0) {
    c.facing = facing;
    if (c.vx * facing < 0) c.vx = 0;
  } else if (c.facing !== facing) c.turnWait = TURN_COOLDOWN;
}

function moveCreature(c: Creature, dt: number, world: World, target: Target | null) {
  const walker = WALKERS[c.kind];
  if (walker) {
    if (c.crawl) {
      crawlCrab(c, walker, dt, world, target);
      // strolls and pauses on the same rhythm as floor crabs
      c.phase += dt;
      c.timer -= dt;
      const d = target ? Math.hypot(target.x - c.x, target.y - c.y) : Infinity;
      c.alarm = (c.alarm ?? 0) + (Number(d < walker.notice) - (c.alarm ?? 0)) * damp(6, dt);
      stroll(c);
    } else walkCrab(c, walker, dt, world, target ? target.x - c.x : 0, target ? Math.hypot(target.x - c.x, target.y - c.y) : Infinity);
    return;
  }
  c.phase += isSchoolFish(c.kind) ? dt * (0.75 + 0.75 * Math.min(1, Math.hypot(c.vx, c.vy) / FISH_FULL_SPEED)) : dt;
  c.timer -= dt;
  if (c.kind === 'shark') c.mouth = (c.mouth ?? 0) + ((c.state === 'chase' ? 1 : 0) - (c.mouth ?? 0)) * damp(5, dt);
  const dx = target ? target.x - c.x : 0;
  const dy = target ? target.y - c.y : 0;
  const d = target ? Math.hypot(dx, dy) || 1 : Infinity;

  const wander = (speed: number, k: number) => {
    if (c.x < 200) c.facing = 1;
    else if (c.x > world.width - 200) c.facing = -1;
    else if (Math.random() < dt * 0.05) c.facing = c.facing === 1 ? -1 : 1;
    steer(c, c.facing * speed, (c.homeY - c.y) * 0.5 + Math.sin(c.phase * 0.8 + c.tint * 6) * 14, k, dt);
  };

  /** Keeps a heading that only now and then reverses, turning back near the zone edges. */
  const turn = (margin: number, minWait: number, spread: number) => {
    const [west, east] = c.range ?? [margin, world.width - margin];
    if (c.x < west) c.heading = 1;
    else if (c.x > east) c.heading = -1;
    else if (c.timer <= 0) {
      c.timer = minWait + Math.random() * spread;
      if (Math.random() < 0.5) c.heading = c.heading === 1 ? -1 : 1;
    }
  };

  /** Slow steady swimming: keeps a heading that only now and then reverses, and bobs gently around its home depth. */
  const cruise = (speed: number, margin: number, minWait: number, spread: number, depthPull: number, bob: number, bobRate: number, k: number) => {
    turn(margin, minWait, spread);
    steer(c, c.heading * speed, (c.homeY - c.y) * depthPull + Math.sin(c.phase * bobRate + c.tint * 6) * bob, k, dt);
  };

  /** Swims toward a point, following the open route around rock when the straight line is blocked. */
  const aim = (tx: number, ty: number, speed: number, k: number) => {
    const stop = world.clearLine(c.x, c.y, tx, ty) ? null : world.routeStep(c.x, c.y, tx, ty);
    const a = stop ? Math.atan2(stop.y - c.y, stop.x - c.x) : Math.atan2(ty - c.y, tx - c.x);
    steer(c, Math.cos(a) * speed, Math.sin(a) * speed, k, dt);
  };
  const underground = () => c.y > world.floorAt(c.x) + 10;

  const dead = c.state === 'dead';
  if (dead) {
    c.dying += dt;
    c.vx *= Math.exp(-1.4 * dt);
    c.vy += (30 - c.vy) * damp(1.2, dt);
  }

  /** The Easter egg pair: the blue tang crosses the zone end to end, darting from the sub, and the clownfish sticks to its side. */
  const swimTogether = (lead: Creature | undefined) => {
    if (lead) {
      const catchUp = (gap: number) => clamp(gap * 2.5, -110, 110);
      steer(c, lead.vx + catchUp(lead.x - lead.facing * 34 - c.x), lead.vy + catchUp(lead.y + 13 - c.y), 4, dt);
      return;
    }
    if (c.x < 300) c.heading = 1;
    else if (c.x > world.width - 300) c.heading = -1;
    if (d < 150) return steer(c, (-dx / d) * 200, (-dy / d) * 140, 3, dt);
    // drifting between about 20 and 70 m, and climbing over any rise in the way
    const depth = (45 + 25 * Math.sin(c.x * 0.0016)) * PX_PER_M;
    const rise = world.blocked(c.x, c.x + c.heading * 80, c.y, 24, 24);
    steer(c, c.heading * c.speed, rise ? -90 : clamp((depth - c.y) * 0.6, -60, 60) + Math.sin(c.phase * 1.3) * 14, 1.5, dt);
  };

  if (!dead) easeJaws(c, dt);
  const course = dead ? null : surfaceCourse(c, dt, world) ?? huntCourse(c, dt, world);
  if (course) steer(c, course.vx, course.vy, course.k, dt);
  else switch (dead ? null : c.duo ? 'duo' : c.kind) {
    case 'duo':
      swimTogether(c.duo!.lead);
      break;
    case 'fish':
    case 'silverfish':
      if (d < 150) steer(c, (-dx / d) * 170, (-dy / d) * 120, 3, dt);
      else wander(c.speed, 1.5);
      break;
    case 'bluetang':
    case 'clownfish': {
      if (d < 150) steer(c, (-dx / d) * 170, (-dy / d) * 120, 3, dt);
      const s = c.school;
      if (!s) {
        if (d >= 150) wander(c.speed, 1.5);
        break;
      }
      s.t += dt;
      if (d < 150) break;
      const a = s.t * s.rate + s.p;
      const vx = Math.cos(a) * s.range * s.rate + clamp((s.x + Math.sin(a) * s.range + s.dx - c.x) * 0.6, -60, 60);
      steer(c, vx, (c.homeY - c.y) * 0.5 + Math.sin(c.phase * 0.8 + c.tint * 6) * 14, 1.5, dt);
      break;
    }
    case 'jelly':
    case 'moonjelly':
      steer(c, Math.sin(c.phase * 0.3 + c.tint * 9) * 10, Math.sin(c.phase * 1.4) * 24 + (c.homeY - c.y) * 0.15, 2, dt);
      break;
    case 'hammerhead':
      wander(75 * sharkPace(c.tint), 1.2);
      break;
    case 'shark': {
      const pace = sharkPace(c.tint);
      if (c.state === 'idle' && d < 330 && c.timer <= 0) {
        c.state = 'chase';
        c.timer = 3.5;
      }
      if (c.state === 'chase') {
        if (d > 650 || c.timer <= 0) {
          c.state = 'rest';
          c.timer = 2.5;
        } else if (world.def.caves?.length) aim(target!.x, target!.y, 130 * pace, 2.2);
        else steer(c, (dx / d) * 130 * pace, (dy / d) * 130 * pace, 2.2, dt);
      } else {
        if (c.state === 'rest' && c.timer <= 0) c.state = 'idle';
        if (underground()) aim(c.x, c.homeY, 75 * pace, 1.2);
        else wander(75 * pace, 1.2);
      }
      break;
    }
    case 'squid':
      if (c.state === 'lunge') {
        const f = Math.exp(-1.8 * dt);
        c.vx *= f;
        c.vy *= f;
        if (c.timer <= 0) {
          c.state = 'rest';
          c.timer = 2.2;
        }
      } else {
        if (c.state === 'rest' && c.timer <= 0) c.state = 'idle';
        if (c.state === 'idle' && d < 360) {
          c.state = 'lunge';
          c.timer = 1.3;
          c.vx = (dx / d) * 340;
          c.vy = (dy / d) * 340;
        } else {
          steer(c, Math.sin(c.phase * 0.4 + c.tint * 7) * 25, Math.sin(c.phase * 0.9) * 28 + (c.homeY - c.y) * 0.4, 1, dt);
        }
      }
      break;
    case 'whale':
    case 'whitewhale':
      if (c.kind === 'whitewhale') {
        if (c.state === 'lunge') {
          const f = Math.exp(-0.9 * dt);
          c.vx *= f;
          c.vy *= f;
          if (c.timer <= 0) {
            c.state = 'idle';
            c.lungeWait = 7;
          }
          break;
        }
        c.lungeWait = (c.lungeWait ?? 0) - dt;
        if (c.state === 'rest') c.state = 'idle';
        if (c.lungeWait <= 0 && d < 650) {
          c.state = 'lunge';
          c.timer = 2.6;
          c.plan = null;
          c.nextDive = 20;
          c.vx = (dx / d) * 300;
          c.vy = (dy / d) * 300;
          break;
        }
      }
      if (!c.plan) {
        if (c.depthGoal === undefined && !world.def.catalog) {
          const [lo, hi] = Math.random() < 0.75 ? SPERM_MIDNIGHT : SPERM_TWILIGHT;
          c.depthGoal = (lo + Math.random() * (hi - lo)) * PX_PER_M;
        }
        if (c.depthGoal !== undefined) c.homeY += clamp(c.depthGoal - c.homeY, -SPERM_DRIFT * dt, SPERM_DRIFT * dt);
        cruise(42 * (c.kind === 'whale' ? SPERM_SPEED : 1), 900, 30, 40, 0.1, 6, 0.12, 0.35);
        c.nextDive -= dt;
        if (c.nextDive <= 0) {
          const bottom = Math.min(c.maxY * 1.1, world.clearFloorAt(c.x, 300) - 300);
          const y = Math.min(c.homeY + 600 + Math.random() * 500, bottom);
          if (y > c.homeY + 250) c.plan = { y, stage: 'down', hold: 12 + Math.random() * 20 };
          else c.nextDive = 30;
        }
      } else {
        const p = c.plan;
        turn(900, 30, 40);
        let goal = p.y;
        if (p.stage === 'down' && c.y > p.y - 40) p.stage = 'hold';
        if (p.stage === 'hold') {
          p.hold -= dt;
          if (p.hold <= 0) p.stage = 'up';
          goal = p.y + Math.sin(c.phase * 0.5) * 20;
        }
        if (p.stage === 'up') {
          goal = c.homeY;
          if (c.y < c.homeY + 30) {
            c.plan = null;
            c.nextDive = 45 + Math.random() * 75;
          }
        }
        steer(c, c.heading * 38 * (c.kind === 'whale' ? SPERM_SPEED : 1), clamp((goal - c.y) * 0.5, -80, 80) * (c.kind === 'whale' ? SPERM_SPEED : 1), 0.5, dt);
      }
      break;
    case 'manta':
      cruise(55, 500, 15, 30, 0.25, 18, 0.35, 0.6);
      break;
    case 'leviathan': {
      if (!target || c.state === 'rest') {
        steer(c, 0, 0, 1, dt);
        break;
      }
      const lurk = c.state === 'lurk';
      const speed = lurk ? (d < 60 ? 0 : Math.min(MONSTER_SPEED, d * 0.6)) : d < 600 ? MONSTER_SURGE : MONSTER_SPEED;
      const stop = d > 400 && !world.clearLine(c.x, c.y, target.x, target.y) ? world.routeStep(c.x, c.y, target.x, target.y) : null;
      const want = stop ? Math.atan2(stop.y - c.y, stop.x - c.x) : Math.atan2(dy, dx);
      let heading = want + Math.PI;
      for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6]) {
        const a = want + off;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        if (!world.caveSolid(c.x + cos * 110, c.y + sin * 110) && !world.caveSolid(c.x + cos * 240, c.y + sin * 240)) {
          heading = a;
          break;
        }
      }
      steer(c, Math.cos(heading) * speed, Math.sin(heading) * speed, 1.6, dt);
      break;
    }
    case 'bigfin':
      steer(c, Math.sin(c.phase * 0.15 + c.tint * 9) * 7, Math.sin(c.phase * 0.45) * 9 + (c.homeY - c.y) * 0.2, 1, dt);
      break;
    case 'whaleshark':
      cruise(48, 700, 20, 36, 0.15, 10, 0.2, 0.5);
      break;
    case 'viperfish':
      if (d < 420) {
        c.state = 'chase';
        if (world.def.caves?.length) aim(target!.x, target!.y, 72, 1.2);
        else steer(c, (dx / d) * 72, (dy / d) * 72, 1.2, dt);
        c.heading = c.vx < 0 ? -1 : 1;
      } else {
        c.state = 'idle';
        if (underground()) aim(c.x, c.homeY, 32, 0.8);
        else {
          const [lo, hi] = world.night ? VIPER_NIGHT : VIPER_DAY;
          const goal = (lo + ((c.tint * 7.31) % 1) * (hi - lo)) * PX_PER_M;
          c.homeY += clamp(goal - c.homeY, -VIPER_DRIFT * dt, VIPER_DRIFT * dt);
          cruise(32, 500, 10, 20, 0.2, 14, 0.5, 0.8);
        }
      }
      break;
    case 'penguin':
      cruise(170, 500, 8, 20, 0.2, 14, 0.5, 0.8);
      break;
    case 'leopardseal':
      cruise(80, 600, 10, 24, 0.2, 14, 0.4, 0.7);
      break;
    case 'narwhal':
      cruise(55, 700, 16, 30, 0.14, 12, 0.3, 0.5);
      break;
    case 'bluewhale':
      cruise(30, 900, 40, 50, 0.12, 8, 0.1, 0.35);
      break;
    case 'humpback':
      cruise(38, 800, 30, 40, 0.14, 10, 0.12, 0.4);
      break;
    case 'orca':
      if (c.hunt && (!target || d > ORCA_LOSE_RANGE)) {
        c.hunt = false;
        c.state = 'idle';
      }
      if (!c.hunt) cruise(70, 700, 14, 26, 0.12, 16, 0.2, 0.5);
      else if (c.state === 'rest' && c.timer > 0) steer(c, 0, 0, 1.5, dt);
      else {
        c.state = 'chase';
        steer(c, (dx / d) * ORCA_CHASE_SPEED, (dy / d) * ORCA_CHASE_SPEED, 1.8, dt);
      }
      break;
    case 'orcacalf':
    case 'bluecalf':
    case 'humpbackcalf': {
      const momKind = c.kind === 'orcacalf' ? 'orca' : c.kind === 'bluecalf' ? 'bluewhale' : 'humpback';
      const big = c.kind !== 'orcacalf';
      let mom: Creature | null = null;
      let best = Infinity;
      for (const o of world.creatures) {
        if (o.kind !== momKind || o.state === 'dead') continue;
        const od = Math.hypot(o.x - c.x, o.y - c.y);
        if (od < best) {
          best = od;
          mom = o;
        }
      }
      if (mom) {
        const gx = mom.x - mom.facing * (big ? CREATURE_EXTENT[mom.kind] * 0.5 : 90) - c.x;
        const gy = mom.y + (big ? 40 : 60) - c.y;
        const gd = Math.hypot(gx, gy);
        const follow = Math.min(big ? 90 : 130, 30 + gd * 0.6);
        steer(c, (gx / (gd || 1)) * follow, (gy / (gd || 1)) * follow, 1.4, dt);
      } else if (big) cruise(c.kind === 'bluecalf' ? 30 : 38, 700, 30, 40, 0.14, 8, 0.12, 0.4);
      else cruise(60, 700, 14, 26, 0.12, 16, 0.2, 0.5);
      break;
    }
    case 'turtle':
      if (d < 180) {
        c.heading = dx > 0 ? -1 : 1;
        steer(c, (-dx / d) * 95, (-dy / d) * 60, 2.5, dt);
      } else cruise(34, 500, 14, 28, 0.3, 14, 0.45, 0.6);
      break;
    case 'stingray': {
      const flee = d < 220;
      if (c.x < 300) c.heading = 1;
      else if (c.x > world.width - 300) c.heading = -1;
      else if (c.timer <= 0) {
        c.timer = 8 + Math.random() * 14;
        if (Math.random() < 0.5) c.heading = c.heading === 1 ? -1 : 1;
      }
      steer(c, flee ? (-dx / d) * 110 : c.heading * 28, (world.floorAt(c.x) - 42 - c.y) * 0.8, flee ? 2.5 : 0.9, dt);
      break;
    }
    case 'colossal':
    case 'giant':
      if (c.state === 'lunge') {
        const f = Math.exp(-1.4 * dt);
        c.vx *= f;
        c.vy *= f;
        if (c.timer <= 0) {
          c.state = 'rest';
          c.timer = 3.5;
        }
      } else {
        if (c.state === 'rest' && c.timer <= 0) c.state = 'idle';
        if (c.state === 'idle' && d < 520) {
          c.state = 'lunge';
          c.timer = 1.8;
          c.vx = (dx / d) * 360;
          c.vy = (dy / d) * 360;
        } else {
          steer(c, Math.sin(c.phase * 0.25 + c.tint * 7) * 18, Math.sin(c.phase * 0.6) * 18 + (c.homeY - c.y) * 0.3, 0.8, dt);
        }
      }
      break;
    case 'angler':
      wander(15, 1.2);
      break;
  }

  if (c.kind === 'leviathan') {
    c.x = clamp(c.x + c.vx * dt, 60, world.width - 60);
    c.y += c.vy * dt;
    const goal = Math.hypot(c.vx, c.vy) > 40 ? Math.atan2(c.vy, c.vx) : c.angle;
    c.angle += (((goal - c.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * damp(3, dt);
    const trail = (c.trail ??= [{ x: c.x, y: c.y }]);
    if (Math.hypot(trail[0].x - c.x, trail[0].y - c.y) >= 16) {
      trail.unshift({ x: c.x, y: c.y });
      if (trail.length > MONSTER_TRAIL) trail.pop();
    }
    return;
  }

  const r = creatureRadius(c);
  if ((c.kind === 'shark' || c.kind === 'viperfish') && !dead && world.def.caves?.length && (c.state === 'chase' || underground())) {
    if (world.caveHit(c.x, c.y, r, r * 0.5, r * 0.5)) {
      const [ox, oy] = world.surfaceNormal(c.x, c.y, [0, -1]);
      c.x = clamp(c.x + ox * 180 * dt, 60, world.width - 60);
      c.y = Math.max(c.y + oy * 180 * dt, 40);
      c.vx = ox * 90;
      c.vy = oy * 90;
      c.facing = ox >= 0 ? 1 : -1;
      c.angle = Math.atan2(oy, ox);
      return;
    }
    const nx = clamp(c.x + c.vx * dt, 60, world.width - 60);
    if (world.caveHit(nx, c.y, r, r * 0.5, r * 0.5)) c.vx = 0;
    else c.x = nx;
    const ny = c.y + c.vy * dt;
    if (world.caveHit(c.x, ny, r, r * 0.5, r * 0.5)) c.vy = 0;
    else c.y = ny;
    c.y = Math.max(c.y, 40);
    if (Math.abs(c.vx) > 8) c.facing = c.vx > 0 ? 1 : -1;
    const goal = Math.hypot(c.vx, c.vy) > 60 ? Math.atan2(c.vy, c.vx) : -Math.PI / 2;
    c.angle += (((goal - c.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * damp(4, dt);
    return;
  }
  const shy = world.def.shy;
  const shyKind = !!shy?.kinds.includes(c.kind);
  const west = shyKind ? shy!.from ?? 60 : 60;
  const east = shyKind ? shy!.to ?? world.width - 60 : world.width - 60;
  const nx = clamp(c.x + c.vx * dt, west, east);
  if ((nx === west && c.vx < 0) || (nx === east && c.vx > 0)) {
    c.heading = nx === west ? 1 : -1;
    c.vx = 0;
  }
  if (world.blocked(c.x, nx, c.y, r * 2, r + 12)) {
    // the heading turns too, or a cruiser keeps swimming back into the wall
    const away = nx > c.x ? -1 : 1;
    c.vx = 0;
    c.facing = away;
    if (!c.duo) {
      c.heading = away;
      c.timer = Math.max(c.timer, 8);
    }
  } else if (world.iceHit(nx, c.y, r * 1.6, r + 20, r + 20)) {
    c.heading = c.vx > 0 ? -1 : 1;
    c.facing = c.heading;
    c.vx = 0;
    c.timer = Math.max(c.timer, 8);
  } else c.x = nx;
  const ny = c.y + c.vy * dt;
  if (world.iceHit(c.x, ny, r * 1.6, r + 20, r + 20)) c.vy = -c.vy * 0.5;
  else c.y = ny;
  const top = c.surf ? -200 : isSchoolFish(c.kind) ? 30 : Math.max(40, c.minY * 0.5);
  const ahead = world.clearFloorAt(c.x + c.vx * 0.8, r * 2);
  const bottom = Math.min(Math.min(world.clearFloorAt(c.x, r * 2), ahead) - r - 12, c.maxY * 1.15);
  if (c.y < top) {
    c.y = top;
    c.vy = Math.max(0, c.vy);
  }
  if (c.y > bottom) {
    const cruise = Math.max(40, Math.hypot(c.vx, c.vy));
    const climb = Math.max(cruise * 0.5, Math.sqrt(Math.max(0, cruise * cruise - c.vx * c.vx)));
    c.y += clamp((bottom - c.y) * damp(10, dt), -climb * dt, climb * dt);
    c.vy += (clamp(Math.min(c.vy, (bottom - c.y) * 3), -climb, climb) - c.vy) * damp(8, dt);
  }
  const rest = world.clearFloorAt(c.x, r * 1.5) - r;
  if (c.y > rest) {
    c.y = rest;
    c.vy = Math.min(c.vy, 0);
  }
  if (Math.abs(c.vx) > 8) c.facing = c.vx > 0 ? 1 : -1;

  const speed = Math.hypot(c.vx, c.vy);
  const held = c.prey?.stage === 'held' ? c.prey : null;
  const goal = held ? (held.by.facing === 1 ? 0 : Math.PI) : speed > 60 ? Math.atan2(c.vy, c.vx) : -Math.PI / 2;
  const da = ((goal - c.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  c.angle += da * damp(held ? 12 : 4, dt);
}
