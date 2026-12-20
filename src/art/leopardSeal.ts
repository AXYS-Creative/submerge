const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Drawn about 1000 units long, nose toward +x, centered on the origin; y is down. */
const HALF = 500;
const BACK = '#4A4F5F';
const BACK_TOP = '#666C7C';
const BELLY = '#F4F2EA';
const SHADE = '#B9BBB6';
const SPOT = '#3F4354';
const OUTLINE = '#262A38';
const OUTLINE_W = 8;

/** Back and belly edges as [t from tail to nose, top y, bottom y]. */
const PROFILE: [number, number, number][] = [
  [0, -14, 12], [0.1, -42, 36], [0.25, -78, 70], [0.42, -98, 90], [0.58, -98, 90], [0.7, -84, 80], [0.78, -62, 62],
  [0.84, -58, 46], [0.9, -64, 16], [0.95, -56, 8], [0.975, -42, 5], [0.995, -22, 3], [1, -8, 1],
];
/** The pale belly's upper edge as [t, y]: low along the flank, rising over the throat to the jaw. */
const BELLY_LINE: [number, number][] = [[0, 30], [0.18, 22], [0.4, 36], [0.55, 40], [0.7, 24], [0.8, 4], [0.9, -6], [1, -4]];

function lerpAt(table: [number, number][], t: number) {
  for (let i = 1; i < table.length; i++) {
    if (t <= table[i][0]) {
      const [t0, y0] = table[i - 1];
      const [t1, y1] = table[i];
      return y0 + ((t - t0) / (t1 - t0)) * (y1 - y0);
    }
  }
  return table[table.length - 1][1];
}

