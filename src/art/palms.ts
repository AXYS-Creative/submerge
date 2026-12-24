type Shade = (c: string) => string;
type Pt = [number, number];

export const PALM_VARIANTS = 10;

const rad = (deg: number) => (deg * Math.PI) / 180;
const CROWN = 1.5;

interface LeafSpec {
  a: number;
  len: number;
  w: number;
  bend?: number;
  skew?: number;
  taper?: number;
  jag?: number;
  tear?: number;
  fill: string;
  half?: string;
  vein?: string;
  veins?: number;
}

function leaf(ctx: CanvasRenderingContext2D, d: Shade, o: LeafSpec) {
  const s = { ...o, len: o.len * CROWN, w: o.w * CROWN, bend: (o.bend ?? 0) * CROWN };
  const N = 22;
  const dx = Math.cos(s.a);
  const dy = Math.sin(s.a);
  const bend = s.bend ?? 0;
  const skew = s.skew ?? 0.75;
  const taper = s.taper ?? 0.25;
  const lowerSign = dx * s.len > 0 ? 1 : -1;
  const mid: Pt[] = [];
  const e1: Pt[] = [];
  const e2: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const px = dx * s.len * u;
    const py = dy * s.len * u + bend * u * u;
    const tx = dx * s.len;
    const ty = dy * s.len + 2 * bend * u;
    const m = Math.hypot(tx, ty) || 1;
    const nx = -ty / m;
    const ny = tx / m;
    const w = s.w * Math.sin(Math.PI * Math.pow(u, skew)) * (1 - taper * u);
    let w1 = w;
    let w2 = w;
    if (s.jag && i > 4 && i < N) {
      const f = i % 2 ? 1 + s.jag * 0.35 : 1 - s.jag * 0.8;
      if (lowerSign > 0) w1 *= f;
      else w2 *= f;
    }
    if (s.tear && i > 4 && i < N - 1 && i % 5 === 2) {
      w1 *= 1 - s.tear;
      w2 *= 1 - s.tear;
    }
    mid.push([px, py]);
    e1.push([px + nx * w1, py + ny * w1]);
    e2.push([px - nx * w2, py - ny * w2]);
  }
  const poly = (pts: Pt[]) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };
  const upper = e1[N >> 1][1] < e2[N >> 1][1] ? e1 : e2;
  ctx.fillStyle = d(s.fill);
  poly([...e1, ...e2.slice().reverse()]);
  ctx.fill();
  if (s.half) {
    ctx.fillStyle = d(s.half);
    poly([...upper, ...mid.slice().reverse()]);
    ctx.fill();
  }
  if (s.vein) {
    ctx.strokeStyle = d(s.vein);
    ctx.lineWidth = 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    mid.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    const n = s.veins ?? 0;
    for (let j = 1; j <= n; j++) {
      const i = Math.round((0.12 + (0.7 * j) / (n + 1)) * N);
      const k = Math.min(N - 1, i + 3);
      for (const edge of [e1, e2]) {
        ctx.beginPath();
        ctx.moveTo(mid[i][0], mid[i][1]);
        ctx.lineTo(edge[k][0] * 0.9 + mid[k][0] * 0.1, edge[k][1] * 0.9 + mid[k][1] * 0.1);
        ctx.stroke();
      }
    }
  }
}

interface FeatherSpec {
  a: number;
  len: number;
  bend: number;
  leafLen: number;
  count: number;
  sweep?: number;
  sag?: number;
  lw?: number;
  fill: string;
  rib: string;
}

function feather(ctx: CanvasRenderingContext2D, d: Shade, o: FeatherSpec) {
  const s = { ...o, len: o.len * CROWN, bend: o.bend * CROWN, leafLen: o.leafLen * CROWN };
  const dx = Math.cos(s.a);
  const dy = Math.sin(s.a);
  const sweep = s.sweep ?? 1;
  const sag = s.sag ?? 0.3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = d(s.rib);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const px = dx * s.len * u;
    const py = dy * s.len * u + s.bend * u * u;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = d(s.fill);
  ctx.lineWidth = s.lw ?? 1.8;
  for (let i = 1; i <= s.count; i++) {
    const u = 0.08 + (0.92 * i) / s.count;
    const px = dx * s.len * u;
    const py = dy * s.len * u + s.bend * u * u;
    const th = Math.atan2(dy * s.len + 2 * s.bend * u, dx * s.len);
    const ll = s.leafLen * Math.sin(Math.PI * Math.pow(u, 0.6)) * (1 - 0.25 * u) + 1.5;
    for (const sg of [-1, 1]) {
      const ang = th + sg * sweep;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * ll, py + Math.sin(ang) * ll + ll * sag);
      ctx.stroke();
    }
  }
}

