import type { Walker } from '../data/creatures';
import { clamp, damp } from '../util';
import type { Creature, World } from './world';

type Solid = (x: number, y: number) => boolean;

/** Crabs further than this from the sub hold still, to save work. */
const ACTIVE_RANGE = 1600;
const SEARCH = 30;

/** The way out of the rock at a point: toward the open water around it. */
function normalAt(solid: Solid, x: number, y: number, fallback: { nx: number; ny: number }) {
  let nx = 0;
  let ny = 0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (solid(x + Math.cos(a) * 14, y + Math.sin(a) * 14)) continue;
    nx += Math.cos(a);
    ny += Math.sin(a);
  }
  const m = Math.hypot(nx, ny);
  return m < 0.5 ? fallback : { nx: nx / m, ny: ny / m };
}

/** How far along the normal the rock's surface is from a point: positive when it lies deeper into the rock. */
function depthOf(solid: Solid, x: number, y: number, nx: number, ny: number, range: number) {
  const inside = solid(x, y);
  for (let d = 1; d <= range; d++) {
    const way = inside ? d : -d;
    if (solid(x + nx * way, y + ny * way) !== inside) return inside ? -d : d - 1;
  }
  return null;
}

/** Moves a point onto the surface of the rock near it, or null when there is none in reach. */
export function toSurface(solid: Solid, x: number, y: number, nx: number, ny: number) {
  const d = depthOf(solid, x, y, nx, ny, SEARCH);
  return d === null ? null : { x: x - nx * d, y: y - ny * d };
}

/** Sets a crab on the rock at (x, y), facing out from it, or returns false when there is no surface there. */
export function cling(c: Creature, world: World, x: number, y: number) {
  const solid = world.solidNear(x, y, SEARCH + 40);
  const n = normalAt(solid, x, y, { nx: 0, ny: -1 });
  const at = toSurface(solid, x, y, n.nx, n.ny);
  if (!at) return false;
  c.x = at.x;
  c.y = at.y;
  c.crawl = normalAt(solid, at.x, at.y, n);
  c.tilt = Math.atan2(c.crawl.nx, -c.crawl.ny);
  return true;
}

/** Walks a crab over cave floors, walls and ceilings, strolling and pausing like one on the sea floor. */
export function crawlCrab(c: Creature, spec: Walker, dt: number, world: World, target: { x: number; y: number } | null) {
  if (target && Math.hypot(target.x - c.x, target.y - c.y) > ACTIVE_RANGE) return;
  const d = target ? Math.hypot(target.x - c.x, target.y - c.y) : Infinity;
  const solid = world.solidNear(c.x, c.y, 80);
  let { nx, ny } = c.crawl!;
  const fleeing = d < spec.flee;
  // the tangent (-ny, nx) is rightward on a floor, so this turns a crab's heading away from the sub
  if (fleeing) c.heading = -ny * (target!.x - c.x) + nx * (target!.y - c.y) > 0 ? -1 : 1;
  const speed = fleeing ? spec.scuttle : d < spec.notice || c.state === 'rest' ? 0 : spec.walk;

  if (speed) {
    const step = speed * dt * c.heading;
    const at = toSurface(solid, c.x - ny * step, c.y + nx * step, nx, ny);
    if (at) {
      const n = normalAt(solid, at.x, at.y, c.crawl!);
      const k = damp(14, dt);
      nx += (n.nx - nx) * k;
      ny += (n.ny - ny) * k;
      const m = Math.hypot(nx, ny) || 1;
      c.crawl = { nx: (nx /= m), ny: (ny /= m) };
      c.x = at.x;
      c.y = at.y;
    } else c.heading = c.heading === 1 ? -1 : 1;
  }
  c.gait = (c.gait ?? 0) + (speed / spec.walk - (c.gait ?? 0)) * damp(8, dt);
  c.gait = Math.min(1, c.gait);
  c.stride = (c.stride ?? 0) + speed * c.heading * dt * (10 / spec.half);

  const want = Math.atan2(nx, -ny);
  const turn = Math.atan2(Math.sin(want - (c.tilt ?? want)), Math.cos(want - (c.tilt ?? want)));
  c.tilt = (c.tilt ?? want) + turn * damp(10, dt);

  const k = spec.scale(c.tint);
  const reach = Math.ceil(spec.maxDrop * k);
  c.feet = spec.feet.map((foot) => {
    const u = (foot - spec.center[0]) * k;
    const depth = depthOf(solid, c.x - ny * u, c.y + nx * u, nx, ny, reach);
    return clamp((depth ?? 0) / k, -spec.maxDrop, spec.maxDrop);
  });
}
