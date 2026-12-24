import { drawShip, drawIsland, drawBuoy, drawCloud, CRANE_TIP } from "../art/scenery";
import { drawSub, anchorFor, lampFor } from "../art/sub";
import { drawItem } from "../art/items";
import { drawCreature } from "../art/creatures";
import { drawClawArm, drawClawHead, drawHook } from "../art/claw";
import { CLAW_MOUNT, CLAW_REACH, HOIST_HEIGHT, HOOK_DROP, SUB_DOCK_OFFSET, SUB_RADIUS } from "../config";
import { LAMP_PITCH_FORWARD } from "../config";
import { ITEMS, type ItemKind } from "../data/items";
import { STATS, UPGRADE_ORDER, type Loadout } from "../data/upgrades";
import { DEPTH_ZONES, METER_WINDOW, zoneIndexAt } from "../data/depthZones";
import { CRUSH_DEPTH_SHOWN, DEPTH_WARN_RANGE } from "../config";
import type { CreatureKind } from "../data/creatures";

const W = 640;
const H = 360;

type Ctx = CanvasRenderingContext2D;

interface Page {
  /** Shows the game's own air and battery dials over the picture. */
  hud?: boolean;
  title: string;
  body: (touch: boolean) => string;
  scene: (ctx: Ctx, t: number) => void;
}

const BASE: Loadout = Object.fromEntries(UPGRADE_ORDER.map((id) => [id, 0])) as Loadout;
const LIT: Loadout = { ...BASE, light: 1 };
const HOOK = anchorFor("standard", 1, true);
const LAMP = lampFor("standard", 1);
const DEG = Math.PI / 180;
const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mod = (n: number, m: number) => ((n % m) + m) % m;

function creature(kind: CreatureKind, facing: 1 | -1, tint = 0.4965) {
  return {
    kind, x: 0, y: 0, vx: 0, vy: 0, facing, heading: facing, angle: facing === 1 ? 0 : Math.PI, homeY: 0, minY: 0, maxY: 1e9,
    speed: 0, state: "idle" as const, dying: 0, timer: 0, phase: 0, tint, nextDive: 0, plan: null,
  };
}

/** Draws in world units: `fn` sees the world origin at screen (ox, oy), magnified by z. */
function stage(ctx: Ctx, ox: number, oy: number, z: number, fn: () => void) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(z, z);
  fn();
  ctx.restore();
}

function sky(ctx: Ctx, horizon: number) {
  const s = ctx.createLinearGradient(0, 0, 0, horizon);
  s.addColorStop(0, "#7fd3f0");
  s.addColorStop(1, "#d6f4fb");
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, W, horizon);
}

function clouds(ctx: Ctx, horizon: number, z: number, shift: number, t: number) {
  const span = W + 500;
  for (const [i, y] of [[0, 0.55], [3, 0.3], [5, 0.7]] as const) {
    const x = mod(i * 260 - shift * 0.3 + t * 6, span) - 250;
    stage(ctx, x, horizon * y - 10, z * 0.5, () => drawCloud(ctx, i));
  }
}

function water(ctx: Ctx, top: number, bottom = H, deep = "#1b5fa6", shallow = "#3cc3da") {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, shallow);
  g.addColorStop(1, deep);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, W, bottom - top);
}

function waveLine(ctx: Ctx, y: number, t: number, shift = 0) {
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(0, y + 3);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + Math.sin((x + shift) / 26 + t * 2) * 2.5);
  ctx.lineTo(W, y + 4);
  ctx.closePath();
  ctx.fill();
}

const floorAt = (x: number, base: number) => base + Math.sin(x / 70) * 7 + Math.sin(x / 23) * 2;

/** The sea floor in world units, covering screen x from `left` to `right`. */
function floor(ctx: Ctx, base: number, left: number, right: number, bottom: number) {
  ctx.fillStyle = "#c9a96a";
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  for (let x = left; x <= right; x += 10) ctx.lineTo(x, floorAt(x, base));
  ctx.lineTo(right, bottom);
  ctx.closePath();
  ctx.fill();
}