export function drawLeopardSeal(ctx: CanvasRenderingContext2D, phase: number) {
  const sway = REDUCED_MOTION ? 0 : phase * 1.4;
  const spine = (t: number) => (REDUCED_MOTION ? 0 : Math.sin(sway + t * 4.5) * 46 * (1 - t) * (1 - t));
  const X = (t: number) => -HALF + t * 2 * HALF;
  const top = PROFILE.map(([t, y]) => [X(t), y + spine(t)] as [number, number]);
  const bottom = PROFILE.map(([t, , y]) => [X(t), y + spine(t)] as [number, number]);

  const smooth = (pts: [number, number][], first: boolean) => {
    if (first) ctx.moveTo(pts[0][0], pts[0][1]);
    else ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  };
  const jy = spine(0.92);
  const raw = REDUCED_MOTION ? 0 : Math.min(1, Math.max(0, Math.sin(phase * 0.7) * 2.2 - 0.9));
  const open = raw * raw * (3 - 2 * raw);
  const ang = 0.62 * open;
  const corner: [number, number] = [372, 4 + jy];
  const lipTip: [number, number] = [497, 5 + jy];
  const JAW = 124;
  const jawTip: [number, number] = [corner[0] + Math.cos(ang) * JAW, corner[1] + Math.sin(ang) * JAW];
  const chin: [number, number] = [jawTip[0] - Math.sin(ang) * (18 + 10 * open), jawTip[1] + Math.cos(ang) * (18 + 10 * open)];
  const jawMid: [number, number] = [(corner[0] + jawTip[0]) / 2 - Math.sin(ang) * 9 * open, (corner[1] + jawTip[1]) / 2 + Math.cos(ang) * 9 * open];
  const neck = bottom.slice(0, PROFILE.findIndex(([t]) => t === 0.84) + 1);
  const body = (close = true) => {
    ctx.beginPath();
    smooth(top, true);
    ctx.quadraticCurveTo(505, jy - 2, ...lipTip);
    ctx.quadraticCurveTo(440, 12 + jy, ...corner);
    ctx.quadraticCurveTo(...jawMid, ...jawTip);
    ctx.quadraticCurveTo(jawTip[0] + 12, jawTip[1] + 8, ...chin);
    ctx.quadraticCurveTo((chin[0] + neck[neck.length - 1][0]) / 2, (chin[1] + neck[neck.length - 1][1]) / 2 + 4, ...neck[neck.length - 1]);
    smooth([...neck].reverse(), false);
    if (close) ctx.closePath();
  };

  const flipper = () => {
    ctx.beginPath();
    ctx.moveTo(40, -10);
    ctx.bezierCurveTo(48, 30, 16, 78, -34, 106);
    ctx.bezierCurveTo(-46, 116, -64, 118, -72, 108);
    ctx.bezierCurveTo(-86, 112, -100, 100, -96, 86);
    ctx.bezierCurveTo(-102, 74, -92, 60, -80, 56);
    ctx.bezierCurveTo(-80, 30, -72, 6, -62, -10);
    ctx.closePath();
  };
  const placeFlipper = () => {
    ctx.translate(X(0.66), 52 + spine(0.66));
    ctx.rotate(REDUCED_MOTION ? 0 : Math.sin(sway + 3.8) * 0.2);
    ctx.transform(1, 0, -0.7, 1.15, 0, 0);
  };

  // hind flippers: a notched fan that carries on the tail's line a beat late
  const tailY = spine(0);
  ctx.save();
  ctx.translate(-HALF + 20, tailY);
  ctx.rotate(REDUCED_MOTION ? 0 : Math.atan((46 * (-2 * Math.sin(sway - 0.7) + 4.5 * Math.cos(sway - 0.7))) / 1000) * 1.6);
  const fanShade = ctx.createLinearGradient(0, -16, 0, 78);
  fanShade.addColorStop(0, BACK_TOP);
  fanShade.addColorStop(0.5, BACK);
  fanShade.addColorStop(1, '#434859');
  ctx.fillStyle = fanShade;
  ctx.beginPath();
  ctx.moveTo(40, -8);
  ctx.bezierCurveTo(0, -26, -60, -70, -112, -76);
  ctx.bezierCurveTo(-100, -50, -82, -22, -76, -4);
  ctx.bezierCurveTo(-92, 14, -108, 50, -112, 78);
  ctx.bezierCurveTo(-60, 68, 0, 30, 40, 12);
  ctx.closePath();
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = OUTLINE_W;
  ctx.stroke();
  ctx.restore();

  // the flipper's outline goes under the body so only its outer edge shows
  ctx.save();
  placeFlipper();
  flipper();
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineJoin = 'round';
  ctx.lineWidth = OUTLINE_W * 2;
  ctx.stroke();

  ctx.fillStyle = BACK;
  body();
  ctx.fill();
  ctx.save();
  body();
  ctx.clip();

  // lighter band along the top of the back
  ctx.fillStyle = BACK_TOP;
  ctx.beginPath();
  smooth(top, true);
  const band = [...top].reverse().map(([x, y]) => [x, y + 26 + 18 * Math.sin(((x + HALF) / 1000) * Math.PI)] as [number, number]);
  smooth(band, false);
  ctx.closePath();
  ctx.fill();

  // pale belly and throat with a soft shadow line under it
  const line = Array.from({ length: 24 }, (_, i) => {
    const t = i / 23;
    return [X(t), lerpAt(BELLY_LINE, t) + spine(t)] as [number, number];
  });
  ctx.fillStyle = SHADE;
  ctx.beginPath();
  smooth(line.map(([x, y]) => [x, y + 16] as [number, number]), true);
  ctx.lineTo(X(1) + 20, 140);
  ctx.lineTo(X(0) - 20, 140);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = BELLY;
  ctx.beginPath();
  smooth(line, true);
  ctx.lineTo(X(1) + 20, 140);
  ctx.lineTo(X(0) - 20, 140);
  ctx.closePath();
  ctx.fill();

  // leopard spots, scattered on the pale belly and throat
  ctx.fillStyle = SPOT;
  for (let i = 0; i < 30; i++) {
    const t = 0.12 + ((i * 0.6180339) % 1) * 0.72;
    const edge = lerpAt(BELLY_LINE, t);
    const lower = PROFILE.reduce((y, [pt, , by], k) => (k && t <= pt && t > PROFILE[k - 1][0] ? by : y), 0);
    const u = (i * 0.7548776) % 1;
    const y = edge + 8 + u * Math.max(8, lower - edge - 16);
    ctx.beginPath();
    ctx.ellipse(X(t), y + spine(t), 6 + ((i * 7) % 6), 3.5 + ((i * 3) % 3), (i % 5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = OUTLINE_W;
  body(false);
  ctx.stroke();

  // mouth line, a little gape and the eye
  const nose = X(1);
  const headY = spine(0.95) + 4;
  ctx.strokeStyle = '#3A3E4E';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 1 - open;
  ctx.beginPath();
  ctx.moveTo(...lipTip);
  ctx.quadraticCurveTo(440, 12 + jy, ...corner);
  ctx.stroke();
  ctx.globalAlpha = Math.min(1, Math.max(0, (open - 0.25) * 3));
  ctx.fillStyle = '#FFFFFF';
  const ldx = jawTip[0] - corner[0];
  const ldy = jawTip[1] - corner[1];
  const llen = Math.hypot(ldx, ldy);
  for (let i = 0; i < 4; i++) {
    const u = 0.4 + i * 0.16;
    const ux = corner[0] + (lipTip[0] - corner[0]) * u;
    const uy = corner[1] + (lipTip[1] - corner[1]) * u;
    ctx.beginPath();
    ctx.moveTo(ux - 3, uy);
    ctx.lineTo(ux + 3, uy);
    ctx.lineTo(ux, uy + 7);
    ctx.fill();
    const lx = corner[0] + ldx * (u - 0.05);
    const ly = corner[1] + ldy * (u - 0.05);
    ctx.beginPath();
    ctx.moveTo(lx - (ldx / llen) * 3, ly - (ldy / llen) * 3);
    ctx.lineTo(lx + (ldx / llen) * 3, ly + (ldy / llen) * 3);
    ctx.lineTo(lx + (ldy / llen) * 7, ly - (ldx / llen) * 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // fore-flipper: a broad pale lobe grown out of the belly, so no seam shows
  ctx.save();
  placeFlipper();
  ctx.fillStyle = BELLY;
  flipper();
  ctx.fill();
  ctx.fillStyle = SPOT;
  for (const [sx, sy, rx] of [[-20, 8, 7], [10, 40, 5], [-50, 52, 6], [-30, 84, 5], [-76, 82, 4]]) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, rx * 0.6, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = '#0F1118';
  ctx.beginPath();
  ctx.arc(nose - 100, headY - 34, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(nose - 96, headY - 38, 4, 0, Math.PI * 2);
  ctx.fill();
}
