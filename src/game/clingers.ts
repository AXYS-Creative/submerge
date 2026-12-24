import { CREATURES, WALKERS, type CreatureKind } from '../data/creatures';
import { PX_PER_M } from '../config';
import { clamp, damp, rand } from '../util';
import { cling } from './crawl';
import type { Creature, World } from './world';

/** Share of the sub's speed each clinging crab takes. */
const DRAG: Partial<Record<CreatureKind, number>> = { crab: 0.1, spidercrab: 0.2 };
const MIN_PACE = 0.3;
/** Seconds a crab holds on: a range in Classic, a flat time in Casual and Kid. */
const CLING_TIME: [number, number] = [5, 10];
const GENTLE_CLING_TIME = 3;
/** Seconds after landing before a crab can grab on again. */
const REGRAB_WAIT = 2.5;
const CRAWL_SPEED = 16;
const SINK_ACCEL = 170;
const SINK_DRAG = 1.9;
/** How far past touching a dropped crab must get before the hull can catch it again. */
const REGRAB_GAP = 8;

/** The sub as crabs see it: where it is drawn, and how far its body reaches from there. */
export interface Host {
  x: number;
  y: number;
  vx: number;
  facing: number;
  tilt: number;
  half: number;
  above: number;
  below: number;
}

/** A crab holding on; `u` and `v` are its place on the sub, forward and down, and `tu` and `tv` where it is crawling to. */
interface Rider {
  c: Creature;
  u: number;
  v: number;
  tu: number;
  tv: number;
  pause: number;
  left: number;
}

interface Faller {
  c: Creature;
  spin: number;
  clear: boolean;
}

function touching(c: Creature, host: Host, gap = 0) {
  const r = CREATURES[c.kind].radius * 0.6 + gap;
  const dx = c.x - host.x;
  const dy = c.y - host.y;
  return Math.abs(dx) <= host.half + r && dy <= host.below + r && dy >= -host.above - r;
}

/** A random spot on the sub's body, rounded off toward the bow and stern. */
function spot(host: Host) {
  const u = rand(Math.random, -0.85, 0.85);
  const round = Math.sqrt(1 - u * u * 0.6);
  const v = rand(Math.random, -host.above * 0.75, host.below * 0.6) * round;
  return { u: u * host.half, v };
}

export class Clingers {
  private riders: Rider[] = [];
  private fallers: Faller[] = [];
  private held: Creature[] = [];

  clear() {
    this.riders = [];
    this.fallers = [];
    this.held = [];
  }

  get aboard() {
    return this.riders.length;
  }

  /** The share of its speed the sub keeps with its current passengers. */
  get pace() {
    const drag = this.riders.reduce((sum, r) => sum + DRAG[r.c.kind]!, 0);
    return Math.max(MIN_PACE, 1 - drag);
  }