function bubbles(ctx: Ctx, t: number, x0: number, y0: number, n = 5) {
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  for (let i = 0; i < n; i++) {
    const p = (t * 0.5 + i / n) % 1;
    ctx.beginPath();
    ctx.arc(x0 + Math.sin(p * 9 + i) * 5, y0 - p * 70, 1.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function subAt(ctx: Ctx, x: number, y: number, t: number, o: { facing?: 1 | -1; tilt?: number; alarm?: boolean; lying?: boolean; prop?: number; up?: Loadout } = {}) {
  const facing = o.facing ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.rotate(o.tilt ?? 0);
  drawSub(ctx, o.up ?? BASE, t, o.prop ?? t * 6, o.alarm ?? false, false, 0, undefined, facing, "standard", 1, o.lying ?? false);
  ctx.restore();
}

/** The ship at the origin with the sub hanging from its crane, `lift` 1 being the hoisted height. */
function shipWithSub(ctx: Ctx, t: number, facing: 1 | -1, lift = 1, moving = false) {
  const subX = SUB_DOCK_OFFSET * facing;
  const subY = -2 - HOIST_HEIGHT * lift;
  drawHook(ctx, facing * CRANE_TIP.x, CRANE_TIP.y, subX + facing * HOOK.x, subY + HOOK.y);
  ctx.save();
  ctx.scale(facing, 1);
  drawShip(ctx, t, facing, 0, 0, 0, 0, moving ? t * 6 : 0, 0);
  ctx.restore();
  subAt(ctx, subX, subY, t, { facing, lying: true, prop: 0 });
}

function key(k: string) {
  return `<kbd>${k}</kbd>`;
}
const tap = (name: string) => `<b>${name}</b>`;

function popup(ctx: Ctx, text: string, x: number, y: number, k: number) {
  ctx.save();
  ctx.globalAlpha = 1 - k * k;
  ctx.fillStyle = "#ffd84a";
  ctx.strokeStyle = "#14245a";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.font = "800 18px Fredoka, Nunito, sans-serif";
  ctx.strokeText(text, x, y - k * 24);
  ctx.fillText(text, x, y - k * 24);
  ctx.restore();
}

const SCOOP_KINDS: ItemKind[] = ["shell", "conch", "coin"];

const TUT_LOOP = 16;
const tutDepth = (t: number) => {
  const p = t % TUT_LOOP;
  return p < 1 ? 0 : p < 7 ? 235 * ease((p - 1) / 6) : p < 8.5 ? 235 : p < 13.5 ? 235 * (1 - ease((p - 8.5) / 5)) : 0;
};
const tutAir = (t: number) => {
  const p = t % TUT_LOOP;
  return p < 1 ? 1 : p < 13.5 ? lerp(1, 0.14, (p - 1) / 12.5) : p < 15.5 ? lerp(0.14, 1, ease((p - 13.5) / 2)) : 1;
};
const tutBattery = (t: number) => {
  const p = t % TUT_LOOP;
  return p < 1 ? 0.9 : p < 13.5 ? lerp(0.9, 0.5, (p - 1) / 12.5) : p < 15.5 ? lerp(0.5, 0.9, ease((p - 13.5) / 2)) : 0.9;
};
function mixHex(a: string, b: string, k: number) {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(n(a, i), n(b, i), k))).join(",")})`;
}

const DROP_LOOP = 12;
const DROP_DEEP = 230;
const DROP_HOOK_DEPTH = 40;
const dropAt = (p: number) =>
  p < 1 ? -2 - HOIST_HEIGHT
  : p < 2 ? lerp(-2 - HOIST_HEIGHT, 12, ease(p - 1))
  : p < 5.5 ? lerp(12, DROP_DEEP, ease((p - 2) / 3.5))
  : p < 6.5 ? DROP_DEEP
  : p < 9.5 ? lerp(DROP_DEEP, 12, ease((p - 6.5) / 3))
  : p < 10.5 ? lerp(12, -2 - HOIST_HEIGHT, ease(p - 9.5))
  : -2 - HOIST_HEIGHT;
const DROP = (() => {
  let cross = 0;
  let ready = 0;
  for (let p = 2; p < 5.5; p += 0.01) if (dropAt(p) >= DROP_HOOK_DEPTH) { cross = p; break; }
  for (let p = 6.5; p < 9.5; p += 0.01) if (dropAt(p) <= 20) { ready = p; break; }
  return { cross, rise: 6.5, ready, hoist: 9.5 };
})();

const CLAW_EXT = 0.45;
const CLAW_GRAB = 0.3;
const CLAW_RET = 0.45;
const ARM_TIME = CLAW_EXT + CLAW_GRAB + CLAW_RET;
const HAUL_LOOP = 14;
const HAUL_STOPS = [{ at: 4.4, x: 520 }, { at: 11.0, x: 1060 }];
const HAUL_PATH: [number, number, "lin" | "in" | "out"][] = [
  [0, 0, "lin"], [2.6, 300, "out"], [4.4, 520, "lin"], [6.0, 520, "in"], [7.0, 700, "lin"], [9.0, 860, "out"], [11.0, 1060, "lin"], [12.6, 1060, "in"], [14, 1200, "lin"],
];
function haulX(p: number) {
  for (let i = 1; i < HAUL_PATH.length; i++) {
    const [t0, x0] = HAUL_PATH[i - 1];
    const [t1, x1, mode] = HAUL_PATH[i];
    if (p > t1) continue;
    const u = clamp01((p - t0) / (t1 - t0));
    return lerp(x0, x1, mode === "lin" ? u : mode === "in" ? u * u : 1 - (1 - u) * (1 - u));
  }
  return 1200;
}
function haulY(x: number, p: number) {
  const reach = HAUL_STOPS.reduce((m, s) => Math.max(m, clamp01(1 - Math.abs(x - s.x) / 120)), 0);
  const armHold = HAUL_STOPS.some((s) => p >= s.at && p < s.at + 1.6) ? 1 : 0;
  return floorAt(x, 238) - lerp(40, 62, Math.max(reach, armHold));
}
const HAUL = (() => {
  const items: { kind: ItemKind; x: number; arm: boolean; took: number }[] = [
    { kind: "shell", x: 330, arm: false, took: 0 },
    { kind: "coin", x: 560, arm: true, took: HAUL_STOPS[0].at },
    { kind: "conch", x: 840, arm: false, took: 0 },
    { kind: "diamond", x: 1100, arm: true, took: HAUL_STOPS[1].at },
  ];
  for (const it of items) {
    if (it.arm) continue;
    const r = SUB_RADIUS + ITEMS[it.kind].size * 0.5;
    for (let p = 0; p < HAUL_LOOP; p += 0.01) {
      const sx = haulX(p);
      if (Math.hypot(it.x - sx, floorAt(it.x, 238) - 9 - (haulY(sx, p))) < r) { it.took = p; break; }
    }
  }
  return items;
})();

const PAGES: Page[] = [
  {
    title: "Sail your ship",
    body: (touch) =>
      `${touch ? "Drag on the left side of the screen" : `${key("←")} ${key("→")} or ${key("A")} ${key("D")}`} to sail along the surface. ${touch ? `Hold ${tap("Boost")}` : `Hold ${key("Shift")}`} to go faster. ${touch ? `Tap ${tap("Cruise")}` : `Press ${key("C")}`} to cruise: the ship keeps sailing on its own until you steer or ${touch ? `tap ${tap("Stop")}` : `press ${key("C")} again`}. Your ship carries the sub, and it recharges and repairs it.`,
    scene(ctx, t) {
      const horizon = 232;
      const x = Math.sin(t * 0.7) * 500;
      const facing = Math.cos(t * 0.7) >= 0 ? 1 : -1;
      sky(ctx, horizon);
      clouds(ctx, horizon, 1, x, t);
      water(ctx, horizon);
      stage(ctx, 340, horizon, 0.7, () => {
        ctx.translate(0, Math.sin(t * 2) * 2);
        shipWithSub(ctx, t, facing, 1, true);
      });
      waveLine(ctx, horizon, t, x);
    },
  },
  {
    title: "Drop the sub",
    body: (touch) =>
      `${touch ? `Tap ${tap("Dive")}` : `Press ${key("Space")} or ${key("↓")}`} to lower the sub into the sea on the ship's cable. The cable lets go just below the surface and reels back in, then comes back down to meet you when you return. Drive up to the ship to dock, recharge and repair.`,
    scene(ctx, t) {
      const horizon = 96;
      const p = t % DROP_LOOP;
      const y = dropAt(p);
      const gripping = p < DROP.cross ? 1 : p < DROP.rise ? Math.exp(-8 * (p - DROP.cross)) : p < DROP.ready ? 0 : p < DROP.hoist ? 1 - Math.exp(-8 * (p - DROP.ready)) : 1;
      const reel =
        p < DROP.cross ? 0
        : p < DROP.cross + 1 ? clamp01(p - DROP.cross)
        : p < DROP.rise ? 1
        : p < DROP.rise + 1 ? 1 - clamp01(p - DROP.rise)
        : 0;
      sky(ctx, horizon);
      clouds(ctx, horizon, 1, 0, t);
      water(ctx, horizon);
      stage(ctx, 400, horizon, 0.58, () => {
        const sub = { x: SUB_DOCK_OFFSET, y };
        const low = {
          x: sub.x + HOOK.x,
          y: lerp(-2 + HOOK.y + HOOK_DROP, sub.y + HOOK.y, gripping),
        };
        const up = ease(reel);
        drawHook(ctx, CRANE_TIP.x, CRANE_TIP.y, lerp(low.x, CRANE_TIP.x, up), lerp(low.y, CRANE_TIP.y + 18, up));
        drawShip(ctx, t, 1, 0, 0, 0, 0, 0, 0);
        subAt(ctx, sub.x, sub.y, t, { lying: y < 6, prop: y > 20 ? t * 6 : 0 });
        if (y > 20) bubbles(ctx, t, sub.x - 50, sub.y, 4);
      });
      waveLine(ctx, horizon, t);
    },
  },
  {
    title: "Watch your gauges",
    hud: true,
    body: (touch) =>
      `Keep an eye on your gauges. Air runs down while you dive, so surface anywhere to refill it. Battery drains as you move and use lights; if it dies, ${touch ? `tap the pulsing ${tap("Crank")} button` : `mash ${key("U")} and ${key("I")}`} ${touch ? "repeatedly" : "back and forth"} to power the sub yourself. The depth meter shows how deep you are and how deep your hull is safe to. Go past it and the sub is crushed.`,
    scene(ctx, t) {
      const d = tutDepth(t);
      const k = clamp01(d / 120);
      const horizon = 150 - d * 1.6;
      if (horizon > 0) {
        sky(ctx, horizon);
        clouds(ctx, horizon, 1, 0, t);
      }
      const shallow = mixHex("#3cc3da", "#0b3d78", k);
      const deep = mixHex("#1b5fa6", "#031634", k);
      water(ctx, Math.max(0, horizon), H, deep, shallow);
      if (horizon > 0) waveLine(ctx, horizon, t);
      stage(ctx, 0, 0, 1.3, () => {
        const y = 175 / 1.3 + Math.sin(t * 1.4) * 4;
        subAt(ctx, 330 / 1.3, y, t, { tilt: Math.sin(t * 0.7) * 0.05 });
        if (d > 3) bubbles(ctx, t, 330 / 1.3 - 45, y, 5);
      });
    },
  },
  {
    title: "Steer and light the way",
    body: (touch) =>
      `${touch ? "Drag on the left side" : `${key("←")} ${key("→")} ${key("↑")} ${key("↓")} or ${key("W")} ${key("A")} ${key("S")} ${key("D")}`} to steer. The spotlight, sold at island shops, follows where you head${touch ? "" : `; press ${key("L")} to switch it on or off`}. Below about 5 m the sub starts to sink, so keep moving or ${touch ? "tap the depth reading" : `press ${key("E")}`} to hold your depth.`,
    scene(ctx, t) {
      const z = 1.1;
      const sx = 220 + Math.sin(t * 0.8) * 40;
      const sy = 110 + Math.sin(t * 1.3) * 22;
      const tilt = Math.cos(t * 1.3) * 0.18;
      water(ctx, 0, H, "#031634", "#0b3d78");
      stage(ctx, 0, 0, z, () => {
        const scroll = t * 20;
        ctx.save();
        ctx.translate(-scroll, 0);
        floor(ctx, 235, scroll - 10, scroll + W / z + 10, H / z + 20);
        ctx.restore();
        const lx = sx + LAMP.x * Math.cos(tilt) - LAMP.y * Math.sin(tilt);
        const ly = sy + LAMP.x * Math.sin(tilt) + LAMP.y * Math.cos(tilt);
        const spot = STATS.light[1]!;
        const aim = tilt + LAMP_PITCH_FORWARD * DEG;
        const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, spot.range);
        g.addColorStop(0, "rgba(255,236,170,0.75)");
        g.addColorStop(1, "rgba(255,236,170,0)");
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.arc(lx, ly, spot.range, aim - spot.spread, aim + spot.spread);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        for (const [fx, fy, k, tint] of [[390, 70, "bluetang", 0.3], [440, 130, "clownfish", 0.4]] as const) {
          ctx.save();
          ctx.translate(mod(fx - t * 30 + 80, 520) - 60, fy + Math.sin(t + fx) * 6);
          drawCreature(ctx, creature(k, -1, tint));
          ctx.restore();
        }
        subAt(ctx, sx, sy, t, { tilt, up: LIT });
        bubbles(ctx, t, sx - 45, sy, 4);
      });
    },
  },
  {
    title: "Collect treasure",
    body: (touch) =>
      `Bump into small treasure like shells and coins to scoop it up. For anything out of reach, ${touch ? `tap ${tap("Grab")}` : `press ${key("Space")}`} to reach out with the mechanical arm. Hold a direction to aim it.`,
    scene(ctx, t) {
      const z = 1.15;
      const p = t % HAUL_LOOP;
      const subX = haulX(p);
      const subY = haulY(subX, p) + Math.sin(t * 2) * 2;
      const cam = subX - 150;
      const fade = Math.min(clamp01(p / 0.5), clamp01((HAUL_LOOP - p) / 0.6));
      water(ctx, 0, H, "#0a3a73", "#2a9fc4");
      stage(ctx, 0, 0, z, () => {
        ctx.save();
        ctx.translate(-cam, 0);
        floor(ctx, 238, cam - 10, cam + W / z + 10, H / z + 20);
        for (const it of HAUL) {
          const y = floorAt(it.x, 238) - 9;
          const since = p - it.took;
          if (since < 0 || (it.arm && since < CLAW_EXT + CLAW_GRAB * 0.3)) {
            ctx.save();
            ctx.translate(it.x, y);
            drawItem(ctx, it.kind, t);
            ctx.restore();
          } else if (!it.arm && since < 0.5) {
            const k = since / 0.5;
            ctx.save();
            ctx.translate(it.x, y - k * 20);
            ctx.scale(1 + k * 0.4, 1 + k * 0.4);
            ctx.globalAlpha = 1 - k;
            drawItem(ctx, it.kind, t);
            ctx.restore();
          }
        }
        subAt(ctx, subX, subY, t, { tilt: 0.04 });
        for (const it of HAUL) {
          const since = p - it.took;
          const y = floorAt(it.x, 238) - 9;
          if (!it.arm) continue;
          if (since < 0 || since > ARM_TIME + 0.8) continue;
          const mx = subX + CLAW_MOUNT.x;
          const my = subY + CLAW_MOUNT.y;
          const dist = Math.hypot(it.x - mx, y - my);
          const dirX = (it.x - mx) / dist;
          const dirY = (y - my) / dist;
          const c = since;
          let ext = 0;
          let open = 0;
          if (c < CLAW_EXT) {
            ext = c / CLAW_EXT;
            open = ease(clamp01((ext - 0.35) / 0.45));
          } else if (c < CLAW_EXT + CLAW_GRAB) {
            ext = 1;
            open = 1;
          } else if (c < ARM_TIME) {
            ext = 1 - (c - CLAW_EXT - CLAW_GRAB) / CLAW_RET;
            open = 1;
          }
          const tx = mx + dirX * dist * ext;
          const ty = my + dirY * dist * ext;
          const pose = { px: mx, py: my, tx, ty, dirX, dirY, ext, open, reach: dist };
          drawClawArm(ctx, pose);
          if (c < ARM_TIME && c >= CLAW_EXT + CLAW_GRAB * 0.3) {
            ctx.save();
            ctx.translate(tx + dirX * 6, ty + dirY * 6);
            drawItem(ctx, it.kind, t);
            ctx.restore();
          }
          if (c < ARM_TIME) drawClawHead(ctx, pose);
        }
        for (const it of HAUL) {
          const k = (p - it.took - (it.arm ? ARM_TIME : 0)) / 0.8;
          if (k >= 0 && k < 1) popup(ctx, `+$${ITEMS[it.kind].value}`, subX + 40, subY - 22, k);
        }
        ctx.restore();
      });
      if (fade < 1) {
        ctx.fillStyle = `rgba(5,15,40,${1 - fade})`;
        ctx.fillRect(0, 0, W, H);
      }
    },
  },
  {
    title: "Beware of sharks",
    body: () =>
      `Sharks and other big hunters will chase you down, and a few hits will sink your sub, along with everything you hadn't sold yet. Keep your distance and your hull plated. Upgrades make you tougher.`,
    scene(ctx, t) {
      water(ctx, 0, H, "#051a40", "#1a6aa5");
      stage(ctx, 0, 0, 1, () => {
        subAt(ctx, 470, 180 + Math.sin(t * 2) * 4, t, { alarm: true });
        ctx.save();
        ctx.translate(180 + mod(t * 35, 60) - 30, 180);
        drawCreature(ctx, { ...creature("shark", 1), state: "chase" as const, mouth: 0.6 + 0.4 * Math.sin(t * 5) });
        ctx.restore();
      });
      const g = ctx.createRadialGradient(W / 2, H / 2, H / 3, W / 2, H / 2, W * 0.6);
      g.addColorStop(0, "rgba(255,40,40,0)");
      g.addColorStop(1, `rgba(255,40,40,${0.12 + 0.1 * Math.sin(t * 6)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    },
  },
  {
    title: "Sell and upgrade",
    body: (touch) =>
      `Sail next to an island and ${touch ? `tap ${tap("Shop")}` : `press ${key("Enter")} or ${key("E")}`} to sell your haul. Spend the money on a tougher hull, a bigger battery and more. Better gear lets you dive deeper.`,
    scene(ctx, t) {
      const horizon = 250;
      sky(ctx, horizon);
      clouds(ctx, horizon, 1, 0, t);
      water(ctx, horizon);
      stage(ctx, 470, horizon, 0.5, () => drawIsland(ctx, t, "Coral Cove"));
      stage(ctx, 190, horizon, 0.5, () => {
        ctx.translate(0, Math.sin(t * 2) * 2);
        shipWithSub(ctx, t, 1);
      });
      waveLine(ctx, horizon, t);
      popup(ctx, "+$240", 300, 150, (t * 0.6) % 1);
    },
  },
  {
    title: "Sail on",
    body: (touch) =>
      `Every zone is bigger and deeper than the last. Sail to the buoy at the end of a zone and ${touch ? `tap ${tap("Map")}` : `press ${key("Enter")} or ${key("E")}`} to open the route map. Press ${touch ? tap("Menu") : `${key("Esc")} or ${key("P")}`} any time to pause. Now go and find what's down there!`,
    scene(ctx, t) {
      const horizon = 250;
      sky(ctx, horizon);
      clouds(ctx, horizon, 1, 0, t);
      water(ctx, horizon);
      stage(ctx, 540, horizon, 0.7, () => drawBuoy(ctx, t, "Next zone →", 1));
      stage(ctx, 220 + Math.sin(t * 0.5) * 30, horizon, 0.5, () => {
        ctx.translate(0, Math.sin(t * 2) * 2);
        shipWithSub(ctx, t, 1, 1, true);
      });
      waveLine(ctx, horizon, t);
    },
  },
];

/** The how-to-play card. */
export function tutorialHtml(dials: string, depth: string) {
  return `<div class="card tutorial" role="dialog" aria-label="How to play">
    <div class="tut-pic"><canvas width="${W}" height="${H}"></canvas><button class="tut-close" data-tut="close" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="tut-hud-wrap" hidden><div class="panel tut-hud"><div class="dials">${dials}</div></div><div class="depth-meter tut-depth">${depth}</div></div></div>
    <div class="tut-text">
      <p class="tut-step"></p>
      <h2 class="tut-title"></h2>
      <p class="tut-body"></p>
    </div>
    <div class="tut-nav">
      <button class="btn small ghost" data-tut="prev" aria-label="Previous">←</button>
      <div class="tut-dots">${PAGES.map((_, i) => `<button class="tut-dot" data-tut-go="${i}" aria-label="Step ${i + 1}"></button>`).join("")}</div>
      <button class="btn small" data-tut="next" aria-label="Next">→</button>
    </div>
  </div>`;
}

function updateDials(hud: HTMLElement, t: number) {
  const values = [tutAir(t), tutBattery(t)];
  hud.querySelectorAll<HTMLElement>(".dial").forEach((dial, i) => {
    const v = values[i];
    dial.querySelector<SVGElement>(".arc")!.style.strokeDashoffset = String(100 - v * 100);
    dial.classList.toggle("low", v < 0.25);
    const label = dial.parentElement!.querySelector<HTMLElement>(".pct")!;
    label.textContent = `${Math.ceil(v * 100)}%`;
    label.classList.toggle("low", v < 0.25);
  });
  const q = <T extends HTMLElement>(sel: string) => hud.querySelector<T>(sel)!;
  const d = tutDepth(t);
  const rating = STATS.depthRating[0];
  const track = q(".dm-track");
  const height = track.clientHeight;
  const ppm = height / METER_WINDOW;
  track.style.setProperty("--ppm", `${ppm}px`);
  q(".dm-limit").style.top = `${rating * ppm}px`;
  const warn = q(".dm-warn");
  warn.style.top = `${(rating - DEPTH_WARN_RANGE) * ppm}px`;
  warn.style.height = `${DEPTH_WARN_RANGE * ppm}px`;
  const crush = q(".dm-crush");
  crush.style.top = `${rating * ppm}px`;
  crush.style.height = `${CRUSH_DEPTH_SHOWN * ppm}px`;
  const shift = `translateY(${(height / 2 - d * ppm).toFixed(1)}px)`;
  q(".dm-scale").style.transform = shift;
  q(".dm-labels").style.transform = shift;
  q(".dm-depth").textContent = `${Math.round(d)} m`;
  q(".dm-safe").textContent = `Safe to ${rating.toLocaleString()} m`;
  const zone = DEPTH_ZONES[zoneIndexAt(d)].name;
  const here = q(".dm-here");
  if (here.textContent !== zone) here.textContent = zone;
}

/** Wires up a tutorial card already in `root`; returns a function that stops it. */
export function runTutorial(root: HTMLElement, touch: boolean, onClose: () => void) {
  const canvas = root.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const hud = q(".tut-hud-wrap");
  const dots = [...root.querySelectorAll<HTMLElement>(".tut-dot")];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let page = 0;
  let raf = 0;
  let stopped = false;
  let start = performance.now();

  const frame = (now: number) => {
    if (stopped) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const time = reduce ? 0.6 : (now - start) / 1000;
    PAGES[page].scene(ctx, time);
    if (PAGES[page].hud) updateDials(hud, time);
    if (!reduce) raf = requestAnimationFrame(frame);
  };

  const show = (n: number) => {
    page = Math.max(0, Math.min(PAGES.length - 1, n));
    q(".tut-step").textContent = `Step ${page + 1} of ${PAGES.length}`;
    q(".tut-title").textContent = PAGES[page].title;
    q(".tut-body").innerHTML = PAGES[page].body(touch);
    hud.hidden = !PAGES[page].hud;
    dots.forEach((d, i) => d.classList.toggle("on", i === page));
    q<HTMLButtonElement>('[data-tut="prev"]').disabled = page === 0;
    const last = page === PAGES.length - 1;
    const next = q<HTMLButtonElement>('[data-tut="next"]');
    next.textContent = last ? "Done" : "→";
    start = performance.now();
    cancelAnimationFrame(raf);
    requestAnimationFrame(frame);
  };

  const stop = () => {
    stopped = true;
    cancelAnimationFrame(raf);
    removeEventListener("keydown", onKey, true);
  };
  const close = () => {
    stop();
    onClose();
  };
  const next = () => (page === PAGES.length - 1 ? close() : show(page + 1));

  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === "ArrowRight" || e.code === "KeyD") next();
    else if (k === "ArrowLeft" || e.code === "KeyA") show(page - 1);
    else if (k === "Escape") close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  addEventListener("keydown", onKey, true);

  root.style.touchAction = "pan-y";
  let swipe: { x: number; y: number; id: number } | null = null;
  let swiped = false;
  root.addEventListener("pointerdown", (e) => {
    swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
    swiped = false;
  });
  root.addEventListener("pointerup", (e) => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    swiped = true;
    if (dx < 0) show(page + 1);
    else show(page - 1);
  });
  root.addEventListener("pointercancel", () => (swipe = null));

  let wheelSum = 0;
  let wheelLocked = false;
  let wheelIdle = 0;
  root.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      clearTimeout(wheelIdle);
      wheelIdle = window.setTimeout(() => {
        wheelLocked = false;
        wheelSum = 0;
      }, 150);
      if (wheelLocked) return;
      wheelSum += e.deltaX;
      if (Math.abs(wheelSum) < 40) return;
      show(page + (wheelSum > 0 ? 1 : -1));
      wheelLocked = true;
    },
    { passive: false },
  );

  root.addEventListener("click", (e) => {
    if (swiped) {
      swiped = false;
      return;
    }
    const el = e.target as HTMLElement;
    if (el === root) return close();
    const act = el.closest<HTMLElement>("[data-tut]")?.dataset.tut;
    const go = el.closest<HTMLElement>("[data-tut-go]")?.dataset.tutGo;
    if (go !== undefined) show(Number(go));
    else if (act === "next") next();
    else if (act === "prev") show(page - 1);
    else if (act === "close") close();
  });

  show(0);
  return stop;
}
