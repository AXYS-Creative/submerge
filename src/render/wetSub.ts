import { clamp, mulberry32, type Rng } from '../util';
import { setGlassPass } from '../art/sub';

const STEP = 2.5;
const DRY_START = 10;
const DRY_TIME = 5;
const GRAVITY = 520;
const MAX_DROPS = 30;

interface Path {
  pts: number[];
  t0: number;
  speed: number;
  width: number;
  drip: boolean;
  next: number;
  gain: number;
}

interface Mask {
  key: string;
  x0: number;
  y0: number;
  w: number;
  h: number;
  solid: Uint8Array;
  glass: Uint8Array;
}

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface Ripple {
  x: number;
  y: number;
  age: number;
}

export interface SubPose {
  x: number;
  y: number;
  facing: number;
  tilt: number;
}

let off: HTMLCanvasElement | null = null;

/** Water running down the hull after the sub is hoisted aboard, drawn over whatever skin is worn. */
export class WetSub {
  active = false;
  /** After drying, or after launching, no new wetness until the sub has gone fully under again. */
  needDive = false;
  surface = false;
  age = 0;
  dry = 0;
  drops: Drop[] = [];
  ripples: Ripple[] = [];
  private paths: Path[] = [];
  private mask: Mask | null = null;
  private dark = true;
  private minY = 0;
  private maxY = 0;
  private seed = 1;
  private rng: Rng = Math.random;

  start(surface = false) {
    this.surface = surface;
    this.active = true;
    this.age = 0;
    this.dry = 0;
    this.paths = [];
    this.mask = null;
    this.seed = (Math.random() * 1e9) | 0;
  }

  stop(needDive = false) {
    this.active = false;
    this.needDive = needDive;
    this.drops = [];
    this.ripples = [];
  }

  update(dt: number, mounted: boolean, pose: SubPose, waterY: (x: number) => number) {
    const drip = !this.surface;
    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter((r) => r.age < 0.7);
    for (const d of this.drops) {
      d.vy += GRAVITY * dt;
      d.y += d.vy * dt;
      d.x += d.vx * dt;
    }
    this.drops = this.drops.filter((d) => {
      if (d.y < waterY(d.x)) return true;
      this.ripples.push({ x: d.x, y: waterY(d.x), age: 0 });
      return false;
    });
    if (!this.active) return;
    this.age += dt;
    if (mounted) this.dry += dt;
    if (this.dry > DRY_START + DRY_TIME + 3) {
      this.active = false;
      this.needDive = this.surface;
      return;
    }
    const front = this.front();
    const c = Math.cos(pose.tilt);
    const s = Math.sin(pose.tilt);
    for (const p of this.paths) {
      if (!p.drip || !drip) continue;
      p.next -= dt;
      if (p.next > 0) continue;
      p.next = 1.5 + this.rng() * 2.5;
      const lx = p.pts[p.pts.length - 2];
      const ly = p.pts[p.pts.length - 1] + 1;
      if (ly < front || this.drops.length >= MAX_DROPS) continue;
      this.drops.push({
        x: pose.x + pose.facing * (lx * c - ly * s),
        y: pose.y + lx * s + ly * c,
        vx: 0,
        vy: 10,
        r: 1.1 + this.rng() * 0.9,
      });
    }
  }

  private front() {
    const k = clamp((this.dry - DRY_START) / DRY_TIME, 0, 1);
    return this.minY - 10 + (this.maxY - this.minY + 22) * k;
  }

