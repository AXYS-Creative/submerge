/** Scenery behind the route map, in its 360 x 200 view box: coast in the west, open ocean eastward, ice in the south east. */

import { FROZEN } from '../data/routes';

/** Clouds over the parts of the map not yet reached; false shows the whole map. */
const FOG = true;

/** The sky each zone clears once reached, as [cx, cy, rx, ry]; zones in the west are always clear. */
const CLEARINGS: Record<number, [number, number, number, number]> = {
  2: [175, 50, 82, 68],
  3: [175, 152, 82, 68],
  4: [270, 78, 100, 100],
  [FROZEN]: [312, 166, 95, 76],
  6: [335, 100, 60, 65],
};
const WEST: [number, number, number, number] = [40, 100, 118, 165];

// [x, y, scale]
const CLOUDS: [number, number, number][] = [
  [150, 22, 1], [205, 48, 1.2], [262, 18, 0.9], [330, 40, 1.3], [160, 88, 0.9], [232, 96, 1.1],
  [306, 84, 1], [356, 108, 1.1], [150, 138, 1.2], [216, 162, 1], [270, 138, 1.3], [322, 150, 1.2],
  [182, 192, 1.1], [256, 188, 1.3], [338, 188, 1.4], [298, 176, 1], [354, 160, 1],
];

const PUFF =
  'M-20,-5 a11,11 0 0 1 14,-11 a12,12 0 0 1 19,1 a10,10 0 0 1 12,11 a9,9 0 0 1 -3,15 a11,11 0 0 1 -16,4 a12,12 0 0 1 -18,0 a11,11 0 0 1 -13,-7 a8,8 0 0 1 5,-13Z';

const cloud = ([x, y, s]: [number, number, number], i: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><g class="cloud${i % 2 ? ' late' : ''}">
    <path d="${PUFF}" fill="#b9d0e8" transform="translate(2 3)"/>
    <path d="${PUFF}" fill="#f4f9ff"/>
  </g></g>`;

const fog = (reached: Set<number>) => {
  const holes = [WEST, ...Object.entries(CLEARINGS).filter(([z]) => reached.has(Number(z))).map(([, c]) => c)]
    .map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#route-clear)"/>`)
    .join('');
  return `<defs>
    <radialGradient id="route-clear">
      <stop offset="0.6" stop-color="#000"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <mask id="route-fog" maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="200">
      <rect width="360" height="200" fill="#fff"/>${holes}
    </mask>
  </defs>
  <g mask="url(#route-fog)">
    <rect width="360" height="200" fill="#d3e3f3" opacity="0.95"/>
    ${CLOUDS.map(cloud).join('')}
  </g>`;
};

const COAST =
  'M-5,-5 H49 C45,8 31,10 31,24 C31,37 18,39 18,52 C18,64 20,71 11,78 C3,83 3,92 -5,97Z';

const tree = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#3f9e63"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.5}" fill="#62bd7c"/>`;

const palm = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})">
    <path d="M0,0 Q1,-8 4,-13" fill="none" stroke="#94643a" stroke-width="2" stroke-linecap="round"/>
    <path d="M4,-13 q-6,-5 -11,1 q6,-2 11,-1 q-2,-7 -8,-7 q6,1 8,7 q3,-7 9,-5 q-6,1 -9,5 q7,-3 10,3 q-5,-3 -10,-3" fill="#2f9457" stroke="#2f9457" stroke-width="1.2" stroke-linejoin="round"/>
  </g>`;

const island = (x: number, y: number, s: number, palms: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cy="2" rx="27" ry="10" fill="#c4f3ea" opacity="0.55"/>
    <path d="M-19,3 C-16,-4 -6,-6 2,-5 C12,-5 19,-2 20,3 C10,7 -10,7 -19,3Z" fill="#f4dc9c"/>
    <path d="M-10,0 C-7,-6 6,-8 11,-1 C4,1 -4,1 -10,0Z" fill="#58b774"/>
    ${palms > 0 ? palm(-2, -3) : ''}${palms > 1 ? `<g transform="translate(9 -1) scale(-0.75 0.75)">${palm(0, 0)}</g>` : ''}
  </g>`;

const rock = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-9,1 Q0,5 10,1" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
    <path d="M-7,1 L-3,-6 L1,-3 L4,-7 L8,1Z" fill="#6f7f95"/>
  </g>`;

const berg = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})">
    <ellipse cy="1" rx="17" ry="4.5" fill="#fff" opacity="0.55"/>
    <path d="M-12,1 L-6,-10 L-2,-6 L3,-15 L12,1Z" fill="#fff"/>
    <path d="M3,-15 L12,1 L2,1 L5,-6Z" fill="#b9dcf0"/>
  </g>`;

// [x, y, width]
const WAVES: [number, number, number][] = [
  [24, 172, 7], [78, 16, 7], [52, 62, 7], [128, 24, 7], [66, 78, 7], [48, 150, 7], [80, 188, 7],
  [128, 92, 8], [138, 122, 8], [146, 182, 8], [118, 62, 8], [204, 18, 9],
  [208, 96, 9], [218, 134, 9], [222, 176, 9], [266, 18, 11], [338, 22, 12],
  [300, 36, 11], [268, 148, 11], [344, 70, 12], [292, 92, 11], [236, 62, 10],
];

const waves = WAVES.map(
  ([x, y, w], i) =>
    `<path class="wave${i % 2 ? ' late' : ''}" d="M${x - w},${y} q${w / 2},${-w / 3} ${w},0 t${w},0"/>`,
).join('');

const ice = `<rect width="360" height="200" fill="url(#route-cold)"/>
  ${berg(278, 184, 1)}
  ${berg(296, 160, 0.55)}
  ${berg(348, 146, 0.7)}`;

export const routeScenery = (reached: Set<number>) => `<g class="scenery" aria-hidden="true">
  <defs>
    <linearGradient id="route-sea" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="360" y2="0">
      <stop offset="0" stop-color="#a8ebe4"/>
      <stop offset="0.45" stop-color="#6fc4dc"/>
      <stop offset="1" stop-color="#2f69a8"/>
    </linearGradient>
    <radialGradient id="route-cold" gradientUnits="userSpaceOnUse" cx="345" cy="195" r="120">
      <stop offset="0" stop-color="#f2fbff" stop-opacity="0.95"/>
      <stop offset="0.5" stop-color="#cfeaf8" stop-opacity="0.6"/>
      <stop offset="1" stop-color="#cfeaf8" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="360" height="200" fill="url(#route-sea)"/>
  ${!FOG || reached.has(FROZEN) ? ice : ''}
  ${waves}
  <path d="${COAST}" fill="none" stroke="#d3f7ee" stroke-width="11" opacity="0.7"/>
  <path d="${COAST}" fill="#f4dc9c" stroke="#fff" stroke-width="1.5"/>
  <path d="M-5,-5 H33 C29,7 17,8 17,20 C17,32 6,34 5,46 C5,55 1,61 -5,65Z" fill="#7cc87f"/>
  ${tree(7, 11, 5.5)}${tree(17, 8, 4.5)}${tree(8, 24, 4)}${tree(25, 5, 3.5)}
  ${palm(12, 58)}
  ${island(94, 44, 1, 2)}
  ${island(108, 170, 0.8, 1)}
  ${island(240, 38, 0.6, 1)}
  ${rock(300, 58, 0.9)}
  ${FOG ? fog(reached) : ''}
</g>`;
