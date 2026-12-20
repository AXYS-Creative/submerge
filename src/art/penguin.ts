import { mixColor } from '../util';
import { PENGUIN_STAND_SCALE } from '../data/creatures';

const NIGHT = '#0B1430';
const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const INK = '#1C2036';
const WING = '#2B3050';
const BELLY = '#F4F1E6';
const GOLD = '#F2B53A';
const PALE_GOLD = '#F8DE86';
const BEAK = '#F28A2E';
const DOWN = '#AEB1BB';
const DOWN_SHADE = '#8E929F';
const DOWN_LIGHT = '#C8CAD2';

const tone = (c: string, night: number) => (night > 0 ? mixColor(c, NIGHT, night * 0.7) : c);

/** The swimming emperor is traced from a flat-art reference in its own pixels (about 450 long, facing right, centered near (285, 130)) and shrunk to 100 units long: an oval torpedo, black above and white below, a golden patch curving round the neck and one flipper along its side. */
export function drawPenguinSwim(ctx: CanvasRenderingContext2D, phase: number) {
  const beat = REDUCED_MOTION ? 0 : Math.sin(phase * 5);
  const k = 100 / 450;
  const inked = () => {
    ctx.strokeStyle = '#080A12';
    ctx.lineWidth = 9;
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.rotate(REDUCED_MOTION ? 0 : Math.sin(phase * 2.5) * 0.03);
  ctx.scale(k, k);
  ctx.translate(-285, -130);

  // tail tuft
  ctx.fillStyle = '#4A4C57';
  ctx.beginPath();
  ctx.moveTo(74, 160);
  ctx.bezierCurveTo(60, 176, 60, 196, 72, 206);
  ctx.bezierCurveTo(88, 198, 100, 188, 108, 176);
  ctx.closePath();
  ctx.fill();
  inked();

  const body = () => {
    ctx.beginPath();
    ctx.moveTo(62, 152);
    ctx.bezierCurveTo(100, 118, 160, 82, 230, 62);
    ctx.bezierCurveTo(290, 48, 350, 44, 392, 40);
    ctx.bezierCurveTo(420, 36, 452, 46, 470, 58);
    ctx.lineTo(474, 78);
    ctx.bezierCurveTo(470, 95, 455, 112, 440, 126);
    ctx.bezierCurveTo(425, 160, 400, 190, 350, 208);
    ctx.bezierCurveTo(290, 224, 190, 228, 130, 212);
    ctx.bezierCurveTo(95, 202, 70, 182, 62, 152);
    ctx.closePath();
  };
  // the flipper's outline goes under the body so no line cuts into it
  ctx.save();
  ctx.translate(332, 148);
  ctx.rotate(beat * 0.1);
  ctx.translate(-332, -148);
  ctx.beginPath();
  ctx.moveTo(332, 136);
  ctx.bezierCurveTo(290, 142, 215, 150, 148, 180);
  ctx.bezierCurveTo(190, 188, 272, 184, 338, 170);
  ctx.bezierCurveTo(354, 160, 352, 144, 332, 136);
  ctx.closePath();
  ctx.restore();
  ctx.strokeStyle = '#080A12';
  ctx.lineWidth = 18;
  ctx.stroke();

  const back = ctx.createLinearGradient(0, 40, 0, 200);
  back.addColorStop(0, '#242836');
  back.addColorStop(0.5, '#151821');
  back.addColorStop(1, '#10121A');
  ctx.fillStyle = back;
  body();
  ctx.fill();

  ctx.save();
  body();
  ctx.clip();
  const belly = ctx.createLinearGradient(0, 120, 0, 230);
  belly.addColorStop(0, '#FFFFFF');
  belly.addColorStop(1, '#D6DAE2');
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.moveTo(40, 152);
  ctx.bezierCurveTo(100, 172, 190, 176, 262, 170);
  ctx.bezierCurveTo(330, 162, 372, 140, 400, 118);
  ctx.lineTo(450, 130);
  ctx.lineTo(450, 240);
  ctx.lineTo(40, 240);
  ctx.closePath();
  ctx.fill();
  const gold = ctx.createLinearGradient(350, 60, 420, 200);
  gold.addColorStop(0, '#F2A81C');
  gold.addColorStop(0.6, '#FBCB3A');
  gold.addColorStop(1, 'rgba(255,232,120,0.85)');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(350, 64);
  ctx.bezierCurveTo(366, 62, 384, 76, 394, 96);
  ctx.bezierCurveTo(408, 114, 430, 122, 446, 126);
  ctx.bezierCurveTo(436, 164, 412, 192, 372, 212);
  ctx.bezierCurveTo(374, 176, 366, 140, 358, 112);
  ctx.bezierCurveTo(354, 94, 350, 80, 350, 64);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  body();
  inked();

  // eye and beak
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(437, 64, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10121A';
  ctx.beginPath();
  ctx.arc(439, 65, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F2A23A';
  ctx.beginPath();
  ctx.moveTo(466, 54);
  ctx.bezierCurveTo(484, 55, 503, 63, 511, 69);
  ctx.bezierCurveTo(498, 76, 482, 80, 466, 78);
  ctx.closePath();
  ctx.fill();
  inked();

  // flipper along the side
  ctx.save();
  ctx.translate(332, 148);
  ctx.rotate(beat * 0.1);
  ctx.translate(-332, -148);
  ctx.fillStyle = '#3B3E48';
  ctx.beginPath();
  ctx.moveTo(332, 136);
  ctx.bezierCurveTo(290, 142, 215, 150, 148, 180);
  ctx.bezierCurveTo(190, 188, 272, 184, 338, 170);
  ctx.bezierCurveTo(354, 160, 352, 144, 332, 136);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** What a standing penguin is doing; `look` swings its head from level (0) down toward the ice (1). */
export interface PenguinPose {
  chick: boolean;
  look: number;
  /** How far the flipper is turned from rest, in radians. */
  flap?: number;
  /** Seconds-ish clock for the little sway; leave 0 for a still one. */
  phase: number;
  night: number;
}

/** A standing emperor adult or chick facing +x with its feet at the origin, about 100 units tall for an adult and 46 for a chick. */
export function drawPenguinStand(ctx: CanvasRenderingContext2D, p: PenguinPose) {
  const sway = REDUCED_MOTION ? 0 : Math.sin(p.phase * 1.3) * 0.012;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.rotate(sway);
  if (p.chick) chick(ctx, p);
  else adult(ctx, p);
  ctx.restore();
}

/** The adult is traced in the reference picture's own pixels (it faces left there, about 340 px tall with its feet on y 395) and mirrored and shrunk to 100 units tall. */
function adult(ctx: CanvasRenderingContext2D, { look, night, flap = 0 }: PenguinPose) {
  const ink = tone('#1B1F35', night);
  const belly = tone('#FBF6E4', night);
  const gold = tone('#F0A828', night);
  const pale = tone('#F7D96A', night);
  const k = 100 / 340;
  ctx.save();
  ctx.rotate(look * 0.14);
  ctx.scale(-k, k);
  ctx.translate(-215, -395);

  const figure = () => {
  // far flipper edge showing past the belly
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(151, 196);
  ctx.bezierCurveTo(142, 214, 142, 252, 151, 286);
  ctx.bezierCurveTo(156, 262, 156, 224, 151, 196);
  ctx.closePath();
  ctx.fill();

  const body = () => {
    ctx.beginPath();
    ctx.moveTo(158, 66);
    ctx.bezierCurveTo(176, 55, 207, 53, 226, 66);
    ctx.bezierCurveTo(243, 77, 249, 100, 254, 122);
    ctx.bezierCurveTo(284, 160, 298, 215, 299, 290);
    ctx.bezierCurveTo(300, 332, 303, 362, 317, 389);
    ctx.lineTo(236, 393);
    ctx.lineTo(196, 391);
    ctx.bezierCurveTo(168, 356, 152, 304, 150, 240);
    ctx.bezierCurveTo(148, 192, 150, 152, 160, 124);
    ctx.bezierCurveTo(163, 114, 157, 105, 151, 99);
    ctx.bezierCurveTo(148, 86, 150, 74, 158, 66);
    ctx.closePath();
  };
  ctx.fillStyle = ink;
  body();
  ctx.fill();

  ctx.save();
  body();
  ctx.clip();
  // white belly
  const whiteBelly = () => {
    ctx.beginPath();
    ctx.moveTo(166, 116);
    ctx.bezierCurveTo(156, 150, 150, 200, 150, 240);
    ctx.bezierCurveTo(152, 304, 168, 356, 196, 392);
    ctx.lineTo(258, 392);
    ctx.bezierCurveTo(266, 362, 264, 322, 250, 292);
    ctx.lineTo(208, 124);
    ctx.closePath();
  };
  ctx.fillStyle = belly;
  whiteBelly();
  ctx.fill();
  whiteBelly();
  ctx.clip();
  const wash = ctx.createLinearGradient(0, 108, 0, 176);
  wash.addColorStop(0, gold);
  wash.addColorStop(0.45, pale);
  wash.addColorStop(1, 'rgba(251,246,228,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(140, 108, 80, 70);
  const shade = ctx.createLinearGradient(160, 160, 262, 392);
  shade.addColorStop(0, 'rgba(210,200,170,0)');
  shade.addColorStop(1, 'rgba(210,200,170,0.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(140, 100, 140, 300);
  ctx.restore();

  // ear patch: a golden crescent hugging the back of the head
  const ear = ctx.createLinearGradient(205, 80, 240, 126);
  ear.addColorStop(0, gold);
  ear.addColorStop(1, pale);
  ctx.fillStyle = ear;
  ctx.beginPath();
  ctx.moveTo(206, 82);
  ctx.bezierCurveTo(220, 73, 239, 84, 241, 104);
  ctx.bezierCurveTo(242, 117, 234, 128, 224, 127);
  ctx.bezierCurveTo(234, 116, 230, 101, 218, 96);
  ctx.bezierCurveTo(208, 93, 203, 89, 206, 82);
  ctx.closePath();
  ctx.fill();

  // eye
  ctx.strokeStyle = tone('#D9DCE8', night);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(170, 87);
  ctx.quadraticCurveTo(177, 83, 184, 87);
  ctx.stroke();

  // beak
  ctx.fillStyle = tone('#F08A2A', night);
  ctx.beginPath();
  ctx.moveTo(161, 92);
  ctx.bezierCurveTo(147, 94, 132, 100, 124, 111);
  ctx.bezierCurveTo(137, 111, 151, 108, 163, 104);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = tone('#B65A1A', night);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(128, 108);
  ctx.quadraticCurveTo(146, 101, 162, 98);
  ctx.stroke();

  // near flipper, hanging from the shoulder
  ctx.save();
  ctx.translate(206, 126);
  ctx.rotate(flap);
  ctx.translate(-206, -126);
  ctx.fillStyle = tone('#2A2F4B', night);
  ctx.beginPath();
  ctx.moveTo(205, 124);
  ctx.bezierCurveTo(224, 130, 240, 160, 247, 215);
  ctx.bezierCurveTo(251, 250, 253, 282, 246, 302);
  ctx.bezierCurveTo(239, 308, 231, 299, 227, 281);
  ctx.bezierCurveTo(213, 240, 203, 190, 205, 124);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = tone('#4B5175', night);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(214, 150);
  ctx.bezierCurveTo(228, 170, 238, 205, 241, 240);
  ctx.stroke();
  ctx.restore();

  // feet
  ctx.fillStyle = tone('#15182A', night);
  ctx.strokeStyle = tone('#15182A', night);
  ctx.beginPath();
  ctx.moveTo(194, 386);
  ctx.bezierCurveTo(207, 382, 224, 384, 234, 390);
  ctx.lineTo(232, 396);
  ctx.bezierCurveTo(214, 398, 198, 398, 190, 396);
  ctx.closePath();
  ctx.fill();
  };

  figure();
  ctx.restore();
}

/** The chick is traced in the reference picture's own pixels (a crop 500 wide, facing right, feet on y 770, about 675 tall) and shrunk to 46 units tall. */
function chick(ctx: CanvasRenderingContext2D, { look, night, flap = 0 }: PenguinPose) {
  const ink = tone('#1C1F2C', night);
  const k = 46 / 675;
  ctx.save();
  ctx.rotate(look * 0.1);
  ctx.scale(k, k);
  ctx.translate(-240, -770);

  // plump body
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(150, 250);
    ctx.bezierCurveTo(100, 320, 62, 430, 55, 520);
    ctx.bezierCurveTo(50, 620, 72, 700, 104, 748);
    ctx.bezierCurveTo(160, 776, 300, 780, 386, 766);
    ctx.bezierCurveTo(432, 720, 446, 640, 442, 520);
    ctx.bezierCurveTo(440, 420, 426, 330, 396, 276);
    ctx.bezierCurveTo(384, 258, 370, 250, 352, 248);
    ctx.closePath();
  };
  const fur = ctx.createLinearGradient(0, 250, 0, 775);
  fur.addColorStop(0, tone('#CBCDD2', night));
  fur.addColorStop(0.45, tone('#B9BCC3', night));
  fur.addColorStop(0.75, tone('#9FA2AB', night));
  fur.addColorStop(1, tone('#777A86', night));
  ctx.fillStyle = fur;
  body();
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();
  ctx.fillStyle = tone('#E4E5E9', night);
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(398, 420, 38, 120, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // feet
  ctx.fillStyle = tone('#3A3D4A', night);
  ctx.beginPath();
  ctx.moveTo(235, 756);
  ctx.bezierCurveTo(280, 738, 360, 740, 396, 757);
  ctx.bezierCurveTo(402, 772, 380, 781, 340, 779);
  ctx.bezierCurveTo(290, 783, 250, 781, 235, 771);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(80, 744);
  ctx.bezierCurveTo(96, 736, 118, 741, 126, 755);
  ctx.lineTo(118, 769);
  ctx.bezierCurveTo(100, 769, 85, 763, 78, 752);
  ctx.closePath();
  ctx.fill();

  // flipper
  ctx.save();
  ctx.translate(272, 392);
  ctx.rotate(flap * 1.3);
  ctx.translate(-272, -392);
  ctx.fillStyle = tone('#E2E3E8', night);
  ctx.beginPath();
  ctx.moveTo(215, 412);
  ctx.bezierCurveTo(198, 460, 205, 540, 235, 598);
  ctx.bezierCurveTo(255, 613, 285, 607, 292, 570);
  ctx.bezierCurveTo(300, 520, 305, 455, 328, 405);
  ctx.bezierCurveTo(300, 372, 250, 366, 215, 412);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = tone('#252836', night);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(215, 412);
  ctx.bezierCurveTo(198, 460, 205, 540, 235, 598);
  ctx.bezierCurveTo(255, 613, 285, 607, 292, 570);
  ctx.bezierCurveTo(300, 520, 305, 455, 328, 405);
  ctx.stroke();
  ctx.restore();

  // head, with its downy grey back
  ctx.save();
  ctx.translate(look * 0, 0);
  const headGrey = ctx.createLinearGradient(145, 0, 260, 0);
  headGrey.addColorStop(0, tone('#8C8F99', night));
  headGrey.addColorStop(1, tone('#C4C6CC', night));
  ctx.fillStyle = headGrey;
  ctx.beginPath();
  ctx.ellipse(268, 197, 136, 114, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(268, 197, 136, 114, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(150, 200);
  ctx.bezierCurveTo(158, 112, 240, 82, 322, 92);
  ctx.bezierCurveTo(372, 104, 404, 136, 416, 162);
  ctx.lineTo(384, 192);
  ctx.lineTo(376, 218);
  ctx.bezierCurveTo(360, 264, 322, 288, 272, 286);
  ctx.bezierCurveTo(234, 262, 214, 224, 204, 204);
  ctx.bezierCurveTo(194, 196, 160, 214, 150, 200);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = tone('#FFFFFF', night);
  ctx.beginPath();
  ctx.ellipse(298, 190, 78, 82, 0, 0, Math.PI * 2);
  ctx.fill();
  // beak
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(370, 150);
  ctx.bezierCurveTo(392, 148, 408, 154, 417, 163);
  ctx.bezierCurveTo(404, 170, 394, 184, 384, 198);
  ctx.lineTo(372, 192);
  ctx.closePath();
  ctx.fill();
  // eye: a plain dot
  ctx.beginPath();
  ctx.arc(303, 187, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Standing adults are drawn at this share of the chick's scale factor. */
const ADULT_SHRINK = 0.375;
/** Standing chicks are drawn at this share of the scale factor. */
const CHICK_SHRINK = 0.25;

/** One penguin standing on ice: its offset along the surface, whether it is a chick, which way it faces (1 right, -1 left) and its own clock. */
export interface Perched {
  dx: number;
  chick: boolean;
  flip: number;
  ph: number;
}

const rnd = (n: number, salt: number) => {
  const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A small family on the ice, centered on dx 0: one to three adults, each with a chance of a chick close by, all turned the same few ways. */
export function colony(seed: number): Perched[] {
  const adults = 1 + Math.floor(rnd(seed, 1) * 3);
  const out: Perched[] = [];
  let x = 0;
  for (let i = 0; i < adults; i++) {
    const flip = rnd(seed, 10 + i) < 0.5 ? -1 : 1;
    out.push({ dx: x, chick: false, flip, ph: rnd(seed, 20 + i) * 20 });
    if (rnd(seed, 30 + i) < 0.6) out.push({ dx: x - flip * 26, chick: true, flip: -flip, ph: rnd(seed, 40 + i) * 20 });
    x += 46 + rnd(seed, 50 + i) * 22;
  }
  const mid = x / 2 - 23;
  return out.map((m) => ({ ...m, dx: m.dx - mid }));
}

const fract = (v: number) => v - Math.floor(v);
const smooth = (v: number) => v * v * (3 - 2 * v);
/** Walking pace along the ice in px per second, before the penguin's own scale. */
const WALK_SPEED = 9;

/** Where a penguin has wandered to at time t: it paces between two points, walking each leg, then standing a while, then walking back. */
function wander(ph: number, t: number, reach: number) {
  const a = (24 + fract(ph * 7.3) * 30) * reach;
  const leg = (2 * a) / WALK_SPEED;
  const rest = 3 + fract(ph * 3.1) * 5;
  const period = 2 * (leg + rest);
  const u = (((t + ph * 3.7) % period) + period) % period;
  if (u < leg) return { x: -a + 2 * a * smooth(u / leg), dir: 1, walking: true };
  if (u < leg + rest) return { x: a, dir: 1, walking: false };
  if (u < 2 * leg + rest) return { x: a - 2 * a * smooth((u - leg - rest) / leg), dir: -1, walking: true };
  return { x: -a, dir: -1, walking: false };
}

/** A short, gentle flap of the flipper once every few seconds. */
function flipperFlap(ph: number, t: number) {
  const period = 5 + fract(ph * 1.7) * 2;
  const f = (((t + ph * 2.3) % period) + period) % period / 1.3;
  if (f >= 1) return 0;
  return Math.sin(f * Math.PI * 4) * Math.sin(f * Math.PI) * 0.12;
}

/** Stands each member on a surface: `topAt` gives the ice's height (a negative y) at a sideways offset, and each penguin tilts to the slope there. They pace slowly along it, pausing between walks, and flap a flipper now and then. `reach` scales how far they wander. */
export function drawColony(ctx: CanvasRenderingContext2D, members: Perched[], topAt: (dx: number) => number, t: number, night: number, reach = 1) {
  for (const m of members) {
    const w = REDUCED_MOTION ? { x: 0, dir: m.flip, walking: false } : wander(m.ph, t, reach * (m.chick ? 0.8 : 1));
    const x = m.dx + w.x;
    const y = topAt(x);
    const slope = Math.atan2(topAt(x + 12) - topAt(x - 12), 24);
    const wake = Math.max(0, Math.sin(t * 0.45 + m.ph)) ** 3;
    const step = w.walking ? Math.sin(t * 7 + m.ph) : 0;
    ctx.save();
    ctx.translate(x, y + 2 - Math.abs(step) * 0.5);
    ctx.rotate(Math.max(-0.4, Math.min(0.4, slope)) * 0.8 + step * 0.05);
    const size = PENGUIN_STAND_SCALE * (m.chick ? CHICK_SHRINK : ADULT_SHRINK);
    ctx.scale(w.dir * size, size);
    drawPenguinStand(ctx, { chick: m.chick, look: REDUCED_MOTION ? 0 : wake, phase: t + m.ph, night, flap: REDUCED_MOTION ? 0 : flipperFlap(m.ph, t) });
    ctx.restore();
  }
}
