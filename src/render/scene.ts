import type { Game } from '../game/game';
import { allAchievementsEarned } from '../game/save';
import { ZONES, VESSEL_ICE } from '../data/zones';
import type { WreckKind } from '../data/zones';
import { RADIO_FX_SWITCH, SHIP_MARGIN, ISLAND_WIDTH, COCKPIT_MIN, FLICKER_TIME, IMPLODE_COLLAPSE, PX_PER_M, SONAR_RING_SPEED, SHARK_SONAR_RANGE, SUB_DOCK_OFFSET, SWALLOW_CLOSE, CRACK_TIME, HOOK_DROP } from '../config';
import { STATS, UPGRADES } from '../data/upgrades';
import { DEPTH_ZONES, LANDMARKS } from '../data/depthZones';
import { ITEMS } from '../data/items';
import { CATALOG } from '../data/catalog';
import { drawKeeper } from '../art/keepers';
import { buoyLabel, routesFrom, PORTALS } from '../data/routes';
import { ULYSSES_DOME, ULYSSES_LIGHT_RGB, ULYSSES_GLOW_X, ULYSSES_GLOW_R, drawUlyssesLamps, drawUlyssesCage, clipOutUlyssesFront } from '../art/ulysses';
import { drawDrops } from './wetSub';
import { batteryLights, crumplePiece, drawSub, setSubShine, drawBumperPiece, pieceScale, drawWeight, glassGlow, drawGlassCracks, runningLights, sternStretch, anchorFor, lampFor, rearLampFor, challengerBoomTips, challengerViewport, CAPSULE_SIDE_VIEWPORT, COCKPIT, REAR_LAMP } from '../art/sub';
import { drawIslandGulls } from '../art/gulls';
import { noseTip, propWake, SHIP_PROP_WAKE } from '../art/sub';
import { drawSharkTankBack, drawSharkTankFront } from '../art/hammerhead';
import { drawBoostSwirl } from '../art/swirl';
import { ULYSSES_SCALE } from '../art/ulysses';
import { TRITON_DOME } from '../art/triton';
import { drawVessel, drawIceChunk, drawVesselCrust } from '../art/vessel';
import { drawClawArm, drawClawHead, drawHook } from '../art/claw';
import { drawPalm } from '../art/palms';
import { drawShip, setShipLight, drawIsland, dockPoles, drawCloud, cloudShape, drawBuoy, drawPortal, drawPortalStone, drawWreck, drawDeco, drawFormation, CRANE_TIP, SHIP_LAMPS } from '../art/scenery';
import { drawRig, drawRigGlow, RIG_LAMPS, RIG_REACH, RIG_RISER } from '../art/rig';
import { BACKGROUND_KINDS, CREATURE_EXTENT, anglerRelSize } from '../data/creatures';
import { drawCreature, drawSquidPiece, drawChew, drawLureBulb, anglerLure, lureGlow, leviathanGlows, drawLeviathanGlows } from '../art/creatures';
import { drawItem, drawSparkle, drawStink } from '../art/items';
import { drawRainFall, drawRainRipples, drawSnowFall } from './weather';
import { drawLandPenguins, drawPolarSky, drawPolarUnder, drawPolarFloes, drawPolarGiant, clipToGiant, drawShelf, drawShelfFar, clipOutsideShelf, drawShelfSplash, drawShelfPenguins, drawPenguinPerch } from '../art/polar';
import { waveY, swellY, chopAt, setSea, mixColor, lerp, clamp, wrapBubble } from '../util';
import { BACK_LAYERS, type AirPocket, type Creature } from '../game/world';
import { daylight, moonPhase } from './daylight';
import { drawStars, drawShootingStar, drawAirplane, drawMoon, MOON_RADIUS } from './nightSky';
import { lightCover, type Light } from './lighting';
import { FrontLayer } from './frontLayer';

const WRECK_EXTENT: Record<WreckKind, number> = { sloop: 220, galleon: 440, containers: 340, freighter: 1700, titanic: 1000 };
const DIM_W = 640;
const DIM_H = 560;
const DIM_OX = 320;
const DIM_OY = 440;
const DIM_SCALE = 0.75;
const dimCanvas = document.createElement('canvas');