interface FanSpec {
  a: number;
  stalk: number;
  bend: number;
  r: number;
  span: number;
  blades: number;
  c1: string;
  c2: string;
  stalkColor: string;
}

function fan(ctx: CanvasRenderingContext2D, d: Shade, o: FanSpec) {
  const s = { ...o, stalk: o.stalk * CROWN, r: o.r * CROWN, bend: o.bend * CROWN };
  const hx = Math.cos(s.a) * s.stalk;
  const hy = Math.sin(s.a) * s.stalk;
  ctx.strokeStyle = d(s.stalkColor);
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(hx * 0.5 + s.bend, hy * 0.5, hx, hy);
  ctx.stroke();
  const step = s.span / (s.blades - 1);
  const half = s.r * Math.sin(step / 2) * 1.25;
  for (let j = 0; j < s.blades; j++) {
    const ang = s.a + (j / (s.blades - 1) - 0.5) * s.span;
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    const tx = hx + cx * s.r;
    const ty = hy + cy * s.r + s.r * 0.1 * Math.max(0, cx * cx);
    ctx.fillStyle = d(j % 2 ? s.c2 : s.c1);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tx - cy * half, ty + cx * half);
    ctx.lineTo(tx + cy * half, ty - cx * half);
    ctx.closePath();
    ctx.fill();
  }
}

interface TrunkSpec {
  p: [Pt, Pt, Pt];
  width: (k: number) => number;
  fill: string;
  dark: string;
  marks: 'lines' | 'scales';
  rows: number;
}

