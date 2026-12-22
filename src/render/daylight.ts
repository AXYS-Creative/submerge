import { clamp } from '../util';

export const DAY_SECONDS = 280;
export const START_DAY = 0.35;
export const NOON = 0.5;

const SUN_UP = 120;
const NIGHT = DAY_SECONDS - SUN_UP;
const SUNRISE = (DAY_SECONDS - SUN_UP) / 2;
const MOON_RISE = 34;
const MOON_UP = 92;
/** Seconds after sunset against seconds of the old, unlingering evening: the dusk glow holds for 10 s, then dark falls, and dawn mirrors it. */
const LIGHT_MAP: [number, number][] = [[0, 0], [10, 2], [24, 14], [136, 106], [150, 118], [160, 120]];

export interface Daylight {
  /** 0 in full daylight, 1 in full night. */
  night: number;
  /** Peaks at sunrise and sunset. */
  warm: number;
  /** Where the sun is on its arc (0 at sunrise, PI at sunset, past PI below the horizon). */
  sunAngle: number;
  /** The same for the moon, which rises well after dark and sets well before dawn. */
  moonAngle: number;
}

/** day runs 0..1: 0 midnight, 0.5 noon; the sun is up for 120 s of the DAY_SECONDS cycle. */
export function daylight(day: number): Daylight {
  const t = day * DAY_SECONDS;
  const sinceSet = (t - SUNRISE - SUN_UP + DAY_SECONDS) % DAY_SECONDS;
  const daytime = t >= SUNRISE && t <= SUNRISE + SUN_UP;
  const sunAngle = daytime ? ((t - SUNRISE) / SUN_UP) * Math.PI : Math.PI + (sinceSet / NIGHT) * Math.PI;
  const moonAngle = Math.min(Math.max(((sinceSet - MOON_RISE) / MOON_UP) * Math.PI, -0.5), Math.PI + 0.5);
  let lightAngle: number;
  if (daytime) lightAngle = sunAngle;
  else {
    let i = 1;
    while (i < LIGHT_MAP.length - 1 && sinceSet > LIGHT_MAP[i][0]) i++;
    const [u0, s0] = LIGHT_MAP[i - 1];
    const [u1, s1] = LIGHT_MAP[i];
    const old = s0 + ((s1 - s0) * (sinceSet - u0)) / (u1 - u0);
    lightAngle = Math.PI + (old / SUN_UP) * Math.PI;
  }
  const h = Math.sin(lightAngle);
  const n = clamp((0.1 - h) / 0.45, 0, 1);
  return { night: n * n * (3 - 2 * n), warm: clamp(1 - Math.abs(h - 0.05) / 0.3, 0, 1), sunAngle, moonAngle };
}

export const MOON_PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];

/** One phase per night, changing at noon so it holds all night; the first night is a waxing crescent. */
export function moonPhase(days: number, day: number) {
  const night = Math.round(days - day) + (day >= 0.5 ? 1 : 0);
  return (night % MOON_PHASES.length) / MOON_PHASES.length;
}