  /** Draws the sub through `draw`, then lays the wet streaks over it, clipped to its own outline. */
  render(ctx: CanvasRenderingContext2D, skin: string, sig: string, water: { nx: number; ny: number; c: number } | null, draw: (c: CanvasRenderingContext2D) => void) {
    const k = Math.min(Math.hypot(ctx.getTransform().a, ctx.getTransform().b), 4096 / 400);
    const big = skin === 'ulysses';
    const hx = big ? 460 : 100;
    const up = 100;
    const down = 100;
    const w = Math.ceil(2 * hx * k);
    const h = Math.ceil((up + down) * k);
    off ??= document.createElement('canvas');
    if (off.width !== w || off.height !== h) {
      off.width = w;
      off.height = h;
    }
    const o = off.getContext('2d', { willReadFrequently: true })!;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, w, h);
    o.setTransform(k, 0, 0, k, hx * k, up * k);
    draw(o);
    const key = skin + sig + (this.surface ? 's' : 'd');
    if (!this.mask || this.mask.key !== key) this.build(o, key, w, h, k, hx, up, big, draw);
    o.setTransform(k, 0, 0, k, hx * k, up * k);
    o.save();
    o.globalCompositeOperation = 'source-atop';
    if (water) {
      const far = 2000;
      const dx = -water.ny;
      const dy = water.nx;
      const px = water.nx * water.c;
      const py = water.ny * water.c;
      o.beginPath();
      o.moveTo(px - dx * far, py - dy * far);
      o.lineTo(px + dx * far, py + dy * far);
      o.lineTo(px + dx * far - water.nx * far, py + dy * far - water.ny * far);
      o.lineTo(px - dx * far - water.nx * far, py - dy * far - water.ny * far);
      o.closePath();
      o.clip();
    }
    this.paint(o);
    o.restore();
    ctx.drawImage(off, -hx, -up, 2 * hx, up + down);
  }

  private glassAt(x: number, y: number) {
    const m = this.mask!;
    const i = Math.floor(x - m.x0);
    const j = Math.floor(y - m.y0);
    return i >= 0 && j >= 0 && i < m.w && j < m.h && m.glass[j * m.w + i] === 1;
  }

  private solidAt(x: number, y: number) {
    const m = this.mask!;
    const i = Math.floor(x - m.x0);
    const j = Math.floor(y - m.y0);
    return i >= 0 && j >= 0 && i < m.w && j < m.h && m.solid[j * m.w + i] === 1;
  }

  private build(o: CanvasRenderingContext2D, key: string, w: number, h: number, k: number, hx: number, up: number, big: boolean, draw: (c: CanvasRenderingContext2D) => void) {
    o.setTransform(1, 0, 0, 1, 0, 0);
    const px = o.getImageData(0, 0, w, h).data;
    const mw = Math.floor(2 * hx);
    const mh = Math.floor(up + 100);
    const solid = new Uint8Array(mw * mh);
    const glass = new Uint8Array(mw * mh);
    let lum = 0;
    let n = 0;
    let minX = mw;
    let maxX = 0;
    let minY = mh;
    let maxY = 0;
    for (let j = 0; j < mh; j++) {
      for (let i = 0; i < mw; i++) {
        const q = (Math.floor((j + 0.5) * k) * w + Math.floor((i + 0.5) * k)) * 4;
        if (px[q + 3] < 200) continue;
        solid[j * mw + i] = 1;
        lum += (0.2126 * px[q] + 0.7152 * px[q + 1] + 0.0722 * px[q + 2]) / 255;
        n++;
        if (i < minX) minX = i;
        if (i > maxX) maxX = i;
        if (j < minY) minY = j;
        if (j > maxY) maxY = j;
      }
    }
    o.clearRect(0, 0, w, h);
    o.setTransform(k, 0, 0, k, hx * k, up * k);
    setGlassPass(true);
    draw(o);
    setGlassPass(false);
    o.setTransform(1, 0, 0, 1, 0, 0);
    const gx = o.getImageData(0, 0, w, h).data;
    for (let j = 0; j < mh; j++) {
      for (let i = 0; i < mw; i++) {
        if (gx[(Math.floor((j + 0.5) * k) * w + Math.floor((i + 0.5) * k)) * 4 + 3] > 120) glass[j * mw + i] = 1;
      }
    }
    o.clearRect(0, 0, w, h);
    o.setTransform(k, 0, 0, k, hx * k, up * k);
    draw(o);
    this.mask = { key, x0: -hx, y0: -up, w: mw, h: mh, solid, glass };
    this.dark = n > 0 && lum / n < 0.3;
    this.minY = minY - up;
    this.maxY = maxY - up;
    this.paths = [];
    this.rng = mulberry32(this.seed);
    if (n === 0) return;
    const sz = big ? 2.4 : 1;
    const x0 = minX - hx;
    const x1 = maxX - hx;
    for (let i = 0; i < (this.surface ? 0 : big ? 6 : 4); i++) {
      const x = x0 + ((i + 0.2 + this.rng() * 0.6) / (big ? 6 : 4)) * (x1 - x0);
      let y = this.maxY;
      while (y > this.minY && !this.solidAt(x, y)) y -= 1;
      if (y <= this.minY) continue;
      this.paths.push({ pts: [x, y, x, y + 0.01], t0: 0, speed: 1, width: 0, drip: true, next: this.rng() * 0.8, gain: 1 });
    }
    const count = clamp(Math.round((x1 - x0) / (big ? 60 : 20)), 3, 8);
    const height = this.maxY - this.minY;
    for (let i = 0; i < count; i++) {
      const x = x0 + ((i + 0.2 + this.rng() * 0.6) / count) * (x1 - x0);
      const ys = this.minY + height * (this.surface ? 0.05 + this.rng() * 0.35 : 0.48 + this.rng() * 0.2);
      let y = ys;
      while (y < this.maxY && !this.solidAt(x, y)) y += 1;
      if (y >= this.maxY || y - ys > 12) continue;
      const t0 = this.rng() * 1.2;
      const speed = 22 + this.rng() * 14;
      const len = clamp((this.maxY - y) * (0.3 + this.rng() * 0.08), 5, 40);
      this.line(x, y, 0, len, t0, speed, sz, 0, 1);
    }
  }

  private line(x: number, y: number, angle: number, len: number, t0: number, speed: number, sz: number, depth: number, gain: number) {
    const path: Path = { pts: [x, y], t0, speed, width: (1.3 - depth * 0.2) * Math.sqrt(sz), drip: false, next: this.rng() * 0.8, gain };
    const steps = Math.max(2, Math.round(len / STEP));
    const dx = Math.sin(angle) * STEP;
    const dy = Math.cos(angle) * STEP;
    let ended = false;
    for (let i = 0; i < steps; i++) {
      if (!this.solidAt(x + dx, y + dy)) {
        ended = true;
        break;
      }
      x += dx;
      y += dy;
      path.pts.push(x, y);
    }
    if (path.pts.length < 4) return;
    path.drip = ended;
    this.paths.push(path);
    if (depth >= 2 || this.rng() > (depth === 0 ? 0.95 : 0.9)) return;
    const spread = 0.45 + this.rng() * 0.3;
    const t1 = t0 + (path.pts.length / 2 - 1) * (STEP / speed);
    for (const side of [-1, 1]) this.line(x, y, angle + side * spread, len * (0.85 + this.rng() * 0.2), t1, speed, sz, depth + 1, gain * 0.75);
  }

  private dryAlpha(y: number) {
    return clamp((y - this.front()) / 9, 0, 1);
  }

  private paint(o: CanvasRenderingContext2D) {
    o.lineCap = 'butt';
    const base = this.dark ? '215,232,250' : '0,22,46';
    const strength = this.dark ? 0.15 : 0.13;
    for (const p of this.paths) {
      const total = p.pts.length / 2;
      const shown = Math.min(total - 1, ((this.age - p.t0) * p.speed) / STEP);
      for (let i = 0; i < Math.floor(shown); i++) {
        const a = this.dryAlpha(p.pts[i * 2 + 1]);
        if (a <= 0) continue;
        const gl = this.glassAt((p.pts[i * 2] + p.pts[i * 2 + 2]) / 2, (p.pts[i * 2 + 1] + p.pts[i * 2 + 3]) / 2);
        const fade = p.gain * (1 - (i / total) * 0.5) * a;
        o.strokeStyle = gl ? `rgba(255,255,255,${strength * 1.7 * fade})` : `rgba(${base},${strength * fade})`;
        o.lineWidth = p.width;
        o.beginPath();
        o.moveTo(p.pts[i * 2], p.pts[i * 2 + 1]);
        o.lineTo(p.pts[i * 2 + 2], p.pts[i * 2 + 3]);
        o.stroke();
      }
    }
  }
}

/** The falling drops and the rings where they land, in world space. */
export function drawDrops(ctx: CanvasRenderingContext2D, wet: WetSub) {
  for (const d of wet.drops) {
    ctx.fillStyle = 'rgba(176,218,244,0.85)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r * 0.8, d.r * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(d.x - d.r * 0.25, d.y - d.r * 0.35, d.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of wet.ripples) {
    const k = r.age / 0.7;
    ctx.strokeStyle = `rgba(230,245,255,${0.6 * (1 - k)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 2 + k * 7, 0.8 + k * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
