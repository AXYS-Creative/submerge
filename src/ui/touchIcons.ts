const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const TOUCH_ICONS = {
  shop: svg('<circle cx="12" cy="12" r="9.5"/><path stroke-width="2" d="M14.7 9.2c0-1.2-1.2-2.1-2.7-2.1s-2.7.9-2.7 2.1 1.1 1.8 2.7 2.1 2.7.9 2.7 2.1-1.2 2.1-2.7 2.1-2.7-.9-2.7-2.1M12 5v14"/>'),
  dive: svg('<path stroke-width="3" d="M12 4v15M5.5 12.5 12 19l6.5-6.5"/>'),
  grab: svg('<path stroke-width="3" d="M3 12h7"/><path d="M20.300 7.300 14.600 5.500 10 12l4.600 6.500 5.700-1.800"/><circle cx="10" cy="12" r="2" fill="currentColor" stroke="none"/>'),
  boost: svg('<path fill="currentColor" stroke-width="1.500" d="M13.500 2.500 5 13.500h6L10 21.500l9-11.500h-6z"/>'),
  cruise: svg('<path stroke-width="3" d="m6 6 6 6-6 6M13 6l6 6-6 6"/>'),
  stop: svg('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'),
  drop: svg('<path fill="currentColor" stroke-width="1.500" d="M8 8h8l3 12H5z"/><path d="M9.500 8a2.500 2.500 0 1 1 5 0"/>'),
  radio: svg('<circle cx="12" cy="13" r="1.800" fill="currentColor"/><path d="M8.500 9a5 5 0 0 0 0 8M15.500 9a5 5 0 0 1 0 8M5.500 6a9 9 0 0 0 0 14M18.500 6a9 9 0 0 1 0 14"/>'),
  crank: svg('<path stroke-width="2.800" d="M20 12a8 8 0 1 1-2.500-5.800M20 3.500v5h-5"/>'),
  map: svg('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'),
  portal: svg('<ellipse cx="12" cy="12" rx="5" ry="9.500"/><ellipse cx="12" cy="12" rx="1.500" ry="4.500"/>'),
};

export type TouchIcon = keyof typeof TOUCH_ICONS;

let n = 0;

/** A round control: a face with an icon and a label that swings up around its top now and then. */
export function roundBtn(cls: string, attrs: string, icon: TouchIcon, label: string, delay: number) {
  const id = `rbp-${n++}`;
  return `<button class="round-btn ${cls}" ${attrs} style="--d:${delay}s" aria-label="${label}" hidden><svg class="rb-tag" viewBox="-130 -130 260 260" aria-hidden="true"><path id="${id}" d="M-62 -13A63 63 0 0 1 62 -13" fill="none"/><text class="rb-text"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${label}</textPath></text></svg><span class="rb-face"><span class="rb-icon">${TOUCH_ICONS[icon]}</span></span></button>`;
}

export function setRound(b: HTMLElement, icon: TouchIcon, label: string, turn = 0) {
  b.setAttribute("aria-label", label);
  const text = b.querySelector(".rb-text textPath");
  if (text) text.textContent = label;
  const i = b.querySelector<HTMLElement>(".rb-icon");
  if (i) {
    i.innerHTML = TOUCH_ICONS[icon];
    i.style.rotate = turn ? `${turn}deg` : "";
  }
}