  /** Moves any crab the sub is touching, on its own ground or falling, onto the sub. */
  grab(world: World, host: Host, time: number, gentle: boolean) {
    const list = world.creatures;
    let got = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (DRAG[c.kind] === undefined || time < (c.grabAfter ?? 0) || !touching(c, host)) continue;
      list.splice(i, 1);
      this.attach(c, host, gentle);
      got = true;
    }
    for (let i = this.fallers.length - 1; i >= 0; i--) {
      const f = this.fallers[i];
      if (!f.clear) f.clear = !touching(f.c, host, REGRAB_GAP);
      else if (touching(f.c, host)) {
        this.fallers.splice(i, 1);
        this.attach(f.c, host, gentle);
        got = true;
      }
    }
    return got;
  }

  /** Takes any crab within `radius` of the claw's tip into the claw. */
  pinch(world: World, x: number, y: number, radius: number) {
    const near = (c: Creature) => (c.x - x) ** 2 + (c.y - y) ** 2 < (radius + CREATURES[c.kind].radius) ** 2;
    const before = this.held.length;
    const list = world.creatures;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      if (DRAG[c.kind] !== undefined && near(c)) this.held.push(...list.splice(i, 1));
    }
    for (let i = this.fallers.length - 1; i >= 0; i--) {
      if (near(this.fallers[i].c)) this.held.push(this.fallers.splice(i, 1)[0].c);
    }
    for (const c of this.held) c.feet = c.beat = c.crawl = undefined;
    return this.held.length > before;
  }

  /** Keeps the pinched crabs in the claw's tip, kicking their legs. */
  carry(dt: number, x: number, y: number) {
    for (const c of this.held) {
      c.x = x;
      c.y = y;
      c.phase += dt;
      c.stride = (c.stride ?? 0) + dt * 9;
      c.gait = 1;
    }
  }

  /** Puts the pinched crabs aboard once the claw is back in. */
  stow(host: Host, gentle: boolean) {
    for (const c of this.held.splice(0)) this.attach(c, host, gentle);
  }

  /** Crawls the riders about and drops the ones whose grip has run out. */
  ride(dt: number, host: Host) {
    for (let i = this.riders.length - 1; i >= 0; i--) {
      const r = this.riders[i];
      const c = r.c;
      r.left -= dt;
      r.pause -= dt;
      const du = r.tu - r.u;
      const dv = r.tv - r.v;
      const d = Math.hypot(du, dv);
      const moving = r.pause <= 0 && d > 1;
      if (moving) {
        const step = Math.min(d, CRAWL_SPEED * dt);
        r.u += (du / d) * step;
        r.v += (dv / d) * step;
        c.stride = (c.stride ?? 0) + step * 0.5;
      } else if (r.pause <= 0) {
        const at = spot(host);
        r.tu = at.u;
        r.tv = at.v;
        r.pause = rand(Math.random, 0.1, 0.9);
      }
      c.phase += dt;
      c.gait = (c.gait ?? 0) + (Number(moving) - (c.gait ?? 0)) * damp(10, dt);
      c.alarm = (c.alarm ?? 0) + (Number(!moving) - (c.alarm ?? 0)) * damp(5, dt);
      const lean = (r.u / host.half) * 0.5 + (moving ? (du / d) * 0.25 : 0);
      c.tilt = (c.tilt ?? 0) + (lean - (c.tilt ?? 0)) * damp(5, dt);
      this.place(r, host);
      if (r.left <= 0) this.drop(i, host);
    }
  }

  /** Shakes every rider off at once. */
  release(host: Host) {
    for (const c of this.held.splice(0)) this.shed(c, host);
    for (let i = this.riders.length - 1; i >= 0; i--) {
      this.place(this.riders[i], host);
      this.drop(i, host);
    }
  }

  /** Sinks the dropped crabs, calling `landed` and handing each back to the world as it touches down. */
  fall(dt: number, world: World, time: number, landed: (x: number, y: number) => void) {
    for (let i = this.fallers.length - 1; i >= 0; i--) {
      const { c, spin } = this.fallers[i];
      c.phase += dt;
      c.stride = (c.stride ?? 0) + dt * 9;
      c.gait = 1;
      c.alarm = (c.alarm ?? 0) * Math.exp(-2 * dt);
      c.tilt = (c.tilt ?? 0) + spin * dt;
      c.vx *= Math.exp(-1.2 * dt);
      c.vy = (c.vy + SINK_ACCEL * dt) * Math.exp(-SINK_DRAG * dt);
      const nx = clamp(c.x + (c.vx + Math.sin(c.phase * 3 + c.tint * 9) * 12) * dt, 60, world.width - 60);
      if (!world.inCave(nx) || !world.caveSolid(nx, c.y)) c.x = nx;
      c.y += c.vy * dt;

      const spec = WALKERS[c.kind]!;
      const stand = (spec.ground - spec.center[1]) * spec.scale(c.tint);
      const floor = world.floorAt(c.x);
      const under = c.y + stand + 2;
      const onFloor = c.y >= floor - stand && c.y < floor + 10 && world.crabGround(c.x, c.maxY / PX_PER_M + 20, spec);
      if (!onFloor) {
        // anything else solid is cave rock, a steep face or a mouth's edge, which it clings to
        const solid = world.solidNear(c.x, c.y, 60);
        if (!solid(c.x, under) || !cling(c, world, c.x, under)) continue;
      } else {
        c.y = floor - stand;
        c.tilt = Math.atan2(Math.sin(c.tilt), Math.cos(c.tilt));
      }
      c.vx = c.vy = 0;
      c.gait = 0;
      c.state = 'rest';
      c.timer = 1.5;
      c.grabAfter = time + REGRAB_WAIT;
      this.fallers.splice(i, 1);
      world.creatures.push(c);
      landed(c.x, c.crawl ? c.y : c.y + stand);
    }
  }

  /** Crabs dropped from the sub and still sinking. */
  get sinking() {
    return this.fallers.map((f) => f.c);
  }

  /** Crabs still against the sub: those aboard and those not yet dropped clear. */
  get onHull() {
    return [...this.riders.map((r) => r.c), ...this.fallers.filter((f) => !f.clear).map((f) => f.c)];
  }

  get pinched(): readonly Creature[] {
    return this.held;
  }

  /** The crabs to draw over the sub: those aboard and those on their way down. */
  get all() {
    return [...this.fallers.map((f) => f.c), ...this.riders.map((r) => r.c)];
  }

  private attach(c: Creature, host: Host, gentle: boolean) {
    const dx = (c.x - host.x) * host.facing;
    const dy = c.y - host.y;
    const cos = Math.cos(host.tilt);
    const sin = Math.sin(host.tilt);
    const at = spot(host);
    this.riders.push({
      c,
      u: dx * cos + dy * sin,
      v: -dx * sin + dy * cos,
      tu: at.u,
      tv: at.v,
      pause: 0,
      left: gentle ? GENTLE_CLING_TIME : rand(Math.random, ...CLING_TIME),
    });
    c.vx = c.vy = 0;
    c.tilt = Math.atan2(Math.sin(c.tilt ?? 0), Math.cos(c.tilt ?? 0));
    c.feet = undefined;
    c.beat = undefined;
    c.crawl = undefined;
  }

  private place(r: Rider, host: Host) {
    const cos = Math.cos(host.tilt);
    const sin = Math.sin(host.tilt);
    r.c.x = host.x + host.facing * (r.u * cos - r.v * sin);
    r.c.y = host.y + r.u * sin + r.v * cos;
  }

  private drop(i: number, host: Host) {
    const [{ c }] = this.riders.splice(i, 1);
    this.shed(c, host);
  }

  private shed(c: Creature, host: Host) {
    c.vx = host.vx * 0.4 + rand(Math.random, -30, 30);
    c.vy = 0;
    this.fallers.push({ c, spin: rand(Math.random, -1.8, 1.8), clear: false });
  }
}
