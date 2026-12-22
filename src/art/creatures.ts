import type { Creature, SquidPiece } from '../game/world';
import { drawCrab } from './crab';
import { drawPenguinSwim } from './penguin';
import { drawLeopardSeal } from './leopardSeal';
import { drawSpiderCrab } from './spiderCrab';
import { MONSTER_SCALE as MS, MONSTER_TRAIL } from '../config';
import { leviathanSpine } from '../data/leviathan';
import { mulberry32 } from '../util';
import { BLUE_BODY, BLUE_FLIPPER, BLUE_BOTTOM, BLUE_THROAT_TOP, BLUE_MOTTLE, BLUE_FLIPPER_MOTTLE } from './blueWhaleShapes';
import { HUMPBACK_BODY, HUMPBACK_NEAR_FLIPPER, HUMPBACK_NEAR_RIM, HUMPBACK_FAR_FLIPPER, HUMPBACK_WHITE_TOP, HUMPBACK_TAIL } from './humpbackShapes';
import { FISH_FULL_SPEED, BIGFIN_SCALE, SQUID_SCALE, BLUE_WHALE_SCALE, BLUE_CALF_SCALE, HUMPBACK_SCALE, HUMPBACK_CALF_SCALE, WHITE_WHALE_SCALE, COLOSSAL_SCALE, GIANT_SCALE, GIANT_TENTACLE, SHARK_LENGTH, SHARK_SCALE, SKIN_SHARK_SCALE, sharkPace, greatWhiteScale, anglerScale, mantaScale, ORCA_SCALE, ORCA_CALF_SCALE, ORCA_TILT, STINGRAY_SCALE, HAMMERHEAD_SCALE, hammerheadSize, turtleScale, reefFishScale, viperfishScale, shadeOf, SHADE_COUNT, NARWHAL_SCALE, PENGUIN_SCALE, LEOPARD_SEAL_SCALE, SILVERFISH_SCALE, JELLY_SCALE, moonJellyScale, WHALE_SHARK_SCALE, WHALE_SCALE, whalePitch, pitchOf } from '../data/creatures';

const FISH = ['#FFB547', '#FF7A6B', '#7BDFF2', '#B9F18C'];

/** The lure is a small steady vertical pill, in world px. */
const LURE_W = 3;
const LURE_H = 9;

const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How far down the tail the swing is delayed, in radians, and how far the tip sways sideways per unit of distance. */
const TAIL_PHASE_STEP = 1.2;
const TAIL_SWAY = 0.22;

interface TailSwing {
  speed: number;
  maxAngle: number;
}

/** The tail's swing angle at `d` (0 at the hinge, 1 at the tip): later and wider the farther from the hinge. */
function tailAngle(time: number, d: number, { speed, maxAngle }: TailSwing) {
  return REDUCED_MOTION ? 0 : Math.sin(time * speed - d * TAIL_PHASE_STEP) * maxAngle * (0.4 + 0.6 * d);
}

/** Fakes a swim-style tail flip in 2D: points are relative to the hinge with the tail pointing along -x, and the width (y) is squashed by the swing angle and shifted by it more toward the tip. */
function tailPoints(base: [number, number][], time: number, swing: TailSwing, length = Math.max(...base.map(([x]) => -x))): [number, number][] {
  return base.map(([x, y]) => {
    const d = Math.min(1, Math.max(0, -x / length));
    const a = tailAngle(time, d, swing);
    return [x, y * Math.cos(a) + Math.sin(a) * TAIL_SWAY * -x];
  });
}

/** -1..1: how far the tail tip is swung toward (positive) or away from the viewer. */
const tailDepth = (time: number, swing: TailSwing) => Math.sin(tailAngle(time, 1, swing));

/** The swing of a fish-type tail: it beats wider the faster the animal moves. */
const tailSwing = (c: Creature, speed: number, fullSpeed: number): TailSwing => ({
  speed,
  maxAngle: 0.6 + 0.4 * Math.min(1, Math.hypot(c.vx, c.vy) / fullSpeed),
});

/** Draws a fish-type tail flipping around its hinge: `path` traces the flipped points, and the tail is drawn larger and lighter when it swings toward the viewer, smaller and darker when away. */
function swimTail(
  ctx: CanvasRenderingContext2D,
  hinge: [number, number],
  time: number,
  swing: TailSwing,
  base: [number, number][],
  color: string,
  path: (p: [number, number][]) => void,
  after?: () => void,
  shaded = true,
) {
  const depth = tailDepth(time, swing);
  const pts = tailPoints(base, time, swing);
  ctx.save();
  ctx.translate(hinge[0], hinge[1]);
  ctx.scale(1 + 0.15 * depth, 1 + 0.15 * depth);
  ctx.fillStyle = color;
  path(pts);
  ctx.fill();
  if (shaded) {
    ctx.fillStyle = depth > 0 ? `rgba(255,255,255,${0.08 * depth})` : `rgba(0,0,0,${-0.1 * depth})`;
    path(pts);
    ctx.fill();
  }
  after?.();
  ctx.restore();
}

/** How far a dead anglerfish or viperfish has flipped belly-up, 0..1. */
const deadFlip = (c: Creature) => (c.state === 'dead' ? Math.min(1, c.dying / 1.2) : 0);

const deadFade = (c: Creature) => Math.max(0, Math.min(1, (6 - c.dying) / 2));

/** How bright the lure still is: full while alive, dimming out over about three seconds once dead. */
export function lureGlow(c: Creature) {
  return c.state === 'dead' ? Math.max(0, 1 - c.dying / 3) : 1;
}

export function anglerLure(c: Creature) {
  const a = Math.PI * deadFlip(c);
  const sc = anglerScale(c.tint);
  const lx = 63 * sc;
  const ly = -23 * sc;
  return {
    x: c.x + c.facing * (lx * Math.cos(a) - ly * Math.sin(a)),
    y: c.y + lx * Math.sin(a) + ly * Math.cos(a),
  };
}

export type LeviathanPart = 'all' | 'back' | 'front';
/** A squid held in a whale's jaws is drawn in two parts, the body behind the whale and the arms over it. */
export type DrawPart = LeviathanPart | 'arms' | 'body';

export function drawCreature(ctx: CanvasRenderingContext2D, c: Creature, part: DrawPart = 'all') {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (c.kind) {
    case 'fish':
      ctx.scale(c.facing, 1);
      fish(ctx, c);
      break;
    case 'bluetang':
      ctx.scale(c.facing, 1);
      blueTang(ctx, c);
      break;
    case 'clownfish':
      ctx.scale(c.facing, 1);
      clownfish(ctx, c);
      break;
    case 'viperfish':
      ctx.scale(c.facing, 1);
      if (c.state === 'dead') {
        ctx.rotate(Math.PI * deadFlip(c));
        ctx.globalAlpha = deadFade(c);
      } else ctx.rotate(Math.max(-0.3, Math.min(0.3, Math.atan2(c.vy, Math.max(Math.abs(c.vx), 25)))));
      viperfish(ctx, c);
      break;
    case 'jelly':
      ctx.scale(JELLY_SCALE, JELLY_SCALE);
      jelly(ctx, c);
      break;
    case 'moonjelly':
      ctx.scale(moonJellyScale(c.tint), moonJellyScale(c.tint));
      moonJelly(ctx, c);
      break;
    case 'shark':
    case 'hammerhead':
      ctx.scale(c.facing, 1);
      ctx.rotate(Math.max(-0.8, Math.min(0.8, Math.atan2(c.vy, Math.max(Math.abs(c.vx), 40)))));
      ctx.scale(SHARK_LENGTH * SHARK_SCALE, SHARK_SCALE);
      if (c.kind === 'shark') {
        const gw = greatWhiteScale(c.tint);
        ctx.scale(gw, gw);
      }
      if (c.kind === 'hammerhead') {
        const hs = HAMMERHEAD_SCALE * hammerheadSize(c.tint);
        ctx.scale(hs, hs);
        hammerhead(ctx, c);
      } else greatWhite(ctx, c);
      break;
    case 'squid':
      ctx.rotate(c.angle + Math.PI / 2);
      ctx.scale(SQUID_SCALE, SQUID_SCALE);
      squid(ctx, c, c.tint > SPOTTED_TINT ? SQUID_SPOTTED : SQUID_PALETTE);
      break;
    case 'angler':
      ctx.scale(c.facing, 1);
      angler(ctx, c);
      break;
    case 'stingray':
    case 'manta':
      ctx.scale(c.facing, 1);
      ctx.rotate(Math.max(-0.3, Math.min(0.3, Math.atan2(c.vy, Math.max(Math.abs(c.vx), 25)))));
      if (c.kind === 'manta') {
        const ms = mantaScale(c.tint);
        ctx.scale(ms, ms);
        manta(ctx, c);
      } else {
        ctx.scale(STINGRAY_SCALE, STINGRAY_SCALE);
        stingray(ctx, c);
      }
      break;
    case 'bigfin':
      ctx.scale(BIGFIN_SCALE, BIGFIN_SCALE);
      bigfin(ctx, c);
      break;
    case 'leviathan':
      if (part !== 'front') leviathan(ctx, c, 'back');
      if (part !== 'back') leviathan(ctx, c, 'front');
      break;
    case 'crab':
      ctx.rotate(c.tilt ?? 0);
      drawCrab(ctx, c);
      break;
    case 'spidercrab':
      ctx.rotate(c.tilt ?? 0);
      drawSpiderCrab(ctx, c);
      break;
    case 'penguin':
      ctx.scale(c.facing * PENGUIN_SCALE, PENGUIN_SCALE);
      ctx.rotate(pitchOf(c, 0.5, 30));
      drawPenguinSwim(ctx, c.phase);
      break;
    case 'leopardseal':
      ctx.scale(c.facing * LEOPARD_SEAL_SCALE, LEOPARD_SEAL_SCALE);
      ctx.rotate(pitchOf(c, 0.3, 30));
      drawLeopardSeal(ctx, c.phase);
      break;
    case 'silverfish':
      ctx.scale(c.facing, 1);
      ctx.rotate(pitchOf(c, 0.3, 30));
      silverfish(ctx, c);
      break;
    case 'narwhal':
      ctx.scale(c.facing, 1);
      ctx.rotate(pitchOf(c, 0.2, 30));
      narwhal(ctx, c);
      break;
    case 'bluewhale':
    case 'bluecalf': {
      const size = c.kind === 'bluewhale' ? BLUE_WHALE_SCALE : BLUE_CALF_SCALE;
      ctx.scale(c.facing * size, size);
      ctx.rotate(pitchOf(c, 0.12, 30));
      blueWhale(ctx, c);
      break;
    }
    case 'humpback':
    case 'humpbackcalf': {
      const size = c.kind === 'humpback' ? HUMPBACK_SCALE : HUMPBACK_CALF_SCALE;
      ctx.scale(c.facing, 1);
      ctx.rotate(pitchOf(c, 0.14, 30));
      ctx.scale(-size, size);
      humpback(ctx, c);
      break;
    }
    case 'whaleshark':
      ctx.scale(c.facing * WHALE_SHARK_SCALE, WHALE_SHARK_SCALE);
      ctx.rotate(Math.max(-0.1, Math.min(0.1, Math.atan2(c.vy, Math.max(Math.abs(c.vx), 30)))));
      whaleShark(ctx, c);
      break;
    case 'turtle': {
      ctx.scale(c.facing, 1);
      ctx.rotate(Math.max(-0.3, Math.min(0.3, Math.atan2(c.vy, Math.max(Math.abs(c.vx), 25)))));
      const ts = turtleScale(c.tint);
      ctx.scale(ts, ts);
      turtle(ctx, c);
      break;
    }
    case 'colossal':
      ctx.rotate(c.angle + Math.PI / 2);
      ctx.scale(COLOSSAL_SCALE, COLOSSAL_SCALE);
      squid(ctx, c, c.tint > SPOTTED_TINT ? COLOSSAL_SPOTTED : COLOSSAL_PALETTE, 11, 0, 1, part);
      break;
    case 'giant':
      ctx.rotate(c.angle + Math.PI / 2);
      ctx.scale(GIANT_SCALE, GIANT_SCALE);
      squid(ctx, c, c.tint > SPOTTED_TINT ? GIANT_SPOTTED : GIANT_PALETTE, GIANT_TENTACLE, 26, 0.88, part);
      break;
    case 'orca':
    case 'orcacalf': {
      const size = c.kind === 'orca' ? ORCA_SCALE : ORCA_CALF_SCALE;
      ctx.scale(c.facing * size, size);
      ctx.rotate(whalePitch(c) + ORCA_TILT);
      orca(ctx, c);
      break;
    }
    case 'whale':
    case 'whitewhale':
      {
        const size = c.kind === 'whitewhale' ? WHITE_WHALE_SCALE : WHALE_SCALE;
        ctx.scale(c.facing * size, size);
      }
      ctx.rotate(whalePitch(c));
      whale(ctx, c, c.kind === 'whitewhale');
      break;
  }
  ctx.restore();
}