function trunk(ctx: CanvasRenderingContext2D, d: Shade, s: TrunkSpec) {
  const [[x0, y0], [cx, cy], [x1, y1]] = s.p;
  const at = (k: number): [number, number, number, number] => {
    const px = (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * cx + k * k * x1;
    const py = (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * cy + k * k * y1;
    const tx = 2 * (1 - k) * (cx - x0) + 2 * k * (x1 - cx);
    const ty = 2 * (1 - k) * (cy - y0) + 2 * k * (y1 - cy);
    const m = Math.hypot(tx, ty) || 1;
    return [px, py, -ty / m, tx / m];
  };
  const STEPS = 24;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const k = i / STEPS;
    const [px, py, nx, ny] = at(k);
    const h = s.width(k) / 2;
    left.push([px + nx * h, py + ny * h]);
    right.push([px - nx * h, py - ny * h]);
  }
  const outline = [...left, ...right.slice().reverse()];
  ctx.fillStyle = d(s.fill);
  ctx.beginPath();
  outline.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = d(s.dark);
  ctx.lineWidth = 0.9;
  ctx.lineCap = 'round';
  if (s.marks === 'lines') {
    for (let r = 0; r < s.rows; r++) {
      const k = 0.07 + (0.9 * r) / s.rows;
      const [px, py, nx, ny] = at(k);
      const h = s.width(k) / 2;
      const side = r % 2 ? 1 : -1;
      const a = side * 0.95;
      const b = -side * 0.15;
      ctx.beginPath();
      ctx.moveTo(px + nx * h * a, py + ny * h * a);
      ctx.quadraticCurveTo(px + nx * h * ((a + b) / 2), py + ny * h * ((a + b) / 2) + 1.6, px + nx * h * b, py + ny * h * b);
      ctx.stroke();
    }
  } else {
    const ys = outline.map((p) => p[1]);
    const xs = outline.map((p) => p[0]);
    const top = Math.min(...ys);
    const bot = Math.max(...ys);
    const colW = 5.5;
    const rowH = 4.5;
    for (let y = top + 2, j = 0; y < bot; y += rowH, j++) {
      for (let x = Math.min(...xs) - colW + (j % 2 ? colW / 2 : 0); x < Math.max(...xs) + colW; x += colW) {
        ctx.beginPath();
        ctx.moveTo(x - colW / 2, y);
        ctx.quadraticCurveTo(x, y + rowH * 0.95, x + colW / 2, y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function coconuts(ctx: CanvasRenderingContext2D, d: Shade, x: number, y: number) {
  for (const [dx, dy] of [[-3.2, 0], [3.2, 1], [0, 3.6]]) {
    ctx.fillStyle = d('#6B4423');
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d('#4A2E16');
    ctx.beginPath();
    ctx.arc(x + dx + 0.8, y + dy + 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

type L = [deg: number, len: number, bend: number];

function fronds(ctx: CanvasRenderingContext2D, d: Shade, list: L[], base: Omit<LeafSpec, 'a' | 'len' | 'bend'>) {
  for (const [deg, len, bend] of list) leaf(ctx, d, { ...base, a: rad(deg), len, bend });
}

interface Variant {
  height: number;
  scale: number;
  draw: (ctx: CanvasRenderingContext2D, d: Shade) => [number, number];
}

const BROWN = '#9B5A2A';
const BROWN_DARK = '#6E3E1C';

const VARIANTS: Variant[] = [
  {
    height: 82,
    scale: 1.3,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [-7, -60], [-3, -120]], width: (k) => 7 - 3 * k, fill: BROWN, dark: BROWN_DARK, marks: 'lines', rows: 14 });
      ctx.save();
      ctx.translate(-3, -120);
      ctx.scale(0.78, 0.78);
      fronds(ctx, d, [[-165, 36, 20], [-15, 36, 20], [-122, 40, 12], [-58, 40, 12]], { w: 6, skew: 0.7, jag: 0.8, fill: '#3F7A22', vein: '#2F6418' });
      fronds(ctx, d, [[-142, 36, 22], [-38, 36, 22], [-98, 44, 8], [172, 32, 22], [8, 32, 22]], { w: 6, skew: 0.7, jag: 0.8, fill: '#58992B', vein: '#3F7A22' });
      fronds(ctx, d, [[-72, 44, 10], [-114, 30, 10], [160, 34, 30], [20, 34, 30], [128, 26, 18], [52, 26, 18]], { w: 6, skew: 0.7, jag: 0.8, fill: '#6BAE34', vein: '#4A8A24' });
      coconuts(ctx, d, 0, 2);
      ctx.restore();
      return [-3, -120];
    },
  },
  {
    height: 74,
    scale: 1.25,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [11, -48], [4, -105]], width: (k) => 10 - 5 * k, fill: BROWN, dark: BROWN_DARK, marks: 'lines', rows: 12 });
      ctx.save();
      ctx.translate(4, -105);
      ctx.scale(0.8, 0.8);
      fronds(ctx, d, [[-170, 40, 26], [-10, 40, 28]], { w: 11, skew: 0.6, tear: 0.3, fill: '#3F8A36', vein: '#2F7A2A', veins: 5 });
      fronds(ctx, d, [[-130, 46, 30], [-50, 46, 30], [-152, 36, 24], [-28, 36, 24]], { w: 11, skew: 0.6, tear: 0.3, fill: '#4FA042', vein: '#2F7A2A', veins: 5 });
      fronds(ctx, d, [[-92, 48, 24], [150, 26, 12], [30, 26, 12]], { w: 11, skew: 0.6, tear: 0.3, fill: '#5DB44A', half: '#74C655', vein: '#2F7A2A', veins: 5 });
      ctx.restore();
      return [4, -105];
    },
  },
  {
    height: 60,
    scale: 1.3,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [1, -45], [0, -90]], width: (k) => 12 - 6 * k, fill: BROWN, dark: BROWN_DARK, marks: 'lines', rows: 9 });
      ctx.save();
      ctx.translate(0, -90);
      ctx.scale(0.8, 0.8);
      const L: L[] = [[-168, 32, 8], [-12, 32, 8], [-145, 34, 4], [-35, 34, 4], [-120, 36, 0], [-60, 36, 0], [-92, 38, -1], [172, 28, 12], [8, 28, 12]];
      L.forEach(([deg, len, bend], i) => {
        leaf(ctx, d, { a: rad(deg), len, bend, w: 6, skew: 0.65, taper: 0.1, fill: i % 2 ? '#2E8B2E' : '#238024', half: i % 2 ? '#3FA33A' : '#329A32', vein: '#7CC95A' });
      });
      ctx.fillStyle = d('#5A3A1C');
      ctx.beginPath();
      ctx.arc(0, 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return [0, -90];
    },
  },
  {
    height: 76,
    scale: 1.3,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [-6, -54], [-3, -110]], width: (k) => 6 - 2.5 * k, fill: BROWN, dark: BROWN_DARK, marks: 'lines', rows: 14 });
      ctx.save();
      ctx.translate(-3, -110);
      ctx.scale(0.8, 0.8);
      const f = { count: 14, sweep: 0.95, sag: 0.35 };
      for (const [deg, len, bend] of [[-168, 38, 24], [-14, 38, 24], [152, 30, 26], [28, 30, 26]] as L[]) {
        feather(ctx, d, { ...f, a: rad(deg), len, bend, leafLen: 11, fill: '#1F6E34', rib: '#1A5A2A' });
      }
      for (const [deg, len, bend] of [[-140, 40, 26], [-40, 40, 26], [-102, 40, 6]] as L[]) {
        feather(ctx, d, { ...f, a: rad(deg), len, bend, leafLen: 11, fill: '#2B8A3E', rib: '#1F6E34' });
      }
      feather(ctx, d, { ...f, a: rad(-80), len: 48, bend: 8, leafLen: 10, fill: '#3E9A4A', rib: '#2B8A3E' });
      coconuts(ctx, d, 0, 2);
      ctx.restore();
      return [-3, -110];
    },
  },
  {
    height: 70,
    scale: 1.25,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [3, -49], [6, -100]], width: (k) => 13 - 7 * k, fill: BROWN, dark: BROWN_DARK, marks: 'lines', rows: 12 });
      ctx.save();
      ctx.translate(6, -100);
      ctx.scale(0.8, 0.8);
      fronds(ctx, d, [[-172, 38, 30], [-8, 38, 30]], { w: 8, skew: 0.55, taper: 0.1, fill: '#2E8E2E', vein: '#1F7424', veins: 3 });
      fronds(ctx, d, [[-130, 42, 30], [-50, 42, 30], [-155, 36, 36], [-25, 36, 36]], { w: 8, skew: 0.55, taper: 0.1, fill: '#3AA131', vein: '#2A8228', veins: 3 });
      fronds(ctx, d, [[-92, 40, 14]], { w: 8, skew: 0.55, taper: 0.1, fill: '#47B038', half: '#5CC247', vein: '#2A8228', veins: 3 });
      ctx.restore();
      return [6, -100];
    },
  },
  {
    height: 62,
    scale: 1.3,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [-2, -45], [-3, -92]], width: (k) => 6 - 2.5 * k, fill: BROWN, dark: BROWN_DARK, marks: 'lines', rows: 13 });
      ctx.save();
      ctx.translate(-3, -92);
      ctx.scale(0.8, 0.8);
      const f = { count: 16, sweep: 0.85, sag: 0.3, lw: 1.6 };
      for (const [deg, len, bend] of [[-172, 38, 16], [-8, 38, 16], [152, 34, 26], [28, 34, 26]] as L[]) {
        feather(ctx, d, { ...f, a: rad(deg), len, bend, leafLen: 9, fill: '#3F9A3E', rib: '#2F7F34' });
      }
      for (const [deg, len, bend] of [[-138, 40, 10], [-42, 40, 10], [-90, 42, 4], [118, 26, 14], [62, 26, 14]] as L[]) {
        feather(ctx, d, { ...f, a: rad(deg), len, bend, leafLen: 9, fill: '#62B04C', rib: '#3F9A3E' });
      }
      coconuts(ctx, d, 0, 2);
      ctx.restore();
      return [-3, -92];
    },
  },
  {
    height: 44,
    scale: 1.45,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [0, -31], [0, -62]], width: (k) => 11 - 3 * k, fill: '#8E9A2A', dark: '#6A7A1E', marks: 'lines', rows: 6 });
      ctx.save();
      ctx.translate(0, -62);
      ctx.scale(0.8, 0.8);
      const base = { w: 8, skew: 0.6, tear: 0.35, vein: '#B5D868', veins: 6 };
      fronds(ctx, d, [[-150, 44, 18], [-28, 46, 22], [-122, 50, 8]], { ...base, fill: '#5E8A24' });
      fronds(ctx, d, [[-62, 54, 12], [176, 38, 22], [4, 40, 22]], { ...base, fill: '#7CA82E' });
      fronds(ctx, d, [[-100, 54, 8], [-80, 46, 4]], { ...base, fill: '#8DBB3A' });
      ctx.fillStyle = d('#F4B71F');
      ctx.strokeStyle = d('#D58F14');
      ctx.lineWidth = 0.7;
      for (const [bx, by] of [[-6, 2], [-2, 2], [-8, 8], [-4, 8], [-6, 14], [-2, 14]]) {
        ctx.beginPath();
        ctx.ellipse(bx, by, 2.6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return [0, -62];
    },
  },
  {
    height: 42,
    scale: 1.45,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [0, -30], [0, -60]], width: (k) => 11 - 5 * k, fill: BROWN, dark: BROWN_DARK, marks: 'lines', rows: 7 });
      ctx.save();
      ctx.translate(0, -60);
      ctx.scale(0.8, 0.8);
      const L: [number, number, number, string, string][] = [
        [-158, 42, 14, '#2F7A2C', '#3E9238'],
        [-22, 42, 14, '#2F7A2C', '#3E9238'],
        [-132, 50, 6, '#3E8E34', '#58A844'],
        [-48, 50, 6, '#3E8E34', '#58A844'],
        [-108, 56, 2, '#2F7A2C', '#3E9238'],
        [-72, 56, 2, '#3E8E34', '#58A844'],
        [-90, 62, 0, '#5CAA3C', '#7BBF4C'],
        [176, 34, 14, '#5CAA3C', '#7BBF4C'],
        [4, 34, 14, '#5CAA3C', '#7BBF4C'],
      ];
      for (const [deg, len, bend, fill, half] of L) {
        leaf(ctx, d, { a: rad(deg), len, bend, w: 4.4, skew: 0.8, taper: 0.15, fill, half, vein: '#B5DE6A' });
      }
      ctx.restore();
      return [0, -60];
    },
  },
  {
    height: 42,
    scale: 0.95,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [0, -20], [0, -40]], width: (k) => (k < 0.3 ? 14 + 14 * Math.sin((k / 0.3) * (Math.PI / 2)) : 28 - 19 * Math.pow((k - 0.3) / 0.7, 0.8)), fill: BROWN, dark: BROWN_DARK, marks: 'scales', rows: 0 });
      ctx.save();
      ctx.translate(0, -38);
      const base = { w: 12, skew: 0.6, taper: 0.1, vein: '#8FD066', veins: 3 };
      fronds(ctx, d, [[-175, 40, 26], [-5, 40, 26]], { ...base, fill: '#2B7F2C' });
      fronds(ctx, d, [[-120, 50, 14], [-60, 52, 14]], { ...base, fill: '#368E30' });
      fronds(ctx, d, [[-92, 56, 6], [-150, 42, 18], [-30, 42, 18]], { ...base, fill: '#43A238', half: '#58B848' });
      ctx.restore();
      return [0, -38];
    },
  },
  {
    height: 36,
    scale: 1,
    draw(ctx, d) {
      trunk(ctx, d, { p: [[0, 0], [0, -14], [0, -32]], width: (k) => (k < 0.35 ? 14 + 12 * Math.sin((k / 0.35) * (Math.PI / 2)) : 26 - 16 * Math.pow((k - 0.35) / 0.65, 0.8)), fill: BROWN, dark: BROWN_DARK, marks: 'scales', rows: 0 });
      ctx.save();
      ctx.translate(0, -30);
      const common = { blades: 27, stalkColor: '#5C8F32' };
      fan(ctx, d, { ...common, a: rad(-112), stalk: 30, bend: -3, r: 20, span: rad(230), c1: '#5E9A38', c2: '#7DB546' });
      fan(ctx, d, { ...common, a: rad(-66), stalk: 28, bend: 3, r: 20, span: rad(230), c1: '#5E9A38', c2: '#7DB546' });
      fan(ctx, d, { ...common, a: rad(190), stalk: 20, bend: 0, r: 22, span: rad(260), c1: '#7FB548', c2: '#68A23A' });
      fan(ctx, d, { ...common, a: rad(-6), stalk: 22, bend: 0, r: 22, span: rad(260), c1: '#7FB548', c2: '#68A23A' });
      ctx.restore();
      return [0, -30];
    },
  },
];

export function drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, lean: number, t: number, d: Shade = (c) => c, variant = 0) {
  const v = VARIANTS[((variant % VARIANTS.length) + VARIANTS.length) % VARIANTS.length];
  const size = v.scale * (0.92 + 0.08 * Math.abs(lean));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(lean < 0 ? -size : size, size);
  ctx.rotate(Math.sin(t * 1.4 + variant) * 0.012);
  v.draw(ctx, d);
  ctx.restore();
}
