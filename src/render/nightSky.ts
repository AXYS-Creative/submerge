import { clamp, mulberry32 } from '../util';

const rng = mulberry32(7);
const field = (count: number, size: [number, number], alpha: [number, number]) =>
  Array.from({ length: count }, () => ({
    x: rng(),
    y: rng(),
    size: size[0] + rng() * (size[1] - size[0]),
    alpha: alpha[0] + rng() * (alpha[1] - alpha[0]),
    p: rng() * 6,
    speed: 0.6 + rng() * 1.4,
  }));

const DUST = field(110, [0.35, 0.75], [0.25, 0.7]);
const DIAMONDS = field(36, [1.1, 1.8], [0.55, 0.9]);
const GLINTS = field(7, [3.2, 4.6], [0.7, 0.9]);

const SPRITE = 64;

function sprite(draw: (c: CanvasRenderingContext2D, r: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SPRITE;
  const c = canvas.getContext('2d')!;
  c.translate(SPRITE / 2, SPRITE / 2);
  draw(c, SPRITE / 2);
  return canvas;
}

function halo(c: CanvasRenderingContext2D, r: number, alpha: number) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(215,228,255,${alpha})`);
  g.addColorStop(1, 'rgba(215,228,255,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
}

/** A four-pointed star with curved-in sides; `waist` is how fat its middle is. */
function point4(c: CanvasRenderingContext2D, r: number, waist: number) {
  const w = r * waist;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(w, -w, r, 0);
  c.quadraticCurveTo(w, w, 0, r);
  c.quadraticCurveTo(-w, w, -r, 0);
  c.quadraticCurveTo(-w, -w, 0, -r);
  c.fill();
}

let sprites: { diamond: HTMLCanvasElement; glint: HTMLCanvasElement } | null = null;

const starSprites = () =>
  (sprites ??= {
    diamond: sprite((c, r) => {
      halo(c, r * 0.8, 0.3);
      c.fillStyle = '#FFFFFF';
      point4(c, r, 0.16);
    }),
    glint: sprite((c, r) => {
      halo(c, r * 0.5, 0.4);
      const ray = c.createRadialGradient(0, 0, 0, 0, 0, r);
      ray.addColorStop(0, 'rgba(255,255,255,1)');
      ray.addColorStop(1, 'rgba(200,218,255,0)');
      c.fillStyle = ray;
      point4(c, r, 0.07);
      c.rotate(Math.PI / 4);
      c.globalAlpha = 0.5;
      point4(c, r * 0.42, 0.1);
      c.globalAlpha = 1;
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.arc(0, 0, r * 0.1, 0, Math.PI * 2);
      c.fill();
    }),
  });

let galaxy: HTMLCanvasElement | null = null;

/** A faint band of haze and star dust, painted once. */
function milkyWay() {
  if (galaxy) return galaxy;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const c = canvas.getContext('2d')!;
  const g = mulberry32(53);
  const along = () => {
    const u = g();
    return { u, x: u * 1024, y: 300 - u * 220 + Math.sin(u * 7) * 18 };
  };
  const tones = ['150,170,255', '185,160,245', '140,205,235'];
  for (let i = 0; i < 90; i++) {
    const { u, x, y } = along();
    const r = 30 + g() * 55;
    const cy = y + (g() - 0.5) * 50;
    const tone = tones[i % tones.length];
    const glow = c.createRadialGradient(x, cy, 0, x, cy, r);
    glow.addColorStop(0, `rgba(${tone},${0.035 * Math.sin(u * Math.PI)})`);
    glow.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = glow;
    c.fillRect(x - r, cy - r, r * 2, r * 2);
  }
  for (let i = 0; i < 520; i++) {
    const { u, x, y } = along();
    c.fillStyle = `rgba(225,232,255,${(0.15 + g() * 0.4) * Math.sin(u * Math.PI)})`;
    c.fillRect(x, y + (g() - 0.5) * (g() * 110), 1.2, 1.2);
  }
  return (galaxy = canvas);
}

export interface SkyView {
  ctx: CanvasRenderingContext2D;
  w: number;
  /** Height of one screenful of sky above the waterline. */
  h: number;
  /** How much sky above the waterline is in view. */
  top: number;
  t: number;
  alpha: number;
}

interface Spot {
  x: number;
  y: number;
  r: number;
}

/** Stars on and around the moon are left out so they don't shine through its dark side. */
export function drawStars({ ctx, w, h, top, t, alpha }: SkyView, moon: Spot | null, sparse: boolean) {
  const { diamond, glint } = starSprites();
  const band = h * 0.95;
  if (!sparse) {
    ctx.globalAlpha = alpha;
    ctx.save();
    if (moon) {
      ctx.beginPath();
      ctx.rect(-w, -h * 40, w * 3, h * 40 + h);
      ctx.arc(moon.x, moon.y, moon.r - 2.5, 0, Math.PI * 2);
      ctx.clip('evenodd');
    }
    ctx.drawImage(milkyWay(), 0, -h, w, h * 0.9);
    ctx.restore();
  }
  ctx.fillStyle = '#E4ECFF';
  for (let b = 0; b * band < top; b++) {
    const each = (stars: typeof DUST, draw: (x: number, y: number, size: number, a: number, wink: number) => void) => {
      for (const s of stars) {
        const x = ((s.x + b * 0.37) % 1) * w;
        const y = -(s.y + b) * band;
        if (moon && Math.hypot(x - moon.x, y - moon.y) < moon.r) continue;
        const wink = 0.5 + 0.5 * Math.sin(t * s.speed + s.p + b);
        // dimmer in the haze near the horizon
        const a = alpha * s.alpha * clamp(0.25 - y / (h * 0.35), 0, 1);
        draw(x, y, s.size, a, wink);
      }
    };
    if (!sparse) {
      each(DUST, (x, y, size, a, wink) => {
        ctx.globalAlpha = a * (0.65 + 0.35 * wink);
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    each(sparse ? DIAMONDS.slice(0, 22) : DIAMONDS, (x, y, size, a, wink) => {
      ctx.globalAlpha = a * (0.55 + 0.45 * wink);
      ctx.drawImage(diamond, x - size, y - size, size * 2, size * 2);
    });
    if (!sparse) {
      each(GLINTS, (x, y, size, a, wink) => {
        const r = size * (0.75 + 0.25 * wink);
        ctx.globalAlpha = a * (0.6 + 0.4 * wink);
        ctx.drawImage(glint, x - r, y - r, r * 2, r * 2);
      });
    }
  }
  ctx.globalAlpha = 1;
}

/** Where `t` falls in a pass that happens in some slots of `every` seconds; null between passes. */
function pass(t: number, every: number, chance: number, length: number, seed: number) {
  const slot = Math.floor(t / every);
  const g = mulberry32(slot * 7919 + seed);
  if (g() > chance) return null;
  const u = (t - slot * every - g() * (every - length)) / length;
  return u >= 0 && u <= 1 ? { u, g } : null;
}

const SHOOT_EVERY = 45;
const SHOOT_CHANCE = 0.3;

export function drawShootingStar({ ctx, w, h, t, alpha }: SkyView) {
  const p = pass(t, SHOOT_EVERY, SHOOT_CHANCE, 1.1, 101);
  if (!p) return;
  const { u, g } = p;
  const dir = g() < 0.5 ? -1 : 1;
  const angle = 0.25 + g() * 0.3;
  const run = 220 + g() * 160;
  const x = w * (0.2 + g() * 0.6) + dir * Math.cos(angle) * run * u;
  const y = -h * (0.55 + g() * 0.35) + Math.sin(angle) * run * u;
  const tail = 90 * Math.sin(u * Math.PI);
  if (tail < 1) return;
  const tx = x - dir * Math.cos(angle) * tail;
  const ty = y - Math.sin(angle) * tail;
  const trail = ctx.createLinearGradient(x, y, tx, ty);
  trail.addColorStop(0, 'rgba(255,255,255,0.95)');
  trail.addColorStop(1, 'rgba(170,195,255,0)');
  ctx.globalAlpha = alpha * Math.sin(u * Math.PI);
  ctx.strokeStyle = trail;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.drawImage(starSprites().glint, x - 6, y - 6, 12, 12);
  ctx.globalAlpha = 1;
}

const PLANE_EVERY = 100;
const PLANE_CHANCE = 0.55;
const PLANE_SECONDS = 55;

/** A far-off airliner: only its blinking lights and the faintest trail. */
export function drawAirplane({ ctx, w, h, t, alpha }: SkyView) {
  const p = pass(t, PLANE_EVERY, PLANE_CHANCE, PLANE_SECONDS, 211);
  if (!p) return;
  const { u, g } = p;
  const dir = g() < 0.5 ? -1 : 1;
  const x = dir > 0 ? -40 + (w + 80) * u : w + 40 - (w + 80) * u;
  const rise = (g() - 0.5) * 0.18;
  const y = -h * (0.4 + g() * 0.4) - h * rise * u;
  const slope = (-h * rise) / (w + 80);
  const trail = ctx.createLinearGradient(x, y, x - dir * 70, y - slope * 70);
  trail.addColorStop(0, 'rgba(190,205,240,0.22)');
  trail.addColorStop(1, 'rgba(190,205,240,0)');
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = trail;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - dir * 4, y);
  ctx.lineTo(x - dir * 70, y - slope * 70);
  ctx.stroke();
  const dot = (dx: number, color: string, r: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + dx, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(0, 'rgba(220,228,245,0.7)', 0.9);
  if (t % 1.3 < 0.12) dot(dir * 3, '#FFFFFF', 1.5);
  if ((t + 0.65) % 1.3 < 0.25) dot(-dir * 3, '#FF6A6A', 1.2);
  ctx.globalAlpha = 1;
}

export const MOON_RADIUS = 17;
const MOON_TILT = -0.35;
const CRATERS = [
  { dx: -11, dy: -9, r: 7.5 },
  { dx: 10, dy: 4, r: 10 },
  { dx: -4, dy: 15, r: 5.5 },
  { dx: 14, dy: -14, r: 4 },
  { dx: -19, dy: 6, r: 3.5 },
];

/** An uneven, rimmed crater: a wobbly outline with a darker floor and a lit lip on one side. */
function crater(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number) {
  const n = 9;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const wobble = Math.sin((seed + 1) * 12.9898 + i * 78.233) * 43758.5453;
    const k = 0.78 + 0.4 * (wobble - Math.floor(wobble));
    const a = (i / n) * Math.PI * 2;
    pts.push([x + Math.cos(a) * r * k * 1.08, y + Math.sin(a) * r * k * 0.92]);
  }
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const trace = () => {
    const start = mid(pts[n - 1], pts[0]);
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    for (let i = 0; i < n; i++) {
      const m = mid(pts[i], pts[(i + 1) % n]);
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
    }
    ctx.closePath();
  };
  trace();
  ctx.fillStyle = 'rgba(150,155,182,0.4)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(120,125,155,0.35)';
  ctx.beginPath();
  ctx.arc(x + r * 0.35, y + r * 0.35, r * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  trace();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** `phase` runs 0..1: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number, alpha: number) {
  const lit = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  const R = MOON_RADIUS;
  ctx.save();
  ctx.translate(x, y);
  const reach = 70 + 60 * lit;
  const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, reach);
  glow.addColorStop(0, `rgba(220,230,255,${0.12 + 0.33 * lit})`);
  glow.addColorStop(0.3, `rgba(190,205,245,${0.04 + 0.11 * lit})`);
  glow.addColorStop(1, 'rgba(170,190,240,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, reach, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(MOON_TILT);
  ctx.fillStyle = 'rgba(150,170,225,0.13)';
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();

  if (lit > 0.01) {
    const waning = phase > 0.5;
    if (waning) ctx.scale(-1, 1);
    const edge = Math.cos(phase * Math.PI * 2);
    ctx.beginPath();
    ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2);
    ctx.ellipse(0, 0, R * Math.abs(edge), R, 0, Math.PI / 2, -Math.PI / 2, edge > 0);
    ctx.fillStyle = '#F4F1DC';
    ctx.fill();
    ctx.clip();
    if (waning) ctx.scale(-1, 1);
    CRATERS.forEach((c, i) => crater(ctx, c.dx / 2, c.dy / 2, c.r / 2, i));
  }
  ctx.restore();
}