/** A whale's blowhole: a short wide oval pointing forward (+x), centered on (x, y) and tilted by `angle`. */
function drawBlowhole(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, half: number, angle: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(len / 2, 0);
  ctx.bezierCurveTo(len * (0.5 - 0.21), -half, len * (0.5 - 0.58), -half * 1.05, len * (0.5 - 0.83), -half * 0.6);
  ctx.quadraticCurveTo(-len / 2, 0, len * (0.5 - 0.83), half * 0.6);
  ctx.bezierCurveTo(len * (0.5 - 0.58), half * 1.05, len * (0.5 - 0.21), half, len / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The sperm whale's outline and its two lighter tones, traced from the reference image: about 480 px long, head at +x. */
const SPERM_SILHOUETTE: [number, number][][] = [
  [
    [-39.6, -56], [-43.3, -56], [-45.4, -55.3], [-49.4, -53.2], [-57.6, -47.6], [-61.3, -46], [-66.7, -45.7], [-74.8, -47.4],
    [-80.2, -47.4], [-83.9, -46.2], [-90.9, -42.7], [-94.4, -41.8], [-99.6, -41.8], [-106.6, -43.4], [-111.9, -43.4], [-115.2, -42.5],
    [-122, -39.2], [-126.6, -38], [-130.1, -37.6], [-139.9, -37.8], [-144.4, -37.1], [-146.9, -36.2], [-154.2, -32.2], [-162.8, -29.2],
    [-169.8, -25.7], [-181.9, -16.8], [-191.3, -8.4], [-202.5, -8.2], [-213.7, -7], [-223, -4.9], [-229.5, -2.3], [-230, -1.2],
    [-229.1, -0.2], [-223.9, 2.1], [-221.8, 4], [-220.7, 6.5], [-220.7, 13.3], [-219.5, 14.7], [-217.2, 15.6], [-219.5, 18.4],
    [-220.4, 20.3], [-221.1, 23.3], [-220.7, 27.1], [-218.6, 32.9], [-218.1, 37.8], [-219.5, 45], [-223.9, 56.2], [-223.9, 57.9],
    [-223, 59], [-220, 58.8], [-211.8, 54.6], [-204.1, 49], [-197.8, 42.9], [-193.8, 38], [-188.5, 29.9], [-177.5, 10],
    [-171.4, 7.9], [-163.3, 6.8], [-156.5, 6.8], [-150.2, 7.5], [-142.7, 9.1], [-126.2, 14], [-115.9, 16.1], [-107.3, 16.6],
    [-96.3, 15.9], [-83.5, 17.3], [-70.2, 20.3], [-37.7, 29.9], [-16.3, 34.5], [17.4, 38.7], [33.9, 39.9], [52.8, 40.4],
    [53.1, 40.6], [50.7, 45.3], [49.3, 50.4], [49.3, 53], [50.7, 54.6], [54.9, 54.6], [60.8, 53.7], [72.7, 50.2],
    [80.6, 46.9], [92.5, 40.4], [114.2, 42.5], [122.8, 42.5], [152.5, 39.9], [170.2, 39.7], [200.1, 44.1], [215.5, 44.3],
    [222.7, 43.4], [231.1, 40.8], [234.1, 39.4], [238.6, 36.4], [241.6, 33.4], [244.2, 29.9], [246, 26.4], [248.4, 20.1],
    [250, 11], [249.5, 1.6], [248.4, -3.7], [242.8, -18.7], [239.7, -24], [236.5, -27.3], [231.8, -30.1], [224.8, -32.4],
    [208.9, -35.5], [168.3, -39.9], [151.3, -42.5], [142, -44.3], [128.9, -45.7], [114.2, -46], [73.6, -48.3], [55.6, -48.3],
    [2.4, -46.4], [-18.4, -46.2], [-25.4, -47.8], [-28.6, -49.5], [-36.1, -54.6],
  ],
];
const SPERM_MID: [number, number][][] = [
  [
    [-38.9, -55.8], [-40.8, -55.5], [-40.5, -54.4], [-42.4, -54.1], [-37.5, -52], [-31.7, -47.8], [-30, -46.2], [-30, -45.5],
    [-31.4, -44.6], [-62.5, -42.5], [-97.2, -38], [-102.4, -37.8], [-122.9, -34.5], [-139, -31.3], [-144.8, -29.9], [-157.2, -25.7],
    [-172.4, -18.4], [-183.6, -10.7], [-197.8, 0.9], [-198.5, 0.7], [-197.6, -1.2], [-198, -2.3], [-211.6, -3.3], [-217.9, -1.9],
    [-218.8, -1.2], [-218.8, -0.2], [-215.1, 4.9], [-213.7, 10.3], [-212.5, 11.4], [-210.6, 12.1], [-209.7, 13.5], [-212.3, 18],
    [-213, 20.5], [-213, 26.6], [-212, 33.1], [-212.3, 38.3], [-212.7, 41.1], [-215.1, 47.1], [-214.8, 48.3], [-213.7, 48.3],
    [-210.2, 46], [-205, 40.8], [-200.1, 34.3], [-187.1, 14.5], [-175.2, -0.5], [-170.7, -5.1], [-170.3, -3.5], [-171.7, 0],
    [-171.2, 0.9], [-161.2, -0.7], [-155.1, -0.9], [-143.7, 0.5], [-129.7, 4], [-115.4, 6.5], [-84.6, 7.2], [-74.1, 8.2],
    [-62.9, 10], [-41.9, 15.2], [-22.6, 18.9], [-17.7, 19.1], [-11.1, 20.3], [15.7, 22.4], [29.3, 22.4], [37.7, 21.7],
    [54.7, 18.7], [70.1, 15.2], [83.9, 13.3], [88.8, 13.3], [95.1, 14.2], [100, 15.9], [111.2, 21.5], [114.9, 22.6],
    [119.3, 23.1], [123.5, 23.1], [134.3, 21.7], [157.8, 16.3], [169.7, 15.2], [177.2, 15.6], [181.6, 16.6], [208.2, 26.4],
    [214.5, 27.8], [219.9, 28], [228.5, 26.6], [234.4, 23.8], [240.7, 17.7], [242.8, 14], [244.2, 10], [244.4, 2.1],
    [242.3, -4.2], [239.5, -7], [232.3, -10], [232.3, -11], [233, -11.7], [238.1, -13.5], [240.2, -15.9], [240.7, -18.4],
    [239, -23.1], [236.7, -25.2], [236.5, -27.3], [234.1, -28.9], [229.5, -31], [222, -33.1], [199.6, -36.6], [169.3, -39.7],
    [142, -44.3], [128.9, -45.7], [121.9, -45.5], [120.5, -46], [91.8, -47.1], [90.6, -47.6], [82, -47.6], [80.8, -48.1],
    [74.8, -47.1], [72.9, -48.3], [55.9, -48.3], [54.2, -47.1], [50, -48.1], [46.5, -48.1], [45.1, -47.4], [43, -47.8],
    [37.7, -47.4], [31.8, -47.6], [30.4, -46.7], [28.6, -47.4], [25.3, -47.4], [23.9, -46.9], [10.1, -46.9], [2.6, -46.7],
    [1.2, -46.2], [-6, -46.4], [-7.4, -45.5], [-10.9, -46.2], [-17.4, -46], [-25.4, -47.8], [-29.8, -49.9], [-33.5, -53],
    [-35.6, -53.7], [-36.6, -54.8],
  ],
  [
    [87.4, 16.3], [82.9, 16.8], [77.3, 20.8], [67.3, 24.7], [59.6, 30.8], [54.9, 36.4], [53.5, 39], [51.2, 39.2],
    [50.5, 40.1], [53.1, 40.6], [50.7, 45.3], [49.6, 49], [49.3, 51.8], [50.5, 51.8], [50.7, 50.9], [51.2, 51.6],
    [53.5, 52], [58.9, 51.1], [72.4, 46.7], [79.4, 43.2], [82, 42.5], [86.7, 39.7], [89.5, 39], [91.8, 37.6],
    [95.1, 36.9], [98.3, 35], [101.6, 36.2], [111.6, 33.4], [112.1, 32.4], [111.4, 32], [111.2, 30.3], [110, 28.7],
    [102.3, 22.4], [93.7, 18],
  ],
];
const SPERM_LIGHT: [number, number][][] = [
  [
    [75.2, -46.2], [42.8, -46], [37.2, -45.5], [40.7, -44.8], [45.6, -45.3], [55.6, -45], [57.3, -45.5], [84.8, -45],
    [90.4, -44.1], [99, -43.6], [115.4, -42.9], [122.1, -43.2], [136.8, -42], [143.8, -40.4], [148.5, -40.1], [167.9, -36.9],
    [173, -36.9], [198.9, -33.6], [204.5, -33.6], [219, -31.5], [217.3, -32.2], [199.8, -34.8], [171.4, -37.3], [149.7, -40.8],
    [145.9, -42], [135.4, -43.4],
  ],
  [
    [30.7, -33.4], [17.1, -33.4], [-31.9, -31.7], [-57.8, -29.9], [-74.8, -28], [-102.1, -23.3], [-109.8, -20.8], [-113.1, -19.1],
    [-117.8, -15.4], [-118.5, -12.8], [-117.3, -11.2], [-114.7, -10], [-106.3, -7.9], [-86.5, -5.1], [-62.7, -4], [-42.2, -2.1],
    [-6.2, 4.2], [10.6, 5.6], [33.7, 5.1], [58.2, 2.1], [92, -3.5], [107, -4.9], [114.4, -4.7], [140.1, -0.2],
    [154.3, -0.2], [161.1, -1.2], [168.8, -3], [181.6, -7.5], [189.6, -11.9], [192.1, -15.6], [191.9, -19.1], [191.2, -20.5],
    [188.9, -22.6], [186.3, -24], [179.3, -25.4], [157.1, -26.8], [139.9, -29.2], [102.3, -32], [86.4, -32.7],
  ],
  [
    [82.7, 19.4], [80.8, 19.6], [76.2, 22.6], [66.8, 26.4], [62.9, 29.4], [58.9, 33.4], [54.5, 39.9], [52.6, 41.1],
    [51.9, 42.5], [53.1, 43.6], [52.6, 46.4], [54, 47.4], [58.2, 47.6], [66.8, 45.5], [79.4, 40.4], [86.7, 36.9],
    [90.2, 34.5], [92, 32.7], [93, 30.6], [92.5, 26.6], [88.8, 22.9],
  ],
];

/** The white whale's old marks as start, control and end points: crossed pairs turned differently, parallel rakes, long scrapes and short nicks. */
const WHITE_WHALE_SCARS = [
  [-92, -12, -78, -6, -60, 2], [-90, 4, -76, -8, -62, -16],
  [-30, -24, -18, -14, -6, -2], [-26, -4, -14, -12, 2, -20],
  [20, -18, 36, -12, 52, -14], [22, -12, 38, -6, 54, -8], [24, -6, 40, 0, 56, -2],
  [70, -30, 86, -18, 92, 0], [78, -34, 96, -20, 100, -2],
  [110, -8, 124, -2, 142, -6],
  [150, -22, 160, -12, 176, -10], [152, -10, 166, -18, 180, -22],
  [188, -16, 192, -8, 200, -2],
  [-50, -28, -40, -24, -26, -26], [4, 6, 12, 10, 24, 8], [96, 2, 104, 8, 116, 6],
  [136, -30, 140, -22, 146, -18], [-110, -14, -104, -8, -98, -6],
] as const;
/** A sperm whale about 480 px long, facing right: a huge blocky head, a slim tail stock that curves down, and flukes that sway slowly. */
function whale(ctx: CanvasRenderingContext2D, c: Creature, white = false) {
  const beat = REDUCED_MOTION ? 0 : Math.sin(c.phase * 0.9);
  const wob = (p: [number, number]): [number, number] => {
    const t = Math.max(0, (-48 - p[0]) / 200);
    return [p[0], p[1] + beat * 28 * t * t];
  };
  const dark = white ? '#B4C0CC' : '#263642';
  const mid = white ? '#D0D9E2' : '#364855';
  const light = white ? '#EAF0F5' : '#415663';
  const line = white ? '#6F8194' : '#0E1822';
  const eye = white ? '#2A3642' : '#0E1822';
  const fill = (raw: [number, number][]) => {
    const poly = raw.map(wob);
    const m = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.beginPath();
    ctx.moveTo(...m(poly[poly.length - 1], poly[0]));
    poly.forEach((p, i) => ctx.quadraticCurveTo(p[0], p[1], ...m(p, poly[(i + 1) % poly.length])));
    ctx.closePath();
  };
  const layers = () => {
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = line;
    ctx.fillStyle = dark;
    for (const p of SPERM_SILHOUETTE) {
      fill(p);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = mid;
    for (const p of SPERM_MID) {
      fill(p);
      ctx.fill();
    }
    ctx.fillStyle = light;
    for (const p of SPERM_LIGHT) {
      fill(p);
      ctx.fill();
    }
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(-400, -200, 243, 400);
  ctx.clip();
  layers();
  ctx.restore();

  const open = white ? Math.pow(0.5 - 0.5 * Math.cos(c.phase * 0.3), 2) * 0.32 : 0.6 * (c.mouth ?? 0);
  const hingeX = 158;
  const hingeY = 34;
  const mouth = (t: number): [number, number] => [
    (1 - t) ** 2 * 227.8 + 2 * (1 - t) * t * 192.6 + t * t * 159,
    (1 - t) ** 2 * 41.8 + 2 * (1 - t) * t * 40.5 + t * t * 34.5,
  ];
  const lip = (t: number): [number, number] => {
    const [x, y] = mouth(t);
    return [x, y - 1.2];
  };
  const swing = (p: [number, number]): [number, number] => {
    const dx = p[0] - hingeX;
    const dy = p[1] - hingeY;
    return [hingeX + dx * Math.cos(open) - dy * Math.sin(open), hingeY + dx * Math.sin(open) + dy * Math.cos(open)];
  };
  const jaw = (pad = 0) => {
    ctx.moveTo(lip(0)[0], lip(0)[1] - pad);
    for (let i = 1; i <= 10; i++) ctx.lineTo(lip(i / 10)[0], lip(i / 10)[1] - pad);
    ctx.lineTo(155 - pad, 32.8 - pad);
    ctx.lineTo(155 - pad, 60 + pad);
    ctx.lineTo(224.6, 60 + pad);
    ctx.lineTo(224.6, 44.82 + pad);
    ctx.arc(224.6, 41.5, 3.32 + pad, Math.PI / 2, -0.27, true);
    ctx.closePath();
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(-160, -200, 560, 400);
  ctx.clip();
  ctx.save();
  ctx.translate(hingeX, hingeY);
  ctx.rotate(open);
  ctx.translate(-hingeX, -hingeY);
  ctx.fillStyle = '#EDE6D3';
  for (let i = 0; i < 14; i++) {
    const [x, y] = mouth(0.06 + i * 0.068);
    ctx.beginPath();
    ctx.moveTo(x - 1.3, y);
    ctx.lineTo(x, y - 5);
    ctx.lineTo(x + 1.3, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  jaw(1);
  ctx.clip();
  layers();
  ctx.restore();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-400, -200, 800, 400);
  jaw();
  ctx.clip('evenodd');
  layers();
  ctx.restore();
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(232.5, 40.6);
  ctx.lineTo(229.2, 41.7);
  ctx.quadraticCurveTo(226.4, 42, ...lip(0.05));
  for (let i = 1; i <= 10; i++) ctx.lineTo(...lip(i / 10));
  ctx.stroke();
  ctx.restore();

  if (white) {
    ctx.save();
    ctx.strokeStyle = 'rgba(80,95,115,0.32)';
    ctx.lineWidth = 0.8;
    ctx.lineCap = 'round';
    for (const [x1, y1, cx, cy, x2, y2] of WHITE_WHALE_SCARS) {
      const [a, b] = wob([x1, y1]);
      const [m, n] = wob([cx, cy]);
      const [e, f] = wob([x2, y2]);
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.quadraticCurveTo(m, n, e, f);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBlowhole(ctx, 203, -29, 15, 2.6, 0.17, white ? 'rgba(60,80,100,0.6)' : 'rgba(8,16,24,0.7)');
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.ellipse(119.6, 13.5, 5.5, 2.6, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(120.6, 12.8, 0.9, 0, Math.PI * 2);
  ctx.fill();
}

/** Stingray colors as [body, wing margins, creases]: the reference's brown, then a sandier and a darker one. */
const STINGRAY_LOOKS = [['#7A6050', '#99796A', '#463C39'], ['#917757', '#B09478', '#554637'], ['#5F4E49', '#7D6660', '#332B2A']];

/** A stingray seen from above, facing +x. Shapes are in the reference picture's pixels as [distance from the spine, height]. */
function stingray(ctx: CanvasRenderingContext2D, c: Creature) {
  const flap = REDUCED_MOTION ? 0 : Math.sin(c.phase * 3 + c.tint * 6);
  const [skin, margin, crease] = STINGRAY_LOOKS[Math.floor(c.tint * 3) % 3];
  const k = 0.28;
  /** Places a reference point on one side, spreading the wing tips as they beat and swaying the tail. */
  const at = (side: number, u: number, v: number): [number, number] => {
    const wing = v < 290 ? Math.max(0, Math.min(1, (u - 50) / 105)) : 0;
    const tail = Math.max(0, (v - 300) / 215);
    return [(185 - v + flap * 14 * wing) * k, side * u * (1 + flap * 0.09 * wing) * k + flap * 8 * tail * tail];
  };
  const bez = (side: number, ...p: number[]) => ctx.bezierCurveTo(...at(side, p[0], p[1]), ...at(side, p[2], p[3]), ...at(side, p[4], p[5]));

  // tail
  const spine = [270, 340, 390, 440, 480, 515];
  const half = [11, 8, 6.5, 5, 3.5, 0.8];
  ctx.fillStyle = skin;
  ctx.beginPath();
  spine.forEach((v, i) => (i ? ctx.lineTo(...at(1, half[i], v)) : ctx.moveTo(...at(1, half[i], v))));
  for (let i = spine.length - 1; i >= 0; i--) ctx.lineTo(...at(-1, half[i], spine[i]));
  ctx.closePath();
  ctx.fill();

  // pelvic fins and disc
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(...at(side, 6, 250));
    ctx.lineTo(...at(side, 48, 266));
    bez(side, 60, 285, 56, 306, 32, 309);
    bez(side, 20, 310, 12, 304, 8, 296);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(...at(1, 0, 50));
  for (const side of [1, -1]) {
    // the second side is traced back from the rear to the nose
    if (side > 0) {
      bez(side, 12, 50, 20, 62, 34, 72);
      bez(side, 70, 92, 112, 114, 140, 142);
      bez(side, 158, 162, 163, 186, 150, 205);
      bez(side, 124, 244, 88, 272, 48, 282);
      bez(side, 30, 286, 12, 286, 0, 286);
    } else {
      bez(side, 12, 286, 30, 286, 48, 282);
      bez(side, 88, 272, 124, 244, 150, 205);
      bez(side, 163, 186, 158, 162, 140, 142);
      bez(side, 112, 114, 70, 92, 34, 72);
      bez(side, 20, 62, 12, 50, 0, 50);
    }
  }
  ctx.fill();

  for (const side of [-1, 1]) {
    ctx.fillStyle = margin;
    ctx.beginPath();
    ctx.moveTo(...at(side, 62, 89));
    bez(side, 92, 105, 120, 122, 140, 142);
    bez(side, 158, 162, 163, 186, 150, 205);
    bez(side, 124, 244, 88, 272, 48, 282);
    bez(side, 88, 248, 114, 212, 115, 176);
    bez(side, 116, 136, 94, 106, 62, 89);
    ctx.fill();

    ctx.strokeStyle = crease;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(...at(side, 29, 108));
    bez(side, 44, 128, 42, 170, 27, 214);
    ctx.moveTo(...at(side, 10, 276));
    bez(side, 12, 288, 11, 300, 8, 308);
    ctx.stroke();

    ctx.fillStyle = '#C9B49C';
    ctx.beginPath();
    ctx.ellipse(...at(side, 22, 112), 2.6, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#231F20';
    ctx.beginPath();
    ctx.arc(...at(side, 22, 112), 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A cartoon manta ray seen from below, about 150 px long and 195 px across: a pale belly in a dark outline, rounded curled head fins, swept wing tips and a long thin tail with two small bumps at its root. */
const MANTA_LOOKS = [
  { dark: '#2F4A5C', tail: '#24404F', belly: '#B9D8DE' },
  { dark: '#37405F', tail: '#2A3050', belly: '#C0CCE6' },
  { dark: '#2F3E5C', tail: '#24304A', belly: '#B7D1E8' },
];

function manta(ctx: CanvasRenderingContext2D, c: Creature) {
  const flap = Math.sin(c.phase * 1.8 + c.tint * 6);
  const look = MANTA_LOOKS[Math.floor(c.tint * 3) % 3];
  const dark = look.dark;
  ctx.lineCap = 'round';
  ctx.strokeStyle = look.tail;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-56, 0);
  ctx.quadraticCurveTo(-96, 12 * flap, -150, 9 * flap);
  ctx.stroke();

  ctx.fillStyle = dark;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(-49, dir * 5.5);
    ctx.rotate(-dir * (0.45 + flap * 0.08));
    ctx.beginPath();
    ctx.ellipse(-6, 0, 9, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const half = (dir: 1 | -1) => {
    ctx.moveTo(-58, 0);
    const tipX = -34 - flap * 6;
    const tipY = dir * (100 + flap * 10);
    ctx.quadraticCurveTo(-18, dir * 34, tipX + 3, tipY - dir * 15);
    ctx.quadraticCurveTo(tipX, tipY, tipX + 13, tipY - dir * 7);
    ctx.quadraticCurveTo(26, dir * 66, 56, dir * 34);
    ctx.quadraticCurveTo(61, dir * 28, 62, dir * 16);
    ctx.quadraticCurveTo(58, dir * 8, 56, 0);
    ctx.closePath();
  };
  ctx.beginPath();
  half(-1);
  half(1);
  ctx.fill();

  for (const dir of [-1, 1]) {
    const steps = 18;
    const at = (t: number) => {
      const u = 1 - t;
      return [u * u * 58 + 2 * u * t * 82 + t * t * 98, dir * (u * u * 26 + 2 * u * t * 40 + t * t * 24)];
    };
    const width = (t: number) => 5 - 2 * t;
    const left: number[][] = [];
    const right: number[][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const [x, y] = at(t);
      const [nx, ny] = at(Math.min(1, t + 0.01));
      const [px, py] = at(Math.max(0, t - 0.01));
      const len = Math.hypot(nx - px, ny - py) || 1;
      const ox = (-(ny - py) / len) * width(t);
      const oy = ((nx - px) / len) * width(t);
      left.push([x + ox, y + oy]);
      right.push([x - ox, y - oy]);
    }
    const [tx, ty] = at(1);
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (const [x, y] of left) ctx.lineTo(x, y);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx, ty, width(1), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  half(-1);
  half(1);
  ctx.clip();
  ctx.fillStyle = look.belly;
  ctx.beginPath();
  ctx.moveTo(58, -22);
  ctx.quadraticCurveTo(53, 0, 58, 22);
  ctx.quadraticCurveTo(34, 42, 6, 38);
  ctx.quadraticCurveTo(-24, 22, -50, 0);
  ctx.quadraticCurveTo(-24, -22, 6, -38);
  ctx.quadraticCurveTo(34, -42, 58, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(225,238,248,0.7)';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(18, dir * 11, 20, 3.2, dir * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60,85,120,0.5)';
  ctx.lineWidth = 1.3;
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(38 - i * 6, dir * (19 + i * 2));
      ctx.lineTo(30 - i * 6, dir * (26 + i * 2));
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.fillStyle = '#14192A';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(60, dir * 27, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The Crimson Sea leviathan: a huge ridged worm whose body follows the path of its head, with a gaping mouth ringed in fine teeth
 * and pale root-like tendrils streaming from its neck.
 */
function leviathan(ctx: CanvasRenderingContext2D, c: Creature, part: LeviathanPart) {
  const t = c.phase;
  const { n, at, radius } = leviathanSpine(c);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (part !== 'front') {
    for (let k = n - 1; k >= 3; k--) {
      const p = at(k);
      const r = radius(k);
      ctx.fillStyle = k % 4 < 2 ? '#5D626C' : '#484C55';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (k % 2 === 0) {
        ctx.strokeStyle = 'rgba(15,16,20,0.45)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x + p.nx * r, p.y + p.ny * r);
        ctx.lineTo(p.x - p.nx * r, p.y - p.ny * r);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(190,196,206,0.12)';
      ctx.beginPath();
      ctx.arc(p.x - p.nx * r * 0.35, p.y - p.ny * r * 0.35, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(236,236,226,0.8)';
    for (let j = 6; j < 40; j += 3) {
      if (j >= n) break;
      const p = at(j);
      const side = j % 2 ? 1 : -1;
      const len = (110 + ((j * 53) % 120)) * MS;
      const sx = p.x + p.nx * side * radius(j) * 0.8;
      const sy = p.y + p.ny * side * radius(j) * 0.8;
      const sway = Math.sin(t * 1.4 + j) * 22;
      const ex = sx + p.nx * side * len * 0.8 + sway;
      const ey = sy + p.ny * side * len * 0.8 + len * 0.7;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + p.nx * side * len * 0.7, sy + len * 0.2, ex, ey);
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo((sx + ex) / 2, (sy + ey) / 2);
      ctx.quadraticCurveTo(ex + 20 * side, ey - 10, ex + side * 50 + sway, ey + 50);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.rotate(c.angle);
  if (Math.cos(c.angle) < 0) ctx.scale(1, -1);
  ctx.scale(MS, MS);
  const open = (0.85 + 0.15 * Math.sin(t * 3)) * (1 - (c.bite ?? 0));
  const up = { x0: 6, y0: -4, cx: 80, cy: -92 * open, x1: 142, y1: -66 * open };
  const down = { x0: 6, y0: 4, cx: 80, cy: 92 * open, x1: 142, y1: 66 * open };
  const mouth = () => {
    ctx.moveTo(up.x0, up.y0);
    ctx.quadraticCurveTo(up.cx, up.cy, up.x1, up.y1);
    ctx.quadraticCurveTo(168, 0, down.x1, down.y1);
    ctx.quadraticCurveTo(down.cx, down.cy, down.x0, down.y0);
    ctx.closePath();
  };
  if (part !== 'front') {
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    mouth();
    ctx.fill();
  }
  if (part === 'back') {
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-8, 0, 104, 84, 0, 0, Math.PI * 2);
  mouth();
  ctx.clip('evenodd');
  ctx.fillStyle = '#656B76';
  ctx.fillRect(-120, -90, 240, 180);
  ctx.fillStyle = 'rgba(190,196,206,0.14)';
  ctx.beginPath();
  ctx.ellipse(-20, -30, 70, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#8A909B';
  ctx.lineWidth = 10;
  for (const jaw of [up, down]) {
    ctx.beginPath();
    ctx.moveTo(jaw.x0, jaw.y0);
    ctx.quadraticCurveTo(jaw.cx, jaw.cy, jaw.x1, jaw.y1);
    ctx.stroke();
  }
  for (const [jaw, dir] of [[up, 1], [down, -1]] as const) {
    for (let i = 1; i < 22; i++) {
      const u = i / 22;
      const x = (1 - u) ** 2 * jaw.x0 + 2 * (1 - u) * u * jaw.cx + u * u * jaw.x1;
      const y = (1 - u) ** 2 * jaw.y0 + 2 * (1 - u) * u * jaw.cy + u * u * jaw.y1;
      const len = 14 + ((i * 37) % 24);
      ctx.strokeStyle = 'rgba(224,224,212,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8 * (1 - u), y + dir * len * 0.9);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,204,196,0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 10, y - dir * (22 + ((i * 29) % 36)) + Math.sin(t * 2 + i) * 5);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#B8BDB8';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(34, side * 62, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A bigfin squid hovering head-up: a small mantle with two big rounded fins, and ten very long thin arms that bend out at an elbow and hang far below. */
function bigfin(ctx: CanvasRenderingContext2D, c: Creature) {
  const t = c.phase;
  const flap = Math.sin(t * 1.1 + c.tint * 6);
  const skin = '#8C5A66';
  const fins = '#B98893';
  const arm = '#D9B5BB';

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  /** Ten arms fan out from the neck over the width of the cap and then hang straight down; the two in the middle are much longer. */
  const ARMS = [
    { xe: -34, len: 700 },
    { xe: -26, len: 640 },
    { xe: -18, len: 760 },
    { xe: -10, len: 680 },
    { xe: -3, len: 940 },
    { xe: 3, len: 920 },
    { xe: 10, len: 720 },
    { xe: 18, len: 780 },
    { xe: 26, len: 640 },
    { xe: 34, len: 700 },
  ];
  ARMS.forEach((a, i) => {
    const long = a.len > 900;
    ctx.strokeStyle = arm;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = long ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(a.xe * 0.3, 14);
    ctx.lineTo(a.xe, 22);
    const steps = 40;
    for (let j = 1; j <= steps; j++) {
      const u = j / steps;
      const wave = Math.sin(t * 0.7 - u * 7 + i * 1.3) * 14 * u * u;
      ctx.lineTo(a.xe + wave, 22 + a.len * u);
    }
    ctx.stroke();
    ctx.fillStyle = '#F3E2E4';
    ctx.globalAlpha = 0.4;
    for (let j = 14; j <= steps; j += 2) {
      const u = j / steps;
      const wave = Math.sin(t * 0.7 - u * 7 + i * 1.3) * 14 * u * u;
      ctx.beginPath();
      ctx.arc(a.xe + wave, 22 + a.len * u, long ? 1.1 : 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, -10, 11, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 10, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(-3, -16, 3, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  const top = -46 - 40 * (1 - 0.1 * flap);
  const mid = (top - 8) / 2;
  const corners = [[0, top], [46 * (1 + 0.14 * flap), mid], [0, -8], [-46 * (1 + 0.14 * flap), mid]];
  ctx.fillStyle = fins;
  ctx.beginPath();
  corners.forEach(([x, y], k) => {
    const [px, py] = corners[(k + 3) % 4];
    const [nx, ny] = corners[(k + 1) % 4];
    const back = 18 / Math.hypot(px - x, py - y);
    const fwd = 18 / Math.hypot(nx - x, ny - y);
    const entry = [x + (px - x) * back, y + (py - y) * back];
    const exit = [x + (nx - x) * fwd, y + (ny - y) * fwd];
    if (k === 0) ctx.moveTo(entry[0], entry[1]);
    else ctx.lineTo(entry[0], entry[1]);
    ctx.quadraticCurveTo(x, y, exit[0], exit[1]);
  });
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,35,45,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,35,45,0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, top + 14);
  ctx.lineTo(0, -22);
  ctx.stroke();
  ctx.fillStyle = '#1B1420';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 7, 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}


/** A blue whale about 1360 px long, facing right: a long slim mottled blue-grey body, a dark pleated throat, a small dorsal fin near the tail, a long flipper and twisted flukes. Shapes are the reference picture's own pixels (head at the right, 2140 px long); the rear half bends up and down like the humpback's. */
function blueWhale(ctx: CanvasRenderingContext2D, c: Creature) {
  ctx.translate(-1080, -350);
  const calf = c.kind === 'bluecalf';
  const swing = REDUCED_MOTION ? 0 : Math.sin(c.phase * 0.7 * (calf ? 1.5 : 1));
  const bend = (x: number, y: number): [number, number] => {
    const t = Math.max(0, (1000 - x) / 990);
    return [x, y + swing * 130 * t * t];
  };
  const skin = calf ? '#5D759A' : '#4D6483';
  const outline = '#1B283B';
  const smooth = (pts: [number, number][], warp = true) => {
    const q = warp ? pts.map(([x, y]) => bend(x, y)) : pts;
    const m = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.moveTo(...m(q[q.length - 1], q[0]));
    q.forEach((p, i) => ctx.quadraticCurveTo(p[0], p[1], ...m(p, q[(i + 1) % q.length])));
    ctx.closePath();
  };
  const patches = (list: number[][], warp: boolean) => {
    for (const f of list) {
      ctx.beginPath();
      for (let i = 0; i < f.length; i += 2) {
        const [x, y] = warp ? bend(f[i], f[i + 1]) : [f[i], f[i + 1]];
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  };
  ctx.lineJoin = 'round';
  const body = () => {
    ctx.beginPath();
    smooth(BLUE_BODY);
  };
  ctx.save();
  ctx.translate(1400, 385);
  ctx.rotate((REDUCED_MOTION ? 0 : Math.sin(c.phase * 0.5)) * 0.05);
  ctx.translate(-1400, -385);
  ctx.beginPath();
  smooth(BLUE_FLIPPER, false);
  ctx.restore();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = skin;
  body();
  ctx.fill();

  ctx.save();
  body();
  ctx.clip();
  const back = ctx.createLinearGradient(0, 140, 0, 480);
  back.addColorStop(0, 'rgba(14,26,44,0.35)');
  back.addColorStop(0.45, 'rgba(14,26,44,0)');
  back.addColorStop(1, 'rgba(14,26,44,0.3)');
  ctx.fillStyle = back;
  ctx.fillRect(0, 100, 2200, 480);
  const speck = calf ? 0.11 : 0.26;
  ctx.fillStyle = `rgba(142,164,194,${speck})`;
  ctx.strokeStyle = `rgba(142,164,194,${speck})`;
  ctx.lineWidth = 1.2;
  patches(BLUE_MOTTLE, true);

  const throat = ctx.createLinearGradient(0, 360, 0, 540);
  throat.addColorStop(0, calf ? '#546C8D' : '#3A4D66');
  throat.addColorStop(1, calf ? '#40566F' : '#2A394E');
  ctx.fillStyle = throat;
  ctx.beginPath();
  smooth([...BLUE_THROAT_TOP, [2200, 620], [1100, 620]], false);
  ctx.fill();
  const lastTop = BLUE_THROAT_TOP.length;
  for (let i = 1; i <= 24; i++) {
    const t = Math.pow(i / 25, 0.8);
    ctx.strokeStyle = i % 2 ? 'rgba(12,22,36,0.4)' : 'rgba(150,172,200,0.2)';
    ctx.lineWidth = i % 2 ? 2.4 : 1.8;
    ctx.beginPath();
    for (let x = 1110; x <= 2140; x += 30) {
      const top = lerpAt(BLUE_THROAT_TOP, x);
      const y = top + (lerpAt(BLUE_BOTTOM, x) - top) * t;
      if (x === 1110) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  void lastTop;
  ctx.restore();

  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  body();
  ctx.stroke();

  ctx.lineCap = 'round';
  /** The mouth line keeps its zigzag, but each corner is rounded off. */
  const mouthLine = (pts: [number, number][]) => {
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    ctx.lineTo(...pts[pts.length - 1]);
    ctx.stroke();
  };
  ctx.strokeStyle = 'rgba(8,16,28,0.8)';
  ctx.lineWidth = 4;
  mouthLine(BLUE_THROAT_TOP.slice(5));
  ctx.strokeStyle = 'rgba(180,198,222,0.35)';
  mouthLine(BLUE_THROAT_TOP.slice(6).map(([x, y]): [number, number] => [x, y - 7]));

  const sway = REDUCED_MOTION ? 0 : Math.sin(c.phase * 0.5);
  ctx.save();
  ctx.translate(1400, 385);
  ctx.rotate(sway * 0.05);
  ctx.translate(-1400, -385);
  ctx.fillStyle = calf ? '#657DA1' : '#566D8C';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  smooth(BLUE_FLIPPER, false);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = `rgba(150,172,200,${speck})`;
  ctx.strokeStyle = `rgba(150,172,200,${speck})`;
  ctx.lineWidth = 1.2;
  patches(BLUE_FLIPPER_MOTTLE, false);
  ctx.restore();
  ctx.restore();

  ctx.strokeStyle = 'rgba(8,16,28,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(1660, 362, 14, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.fillStyle = '#0E1724';
  ctx.beginPath();
  ctx.arc(1660, 362, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#C9D6E6';
  ctx.beginPath();
  ctx.arc(1662, 360, 2, 0, Math.PI * 2);
  ctx.fill();
}

const HUMP_BEND = 1000;
const HUMP_SWING = 105;
const HUMP_THROAT_BOTTOM: [number, number][] = [[40, 372], [90, 408], [150, 412], [210, 431], [270, 464], [330, 491], [390, 505], [450, 514], [520, 522]];
const HUMP_SNOUT_TOP: [number, number][] = [[60, 291], [90, 283], [120, 275], [150, 265], [180, 256], [210, 257], [240, 251], [270, 243], [300, 234]];
const HUMP_BELLY_SPOTS: [number, number, number][] = [[767, 488, 6], [846, 488, 6], [891, 471, 4], [918, 462, 2.5], [940, 474, 3.5], [1021, 444, 4.5], [808, 497, 4]];
const HUMP_FLIPPER_SPOTS: [number, number, number][] = [[735, 581, 6], [780, 556, 4.5], [822, 599, 5], [845, 620, 5], [875, 574, 3.5], [800, 622, 3.5]];

function lerpAt(pts: [number, number][], x: number) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
  }
  return pts[pts.length - 1][1];
}

/** A humpback whale facing right, about 690 px long at HUMPBACK_SCALE: a muted dark blue body, a pale pleated throat and belly, a knobbed snout, long scalloped flippers and broad flukes. Shapes are the reference picture's own pixels (head at the left, 1720 px long), mirrored by the caller; the rear half bends up and down so the flukes beat. */
function humpback(ctx: CanvasRenderingContext2D, c: Creature) {
  ctx.translate(-880, -400);
  const swing = REDUCED_MOTION ? 0 : Math.sin(c.phase * 1.1 * (c.kind === 'humpbackcalf' ? 1.5 : 1));
  const bend = (x: number, y: number): [number, number] => {
    const t = Math.max(0, (x - HUMP_BEND) / (1760 - HUMP_BEND));
    return [x, y + swing * HUMP_SWING * t * t];
  };
  const skin = c.kind === 'humpbackcalf' ? '#3C5C82' : '#2C4766';
  const belly = '#B2C4D6';
  const outline = '#122238';
  const smooth = (pts: [number, number][], warp = true) => {
    const q = warp ? pts.map(([x, y]) => bend(x, y)) : pts;
    const m = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.moveTo(...m(q[q.length - 1], q[0]));
    q.forEach((p, i) => ctx.quadraticCurveTo(p[0], p[1], ...m(p, q[(i + 1) % q.length])));
    ctx.closePath();
  };
  const dots = (list: [number, number, number][], fill: string) => {
    ctx.fillStyle = fill;
    for (const [x, y, r] of list) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.2, r, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const flipper = (hinge: [number, number], angle: number, draw: () => void) => {
    ctx.save();
    ctx.translate(hinge[0], hinge[1]);
    ctx.rotate(angle);
    ctx.translate(-hinge[0], -hinge[1]);
    draw();
    ctx.restore();
  };
  const sway = REDUCED_MOTION ? 0 : Math.sin(c.phase * 0.5);
  ctx.lineJoin = 'round';

  flipper([700, 500], -sway * 0.05, () => {
    ctx.fillStyle = '#9AB0C6';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    smooth(HUMPBACK_FAR_FLIPPER, false);
    ctx.fill();
    ctx.save();
    ctx.clip();
    dots(HUMP_FLIPPER_SPOTS, 'rgba(22,40,66,0.85)');
    ctx.restore();
    ctx.beginPath();
    smooth(HUMPBACK_FAR_FLIPPER, false);
    ctx.stroke();
  });

  const body = () => {
    ctx.beginPath();
    smooth(HUMPBACK_BODY);
  };
  flipper([560, 430], sway * 0.06, () => {
    ctx.beginPath();
    smooth(HUMPBACK_NEAR_RIM, false);
  });
  ctx.strokeStyle = outline;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = skin;
  body();
  ctx.fill();

  ctx.save();
  body();
  ctx.clip();
  const back = ctx.createLinearGradient(0, 130, 0, 340);
  back.addColorStop(0, 'rgba(10,22,40,0.6)');
  back.addColorStop(1, 'rgba(10,22,40,0)');
  ctx.fillStyle = back;
  ctx.fillRect(0, 100, 1800, 260);
  ctx.fillStyle = 'rgba(58,90,126,0.55)';
  ctx.beginPath();
  smooth([[430, 285], [620, 238], [820, 232], [1050, 240], [1250, 268], [1420, 312], [1260, 336], [1020, 342], [800, 362], [600, 340], [470, 320]]);
  ctx.fill();
  const lower = ctx.createLinearGradient(0, 340, 0, 440);
  lower.addColorStop(0, 'rgba(8,18,34,0)');
  lower.addColorStop(1, 'rgba(8,18,34,0.4)');
  ctx.fillStyle = lower;
  ctx.fillRect(0, 340, 1800, 400);

  ctx.fillStyle = belly;
  ctx.beginPath();
  smooth([...HUMPBACK_WHITE_TOP, [1440, 600], [30, 600]]);
  ctx.fill();
  const shadeBelly = ctx.createLinearGradient(0, 420, 0, 530);
  shadeBelly.addColorStop(0, 'rgba(60,88,125,0)');
  shadeBelly.addColorStop(1, 'rgba(60,88,125,0.35)');
  ctx.fillStyle = shadeBelly;
  ctx.fillRect(500, 420, 940, 120);

  const throat = HUMPBACK_WHITE_TOP.slice(0, 7);
  ctx.strokeStyle = 'rgba(70,98,135,0.6)';
  ctx.lineWidth = 2.6;
  for (let i = 1; i <= 6; i++) {
    ctx.beginPath();
    for (let x = 50; x <= 520; x += 30) {
      const top = lerpAt(throat, x);
      const y = top + ((lerpAt(HUMP_THROAT_BOTTOM, x) - top) * i) / 7;
      if (x === 50) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  dots(HUMP_BELLY_SPOTS, 'rgba(20,36,62,0.8)');
  ctx.restore();

  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  body();
  ctx.stroke();

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(6,16,32,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  throat.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();

  for (let i = 0; i < 10; i++) {
    const x = 78 + i * 22;
    ctx.fillStyle = '#34527A';
    ctx.strokeStyle = 'rgba(8,20,38,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, lerpAt(HUMP_SNOUT_TOP, x) + 11 + (i % 2) * 14, 5.5 - (i % 2) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  flipper([560, 430], sway * 0.06, () => {
    ctx.fillStyle = '#8FA8C2';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    smooth(HUMPBACK_NEAR_RIM, false);
    ctx.fill();
    ctx.fillStyle = '#27425F';
    ctx.beginPath();
    smooth(HUMPBACK_NEAR_FLIPPER, false);
    ctx.fill();
  });

  ctx.strokeStyle = 'rgba(6,16,32,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(457, 358, 17, Math.PI * 1.08, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,160,200,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(457, 358, 15, Math.PI * 0.2, Math.PI * 0.85);
  ctx.stroke();
  ctx.fillStyle = '#0B1626';
  ctx.beginPath();
  ctx.arc(457, 358, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E6EEF6';
  ctx.beginPath();
  ctx.arc(460, 355, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

/** A sea turtle about 90 px long, facing right, seen from above and slightly to the side. Points are traced in px from a reference image. */
function turtle(ctx: CanvasRenderingContext2D, c: Creature) {
  const stroke = Math.sin(c.phase * 1.6 + c.tint * 6);
  const i = Math.floor(c.tint * 3) % 3;
  const skin = ['#A8BF9D', '#B3C08F', '#A0C0B0'][i];
  const skinDark = ['#6A8F6E', '#72905A', '#5E9082'][i];
  const shell = ['#5E8566', '#6B8A55', '#52877A'][i];
  const rim = ['#3F5F46', '#475F38', '#38605A'][i];
  const seam = '#B9CBA0';

  ctx.save();
  ctx.scale(0.2, 0.2);
  ctx.translate(-260, -215);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const smooth = (pts: number[][]) => {
    const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.beginPath();
    ctx.moveTo(...(mid(pts[pts.length - 1], pts[0]) as [number, number]));
    pts.forEach((q, k) => {
      const m = mid(q, pts[(k + 1) % pts.length]);
      ctx.quadraticCurveTo(q[0], q[1], m[0], m[1]);
    });
    ctx.closePath();
  };
  const part = (pivot: [number, number], rot: number, color: string, pts: number[][], spots: number[][]) => {
    ctx.save();
    ctx.translate(pivot[0], pivot[1]);
    ctx.rotate(rot);
    ctx.translate(-pivot[0], -pivot[1]);
    ctx.fillStyle = color;
    smooth(pts);
    ctx.fill();
    ctx.fillStyle = 'rgba(70,100,80,0.28)';
    for (const [x, y, rx, ry, a] of spots) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  ctx.save();
  ctx.translate(0, 30);
  part([335, 135], -stroke * 0.18, skin, [[355, 132], [368, 105], [340, 80], [290, 64], [240, 66], [212, 86], [238, 102], [282, 120], [315, 132]], [[270, 78, 18, 7, 0.1], [320, 98, 12, 6, 0.5], [240, 90, 8, 4, 0]]);
  ctx.restore();
  part([140, 250], stroke * 0.1, skinDark, [[150, 232], [105, 215], [68, 238], [62, 266], [108, 262], [140, 262]], [[95, 240, 12, 5, 0.3]]);
  part([150, 290], -stroke * 0.1, skin, [[165, 285], [120, 292], [86, 322], [66, 340], [82, 346], [122, 332], [160, 308]], [[110, 320, 10, 4, -0.6]]);
  ctx.save();
  ctx.translate(0, -30);
  part([375, 280], stroke * 0.18, skin, [[372, 262], [388, 295], [372, 345], [320, 385], [262, 412], [246, 392], [282, 352], [330, 305], [350, 272]], [[330, 360, 14, 6, -0.7], [365, 320, 7, 12, 0.2], [290, 395, 10, 4, -0.5]]);
  ctx.restore();

  part([135, 278], stroke * 0.15, skin, [[140, 270], [108, 276], [90, 284], [108, 290], [142, 288]], []);

  ctx.fillStyle = skin;
  smooth([[368, 158], [392, 156], [420, 150], [440, 156], [440, 196], [418, 206], [392, 208], [368, 204]]);
  ctx.fill();
  ctx.fillStyle = 'rgba(70,100,80,0.22)';
  ctx.beginPath();
  ctx.ellipse(410, 196, 28, 8, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin;
  smooth([[392, 168], [412, 150], [442, 142], [480, 146], [506, 168], [512, 190], [494, 205], [450, 208], [410, 196], [392, 186]]);
  ctx.fill();
  ctx.fillStyle = 'rgba(70,100,80,0.28)';
  ctx.beginPath();
  ctx.ellipse(430, 156, 16, 6, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E3DCA8';
  smooth([[395, 196], [450, 206], [494, 205], [500, 200], [450, 200], [405, 190]]);
  ctx.fill();
  ctx.fillStyle = 'rgba(70,100,80,0.3)';
  ctx.beginPath();
  ctx.ellipse(468, 170, 19, 7, -0.1, 0, Math.PI * 2);
  ctx.ellipse(467, 191, 16, 5, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B2238';
  ctx.beginPath();
  ctx.moveTo(453, 183);
  ctx.quadraticCurveTo(468, 167, 484, 179);
  ctx.quadraticCurveTo(468, 192, 453, 183);
  ctx.fill();
  ctx.strokeStyle = 'rgba(55,85,65,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(453, 183);
  ctx.quadraticCurveTo(468, 167, 484, 179);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(473, 176, 2.6, 0, Math.PI * 2);
  ctx.fill();

  const outline = [[120, 268], [150, 215], [195, 160], [250, 133], [310, 125], [388, 150], [403, 160], [394, 176], [388, 196], [388, 218], [380, 245], [350, 280], [300, 303], [240, 312], [180, 303], [140, 288]];
  ctx.fillStyle = rim;
  smooth(outline);
  ctx.fill();
  ctx.save();
  ctx.translate(262, 205);
  ctx.scale(0.93, 0.93);
  ctx.translate(-262, -205);
  ctx.fillStyle = shell;
  smooth(outline);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = seam;
  ctx.fillRect(100, 110, 320, 220);
  ctx.translate(262, 205);
  ctx.scale(0.9, 0.9);
  ctx.translate(-262, -205);
  smooth(outline);
  ctx.clip();
  ctx.translate(262, 205);
  ctx.scale(1 / 0.9, 1 / 0.9);
  ctx.translate(-262, -205);
  ctx.strokeStyle = shell;
  ctx.lineWidth = 6;
  [
    [[105, 110], [214, 110], [219, 224], [105, 218]],
    [[105, 218], [219, 224], [224, 325], [105, 325]],
    [[214, 110], [310, 110], [306, 188], [218, 192]],
    [[218, 192], [306, 188], [304, 246], [221, 250]],
    [[221, 250], [304, 246], [300, 325], [224, 325]],
    [[310, 110], [420, 110], [420, 222], [305, 210]],
    [[305, 210], [420, 222], [420, 325], [300, 325]],
  ].forEach((plate, k) => {
    const cx = plate.reduce((t, q) => t + q[0], 0) / plate.length;
    const cy = plate.reduce((t, q) => t + q[1], 0) / plate.length;
    ctx.beginPath();
    plate.forEach(([x, y], j) => {
      const d = Math.hypot(x - cx, y - cy);
      const px = cx + ((x - cx) * (d - 8)) / d;
      const py = cy + ((y - cy) * (d - 8)) / d;
      if (j) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = shell;
    ctx.fill();
    ctx.stroke();
    if (k % 2) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fill();
    }
  });
  ctx.restore();
  ctx.restore();
}

function fish(ctx: CanvasRenderingContext2D, c: Creature) {
  const color = FISH[Math.floor(c.tint * FISH.length)];
  swimTail(ctx, [-9, 0], c.phase, tailSwing(c, 12, FISH_FULL_SPEED), [[1, -1.5], [-3, -5], [-8, -8], [-5.5, 0], [-8, 8], [-3, 5], [1, 1.5]], color, (p) => {
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  });
  const shade = 'rgba(0,0,0,0.18)';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(4, -6.5);
  ctx.quadraticCurveTo(2, -12, -3, -12.5);
  ctx.quadraticCurveTo(-3.5, -9, -6, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-3, 6.5);
  ctx.quadraticCurveTo(-3, 10.5, -8, 11.5);
  ctx.quadraticCurveTo(-7.5, 8, -8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(14, 0.5);
  ctx.bezierCurveTo(11, -5, 5, -8.5, -1, -8);
  ctx.bezierCurveTo(-5, -7.5, -8, -3, -9.5, -1.5);
  ctx.lineTo(-9.5, 1.5);
  ctx.bezierCurveTo(-8, 3, -5, 7.5, -1, 8);
  ctx.bezierCurveTo(5, 8.5, 11, 5, 14, 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(14, 0.5);
  ctx.bezierCurveTo(11, 5, 5, 8.5, -1, 8);
  ctx.bezierCurveTo(-5, 7.5, -8, 3, -9.5, 1.5);
  ctx.lineTo(-9.5, 0.5);
  ctx.bezierCurveTo(-3, 1.5, 6, 1.5, 14, 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(6, -6.5);
  ctx.quadraticCurveTo(3.5, 0, 6, 6);
  ctx.stroke();
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(1, 1.5);
  ctx.quadraticCurveTo(2.5, -1.5, -2.5, -0.5);
  ctx.quadraticCurveTo(-4, 1.5, -1.5, 4);
  ctx.quadraticCurveTo(0.5, 4, 1, 1.5);
  ctx.fill();
  ctx.fillStyle = '#FFF6E0';
  ctx.beginPath();
  ctx.arc(9, -1.5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1B2238';
  ctx.beginPath();
  ctx.arc(9, -1.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Viperfish colors as [body, back, scale lines]: a slate teal and a deep blue. */
const VIPER_SHADES = [['#3F6468', '#2C474E', '#2A454B'], ['#24438C', '#172C63', '#142A5E']];
const VIPER_FIN = '#AEBFC4';
const VIPER_GLOW = '#9FF2E6';
/** The body from neck to tail as [x, resting y, half height], in drawing units facing +x. */
const VIPER_SPINE: [number, number, number][] = [[62, -2, 19], [40, -1, 18], [18, 3, 15], [-6, 10, 12], [-30, 15, 10], [-54, 13, 8], [-76, 6, 6], [-96, 0, 4]];
const VIPER_TAIL: [number, number][] = [[3, -4], [-12, -8], [-36, -20], [-27, 0], [-34, 18], [-12, 8], [3, 4]];

function viperfish(ctx: CanvasRenderingContext2D, c: Creature) {
  const k = viperfishScale(c.tint);
  ctx.scale(k, k);
  const [body, back, scales] = VIPER_SHADES[shadeOf(c.tint, SHADE_COUNT.viperfish)];
  const wave = (d: number) => (REDUCED_MOTION || c.state === 'dead' ? 0 : Math.sin(c.phase * 5 - d * 3.6) * 6 * d);
  const spine = VIPER_SPINE.map(([x, y, h], i) => ({ x, y: y + wave(i / (VIPER_SPINE.length - 1)), h }));
  const tail = spine[spine.length - 1];
  const poly = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const fin = (pts: [number, number][], rays: [number, number, number, number][]) => {
    ctx.fillStyle = VIPER_FIN;
    poly(pts);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,60,70,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of rays) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  };

  swimTail(ctx, [tail.x, tail.y], c.phase, tailSwing(c, 8, 40), VIPER_TAIL, VIPER_FIN, poly);

  // dorsal fin, with its first ray drawn out into a long lure
  const top = (i: number) => spine[i].y - spine[i].h;
  fin([[44, top(1) + 3], [38, -38], [22, -30], [14, top(2) + 2]], [[40, top(1) + 2, 38, -36], [32, top(1) + 3, 30, -33], [24, top(2), 22, -29]]);
  const sway = wave(1) * 0.6;
  const tip = { x: -62, y: -50 + sway };
  ctx.strokeStyle = VIPER_FIN;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, top(1) + 2);
  ctx.bezierCurveTo(36, -52, -12, -62 + sway, tip.x, tip.y);
  ctx.stroke();

  // belly and rear fins
  const low = (i: number) => spine[i].y + spine[i].h;
  fin([[22, low(2) - 3], [-2, low(2) + 22], [8, low(3) - 3]], [[18, low(2) - 3, 1, low(2) + 18], [13, low(2) - 2, 3, low(2) + 14]]);
  fin([[-50, low(5) - 2], [-78, low(5) + 13], [-76, low(6) - 2]], [[-56, low(5) - 2, -74, low(5) + 10]]);
  fin([[-56, spine[5].y - spine[5].h + 2], [-74, spine[5].y - 18], [-78, top(6) + 2]], [[-62, top(5) + 1, -73, spine[5].y - 15]]);

  const edge = (sign: number) => spine.map((p): [number, number] => [p.x, p.y + sign * p.h]);
  /** Carries the current path through the points as one smooth curve. */
  const curve = (pts: [number, number][]) => {
    ctx.lineTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    ctx.lineTo(...pts[pts.length - 1]);
  };
  const outline = () => {
    ctx.beginPath();
    curve(edge(-1));
    curve(edge(1).reverse());
    ctx.closePath();
  };
  ctx.fillStyle = body;
  outline();
  ctx.fill();

  ctx.save();
  outline();
  ctx.clip();
  ctx.fillStyle = back;
  ctx.beginPath();
  curve(edge(-1));
  curve(spine.map((p): [number, number] => [p.x, p.y - p.h * 0.3]).reverse());
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = scales;
  ctx.lineWidth = 1.3;
  for (let i = 0; i < spine.length - 1; i++) {
    const a = spine[i];
    const b = spine[i + 1];
    for (let j = 0; j < 3; j++) {
      const f = j / 3;
      const x = a.x + (b.x - a.x) * f;
      const y = a.y + (b.y - a.y) * f;
      const h = a.h + (b.h - a.h) * f;
      for (let r = -1; r <= 1; r++) {
        ctx.beginPath();
        ctx.arc(x, y + r * h * 0.55 + (j % 2) * 2, 4.5, Math.PI * 0.55, Math.PI * 1.45);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  ctx.fillStyle = VIPER_GLOW;
  for (let i = 1; i < spine.length - 1; i++) {
    const p = spine[i];
    ctx.beginPath();
    ctx.arc(p.x, p.y + p.h * 0.6, 1.7, 0, Math.PI * 2);
    ctx.arc((p.x + spine[i + 1].x) / 2, (p.y + p.h * 0.6 + spine[i + 1].y + spine[i + 1].h * 0.6) / 2, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // skull and upper jaw
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(56, -20);
  ctx.bezierCurveTo(74, -28, 96, -24, 112, -8);
  ctx.quadraticCurveTo(116, -2, 108, -1);
  ctx.quadraticCurveTo(90, -1, 74, 4);
  ctx.lineTo(66, 15);
  ctx.quadraticCurveTo(52, 6, 56, -20);
  ctx.fill();
  // lower jaw, jutting past the upper one
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.moveTo(62, 3);
  ctx.quadraticCurveTo(76, 12, 94, 16);
  ctx.quadraticCurveTo(108, 18, 116, 14);
  ctx.quadraticCurveTo(112, 27, 94, 27);
  ctx.quadraticCurveTo(72, 25, 56, 15);
  ctx.closePath();
  ctx.fill();

  // needle fangs as [base x, base y, tip x, tip y]
  ctx.fillStyle = '#F4F7F2';
  for (const [x0, y0, x1, y1] of [[110, -3, 108, 12], [101, -2, 100, 11], [93, -1, 93, 7], [85, 0, 85, 6], [112, 16, 106, -13], [102, 17, 98, -1], [94, 16, 91, 3], [86, 15, 85, 6], [79, 13, 79, 6]]) {
    poly([[x0 - 2.4, y0], [x1, y1], [x0 + 2.4, y0]]);
    ctx.fill();
  }

  // gill line and eye
  ctx.strokeStyle = scales;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, -17);
  ctx.quadraticCurveTo(48, -2, 58, 13);
  ctx.stroke();
  ctx.fillStyle = '#F1F4E8';
  ctx.beginPath();
  ctx.arc(84, -12, 7, 0, Math.PI * 2);
  ctx.fill();

  // side fin
  ctx.save();
  ctx.translate(48, 10);
  ctx.rotate(REDUCED_MOTION ? 0 : Math.sin(c.phase * 4) * 0.12);
  fin([[0, 0], [-24, 8], [-18, 19], [-6, 8]], [[-2, 1, -20, 10], [-3, 3, -17, 16]]);
  ctx.restore();
}

/** Blue tang shapes are in the reference image's own pixels: the fish spans about x 184..796 around (490, 490), facing +x. */
const TANG_DARK = '#4A4645';
/** Body blues as [body, belly fin]: the reference's, then a lighter and a deeper one. */
const TANG_BLUES = [['#009DD1', '#0074A8'], ['#27BDEB', '#0C94C6'], ['#0C74C4', '#075292']];
const TANG_YELLOW = '#FDCE00';
const TANG_BLACK = '#1B1819';
const TANG_HINGE: [number, number] = [316, 495];
const TANG_TAIL: [number, number][] = [[18, -26], [0, -26], [-76, -57], [-130, -69], [-135, -2], [-128, 63], [-66, 48], [0, 25], [18, 25]];
const TANG_TAIL_STRIPE: [number, number][] = [[-131, -36], [-76, -19], [-9, 4], [-71, 16], [-131, 32], [-134, -2]];
/** Dark freckles on the back as [x, y, rx, ry, tilt]. */
const TANG_SPOTS: [number, number, number, number, number][] = [[599, 390, 11.5, 5.5, 0.05], [638, 394, 19.5, 8.5, 0.3], [676, 405, 11, 5.7, 0.35], [627, 412, 11, 5.8, 0.4], [662, 417, 8.7, 3.6, 0.3]];

function blueTang(ctx: CanvasRenderingContext2D, c: Creature) {
  const k = 0.054 * reefFishScale(c.tint);
  ctx.scale(k, k);
  ctx.translate(-490, -490);

  const [blue, finBlue] = TANG_BLUES[shadeOf(c.tint, SHADE_COUNT.bluetang)];
  const swing = tailSwing(c, 11, FISH_FULL_SPEED);
  const length = 135;
  swimTail(ctx, TANG_HINGE, c.phase, swing, TANG_TAIL, TANG_DARK, (p) => {
    ctx.beginPath();
    ctx.moveTo(...p[0]);
    ctx.lineTo(...p[1]);
    ctx.quadraticCurveTo(...p[2], ...p[3]);
    ctx.quadraticCurveTo(...p[4], ...p[5]);
    ctx.quadraticCurveTo(...p[6], ...p[7]);
    ctx.lineTo(...p[8]);
    ctx.closePath();
  }, () => {
    const p = tailPoints(TANG_TAIL_STRIPE, c.phase, swing, length);
    ctx.fillStyle = TANG_YELLOW;
    ctx.beginPath();
    ctx.moveTo(...p[0]);
    ctx.quadraticCurveTo(...p[1], ...p[2]);
    ctx.quadraticCurveTo(...p[3], ...p[4]);
    ctx.quadraticCurveTo(...p[5], ...p[0]);
    ctx.fill();
  }, false);

  ctx.fillStyle = TANG_DARK;
  ctx.beginPath();
  ctx.moveTo(316, 470);
  ctx.bezierCurveTo(300, 452, 290, 440, 290, 431);
  ctx.quadraticCurveTo(290, 423, 299, 418);
  ctx.bezierCurveTo(370, 378, 470, 335, 560, 335);
  ctx.bezierCurveTo(600, 335, 632, 340, 656, 354);
  ctx.bezierCurveTo(705, 385, 735, 420, 745, 455);
  ctx.lineTo(620, 500);
  ctx.lineTo(560, 550);
  ctx.lineTo(440, 553);
  ctx.lineTo(316, 522);
  ctx.closePath();
  ctx.fill();

  // belly fin
  ctx.beginPath();
  ctx.moveTo(317, 521);
  ctx.bezierCurveTo(306, 534, 297, 545, 297, 551);
  ctx.quadraticCurveTo(297, 556, 302, 561);
  ctx.bezierCurveTo(350, 606, 410, 638, 460, 638);
  ctx.quadraticCurveTo(485, 638, 506, 632);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = finBlue;
  ctx.beginPath();
  ctx.moveTo(316, 521);
  ctx.lineTo(309, 548);
  ctx.bezierCurveTo(355, 590, 430, 625, 506, 634);
  ctx.bezierCurveTo(430, 610, 365, 570, 316, 521);
  ctx.fill();

  // face, belly and the stripe along the back, as one shape
  ctx.fillStyle = blue;
  ctx.beginPath();
  ctx.moveTo(316, 522);
  ctx.bezierCurveTo(380, 537, 425, 543, 475, 543);
  ctx.bezierCurveTo(540, 542, 578, 527, 598, 503);
  ctx.bezierCurveTo(611, 484, 606, 456, 624, 444);
  ctx.bezierCurveTo(645, 436, 672, 454, 700, 468);
  ctx.lineTo(737, 450);
  ctx.bezierCurveTo(710, 405, 660, 367, 570, 367);
  ctx.bezierCurveTo(490, 366, 405, 400, 328, 459);
  ctx.quadraticCurveTo(318, 448, 314, 438);
  ctx.bezierCurveTo(385, 385, 480, 344, 560, 344);
  ctx.bezierCurveTo(600, 343, 632, 345, 656, 354);
  ctx.bezierCurveTo(740, 395, 782, 480, 789, 541);
  ctx.bezierCurveTo(790, 548, 796, 552, 796, 559);
  ctx.bezierCurveTo(796, 566, 788, 574, 780, 581);
  ctx.bezierCurveTo(730, 624, 665, 644, 595, 644);
  ctx.bezierCurveTo(560, 644, 530, 639, 506, 634);
  ctx.bezierCurveTo(430, 610, 365, 570, 316, 521);
  ctx.closePath();
  ctx.fill();

  // oval inside the dark marking
  ctx.beginPath();
  ctx.moveTo(454, 491);
  ctx.bezierCurveTo(458, 466, 495, 440, 527, 440);
  ctx.bezierCurveTo(557, 440, 585, 462, 585, 477);
  ctx.bezierCurveTo(585, 497, 545, 510, 500, 510);
  ctx.bezierCurveTo(470, 510, 453, 505, 454, 491);
  ctx.fill();

  ctx.fillStyle = TANG_BLACK;
  for (const [x, y, rx, ry, tilt] of TANG_SPOTS) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
    ctx.fill();
  }

  // side fin, fluttering from its front edge
  ctx.save();
  ctx.translate(668, 531);
  ctx.scale(REDUCED_MOTION ? 1 : 0.9 + 0.1 * Math.sin(c.phase * 7), 1);
  ctx.translate(-668, -531);
  ctx.fillStyle = TANG_YELLOW;
  ctx.beginPath();
  ctx.moveTo(588, 527);
  ctx.lineTo(664, 517);
  ctx.lineTo(672, 544);
  ctx.quadraticCurveTo(640, 561, 608, 584);
  ctx.quadraticCurveTo(605, 553, 588, 527);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(717.5, 471, 27.5, 0, Math.PI * 2);
  ctx.fillStyle = '#F4F4EF';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = TANG_BLACK;
  ctx.beginPath();
  ctx.arc(742, 471, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#EE3A18';
  ctx.beginPath();
  ctx.arc(731, 534, 13.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = TANG_BLACK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(766, 554);
  ctx.quadraticCurveTo(777, 564, 792, 563.5);
  ctx.stroke();
}

/** Clownfish shapes are in the reference image's own pixels: the fish spans about x 105..1508 around (806, 520), facing -x. */
const CLOWN_LINE = '#050505';
const CLOWN_WHITE = '#FDFDFE';
const CLOWN_WHITE_SHADE = '#C5D6EC';
const CLOWN_SHINE = 'rgba(255,196,92,0.6)';
const CLOWN_SHADE = 'rgba(232,56,0,0.55)';
/** Body oranges as [top, bottom, tail]: the reference's, then a lighter and a darker one. */
const CLOWN_ORANGES = [['#FF8C08', '#FF5C00', '#FF6E00'], ['#FFAA2B', '#FF7C14', '#FF8E1C'], ['#E86804', '#C63C00', '#D54E00']];
const CLOWN_HINGE: [number, number] = [1215, 515];
/** A closed outline as its start point followed by cubic curves of six numbers each. */
const curves = (d: number[]) => {
  const p = new Path2D();
  p.moveTo(d[0], d[1]);
  for (let i = 2; i < d.length; i += 6) p.bezierCurveTo(d[i], d[i + 1], d[i + 2], d[i + 3], d[i + 4], d[i + 5]);
  p.closePath();
  return p;
};
/** A straight run written as a cubic, for use inside `curves`. */
const to = (x0: number, y0: number, x: number, y: number) => [x0 + (x - x0) / 3, y0 + (y - y0) / 3, x - (x - x0) / 3, y - (y - y0) / 3, x, y];

/** The tail as outline, orange and shine, each point mirrored about the hinge so it runs along -x for the tail flip. */
const CLOWN_TAIL = [
  [1235, 405, 1275, 360, 1325, 325, 1380, 325, 1460, 325, 1508, 420, 1508, 515, 1508, 610, 1440, 704, 1355, 704, 1300, 704, 1265, 678, 1230, 640, 1190, 600, 1190, 450, 1235, 405],
  [1214, 515, 1214, 430, 1275, 371, 1357, 371, 1420, 371, 1450, 440, 1450, 520, 1450, 600, 1405, 669, 1335, 669, 1260, 669, 1214, 590, 1214, 515],
  [1224, 458, 1243, 410, 1295, 371, 1357, 371, 1385, 371, 1405, 383, 1420, 402, 1395, 388, 1370, 385, 1345, 387, 1300, 392, 1255, 425, 1224, 458],
].map((d) => d.map((v, i) => (i % 2 ? v - CLOWN_HINGE[1] : CLOWN_HINGE[0] - v)));

let clownShapes: ReturnType<typeof buildClown> | null = null;
function buildClown() {
  return {
    dorsalLine: curves([500, 266, 515, 185, 570, 126, 640, 126, 690, 126, 730, 155, 752, 178, 772, 200, 782, 225, 782, 250, 782, 295, 755, 335, 735, 360, ...to(735, 360, 500, 310)]),
    dorsal: curves([508, 268, 522, 200, 562, 159, 625, 159, 690, 159, 762, 205, 762, 255, 762, 285, 750, 305, 738, 322, ...to(738, 322, 508, 295)]),
    ventralLine: curves([486, 752, 500, 835, 560, 924, 645, 924, 710, 924, 753, 878, 753, 835, 753, 805, 740, 785, 718, 762]),
    ventral: curves([496, 755, 508, 830, 550, 885, 628, 885, 680, 885, 721, 845, 721, 805, 721, 790, 717, 778, 709, 764]),
    bodyLine: curves([112, 556, 103, 545, 104, 530, 107, 515, 120, 460, 190, 395, 282, 337, 350, 296, 430, 264, 510, 254, 590, 250, 680, 275, 748, 312, ...to(748, 312, 778, 250), ...to(778, 250, 752, 176), 800, 212, 850, 238, 900, 238, 925, 238, 945, 232, 968, 222, ...to(968, 222, 900, 330), ...to(900, 330, 870, 740), 820, 752, 780, 758, 730, 766, 660, 776, 600, 780, 540, 776, 480, 772, 430, 762, 380, 748, 335, 738, 300, 722, 262, 704, 210, 675, 150, 630, 125, 592, 116, 578, 112, 568, 114, 560]),
    stalkLine: curves([1080, 393, 1120, 405, 1150, 414, 1178, 414, 1200, 414, 1204, 413, 1218, 410, ...to(1218, 410, 1228, 636), 1208, 628, 1185, 624, 1150, 624, 1125, 624, 1105, 630, 1090, 638]),
    stalk: curves([1085, 404, 1115, 414, 1145, 423, 1178, 423, 1200, 423, 1218, 416, 1236, 405, 1210, 440, 1196, 475, 1196, 515, 1196, 570, 1212, 610, 1240, 643, 1215, 625, 1185, 615, 1150, 615, 1130, 615, 1110, 618, 1092, 628, ...to(1092, 628, 1050, 520)]),
    head: curves([282, 347, 330, 365, 370, 430, 370, 495, 370, 570, 325, 645, 265, 694, 210, 665, 150, 615, 122, 566, 112, 555, 113, 542, 115, 530, 125, 465, 200, 395, 282, 347]),
    band: curves([297, 338, ...to(297, 338, 385, 298), 440, 350, 492, 430, 492, 500, 492, 570, 445, 605, 420, 640, 400, 668, 385, 700, 375, 737, 340, 728, 305, 715, 272, 697, 335, 640, 385, 570, 385, 500, 385, 430, 350, 365, 297, 338]),
    middle: curves([405, 291, 440, 276, 475, 266, 510, 263, 590, 256, 680, 276, 750, 301, 735, 345, 690, 385, 650, 425, 630, 445, 615, 465, 604, 488, ...to(604, 488, 560, 560), ...to(560, 560, 590, 672), ...to(590, 672, 727, 757), 660, 768, 600, 772, 540, 768, 480, 764, 430, 752, 392, 742, 405, 690, 425, 655, 450, 625, 480, 585, 512, 545, 512, 500, 512, 425, 460, 340, 405, 291]),
    saddle: curves([752, 185, 800, 222, 850, 249, 900, 249, 925, 249, 945, 242, 966, 232, ...to(966, 232, 890, 340), ...to(890, 340, 866, 731), ...to(866, 731, 747, 755), ...to(747, 755, 645, 690), ...to(645, 690, 600, 560), ...to(600, 560, 620, 478), 650, 440, 700, 390, 740, 345, 765, 310, 781, 280, 781, 250, 781, 222, 770, 205, 752, 185]),
    rearLine: curves([965, 231, 990, 212, 1018, 197, 1050, 197, 1100, 197, 1136, 245, 1136, 300, 1136, 350, 1120, 385, 1098, 415, 1075, 450, 1068, 480, 1068, 520, 1068, 590, 1085, 622, 1105, 634, 1130, 650, 1143, 672, 1142, 700, 1142, 760, 1075, 809, 1008, 809, 940, 809, 890, 775, 866, 731, 835, 670, 823, 600, 823, 525, 823, 420, 880, 295, 965, 231]),
    rear: curves([1030, 242, 1075, 242, 1099, 285, 1099, 325, 1099, 390, 1050, 445, 1050, 520, 1050, 600, 1103, 640, 1103, 685, 1103, 730, 1045, 776, 980, 776, 900, 776, 844, 645, 844, 525, 844, 430, 878, 362, 930, 305, 962, 268, 995, 242, 1030, 242]),
    rearTop: curves([903, 338, 940, 295, 985, 256, 1035, 255, 1075, 255, 1099, 290, 1099, 325, 1099, 360, 1090, 390, 1075, 420, 1020, 392, 960, 358, 903, 338]),
    sideLine: curves([563, 522, 600, 485, 650, 460, 698, 460, 760, 460, 804, 510, 804, 567, 804, 635, 742, 692, 675, 692, 640, 692, 610, 680, 586, 666, ...to(586, 666, 640, 580)]),
    side: curves([528, 566, 555, 520, 610, 484, 662, 484, 718, 484, 759, 525, 759, 573, 759, 635, 712, 683, 655, 683, 628, 683, 605, 677, 586, 666, 558, 650, 535, 610, 528, 566]),
    sideShine: curves([530, 564, 558, 522, 610, 484, 662, 484, 680, 484, 695, 488, 708, 494, 650, 492, 575, 515, 530, 564]),
    mouth: curves([108, 547, 118, 556, 135, 564, 156, 571, 140, 569, 125, 564, 110, 561]),
  };
}

/** Thin darker creases on a fin, each a tapered sliver from one point to another. */
function finRays(ctx: CanvasRenderingContext2D, rays: [number, number, number, number][]) {
  ctx.fillStyle = 'rgba(236,62,0,0.5)';
  for (const [x0, y0, x1, y1] of rays) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const nx = ((y0 - y1) / len) * 5;
    const ny = ((x1 - x0) / len) * 5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 + nx, y1 + ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.fill();
  }
}

const SILVER_TAIL: [number, number][] = [[-5, -37], [-60, -67], [-130, -94], [-100, -45], [-88, -20], [-100, 8], [-150, 70], [-70, 48], [5, 38]];
const bezAt = (p: [number, number][], t: number): [number, number] => {
  const u = 1 - t;
  const f = (i: number) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i];
  return [f(0), f(1)];
};

function silverfish(ctx: CanvasRenderingContext2D, c: Creature) {
  ctx.scale(SILVERFISH_SCALE, SILVERFISH_SCALE);
  ctx.translate(-620, -250);
  const fin = '#8e969a';
  const ray = 'rgba(52,58,62,0.4)';
  const dorsalEdge: [number, number][] = [[250, 215], [330, 190], [480, 165], [650, 152]];
  const analEdge: [number, number][] = [[232, 288], [340, 350], [540, 415], [682, 430]];

  const rays = (edge: [number, number][], from: [number, number], to: [number, number], n: number) => {
    ctx.strokeStyle = ray;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const [ex, ey] = bezAt(edge, t);
      ctx.moveTo(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t);
      ctx.lineTo(ex, ey);
    }
    ctx.stroke();
  };

  swimTail(ctx, [210, 252], c.phase, tailSwing(c, 12, FISH_FULL_SPEED), SILVER_TAIL, '#7a8286', (p) => {
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  });

  // long dorsal fin
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(250, 222);
  ctx.bezierCurveTo(330, 190, 480, 165, 650, 152);
  ctx.lineTo(702, 208);
  ctx.closePath();
  ctx.fill();
  rays(dorsalEdge, [255, 218], [700, 208], 26);

  // spiny dorsal fin
  ctx.fillStyle = '#7f878b';
  ctx.beginPath();
  ctx.moveTo(722, 208);
  ctx.bezierCurveTo(725, 165, 726, 135, 730, 110);
  ctx.bezierCurveTo(762, 125, 800, 168, 818, 202);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ray;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 1; i < 6; i++) {
    ctx.moveTo(722 + i * 16, 206);
    ctx.lineTo(730 + i * 7, 122 + i * 12);
  }
  ctx.stroke();

  // long anal fin
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(232, 288);
  ctx.bezierCurveTo(340, 350, 540, 415, 682, 430);
  ctx.lineTo(728, 384);
  ctx.lineTo(600, 366);
  ctx.closePath();
  ctx.fill();
  rays(analEdge, [240, 292], [700, 372], 26);

  // pelvic spike
  ctx.fillStyle = '#767e82';
  ctx.beginPath();
  ctx.moveTo(924, 362);
  ctx.quadraticCurveTo(910, 420, 866, 478);
  ctx.quadraticCurveTo(932, 430, 954, 360);
  ctx.closePath();
  ctx.fill();

  // body
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(1168, 238);
    ctx.quadraticCurveTo(1150, 215, 1090, 212);
    ctx.bezierCurveTo(1030, 205, 900, 205, 760, 205);
    ctx.bezierCurveTo(560, 205, 380, 215, 250, 222);
    ctx.lineTo(205, 225);
    ctx.lineTo(205, 285);
    ctx.bezierCurveTo(300, 320, 450, 350, 600, 368);
    ctx.bezierCurveTo(720, 378, 850, 375, 930, 360);
    ctx.bezierCurveTo(990, 350, 1040, 335, 1062, 305);
    ctx.quadraticCurveTo(1085, 275, 1120, 262);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, 205, 0, 378);
  g.addColorStop(0, '#4b5155');
  g.addColorStop(0.42, '#788085');
  g.addColorStop(0.62, '#a9b0b3');
  g.addColorStop(1, '#d4d9da');
  ctx.fillStyle = g;
  body();
  ctx.fill();

  ctx.save();
  body();
  ctx.clip();
  // scales on the silver flank
  ctx.strokeStyle = 'rgba(60,68,72,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let row = 0; row < 4; row++) {
    for (let x = 270 + (row % 2) * 17; x < 900; x += 34) {
      const y = 262 + row * 24 + (x - 270) * 0.05;
      ctx.moveTo(x, y - 13);
      ctx.quadraticCurveTo(x + 15, y, x, y + 13);
    }
  }
  ctx.stroke();
  // darker cheek
  ctx.fillStyle = 'rgba(40,46,50,0.28)';
  ctx.beginPath();
  ctx.moveTo(935, 205);
  ctx.bezierCurveTo(905, 260, 915, 330, 975, 345);
  ctx.lineTo(1100, 345);
  ctx.lineTo(1100, 205);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // lateral line
  ctx.strokeStyle = 'rgba(40,46,50,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(250, 250);
  ctx.bezierCurveTo(450, 246, 700, 244, 930, 252);
  ctx.stroke();

  // pectoral fin
  ctx.fillStyle = '#8a9296';
  ctx.beginPath();
  ctx.moveTo(738, 268);
  ctx.bezierCurveTo(780, 264, 840, 272, 888, 296);
  ctx.bezierCurveTo(870, 318, 840, 332, 805, 332);
  ctx.bezierCurveTo(780, 310, 760, 290, 738, 268);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ray;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(742 + i * 6, 270 + i * 8);
    ctx.lineTo(884 - i * 8, 296 + i * 6);
  }
  ctx.stroke();

  // gill cover and jaw
  ctx.strokeStyle = 'rgba(30,36,40,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(935, 215);
  ctx.bezierCurveTo(905, 260, 915, 325, 975, 338);
  ctx.bezierCurveTo(1020, 345, 1050, 332, 1062, 318);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1168, 240);
  ctx.lineTo(1086, 264);
  ctx.stroke();

  // eye
  ctx.fillStyle = '#c9ced0';
  ctx.strokeStyle = '#33393d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(1032, 240, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#15181a';
  ctx.beginPath();
  ctx.arc(1032, 242, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(1025, 234, 5, 0, Math.PI * 2);
  ctx.fill();
}

function clownfish(ctx: CanvasRenderingContext2D, c: Creature) {
  const s = (clownShapes ??= buildClown());
  const k = 0.0198 * reefFishScale(c.tint);
  ctx.scale(-k, k);
  ctx.translate(-806, -520);
  const [top, bottom, tail] = CLOWN_ORANGES[shadeOf(c.tint, SHADE_COUNT.clownfish)];
  const orange = ctx.createLinearGradient(0, 160, 0, 880);
  orange.addColorStop(0, top);
  orange.addColorStop(1, bottom);
  const fill = (path: Path2D, color: string | CanvasGradient) => {
    ctx.fillStyle = color;
    ctx.fill(path);
  };
  /** Draws inside a shape only, for the shine and shade strips. */
  const within = (path: Path2D, draw: () => void) => {
    ctx.save();
    ctx.clip(path);
    draw();
    ctx.restore();
  };
  const strip = (d: number[], color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(d[0], d[1]);
    ctx.bezierCurveTo(d[2], d[3], d[4], d[5], d[6], d[7]);
    ctx.stroke();
  };

  fill(s.dorsalLine, CLOWN_LINE);
  fill(s.dorsal, orange);
  within(s.dorsal, () => {
    finRays(ctx, [[552, 244, 628, 168], [594, 244, 678, 182], [640, 254, 718, 212]]);
    strip([508, 268, 522, 200, 562, 159, 625, 159], CLOWN_SHINE, 24);
    strip([500, 261, 590, 246, 680, 266, 750, 292], CLOWN_SHADE, 22);
  });
  fill(s.ventralLine, CLOWN_LINE);
  fill(s.ventral, orange);
  within(s.ventral, () => {
    finRays(ctx, [[598, 880, 528, 776], [652, 870, 562, 784], [704, 850, 620, 796]]);
    strip([480, 762, 560, 776, 640, 774, 730, 760], CLOWN_SHADE, 40);
  });

  fill(s.stalkLine, CLOWN_LINE);
  fill(s.stalk, CLOWN_WHITE);
  within(s.stalk, () => strip([1080, 640, 1130, 590, 1190, 590, 1245, 632], CLOWN_WHITE_SHADE, 34));
  fill(s.bodyLine, CLOWN_LINE);

  fill(s.head, orange);
  within(s.head, () => strip([116, 530, 125, 465, 200, 395, 290, 345], CLOWN_SHINE, 50));
  fill(s.band, CLOWN_WHITE);
  within(s.band, () => strip([260, 695, 300, 725, 340, 738, 385, 742], CLOWN_WHITE_SHADE, 56));
  fill(s.middle, orange);
  within(s.middle, () => {
    strip([405, 296, 475, 262, 600, 250, 760, 310], CLOWN_SHINE, 56);
    strip([385, 752, 480, 777, 620, 782, 735, 764], CLOWN_SHADE, 50);
  });
  fill(s.saddle, CLOWN_WHITE);
  within(s.saddle, () => strip([700, 768, 760, 760, 820, 748, 880, 734], CLOWN_WHITE_SHADE, 40));

  fill(s.rearLine, CLOWN_LINE);
  fill(s.rear, orange);
  within(s.rear, () => {
    fill(s.rearTop, 'rgba(248,70,0,0.6)');
    strip([1030, 246, 975, 250, 915, 305, 880, 365], CLOWN_SHINE, 28);
    strip([890, 350, 960, 372, 1020, 404, 1078, 436], CLOWN_SHINE, 24);
    ctx.fillStyle = CLOWN_SHADE;
    ctx.beginPath();
    ctx.moveTo(878, 714);
    ctx.bezierCurveTo(960, 695, 1030, 660, 1084, 628);
    ctx.lineTo(1100, 655);
    ctx.bezierCurveTo(1040, 700, 970, 750, 905, 760);
    ctx.fill();
  });

  const length = 295;
  const swing = tailSwing(c, 11, FISH_FULL_SPEED);
  const [outline, inner, shine] = CLOWN_TAIL.map((d) => Array.from({ length: d.length / 2 }, (_, i): [number, number] => [d[i * 2], d[i * 2 + 1]]));
  const trace = (p: [number, number][]) => {
    ctx.beginPath();
    ctx.moveTo(-p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i += 3) ctx.bezierCurveTo(-p[i][0], p[i][1], -p[i + 1][0], p[i + 1][1], -p[i + 2][0], p[i + 2][1]);
    ctx.closePath();
  };
  swimTail(ctx, CLOWN_HINGE, c.phase, swing, outline, CLOWN_LINE, trace, () => {
    trace(tailPoints(inner, c.phase, swing, length));
    ctx.fillStyle = tail;
    ctx.fill();
    trace(tailPoints(shine, c.phase, swing, length));
    ctx.fillStyle = CLOWN_SHINE;
    ctx.fill();
  }, false);

  // side fin, paddling from its root
  ctx.save();
  ctx.translate(560, 590);
  ctx.rotate(REDUCED_MOTION ? 0 : 0.09 * Math.sin(c.phase * 6));
  ctx.translate(-560, -590);
  fill(s.sideLine, CLOWN_LINE);
  fill(s.side, orange);
  within(s.side, () => finRays(ctx, [[595, 550, 735, 505], [598, 578, 760, 552], [598, 600, 755, 608], [596, 632, 722, 672]]));
  fill(s.sideShine, CLOWN_SHINE);
  ctx.restore();

  fill(s.mouth, CLOWN_LINE);
  ctx.fillStyle = CLOWN_LINE;
  ctx.beginPath();
  ctx.ellipse(280.5, 425, 47.5, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(266, 410, 10.5, 0, Math.PI * 2);
  ctx.fill();
}

/** Narwhal shapes are in the reference image's own pixels: it spans about x 36..955 around (496, 500), tusk toward +x. */
const NARWHAL_SKIN = '#586877';
const NARWHAL_BACK = '#434F5C';
const NARWHAL_FIN = '#3E4955';
const NARWHAL_LINE = '#1B232C';
/** The lower edge of the dark mottled back, from the tail stock to the head. */
const NARWHAL_MOTTLE: [number, number][] = [
  [204, 540], [204, 528], [207, 515], [220, 496], [228, 491], [217, 486], [228, 478], [241, 483], [253, 479], [270, 488], [286, 481], [296, 468], [312, 459], [332, 454], [356, 454],
  [358, 443], [372, 442], [378, 449], [396, 447], [404, 457], [418, 459], [427, 450], [414, 440], [421, 429], [436, 429], [446, 440], [464, 436], [484, 443], [496, 433], [511, 434],
  [514, 442], [511, 448], [521, 447], [522, 437], [536, 433], [544, 442], [532, 452], [539, 456], [552, 446], [560, 451], [567, 443], [580, 444], [592, 433], [605, 431], [601, 425],
  [610, 417], [626, 410],
];
/** Pale spots on the dark back as [x, y, rx, ry, tilt]. */
const NARWHAL_SPOTS: [number, number, number, number, number][] = [[303, 453, 11.5, 6.5, -0.35], [392, 426, 13.5, 7, -0.2], [467, 420, 12, 7, 0], [507, 421, 10, 6, 0]];
/** The grey grooves spiralling up the tusk, each from its top end to its bottom end. */
const NARWHAL_GROOVES: [number, number, number, number][] = [[746, 425, 736, 455], [769, 418, 759, 446], [791, 412, 781, 437], [813, 405, 803, 429], [835, 398, 827, 419], [854, 393, 847, 410], [874, 387, 868, 402], [897, 380, 893, 391], [918, 374, 915, 383]];

function narwhal(rawCtx: CanvasRenderingContext2D, c: Creature) {
  const swing = REDUCED_MOTION ? 0 : Math.sin(c.phase * 1.2);
  const beat = swing;
  const flap = REDUCED_MOTION ? 0 : Math.sin(c.phase * 1.2 - 0.9);
  const BEND = 75;
  const BEND_FROM = 560;
  const BEND_SPAN = 450;
  let warping = true;
  const reach = (x: number) => Math.min(1, Math.max(0, (BEND_FROM - x) / BEND_SPAN));
  const slopeAt = (x: number, sw: number) => (x > BEND_FROM || x < BEND_FROM - BEND_SPAN ? 0 : (-sw * BEND * 2 * reach(x)) / BEND_SPAN);
  const bent = (x: number, y: number): [number, number] => (warping ? [x, y + swing * BEND * reach(x) ** 2] : [x, y]);
  // every path point of the rear half is bent, so the whole back end swims, not only the fins
  const ctx = new Proxy(rawCtx, {
    get(t, key) {
      const raw = t as any;
      switch (key) {
        case 'moveTo':
        case 'lineTo':
          return (x: number, y: number) => raw[key](...bent(x, y));
        case 'quadraticCurveTo':
          return (a: number, b: number, x: number, y: number) => raw.quadraticCurveTo(...bent(a, b), ...bent(x, y));
        case 'bezierCurveTo':
          return (a: number, b: number, d: number, e: number, x: number, y: number) => raw.bezierCurveTo(...bent(a, b), ...bent(d, e), ...bent(x, y));
        case 'ellipse':
        case 'arc':
          return (x: number, y: number, ...rest: number[]) => raw[key](...bent(x, y), ...rest);
      }
      const v = raw[key];
      return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, key, value) {
      (t as any)[key] = value;
      return true;
    },
  });
  ctx.scale(NARWHAL_SCALE, NARWHAL_SCALE);
  ctx.translate(-496, -500);
  const inked = () => {
    ctx.strokeStyle = NARWHAL_LINE;
    ctx.lineWidth = 3.6;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  /** Draws a part turned by `angle` about a hinge, carried by the bend of the body there. */
  const hinged = (x: number, y: number, angle: number, draw: () => void, lagged = false) => {
    ctx.save();
    ctx.translate(0, swing * BEND * reach(x) ** 2);
    ctx.translate(x, y);
    ctx.rotate(angle + (lagged ? Math.atan(slopeAt(x, flap)) * 1.5 : Math.atan(slopeAt(x, swing))));
    ctx.translate(-x, -y);
    warping = false;
    draw();
    warping = true;
    ctx.restore();
  };
  const body = (close = true) => {
    ctx.beginPath();
    ctx.moveTo(112, 534);
    ctx.bezierCurveTo(170, 497, 230, 468, 290, 444);
    ctx.bezierCurveTo(352, 419, 400, 408, 465, 408);
    ctx.bezierCurveTo(522, 408, 540, 414, 590, 413);
    ctx.bezierCurveTo(625, 412, 645, 407, 665, 407);
    ctx.bezierCurveTo(702, 408, 730, 430, 729, 459);
    ctx.bezierCurveTo(728, 478, 715, 493, 700, 509);
    ctx.bezierCurveTo(662, 548, 575, 574, 480, 574);
    ctx.bezierCurveTo(400, 574, 330, 551, 240, 551);
    ctx.bezierCurveTo(190, 552, 165, 561, 128, 561);
    ctx.lineTo(112, 552);
    if (close) ctx.closePath();
  };

  // tusk
  ctx.fillStyle = '#E5E8E5';
  ctx.beginPath();
  ctx.moveTo(700, 438);
  ctx.lineTo(954, 363.5);
  ctx.lineTo(955, 365.5);
  ctx.lineTo(712, 463);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6E7777';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#9CA3A3';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'butt';
  for (const [x0, y0, x1, y1] of NARWHAL_GROOVES) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.lineCap = 'round';

  // far flipper
  hinged(560, 545, beat * 0.04, () => {
    ctx.fillStyle = '#C2C8CC';
    ctx.beginPath();
    ctx.moveTo(528, 598);
    ctx.quadraticCurveTo(542, 611, 556, 604);
    ctx.bezierCurveTo(576, 594, 591, 578, 598, 560);
    ctx.lineTo(560, 555);
    ctx.closePath();
    ctx.fill();
    inked();
  });

  // far fluke, behind the tail stock
  hinged(130, 546, 0, () => {
    ctx.fillStyle = NARWHAL_FIN;
    ctx.beginPath();
    ctx.moveTo(38, 514);
    ctx.bezierCurveTo(45, 508, 58, 506, 72, 508);
    ctx.bezierCurveTo(89, 511, 102, 520, 120, 531);
    ctx.lineTo(150, 542);
    ctx.lineTo(105, 561);
    ctx.lineTo(76, 558);
    ctx.bezierCurveTo(66, 556, 63, 548, 60, 538);
    ctx.bezierCurveTo(56, 526, 50, 521, 43, 519);
    ctx.quadraticCurveTo(37, 516, 38, 514);
    ctx.fill();
    inked();
  }, true);

  /** The near fluke and flipper: the first pass draws only their outlines, under the body, so no line cuts into it. */
  const nearParts = (under: boolean) => {
    hinged(130, 546, 0, () => {
      ctx.beginPath();
    ctx.moveTo(142, 541);
    ctx.bezierCurveTo(140, 537, 133, 537.5, 126, 538.5);
    ctx.bezierCurveTo(112, 541, 102, 543, 96, 546);
    ctx.bezierCurveTo(85, 551, 76, 555, 71, 563);
    ctx.bezierCurveTo(65, 572, 63, 581, 62, 590);
    ctx.bezierCurveTo(60, 602, 52, 612, 40, 621);
    ctx.bezierCurveTo(34, 627, 40, 629, 49, 628);
    ctx.bezierCurveTo(67, 626, 88, 614, 103, 601);
    ctx.bezierCurveTo(116, 589, 123, 573, 130, 560);
    ctx.bezierCurveTo(136, 551, 143, 546, 142, 541);
    }, true);
    if (under) {
      ctx.strokeStyle = NARWHAL_LINE;
      ctx.lineWidth = 7.2;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#5B6977';
      ctx.fill();
    }
    hinged(562, 535, beat * 0.07, () => {
      ctx.beginPath();
    ctx.moveTo(492, 607);
    ctx.bezierCurveTo(494, 614, 506, 613, 521, 609);
    ctx.bezierCurveTo(548, 600, 572, 579, 580, 560);
    ctx.bezierCurveTo(586, 546, 589, 532, 583, 526);
    ctx.bezierCurveTo(578, 520, 566, 520, 558, 521);
    ctx.bezierCurveTo(546, 524, 540, 531, 534, 540);
    ctx.bezierCurveTo(526, 548, 521, 553, 517, 562);
    ctx.bezierCurveTo(511, 577, 507, 587, 500, 594);
    ctx.bezierCurveTo(494, 600, 490, 603, 492, 607);
    });
    if (under) {
      ctx.strokeStyle = NARWHAL_LINE;
      ctx.lineWidth = 7.2;
      ctx.stroke();
    } else {
      ctx.fillStyle = NARWHAL_FIN;
      ctx.fill();
    }
  };
  nearParts(true);

  ctx.fillStyle = '#E2EBEE';
  body();
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  // everything above the wavy line of the pale belly
  ctx.beginPath();
  ctx.moveTo(100, 566);
  ctx.lineTo(150, 556);
  ctx.bezierCurveTo(163, 550, 170, 543, 185, 543);
  ctx.bezierCurveTo(201, 545, 206, 533, 222, 534);
  ctx.bezierCurveTo(232, 534, 238, 537, 246, 536);
  ctx.bezierCurveTo(260, 535, 268, 527, 282, 528);
  ctx.bezierCurveTo(296, 528, 302, 535, 314, 534);
  ctx.bezierCurveTo(328, 533, 336, 527, 351, 527);
  ctx.bezierCurveTo(374, 528, 390, 541, 407, 541);
  ctx.bezierCurveTo(425, 542, 445, 533, 464, 533);
  ctx.bezierCurveTo(482, 533, 490, 543, 505, 542);
  ctx.bezierCurveTo(515, 541, 522, 539, 532, 539);
  ctx.lineTo(580, 537);
  ctx.bezierCurveTo(611, 533, 630, 524, 646, 512);
  ctx.bezierCurveTo(655, 501, 660, 489, 670, 487);
  ctx.bezierCurveTo(692, 486, 712, 481, 732, 469);
  ctx.lineTo(740, 250);
  ctx.lineTo(100, 250);
  ctx.closePath();
  ctx.fillStyle = NARWHAL_SKIN;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = NARWHAL_BACK;
  ctx.beginPath();
  ctx.moveTo(100, 580);
  ctx.lineTo(...NARWHAL_MOTTLE[0]);
  for (let i = 1; i < NARWHAL_MOTTLE.length - 1; i++) {
    const [x, y] = NARWHAL_MOTTLE[i];
    const [nx, ny] = NARWHAL_MOTTLE[i + 1];
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  ctx.lineTo(...NARWHAL_MOTTLE[NARWHAL_MOTTLE.length - 1]);
  ctx.lineTo(626, 250);
  ctx.lineTo(100, 250);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(343.5, 468, 6.2, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = NARWHAL_SKIN;
  for (const [x, y, rx, ry, tilt] of NARWHAL_SPOTS) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  body(false);
  inked();

  nearParts(false);

  ctx.strokeStyle = '#0E1115';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(666, 487.5);
  ctx.bezierCurveTo(674, 483, 686, 486, 700, 483.5);
  ctx.bezierCurveTo(711, 481, 719, 477.5, 726, 473);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(649, 477);
  ctx.quadraticCurveTo(655.5, 483, 662, 477);
  ctx.stroke();
  ctx.fillStyle = '#0E1115';
  ctx.beginPath();
  ctx.arc(656, 470.5, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(657.8, 468.8, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

const GLASS_JELLIES = [
  { outline: 'rgba(255,226,150,0.9)', body: 'rgba(40,40,110,0.22)', glow: 'rgba(255,214,120,0.8)', tentacle: 'rgba(255,214,140,0.55)' },
  { outline: 'rgba(160,240,255,0.9)', body: 'rgba(20,60,110,0.22)', glow: 'rgba(120,225,255,0.8)', tentacle: 'rgba(150,230,255,0.55)' },
];

/** A glass jelly: a clear dome with only its outline and a glowing lower rim, trailing many fine tentacles. */
function glassJelly(ctx: CanvasRenderingContext2D, c: Creature, look: (typeof GLASS_JELLIES)[number]) {
  const pulse = 1 + Math.sin(c.phase * 2.8) * 0.08;
  ctx.strokeStyle = look.tentacle;
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 4.5, 4);
    for (let s = 1; s <= 7; s++) ctx.lineTo(i * 4.5 + Math.sin(c.phase * 3 + s * 0.8 + i) * (1 + s * 0.6), 4 + s * 7);
    ctx.stroke();
  }
  ctx.save();
  ctx.scale(pulse, 1 / pulse);
  ctx.fillStyle = look.body;
  ctx.beginPath();
  ctx.arc(0, 4, 18, Math.PI, 0);
  ctx.quadraticCurveTo(0, 9, -18, 4);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = look.outline;
  ctx.stroke();
  const rim = ctx.createLinearGradient(0, -6, 0, 6);
  rim.addColorStop(0, 'rgba(255,255,255,0)');
  rim.addColorStop(1, look.glow);
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.ellipse(0, 2, 14, 7, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = look.glow;
  ctx.lineWidth = 1;
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 2.6, 0 + Math.abs(i) * 0.4);
    ctx.lineTo(i * 2.6, 6 - Math.abs(i) * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

/** A moon jelly in the same design units as the jellyfish: a glossy blue bell with a darker scalloped rim, ruffled pale oral arms and long fine filaments. */
function moonJelly(ctx: CanvasRenderingContext2D, c: Creature) {
  const t = c.phase;
  const pulse = 1 + Math.sin(t * 2.2) * 0.07;
  ctx.strokeStyle = 'rgba(196,220,250,0.7)';
  ctx.lineWidth = 0.9;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 5.5, 6);
    for (let s = 1; s <= 9; s++) ctx.lineTo(i * 5.5 + Math.sin(t * 2.4 + s * 0.6 + i) * s * 0.9 - i * s * 0.5, 6 + s * (9 + (i % 2 ? 2 : 0)));
    ctx.stroke();
  }
  for (const [ox, ph] of [[-4, 0], [4, 2.1]] as const) {
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    for (let s = 0; s <= 10; s++) {
      const x = ox + Math.sin(t * 2 + s * 0.6 + ph) * (1 + s * 0.45);
      const w = (4.5 - s * 0.28) + Math.sin(s * 2.3 + ph) * 1.1;
      const y = 6 + s * 6.2;
      left.push([x - w, y]);
      right.push([x + w, y]);
    }
    ctx.beginPath();
    left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    right.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = 'rgba(160,196,240,0.5)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,230,255,0.55)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.save();
  ctx.scale(pulse, 1 / pulse);
  const bell = () => {
    ctx.beginPath();
    ctx.moveTo(-21, 5);
    ctx.bezierCurveTo(-23, -10, -12, -18, 0, -18);
    ctx.bezierCurveTo(12, -18, 23, -10, 21, 5);
    for (let i = 0; i < 6; i++) ctx.quadraticCurveTo(21 - i * 7 - 3.5, 9.5, 21 - (i + 1) * 7, 5.5);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(-14, -18, 12, 8);
  g.addColorStop(0, '#5AA4F0');
  g.addColorStop(0.6, '#2E78DA');
  g.addColorStop(1, '#2458B8');
  bell();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  bell();
  ctx.clip();
  ctx.fillStyle = 'rgba(20,50,150,0.45)';
  ctx.fillRect(-24, 1, 48, 10);
  ctx.fillStyle = 'rgba(190,225,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 17, 3, 0, 0, Math.PI);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-8, -11, 7, 3.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function jelly(ctx: CanvasRenderingContext2D, c: Creature) {
  if (c.tint >= 1 / 3) return glassJelly(ctx, c, GLASS_JELLIES[c.tint >= 2 / 3 ? 1 : 0]);
  const pulse = 1 + Math.sin(c.phase * 2.8) * 0.08;
  ctx.strokeStyle = 'rgba(214,190,255,0.6)';
  ctx.lineWidth = 2.5;
  for (let i = -1.5; i <= 1.5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 7, 4);
    for (let s = 1; s <= 5; s++) ctx.lineTo(i * 7 + Math.sin(c.phase * 3 + s + i) * 3, 4 + s * 7);
    ctx.stroke();
  }
  ctx.save();
  ctx.scale(pulse, 1 / pulse);
  ctx.fillStyle = 'rgba(201,167,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, 4, 18, Math.PI, 0);
  for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(13.5 - i * 9, 9, 9 - i * 9, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-5, -5, 6, 3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const WHALE_SHARK_TOP = [225, -3, 221, -6.1, 217, -7.7, 209, -10.0, 201, -12.2, 193, -14.6, 185, -17.0, 177, -19.3, 169, -21.5, 161, -23.6, 153, -25.6, 144, -27.3, 136, -28.7, 128, -29.9, 120, -30.8, 112, -31.5, 104, -32.0, 96, -32.4, 88, -32.5, 80, -32.5, 72, -32.3, 63, -32.2, 55, -32.2, 47, -32.4, 39, -33.1, 31, -33, 23, -37, 15, -43, 7, -48, -1, -53, -9, -55, -18, -54, -26, -23, -34, -18, -42, -18.1, -50, -17.4, -58, -17.7, -66, -19.3, -74, -20, -82, -27, -90, -14, -99, -8, -107, -7.4, -115, -5.6, -123, -4.7, -132, -3];
const WHALE_SHARK_BOTTOM = [225, 5, 221, 10.0, 217, 12.5, 209, 15.7, 201, 18.9, 193, 22.0, 185, 25.0, 177, 27.7, 169, 30.1, 161, 32.0, 153, 33.5, 144, 34.5, 136, 35.1, 128, 35.1, 120, 34.7, 104, 33.9, 88, 32.9, 72, 31.7, 63, 30.6, 55, 29.7, 47, 29.1, 39, 28.7, 31, 28.8, 23, 29.1, 15, 30.1, 7, 30, -1, 35, -9, 38, -18, 33, -26, 27, -34, 25.0, -42, 22.5, -50, 21.0, -58, 20.3, -66, 20.4, -74, 21.4, -82, 22, -90, 26, -99, 21, -107, 17.1, -115, 13.7, -123, 11.6, -132, 9];
const WHALE_SHARK_TAIL: [number, number][] = [[-98, -80], [-95, -73], [-92, -67], [-88, -60], [-84, -54], [-79, -47], [-75, -41], [-70, -34], [-65, -28], [-60, -21], [-55, -15], [-50, -8], [-46, -2], [-43, 4], [-41, 11], [-40, 17], [-39, 24], [-40, 30], [-41, 37], [-42, 43], [-43, 50], [-43, 56], [-42, 63], [-40, 63], [-34, 56], [-30, 50], [-27, 43], [-23, 37], [-18, 30], [-14, 24], [-12, 17], [-6, 11], [0, 4], [0, -2], [-4, -8], [-14, -15], [-21, -21], [-27, -28], [-34, -34], [-42, -41], [-50, -47], [-57, -54], [-64, -60], [-71, -67], [-79, -73], [-89, -80]];
/** The pectoral fin, which overlaps the body: its base sits on the side above the belly, then the leading edge sweeps down to the tip and the trailing edge back up. */
const WHALE_SHARK_PECTORAL: [number, number][] = [[136, 14], [128, 32], [117, 52], [106, 66], [96, 75], [96, 62], [92, 48], [86, 34], [80, 22], [96, 14], [118, 11]];

type Spot = { x: number; y: number; rx: number; ry: number; angle: number };
const hash = (a: number, b: number) => {
  const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return h - Math.floor(h);
};
function spotColumns(xFrom: number, xTo: number, gap: number, yFrom: number, yTo: number, topY: number, bottomY: number, small: number, big: number): Spot[] {
  const out: Spot[] = [];
  for (let col = 0, cx = xFrom; cx > xTo; col++, cx -= gap) {
    for (let y = yFrom + (col % 2) * 3.5; y < yTo; y += 7) {
      const r = hash(cx, y);
      if (r < 0.25) continue;
      const size = small + (big - small) * Math.min(1, Math.max(0, (y - topY) / (bottomY - topY)));
      out.push({ x: cx + (r - 0.6) * 4, y: y + (r - 0.5) * 4, rx: size * (0.9 + r * 0.5), ry: size * (0.6 + r * 0.3), angle: (r - 0.5) * 1.2 });
    }
  }
  return out;
}
const WHALE_SHARK_BEAT = 1.4;
const BODY_COLUMN_GAP = 22;
const topAt = (x: number) => {
  for (let i = 2; i < WHALE_SHARK_TOP.length; i += 2) {
    if (x >= WHALE_SHARK_TOP[i]) {
      const [x0, y0, x1, y1] = [WHALE_SHARK_TOP[i - 2], WHALE_SHARK_TOP[i - 1], WHALE_SHARK_TOP[i], WHALE_SHARK_TOP[i + 1]];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return WHALE_SHARK_TOP[WHALE_SHARK_TOP.length - 1];
};
const TOP_BAND = 12;
const WHALE_SHARK_SPOTS: Spot[] = spotColumns(150, -115, BODY_COLUMN_GAP, -30, 24, -32, 24, 0.6, 2.5).filter((d) => d.y > topAt(d.x) + TOP_BAND);
for (let x = 205; x > -112; x -= 5) {
  for (const [row, offset] of [[0, 4], [1, 9]]) {
    const r = hash(x + row * 3.1, 11);
    if (r < 0.15) continue;
    const size = 0.5 + r * 0.7 - row * 0.1;
    WHALE_SHARK_SPOTS.push({ x: x + (r - 0.5) * 3, y: topAt(x) + offset + (r - 0.5) * 3, rx: size * 1.2, ry: size * 0.8, angle: (r - 0.5) * 1.2 });
  }
}
const WHALE_SHARK_TAIL_SPOTS: [number, number][] = [
  [-78, -66], [-70, -58], [-64, -49], [-58, -42], [-52, -34], [-46, -26], [-39, -19], [-73, -50], [-60, -32], [-48, -14], [-34, 22], [-29, 31], [-35, 42], [-33, 52], [-38, 58],
];
const WHALE_SHARK_FIN_SPOTS = spotColumns(136, 82, 15, 14, 72, 10, 70, 0.6, 2.1);
const WHALE_SHARK_STRIPES: { x: number; width: number; bow: number; lean: number }[] = [];
for (let x = 150 - BODY_COLUMN_GAP / 2; x > -115; x -= BODY_COLUMN_GAP) {
  const r = hash(x, 7);
  WHALE_SHARK_STRIPES.push({ x, width: 2 + r * 5, bow: (hash(x, 3) - 0.5) * 8, lean: 3 + hash(x, 5) * 5 });
}

/** A whale shark about 460 px long before its scale, facing right, its outline traced from a reference: a broad flat head, a tall swept-back first dorsal fin, a big pectoral fin, and a tall crescent tail that flips like the other sharks'. Dark on top, pale below, in a dark outline. */
function whaleShark(ctx: CanvasRenderingContext2D, c: Creature) {
  const swing = tailSwing(c, WHALE_SHARK_BEAT, 60);
  const sway = (x: number) => {
    const d = Math.min(1, Math.max(0, (60 - x) / 260));
    return REDUCED_MOTION ? 0 : Math.sin(c.phase * WHALE_SHARK_BEAT - d * TAIL_PHASE_STEP) * d * d * 22;
  };
  const P = (x: number, y: number): [number, number] => [x, y + sway(x)];
  const pairs = (flat: number[]) => flat.reduce<[number, number][]>((out, v, i) => (i % 2 ? out : [...out, [v, flat[i + 1]]]), []);
  const top = pairs(WHALE_SHARK_TOP);
  const bottom = pairs(WHALE_SHARK_BOTTOM);
  const ring = [...top.slice().reverse(), ...bottom].map(([x, y]) => P(x, y));
  const bellyY = (x: number) => {
    for (let i = 1; i < bottom.length; i++) {
      if (x >= bottom[i][0]) return bottom[i - 1][1] + ((bottom[i][1] - bottom[i - 1][1]) * (x - bottom[i - 1][0])) / (bottom[i][0] - bottom[i - 1][0]) - 17;
    }
    return bottom[bottom.length - 1][1] - 17;
  };
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const smoothClosed = (pts: [number, number][]) => {
    ctx.beginPath();
    ctx.moveTo(...mid(pts[pts.length - 1], pts[0]));
    pts.forEach((q, i) => ctx.quadraticCurveTo(q[0], q[1], ...mid(q, pts[(i + 1) % pts.length])));
    ctx.closePath();
  };
  const smoothOpen = (pts: [number, number][]) => {
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], ...mid(pts[i], pts[i + 1]));
    ctx.lineTo(...pts[pts.length - 1]);
  };
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#1F1A17';

  swimTail(
    ctx,
    P(-130, 2),
    c.phase,
    swing,
    WHALE_SHARK_TAIL,
    '#5A514B',
    (p) => {
      ctx.beginPath();
      p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    },
    () => {
      ctx.beginPath();
      tailPoints(WHALE_SHARK_TAIL, c.phase, swing).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(241,242,238,0.7)';
      tailPoints(WHALE_SHARK_TAIL_SPOTS, c.phase, swing, 98).forEach(([x, y], i) => {
        const r = hash(i, 5);
        ctx.beginPath();
        ctx.ellipse(x, y, 1.1 + r * 0.9, 0.8 + r * 0.5, (r - 0.5) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    },
  );

  const [pivotX, pivotY] = [110, 20];
  const [cos, sin] = [Math.cos(0.22), Math.sin(0.22)];
  const far = WHALE_SHARK_PECTORAL.map(([x, y]) => P(pivotX + (x - pivotX) * cos - (y - pivotY) * sin - 12, pivotY + (x - pivotX) * sin + (y - pivotY) * cos - 2));
  smoothClosed(far);
  ctx.fillStyle = '#8C817A';
  ctx.fill();
  ctx.stroke();

  const shade = ctx.createLinearGradient(0, -55, 0, 45);
  shade.addColorStop(0, '#4A4541');
  shade.addColorStop(0.5, '#6A6663');
  shade.addColorStop(0.78, '#B7B5B2');
  shade.addColorStop(1, '#D8D7D4');
  const fin = WHALE_SHARK_PECTORAL.map(([x, y]) => P(x, y));
  smoothClosed(fin);
  ctx.stroke();
  smoothClosed(ring);
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.save();
  smoothClosed(ring);
  ctx.clip();
  const ridges: [number, number][][] = [
    [[142, 0], [118, -3], [90, -5], [50, -5], [10, -2], [-40, 2], [-90, 3], [-125, 2]],
    [[120, -13], [95, -15], [65, -15], [35, -14], [5, -12], [-20, -10], [-50, -8], [-75, -6]],
    [[100, -24], [75, -25], [50, -25], [25, -24], [0, -22]],
  ];
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1F1A17';
  for (const ridge of ridges) {
    for (const [width, alpha, drop] of [[5, 0.05, 3], [3.5, 0.07, 2.5], [2.2, 0.09, 2], [1.1, 0.12, 1.5]]) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      smoothOpen(ridge.map(([x, y]) => P(x, y + drop)));
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'butt';
  for (const st of WHALE_SHARK_STRIPES) {
    const [x0, y0] = P(st.x, -34);
    const [x1, y1] = P(st.x + st.lean, bellyY(st.x + st.lean));
    const fade = ctx.createLinearGradient(0, y0, 0, y1);
    fade.addColorStop(0, 'rgba(241,242,238,0)');
    fade.addColorStop(0.4, 'rgba(241,242,238,0.2)');
    fade.addColorStop(1, 'rgba(241,242,238,0.14)');
    ctx.strokeStyle = fade;
    for (const width of [st.width, st.width * 0.5]) {
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(st.x + st.bow, (y0 + y1) / 2, x1, y1);
      ctx.stroke();
    }
  }
  const dots = (spots: Spot[]) => {
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#F1F2EE';
    for (const d of spots) {
      ctx.beginPath();
      ctx.ellipse(d.x, P(d.x, d.y)[1], d.rx, d.ry, d.angle, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  dots(WHALE_SHARK_SPOTS.filter((d) => d.y < bellyY(d.x)));
  ctx.restore();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = '#1F1A17';
  smoothOpen(ring);
  ctx.stroke();

  smoothClosed(fin);
  ctx.fillStyle = '#64564E';
  ctx.fill();
  ctx.save();
  ctx.clip();
  dots(WHALE_SHARK_FIN_SPOTS);
  ctx.restore();

  ctx.fillStyle = '#0C0A08';
  ctx.beginPath();
  ctx.arc(...P(209, 3), 1.3, 0, Math.PI * 2);
  ctx.fill();
}

/** An orca about 330 px long, facing right, its body arched down toward a thick tail stock and broad flukes that swing up and down like the other whales'. Black with a white chin, eye patch, belly patch and a pale saddle behind the tall dorsal fin. */
function orca(ctx: CanvasRenderingContext2D, c: Creature) {
  const swing = Math.sin(c.phase * 1.7 * (c.kind === 'orcacalf' ? 1.5 : 1) + c.tint * 4);
  const bend = (x: number) => swing * 9 * Math.pow(Math.max(0, (-40 - x) / 110), 2);
  const white = '#F4F7FA';
  const base: [number, number, number, number][] = [
    [176, -4, 13, 21], [148, -8, 27, 34], [108, -10, 35, 45], [52, -6, 38, 51], [-10, 6, 37, 48], [-70, 26, 29, 33],
  ];
  const spine: [number, number, number, number][] = [];
  for (let i = 0; i < base.length - 1; i++) {
    const p0 = base[Math.max(0, i - 1)];
    const p1 = base[i];
    const p2 = base[i + 1];
    const p3 = base[Math.min(base.length - 1, i + 2)];
    for (let j = 0; j < 6; j++) {
      const t = j / 6;
      spine.push(p1.map((v, k) => 0.5 * (2 * v + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * v - 3 * p2[k] + p3[k]) * t * t * t)) as [number, number, number, number]);
    }
  }
  spine.push(base[base.length - 1]);
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];
  spine.forEach(([x, y, wt, wb], i) => {
    const p = spine[Math.max(0, i - 1)];
    const n = spine[Math.min(spine.length - 1, i + 1)];
    const tx = n[0] - p[0];
    const ty = n[1] - p[1];
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l;
    const ny = tx / l;
    top.push([x + nx * wt, y + ny * wt + bend(x)]);
    bottom.push([x - nx * wb, y - ny * wb + bend(x)]);
  });
  /** The humpback's tail, mirrored and fitted onto the cut at the end of the orca's body. */
  const [otx, oty] = [top[top.length - 1][0], top[top.length - 1][1] - bend(top[top.length - 1][0])];
  const [obx, oby] = [bottom[bottom.length - 1][0], bottom[bottom.length - 1][1] - bend(bottom[bottom.length - 1][0])];
  const ht = HUMPBACK_TAIL[0];
  const hb = HUMPBACK_TAIL[HUMPBACK_TAIL.length - 1];
  const cutX = ht[0] - hb[0];
  const cutY = hb[1] - ht[1];
  const fit = Math.hypot(obx - otx, oby - oty) / Math.hypot(cutX, cutY);
  const turn = Math.atan2(oby - oty, obx - otx) - Math.atan2(cutY, cutX);
  const cs = Math.cos(turn) * fit;
  const sn = Math.sin(turn) * fit;
  const tail: [number, number][] = HUMPBACK_TAIL.slice(1, -1).map(([x, y]) => {
    const mx = ht[0] - x;
    const my = y - ht[1];
    const qx = otx + cs * mx - sn * my;
    return [qx, oty + sn * mx + cs * my + bend(qx)];
  });
  const outline: [number, number][] = [...top, ...tail, ...[...bottom].reverse(), [191, 10], [198, 1], [195, -8], [184, -15]];
  const lineAt = (pts: [number, number][], x: number) => {
    for (let i = 1; i < pts.length; i++) {
      if (x >= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
    }
    return pts[pts.length - 1][1];
  };
  const topAt = (x: number) => lineAt(top, x);
  const botAt = (x: number) => lineAt(bottom, x);
  const trace = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const smooth = (pts: [number, number][]) => {
    const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.beginPath();
    ctx.moveTo(...mid(pts[pts.length - 1], pts[0]));
    pts.forEach((q, i) => ctx.quadraticCurveTo(q[0], q[1], ...mid(q, pts[(i + 1) % pts.length])));
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#0A0B0E';
  const shade = ctx.createLinearGradient(0, -60, 0, 80);
  shade.addColorStop(0, '#303237');
  shade.addColorStop(0.5, '#232529');
  shade.addColorStop(1, '#1A1B1F');
  const whiteShade = ctx.createLinearGradient(0, -10, 0, 80);
  whiteShade.addColorStop(0, '#FFFFFF');
  whiteShade.addColorStop(0.6, '#EEF0F2');
  whiteShade.addColorStop(1, '#D3D6DA');
  const solid = (draw: () => void, fill: string | CanvasGradient = '#232529') => {
    draw();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };

  smooth(outline);
  ctx.stroke();

  /** The fin's outer edge traced from a flat-art picture, as [x, y] in its pixels: up the back, round the tip and down the front to the body. */
  const FIN: [number, number][] = [[484, 500], [496, 478], [505, 455], [510, 420], [511, 380], [509, 340], [502, 300], [487, 256], [468, 212], [454, 182], [451, 165], [458, 152], [472, 147], [492, 149], [520, 158], [560, 175], [600, 199], [650, 239], [700, 293], [750, 359], [790, 412], [820, 442], [850, 461], [890, 474], [900, 480]];
  const fin = () => {
    const k = 0.175;
    const pts = FIN.map(([px, py]): [number, number] => {
      const x = -4 + (px - 486) * k;
      return [x, topAt(x) + (py - (497 - (px - 486) * 0.053)) * k + 4];
    });
    pts.push([pts[pts.length - 1][0], pts[pts.length - 1][1] + 14], [pts[0][0], pts[0][1] + 14]);
    smooth(pts);
  };
  solid(fin, '#2C2E33');
  const fb = botAt(70);
  const pectoral = () => smooth([[88, fb - 46], [90, fb - 8], [78, fb + 20], [60, fb + 40], [48, fb + 36], [52, fb + 6], [52, fb - 36]]);
  pectoral();
  ctx.stroke();
  smooth(outline);
  ctx.fillStyle = shade;
  ctx.fill();

  ctx.save();
  smooth(outline);
  ctx.clip();
  ctx.fillStyle = whiteShade;
  smooth([[204, 2], [178, 3], [160, 6], [150, 11], [126, 12], [100, 15], [90, 26], [86, 60], [84, 100], [204, 100]]);
  ctx.fill();
  smooth([[-70, botAt(-70) - 2], [-30, botAt(-30) - 9], [10, botAt(10) - 10], [44, botAt(44) - 8], [60, botAt(60)], [60, 200], [-70, 200]]);
  ctx.fill();
  ctx.fillStyle = white;
  ctx.beginPath();
  ctx.ellipse(126, -16, 21, 7.5, 0.108, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E3E9EF';
  smooth([[-2, topAt(-2) + 2], [-18, topAt(-18) + 2], [-34, topAt(-34) + 8], [-46, topAt(-46) + 18], [-34, topAt(-34) + 17], [-18, topAt(-18) + 12], [-4, topAt(-4) + 11]]);
  ctx.fill();
  ctx.restore();

  pectoral();
  ctx.fillStyle = '#26282C';
  ctx.fill();

  ctx.fillStyle = white;
  ctx.beginPath();
  ctx.arc(161, -3, 2.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0A0D14';
  ctx.beginPath();
  ctx.arc(161.3, -2.3, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

/** A shark's tail beats at this speed (slower than other fish) and its body sways this many reference px at the tail. */
const SHARK_TAIL_SPEED = 3.5;
const SHARK_BODY_SWAY = 75;
/** Width of a shark's outline, twice what shows since the fills cover the inner half. */
const SHARK_OUTLINE = 2.2;

/** Sets up drawing a shark at true proportions from a reference traced in px: `map` takes reference px into the great white's space, so every shark shares one tail, one body sway and one tail join. */
function sharkRig(ctx: CanvasRenderingContext2D, c: Creature, map: (x: number, y: number) => [number, number] = (x, y) => [x, y]) {
  const chasing = c.state === 'chase';
  ctx.scale(1 / SHARK_LENGTH, 1);
  const m = 0.1325;
  const speed = (chasing ? SHARK_TAIL_SPEED * 1.7 : SHARK_TAIL_SPEED) * sharkPace(c.tint);
  const sway = (x: number) => {
    const d = Math.min(1, Math.max(0, (x - 500) / 1250));
    return REDUCED_MOTION ? 0 : Math.sin(c.phase * speed - d * TAIL_PHASE_STEP) * d * d * SHARK_BODY_SWAY;
  };
  const at = (x: number, y: number): [number, number] => [(885 - x) * m, (y + sway(x) - 400) * m];
  const P = (x: number, y: number) => at(...map(x, y));
  const poly = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.closePath();
  };
  const smooth = (pts: [number, number][]) => {
    const mid = (a: [number, number], b: [number, number]) => P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    ctx.beginPath();
    ctx.moveTo(...mid(pts[pts.length - 1], pts[0]));
    pts.forEach((q, i) => ctx.quadraticCurveTo(...P(q[0], q[1]), ...mid(q, pts[(i + 1) % pts.length])));
    ctx.closePath();
  };
  const hinge = at(1390, 400);
  const local = ([x, y]: [number, number]): [number, number] => [at(x, y)[0] - hinge[0], at(x, y)[1] - hinge[1]];
  const tailEdge = (
    [[1360, 392], [1440, 335], [1520, 280], [1620, 218], [1700, 182], [1745, 172], [1722, 208], [1708, 244], [1650, 292], [1595, 345], [1565, 405],
      [1580, 480], [1600, 580], [1632, 670], [1560, 630], [1480, 562], [1420, 485], [1390, 448], [1360, 442], [1360, 392]] as [number, number][]
  ).map(local);
  const tailPale = ([[1360, 428], [1448, 428], [1470, 500], [1555, 598], [1628, 668], [1545, 622], [1455, 552], [1408, 475], [1390, 445], [1360, 440]] as [number, number][]).map(local);
  const swing = tailSwing(c, speed, 150);
  const trace = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
    ctx.closePath();
  };
  const tail = (color: string, pale: string) =>
    swimTail(ctx, hinge, c.phase, swing, tailEdge, color, trace, () => {
      ctx.fillStyle = pale;
      trace(tailPoints(tailPale, c.phase, swing, Math.max(...tailEdge.map(([x]) => -x))));
      ctx.fill();
    });
  const outline = (shapes: (() => void)[], color: string) => {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineWidth = SHARK_OUTLINE;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    for (const shape of shapes) {
      shape();
      ctx.stroke();
      ctx.fill();
    }
    const depth = tailDepth(c.phase, swing);
    ctx.translate(hinge[0], hinge[1]);
    ctx.scale(1 + 0.15 * depth, 1 + 0.15 * depth);
    trace(tailPoints(tailEdge, c.phase, swing));
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  };
  return { chasing, m, P, poly, smooth, tail, outline };
}

/** A great white in side view facing right, about 200 px long: a blue back over a pale belly, a tall dorsal fin, long pectoral fins and a crescent tail. Points are traced from a left-facing reference (1720 px long) and mirrored, and drawn at true proportions despite the shark's stretch. */
const GREAT_WHITE_LOOKS = [
  { fin: '#506C88', finFar: '#3F566E', shade: ['#5F7C98', '#6E8CA8', '#62819D'], tail: '#6A88A4' },
  { fin: '#5B6B7C', finFar: '#495664', shade: ['#6B7F92', '#7A8FA4', '#6F8498'], tail: '#78899A' },
  { fin: '#4E6A78', finFar: '#3C5360', shade: ['#5B7A88', '#6A8896', '#5F7F8D'], tail: '#6A8794' },
];

/** Curved scratches as start, control and end points in reference px: two crossed pairs turned differently, and two singles, on the biggest great whites. */
const GREAT_WHITE_SCARS = [
  [676, 378, 722, 384, 764, 414], [698, 436, 730, 394, 742, 352],
  [472, 344, 492, 372, 512, 416], [452, 398, 488, 372, 528, 360],
  [880, 394, 918, 366, 956, 376], [330, 410, 354, 424, 372, 452],
];

function greatWhite(ctx: CanvasRenderingContext2D, c: Creature) {
  const { chasing, m, P, poly, smooth, tail, outline } = sharkRig(ctx, c);
  const look = GREAT_WHITE_LOOKS[Math.floor(c.tint * 3) % 3];
  const fin = look.fin;
  const finFar = look.finFar;
  const belly = '#D3E3F3';

  const finFarShape = () => poly([[575, 580], [612, 596], [632, 680], [648, 746], [598, 722], [578, 650]]);
  const dorsal = () => poly([[595, 282], [640, 245], [690, 186], [740, 132], [780, 110], [797, 108], [788, 150], [790, 205], [815, 252], [850, 285], [900, 305], [700, 310], [600, 295]]);
  const underfin = () =>
    poly(([[950, 470], [1100, 440], [1090, 505], [1072, 560], [1048, 568], [1000, 545], [965, 520]] as [number, number][]).map(([x, y]) => [1025 + (x - 1025) * 0.67 + 101, 470 + (y - 470) * 0.67 - 19]));
  const ty = (y: number) => 430 + (y - 430) * 1.1;
  const th = (pts: [number, number][]): [number, number][] => pts.map(([x, y]) => [x, ty(y)]);
  const body = () =>
    smooth(
      th([
        [-14, 444], [0, 432], [26, 412], [62, 392], [150, 362], [250, 334], [330, 313], [460, 292], [600, 277], [720, 272], [860, 292], [1000, 322], [1130, 348],
        [1205, 337], [1240, 352], [1290, 380], [1390, 398], [1390, 436], [1300, 440], [1150, 462], [1000, 492], [850, 530], [700, 568], [600, 586], [500, 580],
        [400, 568], [300, 556], [215, 550], [172, 543], [148, 529], [130, 512], [116, 498], [112, 484], [104, 479], [64, 474], [26, 464], [-2, 455],
      ]),
    );
  const pectoral = () => poly([[402, 470], [402, 505], [425, 580], [465, 650], [520, 715], [575, 755], [620, 780], [604, 735], [590, 675], [584, 600], [592, 514], [596, 470]]);
  const open = 0.6 + 0.4 * (c.mouth ?? (chasing ? 1 : 0));
  const drawBody = () => {
    outline([finFarShape, dorsal, underfin, body, pectoral], '#2C3E52');

    ctx.fillStyle = finFar;
    finFarShape();
    ctx.fill();
    ctx.fillStyle = fin;
    dorsal();
    ctx.fill();
    ctx.fillStyle = '#B4C6D8';
    underfin();
    ctx.fill();

    const shade = ctx.createLinearGradient(0, P(0, ty(270))[1], 0, P(0, ty(590))[1]);
    shade.addColorStop(0, look.shade[0]);
    shade.addColorStop(0.35, look.shade[1]);
    shade.addColorStop(1, look.shade[2]);
    ctx.fillStyle = shade;
    body();
    ctx.fill();
    ctx.save();
    body();
    ctx.clip();
    ctx.fillStyle = belly;
    poly(th([[112, 484], [210, 490], [300, 497], [420, 510], [590, 514], [800, 500], [1000, 470], [1200, 442], [1450, 428], [1450, 720], [112, 720]]));
    ctx.fill();
    ctx.restore();

    tail(look.tail, belly);

    ctx.fillStyle = shade;
    pectoral();
    ctx.fill();

    ctx.strokeStyle = 'rgba(20,35,60,0.5)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const x = 352 + i * 16;
      ctx.beginPath();
      ctx.moveTo(...P(x, ty(388)));
      ctx.quadraticCurveTo(...P(x - 8, ty(435)), ...P(x, ty(482)));
      ctx.stroke();
    }

    if (Math.floor(c.tint * 3) % 3 === 2) {
      ctx.save();
      body();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 0.9;
      ctx.lineCap = 'round';
      for (const [x1, y1, cx, cy, x2, y2] of GREAT_WHITE_SCARS) {
        ctx.beginPath();
        ctx.moveTo(...P(x1, ty(y1)));
        ctx.quadraticCurveTo(...P(cx, ty(cy)), ...P(x2, ty(y2)));
        ctx.stroke();
      }
      ctx.restore();
    }

    const [ex, ey] = P(106, ty(409));
    const eyeR = (chasing ? 19 : 15) * m;
    ctx.fillStyle = '#0A0D14';
    ctx.beginPath();
    ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - eyeR * 0.35, ey - eyeR * 0.35, eyeR * 0.3, 0, Math.PI * 2);
    ctx.fill();
  };
  const [hx, hy] = P(210, 498);
  const ulip: [number, number][] = [[104, 484], [125, 479], [150, 478], [180, 484], [210, 498]];
  const jtop: [number, number][] = [[114, 490], [130, 496], [155, 502], [182, 506], [210, 498]];
  const along = (pts: [number, number][], x: number) => {
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
    }
    return pts[pts.length - 1][1];
  };
  const edge = (pts: [number, number][]) => {
    ctx.strokeStyle = '#2C3E52';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.stroke();
  };
  const teeth = (lip: [number, number][], dir: 1 | -1, shift: number, len: number, from = 0) => {
    ctx.fillStyle = '#FFFFFF';
    for (let i = 0; i < 7; i++) {
      const x = 106 + shift + i * 14;
      if (x < from) continue;
      const y0 = along(lip, x);
      const y1 = along(lip, x + 11);
      poly([[x, y0], [x + 11, y1], [x + 5.5, (y0 + y1) / 2 + dir * len]]);
      ctx.fill();
    }
  };
  const pivot = (angle: number, draw: () => void) => {
    ctx.save();
    if (angle < 0) ctx.translate(0, angle * 40 * m);
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    ctx.translate(-hx, -hy);
    draw();
    ctx.restore();
  };
  const piece = (region: [number, number][]) => {
    ctx.save();
    poly(region);
    ctx.clip();
    drawBody();
    ctx.restore();
  };

  pivot(-open * 0.15, () => {
    piece([[-300, -300], [213, -300], [213, 498], ...[...ulip].reverse(), [104, 482], [-300, 482]]);
    edge(ulip);
    teeth(ulip, 1, 0, 12, 106);
  });
  pivot(open * 0.35, () => {
    piece([...jtop, [213, 498], [213, 900], [114, 900]]);
    edge(jtop);
    teeth(jtop, -1, 7, 10, 116);
  });
  piece([[213, -300], [2000, -300], [2000, 900], [213, 900]]);
}

/** Hammerhead shades by third of the tint: a touch lighter, the usual grey (also the skin's), and a touch darker. */
const HAMMERHEAD_LOOKS = [
  { fin: '#7C8196', finFar: '#686D81', back: '#9399AE', mid: '#9DA3B6', low: '#989EB3' },
  { fin: '#6E7388', finFar: '#5A5F73', back: '#848AA0', mid: '#8E94A8', low: '#8A90A5' },
  { fin: '#606579', finFar: '#4E5367', back: '#757B92', mid: '#7E8499', low: '#7B8196' },
];

function hammerhead(ctx: CanvasRenderingContext2D, c: Creature) {
  const { chasing, m, P, poly, smooth, tail, outline } = sharkRig(ctx, c, (x, y) => [1770 - x, y - 40]);
  const look = HAMMERHEAD_LOOKS[Math.floor(c.tint * 3) % 3];
  const { fin, finFar } = look;
  const belly = '#EAF0F7';

  const dorsal = () => poly([[1062, 325], [1075, 250], [1082, 190], [1100, 170], [1140, 178], [1190, 225], [1240, 290], [1290, 328], [1180, 340], [1100, 335]]);
  const dorsal2 = () => poly([[590, 420], [598, 345], [615, 332], [680, 352], [760, 385], [700, 412], [640, 422]]);
  const body = () =>
    smooth([
      [385, 432], [480, 428], [600, 412], [760, 380], [900, 352], [1070, 322], [1280, 325], [1450, 368], [1580, 418], [1632, 436], [1618, 395],
      [1625, 362], [1665, 350], [1710, 358], [1738, 388], [1744, 430], [1722, 470], [1708, 505], [1726, 555], [1728, 600], [1700, 630], [1645, 633],
      [1598, 615], [1584, 590], [1598, 540], [1560, 538], [1450, 560], [1300, 582], [1200, 588], [1000, 568], [860, 535], [700, 512], [540, 498],
      [440, 488], [385, 478],
    ]);
  const anal = () => poly([[575, 545], [595, 505], [670, 515], [620, 534]]);
  const pelvic = () => poly([[800, 572], [850, 540], [920, 510], [950, 520], [1000, 548], [950, 575], [880, 585], [820, 585]]);
  const pectoral = () => poly([[1205, 540], [1195, 600], [1185, 660], [1165, 750], [1215, 720], [1290, 660], [1330, 590], [1335, 545]]);
  outline([dorsal, dorsal2, body, anal, pelvic, pectoral], '#2F3345');

  ctx.fillStyle = fin;
  dorsal();
  ctx.fill();
  dorsal2();
  ctx.fill();

  const shade = ctx.createLinearGradient(0, P(0, 170)[1], 0, P(0, 635)[1]);
  shade.addColorStop(0, look.back);
  shade.addColorStop(0.4, look.mid);
  shade.addColorStop(1, look.low);
  ctx.fillStyle = shade;
  body();
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = belly;
  poly([[385, 470], [500, 485], [700, 508], [850, 530], [1000, 543], [1200, 548], [1330, 548], [1450, 540], [1560, 520], [1594, 512], [1594, 700], [385, 700]]);
  ctx.fill();
  ctx.restore();

  tail(look.low, belly);

  if (Math.floor(c.tint * 3) % 3 === 2) {
    const lag = c.phase * 2;
    const pts: [number, number][] = [];
    for (let x = 1286; x > 1068; x -= 24) pts.push(P(x, 322 - ((1286 - x) / 218) * 4));
    for (let i = 0; i <= 9; i++) {
      const wave = REDUCED_MOTION ? 0 : Math.sin(lag - i * 0.7) * i * 3.5;
      pts.push(P(1068 - i * 34, 316 + i * i * 0.5 + wave));
    }
    const rope = (path: [number, number][]) => {
      const line = () => {
        ctx.beginPath();
        path.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
      };
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#3A2A1C';
      ctx.lineWidth = 2.6;
      line();
      ctx.stroke();
      ctx.strokeStyle = '#7A5C3C';
      ctx.setLineDash([0.9, 1.5]);
      line();
      ctx.stroke();
      ctx.setLineDash([]);
    };
    rope(pts);
    rope([P(1256, 306), P(1160, 300), P(1070, 290)]);
    ctx.lineCap = 'round';
    const [ex, ey] = pts[pts.length - 1];
    const [px, py] = pts[pts.length - 2];
    const dir = Math.atan2(ey - py, ex - px);
    ctx.strokeStyle = '#5A4430';
    ctx.lineWidth = 0.5;
    for (let k = -2; k <= 2; k++) {
      const a = dir + k * 0.32 + (REDUCED_MOTION ? 0 : Math.sin(lag * 1.3 + k) * 0.15);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(a) * (3.2 + (k % 2 ? 0.8 : 0)), ey + Math.sin(a) * (3.2 + (k % 2 ? 0.8 : 0)));
      ctx.stroke();
    }
    const [kx, ky] = pts[0];
    ctx.fillStyle = '#3A2A1C';
    ctx.beginPath();
    ctx.arc(kx, ky, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = finFar;
  anal();
  ctx.fill();
  ctx.fillStyle = fin;
  pelvic();
  ctx.fill();
  pectoral();
  ctx.fill();

  ctx.strokeStyle = 'rgba(30,35,55,0.5)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const x = 1360 + i * 28;
    ctx.beginPath();
    ctx.moveTo(...P(x, 470));
    ctx.quadraticCurveTo(...P(x + 6, 498), ...P(x, 526));
    ctx.stroke();
  }

  if (chasing) {
    ctx.fillStyle = '#7A2E3B';
    poly([[1525, 548], [1600, 522], [1618, 560]]);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    for (const x of [1560, 1584]) {
      poly([[x, 534], [x + 14, 530], [x + 8, 550]]);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(30,35,55,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(...P(1550, 540));
    ctx.quadraticCurveTo(...P(1580, 535), ...P(1600, 520));
    ctx.stroke();
  }

  const [ex, ey] = P(1660, 603);
  const eyeR = (chasing ? 20 : 17) * m;
  ctx.fillStyle = '#EAF0F7';
  ctx.beginPath();
  ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0A0D14';
  ctx.beginPath();
  ctx.arc(ex, ey, eyeR * 0.6, 0, Math.PI * 2);
  ctx.fill();
}

/** How far the shark's body sways sideways at `x` in its skin's local space, and which way it slopes there, so things strapped on can follow it. */
export function hammerheadSway(phase: number, size: number, x: number, chasing = false) {
  if (REDUCED_MOTION) return { y: 0, angle: 0 };
  const m = 0.1325;
  const k = SKIN_SHARK_SCALE * size * HAMMERHEAD_SCALE;
  const speed = chasing ? SHARK_TAIL_SPEED * 1.7 : SHARK_TAIL_SPEED;
  const at = (lx: number) => {
    const d = Math.min(1, Math.max(0, (1770 - (885 + lx / (m * k)) - 500) / 1250));
    return Math.sin(phase * speed - d * TAIL_PHASE_STEP) * d * d * SHARK_BODY_SWAY * m * k;
  };
  return { y: at(x), angle: Math.atan2(at(x + 1) - at(x - 1), 2) };
}

/** The hammerhead creature's own drawing as the player's skin, facing right and centered on the origin; `phase` drives the tail and `chasing` opens the mouth. */
export function drawHammerheadSkin(ctx: CanvasRenderingContext2D, phase: number, size: number, chasing = false) {
  const c = { kind: 'hammerhead', x: 0, y: 0, vx: 0, vy: 0, facing: 1, state: chasing ? 'chase' : 'idle', phase: phase / sharkPace(0.5), tint: 0.5 } as Creature;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.scale(SHARK_LENGTH * SKIN_SHARK_SCALE * size, SKIN_SHARK_SCALE * size);
  ctx.scale(HAMMERHEAD_SCALE, HAMMERHEAD_SCALE);
  hammerhead(ctx, c);
  ctx.restore();
}

interface SquidPalette {
  arm: string;
  body: string;
  spot: string;
  sucker: string;
  /** The darker dots covering a spotted squid; plain squid have none. */
  speckle?: string;
}
const SQUID_PALETTE: SquidPalette = { arm: '#C94660', body: '#E0607E', spot: '#CC5573', sucker: '#E58AA0' };
const COLOSSAL_PALETTE: SquidPalette = { arm: '#7E2A45', body: '#9C3858', spot: '#873050', sucker: '#A8566F' };
const GIANT_PALETTE: SquidPalette = { arm: '#5E3A6E', body: '#764A87', spot: '#65407A', sucker: '#9370A3' };
const GIANT_SPOTTED: SquidPalette = { arm: '#6B4478', body: '#855A92', spot: '#6B4579', sucker: '#A586B0', speckle: '#3A2147' };
const SQUID_SPOTTED: SquidPalette = { arm: '#D96B69', body: '#EA7F78', spot: '#C4605F', sucker: '#E9A19B', speckle: '#8E3A47' };
const COLOSSAL_SPOTTED: SquidPalette = { arm: '#8A3A44', body: '#A74C4C', spot: '#8A3C40', sucker: '#B76F70', speckle: '#4F1F2B' };
/** How many segments each of a squid's ten limbs has: eight arms, and two long tentacles (3 and 6) that are set separately. */
const SHORT_ARM_LEN = [6, 4, 7, 0, 5, 4, 0, 6, 5, 7];
/** Squid with a tint above this are the spotted kind. */
const SPOTTED_TINT = 0.7;
/** Seconds a torn-off tentacle takes to fade as it sinks. */
export const SQUID_PIECE_LIFE = 45;
/** Seconds a sperm whale chews after eating a squid. */
export const CHEW_TIME = 5;

/** What a chewing sperm whale still has in its mouth: a bit of tentacle, drawn behind the whale so it shows through the gap between the jaws and slides back into its body. */
export function drawChew(ctx: CanvasRenderingContext2D, c: Creature) {
  const ch = c.chew;
  if (!ch) return;
  const f = Math.min(1, ch.t / CHEW_TIME);
  const slide = (g: number) => g * g * (3 - 2 * g);
  const e = slide(f);
  const trail = slide(Math.max(0, f - 0.15) / 0.85);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(c.facing * WHALE_SCALE, WHALE_SCALE);
  ctx.rotate(whalePitch(c));
  ctx.save();
  ctx.translate(205 - 110 * trail, 52 - 30 * trail);
  ctx.scale(1 - 0.35 * trail, 1 - 0.35 * trail);
  drawSquidPiece(ctx, { kind: ch.kind, spotted: ch.spotted, x: 0, y: 0, vx: 0, vy: 0, rot: Math.PI / 2 + Math.sin(ch.t * 3) * 0.25, vr: 0, len: 40, width: 7, t: ch.t * 0.4, sway: ch.t * 0.4, rest: false, phase: 0 });
  ctx.restore();
  ctx.translate(205 - 110 * e, 44 - 30 * e);
  ctx.rotate(Math.PI / 2 + Math.sin(ch.t * 2.5) * 0.08);
  const k = 0.36 * (1 - 0.35 * e);
  ctx.scale(k, k);
  ctx.translate(0, 55);
  ctx.beginPath();
  ctx.rect(-40, -100, 80, 72);
  ctx.clip();
  const big = ch.kind === 'colossal';
  const pal = big ? (ch.spotted ? COLOSSAL_SPOTTED : COLOSSAL_PALETTE) : ch.spotted ? GIANT_SPOTTED : GIANT_PALETTE;
  squid(ctx, c, pal, 11, big ? 0 : 26, big ? 1 : 0.88, 'body');
  ctx.restore();
}

/** A tentacle torn off a squid: a short tapered length of arm with a few suckers, lying along local +y, wavering as it sinks. */
export function drawSquidPiece(ctx: CanvasRenderingContext2D, p: SquidPiece) {
  const pal = p.kind === 'colossal' ? (p.spotted ? COLOSSAL_SPOTTED : COLOSSAL_PALETTE) : p.spotted ? GIANT_SPOTTED : GIANT_PALETTE;
  const n = 7;
  const at = (i: number): [number, number] => [Math.sin(p.sway * 2.2 + p.phase + i * 0.8) * p.len * 0.05 * i, (p.len * i) / n];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = Math.min(1, (SQUID_PIECE_LIFE - p.t) / 8);
  ctx.lineCap = 'round';
  ctx.strokeStyle = pal.arm;
  for (let i = 0; i < n; i++) {
    ctx.lineWidth = p.width * (1 - (i / n) * 0.65);
    ctx.beginPath();
    ctx.moveTo(...at(i));
    ctx.lineTo(...at(i + 1));
    ctx.stroke();
  }
  ctx.fillStyle = pal.sucker;
  for (let i = 1; i < n; i++) {
    const [x, y] = at(i);
    ctx.beginPath();
    ctx.arc(x + (i % 2 ? 1 : -1) * p.width * 0.18, y, p.width * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Fixed speckle positions over the mantle, fins and head of a spotted squid. */
const SQUID_SPECKLES = (() => {
  const r = mulberry32(41);
  const dots: [number, number, number][] = [];
  const finHalf = (y: number) => (y < -48 ? (30 * (y + 84)) / 36 : 30 - (y + 48) * 1.3);
  const mantleHalf = (y: number) => 12 + ((y + 44) / 40) * 6;
  const add = (n: number, y0: number, y1: number, half: (y: number) => number) => {
    for (let i = 0; i < n; i++) {
      const y = y0 + r() * (y1 - y0);
      dots.push([(r() * 2 - 1) * half(y) * 0.85, y, 0.7 + r() * 1.1]);
    }
  };
  add(26, -80, -36, finHalf);
  add(34, -44, -6, mantleHalf);
  for (let i = 0; i < 8; i++) dots.push([(r() * 2 - 1) * 3.5, -2 + r() * 14, 0.7 + r() * 0.7]);
  return dots;
})();

function squid(ctx: CanvasRenderingContext2D, c: Creature, pal: SquidPalette = SQUID_PALETTE, tentacleLen = 11, finExtra = 0, finWidth = 1, part: DrawPart = 'all') {
  const lunging = c.state === 'lunge';
  ctx.strokeStyle = pal.arm;
  for (let i = 0; i < (part === 'body' ? 0 : 10); i++) {
    const x0 = -16 + i * (32 / 9);
    const long = i === 3 || i === 6;
    const len = long ? tentacleLen : SHORT_ARM_LEN[i];
    const whip = long && tentacleLen > 11;
    ctx.lineWidth = long ? 4 : 6;
    ctx.beginPath();
    ctx.moveTo(x0, 14);
    const pts: [number, number][] = [];
    for (let s = 1; s <= len; s++) {
      const spread = lunging ? 0.3 : 1;
      const x = whip
        ? x0 * (1 + Math.min(s, 9) * 0.12 * spread) + Math.sign(x0) * s * 0.5 + Math.sin(c.phase * 3 + s * 0.35) * Math.min(s, 16) * 0.7
        : x0 * (1 + s * 0.12 * spread) + Math.sin(c.phase * 4 + s * 0.8 + i) * s * 0.9;
      ctx.lineTo(x, 14 + s * 11);
      pts.push([x, 14 + s * 11]);
    }
    ctx.stroke();
    const tip = pts[pts.length - 1];
    if (long) {
      ctx.fillStyle = pal.arm;
      ctx.beginPath();
      ctx.ellipse(tip[0], tip[1], 5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (pal.speckle) {
      ctx.fillStyle = pal.speckle;
      pts.forEach(([px, py], k) => {
        ctx.beginPath();
        ctx.arc(px - 1, py - 4, 0.9, 0, Math.PI * 2);
        ctx.fill();
        if (k % 2) {
          ctx.beginPath();
          ctx.arc(px + 1.2, py + 2, 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
    ctx.fillStyle = pal.sucker;
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * 0.7;
    pts.forEach(([px, py], k) => {
      if (k < 2) return;
      const side = (k % 2 ? 1 : -1) * (long ? 1.2 : 1.8);
      ctx.beginPath();
      ctx.arc(px + side, py + Math.sin(i * 5.1 + k * 2.3) * 3, long ? 1.1 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    });
    if (long) {
      for (const [dx, dy] of [[-1.8, -4], [1.6, -1], [-1.4, 2.5], [1.4, 5]]) {
        ctx.beginPath();
        ctx.arc(tip[0] + dx, tip[1] + dy, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = alpha;
  }
  if (part === 'arms') return;
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.moveTo(0, -84 - finExtra);
  ctx.quadraticCurveTo(24 * finWidth, -70 - finExtra * 0.3, 30 * finWidth, -48);
  ctx.quadraticCurveTo(22 * finWidth, -40, 12, -34);
  ctx.lineTo(-12, -34);
  ctx.quadraticCurveTo(-22 * finWidth, -40, -30 * finWidth, -48);
  ctx.quadraticCurveTo(-24 * finWidth, -70 - finExtra * 0.3, 0, -84 - finExtra);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-13, -44);
  ctx.bezierCurveTo(-22, -30, -20, -14, -15, -4);
  ctx.lineTo(15, -4);
  ctx.bezierCurveTo(20, -14, 22, -30, 13, -44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 5, 17, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  if (pal.speckle) {
    ctx.fillStyle = pal.speckle;
    for (const [x, y, r] of SQUID_SPECKLES) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = pal.spot;
  ctx.beginPath();
  ctx.moveTo(0, -80 - finExtra);
  ctx.lineTo(0, -34);
  ctx.moveTo(-15, -4);
  ctx.quadraticCurveTo(0, 2, 15, -4);
  ctx.stroke();
  ctx.fillStyle = pal.spot;
  for (const [x, y, r] of [
    [-7, -26, 3.2],
    [6, -18, 2.4],
    [-3, -12, 2],
    [8, -30, 1.8],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const x of [-10, 10]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, 5, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1B2238';
    ctx.beginPath();
    ctx.arc(x, 5, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

const ANGLER_PALETTES = [
  { skin: '#C45F2F', belly: '#DDA474', fin: '#8CA3BF', ray: '#6C86A8' },
  { skin: '#1F2D52', belly: '#5A6C8F', fin: '#4F6A9A', ray: '#3A5282' },
  { skin: '#27506B', belly: '#6F96A8', fin: '#5B8DA6', ray: '#427590' },
];

/** An anglerfish about 120 px long before its scale, facing right: a deep orange body with a big gaping mouth (the sea shows through), a pale lower jaw, a lure on a curved stalk and blue fins. Points are traced from a left-facing side view (1550 px long) and mirrored. */
function angler(ctx: CanvasRenderingContext2D, c: Creature) {
  const dead = c.state === 'dead';
  const sc = anglerScale(c.tint);
  ctx.scale(sc, sc);
  ctx.rotate(Math.PI * deadFlip(c));
  if (dead) ctx.globalAlpha = deadFade(c);
  const k = 0.085;
  const P = (x: number, y: number): [number, number] => [(860 - x) * k, (y - 500) * k];
  const poly = (pts: [number, number][]) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
    ctx.closePath();
  };
  const smooth = (pts: [number, number][]) => {
    const m = (a: [number, number], b: [number, number]) => P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    ctx.beginPath();
    ctx.moveTo(...m(pts[pts.length - 1], pts[0]));
    pts.forEach((p, i) => ctx.quadraticCurveTo(...P(p[0], p[1]), ...m(p, pts[(i + 1) % pts.length])));
    ctx.closePath();
  };
  const open = dead ? 0.02 : 0.07 + Math.sin(c.phase * 2) * 0.05;
  const { skin, belly, fin, ray } = ANGLER_PALETTES[Math.floor(c.tint * ANGLER_PALETTES.length) % ANGLER_PALETTES.length];

  const hinge = P(1120, 460);
  const local = (x: number, y: number): [number, number] => [P(x, y)[0] - hinge[0], P(x, y)[1] - hinge[1]];
  const tailEdge: [number, number][] = [
    [1100, 400], [1220, 372], [1330, 345], [1440, 335], [1520, 355], [1550, 405], [1535, 440], [1470, 462], [1400, 490], [1385, 522],
    [1415, 560], [1445, 615], [1452, 640], [1420, 690], [1345, 712], [1270, 680], [1190, 620], [1130, 560], [1100, 525], [1090, 460],
  ].map(([x, y]) => local(x, y));
  const rayEnds = ([[1500, 372], [1520, 420], [1440, 470], [1420, 560], [1430, 640], [1360, 700], [1260, 660]] as [number, number][]).map(([x, y]) => local(x, y));
  const swing = dead ? { speed: 6, maxAngle: 0 } : tailSwing(c, 6, 60);
  swimTail(
    ctx,
    hinge,
    c.phase,
    swing,
    tailEdge,
    fin,
    (pts) => {
      const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      ctx.beginPath();
      ctx.moveTo(...mid(pts[pts.length - 1], pts[0]));
      pts.forEach((q, i) => ctx.quadraticCurveTo(...q, ...mid(q, pts[(i + 1) % pts.length])));
      ctx.closePath();
    },
    () => {
      ctx.strokeStyle = ray;
      ctx.lineWidth = 1;
      for (const [ex, ey] of tailPoints(rayEnds, c.phase, swing)) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
    },
  );

  ctx.fillStyle = fin;
  poly([[615, 197], [748, 146], [765, 178], [795, 178], [810, 200], [905, 225], [920, 248], [970, 248], [985, 268], [1030, 285], [1045, 330], [1070, 365], [1000, 340], [800, 265], [650, 215]]);
  ctx.fill();
  poly([[900, 640], [950, 628], [1008, 655], [1022, 690], [1030, 712], [960, 725], [900, 735], [840, 740], [778, 745], [800, 715], [850, 680]]);
  ctx.fill();

  ctx.strokeStyle = '#6B5A78';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(...P(490, 224));
  ctx.bezierCurveTo(...P(465, 130), ...P(330, 60), ...P(210, 92));
  ctx.bezierCurveTo(...P(150, 108), ...P(118, 150), ...P(116, 205));
  ctx.stroke();
  ctx.fillStyle = '#B9B2A0';
  ctx.beginPath();
  const [lx, ly] = P(115, 228);
  ctx.roundRect(lx - LURE_W / sc / 2, ly - LURE_H / sc / 2, LURE_W / sc, LURE_H / sc, LURE_W / sc / 2);
  ctx.fill();

  const body = () =>
    smooth([
      [335, 328], [380, 290], [440, 250], [510, 215], [580, 198], [650, 200], [740, 225], [850, 268], [950, 315], [1040, 358], [1110, 392],
      [1160, 440], [1150, 500], [1100, 525], [1030, 550], [960, 580], [900, 630], [840, 700], [760, 765], [660, 805], [560, 815],
      [470, 805], [400, 775], [365, 725], [440, 690], [525, 646], [490, 560], [455, 480], [410, 400], [360, 350],
    ]);
  ctx.fillStyle = skin;
  body();
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.moveTo(...P(330, 690));
  ctx.lineTo(...P(440, 640));
  ctx.lineTo(...P(525, 640));
  ctx.quadraticCurveTo(...P(660, 700), ...P(560, 830));
  ctx.lineTo(...P(380, 830));
  ctx.lineTo(...P(320, 740));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,225,185,0.22)';
  for (const [x, y, r] of [[560, 300, 60], [760, 360, 70], [650, 520, 55], [880, 470, 50], [1000, 450, 40], [770, 600, 45], [470, 420, 40]]) {
    ctx.beginPath();
    ctx.ellipse(...P(x, y), r * k, r * k * 0.8, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = '#F4F1FF';
  for (let i = 0; i < 7; i++) {
    const u = i / 6;
    const bx = 350 + u * 125 - Math.sin(u * Math.PI) * -10;
    const by = 345 + u * 190;
    const len = 120 - u * 40;
    poly([[bx, by], [bx + 26, by + 26], [bx - 0.75 * len, by + 0.66 * len]]);
    ctx.fill();
  }

  ctx.save();
  const [hx, hy] = P(525, 646);
  ctx.translate(hx, hy);
  ctx.rotate(open);
  ctx.translate(-hx, -hy);
  ctx.fillStyle = '#F4F1FF';
  for (let i = 0; i < 5; i++) {
    const bx = 215 + i * 62;
    const by = 506 + i * 26;
    poly([[bx, by + 6], [bx + 34, by + 14], [bx + 20, by - 58]]);
    ctx.fill();
  }
  ctx.fillStyle = belly;
  poly([[172, 497], [260, 503], [370, 550], [470, 620], [525, 648], [470, 720], [375, 732], [330, 697], [260, 615], [200, 540], [172, 508]]);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#46301F';
  ctx.beginPath();
  ctx.arc(...P(542, 358), 76 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E9E5D8';
  ctx.beginPath();
  ctx.arc(...P(542, 358), 60 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(...P(520, 338), 16 * k, 0, Math.PI * 2);
  ctx.fill();
}

/** The lure bulb is drawn after the darkness pass so it glows. */
export function drawLureBulb(ctx: CanvasRenderingContext2D, x: number, y: number, glow = 1) {
  if (glow <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = glow;
  ctx.shadowColor = '#FFF3A3';
  ctx.shadowBlur = 8 * glow;
  ctx.fillStyle = '#FFF6B8';
  ctx.beginPath();
  ctx.roundRect(x - LURE_W / 2, y - LURE_H / 2, LURE_W, LURE_H, LURE_W / 2);
  ctx.fill();
  ctx.restore();
}

/** The leviathan's bioluminescence in world coordinates: its eyes and the rows of lights down both sides of its body. */
export function leviathanGlows(c: Creature) {
  const { n, at, radius } = leviathanSpine(c);
  const glows: { x: number; y: number; r: number; core: number; power: number }[] = [];
  const power = c.glow ?? 1;
  if (power < 0.02) return glows;
  const cos = Math.cos(c.angle);
  const sin = Math.sin(c.angle);
  for (const side of [-1, 1]) {
    const ex = 34 * MS;
    const ey = side * 62 * MS;
    glows.push({ x: c.x + ex * cos - ey * sin, y: c.y + ex * sin + ey * cos, r: 150, core: 11 * MS, power });
  }
  for (let k = 4; k < n; k += 5) {
    const p = at(k);
    const r = radius(k);
    for (const side of [-1, 1]) {
      glows.push({ x: c.x + p.x + p.nx * side * r * 0.6, y: c.y + p.y + p.ny * side * r * 0.6, r: Math.max(50, r * 0.7), core: Math.max(3, r * 0.07), power });
    }
  }
  return glows;
}

export function drawLeviathanGlows(ctx: CanvasRenderingContext2D, glows: ReturnType<typeof leviathanGlows>, t: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glows.forEach((g, i) => {
    const pulse = (0.8 + 0.2 * Math.sin(t * 1.5 + i * 0.7)) * g.power;
    const halo = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r * 0.6);
    halo.addColorStop(0, `rgba(200,225,245,${0.175 * pulse})`);
    halo.addColorStop(1, 'rgba(200,225,245,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(240,248,255,${0.425 * pulse})`;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.core, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}
