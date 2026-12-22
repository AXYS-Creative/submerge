import { drawSonarGear, drawTransducer } from './shipSonar';
import { mixColor, mulberry32, rrect } from '../util';
import { ISLAND_WIDTH } from '../config';
import { drawTankShape, drawShipPropeller, drawLogo, RECOLORS } from './sub';
import type { SkinId } from '../data/skins';
import { drawCoral } from './coral';
import { drawBones, type BoneKind } from './bones';
import { drawLostSub, LOST_WRECK_SCALE } from './lostSub';
import { CRANE_TIP, SHIP_LAMPS } from './shipMounts';
import { drawIronShip } from './ironShip';

export type DecoKind = 'kelp' | 'giantkelp' | 'coral' | 'rock' | 'stone' | 'starfish' | 'plank' | 'barrel' | 'lungsub' | 'gem' | 'vent' | BoneKind;

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,214,107,${a})`);
  g.addColorStop(1, 'rgba(255,214,107,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export { CRANE_TIP, SHIP_LAMPS };

/** Ship paint by tier, which follows the sub's lowest of plating and oxygen tank level. */
const SHIP_TIERS = [
  {
    hull: '#C9D1DA',
    shade: '#AEB8C4',
    deck: '#8F9AA8',
    dark: '#3E4552',
    accent: '#2AA6C9',
    text: '#3E4552',
  },
  {
    hull: '#7C8594',
    shade: '#656D7B',
    deck: '#4F5764',
    dark: '#2C323C',
    accent: '#2AA6C9',
    text: '#EEF2F6',
  },
  {
    hull: '#F39A3D',
    shade: '#DC7F25',
    deck: '#C96A1B',
    dark: '#3A3F4B',
    accent: '#7A4A1E',
    text: '#4A2A0A',
  },
  {
    hull: '#2A2D35',
    shade: '#1D2026',
    deck: '#14161B',
    dark: '#0E1013',
    accent: '#F28C28',
    text: '#F0F3F8',
  },
  {
    hull: '#3B3A78',
    shade: '#2D2C62',
    deck: '#232250',
    dark: '#17163A',
    accent: '#F2C14E',
    text: '#FFF1C9',
  },
];

const GLASS = '#A8E1F2';

/** Fills the current path and rounds its corners with a same-colour stroke. */
function fillRounded(ctx: CanvasRenderingContext2D, color: string, width = 5) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.fill();
  ctx.stroke();
}

/** How lit the ship's glass is (0 to 1) and which way the light lies in the ship's own space (canvas angle: 0 is forward, -PI/2 is up). */
let shipShine = { k: 1, angle: Math.PI * 1.3 };
export const setShipLight = (k: number, angle: number) => { shipShine = { k, angle }; };

type Pt = [number, number];

/** A closed outline with its corners rounded, resampled every `step` px so a stretch of it can be picked by length. */
function roundedLoop(pts: Pt[], r: number, step = 0.8): Pt[] {
  const coarse: Pt[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i + n - 1) % n];
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const lp = Math.hypot(px - x, py - y);
    const ln = Math.hypot(nx - x, ny - y);
    const rr = Math.min(r, lp / 2, ln / 2);
    const ax = x + ((px - x) / lp) * rr, ay = y + ((py - y) / lp) * rr;
    const bx = x + ((nx - x) / ln) * rr, by = y + ((ny - y) / ln) * rr;
    for (let j = 0; j <= 8; j++) {
      const u = j / 8;
      coarse.push([(1 - u) * (1 - u) * ax + 2 * (1 - u) * u * x + u * u * bx, (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * y + u * u * by]);
    }
  }
  const out: Pt[] = [];
  for (let i = 0; i < coarse.length; i++) {
    const [x0, y0] = coarse[i];
    const [x1, y1] = coarse[(i + 1) % coarse.length];
    const parts = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let j = 0; j < parts; j++) out.push([x0 + ((x1 - x0) * j) / parts, y0 + ((y1 - y0) * j) / parts]);
  }
  return out;
}

/** A reflection that runs along a glass pane's inner edge: it sits where the light points from the pane's middle, is a dot when the light is low or overhead, and stretches around the corner at about 45 degrees. */
function glassShine(ctx: CanvasRenderingContext2D, outline: Pt[], radius: number, cx: number, cy: number, maxLen: number, alpha: number) {
  const { k, angle } = shipShine;
  const u = Math.cos(angle);
  const elev = Math.atan2(-Math.sin(angle), Math.abs(u));
  const fade = clamp01((elev + 0.15) / 0.3) * k;
  if (fade <= 0) return;
  const loop = roundedLoop(outline, radius);
  const n = loop.length;
  const cos = (i: number) => {
    const [x, y] = loop[(i + n) % n];
    const dx = x - cx, dy = y - cy;
    return (dx * Math.cos(angle) + dy * Math.sin(angle)) / (Math.hypot(dx, dy) || 1);
  };
  let bi = 0;
  let best = -2;
  for (let i = 0; i < n; i++) {
    const c = cos(i);
    if (c > best) { best = c; bi = i; }
  }
  const c0 = cos(bi - 1), c2 = cos(bi + 1);
  const bend = c0 - 2 * best + c2;
  const at = bi + (bend < -1e-9 ? Math.max(-0.5, Math.min(0.5, (0.5 * (c0 - c2)) / bend)) : 0);
  const pointAt = (f: number): Pt => {
    const i = Math.floor(f);
    const u = f - i;
    const a = loop[((i % n) + n) % n];
    const b = loop[(((i + 1) % n) + n) % n];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const e = Math.min(Math.max(elev, 0), Math.PI / 2);
  const half = ((0.04 + 0.96 * Math.sin(2 * e)) * maxLen) / 1.6;
  ctx.strokeStyle = `rgba(255,255,255,${alpha * fade})`;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const [sx, sy] = pointAt(at - half);
  ctx.moveTo(sx, sy);
  for (let f = Math.floor(at - half) + 1; f < at + half; f++) {
    const [x, y] = pointAt(f);
    ctx.lineTo(x, y);
  }
  const [ex, ey] = pointAt(at + half);
  ctx.lineTo(ex + 0.001, ey);
  ctx.stroke();
}

/** The reflection along the wheelhouse dome's rim: a dot low on either side, a long arc around 45 degrees, a dot at the top. */
function domeShine(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  const { k, angle } = shipShine;
  const u = Math.cos(angle);
  const elev = Math.atan2(-Math.sin(angle), Math.abs(u));
  const fade = clamp01((elev + 0.15) / 0.3) * k;
  if (fade <= 0) return;
  const e = Math.min(Math.max(elev, 0), Math.PI / 2);
  const mid = u > 0 ? -e : -Math.PI + e;
  const span = 0.12 + 0.98 * Math.sin(2 * e);
  const lo = -Math.PI + 0.3, hi = -0.3;
  const a0 = Math.min(Math.max(mid - span / 2, lo), hi - 0.12);
  const a1 = Math.max(Math.min(mid + span / 2, hi), a0 + 0.12);
  ctx.strokeStyle = `rgba(255,255,255,${alpha * fade})`;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r, a0, a1);
  ctx.stroke();
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Snow resting on the ship's roofs, deck edge, bow rail and masts. */
function drawShipSnow(ctx: CanvasRenderingContext2D) {
  const hullTop = (x: number) => (x <= 120 ? -26 - ((x + 140) * 12) / 260 : -38 + ((x - 120) * 4) / 52);
  const cap = (x0: number, x1: number, edge: (x: number) => number, h: number, seed: number) => {
    const pts: [number, number][] = [];
    for (let x = x0; x <= x1; x += 4) {
      const u = (x - x0) / (x1 - x0);
      const taper = Math.min(1, Math.sin(Math.PI * u) * 3);
      pts.push([x, edge(x) - taper * h * (0.6 + 0.4 * Math.sin(x * 0.5 + seed))]);
    }
    ctx.beginPath();
    ctx.moveTo(x0, edge(x0) + 1);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(x1, edge(x1) + 1);
    ctx.closePath();
    ctx.fillStyle = '#F6FAFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,190,215,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + 2, edge(x0 + 2) + 1.5);
    for (let x = x0 + 2; x <= x1 - 2; x += 4) ctx.lineTo(x, edge(x) + 1.5);
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  cap(-9, 35, () => -98, 5, 1);
  cap(-29, -9, () => -80, 4, 2);
  cap(36, 50, () => -80, 3.5, 3);
  cap(-140, -36, hullTop, 4.5, 4);
  cap(98, 120, hullTop, 3.5, 5);
  cap(127, 165, (x) => hullTop(x) - 12.5, 3.5, 6);
  cap(-122, -114, () => -112, 3, 7);
  cap(3, 13, () => -124.5, 3, 8);
  ctx.restore();
}

export function drawShip(ctx: CanvasRenderingContext2D, t: number, facing: 1 | -1 = 1, night = 0, tier = 0, oxygen = 0, alert = 0, prop = 0, propLevel = 0, skin: SkinId = 'standard', snow = false, sonar = 0, lamps = 0) {
  if (skin === 'sm13') return drawIronShip(ctx, t, facing, night, oxygen, alert, prop, propLevel, sonar, lamps);
  const c = SHIP_TIERS[tier];
  const gate = skin === 'oceangate';
  const cabin = gate ? { hull: '#E9EDF2', deck: '#D3DAE3' } : { hull: c.hull, deck: c.deck };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Stern A-frame crane
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-118, -26);
  ctx.lineTo(-118, -112);
  ctx.lineTo(CRANE_TIP.x, CRANE_TIP.y);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-90, -26);
  ctx.lineTo(-118, -98);
  ctx.stroke();
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-118, -112);
  ctx.lineTo(CRANE_TIP.x + 14, CRANE_TIP.y);
  ctx.stroke();
  ctx.fillStyle = c.dark;
  ctx.beginPath();
  ctx.arc(CRANE_TIP.x, CRANE_TIP.y, 5, 0, Math.PI * 2);
  ctx.fill();

  // Mast
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(8, -98);
  ctx.lineTo(8, -124);
  ctx.stroke();
  // Flybridge and wheelhouse, with a raked front
  ctx.fillStyle = c.hull;
  ctx.beginPath();
  ctx.moveTo(-14, -80);
  ctx.lineTo(-8, -98);
  ctx.lineTo(34, -98);
  ctx.lineTo(50, -80);
  ctx.closePath();
  fillRounded(ctx, cabin.hull);
  ctx.fillStyle = '#EEF2F6';
  ctx.beginPath();
  ctx.arc(24, -98, 7, Math.PI, 0);
  ctx.fill();
  domeShine(ctx, 24, -98, 4.2, 0.9);
  drawSonarGear(ctx, t, sonar, c.accent);
  ctx.fillStyle = c.deck;
  ctx.beginPath();
  ctx.moveTo(-38, -30);
  ctx.lineTo(-28, -80);
  ctx.lineTo(50, -80);
  ctx.lineTo(92, -50);
  ctx.lineTo(98, -30);
  ctx.closePath();
  fillRounded(ctx, cabin.deck);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(-28, -80);
  ctx.lineTo(50, -80);
  ctx.lineTo(54, -74);
  ctx.lineTo(-30, -74);
  ctx.closePath();
  ctx.fill();
  const lit = night > 0.3;
  const glass = lit ? '#FFD66B' : GLASS;
  const shine = lit ? 0.55 : 0.9;
  for (const x of [-25, 1, 27]) {
    ctx.fillStyle = cabin.hull;
    rrect(ctx, x - 1.5, -69.5, 25, 15, 6);
    ctx.fill();
    ctx.fillStyle = glass;
    rrect(ctx, x, -68, 22, 12, 4.5);
    ctx.fill();
    if (night > 0) glow(ctx, x + 11, -62, 40, 0.4 * night);
    glassShine(ctx, [[x + 3, -65], [x + 19, -65], [x + 19, -59], [x + 3, -59]], 2.5, x + 11, -62, 20, shine);
  }
  ctx.beginPath();
  ctx.moveTo(62, -68);
  ctx.lineTo(80, -56);
  ctx.lineTo(62, -56);
  ctx.closePath();
  fillRounded(ctx, glass, 3);
  glassShine(ctx, [[64.5, -64.6], [74.7, -58.5], [64.5, -58.5]], 1.5, 66.4, -60.5, 9, shine);

  for (const l of SHIP_LAMPS) {
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y + 12);
    ctx.lineTo(l.x, l.y);
    ctx.stroke();
    ctx.fillStyle = c.dark;
    rrect(ctx, l.x - 5, l.y - 5, 10, 8, 3);
    ctx.fill();
    ctx.fillStyle = lamps > 0.5 ? '#FFF6D8' : '#8A93A3';
    ctx.beginPath();
    ctx.arc(l.x + l.dir * 2, l.y - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (lamps > 0) glow(ctx, l.x + l.dir * 2, l.y - 1, 26, 0.6 * lamps);
  }

  if (night > 0) {
    glow(ctx, CRANE_TIP.x, CRANE_TIP.y, 30, 0.5 * night);
    ctx.fillStyle = '#FFD66B';
    ctx.beginPath();
    ctx.arc(CRANE_TIP.x, CRANE_TIP.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const beaconOn = night > 0.5;
  if (beaconOn) glow(ctx, 8, -127, 30, 0.5);
  ctx.fillStyle = beaconOn ? '#FFD66B' : c.accent;
  ctx.beginPath();
  ctx.arc(8, -127, 3.5, 0, Math.PI * 2);
  ctx.fill();
  if (alert > 0.02) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 8);
    glow(ctx, 8, -127, 26 + 22 * pulse, alert);
    ctx.fillStyle = '#FFD34D';
    ctx.beginPath();
    ctx.arc(8, -127, 4 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,211,77,${alert * (1 - pulse)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(8, -127, 8 + 12 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cargo oxygen tanks on the aft deck, drawn like the sub's tank
  const recolor = RECOLORS[skin];
  for (const cx of [-80, -64, -48]) {
    ctx.save();
    ctx.translate(cx - 26.5, -6);
    ctx.rotate(Math.PI / 2);
    drawTankShape(ctx, oxygen, recolor?.plating.band ?? c.accent, recolor?.tank);
    ctx.restore();
  }

  // Life preserver on the wheelhouse wall
  ctx.lineCap = 'butt';
  ctx.strokeStyle = c.dark;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(74, -45, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = i % 2 ? '#E5484D' : '#F4FAFF';
    ctx.beginPath();
    ctx.arc(74, -45, 6.5, (i * Math.PI) / 2 + 0.3, ((i + 1) * Math.PI) / 2 + 0.3);
    ctx.stroke();
  }
  ctx.lineCap = 'round';

  // Bow rail
  const hullTop = (x: number) => -38 + ((x - 120) * 4) / 52;
  ctx.strokeStyle = gate ? '#B9C2CD' : c.deck;
  ctx.lineWidth = 2;
  for (const x of [128, 140, 152, 164]) {
    ctx.beginPath();
    ctx.moveTo(x, hullTop(x) + 2);
    ctx.lineTo(x, hullTop(x) - 12);
    ctx.stroke();
  }
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(128, hullTop(128) - 12);
  ctx.lineTo(164, hullTop(164) - 12);
  ctx.stroke();

  // Hull: angular, with a raked bow
  ctx.fillStyle = c.hull;
  ctx.beginPath();
  ctx.moveTo(-140, -26);
  ctx.lineTo(120, -38);
  ctx.lineTo(172, -34);
  ctx.lineTo(110, 26);
  ctx.lineTo(-122, 26);
  ctx.lineTo(-140, 6);
  ctx.closePath();
  fillRounded(ctx, skin === 'oceangate' ? '#F1F4F8' : c.hull, 7);
  ctx.beginPath();
  ctx.moveTo(-135, 12);
  ctx.lineTo(125, 12);
  ctx.lineTo(110, 26);
  ctx.lineTo(-122, 26);
  ctx.closePath();
  fillRounded(ctx, skin === 'oceangate' ? '#F1F4F8' : c.shade, 7);

  for (const x of [-104, -80, -56]) {
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(x, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(x, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${shine})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, 0, 2.6, Math.PI * 1.1, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-139, -12);
  ctx.lineTo(160, -26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-140, -26);
  ctx.lineTo(120, -38);
  ctx.lineTo(172, -34);
  ctx.stroke();

  drawTransducer(ctx, sonar, c.dark, tier === 2 ? '#FFD66B' : c.accent);
  drawShipPropeller(ctx, prop, propLevel, c.dark, c.accent);
  if (snow) drawShipSnow(ctx);

  if (skin === 'oceangate') {
    ctx.save();
    ctx.translate(56, 0);
    ctx.rotate(-0.06);
    ctx.scale(facing, 1);
    ctx.fillStyle = '#F1F4F8';
    rrect(ctx, -40.5, -15, 81, 30, 6);
    ctx.fill();
    drawLogo(ctx, 72);
    ctx.restore();
    return;
  }
  ctx.fillStyle = c.text;
  ctx.font = '600 13px Fredoka, Nunito, sans-serif';
  const label = 'SUBMERGE';
  ctx.save();
  ctx.translate(20 + ctx.measureText(label).width / 2, 5);
  ctx.scale(facing, 1);
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

/** Where the dock's slanted poles meet the water, as offsets from the island center; they run on down into the underwater mountain. */
export const dockPoles = (w: number) => [0.5, 0.7, 0.9].map((f) => 250 * w - 100 + 250 * f + 5);

const SAND_CURVE: [number, number][][] = [
  [[-250, 6], [-160, -62], [0, -66]],
  [[0, -66], [170, -62], [250, 6]],
];

/** The sand's top edge (y) at x in the island's original, unstretched width. */
function sandY(x: number) {
  const [p0, p1, p2] = SAND_CURVE[x < 0 ? 0 : 1];
  const at = (t: number, k: 0 | 1) => (1 - t) * (1 - t) * p0[k] + 2 * (1 - t) * t * p1[k] + t * t * p2[k];
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid, 0) < x) lo = mid;
    else hi = mid;
  }
  return at((lo + hi) / 2, 1);
}

export function drawIsland(ctx: CanvasRenderingContext2D, t: number, name: string, night = 0, width = ISLAND_WIDTH, labelled = true) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const d = (c: string) => (night > 0 ? mixColor(c, '#0B1430', night * 0.55) : c);
  const glass = (x: number, y: number, w: number, h: number) => {
    if (night > 0.05) {
      const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 1, x + w / 2, y + h / 2, w * 2.2);
      glow.addColorStop(0, `rgba(255,214,120,${0.55 * night})`);
      glow.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - w * 2, y - w * 2, w * 5, h + w * 4);
    }
    ctx.fillStyle = night > 0.05 ? mixColor('#BFE8F2', '#FFD36B', night) : '#BFE8F2';
    rrect(ctx, x, y, w, h, 2);
    ctx.fill();
  };

  ctx.save();
  ctx.scale(width, 1);
  ctx.fillStyle = d('#F5D58A');
  ctx.beginPath();
  ctx.moveTo(-250, 6);
  ctx.quadraticCurveTo(-160, -62, 0, -66);
  ctx.quadraticCurveTo(170, -62, 250, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = d('#6CC57A');
  ctx.beginPath();
  ctx.moveTo(-170, sandY(-170));
  ctx.quadraticCurveTo(-60, -96, 40, -70);
  ctx.quadraticCurveTo(110, -60, 150, sandY(150));
  for (let x = 145; x > -170; x -= 5) ctx.lineTo(x, sandY(x));
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const reach = 250 * width;
  const deckL = reach - 100;
  const deckR = reach + 150;
  const deckY = -9;
  ctx.fillStyle = d('#6B4A2B');
  ctx.strokeStyle = d('#6B4A2B');
  ctx.lineWidth = 9;
  for (const off of dockPoles(width)) {
    ctx.beginPath();
    ctx.moveTo(off, -4);
    ctx.lineTo(off - 8, 6);
    ctx.stroke();
  }
  ctx.fillStyle = d('#B98A55');
  rrect(ctx, deckL, deckY, deckR - deckL, 7, 2);
  ctx.fill();
  ctx.strokeStyle = d('#8A6238');
  ctx.lineWidth = 1.5;
  for (let x = deckL + 12; x < deckR; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, deckY);
    ctx.lineTo(x, deckY + 7);
    ctx.stroke();
  }
  ctx.fillStyle = d('#7A5330');
  rrect(ctx, deckR - 8, deckY - 26, 7, 28, 2);
  ctx.fill();
  if (night > 0.05) {
    const glow = ctx.createRadialGradient(deckR - 4, deckY - 30, 1, deckR - 4, deckY - 30, 34);
    glow.addColorStop(0, `rgba(255,214,120,${0.5 * night})`);
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(deckR - 40, deckY - 66, 72, 72);
  }
  ctx.fillStyle = night > 0.05 ? mixColor('#E8E0C8', '#FFD36B', night) : '#E8E0C8';
  rrect(ctx, deckR - 9, deckY - 36, 9, 10, 3);
  ctx.fill();

  const spread = 170 * (width - 1);
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const gy = (x: number) => sandY(x / width) + 3;
  if (spread) {
    palm(ctx, -150 - spread - 20, gy(-150 - spread - 20), -0.7, t, d, h % 3);
    palm(ctx, -150 - spread + 20, gy(-150 - spread + 20), 1, t + 2, d, (h + 2) % 3);
    palm(ctx, 180 + spread - 20, gy(180 + spread - 20), -0.8, t + 1, d, (h + 1 + ((h >>> 3) % 2)) % 3);
    palm(ctx, 180 + spread + 18, gy(180 + spread + 18), 0.9, t + 3, d, (h >>> 2) % 3);
  } else {
    palm(ctx, -120, gy(-120), 1, t, d, h % 3);
    palm(ctx, 150, gy(150), -0.8, t + 1, d, (h + 1 + ((h >>> 3) % 2)) % 3);
  }

  const small = width < ISLAND_WIDTH;
  const only = small ? h % 3 : -1;
  if (!small || only === 1) {
    ctx.save();
    ctx.translate(small ? 30 : -170, small ? -58 : -60);
    ctx.scale(0.78, 0.78);
    drawBungalow(ctx, d, glass);
    ctx.restore();
  }
  if (!small || only === 2) {
    ctx.save();
    ctx.translate(small ? 20 : 235, small ? -54 : -52);
    ctx.scale(0.85, 0.85);
    drawStiltCabin(ctx, d, glass);
    ctx.restore();
  }
  if (!small || only === 0) drawShopHut(ctx, d, glass);

  if (!labelled) return;
  ctx.font = '700 22px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20,36,90,0.85)';
  ctx.strokeText(name, 30, small && only ? -162 : -166);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(name, 30, small && only ? -162 : -166);
  ctx.textAlign = 'left';
}

function drawShopHut(ctx: CanvasRenderingContext2D, d: (c: string) => string, glass: (x: number, y: number, w: number, h: number) => void) {
  const fill = (c: string, pts: [number, number][]) => {
    ctx.fillStyle = d(c);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  const bar = (c: string, x: number, y: number, w: number, h: number, r = 1) => {
    ctx.fillStyle = d(c);
    rrect(ctx, x, y, w, h, r);
    ctx.fill();
  };
  const line = (c: string, lw: number, x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = d(c);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const window = (x: number, y: number, w: number, h: number) => {
    bar('#5A2C20', x - 2, y - 2, w + 4, h + 4, 2);
    glass(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.55, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w * 0.2, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    line('#5A2C20', 1.5, x + w / 2, y, x + w / 2, y + h);
  };

  ctx.fillStyle = 'rgba(90,60,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(33, -55, 62, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  bar('#E3BE84', -22, -69, 62, 14, 0);
  bar('#6A3426', 40, -69, 46, 14, 0);
  for (let x = -16; x < 40; x += 9) line('#C49A62', 1.5, x, -69, x, -55);
  for (const x of [-20, -2, 16, 44, 62, 82]) bar('#5A2C20', x - 3, -70, 6, 15, 1);
  ctx.fillStyle = d('#F5D58A');
  for (let x = -22; x <= 86; x += 12) {
    ctx.beginPath();
    ctx.ellipse(x, -54, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  bar('#F2D9A6', -20, -114, 104, 40, 0);
  for (let x = -12; x < 84; x += 8) line('#E2C48C', 1, x, -114, x, -74);
  ctx.fillStyle = 'rgba(60,30,10,0.18)';
  ctx.fillRect(-20, -114, 104, 5);

  window(-10, -110, 22, 20);
  window(45, -108, 10, 20);
  window(64, -108, 10, 20);
  bar('#7A4B2E', 22, -104, 16, 30, 3);
  bar('#8F5E3C', 25, -101, 10, 11, 2);
  bar('#8F5E3C', 25, -87, 10, 11, 2);
  ctx.fillStyle = d('#F2C35B');
  ctx.beginPath();
  ctx.arc(35, -85, 1.3, 0, Math.PI * 2);
  ctx.fill();

  bar('#6B3A2A', -24, -75, 114, 7, 2);
  line('#8A5238', 1.5, -23, -74, 89, -74);
  bar('#9A6A44', 21, -68, 18, 4, 1);
  bar('#8A5C3A', 23, -64, 14, 4, 1);
  for (const [x0, w] of [[-22, 42], [40, 46]]) {
    for (let x = x0 + 3; x < x0 + w; x += 5) line('#8A5238', 2, x, -84, x, -76);
    bar('#5A2C20', x0, -87, w, 3, 1);
    bar('#5A2C20', x0, -78, w, 2.5, 1);
    bar('#5A2C20', x0 - 1, -89, 4, 15, 1);
    bar('#5A2C20', x0 + w - 3, -89, 4, 15, 1);
  }

  const edgeL: [number, number][] = [[-32, -112], [8, -150]];
  const edgeR: [number, number][] = [[25, -114], [53, -150]];
  const mix = (f: number): [[number, number], [number, number]] => [
    [edgeL[0][0] + (edgeL[1][0] - edgeL[0][0]) * f, edgeL[0][1] + (edgeL[1][1] - edgeL[0][1]) * f],
    [edgeR[0][0] + (edgeR[1][0] - edgeR[0][0]) * f, edgeR[0][1] + (edgeR[1][1] - edgeR[0][1]) * f],
  ];
  fill('#D9772E', [edgeL[0], edgeL[1], edgeR[1], edgeR[0]]);
  for (const [f0, f1] of [[0.12, 0.3], [0.5, 0.68]]) {
    const [a0, b0] = mix(f0);
    const [a1, b1] = mix(f1);
    fill('#E88B3A', [a0, a1, b1, b0]);
  }
  for (const f of [0.3, 0.5, 0.68, 0.86]) {
    const [a, b] = mix(f);
    line('#B9622A', 1.5, a[0], a[1], b[0], b[1]);
  }
  fill('#A94F1F', [[-32, -112], [25, -114], [25, -109], [-32, -106]]);

  fill('#F6DDA8', [[14, -113], [53, -153], [92, -113]]);
  fill('#8B4A24', [[24, -114], [53, -146], [82, -114]]);
  line('#C98B52', 2.5, 53, -146, 53, -114);
  line('#C98B52', 2, 38, -130, 38, -114);
  line('#C98B52', 2, 68, -130, 68, -114);
  bar('#A94F1F', 14, -115, 78, 4, 1);
  bar('#C98B52', 39, -132, 28, 13, 3);
  ctx.fillStyle = d('#4A2A18');
  ctx.font = '700 10px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SHOP', 53, -122);
}

function drawBungalow(ctx: CanvasRenderingContext2D, d: (c: string) => string, glass: (x: number, y: number, w: number, h: number) => void) {
  const fill = (c: string, pts: [number, number][]) => {
    ctx.fillStyle = d(c);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  const bar = (c: string, x: number, y: number, w: number, h: number, r = 1) => {
    ctx.fillStyle = d(c);
    rrect(ctx, x, y, w, h, r);
    ctx.fill();
  };
  const wood = '#8A5232';
  const gold = '#E8A93A';

  ctx.fillStyle = 'rgba(90,60,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 1, 62, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const x of [-50, -30, 4, 30, 52]) bar('#6A3A22', x - 3, -18, 6, 18, 1);
  bar('#7A4B2E', -30, -20, 62, 18, 0);

  bar(wood, -36, -64, 72, 42, 0);
  bar('#6A3A22', -36, -64, 72, 4, 0);
  const pane = (x: number, y: number, w: number, h: number) => {
    bar('#5A2C20', x - 2, y - 2, w + 4, h + 4, 1);
    glass(x, y, w, h);
  };
  pane(-28.25, -53, 16.5, 24);
  pane(8.625, -53, 21.75, 24);
  ctx.strokeStyle = d('#5A2C20');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -53);
  ctx.lineTo(-20, -29);
  ctx.moveTo(-28.25, -41);
  ctx.lineTo(-11.75, -41);
  ctx.moveTo(15.9, -53);
  ctx.lineTo(15.9, -29);
  ctx.moveTo(23.1, -53);
  ctx.lineTo(23.1, -29);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(25, -35);
  ctx.lineTo(30.4, -42);
  ctx.lineTo(30.4, -35);
  ctx.closePath();
  ctx.fill();

  bar(gold, -56, -24, 28, 5, 1);
  bar(gold, -6, -24, 66, 5, 1);
  bar('#B9782A', -6, -19, 66, 3, 0);
  for (let i = 0; i < 3; i++) {
    bar(gold, -26 - i * 4 + 6, -19 + i * 5, 24, 5, 1);
    bar('#B9782A', -26 - i * 4 + 6, -14 + i * 5, 24, 1.5, 0);
  }
  for (const [x0, x1] of [[-56, -36], [36, 58]]) {
    bar(wood, x0, -36, x1 - x0, 3, 1);
    bar(wood, x0, -28, x1 - x0, 2.5, 1);
    ctx.strokeStyle = d(wood);
    ctx.lineWidth = 2;
    for (let x = x0 + 3; x < x1; x += 5) {
      ctx.beginPath();
      ctx.moveTo(x, -36);
      ctx.lineTo(x, -25);
      ctx.stroke();
    }
  }
  for (const x of [-52, 40, 54]) bar(wood, x - 2, -66, 4, 44, 1);

  fill('#F2C84E', [[-70, -62], [-13, -87], [23, -87], [32, -62]]);
  fill('#C9902E', [[23, -87], [70, -62], [32, -62]]);
  fill('#D9A63A', [[-70, -62], [70, -62], [70, -59], [-70, -59]]);
  bar(wood, -19, -93, 38, 7, 0);
  bar('#6A3A22', -19, -88, 38, 2, 0);
  fill('#F5CF55', [[0, -114], [-22, -93], [22, -93]]);
  fill('#C9902E', [[0, -114], [22, -93], [4, -93]]);
}

function drawStiltCabin(ctx: CanvasRenderingContext2D, d: (c: string) => string, glass: (x: number, y: number, w: number, h: number) => void) {
  const fill = (c: string, pts: [number, number][]) => {
    ctx.fillStyle = d(c);
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  const bar = (c: string, x: number, y: number, w: number, h: number, r = 1) => {
    ctx.fillStyle = d(c);
    rrect(ctx, x, y, w, h, r);
    ctx.fill();
  };
  const line = (c: string, lw: number, x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = d(c);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const wood = '#6A3A22';

  ctx.fillStyle = 'rgba(90,60,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(10, 12, 62, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  bar(wood, 15, -14, 4, 16, 1);
  bar(wood, -39, -12, 5, 26, 1);
  bar(wood, -6, -10, 6, 24, 1);
  bar(wood, 56, -10, 4, 18, 1);

  fill('#D9A869', [[-44, -25], [64, -23], [57, -14], [-35, -12]]);
  fill('#8A5232', [[-35, -12], [57, -14], [57, -10], [-35, -8]]);

  fill('#A8502E', [[-41, -58], [-20, -60], [-20, -25], [-41, -27]]);
  for (const x of [-35, -29, -24]) line('#8A3E22', 1, x, -58, x, -27);
  bar('#E49A58', -37, -53, 6, 17, 1);
  glass(-36, -52, 4, 15);
  bar('#D9923E', -20, -60, 59, 35, 0);
  for (const x of [-12, 24, 32, 36]) line('#B9742E', 1, x, -60, x, -25);
  bar('#E49A58', -16, -58, 13, 21, 1);
  glass(-15, -57, 11, 19);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(-9, -57);
  ctx.lineTo(-4, -57);
  ctx.lineTo(-13, -38);
  ctx.lineTo(-15, -38);
  ctx.closePath();
  ctx.fill();
  bar('#E49A58', 30, -54, 7, 18, 1);
  glass(31, -53, 5, 16);

  bar('#5A2530', 4, -58, 16, 33, 0);
  for (const [x, w] of [[-4, 8], [21, 8]]) {
    bar('#F7D246', x, -58, w, 33, 1);
    line('#E0782A', 1.2, x + 1, -53, x + w - 1, -35);
    line('#E0782A', 1.2, x + w - 1, -53, x + 1, -35);
  }

  for (const [x0, x1] of [[-17, 17], [37, 58]]) {
    bar(wood, x0, -40, x1 - x0, 2.5, 1);
    bar(wood, x0, -32, x1 - x0, 2, 1);
    bar(wood, x0 - 1, -42, 3, 18, 1);
    bar(wood, x1 - 2, -42, 3, 18, 1);
  }
  bar(wood, 2, -42, 3, 18, 1);

  for (let i = 0; i < 5; i++) {
    bar(wood, 20 + i * 5.5, -18 + i * 6, 24, 3, 1);
    bar('#4A2A18', 20 + i * 5.5, -15 + i * 6, 24, 1.5, 0);
  }
  line(wood, 2.5, 17, -38, 69, 6);
  line(wood, 2.5, 37, -36, 69, 8);
  bar(wood, 67, -2, 4, 16, 1);

  const fringe: [number, number][] = [[-54, -62]];
  for (let x = -54; x <= 54; x += 6) fringe.push([x + 3, -50 + (x % 12 ? 0 : 3)], [x + 6, -54]);
  fringe.push([54, -62]);
  fill('#F2D04A', [[-53, -56], [-12, -98], [20, -102], [10, -62]]);
  fill('#E8BE3A', [[-30, -80], [-12, -98], [20, -102], [14, -84]]);
  fill('#F2D04A', [[2, -62], [21, -105], [55, -58]]);
  fill('#C9822E', [[12, -64], [21, -94], [44, -60]]);
  line('#A8662A', 1, 21, -94, 21, -64);
  line('#A8662A', 1, 32, -80, 32, -62);
  fill('#F2D04A', fringe);
  fill('#C9A12E', [[-52, -60], [54, -60], [54, -57], [-52, -57]]);
}

interface PalmStyle {
  height: number;
  topDx: number;
  bendDx: number;
  base: number;
  tip: number;
  fronds: number;
  len: number;
  spread: number;
  droop: number;
  coconuts: boolean;
}

const PALMS: PalmStyle[] = [
  {
    height: 96,
    topDx: 14,
    bendDx: -4,
    base: 13,
    tip: 7,
    fronds: 7,
    len: 50,
    spread: 1.9,
    droop: 0.35,
    coconuts: false,
  },
  {
    height: 84,
    topDx: 52,
    bendDx: 6,
    base: 12,
    tip: 6.5,
    fronds: 6,
    len: 46,
    spread: 1.7,
    droop: 0.2,
    coconuts: true,
  },
  {
    height: 64,
    topDx: 5,
    bendDx: 3,
    base: 10,
    tip: 6,
    fronds: 8,
    len: 38,
    spread: 2.1,
    droop: 0.5,
    coconuts: false,
  },
];

function palmFrond(ctx: CanvasRenderingContext2D, angle: number, len: number, droop: number, dark: string, light: string, vein: string) {
  const N = 14;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const bend = droop * len * (0.4 + Math.abs(dx) * 0.6);
  const mid: [number, number][] = [];
  const up: [number, number][] = [];
  const lo: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const px = dx * len * u;
    const py = dy * len * u + bend * u * u;
    const tx = dx * len;
    const ty = dy * len + 2 * bend * u;
    const m = Math.hypot(tx, ty) || 1;
    const nx = -ty / m;
    const ny = tx / m;
    let w = 9 * Math.sin(Math.PI * Math.pow(u, 0.75)) * (1 - 0.25 * u);
    if (u > 0.4 && i < N) w *= i % 2 ? 1.18 : 0.78;
    mid.push([px, py]);
    up.push([px + nx * w, py + ny * w]);
    lo.push([px - nx * w, py - ny * w]);
  }
  const poly = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const upperIsTop = up[N >> 1][1] < lo[N >> 1][1];
  const top = upperIsTop ? up : lo;
  const bottom = upperIsTop ? lo : up;
  ctx.fillStyle = dark;
  poly([...top, ...bottom.slice().reverse()]);
  ctx.fill();
  ctx.fillStyle = light;
  poly([...top, ...mid.slice().reverse()]);
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = 1;
  ctx.beginPath();
  mid.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function palm(ctx: CanvasRenderingContext2D, x: number, y: number, lean: number, t: number, d: (c: string) => string = (c) => c, variant = 0) {
  const st = PALMS[variant % PALMS.length];
  const topX = x + lean * st.topDx;
  const topY = y - st.height;
  const cx = x + lean * st.bendDx;
  const cy = y - st.height * 0.55;
  const at = (k: number): [number, number, number, number] => {
    const px = (1 - k) * (1 - k) * x + 2 * (1 - k) * k * cx + k * k * topX;
    const py = (1 - k) * (1 - k) * y + 2 * (1 - k) * k * cy + k * k * topY;
    const tx = 2 * (1 - k) * (cx - x) + 2 * k * (topX - cx);
    const ty = 2 * (1 - k) * (cy - y) + 2 * k * (topY - cy);
    const m = Math.hypot(tx, ty) || 1;
    return [px, py, -ty / m, tx / m];
  };
  const STEPS = 16;
  const half = (k: number) => (st.base + (st.tip - st.base) * k) / 2;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= STEPS; i++) {
    const k = i / STEPS;
    const [px, py, nx, ny] = at(k);
    left.push([px + nx * half(k), py + ny * half(k)]);
    right.push([px - nx * half(k), py - ny * half(k)]);
  }
  ctx.fillStyle = d('#8F5B2C');
  ctx.beginPath();
  [...left, ...right.slice().reverse()].forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fill();
  const rings = 9;
  for (let r = 0; r < rings; r++) {
    const k = 0.04 + (r / rings) * 0.92;
    const [px, py, nx, ny] = at(k);
    const h = half(k);
    ctx.strokeStyle = d('#6E4220');
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(px + nx * h, py + ny * h);
    ctx.quadraticCurveTo(px + ny * h * 0.5, py - nx * h * 0.5, px - nx * h, py - ny * h);
    ctx.stroke();
    ctx.strokeStyle = d('#B07A44');
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + nx * h * 0.8, py + ny * h * 0.8 - 4);
    ctx.lineTo(px + nx * h * 0.2, py + ny * h * 0.2 - 4);
    ctx.stroke();
  }

  const n = st.fronds;
  const sway = Math.sin(t * 1.4) * 0.06;
  const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => Math.abs(q - (n - 1) / 2) - Math.abs(p - (n - 1) / 2));
  ctx.save();
  ctx.translate(topX, topY);
  if (st.coconuts) {
    ctx.fillStyle = d('#5A3820');
    for (const [dx, dy] of [[-5, 4], [4, 6], [0, 9]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const i of order) {
    const f = n > 1 ? i / (n - 1) - 0.5 : 0;
    const a = -Math.PI / 2 + f * 2 * st.spread + sway * (1 + Math.abs(f));
    const len = st.len * (1 - 0.18 * (1 - Math.abs(f) * 2) + (i % 2 ? 0.06 : -0.04));
    palmFrond(ctx, a, len, st.droop, d(i % 2 ? '#4E9E4A' : '#5BAE4C'), d(i % 2 ? '#8FC63F' : '#A4D548'), d('#3E7F34'));
  }
  ctx.restore();
}

interface CloudShape {
  width: number;
  puffs: { x: number; y: number; r: number }[];
  /** Baseline height in the sky, 0..1. */
  height: number;
  /** Underside bumps (flat-bottomed clouds only): y of each point along the bottom, evenly spaced. */
  bottom?: number[];
}

const clouds = new Map<number, CloudShape>();

/** A cloud's shape is generated once per seed: poofy puffs along a mostly flat bottom, in widths from small to very wide. */
export function cloudShape(seed: number): CloudShape {
  let shape = clouds.get(seed);
  if (shape) return shape;
  const rnd = mulberry32(seed * 7919 + 13);
  const width = 90 + Math.pow(rnd(), 1.4) * 330;
  const n = Math.max(4, Math.round(width / 34));
  const flat = seed % 2 === 1;
  const puffs: CloudShape['puffs'] = [{ x: 12, y: -12, r: 12 }, { x: width - 12, y: -12, r: 12 }];
  for (let j = 0; j < n; j++) {
    const u = (j + 0.5) / n;
    const envelope = Math.pow(Math.sin(Math.PI * u), 0.7);
    const r = (15 + rnd() * 15) * (0.55 + 0.9 * envelope);
    puffs.push({
      x: u * width + (rnd() - 0.5) * 10,
      y: flat ? -r * 0.85 - rnd() * 4 : -r * 0.55 - rnd() * 6,
      r,
    });
  }
  const crown = 12 + rnd() * 14;
  puffs.push({
    x: width * (0.35 + rnd() * 0.3),
    y: -crown * 1.5 - 6,
    r: crown * 1.2,
  });
  const bottom = flat ? Array.from({ length: Math.max(3, Math.round(width / 40)) + 1 }, () => 3 + rnd() * 4) : undefined;
  shape = { width, puffs, height: rnd(), bottom };
  clouds.set(seed, shape);
  return shape;
}

export function drawCloud(ctx: CanvasRenderingContext2D, seed: number, color = '#FFFFFF') {
  const { width, puffs, bottom } = cloudShape(seed);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(12, -14);
  ctx.lineTo(width - 12, -14);
  if (bottom) {
    const span = (width - 24) / (bottom.length - 1);
    ctx.lineTo(width - 12, bottom[bottom.length - 1] - 3);
    for (let k = bottom.length - 2; k >= 0; k--) {
      const x = 12 + k * span;
      ctx.quadraticCurveTo(x + span / 2, Math.max(bottom[k], bottom[k + 1]) + 3, x, bottom[k] - 3);
    }
  } else {
    ctx.lineTo(width - 12, -2);
    ctx.quadraticCurveTo(width / 2, 5, 12, -2);
  }
  ctx.closePath();
  ctx.fill();
  for (const p of puffs) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawBuoy(ctx: CanvasRenderingContext2D, t: number, label: string, dir: 1 | -1) {
  ctx.save();
  ctx.rotate(Math.sin(t * 1.7) * 0.08);
  ctx.strokeStyle = '#2B3A67';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, -80);
  ctx.stroke();
  ctx.fillStyle = '#F7C948';
  ctx.beginPath();
  ctx.moveTo(0, -80);
  ctx.lineTo(dir * 30, -71);
  ctx.lineTo(0, -62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#E9505C';
  rrect(ctx, -16, -26, 32, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-16, -16, 32, 8);
  ctx.restore();
  if (!label) return;
  ctx.font = '700 16px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(20,36,90,0.85)';
  ctx.strokeText(label, 0, -96);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(label, 0, -96);
  ctx.textAlign = 'left';
}

const RIFT = (() => {
  const r = mulberry32(4242);
  const N = 14;
  const main: [number, number][] = Array.from({ length: N + 1 }, (_, i) => [Math.sin((i / N) * 5.1) * 14 + (r() - 0.5) * 16, -112 + (i / N) * 224]);
  const branches: [number, number][][] = [];
  for (let k = 0; k < 10; k++) {
    let [x, y] = main[1 + Math.floor(r() * (N - 1))];
    let ang = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.6;
    const len = k < 3 ? 120 + r() * 40 : 30 + r() * 60;
    const pts: [number, number][] = [[x, y]];
    for (let i = 0; i < 5; i++) {
      ang += (r() - 0.5) * 0.7;
      x += (Math.cos(ang) * len) / 5 + (r() - 0.5) * 6;
      y += (Math.sin(ang) * len) / 5 + (r() - 0.5) * 6;
      pts.push([x, y]);
    }
    branches.push(pts);
  }
  const wisps = Array.from({ length: 30 }, () => ({
    at: r() * N,
    side: r() < 0.5 ? -1 : 1,
    phase: r(),
    speed: 0.15 + r() * 0.25,
    size: 3 + r() * 7,
    sway: r() * 6,
  }));
  return { main, branches, wisps };
})();

/** A crack in reality standing over the water: long white-hot fissures in a red halo of pushed-out energy, with ghostly wisps drifting off them, and the destination's name above. */
export function drawPortal(ctx: CanvasRenderingContext2D, t: number, label: string) {
  const flicker = 0.88 + 0.12 * Math.sin(t * 7.3) * Math.sin(t * 2.9);
  ctx.save();
  ctx.translate(0, -78);
  ctx.globalCompositeOperation = 'lighter';
  const breathe = 0.85 + 0.15 * Math.sin(t * 1.6);
  const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 170);
  halo.addColorStop(0, `rgba(255,120,120,${0.5 * breathe})`);
  halo.addColorStop(0.45, `rgba(220,40,70,${0.22 * breathe})`);
  halo.addColorStop(1, 'rgba(120,0,30,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, 0, 130, 170, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.35 + i / 3) % 1;
    ctx.strokeStyle = `rgba(255,110,130,${0.28 * (1 - u)})`;
    ctx.lineWidth = 2 + 6 * (1 - u);
    ctx.beginPath();
    ctx.ellipse(0, 0, 30 + 110 * u, 55 + 130 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const trace = (pts: [number, number][], scale: number) => {
    for (const [w, color] of [
      [14, `rgba(255,60,90,${0.16 * flicker})`],
      [7, `rgba(255,120,140,${0.4 * flicker})`],
      [2.6, `rgba(255,235,235,${0.95 * flicker})`],
    ] as const) {
      ctx.lineWidth = w * scale;
      ctx.strokeStyle = color;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
  };
  trace(RIFT.main, 1);
  for (const br of RIFT.branches) trace(br, 0.6);
  for (const w of RIFT.wisps) {
    const u = (t * w.speed + w.phase) % 1;
    const i = Math.min(RIFT.main.length - 2, Math.floor(w.at));
    const f = w.at - i;
    const bx = RIFT.main[i][0] + (RIFT.main[i + 1][0] - RIFT.main[i][0]) * f;
    const by = RIFT.main[i][1] + (RIFT.main[i + 1][1] - RIFT.main[i][1]) * f;
    const x = bx + w.side * (6 + u * 44) + Math.sin(t * 1.3 + w.phase * 9) * w.sway;
    const y = by - u * 34;
    const a = Math.sin(u * Math.PI) * 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, w.size * (1 + u));
    g.addColorStop(0, `rgba(255,225,225,${a})`);
    g.addColorStop(1, 'rgba(255,90,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, w.size * (1 + u) * 0.7, w.size * (1 + u) * 1.5, w.side * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = '700 16px Fredoka, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(20,36,90,0.85)';
  ctx.strokeText(label, 0, -216);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(label, 0, -216);
  ctx.textAlign = 'left';
}

/** The ruby that opens the portals: a regular pentagon cut in facets, lit from the upper left, that bobs and pulses. */
export function drawPortalStone(ctx: CanvasRenderingContext2D, t: number) {
  const pulse = 0.75 + 0.25 * Math.sin(t * 2.2);
  const R = 22;
  const ring = (r: number) => Array.from({ length: 5 }, (_, k) => [Math.cos(-Math.PI / 2 + (k * 2 * Math.PI) / 5) * r, Math.sin(-Math.PI / 2 + (k * 2 * Math.PI) / 5) * r] as const);
  const outer = ring(R);
  const inner = ring(R * 0.48);
  ctx.save();
  ctx.translate(0, Math.sin(t * 1.4) * 2);
  ctx.scale(0.5, 0.5);
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 100);
  glow.addColorStop(0, `rgba(255,70,90,${0.6 * pulse})`);
  glow.addColorStop(1, 'rgba(200,20,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 100, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineJoin = 'round';
  const FACETS = ['#FF8A8F', '#E8333F', '#A81428', '#7A0C1E', '#C41E34'];
  for (let k = 0; k < 5; k++) {
    const n = (k + 1) % 5;
    ctx.fillStyle = FACETS[k];
    ctx.beginPath();
    ctx.moveTo(outer[k][0], outer[k][1]);
    ctx.lineTo(outer[n][0], outer[n][1]);
    ctx.lineTo(inner[n][0], inner[n][1]);
    ctx.lineTo(inner[k][0], inner[k][1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#FF4F5E';
  ctx.beginPath();
  inner.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,0,12,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  outer.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  outer.forEach(([x, y], k) => {
    ctx.moveTo(x, y);
    ctx.lineTo(inner[k][0], inner[k][1]);
  });
  ctx.stroke();
  ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.3 * Math.sin(t * 3)})`;
  ctx.beginPath();
  ctx.arc(inner[0][0] - 4, inner[0][1] + 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawWreck(ctx: CanvasRenderingContext2D, kind: 'sloop' | 'galleon' | 'freighter' | 'containers' | 'titanic', fx?: WreckFx) {
  if (kind === 'freighter') return drawFreighter(ctx, fx);
  if (kind === 'titanic') return drawTitanic(ctx);
  if (kind === 'containers') return drawContainers(ctx);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.rotate(-0.12);
  ctx.scale(kind === 'galleon' ? 3 : 1.25, kind === 'galleon' ? 3 : 1.25);
  const hull = () => {
    ctx.beginPath();
    ctx.moveTo(-110, -16);
    ctx.lineTo(100, -34);
    ctx.quadraticCurveTo(96, 8, 60, 20);
    ctx.lineTo(-90, 20);
    ctx.quadraticCurveTo(-112, 8, -110, -16);
  };
  ctx.fillStyle = '#6E4A35';
  hull();
  ctx.fill();
  if (kind === 'galleon') {
    rrect(ctx, -108, -46, 50, 32, 3);
    ctx.fill();
    ctx.fillStyle = '#8A6446';
    ctx.fillRect(-112, -50, 58, 5);
    ctx.fillStyle = '#5A3B29';
    for (const x of [-108, -88, -68, -57]) ctx.fillRect(x, -62, 4, 13);
    ctx.fillStyle = '#8A6446';
    ctx.fillRect(-112, -64, 58, 4);
    ctx.fillStyle = '#8A6446';
    ctx.beginPath();
    ctx.moveTo(-28, -10);
    ctx.lineTo(-28, -28);
    ctx.lineTo(-35, -28);
    ctx.lineTo(-35, -34);
    ctx.lineTo(-42, -34);
    ctx.lineTo(-42, -40);
    ctx.lineTo(-49, -40);
    ctx.lineTo(-49, -46);
    ctx.lineTo(-58, -46);
    ctx.lineTo(-58, -10);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    hull();
    ctx.clip();
    ctx.fillStyle = '#6E4A35';
    ctx.fillRect(-60, -30, 34, 40);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const [x, y] of [[-35, -28], [-42, -34], [-49, -40]]) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 6);
    }
    ctx.stroke();
    ctx.fillStyle = '#2E2230';
    for (const x of [-94, -72]) {
      ctx.strokeStyle = '#A87B52';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, -32, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, -32, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6E4A35';
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 2;
  for (const y of [-6, 4, 12]) {
    ctx.beginPath();
    ctx.moveTo(-100, y);
    ctx.lineTo(80, y - 12);
    ctx.stroke();
  }
  ctx.fillStyle = '#2E2230';
  for (const x of [-60, -30, 0, 30]) {
    if (kind === 'galleon') {
      ctx.strokeStyle = '#A87B52';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, -10 - x * 0.06, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, -10 - x * 0.06, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(40, -20);
  ctx.lineTo(58, -10);
  ctx.lineTo(48, 4);
  ctx.lineTo(34, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5A3B29';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-10, -24);
  ctx.lineTo(4, -112);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-24, -84);
  ctx.lineTo(22, -90);
  ctx.stroke();
  if (kind === 'galleon') {
    const bx = 88;
    const by = -30;
    const tx = 148;
    const ty = -54;
    const len = Math.hypot(tx - bx, ty - by);
    const nx = -(ty - by) / len;
    const ny = (tx - bx) / len;
    ctx.fillStyle = '#6E4A35';
    ctx.beginPath();
    ctx.moveTo(bx + nx * 4.8, by + ny * 4.8);
    ctx.lineTo(tx + nx * 2.4, ty + ny * 2.4);
    ctx.lineTo(tx - nx * 2.4, ty - ny * 2.4);
    ctx.lineTo(bx - nx * 4.8, by - ny * 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx, ty, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5A3B29';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(56, -30);
    ctx.lineTo(70, -80);
    ctx.stroke();
    ctx.fillStyle = 'rgba(231,220,194,0.7)';
    const swing = fx?.sail?.push ?? 0;
    const at = (x: number, y: number): [number, number] => {
      const k = Math.pow(Math.max(0, (y + 88) / 50), 1.3);
      return [x + swing * k, y - Math.abs(swing) * 0.12 * k];
    };
    const path: [string, ...[number, number][]][] = [
      ['m', at(-20, -82)],
      ['l', at(20, -88)],
      ['q', at(26, -60), at(14, -40)],
      ['l', at(4, -50)],
      ['l', at(-6, -38)],
      ['q', at(-24, -60), at(-20, -82)],
    ];
    ctx.beginPath();
    for (const [op, a, b] of path) {
      if (op === 'm') ctx.moveTo(a[0], a[1]);
      else if (op === 'l') ctx.lineTo(a[0], a[1]);
      else ctx.quadraticCurveTo(a[0], a[1], b![0], b![1]);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Shipping containers spilled across the sea floor: a lopsided stack, a few toppled ones and a lid knocked loose. */
function drawContainers(ctx: CanvasRenderingContext2D) {
  const tones = ['#B8432F', '#D49A36', '#386FA8', '#3E8F68', '#8A8F99', '#7A4F9E'];
  const box = (x: number, y: number, rot: number, tone: number, open = false) => {
    const w = 130;
    const h = 52;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = tones[tone];
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    for (let k = 1; k < 14; k++) ctx.fillRect(-w / 2 + k * (w / 14), -h, 2.5, h);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(-w / 2, -h, w, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-w / 2, -h, 6, h);
    ctx.fillRect(w / 2 - 6, -h, 6, h);
    ctx.fillStyle = 'rgba(150,70,25,0.35)';
    ctx.beginPath();
    ctx.ellipse(-w * 0.15, -h * 0.4, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (open) {
      ctx.fillStyle = '#1B1A20';
      ctx.fillRect(w / 2 - 6, -h + 4, 6, h - 8);
    }
    ctx.restore();
  };
  ctx.save();
  box(-110, 14, -0.02, 0);
  box(30, 16, 0.03, 2);
  box(-40, -38, 0.04, 1);
  box(100, -36, -0.05, 4, true);
  box(-90, -92, -0.12, 3);
  box(-250, 18, 0.06, 5);
  box(185, 20, 1.45, 0, true);
  box(300, 24, -0.04, 2);
  ctx.restore();
}

const GLASS_SALT = Math.floor(Math.random() * 2 ** 31);

export const FREIGHTER_CRANES = [
  { x: 110, y: -62, lean: 0.04, drop: 22 },
  { x: 340, y: -66, lean: -0.03, drop: 28 },
];
export const CRANE_TIP_X = 84;
export const CRANE_HOOK_DROP = 110;

export interface GlassShard {
  win: number;
  /** Where the shard hangs, in the freighter's own space. */
  x: number;
  y: number;
  /** Triangle corners relative to x, y. */
  pts: [number, number][];
}

let glassPlanCache: {
  windows: [number, number, number, number][];
  damage: number[];
  shards: GlassShard[];
} | null = null;

/** The tower's windows, how broken each is (0 intact, 1 cracked, 2 shattered, 3 knocked out) and the glass still hanging in the knocked-out ones. */
export function glassPlan() {
  if (glassPlanCache) return glassPlanCache;
  const windows: [number, number, number, number][] = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) windows.push([-593 + i * 26, -190 + row * 34, 20, 18]);
  for (let i = 0; i < 6; i++) windows.push([-578 + i * 24, -240, 19, 26]);
  const pick = mulberry32(GLASS_SALT);
  const order = windows.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(pick() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const damage = windows.map(() => 0);
  order.forEach((w, k) => (damage[w] = k < 3 ? 3 : k < 7 ? 2 : k < 14 ? 1 : 0));
  const shards: GlassShard[] = [];
  windows.forEach(([x, y, w, h], i) => {
    if (damage[i] !== 3) return;
    const edges = [[x, y, 1, 0, w, 0, 1], [x, y + h, 1, 0, w, 0, -1], [x, y, 0, 1, h, 1, 0], [x + w, y, 0, 1, h, -1, 0]] as const;
    edges.forEach(([sx, sy, ux, uy, len, nx, ny], e) => {
      const g = mulberry32(GLASS_SALT + i * 977 + e * 131 + 7);
      const between = (lo: number, hi: number) => lo + (hi - lo) * g();
      if (g() < 0.35) return;
      const base = between(3, 5.5);
      const t = between(2, Math.max(2.5, len - base - 2));
      const lean = between(0.15, 0.85);
      const tall = between(2, 5);
      const pts: [number, number][] = [
        [sx + ux * t, sy + uy * t],
        [sx + ux * (t + base), sy + uy * (t + base)],
        [sx + ux * (t + base * lean) + nx * tall, sy + uy * (t + base * lean) + ny * tall],
      ];
      const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
      const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
      shards.push({
        win: i,
        x: cx,
        y: cy,
        pts: pts.map(([px, py]) => [px - cx, py - cy] as [number, number]),
      });
    });
  });
  return (glassPlanCache = { windows, damage, shards });
}

/** One shard of window glass, either still in its frame (`state` 0), drifting down (1), or lying on the sea floor (2). */
export interface FallenGlass {
  state: 0 | 1 | 2;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotV: number;
  /** Seconds left before a shard the sub has brushed lets go, or -1 while it is untouched. */
  wait: number;
}

/** Movable parts of a wreck, in the wreck's own space. */
export interface WreckFx {
  glass: FallenGlass[];
  /** Sideways swing of each deck crane's hook cable. */
  cranes: { push: number; pushV: number; drive: number; held: boolean }[];
  /** How the wreck is drawn: its tilt and scale, so the sub's position can be mapped into its space. */
  tilt: number;
  scale: number;
  /** Sideways swing of the galleon's torn sail. */
  sail?: { push: number; pushV: number; drive: number; held: boolean };
}

function drawShard(ctx: CanvasRenderingContext2D, sh: GlassShard) {
  ctx.beginPath();
  sh.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = '#2C4A6B';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,242,252,0.8)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

/** The liner's bow alone, sunk into the sea floor, grey with silt: a tall broken back on the left, then a crack where the lower foredeck tips down to a flat tip on the right, about 1,900 px across. */
function drawTitanic(ctx: CanvasRenderingContext2D) {
  const rnd = mulberry32(1912);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.scale(2.6, 2.6);
  ctx.rotate(0.03);

  const FRONT = 360;
  const CRACK = 60;
  const TOP = -152;
  const DECK: [number, number][] = [[-280, TOP], [CRACK - 4, TOP], [CRACK + 6, -126], [FRONT, -96]];
  const deckY = (x: number) => {
    for (let i = 1; i < DECK.length; i++) {
      if (x <= DECK[i][0]) {
        const [x0, y0] = DECK[i - 1];
        const [x1, y1] = DECK[i];
        return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
      }
    }
    return DECK[DECK.length - 1][1];
  };

  const hull = () => {
    ctx.beginPath();
    ctx.moveTo(-390, 70);
    ctx.lineTo(-380, 24);
    ctx.lineTo(-396, -8);
    ctx.lineTo(-376, -38);
    ctx.lineTo(-386, -70);
    ctx.quadraticCurveTo(-350, -120, -280, TOP);
    for (const [x, y] of DECK.slice(1)) ctx.lineTo(x, y);
    ctx.lineTo(FRONT, 70);
    ctx.closePath();
  };
  hull();
  ctx.fillStyle = '#3B4A4E';
  ctx.fill();
  ctx.save();
  hull();
  ctx.clip();
  ctx.fillStyle = '#4A5A5C';
  ctx.fillRect(-400, TOP - 4, 780, 26);
  ctx.fillStyle = '#2E3A3E';
  ctx.fillRect(-400, -40, 780, 120);
  ctx.fillStyle = 'rgba(160,185,185,0.18)';
  ctx.fillRect(-400, TOP + 26, 780, 4);
  ctx.fillStyle = 'rgba(120,100,80,0.25)';
  for (let i = 0; i < 40; i++) {
    ctx.beginPath();
    ctx.ellipse(-390 + rnd() * 770, -150 + rnd() * 210, 8 + rnd() * 26, 3 + rnd() * 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.2;
  for (let x = -350; x < FRONT; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, -156);
    ctx.lineTo(x + rnd() * 6, -40);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(CRACK + 6, -130, FRONT, 4);
  ctx.restore();

  ctx.fillStyle = '#16222A';
  for (let row = 0; row < 3; row++) {
    for (let x = -340; x < CRACK - 10; x += 14) {
      ctx.beginPath();
      ctx.arc(x, -104 + row * 12, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let row = 0; row < 2; row++) {
    for (let x = CRACK + 14; x < FRONT - 14; x += 14) {
      ctx.beginPath();
      ctx.arc(x, deckY(x) + 22 + row * 12, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const block = (x0: number, x1: number, top: number, bottom: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x0, top, x1 - x0, bottom - top);
    ctx.fillStyle = '#16222A';
    for (let x = x0 + 6; x < x1 - 8; x += 12) ctx.fillRect(x, top + 5, 6, 8);
  };
  block(-270, 44, TOP - 26, TOP + 6, '#56686A');
  block(-220, -60, TOP - 46, TOP - 22, '#4A5A5C');

  ctx.strokeStyle = 'rgba(8,14,18,0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(CRACK - 4, TOP);
  ctx.lineTo(CRACK + 6, -126);
  ctx.lineTo(CRACK - 2, -100);
  ctx.lineTo(CRACK + 8, -74);
  ctx.lineTo(CRACK, -48);
  ctx.lineTo(CRACK + 6, -20);
  ctx.stroke();

  const RAIL = CRACK + 14;
  ctx.strokeStyle = '#7A8A8A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = RAIL; x <= FRONT - 4; x += 7) {
    const y = deckY(x);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 8);
  }
  ctx.stroke();
  ctx.lineWidth = 1.3;
  for (const h of [8, 4]) {
    ctx.beginPath();
    for (let x = RAIL; x <= FRONT - 4; x += 6) ctx.lineTo(x, deckY(x) - h);
    ctx.stroke();
  }

  const ax = FRONT - 36;
  const ay = deckY(ax);
  ctx.strokeStyle = '#2E393C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax, ay - 22);
  ctx.lineTo(ax + 22, ay - 24);
  ctx.moveTo(ax, ay - 4);
  ctx.lineTo(ax + 12, ay - 18);
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(ax + 22, ay - 24);
  ctx.lineTo(ax + 22, ay - 14);
  ctx.stroke();

  ctx.fillStyle = 'rgba(70,64,52,0.55)';
  ctx.beginPath();
  ctx.moveTo(-400, 80);
  ctx.lineTo(-390, 4);
  ctx.quadraticCurveTo(-120, 16, 60, 4);
  ctx.quadraticCurveTo(220, 12, FRONT + 6, 0);
  ctx.lineTo(FRONT + 6, 80);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A modern container ship broken on the sea floor, about 2,600 px long: stern bridge and funnel on the left, bow on the right. */
function drawFreighter(ctx: CanvasRenderingContext2D, fx?: WreckFx) {
  const rnd = mulberry32(2718);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.scale(2, 2);
  ctx.rotate(-0.04);

  const TORN: [number, number][] = [[6, 12], [-6, 2], [-16, 22], [-30, 4], [-40, 9], [-48, 1], [-58, 16], [-68, 3]];
  const hull = (x0: number, x1: number, bowRake: number, lean = 14, torn = false, squareTop = false) => {
    const pts: [number, number, number][] = [[x0, -78, 4], [x1 + bowRake, -88, squareTop ? 0 : 4], [x1, 12, 4], [x0 + lean, 14, 4]];
    if (torn) for (const [y, d] of TORN) pts.push([x0 + d, y, 0]);
    const n = pts.length;
    ctx.beginPath();
    ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    pts.forEach(([x, y, r], i) => {
      const q = pts[(i + 1) % n];
      ctx.arcTo(x, y, (x + q[0]) / 2, (y + q[1]) / 2, r);
    });
    ctx.closePath();
  };
  const section = (x0: number, x1: number, bowRake: number, drop: number, lean = 14, torn = false, squareTop = false) => {
    ctx.save();
    ctx.translate(0, drop);
    hull(x0, x1, bowRake, lean, torn, squareTop);
    ctx.fillStyle = '#7C2F2B';
    ctx.fill();
    ctx.save();
    hull(x0, x1, bowRake, lean, torn, squareTop);
    ctx.clip();
    ctx.fillStyle = '#2B2326';
    ctx.fillRect(x0 - 20, -22, x1 - x0 + 120, 50);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x0 - 20, -84, x1 - x0 + 120, 5);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    for (let x = x0 + 40; x < x1; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, -86);
      ctx.lineTo(x, 14);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(190,80,30,0.35)';
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.ellipse(x0 + rnd() * (x1 - x0), -70 + rnd() * 80, 10 + rnd() * 26, 5 + rnd() * 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  };
  const tones = ['#D9503F', '#E6A23C', '#3E7FC4', '#4FA67A', '#C9CED6', '#8A5FB5', '#D96B2B'];
  const stacks = (x0: number, x1: number, hx0: number, hy0: number, hx1: number, hy1: number) => {
    const slope = (hy1 - hy0) / (hx1 - hx0);
    for (let x = x0; x < x1; x += 84) {
      const bx = x + (rnd() - 0.5) * 8;
      const by = hy0 + (bx - hx0) * slope + 12 + rnd() * 8;
      const rows = 1 + Math.floor(rnd() * 3);
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.atan(slope) + (rnd() - 0.5) * 0.1);
      for (let r = 0; r < rows; r++) {
        if (r && rnd() < 0.08) break;
        const dx = r ? (rnd() - 0.5) * 8 : 0;
        ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
        ctx.beginPath();
        ctx.roundRect(dx, -(r + 1) * 52, 80, 51, 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let k = 1; k < 7; k++) ctx.fillRect(dx + k * 10, -(r + 1) * 52, 2, 51);
      }
      ctx.restore();
    }
  };
  stacks(-330, -120, -650, -78, -90, -88);
  stacks(-60, 560, -70, -62, 710, -72);

  ctx.fillStyle = '#E9ECF1';
  const panel = (x: number, y: number, w: number, h: number, r: number, flat = false) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, flat ? [r, r, 0, 0] : r);
    ctx.fill();
  };
  panel(-600, -200, 190, 122, 2, true);
  panel(-584, -246, 150, 46, 2, true);
  panel(-596, -226, 174, 12, 2, true);
  ctx.fillStyle = '#2C4A6B';
  ctx.strokeStyle = '#5B6472';
  ctx.lineWidth = 1.5;
  const plan = glassPlan();
  const win = (x: number, y: number, w: number, h: number, damage: number, idx: number) => {
    const crk = mulberry32(GLASS_SALT + idx * 7919 + 5);
    const between = (lo: number, hi: number) => lo + (hi - lo) * crk();
    panel(x, y, w, h, 2);
    ctx.stroke();
    if (!damage) return;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 2);
    ctx.clip();
    if (damage === 3) {
      ctx.fillStyle = '#070D14';
      ctx.fillRect(x, y, w, h);
      plan.shards.forEach((sh, k) => {
        if (sh.win !== idx || (fx && fx.glass[k].state)) return;
        ctx.save();
        ctx.translate(sh.x, sh.y);
        drawShard(ctx, sh);
        ctx.restore();
      });
      ctx.restore();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#5B6472';
      return;
    }
    const cx = x + w * between(0.2, 0.8);
    const cy = y + h * between(0.2, 0.8);
    if (damage === 2) {
      ctx.fillStyle = '#0B1520';
      ctx.beginPath();
      const n = 3 + Math.floor(crk() * 3);
      const spin = crk() * Math.PI * 2;
      for (let k = 0; k < n; k++) {
        const a = spin + (k / n) * Math.PI * 2 + between(-0.3, 0.3);
        const r = between(0.15, 0.45) * Math.max(w, h);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(232,242,252,0.9)';
    ctx.lineWidth = between(0.7, 1.1);
    ctx.beginPath();
    const rays = damage === 2 ? 5 + Math.floor(crk() * 4) : 2 + Math.floor(crk() * 4);
    const spin = crk() * Math.PI * 2;
    for (let k = 0; k < rays; k++) {
      const a = spin + (k / rays) * Math.PI * 2 + between(-0.35, 0.35);
      const len = Math.max(w, h) * between(0.35, 1.1);
      const bend = between(-0.35, 0.35);
      const mid = len * between(0.3, 0.6);
      const mx = cx + Math.cos(a) * mid;
      const my = cy + Math.sin(a) * mid;
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.lineTo(cx + Math.cos(a + bend) * len, cy + Math.sin(a + bend) * len);
      if (crk() < 0.4) {
        const f = a + (crk() < 0.5 ? -1 : 1) * between(0.5, 1);
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(f) * len * 0.35, my + Math.sin(f) * len * 0.35);
      }
    }
    ctx.stroke();
    if (crk() < 0.55) {
      const n = 5 + Math.floor(crk() * 3);
      const r0 = between(2.5, 5);
      const spin2 = crk() * Math.PI * 2;
      ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        const a = spin2 + (k / n) * Math.PI * 2;
        const r = r0 * between(0.7, 1.2);
        k % n === 0 && k ? ctx.closePath() : ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#5B6472';
  };
  plan.windows.forEach(([x, y, w, h], i) => win(x, y, w, h, plan.damage[i], i));
  ctx.fillStyle = '#C9341F';
  panel(-520, -300, 54, 56, 2, true);
  ctx.fillStyle = '#16181E';
  panel(-520, -308, 54, 12, 2, true);
  ctx.strokeStyle = '#2B2326';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-500, -246);
  ctx.lineTo(-500, -330);
  ctx.moveTo(-514, -330);
  ctx.lineTo(-486, -330);
  ctx.stroke();

  const line = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  const bolt = (x: number, y: number, r: number) => {
    ctx.fillStyle = '#1D1B20';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  const crane = (x: number, y: number, lean: number, boomDrop: number, sway: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    const steel = ctx.createLinearGradient(-9, 0, 9, 0);
    steel.addColorStop(0, '#F0C25A');
    steel.addColorStop(0.45, '#C98F2C');
    steel.addColorStop(1, '#7A5415');
    const H = 108;
    const swing = sway / 98;
    const guy = Math.max(-40, Math.min(40, sway));
    const cableAt = (dist: number, frac: number, off: number): [number, number] => [tipX + off * Math.cos(swing) + dist * Math.sin(swing * frac), tipY + dist * Math.cos(swing * frac)];
    const tipX = 84;
    const tipY = -H + boomDrop;

    ctx.fillStyle = '#4A4C55';
    ctx.beginPath();
    ctx.moveTo(-22, 4);
    ctx.lineTo(-14, -14);
    ctx.lineTo(14, -14);
    ctx.lineTo(22, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4A4C55';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (const bx of [-16, -6, 6, 16]) bolt(bx, -4, 2);

    ctx.strokeStyle = steel;
    ctx.lineWidth = 5;
    line(-8, -12, -6, -H);
    line(8, -12, 6, -H);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#8F6419';
    for (let yy = -12, flip = 1; yy > -H + 12; yy -= 16, flip = -flip) {
      line(-8 * flip, yy, 8 * flip, yy - 16);
      line(-8, yy, 8, yy);
    }
    ctx.fillStyle = '#1D1B20';
    for (let yy = -26; yy > -H + 14; yy -= 32) {
      ctx.beginPath();
      ctx.arc(0, yy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.roundRect(-26, -H - 6, 40, 30, 4);
    ctx.fill();
    ctx.strokeStyle = '#5E4210';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#2C4A6B';
    ctx.beginPath();
    ctx.roundRect(-5, -H - 1, 14, 10, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.roundRect(-5, -H - 1, 14, 3, 1.5);
    ctx.fill();
    for (const px of [-20, -14]) {
      ctx.fillStyle = '#1D1B20';
      ctx.beginPath();
      ctx.arc(px, -H + 9, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E8D9A8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.fillStyle = '#5A5D68';
    ctx.beginPath();
    ctx.roundRect(-40, -H - 2, 16, 20, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(-40, -H - 2, 16, 4, 2);
    ctx.fill();
    bolt(-32, -H + 8, 2.5);

    ctx.strokeStyle = steel;
    ctx.lineWidth = 4;
    line(8, -H, tipX, tipY - 6);
    line(8, -H + 14, tipX, tipY + 6);
    line(tipX, tipY - 6, tipX, tipY + 6);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#8F6419';
    for (let i = 0; i < 5; i++) {
      const t0 = 0.08 + i * 0.18;
      const t1 = t0 + 0.18;
      const at = (t: number, off: number) => [8 + (tipX - 8) * t, -H + (tipY + H) * t + off] as const;
      const [ax, ay] = at(t0, i % 2 ? 14 : -6);
      const [bx, by] = at(t1, i % 2 ? -6 : 14);
      line(ax, ay, bx, by);
    }
    ctx.fillStyle = '#4A4C55';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1D1B20';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(tipX, tipY, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#2B2326';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, -H - 2);
    ctx.lineTo(tipX, tipY - 6);
    ctx.stroke();

    ctx.strokeStyle = '#34363D';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY + 8);
    ctx.bezierCurveTo(...cableAt(40, 0.3, 12), ...cableAt(70, 0.7, -14), ...cableAt(98, 1, 6));
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(...cableAt(108, 1, 12), 9, Math.PI * 1.1, Math.PI * 2.4);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#3A3C44';
    ctx.beginPath();
    ctx.moveTo(-6, -H + 4);
    ctx.quadraticCurveTo(-60 + guy * 0.3, -40, -70, 6);
    ctx.moveTo(tipX - 20, tipY + 2);
    ctx.quadraticCurveTo(tipX + 20 + guy * 0.4, -30, tipX + 30, 8);
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.restore();
  };
  FREIGHTER_CRANES.forEach((c, i) => crane(c.x, c.y, c.lean, c.drop, fx?.cranes[i].push ?? 0));

  section(-650, -90, 0, 0, 14, false, true);

  ctx.fillStyle = '#16181E';
  ctx.fillRect(-90, -88, 20, 118);
  ctx.fillRect(-70, -62, 24, 92);

  section(-70, 640, 70, 16, 0, true);



  ctx.fillStyle = 'rgba(255,230,160,0.65)';
  ctx.strokeStyle = '#6B5A3A';
  ctx.lineWidth = 1.5;
  for (let x = -380; x < 600; x += 56) {
    ctx.beginPath();
    ctx.arc(x, -50 + (x > -80 ? 16 : 0), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (fx) {
    const shards = glassPlan().shards;
    fx.glass.forEach((g, k) => {
      if (!g.state) return;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      drawShard(ctx, shards[k]);
      ctx.restore();
    });
  }
  ctx.restore();
}

/** Traces one of four rock outlines (circle, rounded square, blob, chunky polygon); returns true if it needs a rounded stroke. */
function rockPath(ctx: CanvasRenderingContext2D, R: number, tint: number) {
  const variant = Math.floor(((tint * 1000) % 1) * 4);
  const rnd = (i: number) => {
    const v = Math.sin((tint * 97.3 + i) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.beginPath();
  if (variant === 0) {
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    return false;
  }
  if (variant === 1) {
    ctx.save();
    ctx.rotate((rnd(1) - 0.5) * 0.9);
    ctx.roundRect(-R * 0.88, -R * 0.88, R * 1.76, R * 1.76, R * 0.45);
    ctx.restore();
    return false;
  }
  const n = variant === 2 ? 5 : 6;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd(i + 5) * 0.4;
    const r = R * (variant === 2 ? 0.8 + 0.3 * rnd(i) : 0.62 + 0.25 * rnd(i));
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  if (variant === 3) {
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    return true;
  }
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  ctx.closePath();
  return false;
}

const STARFISH = ['#F28C38', '#E5484D', '#F58FB0', '#8E6CCF', '#F7C948', '#D9A066', '#4F8FD8', '#FF6F61'];
const STAR_ARMS = [5, 5, 5, 5, 6, 7, 9, 12];
const frac = (v: number) => v - Math.floor(v);

/** A starfish lying on the floor; its color, number of arms, plumpness and angle all come from `tint`, so each one looks different. */
/** A board broken off a wreck, resting on the floor; `lean` (the deco's push) tilts it about its lower end so a tilted one pokes up off the ground. */
function drawPlank(ctx: CanvasRenderingContext2D, size: number, tint: number, lean: number) {
  const L = (44 + tint * 40) * size;
  const W = 12 * size;
  const pivot = lean > 0 ? L / 2 : -L / 2;
  ctx.save();
  ctx.translate(pivot, 0);
  ctx.rotate(lean);
  ctx.translate(-pivot, 0);
  ctx.fillStyle = tint > 0.5 ? '#7A5438' : '#6B4A33';
  ctx.beginPath();
  ctx.moveTo(-L / 2, 0);
  ctx.lineTo(-L / 2, -W);
  ctx.lineTo(L / 2 - 8 * size, -W);
  ctx.lineTo(L / 2 - 3 * size, -W * 0.55);
  ctx.lineTo(L / 2, -W * 0.8);
  ctx.lineTo(L / 2 - 5 * size, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,225,180,0.16)';
  ctx.fillRect(-L / 2, -W, L - 10 * size, W * 0.28);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.2 * size;
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 3 * size, -W * 0.5);
  ctx.lineTo(L / 2 - 14 * size, -W * 0.5);
  ctx.stroke();
  ctx.fillStyle = '#2E2230';
  ctx.beginPath();
  ctx.arc(-L / 2 + 6 * size, -W * 0.5, 1.4 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBarrel(ctx: CanvasRenderingContext2D, size: number, tint: number, slope: number) {
  const L = 58 * size;
  const H = 40 * size;
  const rx = 7 * size;
  ctx.save();
  ctx.rotate(slope * 0.5);
  if (tint > 0.5) ctx.scale(-1, 1);
  ctx.translate(0, -H / 2 + 3 * size);
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#7B4A3E';
  ctx.strokeStyle = '#2A1A16';
  ctx.lineWidth = 1.6 * size;
  ctx.beginPath();
  ctx.moveTo(-L / 2, -H / 2);
  ctx.lineTo(L / 2 - 3 * size, -H / 2 - 1.5 * size);
  ctx.quadraticCurveTo(L / 2 + rx * 0.4, 0, L / 2 - 3 * size, H / 2 + 1.5 * size);
  ctx.lineTo(-L / 2, H / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,170,140,0.18)';
  ctx.fillRect(-L / 2 + rx, -H / 2 + 2 * size, L - rx * 2, H * 0.2);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(-L / 2 + rx, H / 2 - H * 0.22, L - rx * 2 - 2 * size, H * 0.2 - 1.5 * size);
  ctx.strokeStyle = '#8F574A';
  ctx.lineWidth = 3.2 * size;
  for (const bx of [-L * 0.2, L * 0.2]) {
    ctx.beginPath();
    ctx.ellipse(bx, 0, 3 * size, H / 2 - 1 * size, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#B5651D';
  const rust: [number, number, number, number][] = [[-0.05, -0.2, 9, 6], [0.28, 0.12, 7, 9], [-0.3, 0.2, 6, 5], [0.1, 0.3, 5, 4]];
  for (const [fx, fy, rw, rh] of rust) {
    ctx.beginPath();
    ctx.ellipse(fx * L, fy * H, rw * size, rh * size, fx * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6A3E34';
  ctx.beginPath();
  ctx.ellipse(-L / 2, 0, rx, H / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2A1A16';
  ctx.lineWidth = 1.6 * size;
  ctx.stroke();
  ctx.fillStyle = '#3A2420';
  ctx.beginPath();
  ctx.ellipse(-L / 2, 0, rx * 0.72, H / 2 - 4 * size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#B5651D';
  ctx.beginPath();
  ctx.ellipse(-L / 2 - 1 * size, -H * 0.12, 3 * size, 7 * size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStarfish(ctx: CanvasRenderingContext2D, fullSize: number, tint: number) {
  const size = fullSize * 0.5;
  const color = STARFISH[Math.floor(frac(tint * 8.7) * STARFISH.length)];
  const arms = STAR_ARMS[Math.floor(frac(tint * 31.3) * STAR_ARMS.length)];
  const inner = 0.3 + frac(tint * 57.1) * 0.25;
  const spin = frac(tint * 113.7) * Math.PI * 2;
  const R = 18 * size;
  ctx.save();
  ctx.translate(0, 3 * size);
  ctx.scale(1, 0.55);
  const star = () => {
    ctx.beginPath();
    for (let i = 0; i < arms * 2; i++) {
      const a = spin + (i * Math.PI) / arms;
      const r = i % 2 ? R * inner : R;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = mixColor(color, '#2A1A10', 0.45);
  ctx.lineWidth = R * 0.34;
  star();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = R * 0.2;
  star();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = mixColor(color, '#FFFFFF', 0.45);
  for (let i = 0; i < arms; i++) {
    const a = spin + (i * 2 * Math.PI) / arms;
    for (const f of [0.35, 0.6, 0.82]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * R * f, Math.sin(a) * R * f, R * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = mixColor(color, '#2A1A10', 0.3);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A cave stalactite or stalagmite (`up`) from its base at (x, y): lumpy, flared at the root and blunt at the rounded tip, in the style of the vent spires. */
export function drawFormation(ctx: CanvasRenderingContext2D, f: { x: number; y: number; len: number; w: number; lean: number; up: boolean }, fill: string, edge: string) {
  const r = mulberry32(Math.floor(Math.abs(f.x) * 13 + f.len * 7));
  const s = f.up ? -1 : 1;
  const N = 8;
  const wb = f.w / 2;
  const wt = wb * 0.32;
  const phase = r() * 6;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const half = wt + (wb - wt) * Math.pow(1 - u, 1.8) + (u < 0.2 ? wb * 0.5 * (1 - u / 0.2) : 0);
    const cx = f.x + f.lean * Math.pow(u, 1.3) + Math.sin(u * 7 + phase) * wb * 0.18;
    const y = f.y + s * f.len * u;
    left.push([cx - half - r() * wb * 0.2, y]);
    right.push([cx + half + r() * wb * 0.2, y]);
  }
  const tip = left[N];
  const tipR = right[N];
  ctx.beginPath();
  ctx.moveTo(left[0][0] - wb * 0.45, f.y - s * 16);
  for (const [x, y] of left) ctx.lineTo(x, y);
  ctx.quadraticCurveTo((tip[0] + tipR[0]) / 2, tip[1] + s * wt * 1.8, tipR[0], tipR[1]);
  for (let k = N - 1; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1]);
  ctx.lineTo(right[0][0] + wb * 0.45, f.y - s * 16);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.strokeStyle = edge;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
}

function drawVent(ctx: CanvasRenderingContext2D, size: number, tint: number, t: number, rockColor: string, floor: (dx: number) => number) {
  const r = mulberry32(Math.floor(tint * 100000) + 7);
  const count = tint < 0.34 ? 1 : tint < 0.7 ? 2 : 3;
  const dark = r() < 0.5;
  const lit = 0.8 + 0.2 * Math.sin(t * 3 + tint * 9);
  const spires: { dx: number; h: number; wb: number; wt: number; lean: number }[] = [];
  for (let i = 0; i < count; i++) {
    const main = i === 0;
    spires.push({
      dx: main ? 0 : (i % 2 ? 1 : -1) * (20 + r() * 14) * size,
      h: (main ? 80 + r() * 35 : 40 + r() * 40) * size,
      wb: (main ? 15 + r() * 6 : 11 + r() * 5) * size,
      wt: (4 + r() * 3) * size,
      lean: (r() - 0.5) * 16 * size,
    });
  }
  spires.sort((a, b) => a.h - b.h);
  ctx.save();
  ctx.fillStyle = rockColor;
  for (let i = 0; i < count + 2; i++) {
    const span = (22 + 16 * count) * size;
    const x = (r() - 0.5) * span * 1.6;
    ctx.beginPath();
    ctx.ellipse(x, floor(x) - 2 * size, (10 + r() * 10) * size, (6 + r() * 6) * size, Math.atan((floor(x + 8) - floor(x - 8)) / 16), 0, Math.PI * 2);
    ctx.fill();
  }
  let top = { x: 0, y: 0, h: 0 };
  // Sunk a little below the floor so the ground, drawn afterwards, hides the edge.
  const footing = (from: number, to: number): [number, number][] => {
    const steps = Math.max(1, Math.ceil(Math.abs(to - from) / 6));
    return Array.from({ length: steps + 1 }, (_, i) => {
      const x = from + ((to - from) * i) / steps;
      return [x, floor(x) + 14];
    });
  };
  for (const s of spires) {
    const base = floor(s.dx);
    const N = 10;
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      const half = s.wt + (s.wb - s.wt) * Math.pow(1 - u, 1.8) + (u < 0.15 ? s.wb * 0.5 * (1 - u / 0.15) : 0);
      const cx = s.dx + s.lean * Math.pow(u, 1.3);
      const y = base - s.h * u;
      const bump = s.wb * 0.3 * (u < 1 ? 1 : 0.3);
      left.push([cx - half - r() * bump, y + (r() - 0.5) * 5 * size]);
      right.push([cx + half + r() * bump, y + (r() - 0.5) * 5 * size]);
    }
    const tipX = s.dx + s.lean;
    ctx.fillStyle = rockColor;
    ctx.beginPath();
    ctx.moveTo(left[0][0] - s.wb * 0.3, floor(left[0][0] - s.wb * 0.3) + 14);
    for (const [x, y] of left) ctx.lineTo(x, y);
    ctx.lineTo(tipX - s.wt * 0.3, base - s.h - 4 * size);
    ctx.lineTo(tipX + s.wt * 0.5, base - s.h - 2 * size);
    for (let k = N; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1]);
    for (const [x, y] of footing(right[0][0] + s.wb * 0.3, left[0][0] - s.wb * 0.3)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.moveTo(s.dx, base);
    for (let k = 1; k <= N; k++) ctx.lineTo(s.dx + s.lean * Math.pow(k / N, 1.3), base - s.h * (k / N));
    for (let k = N; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1]);
    for (const [x, y] of footing(right[0][0] + s.wb * 0.3, s.dx)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    for (let j = 0; j < 4; j++) {
      const u = 0.08 + r() * 0.7;
      const k = Math.round(u * N);
      const cx = (left[k][0] + right[k][0]) / 2 + (r() - 0.5) * (right[k][0] - left[k][0]) * 0.5;
      ctx.fillStyle = r() < 0.6 ? 'rgba(190,130,60,0.3)' : 'rgba(230,235,225,0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, base - s.h * u, (2 + r() * 3) * size, (3 + r() * 5) * size, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (s.h >= top.h) top = { x: tipX, y: base - s.h, h: s.h };
  }
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(top.x, top.y, 1, top.x, top.y, 40 * size);
  glow.addColorStop(0, `rgba(255,150,60,${0.4 * lit})`);
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(top.x, top.y, 40 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  const rise = 230 * size;
  for (let i = 0; i < 14; i++) {
    const u = frac(t * 0.3 + i / 14 + tint * 3);
    const wob = Math.sin(u * 7 + i * 2.1) * (3 + 14 * u) * size;
    const rad = (4 + 13 * u) * size;
    const a = 0.6 * (1 - u) * Math.min(1, u * 8);
    ctx.fillStyle = dark ? `rgba(38,40,48,${a})` : `rgba(235,242,248,${a})`;
    for (const [ox, oy] of [[0, 0], [-0.6, 0.5], [0.6, 0.4]]) {
      ctx.beginPath();
      ctx.arc(top.x + wob + ox * rad, top.y - u * rise + oy * rad, rad * (ox ? 0.7 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}


export const kelpHeight = (kind: DecoKind, size: number) => (kind === 'giantkelp' ? 260 + size * 260 : 90 + size * 80);

/** A wavy-edged leaf from the origin up to its tip; `sway` is how far the tip leans sideways. */
function kelpBlade(ctx: CanvasRenderingContext2D, len: number, width: number, sway: number, t: number, seed: number, fill: string, rib: string) {
  const N = 22;
  const mid = (k: number) => sway * k * k + Math.sin(t * 1.3 + seed + k * 3) * 5 * k;
  const half = (k: number) => width * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.88)), 0.7) * (1 + 0.35 * Math.sin(k * 12 + seed * 2.3)) * (1 - 0.5 * k * k);
  const edge = (k: number, side: number): [number, number] => {
    const dk = 0.02;
    const k0 = Math.max(0, k - dk);
    const k1 = Math.min(1, k + dk);
    const tx = mid(k1) - mid(k0);
    const ty = -len * (k1 - k0);
    const l = Math.hypot(tx, ty) || 1;
    return [mid(k) + (-ty / l) * side, -len * k + (tx / l) * side];
  };
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    ctx.lineTo(...edge(k, -half(k)));
  }
  for (let i = N; i >= 0; i--) {
    const k = i / N;
    ctx.lineTo(...edge(k, half(k) * 0.85));
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = rib;
  ctx.lineWidth = Math.max(1, width * 0.08);
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const k = (i / N) * 0.92;
    ctx.lineTo(mid(k), -len * k);
  }
  ctx.stroke();
}

const BLADE_PUSH = 0.45;
const BLADE_SCALE = 0.75;

function drawKelp(ctx: CanvasRenderingContext2D, size: number, tint: number, t: number, push: number) {
  const h = 90 + size * 80;
  if (tint < 0.34) return drawGiantKelp(ctx, size, tint, t, push, h);
  const bunch = tint < 0.67;
  const blades = bunch ? [[-0.22, 0.8, 0.12], [0.03, 1, 0.16], [0.24, 0.72, 0.12], [-0.06, 0.55, 0.1]] : [[0, 1, 0.19]];
  const hb = h * BLADE_SCALE;
  blades.forEach(([lean, f, w], i) => {
    ctx.save();
    ctx.rotate(lean);
    const wave = Math.sin(t * 1.1 + tint * 10 + i * 1.7) * 14 + push * BLADE_PUSH;
    const light = (i + Math.floor(tint * 10)) % 2;
    kelpBlade(ctx, hb * f, hb * w * (bunch ? 0.95 : 0.8), wave * 1.6, t, tint * 20 + i * 2, bunch ? (light ? '#7DBB42' : '#5FA83A') : '#9BC53D', bunch ? 'rgba(40,110,40,0.5)' : 'rgba(70,130,40,0.5)');
    ctx.restore();
  });
}

function drawGiantKelp(ctx: CanvasRenderingContext2D, size: number, tint: number, t: number, push: number, h = 260 + size * 260) {
  const sc = Math.min(1, Math.max(0.5, h / 420));
  const lean = Math.sin(t * 0.6 + tint * 9) * 26 + Math.sin(t * 1.1 + tint * 4) * 8 + push;
  const at = (k: number): [number, number] => [lean * k * k + Math.sin(t * 0.9 + tint * 7 + k * 5) * 6 * k, -h * k];
  const tang = (k: number) => {
    const [x0, y0] = at(Math.max(0, k - 0.02));
    const [x1, y1] = at(Math.min(1, k + 0.02));
    return Math.atan2(x1 - x0, -(y1 - y0));
  };
  ctx.strokeStyle = '#3F8F4A';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const [x, y] = at(i / 24);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  const n = Math.round(h / (34 * sc));
  for (let i = 1; i <= n; i++) {
    const k = i / (n + 1);
    const [x, y] = at(k);
    const side = i % 2 ? 1 : -1;
    const flap = Math.sin(t * 1.5 + i * 1.1 + tint * 8) * 0.18;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tang(k) + side * (0.75 + flap));
    ctx.fillStyle = '#B7C95A';
    ctx.beginPath();
    ctx.ellipse(0, -5, 3.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    kelpBlade(ctx, 46 * sc * (1.1 - 0.5 * k), 11 * sc, side * 10 * sc, t, i + tint * 9, i % 3 ? '#7DBB42' : '#9BC53D', 'rgba(40,110,40,0.45)');
    ctx.restore();
  }
  const [x, y] = at(1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tang(1));
  kelpBlade(ctx, 70 * sc, 12 * sc, lean * 0.15, t, tint * 5, '#8FC447', 'rgba(40,110,40,0.45)');
  ctx.restore();
}

export function drawDeco(ctx: CanvasRenderingContext2D, kind: DecoKind, size: number, tint: number, t: number, push = 0, pale = false, ground = '#2B2F3F', floor: (dx: number) => number = () => 0) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (kind === 'lungsub') {
    drawLostSub(ctx, size * LOST_WRECK_SCALE, false);
    return;
  }
  if (kind === 'gem') {
    ctx.translate(0, -15);
    drawPortalStone(ctx, t);
    return;
  }
  if (kind === 'vent') {
    drawVent(ctx, size, tint, t, ground, floor);
    return;
  }
  if (kind === 'starfish') {
    drawStarfish(ctx, size, tint);
    return;
  }
  if (kind === 'plank') {
    drawPlank(ctx, size, tint, push);
    return;
  }
  if (kind === 'barrel') {
    drawBarrel(ctx, size, tint, push);
    return;
  }
  if (kind === 'coral') {
    drawCoral(ctx, size, tint, t, push);
    return;
  }
  if (kind === 'stone') kind = 'rock';
  if (kind !== 'kelp' && kind !== 'giantkelp' && kind !== 'rock') {
    drawBones(ctx, kind, size, tint, push);
    return;
  }
  if (kind === 'rock') {
    const color = pale ? (tint > 0.5 ? '#BDB6AC' : '#ADA69C') : tint > 0.5 ? '#5B6B8A' : '#4E5C7D';
    const R = 26 * size;
    ctx.save();
    ctx.translate(0, 4 * size);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    const sharp = rockPath(ctx, R, tint);
    ctx.fill();
    if (sharp) {
      ctx.lineWidth = 9 * size;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.ellipse(-0.3 * R, -0.5 * R, 0.45 * R, 0.2 * R, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'kelp') {
    drawKelp(ctx, size, tint, t, push);
  } else {
    drawGiantKelp(ctx, size, tint, t, push);
  }
}