/** Draws something at the current origin; when `dim` is set it is shaded darker and shrunk toward its base at `baseY`, so it reads as sitting back in a tunnel mouth instead of blocking it. */
const flash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Small jagged static bolts that flicker out from an ellipse (rx, ry) around a point. */
function drawStaticBolts(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, rx: number, ry: number, count: number) {
  const frame = Math.floor(t * 9);
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.strokeStyle = 'rgba(214, 240, 255, 0.85)';
  ctx.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    const k = frame * 13 + i * 5;
    if (flash(k) < 0.45) continue;
    const a = flash(k + 1) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const len = 8 + flash(k + 2) * 8;
    ctx.beginPath();
    ctx.moveTo(x + dx * rx, y + dy * ry);
    for (let seg = 1; seg <= 4; seg++) {
      const d = (len * seg) / 4;
      const zig = seg % 2 ? 4 : -4;
      ctx.lineTo(x + dx * (rx + d) - dy * zig, y + dy * (ry + d) + dx * zig);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawDimmed(ctx: CanvasRenderingContext2D, dim: boolean, draw: (c: CanvasRenderingContext2D) => void, baseY = 0) {
  if (!dim) {
    draw(ctx);
    return;
  }
  const m = ctx.getTransform();
  const sc = Math.hypot(m.a, m.b);
  const w = Math.ceil(DIM_W * sc);
  const h = Math.ceil(DIM_H * sc);
  if (dimCanvas.width !== w || dimCanvas.height !== h) {
    dimCanvas.width = w;
    dimCanvas.height = h;
  }
  const c = dimCanvas.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, w, h);
  c.setTransform(sc, 0, 0, sc, DIM_OX * sc, DIM_OY * sc);
  c.translate(0, baseY);
  c.scale(DIM_SCALE, DIM_SCALE);
  c.translate(0, -baseY);
  draw(c);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'source-over';
  ctx.drawImage(dimCanvas, -DIM_OX, -DIM_OY, DIM_W, DIM_H);
}

/** Seconds for a treasure's sparkles to go left, right, then rest. */
const SPARKLE_CYCLE = 2.9;
const SPARKLE_SIZE = 6;

const DEG = Math.PI / 180;
/** Lowest-aimed beam angles at rest, below the sub's heading; each beam in turn sweeps down to straight below the sub. */
const FRONT_BEAM_DOWN = 15 * DEG;
const REAR_BEAM_DOWN = 20 * DEG;
/** Seconds for the beam to sway once each way and back. */
const SWAY_PERIOD = 8;

/** Sun and moon rays fade out below this height above the horizon. */
const RAY_FADE_ANGLE = (5 * Math.PI) / 180;
/** 0 before `range[0]`, 1 after `range[1]`, easing between; always 1 without a range. */
const fadeIn = (range: [number, number] | undefined, x: number) => {
  if (!range) return 1;
  const u = clamp((x - range[0]) / (range[1] - range[0]), 0, 1);
  return u * u * (3 - 2 * u);
};

/** Height of the sky above the waterline, in world px; matches the view at the surface. */
const SKY_HEIGHT = 400;
/** Depth of the extra cloud layer above the usual sky in the oil rig's zone, in screen units. */
const RIG_HIGH_CLOUDS = 220;
/** Share of clouds left under a clear sky. */
const CLEAR_SKY_CLOUDS = 0.6;

/** How strong the water's wash is at each depth in px (10 px is 1 m); it reaches zero at the deepest sea floor. */
const WASH_STOPS: [number, number][] = [[0, 0.55], [30, 0.4], [100, 0.3], [300, 0.2], [1000, 0.1]];

/** Spacing in layer px between far islands, and how little they move with the camera (0 = stuck to the screen, 1 = fixed to the world). */
const FAR_SPACING = 2400;
const FAR_PARALLAX = 0.2;

/** The far ship sails right at this many px per second, over a stretch it fades in and out of. */
const FAR_SHIP_SPEED = 3;
const FAR_SHIP_RANGE = 1600;

const farRand = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The front wave layer, a little out of step with the water behind it; its big swell stays close so the two don't split apart. */
const frontY = (x: number, t: number) => waveY(x, t + 0.7) - swellY(x, t + 0.7) + swellY(x, t + 0.15) + 5;

/** Little breaking crests on the choppy stretch of sea. */
function drawWhitecaps(ctx: CanvasRenderingContext2D, left: number, right: number, t: number) {
  const CELL = 130;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let c = Math.floor((left - CELL) / CELL); c * CELL <= right + CELL; c++) {
    const x = c * CELL + ((c * 73) % 97);
    // only near a crest, where the surface is higher than its calm line
    const size = chopAt(x) * clamp((-swellY(x, t + 0.15) - 6) / 12, 0, 1);
    if (size <= 0.05) continue;
    for (const [dx, r] of [[-14, 3], [-5, 5], [5, 4], [13, 2.5]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * size, frontY(x + dx * size, t), r * 1.5 * size, r * 0.7 * size, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Far islands as tiny hazy specks on the waterline, each with a few trees and sometimes a house. */
function drawFarIslands(ctx: CanvasRenderingContext2D, from: number, to: number, shift: number, color: string, night: number, fixed?: number[]) {
  ctx.fillStyle = color;
  const first = fixed ? 0 : Math.floor(from / FAR_SPACING);
  const last = fixed ? fixed.length - 1 : Math.floor(to / FAR_SPACING);
  for (let i = first; i <= last; i++) {
    if (!fixed && farRand(i, 1) < 0.2) continue;
    const x = fixed ? fixed[i] + shift : i * FAR_SPACING + (farRand(i, 2) - 0.5) * 1200 + shift;
    const w = 22 + farRand(i, 3) * 14;
    const reach = w * 1.5;
    const ground = (dx: number) => {
      const u = Math.min(1, Math.abs(dx) / reach);
      return 5 - 14 * Math.pow(1 - u * u, 1.2) + Math.sin(dx * 0.45 + i) * 1.1 * Math.sin(Math.PI * u);
    };
    ctx.beginPath();
    ctx.moveTo(x - reach, 16);
    for (let n = -16; n <= 16; n++) ctx.lineTo(x + (n / 16) * reach, ground((n / 16) * reach));
    ctx.lineTo(x + reach, 16);
    ctx.closePath();
    ctx.fill();
    const trees = 2 + Math.floor(farRand(i, 4) * 3);
    for (let n = 0; n < trees; n++) {
      const dx = (n / (trees - 1) - 0.5) * w * 1.1;
      const th = 7 + farRand(i, 10 + n) * 5;
      const base = ground(dx) + 1;
      ctx.fillRect(x + dx - 0.5, base - th * 0.8, 1, th * 0.8);
      ctx.beginPath();
      ctx.ellipse(x + dx, base - th * 0.85, 3, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (farRand(i, 5) > 0.35) {
      const hdx = (farRand(i, 6) - 0.5) * w * 0.5;
      const base = ground(hdx) + 1.5;
      const hx = x + hdx;
      ctx.fillRect(hx - 3, base - 6, 6, 6);
      ctx.beginPath();
      ctx.moveTo(hx - 4, base - 6);
      ctx.lineTo(hx, base - 10);
      ctx.lineTo(hx + 4, base - 6);
      ctx.closePath();
      ctx.fill();
      if (night > 0.05) {
        ctx.fillStyle = `rgba(255,214,120,${0.55 * night})`;
        ctx.fillRect(hx - 1, base - 4.5, 2, 2);
        ctx.fillStyle = color;
      }
    }
  }
}

/** How far the distant coast is raised above the waterline. */
const FAR_COAST_LIFT = 9;

/** How long the distant coast takes to slope down into the sea, and how far under the waterline it ends. */
const FAR_SHORE_RUN = 170;
const FAR_SHORE_FOOT = 15;

function shoreY(x: number, end: number, y: number, seed: number) {
  const d = end - x;
  const k = clamp(d / FAR_SHORE_RUN, 0, 1);
  const bumps = (Math.sin(d * 0.09 + seed) * 2.2 + Math.sin(d * 0.23 + seed * 2) * 1.3) * Math.sin(Math.PI * k);
  return FAR_SHORE_FOOT + (y - FAR_SHORE_FOOT) * k + bumps;
}

/** A distant light's brightness, shimmering quickly between half and full, each on its own beat. */
const shimmer = (t: number, k: number) => 0.75 + 0.25 * Math.sin(t * (7 + farRand(k, 61) * 5) + farRand(k, 62) * Math.PI * 2);

/** A hazy continent on the horizon running west from `edge`, with a lighthouse on a headland whose beam turns. */
function drawFarCoast(ctx: CanvasRenderingContext2D, edge: number, t: number, color: string, farColor: string, night: number) {
  ctx.save();
  ctx.translate(0, -FAR_COAST_LIFT);
  const ridge = (base: number, amp: number, step: number, seed: number, fill: string, from: number, to: number) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(to, 32);
    for (let x = to; x >= from; x -= step) {
      const k = (to - x) / step;
      const fade = Math.min(1, (x - from) / 500);
      const rise = Math.min(1, (to - x) / 160 + 0.1);
      const h = (0.5 + 0.5 * Math.sin(k * 0.21 + seed) * Math.sin(k * 0.067 + seed * 2.3)) * amp + farRand(Math.round(k), seed) * amp * 0.25;
      ctx.lineTo(x, shoreY(x, to, 2 - (base + h) * rise * (0.55 + 0.45 * fade), seed));
    }
    ctx.lineTo(from, 32);
    ctx.closePath();
    ctx.fill();
  };
  const massifH = (height: number, start: number, span: number, seed: number, d: number) => {
    const u = Math.min(1, Math.max(0, (d - start) / span));
    const ridged = 1 - Math.abs(Math.sin(d * 0.0042 + seed)) * 0.32 - Math.abs(Math.sin(d * 0.013 + seed * 2)) * 0.12;
    return height * u * u * (3 - 2 * u) * ridged;
  };
  const massif = (height: number, start: number, span: number, seed: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(edge - 4200, 32);
    for (let x = edge - 4200; x <= edge; x += 10) ctx.lineTo(x, shoreY(x, edge, 2 - massifH(height, start, span, seed, edge - x), seed));
    ctx.lineTo(edge, 32);
    ctx.closePath();
    ctx.fill();
  };
  const towns = (height: number, start: number, span: number, seed: number, salt: number, low: number) => {
    if (night < 0.05) return;
    for (let k = 0; k < 60; k++) {
      if (farRand(k, salt) < 0.12) continue;
      const d = 470 + k * 62 + (farRand(k, salt + 1) - 0.5) * 40;
      const count = 7 + Math.floor(farRand(k, salt + 2) * 9);
      const level = low + farRand(k, salt + 3) * 0.4;
      for (let n = 0; n < count; n++) {
        const dd = d + (farRand(k * 17 + n, salt + 4) - 0.5) * 48;
        const top = massifH(height, start, span, seed, dd);
        if (top < 10) continue;
        const y = 2 - top * (level + (farRand(k * 17 + n, salt + 5) - 0.5) * 0.16);
        ctx.globalAlpha = shimmer(t, k * 17 + n);
        ctx.fillStyle = `rgba(255,200,80,${night})`;
        ctx.fillRect(edge - dd, y, 1.7, 1.7);
      }
    }
    ctx.globalAlpha = 1;
  };
  massif(175, 380, 650, 0.6, farColor);
  towns(175, 380, 650, 0.6, 50, 0.42);
  massif(105, 450, 560, 2.4, mixColor(farColor, color, 0.45));
  towns(105, 450, 560, 2.4, 70, 0.14);
  ridge(4, 26, 18, 1.7, farColor, edge - 4200, edge + 40);
  ridge(1, 11, 14, 4.1, color, edge - 4200, edge - 30);

  const c0 = edge - 700;
  const c1 = edge - 450;
  const near = mixColor(color, '#1A2740', 0.3 + 0.2 * night);
  if (night > 0.05) {
    const cx = (c0 + c1) / 2;
    const rx = (c1 - c0) * 0.9;
    ctx.save();
    ctx.translate(cx, 2);
    ctx.scale(rx / 40, 1);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
    glow.addColorStop(0, `rgba(255,190,110,${0.34 * night})`);
    glow.addColorStop(0.5, `rgba(255,190,110,${0.14 * night})`);
    glow.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-40, -40, 80, 44);
    ctx.restore();
  }
  const blocks = Array.from({ length: 36 }, (_, i) => {
    const u = i < 16 ? Math.min(1, Math.max(0, (farRand(i, 30) + farRand(i, 31)) / 2)) : Math.min(1.15, Math.max(-0.15, (farRand(i, 30) + farRand(i, 31)) / 2 + (farRand(i, 34) - 0.5) * 0.3));
    const depth = Math.min(1, Math.max(0, u * 0.8 + farRand(i, 32) * 0.35));
    return { i, x: c0 + u * (c1 - c0) + (farRand(i, 33) - 0.5) * 20, depth };
  }).sort((p, q) => q.depth - p.depth);
  for (const { i, x, depth } of blocks) {
    const low = i >= 16;
    const sc = 1 - 0.62 * depth;
    const w = (low ? 4 + farRand(i, 21) * 5 : 9 + farRand(i, 21) * 5) * sc;
    const h = low ? (4 + farRand(i, 22) * 6) * sc : (22 + farRand(i, 22) * 16) * sc * (farRand(i, 27) > 0.78 ? 1.3 : 1);
    const bx = x - w / 2;
    ctx.fillStyle = mixColor(near, farColor, depth * 0.5);
    ctx.fillRect(bx, 3 - h, w, h + 6);
    const roof = low ? 1 : farRand(i, 28);
    if (roof < 0.3) {
      ctx.beginPath();
      ctx.moveTo(bx, 3 - h);
      ctx.lineTo(bx + w / 2, 3 - h - 7 * sc);
      ctx.lineTo(bx + w, 3 - h);
      ctx.closePath();
      ctx.fill();
    } else if (roof < 0.6) {
      ctx.fillRect(bx + w / 2 - 0.4, 3 - h - 6 * sc, 0.8, 6 * sc);
    }
    if (night > 0.05) {
      ctx.fillStyle = `rgba(255,214,130,${night})`;
      const gap = 2.4 * sc;
      for (let wy = 3 - h + 2.5 * sc; wy < 1; wy += gap + 1) {
        for (let wx = bx + 1.2 * sc; wx < bx + w - 1.2 * sc; wx += gap) {
          const col = i * 31 + Math.round(wx - bx);
          if (farRand(col, Math.floor(wy) + 40) <= 0.4) continue;
          ctx.globalAlpha = shimmer(t, col * 53 + Math.floor(wy));
          ctx.fillRect(wx, wy, Math.max(0.7, sc), Math.max(0.8, 1.2 * sc));
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  const lx = edge - 150;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(lx - 46, 32);
  ctx.quadraticCurveTo(lx - 22, -9, lx - 4, -9);
  ctx.lineTo(lx + 8, -9);
  for (const [dx, y] of [[16, -6], [23, -6.5], [34, -1], [43, 0], [56, 7], [70, FAR_SHORE_FOOT]]) ctx.lineTo(lx + dx, y);
  ctx.lineTo(lx + 70, 32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(lx - 3.2, -9);
  ctx.lineTo(lx - 2, -34);
  ctx.lineTo(lx + 2, -34);
  ctx.lineTo(lx + 3.2, -9);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(lx - 3.2, -37.5, 6.4, 3.6);
  ctx.fillRect(lx - 2.6, -39.5, 5.2, 2);
  ctx.beginPath();
  ctx.moveTo(lx - 3.6, -39.5);
  ctx.lineTo(lx, -44);
  ctx.lineTo(lx + 3.6, -39.5);
  ctx.closePath();
  ctx.fill();

  const ly = -35.7;
  const turn = t * 0.9;
  const reach = Math.cos(turn);
  const glow = 0.28 + 0.72 * night;
  const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 16);
  halo.addColorStop(0, `rgba(255,236,170,${0.75 * glow})`);
  halo.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(lx, ly, 16, 0, Math.PI * 2);
  ctx.fill();
  const length = 420 * Math.abs(reach);
  if (length > 4) {
    const dir = Math.sign(reach);
    const beam = ctx.createLinearGradient(lx, 0, lx + dir * length, 0);
    beam.addColorStop(0, `rgba(255,240,190,${0.5 * glow})`);
    beam.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 0.8);
    ctx.lineTo(lx + dir * length, ly - 7 * Math.abs(reach));
    ctx.lineTo(lx + dir * length, ly + 7 * Math.abs(reach));
    ctx.lineTo(lx, ly + 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = `rgba(255,246,210,${0.6 + 0.4 * glow})`;
  ctx.beginPath();
  ctx.arc(lx, ly, 1.6 + 0.6 * Math.abs(reach), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A tiny cruise ship on the horizon, bow to the right, centered at x. */
function drawFarShip(ctx: CanvasRenderingContext2D, x: number, haze: (c: string) => string, night: number) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.fillStyle = haze('#F2F4F7');
  ctx.beginPath();
  ctx.moveTo(-46, -6);
  ctx.lineTo(44, -6);
  ctx.lineTo(51, -9);
  ctx.lineTo(52, -9);
  ctx.lineTo(49.5, 1);
  ctx.lineTo(-46, 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-40, -11, 74, 5);
  ctx.fillRect(-34, -15, 58, 4);
  ctx.fillRect(-20, -18, 30, 3);
  ctx.fillStyle = haze('#B02A28');
  ctx.beginPath();
  ctx.moveTo(-46, 1);
  ctx.lineTo(49.5, 1);
  ctx.lineTo(45, 8);
  ctx.lineTo(-46, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = haze('#2B3550');
  ctx.fillRect(-46, 0.2, 95.5, 0.9);
  ctx.fillStyle = haze('#D9442F');
  ctx.beginPath();
  ctx.moveTo(-18, -18);
  ctx.lineTo(-10, -18);
  ctx.lineTo(-9, -24);
  ctx.lineTo(-19, -23);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = haze('#C8CDD6');
  ctx.fillRect(6, -22, 0.8, 4);

  const rows: [number, number, number][] = [[-9, -38, 31], [-13.5, -32, 21], [-16.8, -18, 7], [-3.5, -42, 44]];
  ctx.fillStyle = haze('#6F7A8E');
  for (const [y, x0, x1] of rows) for (let wx = x0; wx <= x1; wx += 3) ctx.fillRect(wx, y, 1, 1);
  if (night > 0.05) {
    ctx.fillStyle = `rgba(255,214,120,${0.55 * night})`;
    for (const [y, x0, x1] of rows) for (let wx = x0; wx <= x1; wx += 3) ctx.fillRect(wx, y, 1, 1);
    ctx.fillStyle = `rgba(255,120,100,${0.55 * night})`;
    ctx.fillRect(6, -23, 1, 1);
  }
  ctx.restore();
}

const SHIP_BEAM_RANGE = 190;
const SHIP_BEAM_SPREAD = 0.5;

const INTRO_DEF = { ...ZONES[4], islands: [], wrecks: [], caves: [], polar: undefined, farScenery: undefined, space: undefined, catalog: undefined };
const INTRO_DAY = 0.38;

/** How much of the scene still shows in the darkest water while playing as an animal. */
const SHARK_MIN_LIGHT = 0.33;
/** The same floor once night vision has fully kicked in, so the outlines do more of the work. */
const SHARK_DEEP_LIGHT = 0.2;
const SHARK_FLAT_HITS = new Array<number>(90).fill(-1);

/** How brightly the sub's glow reflects off a pocket's water onto its walls: 1 afloat, fading out as it dives away. */
function pocketGlow(p: AirPocket, x: number, y: number) {
  if (y < p.level - p.r * 1.5) return 0;
  return clamp(1 - (y - p.level - 40) / 160, 0, 1) * clamp((p.r * 1.25 - Math.abs(x - p.x)) / 60, 0, 1);
}

/** A drifting honeycomb of bright lines, brightest near (x, y). */
function drawCaustics(ctx: CanvasRenderingContext2D, p: AirPocket, t: number, x: number, y: number, power: number) {
  const [w, h] = [34, 40];
  const cols = Math.ceil((p.r * 2.6) / w);
  const rows = Math.ceil((p.r * 1.6) / h) + 1;
  // The fixed offsets make the cells uneven; the time terms make them drift.
  const node = (i: number, j: number): [number, number] => [
    p.x - p.r * 1.3 + i * w + Math.sin(i * 12.9 + j * 78.2) * 11 + Math.sin(t * 0.9 + i * 1.7 + j * 2.3) * 9 + Math.sin(t * 0.55 + j * 4.1) * 6,
    p.level - p.r * 1.6 + j * h + ((i + j) % 2 ? -8 : 8) + Math.sin(i * 39.3 + j * 11.1) * 10 + Math.cos(t * 0.75 + i * 2.9 + j * 1.3) * 9,
  ];
  const web = new Path2D();
  const link = (a: [number, number], b: [number, number], bow: number) => {
    web.moveTo(...a);
    web.quadraticCurveTo((a[0] + b[0]) / 2 - (b[1] - a[1]) * bow, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bow, ...b);
  };
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const a = node(i, j);
      const bow = Math.sin(t * 0.8 + i * 3.7 + j * 5.9) * 0.22;
      if (i < cols) link(a, node(i + 1, j), bow);
      if (j < rows && (i + j) % 2 === 0) link(a, node(i, j + 1), -bow);
    }
  }
  const light = ctx.createRadialGradient(x, y, 0, x, y, p.r * 1.7);
  light.addColorStop(0, 'rgba(190,236,255,1)');
  light.addColorStop(0.45, 'rgba(170,224,250,0.65)');
  light.addColorStop(1, 'rgba(150,210,245,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = light;
  ctx.lineCap = 'round';
  for (const [width, alpha] of [[9, 0.04], [4, 0.06], [1.5, 0.13]]) {
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha * power;
    ctx.stroke(web);
  }
}

/** Fills the part of a pocket above its waterline with air; the caller clips to the cave. */
function drawAirPocket(ctx: CanvasRenderingContext2D, p: AirPocket, t: number, wall: string, sub: { x: number; y: number }) {
  const [x0, x1, top] = [p.x - p.r * 1.3, p.x + p.r * 1.3, p.level - p.r * 1.6];
  const surface = (x: number) => p.level + Math.sin(x * 0.045 + t * 1.8) * 2.5 + Math.sin(x * 0.11 - t * 2.6) * 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, top);
  for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, surface(x));
  ctx.lineTo(x1, top);
  ctx.closePath();
  ctx.fillStyle = wall;
  ctx.fill();
  const power = pocketGlow(p, sub.x, sub.y);
  if (power > 0) {
    ctx.save();
    ctx.clip();
    drawCaustics(ctx, p, t, sub.x, p.level, power);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(235,252,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, surface(x));
  ctx.stroke();
}

/** Rings the ship's sonar sends down to map the sea floor, more of them at higher levels. */
function drawShipPing(ctx: CanvasRenderingContext2D, x: number, y: number, age: number, level: number) {
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < level; i++) {
    const p = (age - i * 0.25) / 1.8;
    if (p <= 0 || p >= 1) continue;
    ctx.strokeStyle = `rgba(150,255,220,${0.7 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(x, y, 10 + p * STATS.shipPingReach[level], Math.PI * 0.3, Math.PI * 0.7);
    ctx.stroke();
  }
}

const crabCover = new FrontLayer();

function drawDepthLines(g: Game, oy: number, k: number) {
  const { ctx } = g;
  const u = g.view.ui * g.view.dpr;
  const lines = [
    ...DEPTH_ZONES.filter((z) => z.from > 0).map((z) => ({ m: z.from, text: z.name, zone: true })),
    ...LANDMARKS.map((l) => ({ m: l.m, text: `${l.name} · ${l.m.toLocaleString()} m`, zone: false })),
  ];
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `700 ${11 * u}px Fredoka, Nunito, sans-serif`;
  ctx.textBaseline = 'bottom';
  ctx.lineJoin = 'round';
  const w = g.canvas.width;
  for (const l of lines) {
    const y = l.m * PX_PER_M * k + oy;
    if (y < -20 * u || y > g.canvas.height + 20 * u) continue;
    ctx.setLineDash(l.zone ? [10 * u, 6 * u] : [2 * u, 7 * u]);
    ctx.lineCap = 'round';
    ctx.lineWidth = (l.zone ? 2 : 2.5) * u;
    ctx.strokeStyle = l.zone ? 'rgba(255,255,255,0.55)' : 'rgba(255,214,102,0.6)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.setLineDash([]);
    const x = w - 14 * u;
    ctx.textAlign = 'right';
    ctx.lineWidth = 4 * u;
    ctx.strokeStyle = 'rgba(10,20,60,0.75)';
    ctx.strokeText(l.text, x, y - 4 * u);
    ctx.fillStyle = l.zone ? '#E8F6FF' : '#FFE29A';
    ctx.fillText(l.text, x, y - 4 * u);
  }
  ctx.restore();
}

export function renderScene(g: Game) {
  updateArrivalHint(g);
  const { ctx, view, cam, world, t } = g;
  const intro = g.intro;
  const def = intro ? INTRO_DEF : world.def;
  const k = view.scale * view.dpr;
  const W = view.w;
  const H = view.h;
  const left = cam.x - W / 2;
  const top = cam.y - H / 2;
  const right = left + W;
  const bottom = top + H;
  const sx = g.shake > 0 ? (Math.random() - 0.5) * g.shake * 24 : 0;
  const sy = g.shake > 0 ? (Math.random() - 0.5) * g.shake * 24 : 0;
  const ox = (-left + sx) * k;
  const oy = (-top + sy) * k;
  const inView = (x: number, m = 150) => !intro && x > left - m && x < right + m;

  setSea(def.chop);
  const space = !!def.space;
  const { night, warm, sunAngle, moonAngle } = space ? { night: 0, warm: 0, sunAngle: 0, moonAngle: 0 } : daylight(intro ? INTRO_DAY : g.day);
  const rain = space || intro ? 0 : g.rain;
  const phase = moonPhase(g.days, g.day);
  const moonlight = 0.35 + 0.65 * ((1 - Math.cos(phase * Math.PI * 2)) / 2);
  const clear = 1 - rain * 0.85;
  /** Lights on the ship: at night, and always on a moon. */
  const lampNight = space ? 1 : night;
  /** The color the water darkens toward in the deep. */
  const abyss = space ? '#1A0305' : '#0A1A3E';
  const water0 = mixColor(def.water[0], '#0E2A5C', night * 0.65);
  const water1 = mixColor(def.water[1], '#030818', night * 0.55);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = water1;
  ctx.fillRect(0, 0, g.canvas.width, g.canvas.height);
  ctx.setTransform(k, 0, 0, k, ox, oy);

  /** In the oil rig's zone the sky keeps one size on screen, so the camera pulling back only reveals more of it. */
  const steadySky = !intro && !!def.rig;

  // Sky
  if (top < 20) {
    const sky = ctx.createLinearGradient(0, -SKY_HEIGHT / (steadySky ? view.zoom : 1), 0, 0);
    const gloom = mixColor('#8E99A6', '#141A2A', night);
    sky.addColorStop(0, mixColor(mixColor(mixColor(def.sky[0], '#F28BA0', warm * 0.3), '#060B2A', night), gloom, rain * 0.8));
    sky.addColorStop(1, mixColor(mixColor(mixColor(def.sky[1], '#FFA070', warm * 0.55), '#1C2C68', night), gloom, rain * 0.7));
    ctx.fillStyle = sky;
    ctx.fillRect(left - 20, top - 20, W + 40, -top + (def.chop ? 70 : 40));

    // Stars, sun, moon and clouds are far away, so they ignore the dive zoom and stay at their normal size.
    const k0 = view.ui * view.dpr;
    ctx.save();
    ctx.setTransform(k0, 0, 0, k0, 0, oy);
    const skyW = g.canvas.width / k0;
    const skyH = SKY_HEIGHT * (steadySky ? 1 : view.zoom);

    const body = (angle: number) => ({ x: skyW * (0.5 - 0.42 * Math.cos(angle)), y: 10 - 0.75 * skyH * Math.sin(angle) });
    const moon = !space && night > 0 && Math.sin(moonAngle) > -0.25 ? body(moonAngle) : null;
    if (night > 0 || space) {
      const stars = { ctx, w: skyW, h: SKY_HEIGHT, top: oy / k0, t, alpha: space ? 1 : night * clear };
      drawStars(stars, moon && { ...moon, r: MOON_RADIUS + 3 }, space);
      if (!space) {
        drawShootingStar(stars);
        if (!def.polar) drawAirplane(stars);
      }
    }

    if (!space && Math.sin(sunAngle) > -0.25) {
      const p = body(sunAngle);
      ctx.globalAlpha = clear;
      const tint = mixColor('#FFF6D0', '#FFD9A0', warm * 0.5);
      const fade = (a: number) => tint.replace('rgb(', 'rgba(').replace(')', `,${a})`);
      const corona = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, 110);
      corona.addColorStop(0, 'rgba(255,252,235,0.55)');
      corona.addColorStop(0.25, fade(0.22));
      corona.addColorStop(1, fade(0));
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 110, 0, Math.PI * 2);
      ctx.fill();
      const disc = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 22);
      disc.addColorStop(0, '#FFFFFF');
      disc.addColorStop(0.7, '#FFFFFF');
      disc.addColorStop(1, mixColor('#FFFBE6', '#FFE9C0', warm * 0.6));
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (moon) drawMoon(ctx, moon.x, moon.y, phase, night * clear);

    const cloudColor = mixColor(mixColor('#FFFFFF', '#46567F', night * 0.85), mixColor('#7C8795', '#222B40', night), rain * 0.85);
    const span = skyW + 900;
    const thinning = def.clearSky ? fadeIn(def.clearSky, cam.x) * (1 - clamp(rain * 1.5, 0, 1)) : 0;
    for (let i = 0; i < (space ? 0 : steadySky ? 26 : 14); i++) {
      const rainOnly = i >= 9 && i < 14;
      if (rainOnly && rain <= 0.02) continue;
      const drift = i * 610 - cam.x * 0.3 + t * (5 + (i % 3) * 2);
      // rerolled each time a cloud wraps around off screen
      const kept = farRand(Math.floor(drift / span) * 31 + i, 5) < CLEAR_SKY_CLOUDS;
      ctx.globalAlpha = (rainOnly ? clamp(rain * 1.5, 0, 1) : 1) * (kept ? 1 : 1 - thinning);
      if (ctx.globalAlpha <= 0) continue;
      const shape = cloudShape(i);
      const x = -450 + (((drift % span) + span) % span);
      ctx.save();
      const y = i < 14 ? (-340 + shape.height * 140) * (skyH / SKY_HEIGHT) : -SKY_HEIGHT - ((i * 0.618) % 1) * RIG_HIGH_CLOUDS;
      ctx.translate(x, y);
      drawCloud(ctx, i, cloudColor);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  if (def.farScenery && top < 20) {
    const shift = cam.x * (1 - FAR_PARALLAX);
    const fixed = def.farIslandsAt?.map((ax) => ax - ax * (1 - FAR_PARALLAX));
    drawFarIslands(ctx, left - 400 - shift, right + 400 - shift, shift, mixColor(mixColor(def.sky[1], '#7C9CB8', 0.55), '#0B1430', night * 0.7), night, fixed);
    if (def.farCoastAt !== undefined) {
      const far = mixColor(mixColor(def.sky[1], '#7C9CB8', 0.55), '#0B1430', night * 0.7);
      drawFarCoast(ctx, def.farCoastAt * FAR_PARALLAX + shift, t, mixColor(far, '#3E5670', 0.35 + 0.4 * night), mixColor(far, def.sky[1], 0.45 * (1 - night)), night);
    }
    if (def.farShipAt !== undefined) {
      const haze = (c: string) => mixColor(mixColor(c, def.sky[1], 0.35), '#0B1430', night * 0.7);
      const run = (t * FAR_SHIP_SPEED + FAR_SHIP_RANGE / 2) % FAR_SHIP_RANGE;
      const edge = Math.min(1, run / 250, (FAR_SHIP_RANGE - run) / 250);
      ctx.globalAlpha = edge;
      drawFarShip(ctx, def.farShipAt * FAR_PARALLAX + cam.x * (1 - FAR_PARALLAX) + run - FAR_SHIP_RANGE / 2, haze, night);
      ctx.globalAlpha = 1;
    }
  }

  if (def.polar && top < 20) {
    drawPolarSky(ctx, left, right, cam.x, t, mixColor(def.sky[1], '#7C9CB8', 0.25), night, def.polar.bergs, def.polar.peaks);
  }

  for (const isl of def.islands) {
    if (!inView(isl.x, 250 * (def.islandWidth ?? ISLAND_WIDTH) + 250)) continue;
    ctx.save();
    ctx.translate(isl.x, 0);
    drawIsland(ctx, t, isl.name, lampNight, def.islandWidth ?? ISLAND_WIDTH, !hinted(isl.name));
    if (!space) drawIslandGulls(ctx, t, isl.name, def.islandWidth ?? ISLAND_WIDTH, night);
    ctx.restore();
  }

  // Water body
  const deepPx = def.darkness[1] * PX_PER_M;
  const water = ctx.createLinearGradient(0, 0, 0, deepPx);
  water.addColorStop(0, water0);
  water.addColorStop(1, water1);
  ctx.fillStyle = water;
  ctx.beginPath();
  ctx.moveTo(left - 20, bottom + 20);
  for (let x = left - 20; x <= right + 20; x += 16) ctx.lineTo(x, waveY(x, t));
  ctx.lineTo(right + 20, bottom + 20);
  ctx.closePath();
  ctx.fill();

  if (top < 500 && !space) {
    const step = 260;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left - 20, bottom + 20);
    for (let x = left - 20; x <= right + 20; x += 16) ctx.lineTo(x, waveY(x, t));
    ctx.lineTo(right + 20, bottom + 20);
    ctx.closePath();
    ctx.clip();
    const sources = [
      { shaft: 0.0625 * (1 - night), tint: '255,255,255', angle: sunAngle, phase: 0 },
      { shaft: 0.044 * night * moonlight, tint: '200,215,255', angle: moonAngle, phase: 2 },
    ];
    for (const src of sources) {
      const up = clamp(Math.sin(src.angle) / Math.sin(RAY_FADE_ANGLE), 0, 1);
      const shaft = src.shaft * up * up * (3 - 2 * up);
      if (shaft <= 0.001) continue;
      const rays = ctx.createLinearGradient(0, 0, 0, 520);
      rays.addColorStop(0, `rgba(${src.tint},${shaft})`);
      rays.addColorStop(0.5, `rgba(${src.tint},${shaft * 0.6})`);
      rays.addColorStop(1, `rgba(${src.tint},0)`);
      ctx.fillStyle = rays;
      /** How far the rays lean over their length: toward the right when the light is in the left of the sky, straight down overhead, toward the left when it is in the right. */
      const lean = Math.cos(src.angle) * 300;
      const margin = step + Math.abs(lean);
      for (let x0 = Math.floor((left - margin) / step) * step; x0 < right + margin; x0 += step) {
        const sway = Math.sin(t * 0.4 + x0 + src.phase) * 30;
        const bend = (y: number) => {
          const f = y / 520;
          return lean * f + sway * (1 - 0.6 * f) + Math.sin(y * 0.014 - t * 0.7 + x0 * 0.01 + src.phase) * 12 * f + Math.sin(y * 0.031 + t * 0.45 + x0) * 4 * f;
        };
        const spread = (y: number) => 60 + 60 * (y / 520);
        ctx.beginPath();
        for (let y = 0; y <= 520; y += 40) ctx.lineTo(x0 + bend(y), y);
        for (let y = 520; y >= 0; y -= 40) ctx.lineTo(x0 + spread(y) + bend(y), y);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  if (def.polar && top < 900) drawPolarUnder(ctx, left, right, cam.x, t, water1, night, def.polar.bergs);

  // Parallax mountains sit behind everything else, including the islands' underwater peaks.
  if (bottom > 200 && !intro) {
    const ridgeFade = fadeIn(def.polar?.ridges, cam.x);
    BACK_LAYERS.forEach((layer, i) => {
      if (ridgeFade <= 0.01) return;
      const shift = cam.x * (1 - layer.p);
      const fill = ctx.createLinearGradient(0, 0, 0, deepPx);
      fill.addColorStop(0, mixColor(water0, abyss, layer.dark));
      fill.addColorStop(1, mixColor(water1, abyss, layer.dark));
      ctx.fillStyle = fill;
      ctx.globalAlpha = layer.alpha * ridgeFade;
      ctx.beginPath();
      ctx.moveTo(left - 30, bottom + 30);
      for (let c = Math.floor((left - 30 - shift) / 24) * 24; c + shift <= right + 30; c += 24) {
        ctx.lineTo(c + shift, world.layerFloorAt(c, i));
      }
      ctx.lineTo(right + 30, bottom + 30);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  // Each island is the peak of a faint mountain that keeps going down behind everything.
  const peakDepth = world.floorMax + 200;
  const mountains = def.islands.filter((isl) => inView(isl.x, (250 + peakDepth * 0.25 + 40) * (def.islandWidth ?? ISLAND_WIDTH)));
  if (mountains.length) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left - 20, bottom + 20);
    for (let x = Math.floor((left - 20) / 16) * 16; x <= right + 20; x += 16) ctx.lineTo(x, waveY(x, t));
    ctx.lineTo(right + 20, bottom + 20);
    ctx.closePath();
    ctx.clip();
    const y0 = Math.max(6, Math.floor((top - 60) / 60) * 60);
    const y1 = Math.min(peakDepth, Math.ceil((bottom + 60) / 60) * 60);
    const fade = ctx.createLinearGradient(0, 0, 0, deepPx);
    fade.addColorStop(0, mixColor(water0, abyss, 0.3));
    fade.addColorStop(1, mixColor(water1, abyss, 0.3));
    for (const isl of mountains) {
      if (y1 <= y0) continue;
      const half = (y: number) => (250 + y * 0.25 + Math.sin(y * 0.01 + isl.x) * 18 * Math.min(1, y / 200)) * (def.islandWidth ?? ISLAND_WIDTH);
      const rows: number[] = [y0];
      for (let y = Math.floor(y0 / 60) * 60 + 60; y <= y1; y += 60) if (y > y0) rows.push(y);
      ctx.beginPath();
      for (const y of rows) ctx.lineTo(isl.x - half(y), y);
      for (let i = rows.length - 1; i >= 0; i--) ctx.lineTo(isl.x + half(rows[i]), rows[i]);
      ctx.closePath();
      ctx.fillStyle = fade;
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,225,255,0.04)';
      ctx.lineWidth = 3;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        for (const y of rows) ctx.lineTo(isl.x + dir * half(y), y);
        ctx.stroke();
      }
      ctx.strokeStyle = mixColor('#6B4A2B', water0, 0.45);
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      for (const off of dockPoles(def.islandWidth ?? ISLAND_WIDTH)) {
        let px = isl.x + off;
        let py = 0;
        while (px > isl.x + half(py) - 12 && py < 500) {
          px -= 3;
          py += 3.6;
        }
        ctx.beginPath();
        ctx.moveTo(isl.x + off, -4);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (def.rig && inView(def.rig.x, RIG_REACH) && !space) {
    const rx = def.rig.x;
    ctx.save();
    ctx.translate(rx, 0);
    drawRig(ctx, { t, night, top, bottom, deep: water1, floorAt: (dx) => world.floorAt(rx + dx) });
    ctx.restore();
  }

  if (def.polar?.shelf) drawShelfFar(ctx, { left, right }, cam.x, def.polar.shelf, night, def.sky[1], water1);

  // Background creatures drift behind the sea floor and scenery.
  for (const c of world.creatures) if (inView(c.x, CREATURE_EXTENT[c.kind]) && BACKGROUND_KINDS.includes(c.kind)) drawCreature(ctx, c);

  if (def.polar?.shelf) {
    drawShelf(ctx, { left, right, top, bottom }, def.polar.shelf, world.caveBlobs, night, water1, def.ground[1]);
    drawShelfPenguins(ctx, { left, right }, def.polar.shelf, t, night);
  }

  // Sea floor
  if (bottom > 200 && !intro) {
    def.wrecks.forEach((w, wi) => {
      if (!inView(w.x, 1700)) return;
      ctx.save();
      ctx.translate(w.x, world.floorAt(w.x) + 16);
      drawWreck(ctx, w.kind, world.wreckFx[wi] ?? undefined);
      ctx.restore();
    });

    const inRock = (x: number, y: number) => y > world.floorAt(x) + 30;
    const drawItemAt = (it: (typeof world.items)[number]) => {
      ctx.save();
      ctx.translate(it.x, it.y + (it.y < world.floorAt(it.x) - 60 ? Math.sin(t * 1.5 + it.phase) * 4 : 0));
      drawDimmed(ctx, world.atMouth(it.x, it.y), (c) => {
        // restored so an item's own scale doesn't resize its sparkle
        c.save();
        drawItem(c, it.kind, t + it.phase, it.spin ?? 0);
        c.restore();
        if (ITEMS[it.kind].trash) drawStink(c, ITEMS[it.kind].size, t + it.phase);
        if (ITEMS[it.kind].treasure || it.kind === 'shell' || it.kind === 'conch') {
          const u = (t + it.phase * 1.4) % SPARKLE_CYCLE;
          if (u < 1) drawSparkle(c, -10, -6, SPARKLE_SIZE * Math.sin(Math.PI * u), Math.sin(Math.PI * u));
          else if (u < 2) drawSparkle(c, 10, -12, SPARKLE_SIZE * Math.sin(Math.PI * (u - 1)), Math.sin(Math.PI * (u - 1)));
        }
      }, ITEMS[it.kind].size * 0.45);
      ctx.restore();
    };

    // Everything resting on the sea floor is drawn first so the ground covers its base; starfish, wreck planks and things inside tunnels come after.
    for (const d of world.deco) {
      if (!inView(d.x) || inRock(d.x, d.y) || d.kind === 'starfish' || d.kind === 'plank' || (d.kind === 'stone' && d.phase < 5)) continue;
      const buried = d.kind === 'rock' && d.phase < 5;
      ctx.save();
      ctx.translate(d.x, d.y + 2 + (buried ? 10 * d.size : 0));
      drawDimmed(ctx, world.atMouth(d.x, d.y), (c) => drawDeco(c, d.kind, d.size, d.tint, t, buried ? 0 : d.push, space, mixColor(def.ground[0], def.ground[1], clamp(d.y / world.floorMax, 0, 1)), (dx) => world.floorAt(d.x + dx) - d.y - 2));
      ctx.restore();
    }
    const nearPlank = (it: (typeof world.items)[number]) => world.deco.some((d) => d.kind === 'plank' && Math.abs(d.x - it.x) < 220 && Math.abs(d.y - it.y) < 220);
    for (const it of world.items) if (it.alive && !ITEMS[it.kind].cargo && inView(it.x) && !inRock(it.x, it.y) && !nearPlank(it)) drawItemAt(it);

    const ground = ctx.createLinearGradient(0, 0, 0, world.floorMax);
    ground.addColorStop(0, def.ground[0]);
    ground.addColorStop(1, def.ground[1]);
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.moveTo(left - 30, bottom + 30);
    for (let x = Math.floor((left - 30) / 12) * 12; x <= right + 30; x += 12) ctx.lineTo(x, world.floorAt(x));
    ctx.lineTo(right + 30, bottom + 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = Math.floor((left - 30) / 12) * 12; x <= right + 30; x += 12) ctx.lineTo(x, world.floorAt(x) + 2);
    ctx.stroke();
    if (def.land) drawLandPenguins(ctx, { left, right }, def.land, world.width, (x) => world.floorAt(x), t, night);

    if (def.caves?.some((c) => right > c.x0 - 200 && left < c.x1 + 200)) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(left - 30, bottom + 30);
      for (let x = Math.floor((left - 30) / 12) * 12; x <= right + 30; x += 12) ctx.lineTo(x, world.floorAt(x));
      ctx.lineTo(right + 30, bottom + 30);
      ctx.closePath();
      ctx.clip();
      const blobs = world.caveBlobs.filter((b) => b.x + b.r > left && b.x - b.r < right && world.caveShown(b.x, b.y));
      for (const [color, extra] of [[mixColor(def.ground[1], '#FFFFFF', 0.14), 8], [mixColor(def.ground[1], '#050A1E', 0.7), 0]] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (const b of blobs) {
          ctx.moveTo(b.x + b.r + extra, b.y);
          ctx.arc(b.x, b.y, b.r + extra, 0, Math.PI * 2);
        }
        if (world.abyss) {
          const pts = world.abyssOutline(Math.floor((left - 30) / 12) * 12, right + 30, 12, extra);
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (const [x, y] of pts) ctx.lineTo(x, y);
          ctx.closePath();
        }
        ctx.fill();
      }
      ctx.beginPath();
      for (const b of blobs) {
        ctx.moveTo(b.x + b.r, b.y);
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      }
      ctx.clip();
      for (const d of world.deco) {
        if (d.kind !== 'stone' || d.phase >= 5 || !inView(d.x)) continue;
        ctx.save();
        ctx.translate(d.x, d.y + 2 + 10 * d.size);
        drawDimmed(ctx, world.atMouth(d.x, d.y), (c) => drawDeco(c, d.kind, d.size, d.tint, t, 0, space));
        ctx.restore();
      }
      ctx.fillStyle = mixColor(def.ground[1], '#050A1E', 0.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = 2;
      for (const f of world.formations) {
        if (!inView(f.x) || !world.caveShown(f.x, f.y)) continue;
        drawFormation(ctx, f, ctx.fillStyle as string, ctx.strokeStyle as string);
      }
      for (const p of world.airPockets) drawAirPocket(ctx, p, t, mixColor(def.ground[1], '#050A1E', 0.52), g.sub);
      ctx.restore();
    }

    for (const d of world.deco) {
      if (!inView(d.x) || !world.caveShown(d.x, d.y) || (!inRock(d.x, d.y) && d.kind !== 'starfish' && d.kind !== 'plank') || ((d.kind === 'rock' || d.kind === 'stone') && d.phase < 5)) continue;
      ctx.save();
      ctx.translate(d.x, d.y + 2);
      drawDimmed(ctx, world.atMouth(d.x, d.y), (c) => drawDeco(c, d.kind, d.size, d.tint, t, d.push, space));
      ctx.restore();
    }

    for (const it of world.items) if (it.alive && inView(it.x) && (ITEMS[it.kind].cargo ? !inRock(it.x, it.y) || world.caveShown(it.x, it.y) : inRock(it.x, it.y) ? world.caveShown(it.x, it.y) : nearPlank(it))) drawItemAt(it);
  }

  for (const h of world.hulks) {
    if (!inView(h.x, 250)) continue;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(h.facing, 1);
    ctx.rotate(h.tilt);
    drawSub(ctx, h.up, t, 0, false, false, 0, { candles: 0, scrubbers: false, electrolysis: false }, h.facing, h.skin);
    drawGlassCracks(ctx, 1, h.skin);
    ctx.restore();
  }
  for (const d of world.scraps) {
    if (!inView(d.x, 40)) continue;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.moveTo(-d.w / 2, -d.h / 2);
    ctx.lineTo(d.w / 2, -d.h / 3);
    ctx.lineTo(d.w / 3, d.h / 2);
    ctx.lineTo(-d.w / 2, d.h / 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const p of world.pieces) if (inView(p.x, 200)) drawSquidPiece(ctx, p);
  // jellyfish go last so their glow never shines through a bigger animal drawn over them
  const isJelly = (c: { kind: string }) => c.kind === 'jelly' || c.kind === 'moonjelly';
  for (const c of [...world.creatures].sort((a, b) => Number(isJelly(a)) - Number(isJelly(b)))) {
    if (!inView(c.x, CREATURE_EXTENT[c.kind]) || BACKGROUND_KINDS.includes(c.kind) || (c.crawl && !world.caveShown(c.x, c.y)) || c.prey?.stage === 'held') continue;
    const held = c.stalk?.stage === 'grab' ? c.stalk.prey : null;
    if (held) drawCreature(ctx, held, 'body');
    if (c.chew) drawChew(ctx, c);
    drawCreature(ctx, c, g.swallow && c.kind === 'leviathan' ? 'back' : 'all');
    if (held) drawCreature(ctx, held, 'arms');
    if (c.kind === 'angler') {
      const l = anglerLure(c);
      drawLureBulb(ctx, l.x, l.y, lureGlow(c));
    }
  }

  if (world.stone && !g.save.portal && allAchievementsEarned(g.save) && inView(world.stone.x, 160)) {
    ctx.save();
    ctx.translate(world.stone.x, world.stone.y);
    drawPortalStone(ctx, t);
    ctx.restore();
  }

  if (def.catalog) {
    for (const k of CATALOG.keepers) {
      if (!inView(k.x, 130)) continue;
      ctx.fillStyle = '#7A5232';
      for (const dx of [-80, 68]) ctx.fillRect(k.x + dx, -14, 12, 34);
      ctx.fillStyle = '#B98552';
      ctx.fillRect(k.x - 100, -22, 200, 12);
      drawKeeper(ctx, k.id, k.x, -22, 300);
    }
    if (inView((CATALOG.palms[0].x + CATALOG.palms[9].x) / 2, 1100)) {
      ctx.fillStyle = '#7A5232';
      for (const p of CATALOG.palms) for (const dx of [-80, 68]) ctx.fillRect(p.x + dx, -14, 12, 34);
      ctx.fillStyle = '#B98552';
      ctx.fillRect(CATALOG.palms[0].x - 100, -22, CATALOG.palms[9].x - CATALOG.palms[0].x + 200, 12);
      for (const p of CATALOG.palms) drawPalm(ctx, p.x, -20, 1, t, (c) => c, p.variant);
    }
    for (const p of CATALOG.perches) {
      if (!inView(p.x, 160)) continue;
      ctx.save();
      ctx.translate(p.x, waveY(p.x, t) * 0.8 + 2);
      drawPenguinPerch(ctx, t, night);
      ctx.restore();
    }
    for (const e of CATALOG.terrain) {
      if (!e.portal || !inView(e.x, 120)) continue;
      ctx.save();
      ctx.translate(e.x, waveY(e.x, t));
      drawPortal(ctx, t, 'Portal');
      ctx.restore();
    }
  }

  // Zone exits
  const portal = g.openPortal();
  if (portal && inView(portal.x, 120)) {
    ctx.save();
    ctx.translate(portal.x, waveY(portal.x, t));
    drawPortal(ctx, t, g.zoneName(portal.to));
    ctx.restore();
  }
  const z = g.save.zone;
  if (routesFrom(z, 'east', g.owned).length && inView(world.width - SHIP_MARGIN - 40)) {
    ctx.save();
    ctx.translate(world.width - SHIP_MARGIN - 40, waveY(world.width - SHIP_MARGIN - 40, t));
    drawBuoy(ctx, t, hinted('east') ? '' : buoyText(g, 'east'), 1);
    ctx.restore();
  }
  if (routesFrom(z, 'west', g.owned).length && inView(SHIP_MARGIN + 40)) {
    ctx.save();
    ctx.translate(SHIP_MARGIN + 40, waveY(SHIP_MARGIN + 40, t));
    drawBuoy(ctx, t, hinted('west') ? '' : buoyText(g, 'west'), -1);
    ctx.restore();
  }

  const vessel = world.def.polar?.vessel;
  if (vessel && !intro && inView(vessel.x)) {
    const vb = waveY(vessel.x, t);
    ctx.save();
    ctx.translate(vessel.x, vb);
    ctx.rotate(Math.sin(t * 0.8 + 1) * 0.016);
    drawVessel(ctx, t, lampNight);
    const iced = Math.max(0, 1 - g.save.vesselIce.length / VESSEL_ICE.length);
    if (iced > 0) drawVesselCrust(ctx, iced);
    ctx.restore();
    for (const c of g.iceChunks()) {
      ctx.save();
      ctx.translate(c.x, c.y + vb);
      ctx.rotate(c.rot);
      ctx.globalAlpha = c.alpha;
      drawIceChunk(ctx, c.r, c.i + 1);
      ctx.restore();
    }
    const visit = g.vesselVisit;
    const tipX = vessel.x + CRANE_TIP.x;
    const tipY = vb + CRANE_TIP.y;
    const anchor = anchorFor(g.save.skin, 1, false);
    const cos = Math.cos(g.sub.tilt);
    const sin = Math.sin(g.sub.tilt);
    const hookX = visit ? g.sub.x + g.sub.facing * (anchor.x * cos - anchor.y * sin) : tipX;
    const hookY = visit ? g.sub.y + anchor.x * sin + anchor.y * cos : tipY + 18;
    const k = visit ? visit.hook : 0;
    const hx = lerp(tipX, hookX, k);
    const hy = lerp(tipY + 18, hookY, k);
    drawHook(ctx, tipX, tipY, hx, hy);
  }

  // Ship and sub
  const bob = g.shipBob;
  const s = g.sub;
  const subY = s.y + g.surfaceBob;
  const lean = Math.sin(t * 0.9) * 0.02 + g.shipDip + g.shipPitch;
  if (!intro) {
    const tipX = g.ship.x + g.ship.facing * (CRANE_TIP.x * Math.cos(lean) - CRANE_TIP.y * Math.sin(lean));
    const tipY = bob + CRANE_TIP.x * Math.sin(lean) + CRANE_TIP.y * Math.cos(lean);
    const docked = g.mode === 'docked';
    const cos = Math.cos(s.tilt);
    const sin = Math.sin(s.tilt);
    const dockX = g.ship.x + SUB_DOCK_OFFSET * g.ship.facing;
    const anchor = anchorFor(g.save.skin, g.subPose, docked);
    const tanked = g.save.skin === 'hammerhead' && !docked;
    const subX = tanked ? g.dockedX() : s.x + s.facing * (anchor.x * cos - anchor.y * sin);
    const subHookY = tanked ? g.hoistedY() + anchor.y : s.y + anchor.x * sin + anchor.y * cos;
    const spotX = dockX + g.ship.facing * anchor.x;
    const spotY = -2 + bob + anchor.y;
    const grip = docked ? 1 : g.hookGrip;
    const lowX = lerp(spotX, subX, grip);
    const lowY = lerp(spotY + HOOK_DROP, subHookY, grip);
    const up = g.reel * g.reel * (3 - 2 * g.reel);
    const hx = lerp(lowX, tipX + Math.sin(t * 2.1) * 3, up);
    const hy = lerp(lowY, tipY + 18, up);
    drawHook(ctx, tipX, tipY, hx, hy);
  }
  if (!intro) {
    ctx.save();
    ctx.translate(g.ship.x, bob);
    ctx.scale(g.ship.facing, 1);
    ctx.rotate(lean);
    { const w = SHIP_PROP_WAKE(g.up.propeller); drawBoostSwirl(ctx, t, g.boost, w.x, w.h, 1, w.y); }
    {
      const la = Math.sin(sunAngle) > 0 ? sunAngle : moonAngle;
      const lx = -Math.cos(la) * g.ship.facing;
      const ly = -Math.sin(la);
      setShipLight(space ? 0 : clamp(Math.sin(la) * 4, 0, 1) * (la === sunAngle ? 1 : 0.5) * clear, Math.atan2(lx * Math.sin(-lean) + ly * Math.cos(-lean), lx * Math.cos(-lean) - ly * Math.sin(-lean)));
    }
    drawShip(ctx, t, g.ship.facing, lampNight, Math.min(g.owned.plating, g.owned.oxygen), g.owned.oxygen, g.treasureAlert, g.shipProp, g.up.propeller, g.save.skin, !!def.polar, g.up.sonar, g.shipLampPower);
    ctx.restore();
    g.mast.x = ((g.ship.x + g.ship.facing * 8) * k + ox) / view.dpr;
    g.mast.y = ((bob - 142) * k + oy) / view.dpr;
    if (g.mode === 'docked' && !g.travel && g.up.sonar > 0) drawShipPing(ctx, g.ship.x + g.ship.facing * 10, bob + 34, g.t - g.pingAt, g.up.sonar);
  }

  if (g.foam.length) {
    const tone = Math.round(255 - night * 90);
    for (const p of g.foam) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = `rgba(${tone},${tone},${tone},${(p.spray ? 0.85 : 0.5) * a})`;
      ctx.beginPath();
      if (p.spray) ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      else ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const w of g.weightFx) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.rot);
    drawWeight(ctx);
    ctx.restore();
  }

  const claw = intro ? null : g.clawState();
  if (claw) {
    ctx.save();
    ctx.translate(0, g.surfaceBob);
    drawClawArm(ctx, claw);
    for (const l of claw.load) {
      ctx.save();
      ctx.translate(l.x, l.y);
      drawItem(ctx, l.kind, t, 0);
      ctx.restore();
    }
    for (const c of g.clingers.pinched) drawCreature(ctx, c);
    drawClawHead(ctx, claw);
    ctx.restore();
  }

  const tanked = !intro && g.mode === 'diving' && g.save.skin === 'hammerhead';
  const tankAt = tanked ? { x: g.dockedX(), y: g.hoistedY() } : null;
  if (tankAt) {
    ctx.save();
    ctx.translate(tankAt.x, tankAt.y);
    drawSharkTankBack(ctx, t);
    ctx.restore();
  }
  const blink = s.invuln > 0 && Math.floor(t * 12) % 2 === 0;
  const im = g.implode;
  const crush = im ? Math.min(1, im.t / IMPLODE_COLLAPSE) : 0;
  const alive = (pieceScale('hull', crush) - 0.12) / 0.88;
  const crumple = (c: CanvasRenderingContext2D) => {
    c.translate(s.x + (im ? Math.sin(crush * 25) * 3 * crush : 0), subY);
    c.scale(s.facing, 1);
    c.rotate(s.tilt);
  };
  if (!intro && (!im || crush < 1)) {
    ctx.save();
    crumple(ctx);
    if (blink) ctx.globalAlpha = 0.4;
    if (g.swallow) ctx.globalAlpha *= 1 - clamp((g.swallow.t - SWALLOW_CLOSE + 0.6) / 0.5, 0, 1);
    if (!im && g.mode !== 'docked') { const k = g.save.skin === 'ulysses' ? ULYSSES_SCALE : 1; const w = propWake(g.up.propeller, g.up.cargo, g.save.skin); const sp = Math.hypot(s.vx, s.vy);
      const kv = clamp(sp / 80, 0, 1);
      const fx = -s.vx * s.facing;
      const dx = fx * Math.cos(s.tilt) + -s.vy * Math.sin(s.tilt);
      const dy = -fx * Math.sin(s.tilt) + -s.vy * Math.cos(s.tilt);
      const turn = Math.atan2(kv * (dy / (sp || 1)), -(1 - kv) + kv * (dx / (sp || 1)));
      drawBoostSwirl(ctx, t, g.subSwirl, w.x * k, w.h, k, 0, turn - Math.PI, (kv * s.vy) / (sp || 1));
      const upright = clamp((Math.abs(s.vy) / (sp || 1) - 0.85) / 0.12, 0, 1) * kv;
      drawBoostSwirl(ctx, t, g.subSwirl * upright, noseTip(g.save.skin), w.h, k, 0, turn - Math.PI, 0, 1);
    }
    const lightA = Math.sin(sunAngle) > 0 ? sunAngle : moonAngle;
    const lightK = space ? 0 : clamp(Math.sin(lightA) * 4, 0, 1) * (lightA === sunAngle ? 1 : 0.5) * clear;
    const lx = -Math.cos(lightA) * s.facing;
    const ly = -Math.sin(lightA);
    const tl = g.mode === 'docked' ? 0 : s.tilt;
    setSubShine((g.mode === 'docked' ? 1 : clamp(1 - (s.y + 10) / 40, 0, 1)) * lightK, Math.atan2(lx * Math.sin(-tl) + ly * Math.cos(-tl), lx * Math.cos(-tl) - ly * Math.sin(-tl)));
    const paintSub = (c: CanvasRenderingContext2D) => drawSub(c, g.up, t, g.isShark ? g.sharkPhase : s.prop, g.warning, g.weightsOn, crush, { candles: g.candlesLeft, rack: g.gear.candles > 0, scrubbers: g.gear.scrubbers, electrolysis: g.gear.electrolysis, radio: g.gear.radio }, s.facing, g.save.skin, g.subPose, g.mode === 'docked', g.boomOut, g.hatch, g.sub.hull);
    if (g.wet.active && !im) {
      const c = Math.cos(s.tilt);
      const sn = Math.sin(s.tilt);
      const water = g.mode === 'docked' ? null : { nx: sn, ny: c, c: waveY(s.x, t) - subY };
      g.wet.render(ctx, g.save.skin, `${g.up.plating}${g.up.cargo}`, water, paintSub);
    }
    else paintSub(ctx);
    if (g.crack !== null) drawGlassCracks(ctx, Math.min(1, g.crack / CRACK_TIME), g.save.skin);
    ctx.restore();
  }
  if (g.wet.drops.length || g.wet.ripples.length) {
    ctx.save();
    ctx.translate(0, g.surfaceBob);
    drawDrops(ctx, g.wet);
    ctx.restore();
  }
  const aboard = g.clingers.onHull;
  ctx.save();
  ctx.translate(0, g.surfaceBob);
  for (const c of g.clingers.all) drawCreature(ctx, c);
  ctx.restore();
  if (tankAt) {
    ctx.save();
    ctx.translate(tankAt.x, tankAt.y);
    drawSharkTankFront(ctx, g.hatch);
    ctx.restore();
  }
  if (g.distressFx > 0 && g.mode === 'docked') drawStaticBolts(ctx, g.ship.x + g.ship.facing * 20, bob - 150, t, 40, 24, 4);
  if (g.radioFx >= 0 && !im) {
    const fx = g.radioFx;
    if (fx < RADIO_FX_SWITCH) drawStaticBolts(ctx, s.x, subY, t, 58, 28, 4);
    else {
      const ship = g.ship;
      const onScreen = Math.abs(ship.x - g.cam.x) < g.view.w / 2 - 60;
      const dir = ship.x > s.x ? 1 : -1;
      const ax = onScreen ? ship.x : g.cam.x + dir * (g.view.w / 2 - 70);
      const ay = onScreen ? waveY(ship.x, t) - 110 : subY - 30;
      drawStaticBolts(ctx, ax, ay, t, 34, 22, 4);
    }
  }
  if (g.swallow) for (const c of world.creatures) if (c.kind === 'leviathan') drawCreature(ctx, c, 'front');
  for (const b of g.lostBumpers) {
    ctx.save();
    ctx.translate(b.x, b.y + g.surfaceBob);
    ctx.scale(b.facing, 1);
    ctx.rotate(b.tilt + b.rot);
    ctx.translate(-b.cx, -b.cy);
    drawBumperPiece(ctx, b.skin, b.piece, b.stretch);
    ctx.restore();
  }
  for (const d of g.debris) {
    ctx.save();
    ctx.translate(d.x, d.y + g.surfaceBob);
    ctx.rotate(d.rot);
    ctx.globalAlpha = Math.min(1, d.life / 1.2);
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.moveTo(-d.w / 2, -d.h / 2);
    ctx.lineTo(d.w / 2, -d.h / 3);
    ctx.lineTo(d.w / 3, d.h / 2);
    ctx.lineTo(-d.w / 2, d.h / 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (im) {
    ctx.save();
    ctx.translate(im.x, im.y + g.surfaceBob);
    if (crush < 1) {
      ctx.strokeStyle = `rgba(220,245,255,${0.5 * crush})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 110 * (1 - crush) + 6, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const f = (im.t - IMPLODE_COLLAPSE) / 0.4;
      if (f < 1) {
        ctx.globalCompositeOperation = 'lighter';
        const r = 50 + 330 * (1 - (1 - f) * (1 - f));
        const burst = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        burst.addColorStop(0, `rgba(255,255,240,${1 - f})`);
        burst.addColorStop(0.3, `rgba(255,230,150,${0.7 * (1 - f)})`);
        burst.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = burst;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - f)})`;
        ctx.lineWidth = 6 * (1 - f) + 1;
        ctx.beginPath();
        ctx.arc(0, 0, 30 + 420 * f, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (g.dust.length) {
    ctx.fillStyle = mixColor(def.ground[0], '#C8CDD8', 0.45);
    for (const d of g.dust) {
      if (d.ink) continue;
      ctx.globalAlpha = 0.7 * (d.life / d.max);
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (0.6 + 0.4 * (d.life / d.max)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#14101F';
    for (const d of g.dust) {
      if (!d.ink) continue;
      const f = d.life / d.max;
      ctx.globalAlpha = 0.75 * Math.min(1, f * 2);
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (2 - f), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.2;
  for (const b of g.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (night > 0 && top < 40) {
    const dusk = ctx.createLinearGradient(0, -10, 0, 30);
    dusk.addColorStop(0, `rgba(8,14,56,${0.32 * night})`);
    dusk.addColorStop(1, 'rgba(8,14,56,0)');
    ctx.fillStyle = dusk;
    ctx.fillRect(left - 20, top - 20, W + 40, 50 - top);
  }

  if (def.rig && night > 0.05 && top < 20 && inView(def.rig.x, RIG_REACH)) {
    ctx.save();
    ctx.translate(def.rig.x, 0);
    drawRigGlow(ctx, t, night);
    ctx.restore();
  }

  if (def.polar && top < 900) drawPolarFloes(ctx, left, right, t, water1, night, def.polar.giant, def.polar.iceFrom, def.polar.shelf, def.polar.vessel && { x: def.polar.vessel.x, half: 1100, keep: def.polar.vessel.x + SUB_DOCK_OFFSET });

  // Front wave band: water washes over everything, strongest at the surface and thinning out all the way to the sea floor
  const waveHaze = () => {
    const wash = world.floorMax;
    const [wr, wg, wb] = water0.match(/\d+/g)!.map(Number);
    const haze = ctx.createLinearGradient(0, 0, 0, wash);
    for (const [px, a] of WASH_STOPS) if (px < wash) haze.addColorStop(px / wash, `rgba(${wr},${wg},${wb},${a})`);
    haze.addColorStop(1, `rgba(${wr},${wg},${wb},0)`);
    ctx.fillStyle = haze;
    ctx.beginPath();
    ctx.moveTo(left - 20, bottom + 30);
    for (let x = left - 20; x <= right + 20; x += 16) ctx.lineTo(x, frontY(x, t));
    ctx.lineTo(right + 20, bottom + 30);
    ctx.closePath();
    ctx.fill();
  };
  const waveLine = () => {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = left - 20; x <= right + 20; x += 16) ctx.lineTo(x, frontY(x, t));
    ctx.stroke();
    if (def.chop) drawWhitecaps(ctx, left, right, t);
  };
  const behindShelf = (draw: () => void) => {
    const shelf = def.polar?.shelf;
    if (!shelf) return draw();
    ctx.save();
    clipOutsideShelf(ctx, shelf);
    draw();
    ctx.restore();
  };
  behindShelf(waveHaze);
  behindShelf(waveLine);

  if (rain > 0.01) {
    drawRainFall(ctx, g.canvas.width, g.canvas.height, oy, t, rain, night, view.dpr, cam.x, k);
    ctx.setTransform(k, 0, 0, k, ox, oy);
    if (top < 20 && bottom > -20) drawRainRipples(ctx, left, W, t, rain, (x) => waveY(x, t));
  }

  if (def.polar && top < 20) {
    drawSnowFall(ctx, g.canvas.width, g.canvas.height, oy, t, night, view.dpr, cam.x, k);
    ctx.setTransform(k, 0, 0, k, ox, oy);
  }

  // Darkness and lights
  const startPx = def.darkness[0] * PX_PER_M;
  const lights: Light[] = [];
  const diving = g.mode === 'diving';
  const spot = g.isShark ? undefined : STATS.light[g.up.light];
  let lamp: { x: number; y: number; angle: number } | null = null;
  const boomLamps: { x: number; y: number; angle: number; power?: number }[] = [];
  let rearBeam: { x: number; y: number; angle: number; range: number; spread: number } | null = null;
  const elapsed = FLICKER_TIME - g.flicker;
  const dip = g.flicker > 0 && ((elapsed > 0.05 && elapsed < 0.15) || (elapsed > 0.27 && elapsed < 0.37));
  const glitchDip = g.glitch > 0 && Math.sin(t * 47) + Math.sin(t * 29.3) > 0.4;
  const a = dip || glitchDip ? 0.2 : 1;
  const power = g.lightPower;
  const lit = !!spot && power > 0.02 && g.lampLevel > 0.02;
  const reach = 0.35 + 0.65 * power;
  const fade = Math.min(1, power * 1.25) * g.lampLevel * alive;
  const sway = Math.sin((g.lampClock / SWAY_PERIOD) * Math.PI * 2);
  const aimed = (g.lampPitch + g.lampSway * sway) * DEG;
  const frontDown = aimed + (Math.PI / 2 - s.tilt - aimed) * g.lampDown;
  const rearDown = REAR_BEAM_DOWN + g.lampSway * DEG * sway;
  const cockpitPower = Math.max(
    COCKPIT_MIN,
    Math.min(1, (s.battery / g.maxBattery / 0.5) * 2.5),
    s.crankLight / 0.8,
  );
  const lampPt = lampFor(g.save.skin, g.subPose);
  let glowPts = [{ x: s.x, y: subY }];
  let glowR = spot ? spot.glow * reach : 0;
  const warmGlows: { x: number; y: number; r: number; a: number }[] = [];
  if (diving && g.save.skin === 'ulysses' && subY > 8 && (!im || crush < 1)) {
    const cs = Math.cos(s.tilt);
    const sn = Math.sin(s.tilt);
    const at = (p: { x: number; y: number }) => ({ x: s.x + s.facing * (p.x * cs - p.y * sn), y: subY + (p.x * sn + p.y * cs) });
    const eye = at(ULYSSES_DOME);
    const domePower = 0.15 + 0.85 * g.lampLevel;
    warmGlows.push({ ...eye, r: 400, a: 0.14 * alive * domePower });
    lights.push({ x: eye.x, y: eye.y, r: 300, a: 0.5 * alive * domePower, sub: true });
  }
  if (diving) {
    if (spot && lit) {
      const cos = Math.cos(s.tilt);
      const sin = Math.sin(s.tilt);
      if (g.save.skin === 'ulysses') {
        glowPts = ULYSSES_GLOW_X.map((lx) => ({ x: s.x + s.facing * lx * cos, y: subY + lx * sin }));
        glowR = ULYSSES_GLOW_R * reach;
      }
      for (const p of glowPts) lights.push({ x: p.x, y: p.y, r: glowR, a: glitchDip ? fade * 0.4 : fade, sub: true, hull: true });
      const aim = s.facing > 0 ? s.tilt + frontDown : Math.PI - (s.tilt + frontDown);
      const challenger = g.save.skin === 'challenger';
      lamp = {
        x: s.x + s.facing * (lampPt.x * cos - lampPt.y * sin) * pieceScale('lamp', crush),
        y: subY + (lampPt.x * sin + lampPt.y * cos) * pieceScale('lamp', crush),
        angle: challenger ? (s.facing > 0 ? s.tilt : Math.PI - s.tilt) : aim,
      };
      lights.push({ x: lamp.x, y: lamp.y, r: spot.range * reach, angle: lamp.angle, spread: spot.spread, a: a * fade, sub: true });
      if (g.save.skin === 'challenger') {
        for (const tip of challengerBoomTips(g.subPose, g.boomOut)) {
          const boom = {
            x: s.x + s.facing * (tip.x * cos - tip.y * sin) * pieceScale('lamp', crush),
            y: subY + (tip.x * sin + tip.y * cos) * pieceScale('lamp', crush),
            angle: aim - s.facing * g.boomLift * (Math.PI / 2),
            power: g.boomOut,
          };
          boomLamps.push(boom);
          lights.push({ x: boom.x, y: boom.y, r: spot.range * reach * 0.85, angle: boom.angle, spread: spot.spread, a: a * fade * 0.9 * g.boomOut, sub: true });
        }
      }
      if (g.up.light === 3 && g.save.skin !== 'challenger') {
        const rearPt = rearLampFor(g.save.skin, g.up.cargo);
        const rear = {
          x: s.x + s.facing * (rearPt.x * cos - rearPt.y * sin) * pieceScale('rearLamp', crush),
          y: subY + (rearPt.x * sin + rearPt.y * cos) * pieceScale('rearLamp', crush),
          r: 420 * reach,
          angle: s.facing > 0 ? Math.PI + s.tilt - rearDown : rearDown - s.tilt,
          spread: 0.5,
          a: a * fade,
          sub: true,
        };
        lights.push(rear);
        rearBeam = { x: rear.x, y: rear.y, angle: rear.angle, range: rear.r, spread: rear.spread };
      }
    } else if (g.save.skin === 'challenger') {
      const cos = Math.cos(s.tilt);
      const sin = Math.sin(s.tilt);
      const v = challengerViewport(g.subPose);
      lights.push({
        x: s.x + s.facing * (v.x * cos - v.y * sin) * pieceScale('glass', crush),
        y: subY + (v.x * sin + v.y * cos) * pieceScale('glass', crush),
        r: 48,
        a: 0.6 * cockpitPower * alive,
        sub: true,
      });
    } else if (g.save.skin !== 'oceangate' && g.save.skin !== 'hammerhead') {
      const cos = Math.cos(s.tilt);
      const sin = Math.sin(s.tilt);
      const eye = g.save.skin === 'ulysses' ? ULYSSES_DOME : g.save.skin === 'triton' ? TRITON_DOME : COCKPIT;
      lights.push({
        x: s.x + s.facing * (eye.x * cos - eye.y * sin) * pieceScale('glass', crush),
        y: subY + (eye.x * sin + eye.y * cos) * pieceScale('glass', crush),
        r: g.save.skin === 'ulysses' ? 192 : 48,
        a: 0.8 * cockpitPower * alive,
        sub: true,
      });
      if (g.save.skin === 'capsule') {
        lights.push({
          x: s.x + s.facing * (CAPSULE_SIDE_VIEWPORT.x * cos - CAPSULE_SIDE_VIEWPORT.y * sin) * pieceScale('cabin', crush),
          y: subY + (CAPSULE_SIDE_VIEWPORT.x * sin + CAPSULE_SIDE_VIEWPORT.y * cos) * pieceScale('cabin', crush),
          r: 48,
          a: 0.6 * cockpitPower * alive,
          sub: true,
        });
      }
    }
  }
  const lc = Math.cos(lean);
  const ls = Math.sin(lean);
  const beamPower = g.shipLampPower;
  const shipBeams = beamPower > 0.05
    ? SHIP_LAMPS.map((l) => {
        const lx = l.x + l.dir * 2;
        const ly = l.y - 1;
        const vx = Math.sin(l.dir * l.a);
        const vy = Math.cos(l.dir * l.a);
        return {
          x: g.ship.x + g.ship.facing * (lx * lc - ly * ls),
          y: bob + lx * ls + ly * lc,
          angle: Math.atan2(vx * ls + vy * lc, g.ship.facing * (vx * lc - vy * ls)),
        };
      })
    : [];
  for (const p of world.airPockets) {
    const power = pocketGlow(p, g.sub.x, g.sub.y);
    if (power > 0) lights.push({ x: g.sub.x, y: p.level - p.r * 0.25, r: p.r * 1.2, a: 0.6 * power });
  }
  for (const b of shipBeams) {
    lights.push({ x: b.x, y: b.y, r: SHIP_BEAM_RANGE, angle: b.angle, spread: SHIP_BEAM_SPREAD, a: beamPower });
  }
  if (def.rig && inView(def.rig.x + RIG_RISER, 300)) for (const ly of RIG_LAMPS) lights.push({ x: def.rig.x + RIG_RISER, y: ly, r: 300, a: 0.9 });
  for (const d of world.deco) if (d.kind === 'vent' && inView(d.x, 200)) lights.push({ x: d.x, y: d.y - 90 * d.size, r: 170 * d.size, a: 0.85 });
  const beastGlows: ReturnType<typeof leviathanGlows> = [];
  for (const c of world.creatures) {
    if (!inView(c.x) && c.kind !== 'leviathan') continue;
    if (c.kind === 'angler') {
      const glow = lureGlow(c);
      const l = anglerLure(c);
      if (glow > 0) lights.push({ x: l.x, y: l.y, r: 22 * anglerRelSize(c.tint) * (0.4 + 0.6 * glow), a: glow });
    } else if (c.kind === 'viperfish') {
      const glow = lureGlow(c);
      if (glow > 0) lights.push({ x: c.x, y: c.y, r: 40 * (0.4 + 0.6 * glow), a: 0.6 * glow });
    } else if (c.kind === 'jelly') {
      lights.push({ x: c.x, y: c.y, r: 50 });
    } else if (c.kind === 'moonjelly') {
      lights.push({ x: c.x, y: c.y, r: 90 });
    } else if (c.kind === 'leviathan') {
      for (const gl of leviathanGlows(c)) {
        if (!inView(gl.x)) continue;
        beastGlows.push(gl);
        lights.push({ x: gl.x, y: gl.y, r: gl.r, a: 0.35 * gl.power });
      }
    }
  }
  g.inSight.clear();
  {
    const litFrom = lerp(startPx, 30, night);
    const span = deepPx + 16;
    const dim = (y: number) => {
      const u = clamp((y + 16) / span, 0, 1);
      const s = clamp((litFrom + 16) / span, 0, 1);
      return u < s ? (0.55 * night * u) / (s || 1) : 0.55 * night + (1 - 0.55 * night) * ((u - s) / (1 - s || 1));
    };
    for (const c of world.creatures) {
      if (c.kind === 'leviathan' || c.state === 'dead' || g.inSight.has(c.kind)) continue;
      const e = Math.min(CREATURE_EXTENT[c.kind], 400) * 0.4;
      for (const x of [c.x - e, c.x, c.x + e]) {
        if (x < left || x > right || c.y < top || c.y > bottom) continue;
        if (dim(c.y) < 0.6 || lightCover(lights, x, c.y) > 0.5) {
          g.inSight.add(c.kind);
          break;
        }
      }
    }
    for (const kind of g.inSight) g.noteSeen(kind);
  }
  if (aboard.length) crabCover.capture(ctx, aboard.map((c) => ({ x: c.x, y: c.y + g.surfaceBob, r: CREATURE_EXTENT[c.kind] })));
  const dark = bottom > lerp(startPx, 0, night) && !g.debugFast;
  const darkness = [{ k, ox, oy, left, top, w: W, h: H }, startPx, deepPx] as const;
  const darkStyle = [night, space ? '22,2,5' : '3,7,24', g.isShark ? 1 - lerp(SHARK_MIN_LIGHT, SHARK_DEEP_LIGHT, g.sharkVision) : 1] as const;
  if (dark) g.lighting.render(ctx, ...darkness, lights, ...darkStyle);
  if (lamp && spot) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowRgb = g.save.skin === 'ulysses' ? ULYSSES_LIGHT_RGB : spot.rgb;
    for (const p of glowPts) {
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
      halo.addColorStop(0, `rgba(${glowRgb},${(glowPts.length > 1 ? 0.05 : 0.14) * fade})`);
      halo.addColorStop(1, `rgba(${glowRgb},0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
      ctx.fill();
    }
    const orange = g.save.skin === 'ulysses';
    const rgb = orange ? ULYSSES_LIGHT_RGB : spot.rgb;
    const sources: { x: number; y: number; angle: number; power?: number; range?: number; spread?: number }[] = [lamp, ...boomLamps];
    if (orange && rearBeam) sources.push({ ...rearBeam, power: 0.8 });
    for (const l of sources) {
      const range = l.range ?? spot.range * reach;
      const spread = l.spread ?? spot.spread;
      const tint = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, range);
      tint.addColorStop(0, `rgba(${rgb},${0.016 * a * fade * (l.power ?? 1)})`);
      tint.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = tint;
      for (let i = 0; i < 10; i++) {
        const k = 0.4 + 0.8 * (i / 9);
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.arc(l.x, l.y, range, l.angle - spread * k, l.angle + spread * k);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
  if (shipBeams.length && bottom > lerp(startPx, 0, night)) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of shipBeams) {
      const tint = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, SHIP_BEAM_RANGE);
      tint.addColorStop(0, `rgba(255,246,216,${0.02 * beamPower})`);
      tint.addColorStop(1, 'rgba(255,246,216,0)');
      ctx.fillStyle = tint;
      for (let i = 0; i < 10; i++) {
        const k = 0.4 + 0.8 * (i / 9);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.arc(b.x, b.y, SHIP_BEAM_RANGE, b.angle - SHIP_BEAM_SPREAD * k, b.angle + SHIP_BEAM_SPREAD * k);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
  if (diving && (!im || crush < 1)) {
    ctx.save();
    crumple(ctx);
    ctx.save();
    crumplePiece(ctx, 'hull', crush);
    if (g.save.skin !== 'oceangate' && g.save.skin !== 'sm13' && g.save.skin !== 'triton' && g.save.skin !== 'ulysses' && g.save.skin !== 'challenger' && g.save.skin !== 'hammerhead') runningLights(ctx, t, g.warning, sternStretch(g.up.cargo), g.save.skin === 'standard' || g.save.skin === 'blue');
    if (g.save.skin === 'ulysses') drawUlyssesLamps(ctx, g.lampLevel);
    ctx.restore();
    if (g.save.skin === 'standard' || g.save.skin === 'blue' || g.save.skin === 'capsule') {
      ctx.save();
      crumplePiece(ctx, 'battery', crush);
      ctx.translate(-sternStretch(g.up.cargo), 0);
      batteryLights(ctx, g.up.battery, t);
      ctx.restore();
    }
    if (bottom > lerp(startPx, 0, night)) {
      const dark = Math.max(clamp((s.y - startPx) / (deepPx - startPx), 0, 1), night * 0.8);
      crumplePiece(ctx, 'glass', crush);
      glassGlow(ctx, dark * 0.55 * cockpitPower, g.save.skin, g.subPose);
    }
    if (warmGlows.length) {
      ctx.save();
      crumplePiece(ctx, 'hull', crush);
      clipOutUlyssesFront(ctx);
      ctx.globalCompositeOperation = 'lighter';
      const w = warmGlows[0];
      const glow = ctx.createRadialGradient(ULYSSES_DOME.x, ULYSSES_DOME.y, 0, ULYSSES_DOME.x, ULYSSES_DOME.y, w.r);
      glow.addColorStop(0, `rgba(${ULYSSES_LIGHT_RGB},${w.a})`);
      glow.addColorStop(1, `rgba(${ULYSSES_LIGHT_RGB},0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ULYSSES_DOME.x, ULYSSES_DOME.y, w.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (g.save.skin === 'ulysses') {
      ctx.save();
      crumplePiece(ctx, 'hull', crush);
      clipOutUlyssesFront(ctx);
      drawUlyssesCage(ctx);
      ctx.restore();
    }
    ctx.restore();
  }
  if (aboard.length) {
    ctx.save();
    ctx.translate(0, g.surfaceBob);
    // crabs on the hull block the sub's beams and windows
    const shade = dark ? g.lighting.paint(...darkness, lights.filter((l) => !l.sub || l.hull), ...darkStyle) : undefined;
    crabCover.restore(ctx, (c) => {
      for (const crab of aboard) drawCreature(c, crab);
    }, shade);
    ctx.restore();
  }
  drawLeviathanGlows(ctx, beastGlows, t);
  if (def.polar?.giant) {
    drawPolarGiant(ctx, left, right, t, night, def.polar.giant, { startPx, fullPx: deepPx, rgb: '3,7,24' });
    ctx.save();
    clipToGiant(ctx, def.polar.giant, t);
    waveHaze();
    ctx.restore();
  }

  // Sonar
  if (diving && g.sonar.ring >= 0) {
    const range = STATS.sonarRange[g.up.sonar];
    ctx.strokeStyle = `rgba(120,255,210,${0.1 * (1 - g.sonar.ring / range)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc((g.sonarPings.at(-1) ?? s).x, (g.sonarPings.at(-1) ?? s).y, g.sonar.ring, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (diving && g.sharkVision > 0) {
    const vision = g.sharkVision;
    const tf = { k, ox, oy, left, top, w: W, h: H };
    const here = { x: s.x, y: s.y };
    g.sonarOutline.render(ctx, tf, world, here, SHARK_FLAT_HITS, SHARK_SONAR_RANGE, SHARK_SONAR_RANGE, SHARK_SONAR_RANGE, vision * 0.9, lights);
    const near = (x: number, y: number, extra: number) => Math.hypot(x - s.x, y - s.y) < SHARK_SONAR_RANGE + extra && Math.abs(x - g.cam.x) < W / 2 + extra && Math.abs(y - g.cam.y) < H / 2 + extra;
    g.fishVision.render(ctx, tf, (c) => {
      for (const cr of world.creatures) if (cr.state !== 'dead' && near(cr.x, cr.y, 600)) drawCreature(c, cr);
      if (!im || crush < 1) {
        c.save();
        c.translate(s.x, subY);
        c.scale(s.facing, 1);
        c.rotate(s.tilt);
        drawSub(c, g.up, t, g.isShark ? g.sharkPhase : s.prop, false, false, crush, undefined, s.facing, g.save.skin, 0, false, 0, 0);
        c.restore();
      }
    }, vision, '120,255,210', lights);
  }
  if (diving && !g.isShark && g.sonarDark > 0.15) {
    for (const ping of g.sonarPings) {
      const speed = ping.range * SONAR_RING_SPEED;
      const front = g.isShark ? ping.range : Math.max(1, (g.t - ping.start) * speed);
      g.sonarOutline.render(ctx, { k, ox, oy, left, top, w: W, h: H }, world, ping, ping.hits, front, ping.range, g.isShark ? ping.range : speed * ping.linger, g.sonarDark * 0.9, lights);
    }
  }
  for (const b of g.blips) {
    const a = Math.min(1, b.life / 0.6);
    const color = b.danger ? '255,90,95' : b.shape || b.animal ? '150,245,170' : b.trash ? '150,190,215' : '255,211,77';
    if (b.weight !== undefined) {
      const open = 1 - lightCover(lights, b.x, b.y);
      if (open <= 0.02) continue;
      const rot = b.weight;
      b.sprite ??= g.sonarShape.outline(`weight|${rot.toFixed(1)}|${k.toFixed(2)}`, 16, k, '170,215,255', (f) => {
        f.rotate(rot);
        drawWeight(f);
      });
      g.sonarShape.draw(ctx, k, b.x * k + ox, b.y * k + oy, b.sprite, a * open);
      continue;
    }
    if (b.relic) {
      const open = 1 - lightCover(lights, b.x, b.y - 60);
      if (open <= 0.02) continue;
      b.sprite ??= g.sonarShape.outline(`relic|${k.toFixed(2)}`, 200, k, '255,211,77', (f) => {
        f.translate(0, 60);
        drawDeco(f, 'lungsub', 1, 0.5, 0);
      });
      g.sonarShape.draw(ctx, k, b.x * k + ox, (b.y - 60) * k + oy, b.sprite, a * open);
      continue;
    }
    if (b.wreck) {
      const kind = b.wreck;
      b.sprite ??= g.sonarShape.outline(`wreck|${kind}|${k.toFixed(2)}`, WRECK_EXTENT[kind], k, '150,245,170', (f) => drawWreck(f, kind));
      g.sonarShape.drawMasked(ctx, { k, ox, oy, left, top, w: W, h: H }, world, b.sprite, b.x, b.y, a, lights);
      continue;
    }
    if (b.bone) {
      const { kind, size, tint, push } = b.bone;
      const lift = 40 * size;
      const open = 1 - lightCover(lights, b.x, b.y - lift);
      if (open <= 0.02) continue;
      b.sprite ??= g.sonarShape.outline(`bone|${kind}|${size.toFixed(1)}|${tint.toFixed(1)}|${push.toFixed(1)}|${k.toFixed(2)}`, 260 * size, k, '210,225,255', (f) => {
        f.translate(0, lift);
        drawDeco(f, kind, size, tint, 0, push);
      });
      g.sonarShape.draw(ctx, k, b.x * k + ox, (b.y - lift) * k + oy, b.sprite, a * open);
      continue;
    }
    if (b.shape) {
      const open = 1 - lightCover(lights, b.x, b.y);
      if (open <= 0.02) continue;
      b.sprite ??= g.sonarShape.sprite(k, b.shape, color);
      g.sonarShape.draw(ctx, k, b.x * k + ox, b.y * k + oy, b.sprite, a * open);
      continue;
    }
    const pulse = (b.max - b.life) * 14;
    ctx.strokeStyle = `rgba(${color},${a * 0.5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const dot = b.dot === 'large' ? 16 : b.dot === 'medium' ? 11 : 7;
    ctx.arc(b.x, b.y, dot + 1 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${color},${a})`;
    ctx.beginPath();
    ctx.arc(b.x, b.y, dot, 0, Math.PI * 2);
    ctx.fill();
  }

  behindShelf(waveLine);
  if (def.polar?.shelf) drawShelfSplash(ctx, { left, right }, def.polar.shelf, t, night);

  ctx.font = `700 ${18 / view.zoom}px Fredoka, Nunito, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const dangerDot = (x: number, y: number, harmful: boolean) => {
    ctx.save();
    ctx.fillStyle = harmful ? '#E5484D' : '#3DDC84';
    ctx.strokeStyle = 'rgba(20,36,90,0.9)';
    ctx.lineWidth = 2.5 / view.zoom;
    ctx.beginPath();
    ctx.arc(x, y, 6 / view.zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  };
  if (world.headers.length && !intro) {
    ctx.font = `700 ${17 / view.zoom}px Fredoka, Nunito, sans-serif`;
    ctx.lineWidth = 4 / view.zoom;
    ctx.strokeStyle = 'rgba(20,36,90,0.9)';
    ctx.fillStyle = '#FFFFFF';
    for (const h of world.headers) {
      if (!inView(h.x, 400)) continue;
      ctx.strokeText(h.text, h.x, h.y);
      ctx.fillText(h.text, h.x, h.y);
      dangerDot(h.x - ctx.measureText(h.text).width / 2 - 12 / view.zoom, h.y - 6 / view.zoom, h.harmful);
    }
    ctx.font = `600 ${13 / view.zoom}px Fredoka, Nunito, sans-serif`;
    ctx.lineWidth = 3 / view.zoom;
    ctx.fillStyle = '#BFE3FF';
    for (const h of world.headers) {
      if (!inView(h.x, 400)) continue;
      ctx.strokeText(h.sub, h.x, h.y + 22 / view.zoom);
      ctx.fillText(h.sub, h.x, h.y + 22 / view.zoom);
      if (!h.found) continue;
      ctx.strokeText(h.found, h.x, h.y + 42 / view.zoom);
      ctx.fillText(h.found, h.x, h.y + 42 / view.zoom);
    }
    ctx.font = `700 ${18 / view.zoom}px Fredoka, Nunito, sans-serif`;
  }
  if (world.labels.length && !intro) {
    ctx.font = `700 ${15 / view.zoom}px Fredoka, Nunito, sans-serif`;
    ctx.lineWidth = 4 / view.zoom;
    ctx.strokeStyle = 'rgba(20,36,90,0.9)';
    for (const l of world.labels) {
      if (!inView(l.x, 200)) continue;
      ctx.font = `${l.note ? 600 : 700} ${(l.note ? 12 : 15) / view.zoom}px Fredoka, Nunito, sans-serif`;
      ctx.fillStyle = l.value ? '#FFD65A' : l.note ? '#BFE3FF' : '#FFFFFF';
      ctx.strokeText(l.text, l.x, l.y);
      ctx.fillText(l.text, l.x, l.y);
      if (l.harmful !== undefined) dangerDot(l.x - ctx.measureText(l.text).width / 2 - 11 / view.zoom, l.y - 5 / view.zoom, l.harmful);
    }
    ctx.font = `700 ${18 / view.zoom}px Fredoka, Nunito, sans-serif`;
  }
  for (const p of g.popups) {
    ctx.globalAlpha = Math.min(1, p.life / 0.4);
    ctx.lineWidth = 5 / view.zoom;
    ctx.strokeStyle = 'rgba(20,36,90,0.9)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  if (g.depthLines && diving) drawDepthLines(g, oy, k);

  // Screen effects
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const cw = g.canvas.width;
  const ch = g.canvas.height;
  const choking = diving && s.oxygen <= 0 && !g.atSurface;
  const stress = (diving && g.depthM > g.depthRating) || choking ? 0.35 + Math.sin(t * 8) * 0.15 : 0;
  const red = Math.max(stress, g.hitFlash * 1.6);
  if (red > 0) {
    const v = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
    v.addColorStop(0, 'rgba(255,60,70,0)');
    v.addColorStop(1, `rgba(255,60,70,${Math.min(0.6, red)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, cw, ch);
  }
  if (im && im.t > IMPLODE_COLLAPSE) {
    const f = (im.t - IMPLODE_COLLAPSE) / 0.18;
    if (f < 1) {
      ctx.fillStyle = `rgba(255,255,245,${0.6 * (1 - f)})`;
      ctx.fillRect(0, 0, cw, ch);
    }
  }
  if (diving && g.shipHint && (g.ship.x + 150 < left || g.ship.x - 150 > right)) {
    const dir = g.ship.x > s.x ? 1 : -1;
    const u = k;
    const x = Math.min(cw - 56 * u, Math.max(56 * u, s.x * k + ox + dir * 130 * u));
    const y = Math.min(ch - 60 * u, Math.max(60 * u, s.y * k + oy));
    const nudge = Math.sin(t * 4) * 5 * u * dir;
    ctx.save();
    ctx.translate(x + nudge, y);
    ctx.scale(dir * u, u);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,36,90,0.9)';
    ctx.fillStyle = '#FFD34D';
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.lineTo(4, -12);
    ctx.lineTo(4, -22);
    ctx.lineTo(24, 0);
    ctx.lineTo(4, 22);
    ctx.lineTo(4, 12);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
    ctx.font = `700 ${14 * u}px Fredoka, Nunito, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4 * u;
    ctx.strokeStyle = 'rgba(20,36,90,0.9)';
    ctx.fillStyle = '#FFFFFF';
    const label = `Ship ${Math.round(Math.abs(g.ship.x - s.x) / PX_PER_M)} m`;
    ctx.strokeText(label, x, y + 40 * u);
    ctx.fillText(label, x, y + 40 * u);
    if (g.radioReady) {
      ctx.font = `600 ${12 * u}px Fredoka, Nunito, sans-serif`;
      ctx.fillStyle = '#BFE6FF';
      if (g.ui.touch) {
        ctx.strokeText('Tap Radio to call the ship', x, y + 58 * u);
        ctx.fillText('Tap Radio to call the ship', x, y + 58 * u);
      } else drawRich(ctx, 'Press {R} to call the ship', x, y + 58 * u, u, t, '#BFE6FF', { outline: true });
    }
    ctx.textAlign = 'left';
  }
  drawArrivalHint(g, k, ox, oy);
  if (g.speech.length && !g.intro && (diving || g.mode === 'docked')) {
    const u = view.ui * view.dpr;
    ctx.font = `500 ${14 * u}px Fredoka, Nunito, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const drawGroup = (list: typeof g.speech, baseX: number, baseY: number, face: number) => {
    let stack = 0;
    list.forEach((b, i) => {
      const pop = Math.min(1, b.age / 0.2);
      ctx.globalAlpha = Math.min(pop, b.life / 0.4);
      const lines = wrapBubble(b.text);
      const w = Math.max(...lines.map((l) => richWidth(ctx, l, u))) + 62 * u;
      const h = (54 + (lines.length - 1) * 20) * u;
      const r = 14 * u;
      const shift = face * (w / 2 - r + 14 * u);
      const cx = Math.min(cw - w / 2 - 8 * u, Math.max(w / 2 + 8 * u, baseX + shift));
      const cy = baseY - 29 * u - stack - h / 2;
      stack += h + 10 * u;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(0.8 + 0.2 * pop, 0.8 + 0.2 * pop);
      ctx.fillStyle = mixColor('#FFFFFF', '#0E1838', g.uiDark);
      ctx.strokeStyle = mixColor('#14245A', '#8FA2E0', g.uiDark);
      ctx.lineWidth = 1.5 * u;
      const x0 = -w / 2;
      const x1 = w / 2;
      const y0 = -h / 2;
      const y1 = h / 2;
      ctx.beginPath();
      ctx.moveTo(x0 + r, y0);
      ctx.lineTo(x1 - r, y0);
      ctx.arcTo(x1, y0, x1, y0 + r, r);
      ctx.lineTo(x1, y1 - r);
      ctx.arcTo(x1, y1, x1 - r, y1, r);
      if (i === 0) {
        const tx = face * -(w / 2 - r - 8 * u);
        const dx = clamp(baseX - cx - tx, -26 * u, 26 * u);
        const dy = Math.max(baseY - cy - y1, 20 * u);
        const len = Math.hypot(dx, dy) || 1;
        ctx.lineTo(tx + 8 * u, y1);
        ctx.lineTo(tx + (dx / len) * 20 * u, y1 + (dy / len) * 20 * u);
        ctx.lineTo(tx - 8 * u, y1);
      }
      ctx.lineTo(x0 + r, y1);
      ctx.arcTo(x0, y1, x0, y1 - r, r);
      ctx.lineTo(x0, y0 + r);
      ctx.arcTo(x0, y0, x0 + r, y0, r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(x0 + 28 * u, 0, 5 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mixColor('#14245A', '#E8EEFF', g.uiDark);
      lines.forEach((l, li) => drawRich(ctx, l, 8 * u - (w - 62 * u) / 2 + richWidth(ctx, l, u) / 2, (1 + (li - (lines.length - 1) / 2) * 20) * u, u, t, ctx.fillStyle as string, { press: true }));
      ctx.restore();
    });
    };
    drawGroup(
      g.speech.filter((b) => !b.from),
      (diving ? s.x + s.facing * 66 : g.ship.x + g.ship.facing * 74) * k + ox,
      diving ? (s.y - 8) * k + oy : g.sounderHeight ? Math.min((bob - 58) * k + oy, (g.mast.y - g.sounderHeight) * view.dpr + 7 * u) : (bob - 58) * k + oy,
      diving ? s.facing : g.ship.facing,
    );
    if (!diving) drawGroup(g.speech.filter((b) => b.from === 'edge'), cw + 40 * u, (bob - 58) * k + oy - 90 * u, -1);
    const vx = world.def.polar?.vessel?.x;
    if (diving && vx !== undefined && Math.abs(vx - g.cam.x) < view.w / 2 + 100) drawGroup(g.speech.filter((b) => b.from === 'vessel'), (vx - 60) * k + ox, (waveY(vx, t) - 110) * k + oy, -1);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  if (g.vesselVisit?.unlock && g.vesselVisit.paid) {
    const u = view.ui * view.dpr;
    const v = g.vesselVisit;
    const a = Math.min(1, (v.t - 2.6) / 0.4) * Math.min(1, (6.8 - v.t) / 0.5);
    const w = 330 * u;
    const h = 120 * u;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.translate(cw / 2, ch * 0.22);
    ctx.fillStyle = mixColor('#FFFFFF', '#0E1838', g.uiDark);
    ctx.strokeStyle = '#6CC5F0';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 18 * u);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3FA7DD';
    ctx.font = `700 ${13 * u}px Fredoka, Nunito, sans-serif`;
    ctx.fillText('NEW BATTERY UNLOCKED', 0, -36 * u);
    ctx.fillStyle = mixColor('#14245A', '#E8EEFF', g.uiDark);
    ctx.font = `700 ${34 * u}px Fredoka, Nunito, sans-serif`;
    ctx.fillText(UPGRADES.battery.levels[4].name, 0, -2 * u);
    ctx.font = `500 ${14 * u}px Fredoka, Nunito, sans-serif`;
    ctx.fillText(UPGRADES.battery.levels[4].effect, 0, 34 * u);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  if (g.radioReply && diving) {
    const u = view.ui * view.dpr;
    const rp = g.radioReply;
    const shipX = g.ship.x * k + ox;
    const onScreen = shipX > 0 && shipX < cw;
    ctx.font = `500 ${14 * u}px Fredoka, Nunito, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const pop = Math.min(1, rp.age / 0.2);
    ctx.globalAlpha = Math.min(pop, rp.life / 0.4);
    const w = ctx.measureText(rp.text).width + 62 * u;
    const h = 54 * u;
    const r = 14 * u;
    const cx = onScreen ? Math.min(cw - w / 2 - 8 * u, Math.max(w / 2 + 8 * u, shipX)) : rp.side > 0 ? cw - w / 2 - 14 * u : w / 2 + 14 * u;
    const cy = onScreen ? (bob - 150) * k + oy : (s.y - 70) * k + oy;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(0.8 + 0.2 * pop, 0.8 + 0.2 * pop);
    ctx.fillStyle = mixColor('#FFFFFF', '#0E1838', g.uiDark);
    ctx.strokeStyle = mixColor('#14245A', '#8FA2E0', g.uiDark);
    ctx.lineWidth = 1.5 * u;
    const x0 = -w / 2;
    const x1 = w / 2;
    const y0 = -h / 2;
    const y1 = h / 2;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x1 - r, y0);
    ctx.arcTo(x1, y0, x1, y0 + r, r);
    if (!onScreen && rp.side > 0) {
      ctx.lineTo(x1, -8 * u);
      ctx.lineTo(x1 + 16 * u, 0);
      ctx.lineTo(x1, 8 * u);
    }
    ctx.lineTo(x1, y1 - r);
    ctx.arcTo(x1, y1, x1 - r, y1, r);
    if (onScreen) {
      const tx = Math.max(x0 + r + 10 * u, Math.min(x1 - r - 10 * u, shipX - cx));
      ctx.lineTo(tx + 8 * u, y1);
      ctx.lineTo(tx, y1 + 18 * u);
      ctx.lineTo(tx - 8 * u, y1);
    }
    ctx.lineTo(x0 + r, y1);
    ctx.arcTo(x0, y1, x0, y1 - r, r);
    if (!onScreen && rp.side < 0) {
      ctx.lineTo(x0, 8 * u);
      ctx.lineTo(x0 - 16 * u, 0);
      ctx.lineTo(x0, -8 * u);
    }
    ctx.lineTo(x0, y0 + r);
    ctx.arcTo(x0, y0, x0 + r, y0, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6CC5F0';
    ctx.beginPath();
    ctx.arc(x0 + 28 * u, 0, 5 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mixColor('#14245A', '#E8EEFF', g.uiDark);
    ctx.fillText(rp.text, 8 * u, 1 * u);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  if (g.travel) {
    const tt = g.travel.t;
    ctx.fillStyle = `rgba(10,18,50,${tt < 0.5 ? tt / 0.5 : 1 - (tt - 0.5) / 0.5})`;
    ctx.fillRect(0, 0, cw, ch);
  }
}

const hint = { id: '', x: 0, y: 0, size: 0, name: '', zone: -1, show: 0, at: 0 };

const buoyX = (g: Game, side: 'east' | 'west') => (side === 'east' ? g.world.width - SHIP_MARGIN - 40 : SHIP_MARGIN + 40);

function buoyText(g: Game, side: 'east' | 'west') {
  const label = buoyLabel(g.save.zone, side, g.owned);
  return side === 'east' ? `${label} →` : `← ${label}`;
}

/** Tracks which shop or buoy the ship has arrived at, and how far its name has grown. */
function updateArrivalHint(g: Game) {
  const dt = clamp(g.t - hint.at, 0, 0.05);
  hint.at = g.t;
  const spot = g.intro || g.travel || g.ui.modalOpen ? null : g.dockSpot();
  if (hint.zone !== g.save.zone || g.intro) hint.show = 0;
  hint.zone = g.save.zone;
  const id = spot?.kind === 'shop' ? spot.name : spot?.kind === 'sail' ? spot.side : '';
  if (id && id !== hint.id) {
    hint.show = 0;
    hint.id = id;
  }
  hint.show = clamp(hint.show + (id ? dt / 0.35 : -dt / 0.2), 0, 1);
}

/** The name the arrival hint has taken over from the scenery. */
const hinted = (id: string) => hint.show > 0 && hint.id === id;

/** Grows the name from its usual spot, with keys above it where there's a keyboard. */
function drawArrivalHint(g: Game, k: number, ox: number, oy: number) {
  if (hint.show <= 0) {
    g.ui.placeSpotPop(0, 0, 0);
    return;
  }
  const side = hint.id === 'east' || hint.id === 'west' ? hint.id : null;
  const isl = g.world.def.islands.find((i) => i.name === hint.id);
  if (side) {
    hint.x = buoyX(g, side);
    hint.y = waveY(hint.x, g.t) - 96;
    hint.size = 16;
    hint.name = buoyText(g, side);
  } else if (isl) {
    hint.x = isl.x + 30;
    hint.y = -166;
    hint.size = 22;
    hint.name = isl.name;
  } else return;

  const { ctx, view } = g;
  const u = view.ui * view.dpr;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = still ? 1 : 1 - (1 - hint.show) ** 3;
  const bob = still ? 0 : Math.sin(g.t * 3) * 5 * u * ease;
  const small = hint.size * k;
  const size = lerp(small, Math.max(small * 1.35, 26 * u), ease);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `700 ${size}px Fredoka, Nunito, sans-serif`;
  const half = Math.max(ctx.measureText(hint.name).width / 2, 60 * u) + 8 * u;
  const at = hint.x * k + ox;
  const x = lerp(at, clamp(at, half, g.canvas.width - half), ease);
  const y = lerp(hint.y * k + oy, -172 * k + oy, ease) + bob;
  ctx.translate(x, y);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.27;
  ctx.strokeStyle = 'rgba(20,36,90,0.85)';
  ctx.strokeText(hint.name, 0, 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(hint.name, 0, 0);
  if (g.ui.touch) {
    ctx.restore();
    g.ui.placeSpotPop(x / view.dpr, Math.max(y - size - 40 * u, 60 * u) / view.dpr, isl ? ease : 0);
    return;
  }
  g.ui.placeSpotPop(0, 0, 0);
  ctx.translate(0, -size - 22 * u + (1 - ease) * 14 * u);
  ctx.scale(0.8 + 0.2 * ease, 0.8 + 0.2 * ease);
  ctx.globalAlpha = ease;
  ctx.textBaseline = 'middle';

  const cap = (label: string, left: number, w: number) => {
    ctx.fillStyle = 'rgba(20,36,90,0.55)';
    ctx.beginPath();
    ctx.roundRect(left, -12 * u, w, 30 * u, 8 * u);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#14245A';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.roundRect(left, -16 * u, w, 30 * u, 8 * u);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#14245A';
    ctx.fillText(label, left + w / 2, 0);
  };
  ctx.font = `700 ${17 * u}px Fredoka, Nunito, sans-serif`;
  const enter = ctx.measureText('Enter').width + 22 * u;
  const e = 32 * u;
  const gap = 30 * u;
  const left = -(enter + gap + e) / 2;
  cap('Enter', left, enter);
  cap('E', left + enter + gap, e);
  ctx.font = `600 ${13 * u}px Fredoka, Nunito, sans-serif`;
  ctx.lineWidth = 4 * u;
  ctx.strokeStyle = 'rgba(20,36,90,0.85)';
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeText('or', left + enter + gap / 2, 0);
  ctx.fillText('or', left + enter + gap / 2, 0);
  ctx.restore();
}

const KEY_CYCLE = 1.2;

/** Splits text on `{K}` markers into plain runs and key caps. */
function richParts(text: string): { key?: string; text: string }[] {
  return text.split(/(\{[^}]+\})/).filter(Boolean).map((p) => (p.startsWith('{') ? { key: p.slice(1, -1), text: '' } : { text: p }));
}

function keyWidth(ctx: CanvasRenderingContext2D, k: string, u: number) {
  return Math.max(22 * u, ctx.measureText(k).width + 12 * u) + 4 * u;
}

function richWidth(ctx: CanvasRenderingContext2D, text: string, u: number) {
  return richParts(text).reduce((n, p) => n + (p.key !== undefined ? keyWidth(ctx, p.key, u) : ctx.measureText(p.text).width), 0);
}

/** Draws text centered at (cx, cy), with `{K}` markers as keyboard keys that press in turn like the HUD's crank keys. */
function drawRich(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, u: number, t: number, ink: string, opts: { outline?: boolean; press?: boolean } = {}) {
  const parts = richParts(text);
  const total = richWidth(ctx, text, u);
  let x = cx - total / 2;
  const baseline = ctx.textBaseline;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  let n = 0;
  for (const p of parts) {
    if (p.key !== undefined) {
      const w = keyWidth(ctx, p.key, u) - 4 * u;
      const ph = (((t + (n++ % 2) * 0.6) / KEY_CYCLE) % 1 + 1) % 1;
      const sc = !opts.press ? 1 : ph < 0.15 ? 1 - 0.25 * (ph / 0.15) : ph < 0.5 ? 0.75 + 0.25 * ((ph - 0.15) / 0.35) : 1;
      ctx.save();
      ctx.translate(x + 2 * u + w / 2, cy);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.roundRect(-w / 2, -10 * u + 2 * u, w, 20 * u, 6 * u);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(20,36,90,0.35)';
      ctx.lineWidth = 1 * u;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -10 * u, w, 20 * u, 6 * u);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#14245A';
      ctx.font = `600 ${13 * u}px Fredoka, Nunito, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(p.key, 0, 1 * u);
      ctx.restore();
      x += w + 4 * u;
    } else {
      ctx.fillStyle = ink;
      ctx.textAlign = 'left';
      if (opts.outline) ctx.strokeText(p.text, x, cy);
      ctx.fillText(p.text, x, cy);
      x += ctx.measureText(p.text).width;
    }
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = baseline;
}

