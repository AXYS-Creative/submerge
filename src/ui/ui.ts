import { drawShip } from "../art/scenery";
import { roundBtn, setRound } from "./touchIcons";
import lockIcon from "../assets/icons/icon-lock.svg?raw";
import { MOON_PHASES, moonPhase } from "../render/daylight";
import infoIcon from "../assets/icons/icon-info.svg?raw";
import gearIcon from "../assets/icons/icon-gear.svg?raw";
import questionIcon from "../assets/icons/icon-question.svg?raw";
import backIcon from "../assets/icons/icon-back.svg?raw";
import peopleIcon from "../assets/icons/icon-people.svg?raw";
import zenIcon from "../assets/icons/icon-zen.svg?raw";
import pinIcon from "../assets/icons/icon-pin.svg?raw";
import trashIcon from "../assets/icons/icon-trash.svg?raw";
import hangerIcon from "../assets/icons/icon-hanger.svg?raw";
import gearsIcon from "../assets/icons/icon-gears.svg?raw";
import bookIcon from "../assets/icons/icon-book.svg?raw";
import saveIcon from "../assets/icons/icon-save.svg?raw";
import heartIcon from "../assets/icons/icon-heart.svg?raw";
import codeIcon from "../assets/icons/icon-code.svg?raw";
import { keeperSvg } from "../art/keepers";
import type { Game } from "../game/game";
import { ZEN_BARS } from "../game/audio";
import type { Action } from "../game/input";
import {
  exportCode,
  importCode,
  loadSave,
  type Difficulty,
  type GearToggle,
  type SaveData,
  type SwitchMode,
} from "../game/save";
import type { AvatarId } from "../game/players";
import {
  playerCount,
  players,
  removePlayer,
  setPlayer,
  slot,
  switchPlayer,
  takeLanding,
} from "../game/players";
import { avatarSvg, bindDelete, bindForm, deleteHtml, formHtml, pickerHtml } from "./players";
import { liquidTitle } from "./liquidTitle";
import { runTutorial, tutorialHtml } from "./tutorial";
import { CELL } from "../game/explored";
import {
  DEPTH_HOLD_DRAIN,
  BREATH_TIME,
  GLITCH_TIME,
  CRUSH_DEPTH_SHOWN,
  DEPTH_WARN_RANGE,
  MAP_SURFACE_FADE,
  MAP_MAX_WIDTH,
  PX_PER_M,
  GAME_VERSION,
} from "../config";
import {
  CLEANUP_BONUS,
  GEAR,
  RADIO,
  STATS,
  UPGRADES,
  topLevel,
  STARTS_EMPTY,
  UPGRADE_ORDER,
  WEIGHTS,
  stockAt,
  type GearId,
  type Loadout,
  type UpgradeId,
} from "../data/upgrades";
import { ZONES, ZONE_ORDER, zoneNumber } from "../data/zones";
import { SKINS, SKIN_ORDER, type SkinId } from "../data/skins";
import { DEPTH_ZONES, METER_WINDOW, zoneIndexAt } from "../data/depthZones";
import {
  ROUTES,
  PORTAL_LINK,
  FROZEN,
  frozenOpen,
  routesFrom,
  type Endpoint,
  type Portal,
} from "../data/routes";
import { routeScenery } from "./routeScenery";
import { ITEMS, ITEM_KINDS, type ItemKind } from "../data/items";
import { drawSub, logoPreview } from "../art/sub";
import { drawItem } from "../art/items";
import { drawCreature } from "../art/creatures";
import { BEHAVIOR, BESTIARY, BESTIARY_ZONES } from "../data/bestiary";
import { CREATURES, CREATURE_EXTENT, type CreatureKind } from "../data/creatures";
import { esc, money, mixColor } from "../util";
import { shelfPolygon } from "../art/polar";

const ICON = {
  fullscreen:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
  exitFullscreen:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
  hull: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z"/></svg>',
  air: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="14" r="6"/><circle cx="17.5" cy="6.5" r="3.5"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M20 5v14l-11-7Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14M4 5v14l11-7Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>',
};

const DIFFICULTIES: { id: Difficulty; name: string; blurb: string; icon: AvatarId }[] = [
  {
    id: "kid",
    icon: "turtle",
    name: "Kid",
    blurb:
      "For little explorers: extra gear, air that makes itself, depth safety to prevent implosion, and your haul is always safe. Stays on for the whole game.",
  },
  {
    id: "casual",
    icon: "fish",
    name: "Casual",
    blurb: "Air pockets in caves, and some loot returns when you come back to a zone.",
  },
  {
    id: "challenge",
    icon: "shark",
    name: "Classic",
    blurb: "No help. Surface for air, and treasure you take stays gone.",
  },
];

const DIM_KEY = "submerge.ui.v1";
/** How long the controls pill stays open on its own. */
const CONTROLS_HINT_MS = 8000;
const MAP_PIN_KEY = "submerge.map-pinned.v1";
const ZONE_DIST_KEY = "submerge.zone-distance.v1";
const SOUNDER_KEY = "submerge.sounder.v1";
const UI_SCALE_KEY = "submerge.ui-scale.v2";
const TOUCH_HIDDEN_KEY = "submerge.touch-hidden.v1";
const SKINS_SHORTCUT_KEY = "submerge.skins-shortcut.v1";
const MUSIC_PLAYER_KEY = "submerge.music-player.v1";
const defaultMusicPlayer = () =>
  !matchMedia("(pointer: coarse) and (max-width: 520px), (pointer: coarse) and (max-height: 520px)")
    .matches;
const MAP_POS_KEY = "submerge.map-pos.v1";
const defaultMapCenter = () => matchMedia("(pointer: coarse)").matches;
const DEPTH_POS_KEY = "submerge.depth-pos.v1";
const UI_SCALE_OLD_KEY = "submerge.ui-scale.v1";
const UI_GROUPS = [
  { id: "hud", label: "Gauges and top bar" },
  { id: "depth", label: "Depth meter" },
  { id: "map", label: "Minimap" },
  { id: "touch", label: "Touch controls" },
] as const;
type UiGroup = (typeof UI_GROUPS)[number]["id"];
const PHONE_LANDSCAPE = "(pointer: coarse) and (orientation: landscape) and (max-height: 520px)";
const defaultUiScales = (): Record<UiGroup, number> =>
  matchMedia(PHONE_LANDSCAPE).matches
    ? { hud: 70, depth: 70, map: 80, touch: 80 }
    : { hud: 100, depth: 100, map: 100, touch: 100 };
const UI_SCALE_MIN = 50;
const UI_SCALE_MAX = 150;
const MAX_TEST_LEVEL = 3;
const DEV_KEY = "submerge-dev";
const devModeOn = () => {
  try {
    const v = localStorage.getItem(DEV_KEY);
    if (v !== null) return v === "1";
  } catch {}
  return ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
};

// Outlasts the title animations in style.css.
const TITLE_INTRO_MS = 1800;
const LOGO = `${import.meta.env.BASE_URL}axys-logo.svg`;

type ModalKind = "title" | "shop" | "menu" | "message" | "map" | "inventory" | "tip";

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) =>
  root.querySelector(sel) as T;

const RING =
  '<svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="track" cx="22" cy="22" r="18" pathLength="100"/><circle class="arc" cx="22" cy="22" r="18" pathLength="100"/></svg>';

/** Shrinks an element to its widest line of text, so a wrapped bubble has no spare room on the right. */
function hugText(el: HTMLElement) {
  el.style.width = "";
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = [...range.getClientRects()];
  if (!rects.length || !el.offsetWidth) return;
  const scale = el.getBoundingClientRect().width / el.offsetWidth;
  const style = getComputedStyle(el);
  const pad = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  el.style.width = `${Math.ceil(Math.max(...rects.map((r) => r.width)) / scale + pad) + 1}px`;
}

const THANKS =
  "Thank you for collecting all the trash in the area! Please, take a little something for your trouble.";

const SHOP_GREETINGS = [
  "Welcome!",
  "Come on in!",
  "Ahoy there, captain!",
  "Good to see you!",
  "Take a look around!",
  "Welcome back, sailor!",
  "Come in, come in!",
  "Fine day for shopping!",
];

export class UI {
  private touchDetected = false;
  private touchHidden = false;
  /** True while touch controls are in use; false on keyboard devices or when the player hides them. */
  get touch() {
    return this.touchDetected && !this.touchHidden;
  }
  private modalKind: ModalKind | null = null;
  get modalOpen() {
    return !!this.modalKind;
  }
  private root: HTMLElement;
  private modal: HTMLElement;
  private lastTrash = "";
  private closeTimer: ReturnType<typeof setTimeout> | undefined;
  private cache = new Map<string, string>();
  private toastTimer = 0;
  private shopRaf = 0;
  private giftTaken = false;
  private greeting = "";
  private giftIntro = false;
  private shopPreview:
    | UpgradeId
    | "scrubbers"
    | "electrolysis"
    | "weights"
    | "candle"
    | "radio"
    | null = null;
  private prevHull = 0;
  private shopIsland = "";
  private shopKeeper: string | undefined;
  private tipNext = () => {};

  constructor(private game: Game) {
    this.root = document.getElementById("ui")!;
    this.root.classList.add("ui-docked");
    this.root.innerHTML = `
      <div class="hud">
        <div class="panel vitals">
          <div class="vitals-top"><div class="hull-row" id="hud-hull"></div><button class="dim-switch" id="btn-dim" role="switch" tabindex="-1" aria-label="Dim the interface" aria-checked="false" title="Dim the interface"><span class="dim-icon">${zenIcon}</span><span class="dim-knob"></span></button></div>
          <div class="dials">
            <div class="dial-col"><div class="dial air" id="hud-air">${RING}${ICON.air}</div><span class="pct" id="pct-air">100%</span><div class="dial-pop" id="pop-air"></div></div>
            <div class="dial-col"><div class="dial batt" id="hud-batt">${RING}${ICON.bolt}</div><span class="pct" id="pct-batt">100%</span><div class="dial-pop" id="pop-batt"></div></div>
          </div>
          <div class="segs">
            <div class="seg away" id="lamp-seg" data-switch="lamp" role="group" aria-label="Spotlight" hidden>
              <span>Light</span><i class="seg-thumb"></i>
              <button tabindex="-1" data-mode="off">off</button><button tabindex="-1" data-mode="on">on</button><button tabindex="-1" data-mode="auto">auto</button>
            </div>
            <div class="seg away" id="sonar-seg" data-switch="sonar" role="group" aria-label="Sonar" hidden>
              <span>Sonar</span><i class="seg-thumb"></i>
              <button tabindex="-1" data-mode="off">off</button><button tabindex="-1" data-mode="on">on</button><button tabindex="-1" data-mode="auto">auto</button>
            </div>
          </div>
          <div class="dial-pop" id="pop-lamp"><h4>Spotlight</h4><p>Press <kbd>L</kbd> to switch between off, on and auto.</p></div>
          <div class="dial-pop" id="pop-sonar"><h4>Sonar</h4><p>Press <kbd>O</kbd> to switch between off, on and auto.</p></div>
        </div>
        <div class="panel zen-player away" id="zen-player">
          <div class="zen-row">
          <div class="zen-bars" id="zen-bars"><i></i><i></i><i></i><i></i><i></i></div>
          <span class="zen-title" id="zen-title">Track 1</span>
          <button tabindex="-1" id="zen-prev" aria-label="Previous track">${ICON.prev}</button>
          <button tabindex="-1" id="zen-play" aria-label="Play">${ICON.play}</button>
          <button tabindex="-1" id="zen-next" aria-label="Next track">${ICON.next}</button>
          </div>
        </div>
        <button class="icon-btn skins-btn" id="btn-skins" aria-label="Skins" title="Skins" hidden>${hangerIcon}</button>
        <div class="panel purse" id="purse" role="button" tabindex="-1" aria-label="Open inventory"><div class="money" id="hud-money">$0</div><div class="cargo" id="hud-cargo">Hold empty</div><div class="trash" id="hud-trash" hidden></div></div>
        <div class="hud-btns">
          <button class="icon-btn" id="btn-full" aria-label="Full screen" hidden>${ICON.fullscreen}</button>
          <button class="icon-btn" id="btn-menu" aria-label="Menu">${gearIcon}</button>
        </div>
      </div>
      <div class="prompt" id="prompt" hidden></div>
      <div class="ctl-hint" id="ctl-hint" hidden><div class="ctl-panel"><div class="ctl-msg" id="ctl-msg"></div><div class="ctl-rows" id="ctl-body"></div></div><button class="ctl-btn" type="button" aria-label="Controls">${infoIcon}</button></div>
      <div class="toast" id="toast" hidden></div>
      <div class="touch" id="touch" hidden>
        <div class="stick-zone" id="stick-zone"></div>
        <div class="stick" id="stick"><div class="knob" id="knob"></div></div>
        <div class="touch-buttons">
          ${roundBtn("crank", 'data-act="crank"', "crank", "Crank", 0)}
          ${roundBtn("secondary", 'id="btn-cruise" data-act="cruise"', "cruise", "Cruise", 1.2)}
          ${roundBtn("secondary", 'id="btn-drop" data-act="drop"', "drop", "Drop", 2.4)}
          ${roundBtn("secondary", 'id="btn-radio" data-act="radio"', "radio", "Radio", 3.6)}
          ${roundBtn("secondary", 'id="btn-spot" data-act="action"', "map", "Map", 0.6)}
          <div class="btn-stack">
            ${roundBtn("secondary", 'id="btn-boost" data-act="boost" data-hold', "boost", "Boost", 1.8)}
            ${roundBtn("primary", 'id="btn-dive" data-act="dive"', "dive", "Dive", 3)}
          </div>
        </div>
        ${roundBtn("secondary spot-pop", 'id="spot-pop" data-act="action"', "shop", "Shop", 0.4)}
      </div>
      <div class="depth-meter away" id="depth-meter">
        <div class="dm-prev-wrap" id="dm-prev-wrap"><div class="dm-prev-clip"><div class="panel dm-tag dm-zone" id="dm-prev"></div></div></div>
        <div class="dm-track" id="dm-track">
          <div class="dm-frame"><div class="dm-scale" id="dm-scale">${this.depthMeterBands()}<div class="dm-warn" id="dm-warn"></div><div class="dm-crush" id="dm-crush"></div><div class="dm-limit" id="dm-limit"></div></div></div>
          <div class="dm-labels" id="dm-labels">${this.depthMeterLabels()}</div>
          <div class="dm-marker"><div class="panel dm-tag dm-here" id="dm-here"></div><b class="dm-depth" id="dm-depth">0 m</b><div class="dial-pop" id="pop-hold"><h4>Depth lock</h4><p>Press <kbd>E</kbd> or <kbd>?</kbd>, or click the reading, to hold your depth. It uses battery. Steer up or down to move, and it holds your new depth; press again to release.</p></div><div class="panel dm-tag dm-safe" id="dm-limit-tag"></div></div>
        </div>
        <div class="dm-foot" id="dm-foot"><div class="dm-prev-clip"><div class="panel dm-tag dm-zone" id="dm-next"></div></div></div>
      </div>
      <canvas class="minimap" id="minimap" width="440" height="220"></canvas>
      <div class="map-hot"></div>
      <div class="minimap-tab"><span id="map-zone"></span><button class="dim-switch map-pin on" id="map-pin" type="button" role="switch" tabindex="-1" aria-label="Pin minimap" aria-checked="true" title="Unpin minimap"><span class="dim-icon">${pinIcon}</span><span class="dim-knob"></span></button></div>
      <button class="sounder" id="sounder" type="button" tabindex="-1" hidden><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="4" r="2"/><path d="M6 8.5a6 6 0 0 0 8 0M3.5 12a10 10 0 0 0 13 0M1.5 16a13 13 0 0 0 17 0"/></svg><span><b id="sounder-depth"></b><small id="sounder-note"></small></span></button>
      <div class="debug-upgrades" id="debug-up"><div class="dbg-scroll"></div></div>
      <div class="overlay" id="modal" hidden></div>`;
    this.modal = $(this.root, "#modal");

    this.applyDevMode();

    $(this.root, "#debug-up").onclick = (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(
        "[data-dbg], [data-zone], [data-all], [data-weights], [data-radio], [data-gear], [data-fast], [data-skin], [data-rain], [data-moon], [data-logo]",
      );
      if (!btn) return;
      btn.blur();
      if (btn.dataset.logo) {
        logoPreview.grate = !logoPreview.grate;
        return;
      }
      if (btn.dataset.skin) {
        const at = SKIN_ORDER.indexOf(this.game.save.skin) + Number(btn.dataset.skin);
        this.game.setSkin(SKIN_ORDER[(at + SKIN_ORDER.length) % SKIN_ORDER.length]);
        return;
      }
      if (btn.dataset.rain) {
        const order = [null, true, false] as const;
        const at = order.indexOf(this.game.debugRain) + Number(btn.dataset.rain);
        this.game.debugRain = order[(at + order.length) % order.length];
        return;
      }
      if (btn.dataset.moon) {
        this.game.stepMoon(Number(btn.dataset.moon));
        return;
      }
      if (btn.dataset.fast) {
        this.game.debugFast = btn.dataset.fast === "1";
        return;
      }
      if (btn.dataset.radio) {
        this.game.save.radio = btn.dataset.radio === "1";
        return;
      }
      if (btn.dataset.weights) {
        this.game.setWeights(btn.dataset.weights === "1");
        return;
      }
      if (btn.dataset.gear) {
        const [id, step] = btn.dataset.gear.split(":");
        this.game.setGear(id as GearId, Number(step));
        return;
      }
      if (btn.dataset.all) {
        const g = this.game;
        const level = Math.max(
          0,
          Math.min(MAX_TEST_LEVEL, this.masterLevel() + Number(btn.dataset.all)),
        );
        g.save.equipped = {};
        for (const id of UPGRADE_ORDER)
          g.save.upgrades[id] = Math.min(level, UPGRADES[id].levels.length - 1);
        g.setWeights(level === MAX_TEST_LEVEL);
        g.save.radio = level === MAX_TEST_LEVEL;
        for (const id of Object.keys(GEAR) as GearId[])
          g.setGear(id, level === MAX_TEST_LEVEL ? 1 : -1, true);
        g.audio.play("chime1");
        g.sub.hull = g.maxHull;
        g.sub.oxygen = g.maxOxygen;
        g.sub.battery = g.maxBattery;
        return;
      }
      if (btn.dataset.zone) {
        const zone = this.stepZone(this.game.save.zone, Number(btn.dataset.zone));
        if (zone !== undefined) this.game.sailTo({ zone, side: "west" });
        return;
      }
      const [id, step] = btn.dataset.dbg!.split(":") as [UpgradeId, string];
      const g = this.game;
      const max = UPGRADES[id].levels.length - 1;
      const before = g.save.upgrades[id];
      delete g.save.equipped[id];
      g.save.upgrades[id] = Math.max(0, Math.min(max, before + Number(step)));
      if (g.save.upgrades[id] > before) g.audio.play("chime1");
      g.sub.hull = g.maxHull;
      g.sub.oxygen = g.maxOxygen;
      g.sub.battery = g.maxBattery;
    };

    $(this.root, "#btn-menu").addEventListener("click", () => this.openMenu());
    $(this.root, "#btn-skins").addEventListener("click", () => this.openSkins());
    new ResizeObserver(([purse]) =>
      $(this.root, "#btn-skins").style.setProperty(
        "--purse-w",
        `${purse.borderBoxSize[0].inlineSize}px`,
      ),
    ).observe($(this.root, "#purse"));
    addEventListener(
      "keydown",
      (e) => {
        const t = e.target;
        if (
          e.code === "KeyE" &&
          !e.repeat &&
          t instanceof HTMLElement &&
          t.tagName === "SUMMARY" &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey
        ) {
          e.preventDefault();
          t.click();
        }
        this.mapKeys(e);
        this.shopKeys(e);
      },
      true,
    );
    $(this.root, "#purse").addEventListener("click", () => this.openInventory());
    $(this.root, "#dm-depth").addEventListener("click", () => this.game.input.tap("hold"));
    for (const id of ["#dm-prev", "#dm-next"])
      $(this.root, id).addEventListener("click", (e) => {
        const tag = e.currentTarget as HTMLElement;
        tag.classList.remove("pop");
        void tag.offsetWidth;
        tag.classList.add("pop");
        this.game.audio.play("menuTick");
        this.zoneMode = (this.zoneMode + 1) % 3;
        localStorage.setItem(ZONE_DIST_KEY, String(this.zoneMode));
        this.toast(["Zone distances", "Zone directions only", "Depth lines on"][this.zoneMode]);
      });
    this.root
      .querySelectorAll<HTMLElement>(".seg")
      .forEach((seg) => new ResizeObserver(() => this.placeThumb(seg)).observe(seg));
    this.root.querySelectorAll<HTMLElement>(".seg").forEach((seg) =>
      seg.addEventListener("click", (e) => {
        const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-mode]");
        if (!btn) return;
        this.game.setSwitch(seg.dataset.switch as "lamp" | "sonar", btn.dataset.mode as SwitchMode);
        btn.blur();
      }),
    );
    this.root.addEventListener("click", (e) => {
      const el = (e.target as HTMLElement).closest(
        'button, [data-act], #purse, .upg, input[type="range"], label.sound-row, summary',
      );
      if (el && !(el as HTMLButtonElement).disabled && !el.closest("#debug-up"))
        this.game.audio.play("menuTick");
    }, true);
    new ResizeObserver(() => {
      this.trackHeight = $(this.root, "#dm-track").clientHeight;
      this.cache.delete("dm-ppm");
    }).observe($(this.root, "#dm-track"));
    const sounder = $(this.root, "#sounder");
    sounder.addEventListener("click", () => {
      this.setSounderMini(!this.sounderMini);
      sounder.blur();
    });
    const dimBtn = $(this.root, "#btn-dim");
    dimBtn.addEventListener("click", () => {
      this.setDim(!this.dim);
      this.toast(this.dim ? "Zen mode on: hover a panel to reveal it" : "Zen mode off");
      dimBtn.blur();
    });
    const audio = this.game.audio;
    const player = $(this.root, "#zen-player");
    player.addEventListener("mousedown", (e) => e.preventDefault());
    player.addEventListener("click", (e) => {
      const id = (e.target as HTMLElement).closest("button")?.id;
      if (id === "zen-prev") audio.zenSkip(-1);
      else if (id === "zen-next") audio.zenSkip(1);
      else if (id === "zen-play") audio.zenPlayPause();
      (document.activeElement as HTMLElement | null)?.blur();
    });
    try {
      this.setDim(localStorage.getItem(DIM_KEY) === "1");
    } catch {}
    let pinned = true;
    try {
      pinned = localStorage.getItem(MAP_PIN_KEY) !== "0";
    } catch {}
    const pin = $(this.root, "#map-pin");
    const setPinned = (on: boolean) => {
      pinned = on;
      this.root.classList.toggle("map-unpinned", !on);
      pin.classList.toggle("on", on);
      pin.setAttribute("aria-checked", String(on));
      pin.title = on ? "Unpin minimap" : "Pin minimap";
      try {
        localStorage.setItem(MAP_PIN_KEY, on ? "1" : "0");
      } catch {}
    };
    setPinned(pinned);
    pin.addEventListener("mousedown", (e) => e.preventDefault());
    $(this.root, ".minimap-tab").addEventListener("click", (e) => {
      if (!this.touch && !(e.target as Element).closest("#map-pin")) return;
      setPinned(!pinned);
      this.toast(
        pinned
          ? "Minimap pinned"
          : this.touch
            ? "Minimap hidden: tap its label to show it"
            : "Minimap unpinned: hover to reveal it",
      );
    });
    try {
      const saved = JSON.parse(localStorage.getItem(UI_SCALE_KEY) ?? "null");
      const old = Number(localStorage.getItem(UI_SCALE_OLD_KEY));
      this.uiChosen =
        saved ?? (old ? Object.fromEntries(UI_GROUPS.map(({ id }) => [id, old])) : {});
    } catch {}
    this.applyUiScales();
    matchMedia(PHONE_LANDSCAPE).addEventListener("change", () => this.applyUiScales());
    let mapCenter = defaultMapCenter();
    try {
      const pos = localStorage.getItem(MAP_POS_KEY);
      if (pos) mapCenter = pos === "center";
    } catch {}
    this.setMapCenter(mapCenter, false);
    try {
      this.setDepthRight(localStorage.getItem(DEPTH_POS_KEY) === "right", false);
    } catch {}
    try {
      this.setTouchHidden(localStorage.getItem(TOUCH_HIDDEN_KEY) === "1", false);
    } catch {}
    try {
      this.setSkinsShortcut(localStorage.getItem(SKINS_SHORTCUT_KEY) === "1", false);
    } catch {}
    let musicPlayer = defaultMusicPlayer();
    try {
      const saved = localStorage.getItem(MUSIC_PLAYER_KEY);
      if (saved) musicPlayer = saved === "1";
    } catch {}
    this.setMusicPlayer(musicPlayer, false);
    this.setupTouch();
    const landing = takeLanding();
    if (!landing) this.showSplash();
    else {
      this.splashSeen = true;
      if (landing === "picker" && playerCount() > 1) this.showPlayers(false);
      else {
        this.showTitle();
        if (!game.hasSave && players[slot]) this.showModePick(true);
      }
    }
  }

  private setTouchHidden(hidden: boolean, save = true) {
    this.touchHidden = hidden;
    this.root.classList.toggle("touch-hidden", hidden);
    const sw = this.modal.querySelector<HTMLElement>("#touch-controls");
    sw?.classList.toggle("on", !hidden);
    sw?.setAttribute("aria-checked", String(!hidden));
    if (!save) return;
    try {
      localStorage.setItem(TOUCH_HIDDEN_KEY, hidden ? "1" : "0");
    } catch {}
  }

  private musicPlayer = true;
  private setMusicPlayer(on: boolean, save = true) {
    this.musicPlayer = on;
    this.root.classList.toggle("no-music-player", !on);
    if (!on) this.game.audio.zenPause();
    const sw = this.modal.querySelector<HTMLElement>("#music-player");
    sw?.classList.toggle("on", on);
    sw?.setAttribute("aria-checked", String(on));
    if (!save) return;
    try {
      localStorage.setItem(MUSIC_PLAYER_KEY, on ? "1" : "0");
    } catch {}
  }

  private skinsShortcut = false;
  private setSkinsShortcut(on: boolean, save = true) {
    this.skinsShortcut = on;
    $(this.root, "#btn-skins").hidden = !on;
    const sw = this.modal.querySelector<HTMLElement>("#skins-shortcut");
    sw?.classList.toggle("on", on);
    sw?.setAttribute("aria-checked", String(on));
    if (!save) return;
    try {
      localStorage.setItem(SKINS_SHORTCUT_KEY, on ? "1" : "0");
    } catch {}
  }

  private depthRight = false;
  private setDepthRight(on: boolean, save = true) {
    this.depthRight = on;
    this.root.classList.toggle("depth-right", on);
    this.modal.querySelectorAll<HTMLElement>("[data-depth-pos]").forEach((b) => {
      const active = (b.dataset.depthPos === "right") === on;
      b.classList.toggle("blue", active);
      b.classList.toggle("ghost", !active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (!save) return;
    try {
      localStorage.setItem(DEPTH_POS_KEY, on ? "right" : "left");
    } catch {}
  }

  private mapCenter = false;
  private setMapCenter(on: boolean, save = true) {
    this.mapCenter = on;
    this.root.classList.toggle("map-center", on);
    this.modal.querySelectorAll<HTMLElement>("[data-map-pos]").forEach((b) => {
      const active = (b.dataset.mapPos === "center") === on;
      b.classList.toggle("blue", active);
      b.classList.toggle("ghost", !active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (!save) return;
    try {
      localStorage.setItem(MAP_POS_KEY, on ? "center" : "left");
    } catch {}
  }

  private uiScales: Record<UiGroup, number> = { hud: 1, depth: 1, map: 1, touch: 1 };
  private uiChosen: Partial<Record<UiGroup, number>> = {};
  private setUiScale(group: UiGroup, percent: number, save = true) {
    const p = Math.min(
      UI_SCALE_MAX,
      Math.max(UI_SCALE_MIN, Number.isFinite(percent) ? percent : 100),
    );
    this.uiScales[group] = p / 100;
    this.root.style.setProperty(`--ui-${group}`, String(p / 100));
    if (!save) return;
    this.uiChosen[group] = p;
    try {
      localStorage.setItem(UI_SCALE_KEY, JSON.stringify(this.uiChosen));
    } catch {}
  }

  private applyUiScales() {
    const defaults = defaultUiScales();
    for (const { id } of UI_GROUPS) {
      this.setUiScale(id, this.uiChosen[id] ?? defaults[id], false);
      this.syncSlider(`ui-scale-${id}`, Math.round(this.uiScales[id] * 100));
    }
    this.syncSlider("ui-scale", this.uiMaster());
  }

  private resetUiScales() {
    this.uiChosen = {};
    try {
      localStorage.removeItem(UI_SCALE_KEY);
      localStorage.removeItem(UI_SCALE_OLD_KEY);
    } catch {}
    this.applyUiScales();
  }

  private uiMaster() {
    const v = UI_GROUPS.map(({ id }) => Math.round(this.uiScales[id] * 100));
    return v.every((x) => x === v[0])
      ? v[0]
      : Math.round(v.reduce((a, b) => a + b, 0) / v.length / 5) * 5;
  }

  private uiSliderRow(id: string, label: string, value: number, hint = "") {
    const fill = Math.round(((value - UI_SCALE_MIN) / (UI_SCALE_MAX - UI_SCALE_MIN)) * 100);
    return `<label class="sound-row">${label}${hint} <input type="range" id="${id}" min="${UI_SCALE_MIN}" max="${UI_SCALE_MAX}" step="5" value="${value}" style="--p:${fill}%"><span class="range-val">${value}%</span></label>`;
  }

  private syncSlider(id: string, value: number) {
    const el = this.modal.querySelector<HTMLInputElement>(`#${id}`);
    if (!el) return;
    el.value = String(value);
    el.style.setProperty(
      "--p",
      `${((value - UI_SCALE_MIN) / (UI_SCALE_MAX - UI_SCALE_MIN)) * 100}%`,
    );
    const label = el.nextElementSibling;
    if (label) label.textContent = `${value}%`;
  }

  private setAllUiScales(percent: number) {
    for (const { id } of UI_GROUPS) {
      this.setUiScale(id, percent);
      this.syncSlider(`ui-scale-${id}`, Math.round(this.uiScales[id] * 100));
    }
    this.syncSlider("ui-scale", Math.round(this.uiScales.hud * 100));
  }

  private dim = false;
  /** The level the test panel's master arrows show: the lowest upgrade level, counting a maxed upgrade as top level. */
  private masterLevel() {
    return Math.min(
      ...UPGRADE_ORDER.map((id) => {
        const lv = this.game.save.upgrades[id];
        return lv >= UPGRADES[id].levels.length - 1 ? MAX_TEST_LEVEL : lv;
      }),
    );
  }

  /** Fades the HUD panels, minimap and depth gauge so they are still readable but out of the way. */
  private setDim(on: boolean) {
    this.dim = on;
    this.root.classList.toggle("ui-dim", on);
    const btn = this.root.querySelector("#btn-dim");
    btn?.classList.toggle("on", on);
    btn?.setAttribute("aria-checked", String(on));
    try {
      localStorage.setItem(DIM_KEY, on ? "1" : "0");
    } catch {}
  }

  // ---- Depth meter -------------------------------------------------------

  /** Positions below are in meters times --ppm (pixels per meter), so the track keeps its scale at any gauge height. */
  private depthMeterBands() {
    return DEPTH_ZONES.map((z, i) => {
      const end = DEPTH_ZONES[i + 1]?.from ?? 12000;
      return `<div class="dm-band" style="top:calc(${z.from} * var(--ppm));height:calc(${end - z.from} * var(--ppm));background:${z.color}"></div>`;
    }).join("");
  }

  private depthMeterLabels() {
    return DEPTH_ZONES.filter((z) => z.from > 0)
      .map(
        (z) =>
          `<span style="top:calc(${z.from} * var(--ppm))">${z.name} · ${z.from.toLocaleString()} m</span>`,
      )
      .join("");
  }

  private glitchAt = 0;
  private glitchNoise = 0;
  private staticCanvas: HTMLCanvasElement | null = null;
  private stepZone(from: number, dir: number) {
    return ZONE_ORDER[ZONE_ORDER.indexOf(from) + dir];
  }

  private deepestZone = 0;
  private trackHeight = 0;
  private wasHeld = false;

  private updateDepthMeter(depth: number) {
    const g = this.game;
    const diving = g.mode === "diving";
    const meter = $(this.root, "#depth-meter");
    meter.classList.toggle("away", !diving);
    if (!diving) {
      this.deepestZone = 0;
      depth = 0;
    }
    g.depthLines = diving && this.zoneMode === 2 && !this.dim;
    const zone = zoneIndexAt(depth);
    if (diving && zone > this.deepestZone) {
      this.deepestZone = zone;
      this.toast(`Entering the ${DEPTH_ZONES[zone].name}`);
    }
    const track = $(this.root, "#dm-track");
    const height = this.trackHeight || track.clientHeight;
    const ppm = height / METER_WINDOW;
    this.set("dm-ppm", `${ppm.toFixed(3)}|${g.depthRating}`, () => {
      track.style.setProperty("--ppm", `${ppm}px`);
      $(this.root, "#dm-limit").style.top = `${g.depthRating * ppm}px`;
      const warn = $(this.root, "#dm-warn");
      const from = Math.max(0, g.depthRating - DEPTH_WARN_RANGE);
      warn.style.top = `${from * ppm}px`;
      warn.style.height = `${(g.depthRating - from) * ppm}px`;
      const crush = $(this.root, "#dm-crush");
      crush.style.top = `${g.depthRating * ppm}px`;
      crush.style.height = `${CRUSH_DEPTH_SHOWN * ppm}px`;
    });
    let shown = depth;
    let scaleAt = depth;
    if (g.glitch > 0) {
      if (performance.now() > this.glitchAt) {
        this.glitchAt = performance.now() + 60 + Math.random() * 90;
        this.glitchNoise = Math.random();
      }
      const surge = g.glitchHeld ? 1 : Math.sin((Math.PI * (GLITCH_TIME - g.glitch)) / GLITCH_TIME);
      scaleAt = depth + surge * (1400 + this.glitchNoise * 600);
      shown = Math.max(0, depth - surge * (500 + this.glitchNoise * 900));
    }
    const shift = `translateY(${(height / 2 - scaleAt * ppm).toFixed(1)}px)`;
    $(this.root, "#dm-scale").style.transform = shift;
    $(this.root, "#dm-labels").style.transform = shift;
    if (g.depthHeld !== this.wasHeld) {
      this.wasHeld = g.depthHeld;
      const readout = $(this.root, "#dm-depth");
      readout.classList.remove("pop");
      void readout.offsetWidth;
      readout.classList.add("pop");
    }
    const over = depth > g.depthRating;
    meter.classList.toggle("danger", over);
    this.set("dm-read", `${Math.round(shown)}|${g.depthRating}|${over}|${g.depthHeld}`, () => {
      $(this.root, "#dm-depth").innerHTML = `${Math.round(shown)} m${g.depthHeld ? lockIcon : ""}`;
      const tag = $(this.root, "#dm-limit-tag");
      tag.textContent = over ? "Too deep!" : `Safe to ${g.depthRating.toLocaleString()} m`;
      tag.classList.toggle("danger", over);
      $(this.root, "#dm-depth").classList.toggle("danger", over);
    });
    this.set("dm-zone", String(zone), () => {
      const here = $(this.root, "#dm-here");
      here.textContent = DEPTH_ZONES[zone].name;
      here.classList.remove("swap");
      void here.offsetWidth;
      here.classList.add("swap");
    });
    const next = DEPTH_ZONES[zone + 1];
    const meters = (m: number) => (Math.ceil(m / 10) * 10).toLocaleString();
    const up = zone > 0 ? DEPTH_ZONES[zone - 1] : null;
    const exact = this.zoneMode !== 1;
    this.set(
      "dm-edges",
      `${zone}|${exact}|${next ? meters(next.from - depth) : ""}|${up ? meters(depth - DEPTH_ZONES[zone].from) : ""}`,
      () => {
        const prev = $(this.root, "#dm-prev");
        const wrap = $(this.root, "#dm-prev-wrap");
        wrap.classList.toggle("open", !!up);
        if (up)
          prev.textContent = exact
            ? `${up.name} ${meters(depth - DEPTH_ZONES[zone].from)} m up`
            : `${up.name} above`;
        $(this.root, "#dm-foot").classList.toggle("open", !!next);
        if (next)
          $(this.root, "#dm-next").textContent = exact
            ? `${next.name} in ${meters(next.from - depth)} m`
            : `${next.name} below`;
      },
    );
  }

  // ---- HUD ---------------------------------------------------------------

  /** 0 exact distances, 1 above / below only, 2 exact distances plus dashed depth lines on screen. */
  private zoneMode = Number(localStorage.getItem(ZONE_DIST_KEY) ?? 0) || 0;
  private sounderMini = localStorage.getItem(SOUNDER_KEY) === "mini";

  private setSounderMini(mini: boolean) {
    this.sounderMini = mini;
    localStorage.setItem(SOUNDER_KEY, mini ? "mini" : "open");
  }

  /** O on the ship: off, small, full. Without the depth readout it is just off and on. */
  cycleShipSonar() {
    const g = this.game;
    const readout = g.up.sonar >= STATS.sounderLevel;
    if (g.shipSonarOff) {
      g.shipSonarOff = false;
      if (readout) this.setSounderMini(true);
    } else if (readout && this.sounderMini) this.setSounderMini(false);
    else g.shipSonarOff = true;
  }

  /** Whether the depth readout is showing in full, so it can carry the treasure call itself. */
  get sounderOpen() {
    return !this.dim && !this.sounderMini && this.game.up.sonar >= STATS.sounderLevel;
  }

  private updateSounder() {
    const g = this.game;
    const el = $(this.root, "#sounder");
    const reading =
      g.mode === "docked" &&
      !g.intro &&
      !g.travel &&
      !g.shipBoosting &&
      !g.shipSonarOff &&
      !this.dim
        ? g.sounding
        : null;
    el.hidden = !reading;
    if (!reading) {
      g.sounderHeight = 0;
      return;
    }
    const note = g.valuableBelow ? "Something valuable below!" : reading.warn;
    this.set("sounder", `${reading.text}|${note}|${this.sounderMini}|${reading.warn}`, () => {
      $(el, "#sounder-depth").textContent = `Floor ${reading.text}`;
      $(el, "#sounder-note").textContent = note;
      el.classList.toggle("mini", this.sounderMini);
      el.classList.toggle("warn", !!reading.warn);
      el.setAttribute(
        "aria-label",
        this.sounderMini ? "Show sea floor depth" : "Hide sea floor depth",
      );
    });
    el.style.left = `${g.mast.x}px`;
    el.style.top = `${g.mast.y}px`;
    const size = this.uiScales.hud / (defaultUiScales().hud / 100);
    el.style.setProperty("--s", `${size}`);
    g.sounderHeight = el.offsetHeight * size;
  }
  private zenLevels = new Array<number>(ZEN_BARS).fill(0);
  private zenBarEls: HTMLElement[] = [];

  private updateZen() {
    const a = this.game.audio;
    this.zenBarEls = this.zenBarEls.length
      ? this.zenBarEls
      : ([...$(this.root, "#zen-bars").children] as HTMLElement[]);
    a.zenLevels(this.zenLevels);
    this.zenBarEls.forEach(
      (el, i) => (el.style.transform = `scaleY(${0.15 + 0.85 * this.zenLevels[i]})`),
    );
    this.set("zen", `${a.zenTrack}${a.zenPlaying}`, () => {
      $(this.root, "#zen-title").textContent = `Track ${a.zenTrack + 1}`;
      const play = $(this.root, "#zen-play");
      play.innerHTML = a.zenPlaying ? ICON.pause : ICON.play;
      play.setAttribute("aria-label", a.zenPlaying ? "Pause" : "Play");
    });
  }

  update() {
    const g = this.game;
    const s = g.sub;
    const diving = g.mode === "diving";
    this.updateZen();
    $(this.root, "#zen-player").classList.toggle("away", !diving && this.modalKind !== "menu");
    this.root.classList.toggle("ui-docked", !diving);
    this.root.querySelectorAll(".seg").forEach((seg) => seg.classList.toggle("away", !diving));

    this.set("hull", `${s.hull}/${g.maxHull}`, () => {
      const lostTo = this.prevHull > s.hull ? Math.min(this.prevHull, g.maxHull) : 0;
      this.prevHull = s.hull;
      $(this.root, "#hud-hull").innerHTML =
        Array.from({ length: STATS.maxHull.length - 1 }, (_, i) => {
          const outline = ICON.hull.replace("<svg", '<svg class="locked"');
          const shield = (cls: string) => ICON.hull.replace("<svg", `<svg class="${cls}"`);
          const filled = i < s.hull ? shield("") : i >= s.hull && i < lostTo ? shield("lost") : "";
          return `<span class="shield">${outline}${filled}</span>`;
        }).join("") +
        `<div class="hull-tip" role="tooltip">${this.shieldTip(s.hull, g.maxHull)}</div>`;
    });
    this.set(
      "dbg",
      UPGRADE_ORDER.map((id) => g.save.upgrades[id]).join() +
        `|${g.save.zone}|${g.mode}|${g.save.weights}|${g.save.radio}|${g.save.candles}|${g.save.scrubbers}|${g.save.electrolysis}|${g.debugFast}|${g.save.skin}|${g.debugRain}|${moonPhase(g.days, g.day)}|${logoPreview.grate}`,
      () => {
        const zone = g.save.zone;
        const prevZone = this.stepZone(zone, -1);
        const nextZone = this.stepZone(zone, 1);
        const label = (z: number) =>
          z === zone || ZONES[z].catalog || ZONES[z].secret || g.save.visited.includes(z)
            ? ZONES[z].name
            : "???";
        const master = this.masterLevel();
        const off = (ok: boolean) => (ok && g.mode === "docked" ? "" : " disabled");
        $(this.root, "#debug-up .dbg-scroll").innerHTML =
          "<h4>Zone (test)</h4>" +
          `<div class="dbg-row"><button tabindex="-1" data-zone="-1" title="${esc(prevZone === undefined ? "" : label(prevZone))}"${off(prevZone !== undefined)}>◀</button><span><b>Zone ${zoneNumber(zone)}/${ZONES.length - 1}</b><small>${label(zone)}</small></span><button tabindex="-1" data-zone="1" title="${esc(nextZone === undefined ? "" : label(nextZone))}"${off(nextZone !== undefined)}>▶</button></div>` +
          `<div class="dbg-row"><button tabindex="-1" data-fast="0"${g.debugFast ? "" : " disabled"}>−</button><span><b>Dev mode</b><small>${g.debugFast ? "On: fast, lit, wide, map revealed, no clipping, no damage" : "Off"}</small></span><button tabindex="-1" data-fast="1"${g.debugFast ? " disabled" : ""}>+</button></div>` +
          `<div class="dbg-row"><button tabindex="-1" data-rain="-1">◀</button><span><b>Rain</b><small>${g.debugRain === null ? "Auto (follows the cycle)" : g.debugRain ? "Always raining" : "Never"}</small></span><button tabindex="-1" data-rain="1">▶</button></div>` +
          `<div class="dbg-row"><button tabindex="-1" data-moon="-1">◀</button><span><b>Moon</b><small>${MOON_PHASES[moonPhase(g.days, g.day) * MOON_PHASES.length]}</small></span><button tabindex="-1" data-moon="1">▶</button></div>` +
          `<div class="dbg-row"><button tabindex="-1" data-skin="-1">◀</button><span><b>Skin</b><small>${SKINS[g.save.skin].name}</small></span><button tabindex="-1" data-skin="1">▶</button></div>` +
          // HIDDEN: OceanGate logo row
          // `<div class="dbg-row"><button tabindex="-1" data-logo="-1">◀</button><span><b>OceanGate logo</b><small>${logoPreview.grate ? "OceanGrate" : "Current"}</small></span><button tabindex="-1" data-logo="1">▶</button></div>` +
          "<h4>Upgrades (test)</h4>" +
          `<div class="dbg-row all"><button tabindex="-1" data-all="-1"${master > 0 ? "" : " disabled"}>−</button><span><b>All upgrades</b><small>Level ${master + 1}/${MAX_TEST_LEVEL + 1}</small></span><button tabindex="-1" data-all="1"${master < MAX_TEST_LEVEL ? "" : " disabled"}>+</button></div>` +
          UPGRADE_ORDER.map((id) => {
            const def = UPGRADES[id];
            const lv = g.save.upgrades[id];
            return `<div class="dbg-row"><button tabindex="-1" data-dbg="${id}:-1">−</button><span><b>${def.title} ${lv + 1}/${def.levels.length}</b><small>${def.levels[lv].name}</small></span><button tabindex="-1" data-dbg="${id}:1">+</button></div>`;
          }).join("") +
          `<div class="dbg-row"><button tabindex="-1" data-weights="0"${g.save.weights ? "" : " disabled"}>−</button><span><b>${WEIGHTS.name}</b><small>${g.save.weights ? "Owned" : "Not owned"}</small></span><button tabindex="-1" data-weights="1"${g.save.weights ? " disabled" : ""}>+</button></div>` +
          `<div class="dbg-row"><button tabindex="-1" data-radio="0"${g.save.radio ? "" : " disabled"}>−</button><span><b>${RADIO.name}</b><small>${g.save.radio ? "Owned" : "Not owned"}</small></span><button tabindex="-1" data-radio="1"${g.save.radio ? " disabled" : ""}>+</button></div>` +
          (Object.keys(GEAR) as GearId[])
            .map((id) => {
              const have = id === "candles" ? g.save.candles : Number(g.save[id]);
              const max = id === "candles" ? GEAR.candles.max : 1;
              const label =
                id === "candles" ? `Carries ${have}/${max}` : have ? "Owned" : "Not owned";
              return `<div class="dbg-row"><button tabindex="-1" data-gear="${id}:-1"${have > 0 ? "" : " disabled"}>−</button><span><b>${GEAR[id].name}</b><small>${label}</small></span><button tabindex="-1" data-gear="${id}:1"${have < max ? "" : " disabled"}>+</button></div>`;
            })
            .join("");
      },
    );
    this.updateSounder();
    this.drawMap();
    this.set("zone", String(g.save.zone), () => {
      $(this.root, "#map-zone").textContent =
        `Zone ${zoneNumber(g.save.zone)} · ${ZONES[g.save.zone].name}`;
    });
    this.set("theme", String(g.uiDark > 0.5), () =>
      this.root.classList.toggle("ui-dark", g.uiDark > 0.5),
    );
    this.meter("air", s.oxygen / g.maxOxygen);
    this.meter("batt", s.battery / g.maxBattery);
    this.set(
      "switches",
      `${g.up.light}|${g.up.sonar}|${g.save.lamp}|${g.save.sonar}|${g.isShark}`,
      () => {
        for (const [key, owned] of [
          ["lamp", g.up.light],
          ["sonar", g.up.sonar],
        ] as const) {
          const seg = $(this.root, `#${key}-seg`);
          seg.hidden = owned < 1 || g.isShark;
          seg
            .querySelectorAll<HTMLButtonElement>("[data-mode]")
            .forEach((b) => b.classList.toggle("on", b.dataset.mode === g.save[key]));
          this.placeThumb(seg);
        }
      },
    );
    this.updatePopovers();

    this.updateDepthMeter(g.depthM);
    this.set("money", money(g.save.money), (v) => ($(this.root, "#hud-money").textContent = v));
    const n = g.cargoCount();
    this.set(
      "cargo",
      n ? `Hold: ${n}/${g.cargoCap} · ${money(g.cargoValue())}` : "Hold empty",
      (v) => ($(this.root, "#hud-cargo").textContent = v),
    );

    const trash = g.trashStatus;
    this.set("trash", trash ? `${trash.got}|${trash.total}|${trash.earned}` : "", () => {
      const el = $(this.root, "#hud-trash");
      el.hidden = !trash;
      if (!trash) return;
      el.innerHTML = `${trashIcon}<span>Trash Gathered: ${trash.got}/${trash.total}${trash.earned && trash.got >= trash.total ? " ✓" : ""}</span>`;
      el.classList.toggle("done", trash.got >= trash.total);
      const at = `${g.save.zone}:${trash.got}`;
      const [zone, got] = this.lastTrash.split(":").map(Number);
      if (this.lastTrash && zone === g.save.zone && trash.got > got) {
        el.classList.remove("pulse");
        void el.offsetWidth;
        el.classList.add("pulse");
      }
      this.lastTrash = at;
    });

    const cruiseDir = g.cruise || (diving ? g.cruiseOffer : 0);
    const arrow = (d: number) => (d < 0 ? "←" : "→");
    const cruiseLabel = g.shipCruise
      ? `Cruising ${arrow(g.shipCruise)}`
      : g.mode === "docked"
        ? `Cruise ${arrow(g.ship.facing)}`
        : cruiseDir
          ? `${g.cruise ? "Cruising" : "Cruise"} ${cruiseDir < 0 ? "↑" : "↓"}`
          : "";
    const cruising = g.cruise || g.shipCruise;
    this.set("cruise", `${cruiseLabel}|${cruising}|${this.touch}`, () => {
      const b = $(this.root, "#btn-cruise");
      b.hidden = !cruiseLabel || !this.touch;
      const turn =
        g.shipCruise || g.mode === "docked"
          ? (g.shipCruise || g.ship.facing) < 0
            ? 180
            : 0
          : cruiseDir < 0
            ? -90
            : 90;
      if (cruising) setRound(b, "stop", "Stop");
      else setRound(b, "cruise", cruiseLabel || "Cruise", turn);
    });

    const spot = g.dockSpot();
    const prompt = this.promptText(spot);
    this.set("prompt", `${prompt}|${this.ctlVisible()}`, () => {
      const el = $(this.root, "#prompt");
      el.innerHTML = prompt;
      el.hidden = !prompt || this.ctlVisible();
    });

    this.updateControlsHint(diving, prompt);

    if (this.touch) {
      const docked = !diving && !this.modalKind && !g.travel;
      const canAct = !this.modalKind && !g.travel;
      const turn = diving
        ? Math.round((Math.atan2(g.clawDir().y, g.clawDir().x) * 180) / Math.PI / 5) * 5
        : 0;
      this.set("t-dive", `${canAct}|${diving}|${turn}`, () => {
        const b = $(this.root, "#btn-dive");
        b.hidden = !canAct;
        if (diving) setRound(b, "grab", "Grab", turn);
        else setRound(b, "dive", "Dive");
      });
      const label =
        docked && spot
          ? spot.kind === "shop"
            ? ""
            : spot.kind === "portal"
              ? "Portal"
              : spot.side === "east"
                ? "Map →"
                : "← Map"
          : "";
      this.set("t-spot", label, () => {
        const b = $(this.root, "#btn-spot");
        if (label) setRound(b, spot?.kind === "portal" ? "portal" : "map", label);
        b.hidden = !label;
      });
      const boost = (g.mode === "docked" && !this.modalKind && !g.travel) || (diving && g.canBoost);
      this.set("t-boost", String(boost), () => ($(this.root, "#btn-boost").hidden = !boost));
      const radio = g.radioReady;
      this.set("t-radio", String(radio), () => ($(this.root, "#btn-radio").hidden = !radio));
      const drop = diving && g.weightsOn;
      this.set("t-drop", String(drop), () => ($(this.root, "#btn-drop").hidden = !drop));
      const crank = diving && s.battery <= 0;
      this.set("t-crank", String(crank), () =>
        this.root.querySelectorAll<HTMLElement>(".crank").forEach((b) => (b.hidden = !crank)),
      );
    }
  }

  /** Puts the shop button over the island the ship is at (screen px); null hides it. */
  placeSpotPop(x: number, y: number, show: number) {
    const el = $(this.root, "#spot-pop");
    const on = this.touch && show > 0.05 && !this.modalKind;
    if (el.hidden === on) el.hidden = !on;
    if (!on) return;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.opacity = String(show);
  }

  private ctlShown = new Set<string>();
  private ctlUntil = 0;
  private ctlFade = 0;

  /** The info pill: opens by itself for a few seconds the first time the ship and the sub are driven, then folds away until hovered. */
  private ctlVisible() {
    return !this.touch && !this.modalKind && !this.game.travel && !this.game.world.def.catalog;
  }

  private updateControlsHint(diving: boolean, message: string) {
    const g = this.game;
    const el = $(this.root, "#ctl-hint");
    const show = this.ctlVisible();
    this.set("ctl-show", String(show), () => (el.hidden = !show));
    if (!show) return;
    const mode = diving ? "sub" : "ship";
    if (!this.ctlShown.has(mode)) {
      this.ctlShown.add(mode);
      this.ctlUntil = performance.now() + CONTROLS_HINT_MS;
    }
    const k = (...keys: string[]) => keys.map((x) => `<kbd>${x}</kbd>`).join("");
    const rows: [string, string][] = diving
      ? [
          [k("←", "↑", "↓", "→") + " or " + k("WASD"), "Steer"],
          ...(g.canBoost ? [[k("Shift"), "Boost"] as [string, string]] : []),
          [k("C"), "Cruise up or down"],
          ...(g.gear.radio ? [[k("R"), "Call the ship"] as [string, string]] : []),
          ...(g.up.light > 0 && !g.isShark
            ? [[k("L"), "Toggle spotlight"] as [string, string]]
            : []),
          ...(g.up.sonar > 0 && !g.isShark ? [[k("O"), "Toggle sonar"] as [string, string]] : []),
          ...(g.isShark ? [] : [[k("Space"), "Mechanical arm"] as [string, string]]),
          [k("E") + " or " + k("/"), "Lock depth"],
          ...(g.weightsOn ? [[k("Q") + " or " + k("."), "Drop weights"] as [string, string]] : []),
        ]
      : [
          [k("←", "→") + " or " + k("A", "D"), "Sail"],
          [k("Shift"), "Boost"],
          [k("C"), "Cruise left or right"],
          [k("Space") + " or " + k("↓"), "Dive"],
          [k("E") + " or " + k("Enter"), "Shop, map"],
        ];
    this.set("ctl-body", rows.join("|"), () => {
      $(this.root, "#ctl-body").innerHTML = rows
        .map(([a, b]) => `<div class="ctl-row"><span>${a}</span><span>${b}</span></div>`)
        .join("");
    });
    this.set("ctl-msg", message, () => {
      clearTimeout(this.ctlFade);
      el.classList.toggle("has-msg", !!message);
      if (message) {
        $(this.root, "#ctl-msg").innerHTML = message;
        el.classList.add("msg-only");
      } else {
        this.ctlFade = window.setTimeout(() => {
          el.classList.remove("msg-only");
          $(this.root, "#ctl-msg").innerHTML = "";
        }, 400);
      }
    });
    el.classList.toggle("open", performance.now() < this.ctlUntil);
  }

  private promptText(spot: ReturnType<Game["dockSpot"]>) {
    const g = this.game;
    if (this.modalKind || g.travel) return "";
    const key = (k: string) => (this.touch ? "" : `<kbd>${k}</kbd> `);
    if (g.mode === "docked") {
      if (spot?.kind === "shop") return "";
      if (spot?.kind === "portal")
        return `${this.touch ? "" : "<kbd>Enter</kbd> or <kbd>E</kbd> "}Enter the portal`;
      if (spot?.kind === "sail") return this.touch ? "Open the route map" : "";
      return "";
    }
    const s = g.sub;
    if (s.battery <= 0)
      return this.touch
        ? "Battery empty! Tap the Crank button to turn the rudders"
        : 'Battery empty! Tap <kbd class="tap">U</kbd><kbd class="tap tap-b">I</kbd> back and forth to crank';
    if (g.depthM > g.depthRating) return `Too deep! Rise above ${g.depthRating} m`;
    if (s.oxygen < g.maxOxygen * 0.25) return "Air running low! Head for the surface";
    const cruiseDir = g.cruise || g.cruiseOffer;
    const cruiseTip =
      cruiseDir && !this.touch
        ? `${g.cruise ? `Cruising ${cruiseDir < 0 ? "↑" : "↓"} · <kbd>C</kbd> to stop` : `<kbd>C</kbd> Cruise ${cruiseDir < 0 ? "↑" : "↓"}`}`
        : "";
    if (g.weightsOn && (s.diveTime < 7 || g.cruise < 0)) {
      const drop = this.touch
        ? "Tap Drop to let go of your weights and rise faster"
        : "<kbd>Q</kbd> or <kbd>.</kbd> Drop your weights to rise faster";
      return cruiseTip ? `${cruiseTip} · ${drop}` : drop;
    }
    if (cruiseTip) return cruiseTip;
    if (s.diveTime < 4 && g.save.stats.dives <= 2) return "Return to the ship to dock and recharge";
    return "";
  }

  private mapBg: { world: Game["world"]; canvas: HTMLCanvasElement } | null = null;
  private mapScroll = 0;
  private mapScrollX = 0;
  private mapFog: {
    explored: NonNullable<Game["explored"]>;
    version: number;
    canvas: HTMLCanvasElement;
  } | null = null;

  private fogLayer(W: number, fullH: number, sx: number, sy: number) {
    const ex = this.game.explored;
    if (!ex) return null;
    if (this.mapFog?.explored === ex && this.mapFog.version === ex.version)
      return this.mapFog.canvas;
    const mask = document.createElement("canvas");
    mask.width = ex.cols;
    mask.height = ex.rows;
    const mctx = mask.getContext("2d")!;
    const img = mctx.createImageData(ex.cols, ex.rows);
    for (let i = 0; i < ex.cells.length; i++) img.data[i * 4 + 3] = ex.cells[i] ? 255 : 0;
    mctx.putImageData(img, 0, 0);
    const c = this.mapFog?.explored === ex ? this.mapFog.canvas : document.createElement("canvas");
    c.width = W;
    c.height = fullH;
    const f = c.getContext("2d")!;
    f.fillStyle = "#060a1a";
    f.fillRect(0, 0, W, fullH);
    f.globalCompositeOperation = "destination-out";
    f.imageSmoothingEnabled = true;
    f.drawImage(mask, 0, 24, W, ex.rows * CELL * sy);
    const skyEdge = 24 + MAP_SURFACE_FADE;
    const open = f.createLinearGradient(0, 0, 0, skyEdge);
    open.addColorStop(0, "rgba(0,0,0,1)");
    open.addColorStop(24 / skyEdge, "rgba(0,0,0,1)");
    open.addColorStop(1, "rgba(0,0,0,0)");
    f.fillStyle = open;
    f.fillRect(0, 0, W, skyEdge);
    this.mapFog = { explored: ex, version: ex.version, canvas: c };
    return c;
  }

  private mapTargetX(g: Game, mx: (x: number) => number, W: number, fullW: number) {
    const x = g.mode === "diving" ? g.sub.x : g.ship.x;
    return Math.max(0, Math.min(fullW - W, mx(x) - W / 2));
  }

  private drawMap() {
    const g = this.game;
    const w = g.world;
    const ctx = ($(this.root, "#minimap") as HTMLCanvasElement).getContext("2d")!;
    const W = 440;
    const H = 220;
    const sx = W / Math.min(w.width, MAP_MAX_WIDTH);
    const sy = sx;
    const fullW = Math.max(W, Math.ceil(w.width * sx));
    const fullH = Math.max(H, Math.ceil(24 + (w.maxFloor + 100) * sy));
    const mx = (x: number) => x * sx;
    const my = (y: number) => 24 + Math.max(0, y) * sy;

    if (this.mapBg?.world !== w) {
      const c = document.createElement("canvas");
      c.width = fullW;
      c.height = fullH;
      const b = c.getContext("2d")!;
      b.fillStyle = w.def.water[1];
      b.fillRect(0, 0, fullW, fullH);
      const sea = b.createLinearGradient(0, 24, 0, fullH);
      sea.addColorStop(0, w.def.water[0]);
      sea.addColorStop(1, w.def.water[1]);
      b.fillStyle = sea;
      b.fillRect(0, 24, fullW, fullH - 24);
      b.fillStyle = w.def.sky[1];
      b.fillRect(0, 0, fullW, 24);
      b.fillStyle = w.def.ground[0];
      b.beginPath();
      b.moveTo(0, fullH);
      for (let px = 0; px <= fullW; px += 2) b.lineTo(px, my(w.floorAt(px / sx)));
      b.lineTo(fullW, fullH);
      b.closePath();
      b.fill();
      b.save();
      b.beginPath();
      b.moveTo(0, fullH);
      for (let px = 0; px <= fullW; px += 2) b.lineTo(px, my(w.floorAt(px / sx)));
      b.lineTo(fullW, fullH);
      b.closePath();
      b.clip();
      b.fillStyle = mixColor(w.def.ground[1], "#050A1E", 0.7);
      b.beginPath();
      for (const c of w.caveBlobs) {
        b.moveTo(mx(c.x + c.r), my(c.y));
        b.ellipse(
          mx(c.x),
          my(c.y),
          Math.max(1, c.r * sx),
          Math.max(1, c.r * sy),
          0,
          0,
          Math.PI * 2,
        );
      }
      if (w.abyss) {
        const pts = w.abyssOutline(0, fullW / sx, 2 / sx);
        b.moveTo(mx(pts[0][0]), my(pts[0][1]));
        for (const [x, y] of pts) b.lineTo(mx(x), my(y));
        b.closePath();
      }
      b.fill();
      b.restore();
      for (const isl of w.def.islands) {
        const ix = mx(isl.x);
        b.fillStyle = "#F5D58A";
        b.beginPath();
        b.moveTo(ix - 11, 24);
        b.quadraticCurveTo(ix, 4, ix + 11, 24);
        b.closePath();
        b.fill();
        b.fillStyle = "#6CC57A";
        b.beginPath();
        b.moveTo(ix - 7, 17);
        b.quadraticCurveTo(ix, 8, ix + 7, 17);
        b.closePath();
        b.fill();
      }
      const shelf = w.def.polar?.shelf;
      if (shelf) {
        b.beginPath();
        shelfPolygon(shelf).forEach(([x, y], i) =>
          i ? b.lineTo(mx(x), 24 + y * sy) : b.moveTo(mx(x), 24 + y * sy),
        );
        b.closePath();
        b.fillStyle = "rgba(226,244,253,0.88)";
        b.fill();
        b.lineJoin = "round";
        b.lineWidth = 1.5;
        b.strokeStyle = "rgba(255,255,255,0.95)";
        b.stroke();
      }
      this.mapBg = { world: w, canvas: c };
      this.mapScroll = 0;
      this.mapScrollX = this.mapTargetX(g, mx, W, fullW);
    }
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this.mapBg.canvas, 0, 0);

    const follow = g.mode === "diving" ? my(g.sub.y) - H / 2 : 0;
    const scroll = Math.max(0, Math.min(fullH - H, follow));
    this.mapScroll += (scroll - this.mapScroll) * 0.12;
    this.mapScrollX += (this.mapTargetX(g, mx, W, fullW) - this.mapScrollX) * 0.12;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this.mapBg.canvas, this.mapScrollX, this.mapScroll, W, H, 0, 0, W, H);
    const fog = this.fogLayer(fullW, fullH, sx, sy);
    if (fog && !g.debugFast && !g.world.def.catalog)
      ctx.drawImage(fog, this.mapScrollX, this.mapScroll, W, H, 0, 0, W, H);
    ctx.save();
    ctx.translate(-this.mapScrollX, -this.mapScroll);

    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    const hw = g.view.w;
    const hh = g.view.h;
    ctx.strokeRect(mx(g.cam.x - hw / 2), my(g.cam.y - hh / 2), hw * sx, hh * sy);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(mx(g.ship.x) - 7, 16, 14, 8);
    if (g.mode === "diving") {
      ctx.fillStyle = "#FFD34D";
      ctx.strokeStyle = "#14245A";
      ctx.beginPath();
      ctx.arc(mx(g.sub.x), my(g.sub.y), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    if (g.glitch > 0) this.drawStatic(ctx, W, H);
  }

  private drawStatic(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const noise = (this.staticCanvas ??= document.createElement("canvas"));
    noise.width = W / 4;
    noise.height = H / 4;
    const n = noise.getContext("2d")!;
    const img = n.createImageData(noise.width, noise.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    n.putImageData(img, 0, 0);
    const fade = Math.min(1, this.game.glitch / 0.4);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.92 * fade;
    ctx.drawImage(noise, 0, 0, W, H);
    ctx.restore();
  }

  private updatePopovers() {
    const g = this.game;
    const s = g.sub;
    const save = g.gear;
    const row = (text: string) => `<p>${text}</p>`;
    const tank = UPGRADES.oxygen.levels[g.up.oxygen];
    const stretch = save.scrubbers && s.battery > 0 ? 1 / GEAR.scrubbers.drain : 1;
    const air = Math.ceil(s.oxygen * stretch);
    const total = Math.round(g.maxOxygen * stretch);
    this.set(
      "pop-air",
      `${air}|${total}|${g.candlesLeft}|${save.candles}|${save.scrubbers}|${save.electrolysis}|${s.battery > 0}|${g.up.oxygen}|${g.isShark}`,
      () => {
        if (g.isShark) {
          $(this.root, "#pop-air").innerHTML =
            "<h4>Oxygen</h4>" + row("Unlimited air, since you're a shark.");
          return;
        }
        const lines = [
          `<h4>Oxygen · ${esc(tank.name)}</h4>`,
          row(`<b>${air} s</b> of air left, out of ${total} s.`),
          row(
            (save.scrubbers
              ? "Air runs down more slowly than the clock thanks to the scrubbers, and"
              : "Air runs down by a second every second you are underwater, and") +
              " surfacing refills it. With an empty tank you can hold your breath for " +
              BREATH_TIME +
              " s before the air gives out.",
          ),
          row(
            "A sealed sub has no endless air: as oxygen runs out, carbon dioxide (CO₂) builds up to toxic levels.",
          ),
        ];
        if (save.scrubbers)
          lines.push(
            row(
              `<b>${GEAR.scrubbers.name}</b> ${s.battery > 0 ? `filter the CO₂, so air lasts ${Math.round((1 / GEAR.scrubbers.drain - 1) * 100)}% longer, drawing on the battery.` : "are offline: the battery is empty."}`,
            ),
          );
        if (save.electrolysis)
          lines.push(
            row(
              `<b>${GEAR.electrolysis.name}</b> ${s.battery > 0 ? "is making fresh oxygen from seawater, drawing on the battery." : "is offline: the battery is empty."}`,
            ),
          );
        if (save.candles)
          lines.push(
            row(
              `<b>${g.candlesLeft} of ${save.candles}</b> oxygen ${save.candles === 1 ? "candle" : "candles"} left. One lights itself for ${GEAR.candles.seconds} s more air when the tank is nearly empty, and docking restocks them.`,
            ),
          );
        $(this.root, "#pop-air").innerHTML = lines.join("");
      },
    );
    const cell = UPGRADES.battery.levels[g.up.battery];
    const range = Math.round(s.battery / PX_PER_M);
    this.set(
      "pop-batt",
      `${g.maxBattery}|${save.electrolysis}|${save.scrubbers}|${g.up.battery}|${g.up.light}|${g.up.sonar}|${g.depthHeld}|${g.weightsOn}|${g.lampOn}|${g.sonarOnline}|${g.isShark}`,
      () => {
        if (g.isShark) {
          $(this.root, "#pop-batt").innerHTML =
            "<h4>Energy</h4>" + row("Consume fish to increase your energy.");
          return;
        }
        const lines = [
          `<h4>Battery · ${esc(cell.name)}</h4>`,
          row(
            `About <b><span id="batt-range">${range.toLocaleString()}</span> m</b> of driving left, out of ${Math.round(g.maxBattery / PX_PER_M).toLocaleString()} m.`,
          ),
          row(
            "The <b>Motor</b> drains the battery as the sub moves, and docking with the ship recharges it.",
          ),
          row(
            this.touch
              ? "If it runs out, tap the pulsing Crank button to turn the rudders by hand."
              : 'If it runs out, press <kbd class="tap">U</kbd> and <kbd class="tap tap-b">I</kbd> back and forth to turn the rudders by hand.',
          ),
        ];
        if (g.lampOn)
          lines.push(
            row(
              `The <b>Spotlight</b> draws about ${STATS.lampDrain[g.up.light]} a second while it is lit. Turn it off to save charge.`,
            ),
          );
        if (g.sonarOnline)
          lines.push(
            row(
              `Each <b>Sonar</b> ping costs ${STATS.sonarPingCost[g.up.sonar]}, and it stops pinging when the battery is dead.`,
            ),
          );
        if (g.depthHeld) {
          const heavy = g.weightsOn
            ? ` It costs ${WEIGHTS.holdDrain} times as much with the <b>Dive weights</b> still attached; drop them to hold with less.`
            : "";
          lines.push(
            row(
              `Locking your <b>Depth</b> uses about ${DEPTH_HOLD_DRAIN} a second to stay put.${heavy}`,
            ),
          );
        }
        if (save.electrolysis)
          lines.push(
            row(
              `The <b>${GEAR.electrolysis.name}</b> also draws power, even when you are sitting still.`,
            ),
          );
        if (save.scrubbers)
          lines.push(
            row(
              save.electrolysis
                ? `The <b>${GEAR.scrubbers.name}</b> sit idle while the ${GEAR.electrolysis.name} runs, so they use no extra power.`
                : `The <b>${GEAR.scrubbers.name}</b> also draw about ${GEAR.scrubbers.batteryDrain} a second while you are below the surface, even sitting still, and stop when the battery is empty.`,
            ),
          );
        $(this.root, "#pop-batt").innerHTML = lines.join("");
      },
    );
    // Updated on its own: rebuilding the popup restarts the U / I key animation.
    this.set("batt-range", range.toLocaleString(), (v) => {
      const el = this.root.querySelector("#batt-range");
      if (el) el.textContent = v;
    });
  }

  /** Slides a switch's highlight under its selected option. */
  private placeThumb(seg: HTMLElement) {
    const btn = seg.querySelector<HTMLButtonElement>(".on");
    if (!btn || !btn.offsetWidth) return;
    const thumb = $(seg, ".seg-thumb");
    const first = !thumb.classList.contains("placed");
    thumb.style.width = `${btn.offsetWidth}px`;
    thumb.style.height = `${btn.offsetHeight}px`;
    thumb.style.transform = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`;
    if (first) requestAnimationFrame(() => thumb.classList.add("placed"));
  }

  private meter(id: string, frac: number) {
    const pct = Math.max(0, Math.min(1, frac));
    this.set(id, String((pct * 200) | 0), () => {
      const el = $(this.root, `#hud-${id}`);
      this.setArc(el, pct);
      el.classList.toggle("low", pct < 0.25);
      const label = $(this.root, `#pct-${id}`);
      label.textContent = `${Math.ceil(pct * 100)}%`;
      label.classList.toggle("low", pct < 0.25);
      el.classList.toggle("dead", pct <= 0);
      label.classList.toggle("dead", pct <= 0);
    });
  }

  private setArc(el: HTMLElement, frac: number) {
    $(el, ".arc").style.strokeDashoffset = String(100 - Math.max(0, Math.min(1, frac)) * 100);
  }

  private set(key: string, value: string, apply: (v: string) => void) {
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    apply(value);
  }

  showTrashTip() {
    this.showTip("#hud-trash", [
      `<h2>Trash tracker</h2>
        <p>This is where we keep count of the trash we've gathered in each zone. Clear it all for a thank-you gift!</p>
        <p class="tip-note"><span class="info-icon">${infoIcon}</span>You won't find any trash in caves.</p>`,
    ]);
  }

  showAirTip() {
    const title = (icon: "air" | "bolt", text: string) =>
      `<h2><span class="tip-icon ${icon}">${ICON[icon]}</span>${text}</h2>`;
    const note = (text: string) =>
      `<p class="tip-note"><span class="info-icon">${infoIcon}</span>${text}</p>`;
    const crank = this.touch
      ? "tap the <b>Crank</b> button over and over"
      : `press <kbd class="tap">U</kbd> and <kbd class="tap tap-b">I</kbd> back and forth`;
    this.showTip(".vitals > .dials", [
      `<h2>Watch your gauges</h2>
        <p>You're halfway through your oxygen! These two gauges show the air and power you have left, so check them often to make it back to the ship.</p>`,
      `${title("air", "Oxygen")}
        <p>This is the air you breathe. If it runs out, you can only hold your breath for a few seconds before the sub is lost and you have to send a new one.</p>
        ${note("Return to the surface to fill back up.")}`,
      `${title("bolt", "Battery")}
        <p>This powers your motor and lights. If it runs out, ${crank} to work the rudders by hand.</p>
        ${note("Return to the ship and dock to recharge.")}`,
    ], [null, "#hud-air", "#hud-batt"]);
  }

  showSharkTip(bumpers: number) {
    const lead = bumpers
      ? "That was a shark! Luckily, a bumper took the hit."
      : "That was a shark! With no bumpers, it would have sunk us, but we got away this time.";
    const title = (text: string) =>
      `<h2><span class="tip-icon hull">${ICON.hull}</span>${text}</h2>`;
    const note = (text: string) =>
      `<p class="tip-note"><span class="info-icon">${infoIcon}</span>${text}</p>`;
    const row = `<div class="tip-shields" aria-hidden="true">${[0, 1, 2].map((i) => `<span style="--i:${i}">${ICON.hull}</span>`).join("")}</div>`;
    this.showTip("#hud-hull", [
      `<h2>Watch out!</h2>
        <p>${lead} Sharks and other dangerous sea life will knock us around, so keep your distance.</p>
        ${note("These shields are our bumpers.")}`,
      `${title("Bumpers")}
        ${row}
        <p>Each filled shield is a bumper, and each one absorbs a hit. Once they're all gone, the next hit sinks the sub.</p>
        ${note("Docking at the ship repairs them.")}`,
      `${title("Bumper upgrades")}
        ${row}
        <p>Island shops sell more bumpers, so you can take more hits before the sub goes down.</p>
        ${note("Look for Bumpers in the shop list.")}`,
    ]);
    this.root.querySelector("#hud-hull")?.classList.add("tip-pop");
  }

  showCrabTip(spot: DOMRect) {
    const note = (text: string) =>
      `<p class="tip-note"><span class="info-icon">${infoIcon}</span>${text}</p>`;
    this.showTip(spot, [
      `<div class="tip-head"><h2>Crab aboard!</h2><canvas data-kind="crab" width="192" height="128" aria-hidden="true"></canvas></div>
        <p>A crab has climbed onto the sub. Crabs are harmless, but they weigh us down and slow us a little, and more crabs slow us even more.</p>
        ${note("Don't worry, they let go and drop off after a while.")}`,
    ]);
    this.drawCreatureThumb($(this.modal, ".tip-head canvas"));
  }

  /** Pauses, dims the screen around one part of the interface and explains it, one page at a time. */
  private showTip(at: string | DOMRect, pages: string[], focus: (string | null)[] = []) {
    const host = this.root.getBoundingClientRect();
    const target = typeof at === "string" ? $(this.root, at) : null;
    const r = target ? target.getBoundingClientRect() : new DOMRect(host.left + (at as DOMRect).x, host.top + (at as DOMRect).y, (at as DOMRect).width, (at as DOMRect).height);
    const pad = 8;
    const gap = pad + 14;
    const spotStyle = (el: HTMLElement | null, square: boolean) => {
      const b = el ? el.getBoundingClientRect() : r;
      const side = square ? Math.max(b.width, b.height) : 0;
      const w = (square ? side : b.width) + pad * 2;
      const h = (square ? side : b.height) + pad * 2;
      const cx = (b.left + b.right) / 2 - host.left;
      const cy = (b.top + b.bottom) / 2 - host.top;
      return { left: `${cx - w / 2}px`, top: `${cy - h / 2}px`, width: `${w}px`, height: `${h}px` };
    };
    this.open(
      "tip",
      `<div class="tip-spot"></div>
      <div class="card tip-card">
        <div class="tip-pages">${pages.map((page) => `<div class="tip-page">${page}</div>`).join("")}</div>
        <div class="row">
          <button class="btn small" data-act="next" data-autofocus></button>
          ${pages.length > 1 ? `<div class="tip-tabs">${pages.map((_, i) => `<button class="tip-tab" data-page="${i}" aria-label="Page ${i + 1} of ${pages.length}"></button>`).join("")}</div>` : ""}
        </div>
      </div>`,
      "tip-overlay",
    );
    const card = $(this.modal, ".tip-card");
    const spot = $(this.modal, ".tip-spot");
    Object.assign(spot.style, spotStyle(target, false));
    const onLeft = r.left + r.right < host.left + host.right;
    if (onLeft)
      Object.assign(card.style, {
        left: `${Math.max(16, r.left - host.left - pad)}px`,
        right: "auto",
      });
    let top = r.bottom - host.top + gap;
    // Too short a screen to go underneath, so sit beside the highlight.
    if (top + card.offsetHeight > host.height - 8) {
      top = Math.max(8, host.height - card.offsetHeight - 8);
      const beside = onLeft ? r.right - host.left + gap : host.right - r.left + gap;
      card.style[onLeft ? "left" : "right"] = `${beside}px`;
    }
    card.style.top = `${top}px`;
    target?.closest(".panel")?.classList.add("tip-target");
    let page = 0;
    const next = $(card, "[data-act=next]");
    const show = (i: number) => {
      page = i;
      card.querySelectorAll(".tip-page").forEach((el, n) => el.classList.toggle("on", n === i));
      card
        .querySelectorAll(".tip-tab")
        .forEach((el, n) => el.setAttribute("aria-current", String(n === i)));
      next.textContent = i < pages.length - 1 ? "Next" : "Got it";
      const focusEl = focus[i] ? $(this.root, focus[i]!).closest<HTMLElement>(".dial-col") : null;
      Object.assign(spot.style, spotStyle(focusEl ?? target, !!focusEl));
    };
    show(0);
    spot.addEventListener("animationend", () => spot.classList.add("moves"), { once: true });
    this.tipNext = () => (page < pages.length - 1 ? show(page + 1) : this.close());
    // A held Enter would otherwise flip through every page.
    card.onkeydown = (e) => {
      if (e.repeat) e.preventDefault();
    };
    this.modal.onclick = (e) => {
      const button = (e.target as HTMLElement).closest<HTMLElement>("button");
      if (button?.dataset.page) show(Number(button.dataset.page));
      else if (button) this.tipNext();
    };
  }

  showAchievement(title: string, note: string) {
    this.root.querySelector(".achievement-pop")?.remove();
    const el = document.createElement("div");
    el.className = "achievement-pop";
    el.setAttribute("role", "status");
    el.innerHTML = `<div class="unlock-banner"><span class="unlock-star">✨</span>${esc(title)}<small><span class="info-icon">${infoIcon}</span>${esc(note)}</small></div>`;
    this.root.appendChild(el);
    this.game.audio.play("chime2");
    setTimeout(() => {
      el.classList.add("out");
      setTimeout(() => el.remove(), 500);
    }, 5000);
  }

  toast(text: string, html = false) {
    const el = $(this.root, "#toast");
    if (html) el.innerHTML = text;
    else el.textContent = text;
    el.hidden = false;
    el.classList.remove("out");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.classList.add("out");
      this.toastTimer = window.setTimeout(() => (el.hidden = true), 300);
    }, 3200);
  }

  // ---- Touch controls ----------------------------------------------------

  private setupFullscreen() {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitFullscreenEnabled?: boolean;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    const supported = doc.fullscreenEnabled || doc.webkitFullscreenEnabled;
    const installed =
      matchMedia("(display-mode: standalone)").matches ||
      matchMedia("(display-mode: fullscreen)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const btn = $(this.root, "#btn-full");
    if (!supported || installed) return;
    const active = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
    const sync = () => {
      btn.innerHTML = active() ? ICON.exitFullscreen : ICON.fullscreen;
      btn.setAttribute("aria-label", active() ? "Exit full screen" : "Full screen");
    };
    btn.hidden = false;
    btn.addEventListener("click", () => {
      const done = active()
        ? (doc.exitFullscreen ?? doc.webkitExitFullscreen)?.call(doc)
        : (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el);
      done?.catch(() => {});
    });
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
  }

  private setupTouch() {
    const enable = () => {
      if (this.touchDetected) return;
      this.touchDetected = true;
      document.body.classList.add("is-touch");
      $(this.root, "#touch").hidden = false;
      this.cache.clear();
      this.setupFullscreen();
    };
    if (matchMedia("(pointer: coarse)").matches) enable();
    addEventListener("touchstart", enable, { passive: true });
    // iOS double-tap zoom ignores touch-action: none; pointer events still fire.
    $(this.root, "#touch").addEventListener("touchstart", (e) => e.preventDefault(), {
      passive: false,
    });

    const zone = $(this.root, "#stick-zone");
    const stick = $(this.root, "#stick");
    const knob = $(this.root, "#knob");
    const baseR = 56;
    let id: number | null = null;
    let ox = 0;
    let oy = 0;
    const move = (e: PointerEvent) => {
      const R = baseR * this.uiScales.touch;
      let dx = e.clientX - ox;
      let dy = e.clientY - oy;
      const m = Math.hypot(dx, dy);
      if (m > R) {
        dx *= R / m;
        dy *= R / m;
      }
      knob.style.transform = `translate(${dx / this.uiScales.touch}px, ${dy / this.uiScales.touch}px)`;
      const dead = m < 8;
      this.game.input.stick.x = dead ? 0 : dx / R;
      this.game.input.stick.y = dead ? 0 : dy / R;
    };
    zone.addEventListener("pointerdown", (e) => {
      id = e.pointerId;
      zone.setPointerCapture(id);
      ox = e.clientX;
      oy = e.clientY;
      stick.style.left = `${ox}px`;
      stick.style.top = `${oy}px`;
      stick.classList.add("active");
      move(e);
    });
    zone.addEventListener("pointermove", (e) => e.pointerId === id && move(e));
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      this.game.input.stick.x = 0;
      this.game.input.stick.y = 0;
      knob.style.transform = "";
      stick.style.left = "";
      stick.style.top = "";
      stick.classList.remove("active");
    };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);

    this.root.querySelectorAll<HTMLButtonElement>(".round-btn").forEach((b) => {
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (b.dataset.hold !== undefined) this.game.input.hold(b.dataset.act as Action, true);
        else this.game.input.tap(b.dataset.act as Action);
        b.classList.add("pressed");
      });
      const up = () => {
        b.classList.remove("pressed");
        if (b.dataset.hold !== undefined) this.game.input.hold(b.dataset.act as Action, false);
      };
      b.addEventListener("pointerup", up);
      b.addEventListener("pointerleave", up);
    });
  }

  // ---- Modals ------------------------------------------------------------

  private open(kind: ModalKind, html: string, cls = "") {
    clearTimeout(this.closeTimer);
    this.modalKind = kind;
    this.game.audio.setShopDuck(kind === "shop");
    this.game.paused = true;
    this.game.intro = kind === "title";
    this.root.classList.toggle("on-title", kind === "title");
    this.modal.className = `overlay ${cls}`;
    this.modal.innerHTML = html;
    this.modal.hidden = false;
    this.cache.clear();
    const first = this.modal.querySelector<HTMLElement>("[data-autofocus]");
    first?.focus();
  }

  /** Keeps keyboard focus inside the route map: Tab, the arrow keys or WASD move between its buttons and Enter or E picks the focused one (Escape closes it elsewhere). */
  private mapKeys(e: KeyboardEvent) {
    if (this.modalKind !== "map") return;
    const keys = ["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter"];
    const wasd = ["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!keys.includes(e.key) && e.code !== "KeyE" && !wasd) return;
    const buttons = [...this.modal.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    if (!buttons.length) return;
    e.preventDefault();
    e.stopPropagation();
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Enter" || e.code === "KeyE") return void buttons[Math.max(0, at)].click();
    const back =
      e.key === "ArrowLeft" ||
      e.key === "ArrowUp" ||
      e.code === "KeyW" ||
      e.code === "KeyA" ||
      (e.key === "Tab" && e.shiftKey);
    const next = at < 0 ? 0 : (at + (back ? -1 : 1) + buttons.length) % buttons.length;
    buttons[next].focus();
  }

  private denyBuy(card: HTMLElement) {
    if (card.classList.contains("maxed")) return;
    this.game.audio.play("invalid");
    card.classList.remove("shake");
    void card.offsetWidth;
    card.classList.add("shake");
  }

  private shopKeys(e: KeyboardEvent) {
    if (this.modalKind !== "shop" || e.ctrlKey || e.metaKey || e.altKey) return;
    const dir: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      KeyA: [-1, 0],
      ArrowRight: [1, 0],
      KeyD: [1, 0],
      ArrowUp: [0, -1],
      KeyW: [0, -1],
      ArrowDown: [0, 1],
      KeyS: [0, 1],
    };
    const active = document.activeElement as HTMLElement | null;
    const card = active?.closest<HTMLElement>(".upg") ?? null;
    const top = active?.closest<HTMLElement>("[data-act=close], [data-act=sell]") ?? null;
    if (e.code === "KeyE" || e.code === "Enter") {
      if (card) {
        e.preventDefault();
        e.stopPropagation();
        const buy = card.querySelector<HTMLButtonElement>(
          "button[data-act^=buy], button[data-act=claimGift]",
        );
        if (buy?.disabled) this.denyBuy(card);
        if (buy && !buy.disabled) buy.click();
        (
          this.modal.querySelector<HTMLElement>(`.upg[data-id="${card.dataset.id}"]`) ??
          this.modal.querySelector<HTMLElement>(".upg")
        )?.focus();
      } else if (top) {
        e.preventDefault();
        e.stopPropagation();
        const act = top.dataset.act;
        top.click();
        if (act === "sell") {
          this.modal.querySelector<HTMLElement>("[data-act=sell], [data-act=close]")?.focus();
        }
      }
      return;
    }
    const d = dir[e.code];
    if (!d) return;
    const cards = [...this.modal.querySelectorAll<HTMLElement>(".upg")];
    const sell = this.modal.querySelector<HTMLElement>("[data-act=sell]");
    const close = this.modal.querySelector<HTMLElement>("[data-act=close]");
    e.preventDefault();
    e.stopPropagation();
    if (top) {
      if (d[1] < 0 && top === sell) close?.focus();
      if (d[1] > 0) (top === close ? (sell ?? cards[0]) : cards[0])?.focus();
      return;
    }
    if (!cards.length) return;
    const at = cards.indexOf(card as HTMLElement);
    if (at < 0) return cards[0].focus();
    const cols = getComputedStyle(cards[0].parentElement!).gridTemplateColumns.split(" ").length;
    const next = at + d[0] + d[1] * cols;
    if (next >= 0 && next < cards.length) cards[next].focus();
    else if (d[1] < 0 && at < cols) (sell ?? close)?.focus();
  }

  close() {
    if (this.modalKind === "shop") {
      this.game.audio.stopShopGreeting();
      this.game.audio.play("shopDoor");
      this.game.audio.shopBye(this.shopKeeper);
    }
    cancelAnimationFrame(this.shopRaf);
    this.root.querySelector(".tip-target")?.classList.remove("tip-target");
    this.root.querySelector(".tip-pop")?.classList.remove("tip-pop");
    this.game.skinPreview = false;
    clearTimeout(this.closeTimer);
    const menu =
      (this.modalKind === "menu" || this.modalKind === "shop") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
        ? this.modal.querySelector(".card.menu, .card.shop")
        : null;
    this.modalKind = null;
    this.game.audio.setShopDuck(false);
    this.game.paused = false;
    this.game.intro = false;
    this.root.classList.remove("on-title");
    this.cache.clear();
    if (!menu) return this.hideModal();
    menu.classList.add("closing");
    this.closeTimer = setTimeout(() => this.hideModal(), 200);
  }

  private hideModal() {
    this.game.skinPreview = false;
    this.modal.hidden = true;
    this.modal.innerHTML = "";
  }

  onMenuKey() {
    if (this.modalKind === "title" || this.modalKind === "message") return;
    if (this.modalKind === "tip") this.tipNext();
    else if (this.modalKind) this.close();
    else this.openMenu();
  }

  private splashSeen = false;
  private introPlayed = false;

  private bubbleBurst(host: HTMLElement, n: number, spread: number) {
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span");
      const size = 6 + Math.random() * 22;
      b.className = "bubble";
      b.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;--sway:${(Math.random() - 0.5) * 70}px;--d:${2.4 + Math.random() * 1.8}s;--delay:${Math.random() * spread}s`;
      host.append(b);
      setTimeout(() => b.remove(), (spread + 4.4) * 1000);
    }
  }

  private showSplash() {
    if (this.splashSeen) return this.showTitle();
    this.splashSeen = true;
    this.open(
      "title",
      `<div class="bubbles"></div><div class="splash"><img class="splash-logo" src="${LOGO}" alt="Axys Creative" /><div class="splash-sub">presents</div></div>`,
      "splash-overlay",
    );
    const bubbles = $(this.modal, ".bubbles");
    this.bubbleBurst(bubbles, 34, 1.4);
    let done = false;
    const next = () => {
      if (done) return;
      done = true;
      window.removeEventListener("keydown", next, true);
      this.modal.classList.add("leaving");
      this.bubbleBurst(bubbles, 26, 0.6);
      setTimeout(() => (playerCount() > 1 ? this.showPlayers(false) : this.showTitle()), 1100);
    };
    window.addEventListener("keydown", next, true);
    this.modal.addEventListener("pointerdown", next, { once: true });
    setTimeout(next, 4600);
  }

  private showPlayers(canGoBack: boolean) {
    const g = this.game;
    const summaries = players.map((_, i) => {
      const s = i === slot ? (g.hasSave ? g.save : null) : loadSave(i);
      return s ? this.saveSummary(s) : "New game";
    });
    this.open("title", pickerHtml(summaries, canGoBack), "title-overlay");
    this.modal.querySelector<HTMLElement>(`[data-pick="${slot}"]`)?.focus();
    this.modal.onclick = (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-pick], [data-edit], [data-delete], [data-back]",
      );
      if (!btn) return;
      if (btn.dataset.back !== undefined) return this.showTitle();
      if (btn.dataset.edit) return this.showPlayerForm(Number(btn.dataset.edit));
      if (btn.dataset.delete) return this.showPlayerDelete(Number(btn.dataset.delete));
      const i = Number(btn.dataset.pick);
      if (!players[i]) this.showPlayerForm(i);
      else if (i === slot) this.showTitle();
      else switchPlayer(i, "title");
    };
  }

  private showPlayerForm(i: number) {
    const isNew = !players[i];
    this.open("title", formHtml(players[i], i), "title-overlay");
    this.modal.onclick = null;
    if (!this.touch) $(this.modal, "#player-name").focus();
    bindForm(this.modal, i, {
      save: (player) => {
        setPlayer(i, player);
        if (!isNew) this.showPlayers(true);
        else if (i !== slot) switchPlayer(i, "title");
        else {
          this.showTitle();
          this.showModePick(true);
        }
      },
      back: () => (playerCount() ? this.showPlayers(true) : this.showTitle()),
    });
  }

  private showPlayerDelete(i: number) {
    this.open("title", deleteHtml(players[i]!), "title-overlay");
    this.modal.onclick = null;
    bindDelete(this.modal, {
      back: () => this.showPlayers(true),
      remove: () => {
        removePlayer(i);
        if (i !== slot) return this.showPlayers(true);
        switchPlayer(
          Math.max(0, players.findIndex(Boolean)),
          playerCount() > 1 ? "picker" : "title",
        );
      },
    });
  }

  private saveSummary(s: SaveData = this.game.save) {
    const ups = UPGRADE_ORDER.reduce((n, id) => n + s.upgrades[id], 0);
    return `${esc(ZONES[s.zone].name)} · $${s.money.toLocaleString()} · ${ups} upgrade${ups === 1 ? "" : "s"}`;
  }

  showTitle() {
    const g = this.game;
    const has = g.hasSave;
    const player = players[slot];
    this.open(
      "title",
      `<div class="title-screen">
        <div class="title-brand">
          <h1 class="logo">Submerge</h1>
          <img class="title-credit" src="${LOGO}" alt="Axys Creative" />
        </div>
        <div class="title-rest">
        ${player ? `<p class="title-player"><span class="avatar-circle">${avatarSvg(player.avatar)}</span><span class="title-who"><b>${esc(player.name)}</b>${has ? `<small>${this.saveSummary()}</small>` : ""}</span></p>` : ""}
        <div class="title-actions">
          ${
            has
              ? `<button class="btn big" data-act="continue" data-autofocus>Continue</button>
                 <button class="btn ghost" data-act="new">New game</button>`
              : `<button class="btn big" data-act="start" data-autofocus>Start diving</button>`
          }
        </div>
        ${has && !player ? `<p class="title-save">${this.saveSummary()}</p>` : ""}
        <div class="mode-pick" hidden>
          <p class="mode-title">Select your difficulty <span class="mode-note">(Switch between Classic and Casual anytime.)</span></p>
          <div class="mode-options">
            ${DIFFICULTIES.map((d) => `<div class="mode-card"><button class="mode-option" data-act="mode" data-mode="${d.id}">${avatarSvg(d.icon)}<b>${d.name}</b></button><span class="mode-info" tabindex="0" role="note" aria-label="${d.name}: ${esc(d.blurb)}">${infoIcon}</span><span class="mode-tip">${d.blurb}</span></div>`).join("")}
          </div>
        </div>
        <div class="confirm" hidden>
          <p>Start over? This erases ${player ? `${esc(player.name)}'s` : "your"} saved sub, money and upgrades.</p>
          <div class="row"><button class="btn danger" data-act="erase">Erase and start over</button><button class="btn ghost" data-act="cancel">Keep my game</button></div>
        </div>
        <div class="title-links">
          <button class="title-icon" data-act="back" aria-label="Back" title="Back" hidden>${backIcon}</button>
          ${playerCount() ? `<button class="title-icon" data-act="players" aria-label="Manage profiles" title="Manage profiles">${peopleIcon}</button>` : ""}
          <button class="title-icon" data-act="howto" aria-label="How to play" title="How to play">${questionIcon}</button>
        </div>
        <p class="version">v${GAME_VERSION}</p>
        </div>
      </div>`,
      "title-overlay",
    );
    liquidTitle($(this.modal, ".logo"), !this.introPlayed);
    if (!this.introPlayed) {
      this.introPlayed = true;
      const screen = $(this.modal, ".title-screen");
      screen.classList.add("intro");
      setTimeout(() => screen.classList.remove("intro"), TITLE_INTRO_MS);
    }
    this.modal.onclick = (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
      if (!act) return;
      if (act === "continue") this.close();
      if (act === "players") return this.showPlayers(true);
      if (act === "start" && !players[slot]) return this.showPlayerForm(slot);
      if (act === "start" || act === "erase") this.showModePick(true);
      if (act === "back") this.showModePick(false);
      if (act === "mode") {
        g.newGame(
          (e.target as HTMLElement).closest<HTMLElement>("[data-mode]")!.dataset.mode as Difficulty,
        );
        this.close();
        this.toast(
          `${this.touch ? "Tap Dive" : "Press <kbd>Space</kbd>"} to dive. Grab treasure, then sell it at an island shop.`,
          true,
        );
      }
      if (act === "howto") return this.showTutorial();
      if (act === "new") $(this.modal, ".confirm").hidden = false;
      if (act === "cancel") $(this.modal, ".confirm").hidden = true;
    };
  }

  private showTutorial() {
    if (this.root.querySelector(".tutorial-layer")) return;
    const dials = [
      ["air", ICON.air],
      ["batt", ICON.bolt],
    ]
      .map(
        ([cls, icon]) =>
          `<div class="dial-col"><div class="dial ${cls}">${RING}${icon}</div><span class="pct">100%</span></div>`,
      )
      .join("");
    const layer = document.createElement("div");
    layer.className = "overlay tutorial-layer";
    const depth = `<div class="dm-track"><div class="dm-frame"><div class="dm-scale">${this.depthMeterBands()}<div class="dm-warn"></div><div class="dm-crush"></div><div class="dm-limit"></div></div></div><div class="dm-labels">${this.depthMeterLabels()}</div><div class="dm-marker"><div class="panel dm-tag dm-here"></div><b class="dm-depth">0 m</b><div class="panel dm-tag dm-safe"></div></div></div>`;
    layer.innerHTML = tutorialHtml(dials, depth);
    this.modal.after(layer);
    const opener = document.activeElement as HTMLElement | null;
    runTutorial(layer, this.touch, () => {
      layer.classList.add("leaving");
      setTimeout(() => layer.remove(), 220);
      opener?.focus();
    });
    layer.querySelector<HTMLElement>('[data-tut="next"]')?.focus();
  }

  private showModePick(on: boolean) {
    $(this.modal, ".mode-pick").hidden = !on;
    $(this.modal, '[data-act="back"]').hidden = !on;
    this.modal
      .querySelectorAll<HTMLElement>('[data-act="players"], [data-act="howto"]')
      .forEach((b) => (b.hidden = on));
    $(this.modal, ".title-actions").hidden = on;
    $(this.modal, ".confirm").hidden = true;
    if (on) $(this.modal, ".mode-option").focus();
  }

  showMessage(
    title: string,
    body: string,
    tip: string,
    onCheckpoint: () => void,
    onMenu: () => void,
    unlock: { title: string; note: string } | null = null,
  ) {
    this.open(
      "message",
      `<div class="wreck-stack">
      ${unlock ? `<div class="unlock-banner" role="status"><span class="unlock-star">✨</span>${esc(unlock.title)}<small><span class="info-icon">${infoIcon}</span>${esc(unlock.note)}</small></div>` : ""}
      <div class="card message">
        <h2>${esc(title)}</h2>
        <p>${esc(body)}</p>
        ${tip ? `<p class="tip"><span class="info-icon">${infoIcon}</span>${esc(tip)}</p>` : ""}
        <div class="row">
          <button class="btn big" data-act="checkpoint" data-autofocus disabled>Send a new sub</button>
          <button class="btn big ghost" data-act="menu" disabled>Main menu</button>
        </div>
      </div>
      </div>`,
      "wreck-overlay",
    );
    if (unlock)
      setTimeout(() => this.modalKind === "message" && this.game.audio.play("chime2"), 1600);
    const buttons = this.modal.querySelectorAll<HTMLButtonElement>("button");
    setTimeout(() => {
      buttons.forEach((b) => (b.disabled = false));
      buttons[0].focus();
    }, 1400);
    this.modal.onclick = (e) => {
      const act = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-act]");
      if (!act || act.disabled) return;
      this.close();
      if (act.dataset.act === "checkpoint") onCheckpoint();
      else onMenu();
    };
  }

  /** The route map: every zone and how they connect, with the routes from this zone end to choose from. */
  openRouteMap(from: Endpoint, portal?: Portal) {
    const dests = portal
      ? [{ zone: portal.to, side: "west" as const }]
      : routesFrom(from.zone, from.side, this.game.owned);
    const half = 25;
    const same = (a: Endpoint, b: Endpoint) => a.zone === b.zone && a.side === b.side;
    const port = (e: Endpoint) => {
      const m = ZONES[e.zone].map;
      return { x: m.x + (e.side === "east" ? half : -half), y: m.y };
    };
    const seen = (z: number) =>
      this.game.debugFast ||
      z === from.zone ||
      this.game.save.visited.includes(z) ||
      dests.some((d) => d.zone === z);
    const reached = new Set(
      this.game.debugFast ? ZONES.map((_, i) => i) : [...this.game.save.visited, from.zone],
    );
    const links = this.game.save.portal ? [...ROUTES, PORTAL_LINK] : ROUTES;
    const edges = links
      .filter(([a]) => !portal || a === PORTAL_LINK[0])
      .filter(([a, b]) => frozenOpen(this.game.owned) || (a.zone !== FROZEN && b.zone !== FROZEN))
      .filter(([a, b]) => seen(a.zone) && seen(b.zone))
      .map(([a, b]) => {
        const pa = port(a);
        const pb = port(b);
        const mx = (pa.x + pb.x) / 2;
        const active = portal ? a === PORTAL_LINK[0] : same(a, from) || same(b, from);
        return `<path class="edge${a === PORTAL_LINK[0] ? " portal" : ""}${active ? " active" : ""}" d="M${pa.x},${pa.y} C${mx},${pa.y} ${mx},${pb.y} ${pb.x},${pb.y}"/>`;
      })
      .join("");
    const nodes = ZONES.map((z, i) => {
      if (z.catalog || !seen(i) || (portal && i !== from.zone && i !== portal.to)) return "";
      const here = i === from.zone;
      const dest = dests.some((d) => d.zone === i);
      const route = dests.find((d) => d.zone === i);
      const attrs =
        dest && route
          ? ` data-act="route" data-zone="${route.zone}" data-side="${route.side}"${portal ? ` data-x="${portal.toX}"` : ""}`
          : "";
      const ports = (["west", "east"] as const)
        .map((side) => {
          const p = port({ zone: i, side });
          const mine = here && side === from.side;
          return `<circle class="port${mine ? " here" : ""}" cx="${p.x}" cy="${p.y}" r="${mine ? 4.5 : 3}"/>`;
        })
        .join("");
      return `<g class="node${here ? " here" : ""}${dest ? " dest" : ""}"${attrs}>
        <rect x="${z.map.x - half}" y="${z.map.y - 12}" width="${half * 2}" height="24" rx="7"/>
        <text class="num" x="${z.map.x}" y="${z.map.y + 4}">${this.game.zoneName(i) === "???" ? "?" : i + 1}</text>
        <text class="name" x="${z.map.x}" y="${z.map.y + 25}">${esc(this.game.zoneName(i))}</text>${ports}${dest ? `<path class="tip" d="M${z.map.x - 5},${z.map.y - 24} L${z.map.x},${z.map.y - 15} L${z.map.x + 5},${z.map.y - 24}Z"/>` : ""}
      </g>`;
    }).join("");
    const here = ZONES[from.zone].map;
    const bx = Math.min(Math.max(here.x, 33), 327);
    const g = this.game;
    const shipArt = (() => {
      const cv = document.createElement("canvas");
      cv.width = 360;
      cv.height = 220;
      const cx = cv.getContext("2d")!;
      cx.translate(180, 160);
      const dir = from.side === "east" ? 1 : -1;
      cx.scale(dir, 1);
      drawShip(cx, 0, dir, 0, Math.min(g.owned.plating, g.owned.oxygen), g.owned.oxygen, 0, 0, g.up.propeller, g.save.skin, false, g.up.sonar, 0);
      const px = cx.getImageData(0, 0, 360, 220).data;
      let x0 = 360, x1 = 0, y0 = 220, y1 = 0;
      for (let y = 0; y < 220; y++)
        for (let x = 0; x < 360; x++)
          if (px[(y * 360 + x) * 4 + 3] > 8) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
      const k = 0.1;
      const w = (x1 - x0 + 1) * k;
      const h = (y1 - y0 + 1) * k;
      const crop = document.createElement("canvas");
      crop.width = x1 - x0 + 1;
      crop.height = y1 - y0 + 1;
      crop.getContext("2d")!.drawImage(cv, -x0, -y0);
      return { url: crop.toDataURL(), w, h, hullY: (160 - y0) * k };
    })();
    const sideX = here.x + (from.side === "east" ? 1 : -1) * 12;
    const sx = Math.min(Math.max(sideX, shipArt.w / 2 + 2), 358 - shipArt.w / 2);
    const sy = Math.max(2, here.y - 14 - shipArt.hullY);
    const pin = `<g class="pin"><image class="ship" href="${shipArt.url}" x="${sx - shipArt.w / 2}" y="${sy}" width="${shipArt.w}" height="${shipArt.h}"/></g>`;
    const list = dests
      .map(
        (d, i) =>
          `<button class="btn" data-act="route" data-zone="${d.zone}" data-side="${d.side}"${portal ? ` data-x="${portal.toX}"` : ""}${i === 0 ? " data-autofocus" : ""}>${portal ? "Enter the portal to" : "Sail to"} ${esc(this.game.zoneName(d.zone))}</button>`,
      )
      .join("");
    this.open(
      "map",
      `<div class="card route-map">
        <header class="card-head">
          <div><span class="eyebrow">Route map</span><h2>Where to?</h2></div>
          <button class="btn small ghost" data-act="close">Stay here</button>
        </header>
        <svg class="route-svg" viewBox="0 0 360 200" role="img" aria-label="Map of zones and the routes between them">${routeScenery(reached)}${edges}${nodes}${pin}</svg>
        <div class="route-list">${list}</div>
      </div>`,
    );
    const mark = (zone?: string) =>
      this.modal
        .querySelectorAll<SVGGElement>(".route-svg .node")
        .forEach((n) => n.classList.toggle("target", !!zone && n.dataset.zone === zone));
    const focused = () =>
      (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(
        ".route-list [data-zone]",
      )?.dataset.zone;
    const card = this.modal.querySelector<HTMLElement>(".route-map")!;
    card.addEventListener("focusin", () => mark(focused()));
    card.addEventListener("focusout", () => mark());
    this.modal.onmouseover = (e) =>
      mark(
        (e.target as HTMLElement).closest<HTMLElement>("[data-zone]")?.dataset.zone ?? focused(),
      );
    mark(focused());
    this.modal.onclick = (e) => {
      const target = e.target as HTMLElement;
      if (target === this.modal) return this.close();
      const el = target.closest<HTMLElement>("[data-act]");
      if (!el) return;
      if (el.dataset.act === "close") this.close();
      if (el.dataset.act === "route") {
        this.close();
        this.game.sailTo(
          { zone: Number(el.dataset.zone), side: el.dataset.side as Endpoint["side"] },
          el.dataset.x ? Number(el.dataset.x) : undefined,
        );
      }
    };
  }

  openInventory() {
    if (this.modalKind) return;
    const g = this.game;
    const kinds = ITEM_KINDS.filter((k) => g.save.cargo[k]);
    const n = g.cargoCount();
    this.open(
      "inventory",
      `<div class="card menu inventory">
        <header class="card-head"><div><span class="eyebrow">Inventory</span><h2>Your hold</h2></div><button class="btn small" data-act="close" data-autofocus>Close</button></header>
        <p class="muted">${n} of ${g.cargoCap} items${n >= g.cargoCap ? " · full" : ""}. Sell your haul at an island shop. Trash is thrown out when you dock.</p>
        <div class="cap-bar${n >= g.cargoCap ? " full" : ""}"><i style="width:${(n / g.cargoCap) * 100}%"></i></div>
        ${g.trashStatus ? `<p class="muted">Trash cleared in this zone: <b>${g.trashStatus.got}/${g.trashStatus.total}</b></p>` : ""}
        ${
          kinds.length
            ? `<ul class="chips">${kinds
                .map((k) => {
                  const c = g.save.cargo[k]!;
                  return `<li><canvas data-item="${k}" width="64" height="64"></canvas><span>${esc(ITEMS[k].name)} <b>×${c}</b></span><em>${ITEMS[k].trash ? "trash" : money(c * ITEMS[k].value)}</em></li>`;
                })
                .join("")}</ul>
              <p class="inv-total">Total value <b>${money(g.cargoValue())}</b></p>`
            : `<p class="muted">Nothing yet. Dive and grab some treasure.</p>`
        }
      </div>`,
    );
    this.modal.querySelectorAll<HTMLCanvasElement>("canvas[data-item]").forEach((c) => {
      const ctx = c.getContext("2d")!;
      ctx.setTransform(1.5, 0, 0, 1.5, 32, 32);
      drawItem(ctx, c.dataset.item as ItemKind, 0);
    });
    this.modal.onclick = (e) => {
      const target = e.target as HTMLElement;
      if (target === this.modal || target.closest("[data-act='close']")) this.close();
    };
  }

  private applyDevMode() {
    $(this.root, "#debug-up").style.display = devModeOn() ? "" : "none";
  }

  private progressBadge([have, total]: [number, number]) {
    return `<span class="drain-badge">${have}/${total}</span>`;
  }

  private upgradeCount(): [number, number] {
    const g = this.game;
    const sv = g.save;
    const gear = [sv.scrubbers, sv.electrolysis, sv.weights, sv.radio];
    const have = UPGRADE_ORDER.reduce(
      (n, id) => n + Math.min(g.owned[id], topLevel(id)),
      sv.candles + gear.filter(Boolean).length,
    );
    const total = UPGRADE_ORDER.reduce((n, id) => n + topLevel(id), GEAR.candles.max + gear.length);
    return [have, total];
  }

  private achievementCount(): [number, number] {
    const ids = [
      ...ZONES.flatMap((z, i) => (z.trash ? [`trash-${i}`] : [])),
      "upgraded",
      "bestiary",
      "friends",
    ];
    return [ids.filter((id) => this.game.save.achievements.includes(id)).length, ids.length];
  }

  private upgradeList() {
    const g = this.game;
    return (
      UPGRADE_ORDER.map((id) => {
        const def = UPGRADES[id];
        const lvl = g.owned[id];
        const worn = g.save.skin === "ulysses" || g.isShark ? lvl : g.up[id];
        const text = (i: number) => `${def.levels[i].name} · ${def.levels[i].effect}`;
        const stepDown = STARTS_EMPTY.includes(id);
        const pips = def.levels
          .map((_, i) => {
            if (stepDown && i === 0) return "";
            const target = stepDown && i === worn ? i - 1 : i;
            return `<button type="button" class="pip${i <= worn ? " on" : ""}${i === worn ? " worn" : ""}${i <= lvl ? "" : " locked"}" data-equip="${id}:${target}" data-tip="${i <= lvl ? esc(text(i)) : "???"}"${i <= lvl ? "" : ' aria-disabled="true"'} aria-label="${esc(def.title + " " + (i <= lvl ? def.levels[i].name : "locked"))}"></button>`;
          })
          .join("");
        const switchedOff =
          !(g.save.skin === "ulysses" || g.isShark) &&
          ((id === "light" && g.save.lamp === "off") || (id === "sonar" && g.save.sonar === "off"));
        const off = lvl > 0 && ((stepDown && worn === 0) || switchedOff);
        const pill = off ? "Off" : lvl >= topLevel(id) && worn === lvl ? "Maxed out" : "";
        const desc = `${text(worn)}${switchedOff && worn > 0 ? " (switched off)" : ""}`;
        return `<li><div class="upg-head"><b>${def.title}</b><div class="pips-wrap">${pill ? `<em class="maxed-pill">${pill}</em>` : ""}<div class="pips">${pips}</div></div></div><span class="upg-desc" data-base="${esc(desc)}">${esc(desc)}</span></li>`;
      }).join("") + this.gearList()
    );
  }

  private gearList() {
    const sv = this.game.save;
    const rows: [GearToggle | "candles", string, string, number, number][] = [
      ["candles", GEAR.candles.name, GEAR.candles.blurb, sv.candles, GEAR.candles.max],
      ["scrubbers", GEAR.scrubbers.name, GEAR.scrubbers.blurb, +sv.scrubbers, 1],
      ["electrolysis", GEAR.electrolysis.name, GEAR.electrolysis.blurb, +sv.electrolysis, 1],
      ["weights", WEIGHTS.name, WEIGHTS.blurb, +sv.weights, 1],
      ["radio", RADIO.name, RADIO.blurb, +sv.radio, 1],
    ];
    return rows
      .filter(([, , , have]) => have > 0)
      .map(([id, name, blurb, have, max]) => {
        const candles = id === "candles";
        const active = candles ? Math.max(0, have - sv.candlesOff) : have;
        const off = candles ? active === 0 && have > 0 : !!sv.gearOff[id as GearToggle];
        const pips = Array.from({ length: max }, (_, i) => {
          if (i >= have) return `<span class="pip gear locked"></span>`;
          const lit = candles ? i < active : !off;
          const worn = candles ? i === active - 1 : lit;
          return `<button type="button" class="pip${lit ? " on" : ""}${worn ? " worn" : ""}" data-gear="${id}" data-n="${i + 1 === active ? i : i + 1}" aria-pressed="${lit}" aria-label="${esc(name)} ${lit ? "on" : "off"}"></button>`;
        }).join("");
        const first = blurb.split(". ")[0].replace(/\.$/, "");
        const desc = `${first}${candles && active && active < have ? ` (${active} of ${have} on)` : off ? " (switched off)" : ""}`;
        const pill = off ? `<em class="maxed-pill">Off</em>` : "";
        return `<li><div class="upg-head"><b>${esc(name)}</b><div class="pips-wrap">${pill}<div class="pips">${pips}</div></div></div><span class="upg-desc" data-base="${esc(desc)}">${esc(desc)}</span></li>`;
      })
      .join("");
  }

  private skinList() {
    const g = this.game;
    return SKIN_ORDER.map((id) => {
      const have = g.save.skins.includes(id);
      const on = g.save.skin === id;
      return `<button class="skin-row${on ? " on" : ""}" data-pick-skin="${id}"${have ? "" : " disabled"}><b>${have ? SKINS[id].name : "Locked"}</b><span>${have ? SKINS[id].blurb : SKINS[id].hint}</span>${have ? `<span><i>${SKINS[id].unlock}</i></span>` : ""}</button>`;
    }).join("");
  }

  private bestiaryList() {
    const seen = this.game.save.seen;
    return BESTIARY.map((kind) => {
      if (!seen.includes(kind))
        return `<li class="unseen"><i>?</i><div><b>???</b><span>Not seen yet</span></div></li>`;
      const zones = (BESTIARY_ZONES[kind] ?? []).map((z) => ZONES[z].name).join(", ");
      const harmful = CREATURES[kind].harmful;
      return `<li><canvas data-kind="${kind}" width="192" height="128"></canvas><div><b><span class="dot ${harmful ? "bad" : "ok"}" title="${harmful ? "Dangerous" : "Harmless"}"></span>${esc(CREATURES[kind].name)}</b><span>${esc(zones)}</span><em>${esc(BEHAVIOR[kind as keyof typeof BEHAVIOR])}</em></div></li>`;
    }).join("");
  }

  private drawCreatureThumb(canvas: HTMLCanvasElement) {
    const kind = canvas.dataset.kind as CreatureKind;
    const ctx = canvas.getContext("2d")!;
    const tall = ["squid", "colossal", "giant", "bigfin", "jelly", "moonjelly"].includes(kind);
    const scale = Math.min(1.5, (tall ? 29 : 44) / CREATURE_EXTENT[kind]) * 2;
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    drawCreature(ctx, {
      kind,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      heading: 1,
      angle: -Math.PI / 2,
      homeY: 0,
      minY: 0,
      maxY: 1e9,
      // a tint that shows each kind's reference color
      speed: 0,
      state: "idle",
      dying: 0,
      timer: 0,
      phase: 0,
      tint: kind === "crab" || kind === "spidercrab" ? 0.85 : 0.4965,
      nextDive: 0,
      plan: null,
    });
  }

  private openSkins() {
    this.openMenu();
    if (this.modalKind !== "menu") return;
    const card = $(this.modal, ".card.menu");
    card.classList.add("instant");
    $<HTMLDetailsElement>(this.modal, "#catalog-acc").open = true;
    const skins = $<HTMLDetailsElement>(this.modal, "#skins-acc");
    skins.open = true;
    skins.scrollIntoView({ block: "start" });
    setTimeout(() => card.classList.remove("instant"), 100);
  }

  openMenu() {
    if (this.modalKind === "title") return;
    const g = this.game;
    const st = g.save.stats;
    const player = players[slot];
    this.open(
      "menu",
      `<div class="card menu">
        <header class="card-head"><h2>Paused</h2><button class="btn small ghost" data-act="main-menu">Main Menu</button><button class="btn small" data-act="resume" data-autofocus>Resume</button></header>
        <div class="stats">
          <div><b>${st.dives}</b><span>Dives</span></div>
          <div><b>${st.deepest} m</b><span>Deepest</span></div>
          <div><b>${money(st.earned)}</b><span>Earned</span></div>
        </div>
        <div class="menu-player">
          ${player ? `${avatarSvg(player.avatar)}<b>${esc(player.name)}</b>` : ""}
          <button class="title-icon" data-act="players" aria-label="Manage profiles" title="Manage profiles">${peopleIcon}</button>
        </div>
        <details class="acc">
          <summary>${questionIcon}How to play</summary>
          <details class="subacc" open>
            <summary>Ship</summary>
            <ul class="howto">
            <li>${this.touch ? "Drag on the left side of the screen" : "<kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd>"} to sail the ship.</li>
            <li>${this.touch ? "Hold <b>Boost</b>" : "Hold <kbd>Shift</kbd> or <kbd>,</kbd>"} while sailing to boost.</li>
            <li>${this.touch ? "Tap <b>Cruise</b>" : "Press <kbd>C</kbd>"} while sailing to set auto cruise. The ship keeps going until you steer or ${this.touch ? "tap <b>Stop</b>" : "press <kbd>C</kbd> again"}.</li>
            <li>${this.touch ? "Tap <b>Dive</b>" : "Press <kbd>Space</kbd> or <kbd>↓</kbd>"} to drop the sub. Drive back up to the ship to dock, recharge and repair.</li>
            <li>Sail next to an island and ${this.touch ? "tap <b>Shop</b>" : "press <kbd>Enter</kbd> or <kbd>E</kbd>"} to sell your haul and buy upgrades.</li>
            <li>Sail to the buoy at the end of a zone and ${this.touch ? "tap <b>Map</b>" : "press <kbd>Enter</kbd> or <kbd>E</kbd>"} to open the route map. Pick where to sail next; some ends have more than one route.</li>
            </ul>
          </details>
          <details class="subacc">
            <summary>Submarine</summary>
            <ul class="howto">
            <li>${this.touch ? "Drag on the left side of the screen" : "<kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>"} to steer. The spotlight follows where you head.</li>
            <li>${this.touch ? "Tap <b>Grab</b>" : "Press <kbd>Space</kbd>"} to reach out with the claw. Hold a direction to aim it, and use it to grab treasure you can't reach.</li>
            <li>Below about 5 m the sub starts to sink. ${this.touch ? "Tap the depth reading beside the gauge" : "Press <kbd>E</kbd> or <kbd>?</kbd>, or click the depth reading beside the gauge,"} to hold your depth (it uses battery, and more with the weights on).</li>
            ${g.canBoost ? `<li>${this.touch ? "Hold <b>Boost</b>" : "Hold <kbd>Shift</kbd> or <kbd>,</kbd>"} while steering to boost. It drains the battery fast.</li>` : ""}
            ${g.gear.radio ? `<li>${this.touch ? "Tap <b>Radio</b>" : "Press <kbd>R</kbd>"} at the surface to call the ship over to you.</li>` : ""}
            ${g.save.weights ? `<li>${this.touch ? "Tap <b>Drop</b>" : "Press <kbd>Q</kbd> or <kbd>.</kbd>"} to drop the dive weights for a quick ride up.</li>` : ""}
            ${this.touch ? "" : "<li>Press <kbd>L</kbd> to cycle the spotlight, and <kbd>O</kbd> to cycle the sonar, between off, on and auto.</li>"}
            <li>Surface anywhere to refill your air.</li>
            <li>When the battery runs out, ${this.touch ? "tap the pulsing <b>Crank</b> button repeatedly" : 'press <kbd class="tap">U</kbd> and <kbd class="tap tap-b">I</kbd> back and forth'} to hand-crank.</li>
            <li>${this.touch ? "Tap <b>Menu</b>" : "Press <kbd>Esc</kbd> or <kbd>P</kbd>"} to pause.</li>
            </ul>
          </details>
        </details>
        <details class="acc">
          <summary>${gearsIcon}General</summary>
          <details class="subacc">
            <summary>Difficulty</summary>
            ${
              g.kid
                ? ""
                : `<div class="sound-row switch-row"><span>Mode</span><span>${DIFFICULTIES.filter(
                    (d) => d.id !== "kid",
                  )
                    .map(
                      (d) =>
                        `<button class="btn small ${d.id === g.save.difficulty ? "blue" : "ghost"}" type="button" data-difficulty="${d.id}" aria-pressed="${d.id === g.save.difficulty}">${d.name}</button>`,
                    )
                    .join(" ")}</span></div>`
            }
            ${DIFFICULTIES.filter((d) => (d.id === "kid") === g.kid)
              .map((d) => `<p class="muted"><b>${d.name}:</b> ${d.blurb}</p>`)
              .join("")}
          </details>
          <details class="subacc">
            <summary>Sound</summary>
            <label class="sound-row"><input type="checkbox" id="sound-on" ${g.audio.muted ? "" : "checked"}> Sound on</label>
            <label class="sound-row">Sound volume <input type="range" id="volume" min="0" max="100" value="${Math.round(g.audio.volume * 100)}" style="--p:${Math.round(g.audio.volume * 100)}%"><span class="range-val">${Math.round(g.audio.volume * 100)}%</span></label>
            <label class="sound-row">World music volume <input type="range" id="music-volume" min="0" max="100" value="${Math.round(g.audio.musicVolume * 100)}" style="--p:${Math.round(g.audio.musicVolume * 100)}%"><span class="range-val">${Math.round(g.audio.musicVolume * 100)}%</span></label>
            <label class="sound-row">Submarine music volume <input type="range" id="sub-music-volume" min="0" max="100" value="${Math.round(g.audio.subMusicVolume * 100)}" style="--p:${Math.round(g.audio.subMusicVolume * 100)}%"><span class="range-val">${Math.round(g.audio.subMusicVolume * 100)}%</span></label>
            <button class="btn small ghost" id="sound-reset" type="button">Reset to default</button>
          </details>
          <details class="subacc">
            <summary>Interface</summary>
            ${this.uiSliderRow("ui-scale", "Interface size", this.uiMaster())}
            ${UI_GROUPS.filter(({ id }) => id !== "touch" || this.touch)
              .map(({ id, label }) =>
                this.uiSliderRow(`ui-scale-${id}`, label, Math.round(this.uiScales[id] * 100)),
              )
              .join("\n          ")}
            <div class="sound-row switch-row"><span>Minimap position</span><span>${[
              ["left", "Bottom left"],
              ["center", "Bottom center"],
            ]
              .map(
                ([v, t]) =>
                  `<button class="btn small ${(v === "center") === this.mapCenter ? "blue" : "ghost"}" type="button" data-map-pos="${v}" aria-pressed="${(v === "center") === this.mapCenter}">${t}</button>`,
              )
              .join(" ")}</span></div>
            <div class="sound-row switch-row"><span>Depth meter position</span><span>${[
              ["left", "Left"],
              ["right", "Right"],
            ]
              .map(
                ([v, t]) =>
                  `<button class="btn small ${(v === "right") === this.depthRight ? "blue" : "ghost"}" type="button" data-depth-pos="${v}" aria-pressed="${(v === "right") === this.depthRight}">${t}</button>`,
              )
              .join(" ")}</span></div>
            ${this.touchDetected ? `<div class="sound-row switch-row"><span>Touch controls</span><button class="dim-switch${this.touchHidden ? "" : " on"}" id="touch-controls" type="button" role="switch" aria-checked="${!this.touchHidden}" aria-label="Touch controls"><span class="dim-knob"></span></button></div>` : ""}
            <div class="sound-row switch-row"><span>Show sub music player</span><button class="dim-switch${this.musicPlayer ? " on" : ""}" id="music-player" type="button" role="switch" aria-checked="${this.musicPlayer}" aria-label="Show sub music player"><span class="dim-knob"></span></button></div>
            <div class="sound-row switch-row"><span>Show skins shortcut</span><button class="dim-switch${this.skinsShortcut ? " on" : ""}" id="skins-shortcut" type="button" role="switch" aria-checked="${this.skinsShortcut}" aria-label="Show skins shortcut"><span class="dim-knob"></span></button></div>
            <p class="muted">The top slider resizes everything at once. The others resize one part each.</p>
            <button class="btn small ghost" id="ui-scale-reset" type="button">Reset to default</button>
          </details>
        </details>
        <details class="acc" id="catalog-acc">
          <summary>${bookIcon}Catalog</summary>
          <details class="subacc">
            <summary>Achievements ${this.progressBadge(this.achievementCount())}</summary>
            <ul class="ach">${ZONES.map((z, i) => ({ z, i }))
              .filter(({ z }) => z.trash)
              .map(({ z, i }) => {
                const done = g.save.achievements.includes(`trash-${i}`);
                const here =
                  i === g.save.zone && g.trashStatus
                    ? ` · ${g.trashStatus.got}/${g.trashStatus.total} now`
                    : "";
                return `<li class="${done ? "done" : ""}"><b>${done ? "✓" : "○"} ${z.trashAward}</b><span>${esc(z.name)}: clear every piece of trash${done ? "" : here}</span></li>`;
              })
              .join("")}${(() => {
              const done = g.save.achievements.includes("upgraded");
              return `<li class="${done ? "done" : ""}"><b>${done ? "✓" : "○"} Fully Loaded</b><span>Max out every upgrade and own all the gear, including the oxygen candles, radio and dive weights</span></li>`;
            })()}${(() => {
              const done = g.save.achievements.includes("bestiary");
              return `<li class="${done ? "done" : ""}"><b>${done ? "✓" : "○"} Marine Biologist</b><span>Spot every animal and fill the catalog${done ? "" : ` · ${g.save.seen.length}/${BESTIARY.length}`}</span></li>`;
            })()}${(() => {
              const done = g.save.achievements.includes("friends");
              return `<li class="${done ? "done" : ""}"><b>${done ? "✓" : "○"} Just Keep Swimming</b><span>${done ? "Find Dory and Marlin" : "Find two friends in the Midnight Trench"}</span></li>`;
            })()}</ul>
          </details>
          <details class="subacc" id="creatures-acc">
            <summary>Creatures ${this.progressBadge([g.save.seen.length, BESTIARY.length])}</summary>
            <p class="muted">Every animal you spot on a dive is added here. In dark water you have to catch it in your spotlight.</p>
            <p class="key"><span class="dot ok"></span>Harmless <span class="dot bad"></span>Dangerous</p>
            <ul class="bestiary">${this.bestiaryList()}</ul>
          </details>
          <details class="subacc" id="skins-acc">
            <summary>Skins ${this.progressBadge([SKIN_ORDER.filter((id) => g.save.skins.includes(id)).length, SKIN_ORDER.length])}</summary>
            <div class="skin-list" id="skin-list">${this.skinList()}</div>
          </details>
          <details class="subacc" id="upgrades-acc">
            <summary>Upgrades ${this.progressBadge(this.upgradeCount())}</summary>
            <p class="muted">Collect treasure on your dives, then sell it at island shops to earn money. Spend it there on upgrades for your sub. Different shops stock different upgrades, so visit more than one.</p>
            <ul class="upg-sum" id="upg-list" style="--pips:${Math.max(...UPGRADE_ORDER.map((id) => UPGRADES[id].levels.length))}">${this.upgradeList()}</ul>
            <p class="muted" id="upg-msg">Hover a light to see that level; click one you own to wear it. Click gear, or each candle, to switch it off or on. Lights past your latest purchase are not bought yet.</p>
          </details>
        </details>
        <details class="acc">
          <summary>${saveIcon}Game data</summary>
          <details class="subacc">
            <summary>Save game</summary>
            <p class="muted">Your game saves in this browser automatically. Copy this code to back it up or move it to another device.</p>
            <textarea id="save-out" readonly rows="3">${exportCode(g.save)}</textarea>
            <div class="row"><button class="btn small blue" data-act="copy">Copy code</button><span class="muted" id="copy-msg"></span></div>
          </details>
          <details class="subacc">
            <summary>Load game</summary>
            <p class="muted">Loading a code replaces ${player ? `${esc(player.name)}'s` : "your"} game.</p>
            <textarea id="save-in" rows="3" placeholder="Paste a code that starts with SUBMERGE1-"></textarea>
            <div class="row"><button class="btn small blue" data-act="load">Load game</button><span class="error" id="load-msg"></span></div>
          </details>
          <details class="subacc">
            <summary>New game</summary>
            <p>This erases ${player ? `${esc(player.name)}'s` : "your"} saved sub, money and upgrades in this browser.</p>
            <div class="row"><button class="btn small danger" data-act="erase">Erase and start over</button><button class="btn small ghost" data-act="cancel">Cancel</button></div>
          </details>
        </details>
        <details class="acc">
          <summary>${heartIcon}Credits</summary>
          <p>Vibe coded with Claude by <a href="https://aarongarciacreative.com/" target="_blank" rel="noopener noreferrer">Aaron Garcia</a>.</p>
          <p class="muted">For my children, Aaliyah and Eden.</p>
        </details>
        <details class="acc">
          <summary>${codeIcon}Developer</summary>
          <div class="sound-row switch-row"><span>Dev panel</span><button class="dim-switch${devModeOn() ? " on" : ""}" id="dev-mode" role="switch" aria-checked="${devModeOn()}" aria-label="Dev panel"><span class="dim-knob"></span></button></div>
        </details>
        <p class="version">Version ${GAME_VERSION}</p>
      </div>`,
    );
    const skinsAcc = $<HTMLDetailsElement>(this.modal, "#skins-acc");
    const catalogAcc = $<HTMLDetailsElement>(this.modal, "#catalog-acc");
    const upgradesAcc = $<HTMLDetailsElement>(this.modal, "#upgrades-acc");
    this.modal
      .querySelectorAll<HTMLCanvasElement>("canvas[data-kind]")
      .forEach((c) => this.drawCreatureThumb(c));
    this.modal.querySelectorAll<HTMLDetailsElement>("details.acc, details.subacc").forEach((d) =>
      d.addEventListener("toggle", () => {
        if (d.open) {
          d.parentElement
            ?.querySelectorAll<HTMLDetailsElement>(`:scope > details.${d.className}`)
            .forEach((o) => {
              if (o !== d) o.open = false;
            });
        }
        const preview = catalogAcc.open && (skinsAcc.open || upgradesAcc.open);
        this.modal.classList.toggle("skins-open", preview);
        this.game.skinPreview = preview;
        if (
          preview &&
          this.game.mode === "docked" &&
          document.body.classList.contains("is-touch") &&
          matchMedia("(orientation: landscape) and (max-height: 520px)").matches
        )
          this.game.ship.facing = -1;
      }),
    );
    const describe = (pip: HTMLElement | null) => {
      const li = pip?.closest("li");
      const desc = li?.querySelector<HTMLElement>(".upg-desc");
      if (desc) desc.textContent = pip?.dataset.tip ?? desc.dataset.base ?? "";
    };
    this.modal.onmouseover = (e) => {
      const pip = (e.target as HTMLElement).closest<HTMLElement>("[data-equip]");
      if (pip) describe(pip);
    };
    this.modal.onmouseout = (e) => {
      const li = (e.target as HTMLElement).closest("li");
      const desc = li?.querySelector<HTMLElement>(".upg-desc");
      if (desc) desc.textContent = desc.dataset.base ?? "";
    };
    this.modal.oninput = (e) => {
      const el = e.target as HTMLInputElement;
      if (el.type === "range") {
        const lo = Number(el.min) || 0;
        const hi = Number(el.max) || 100;
        el.style.setProperty("--p", `${((Number(el.value) - lo) / (hi - lo)) * 100}%`);
        const val = el.nextElementSibling;
        if (val?.classList.contains("range-val")) val.textContent = `${el.value}%`;
      }
      if (el.id === "ui-scale") this.setAllUiScales(Number(el.value));
      else if (el.id.startsWith("ui-scale-")) {
        this.setUiScale(el.id.slice(9) as UiGroup, Number(el.value));
        this.syncSlider("ui-scale", this.uiMaster());
      }
      if (el.id === "volume") g.audio.setVolume(Number(el.value) / 100);
      if (el.id === "music-volume") g.audio.setMusicVolume(Number(el.value) / 100);
      if (el.id === "sub-music-volume") g.audio.setSubMusicVolume(Number(el.value) / 100);
      if (el.id === "sound-on") g.audio.setMuted(!el.checked);
    };
    const peekDepth = (e: Event) => {
      const row = (e.target as HTMLElement).closest?.("label, .switch-row");
      const on =
        !!row?.querySelector("#ui-scale-depth, #ui-scale, [data-depth-pos]") &&
        e.type !== "pointerout" &&
        e.type !== "focusout";
      $(this.root, "#depth-meter").classList.toggle("peek", on);
    };
    for (const t of ["pointerover", "pointerout", "focusin", "focusout"])
      this.modal.addEventListener(t, peekDepth);
    this.modal.onclick = async (e) => {
      const target = e.target as HTMLElement;
      if (target === this.modal) return this.close();
      const act = target.closest<HTMLElement>("[data-act]")?.dataset.act;
      if (act === "resume") this.close();
      if (act === "main-menu") switchPlayer(slot, "title");
      if (target.closest("#sound-reset")) {
        g.audio.resetSound();
        const set = (id: string, v: number) => {
          const el = $(this.modal, id) as HTMLInputElement;
          el.value = String(Math.round(v * 100));
          el.dispatchEvent(new Event("input", { bubbles: true }));
        };
        set("#volume", g.audio.volume);
        set("#music-volume", g.audio.musicVolume);
        set("#sub-music-volume", g.audio.subMusicVolume);
        ($(this.modal, "#sound-on") as HTMLInputElement).checked = true;
      }
      if (target.closest("#touch-controls")) this.setTouchHidden(!this.touchHidden);
      if (target.closest("#music-player")) this.setMusicPlayer(!this.musicPlayer);
      if (target.closest("#skins-shortcut")) this.setSkinsShortcut(!this.skinsShortcut);
      const mode = target.closest<HTMLElement>("[data-difficulty]");
      if (mode) {
        g.setDifficulty(mode.dataset.difficulty as Difficulty);
        this.modal.querySelectorAll<HTMLElement>("[data-difficulty]").forEach((b) => {
          const active = b.dataset.difficulty === g.save.difficulty;
          b.classList.toggle("blue", active);
          b.classList.toggle("ghost", !active);
          b.setAttribute("aria-pressed", String(active));
        });
      }
      const mapPos = target.closest<HTMLElement>("[data-map-pos]");
      if (mapPos) this.setMapCenter(mapPos.dataset.mapPos === "center");
      const depthPos = target.closest<HTMLElement>("[data-depth-pos]");
      if (depthPos) this.setDepthRight(depthPos.dataset.depthPos === "right");
      if (target.closest("#ui-scale-reset")) {
        this.resetUiScales();
        this.setDepthRight(false, false);
        try {
          localStorage.removeItem(DEPTH_POS_KEY);
        } catch {}
        this.setTouchHidden(false);
        this.setSkinsShortcut(false);
        this.setMusicPlayer(defaultMusicPlayer(), false);
        try {
          localStorage.removeItem(MUSIC_PLAYER_KEY);
        } catch {}
        try {
          localStorage.removeItem(MAP_POS_KEY);
        } catch {}
        this.setMapCenter(defaultMapCenter(), false);
      }
      const devBtn = target.closest<HTMLElement>("#dev-mode");
      if (devBtn) {
        const on = !devModeOn();
        try {
          localStorage.setItem(DEV_KEY, on ? "1" : "0");
        } catch {}
        devBtn.classList.toggle("on", on);
        devBtn.setAttribute("aria-checked", String(on));
        this.applyDevMode();
        if (!on && g.world.def.catalog) g.sailTo({ zone: ZONE_ORDER[1], side: "west" });
      }
      const pick = target.closest<HTMLElement>("[data-pick-skin]")?.dataset.pickSkin as
        | SkinId
        | undefined;
      if (pick && g.save.skins.includes(pick)) {
        g.setSkin(pick);
        $(this.modal, "#skin-list").innerHTML = this.skinList();
      }
      const gearEl = target.closest<HTMLElement>("[data-gear]");
      const gearId = gearEl?.dataset.gear as GearToggle | "candles" | undefined;
      if (gearId) {
        const why =
          gearId === "candles" ? g.setCandlesOn(Number(gearEl!.dataset.n)) : g.toggleGear(gearId);
        $(this.modal, "#upg-list").innerHTML = this.upgradeList();
        if (why) $(this.modal, "#upg-msg").textContent = why;
        else g.audio.play("chime1");
      }
      const pipEl = target.closest<HTMLElement>("[data-equip]");
      const equip = pipEl?.classList.contains("locked") ? undefined : pipEl?.dataset.equip;
      if (equip) {
        const [id, lv] = equip.split(":") as [UpgradeId, string];
        const why = g.equip(id, Number(lv));
        $(this.modal, "#upg-list").innerHTML = this.upgradeList();
        if (why) $(this.modal, "#upg-msg").textContent = why;
        else g.audio.play("chime1");
      }
      if (act === "players") {
        if (g.hasSave) g.persist();
        g.skinPreview = false;
        return this.showPlayers(true);
      }
      if (act === "copy") {
        const ta = $<HTMLTextAreaElement>(this.modal, "#save-out");
        const msg = $(this.modal, "#copy-msg");
        try {
          await navigator.clipboard.writeText(ta.value);
          msg.textContent = "Copied";
        } catch {
          ta.select();
          msg.textContent = "Selected. Press Ctrl+C or Cmd+C to copy.";
        }
      }
      if (act === "load") {
        const s = importCode($<HTMLTextAreaElement>(this.modal, "#save-in").value);
        if (!s) {
          $(this.modal, "#load-msg").textContent =
            "That code didn't work. Check that you copied all of it.";
          return;
        }
        g.loadGame(s);
        this.close();
        this.toast("Save loaded");
      }
      if (act === "cancel") target.closest("details")?.removeAttribute("open");
      if (act === "erase") {
        this.showTitle();
        this.showModePick(true);
      }
    };
  }

  // ---- Shop --------------------------------------------------------------

  openShop(island: string) {
    this.shopIsland = island;
    this.shopPreview = null;
    this.giftTaken = false;
    this.greeting = SHOP_GREETINGS[Math.floor(Math.random() * SHOP_GREETINGS.length)];
    this.game.audio.play("shopDoor");
    const keeper = this.game.world.def.islands.find((i) => i.name === island)?.keeper;
    this.shopKeeper = keeper;
    const returning = this.game.save.shopsVisited.includes(island);
    if (!returning) {
      this.game.save.shopsVisited.push(island);
      if (this.game.hasSave) this.game.persist();
    }
    this.game.audio.shopGreet(keeper, returning);
    this.open(
      "shop",
      `<div class="card shop">
        <header class="card-head">
          <div><span class="eyebrow">${esc(this.game.world.def.name)} · Island shop</span><h2>${esc(island)}</h2></div>
          <div class="wallet" id="shop-wallet"></div>
          <button class="btn small ghost" data-act="close" data-autofocus>Set sail</button>
        </header>
        <section class="haul" id="shop-haul"></section>
        <div class="shop-body">
          <div class="preview-wrap"><canvas id="shop-preview"></canvas><p class="muted" id="preview-label">Your sub</p></div>
          <div class="upgrades" id="shop-upgrades"></div>
        </div>
      </div>
      <div class="shopkeeper"><div class="keeper-bubble" id="keeper-bubble" role="status" hidden></div>${keeperSvg(keeper)}</div>`,
      "shop-overlay",
    );
    this.giftIntro = true;
    this.renderShop();
    this.giftIntro = false;
    this.revealGift(this.modal);
    this.modal.onclick = (e) => {
      const target = e.target as HTMLElement;
      if (target === this.modal) return this.close();
      const btn = target.closest<HTMLElement>("[data-act]");
      if (!btn) {
        const card = target.closest<HTMLElement>(".upg");
        if (card && target.closest(".upg-buy") && card.querySelector("button:disabled"))
          this.denyBuy(card);
        return;
      }
      const act = btn.dataset.act;
      if (act === "close") this.close();
      if (act === "sell") {
        const v = this.game.sellAll();
        if (v) {
          this.game.audio.play("sell");
          this.toast(`Sold your haul for ${money(v)}`);
        }
        this.renderShop();
      }
      if (act === "claimGift") {
        const claim = this.game.claimGift();
        if (claim) {
          const { gift, bonus } = claim;
          this.giftTaken = true;
          this.toast(
            (gift === "radio"
              ? `Took the ${RADIO.name}: press <kbd>R</kbd> at the surface to call the ship`
              : `Took an oxygen candle (carry ${this.game.save.candles} of ${GEAR.candles.max})`) +
              (bonus ? `<br>Every zone cleaned: ${money(bonus)} bonus deposited!` : ""),
            true,
          );
          this.renderShop();
        }
      }
      if (act === "buyGear") {
        const id = btn.dataset.id as Exclude<GearId, "candles">;
        if (this.game.buyGear(id)) {
          this.toast(`Bought ${GEAR[id].name}`);
          this.renderShop();
        }
      }
      if (act === "buyWeights" && this.game.buyWeights()) {
        this.toast(`Strapped on the ${WEIGHTS.name}`);
        this.renderShop();
      }
      if (act === "buy") {
        const id = btn.dataset.id as UpgradeId;
        if (this.game.buy(id, this.shopIsland)) {
          const lvl = UPGRADES[id].levels[this.game.owned[id]];
          this.toast(`Installed ${lvl.name}`);
          this.game.audio.shopBuy(this.shopKeeper);
          this.shopPreview = null;
          this.renderShop();
        }
      }
    };
    const setPreview = (e: Event) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>(".upg");
      const id = row?.dataset.id;
      this.shopPreview =
        row &&
        id &&
        (id in UPGRADES ||
          id === "candle" ||
          id === "radio" ||
          id === "scrubbers" ||
          id === "electrolysis" ||
          id === "weights") &&
        !row.classList.contains("maxed") &&
        !row.classList.contains("sold")
          ? (id as NonNullable<typeof this.shopPreview>)
          : null;
    };
    this.modal.addEventListener("pointerover", setPreview);
    this.modal.addEventListener("focusin", setPreview);
    this.drawPreviewLoop();
  }

  private revealGift(modal: HTMLElement) {
    const gift = this.game.trashGift();
    if (!gift) return;
    setTimeout(() => {
      const list = modal.querySelector<HTMLElement>("#shop-upgrades");
      if (this.modal !== modal || this.modalKind !== "shop" || !list || list.querySelector(".gift"))
        return;
      const cards = [...list.querySelectorAll<HTMLElement>(".upg")];
      const before = cards.map((c) => c.getBoundingClientRect());
      list.insertAdjacentHTML("afterbegin", this.giftCard(gift));
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const bubble = modal.querySelector<HTMLElement>("#keeper-bubble");
      if (bubble) {
        const thanks = () => {
          bubble.getAnimations().forEach((a) => a.cancel());
          bubble.textContent = THANKS;
          hugText(bubble);
          if (!reduced) bubble.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
        };
        if (reduced) thanks();
        else
          bubble.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 200,
            fill: "forwards",
          }).onfinish = thanks;
      }
      if (reduced) return;
      cards.forEach((c, i) => {
        const now = c.getBoundingClientRect();
        const dx = before[i].left - now.left;
        const dy = before[i].top - now.top;
        if (dx || dy)
          c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
            duration: 600,
            easing: "cubic-bezier(0.3, 0.8, 0.3, 1)",
          });
      });
      list.querySelector<HTMLElement>(".gift")!.animate(
        [
          { opacity: 0, transform: "scale(0.8) translateY(14px)" },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: 700,
          delay: 150,
          easing: "cubic-bezier(0.2, 0.8, 0.3, 1.2)",
          fill: "backwards",
        },
      );
    }, 1000);
  }

  private renderShop() {
    const g = this.game;
    const island = g.world.def.islands.find((i) => i.name === this.shopIsland);
    $(this.modal, "#shop-wallet").textContent = money(g.save.money);

    const kinds = ITEM_KINDS.filter((k) => g.save.cargo[k]);
    const haul = $(this.modal, "#shop-haul");
    if (!kinds.length) {
      haul.innerHTML = `<p class="muted">Your hold is empty. Dive for seaweed, junk and treasure to sell here.</p>`;
    } else {
      haul.innerHTML = `
        <ul class="chips">${kinds
          .map((k) => {
            const n = g.save.cargo[k]!;
            return `<li><canvas data-item="${k}" width="64" height="64"></canvas><span>${esc(ITEMS[k].name)} <b>×${n}</b></span><em>${money(n * ITEMS[k].value)}</em></li>`;
          })
          .join("")}</ul>
        <button class="btn big" data-act="sell">Sell all for ${money(g.cargoValue())}</button>`;
      haul.querySelectorAll<HTMLCanvasElement>("canvas[data-item]").forEach((c) => {
        const ctx = c.getContext("2d")!;
        ctx.setTransform(1.5, 0, 0, 1.5, 32, 32);
        drawItem(ctx, c.dataset.item as ItemKind, 0);
      });
    }

    const gift = g.trashGift();
    const bubble = $(this.modal, "#keeper-bubble");
    bubble.hidden = false;
    bubble.textContent =
      gift && !this.giftIntro ? THANKS : this.giftTaken ? "Stay safe down there!" : this.greeting;
    hugText(bubble);

    $(this.modal, "#shop-upgrades").innerHTML =
      (gift && !this.giftIntro ? this.giftCard(gift) : "") +
      UPGRADE_ORDER.filter(
        (id) => stockAt(id, g.save.stock[id], g.save.zone, this.shopIsland).stocked,
      )
        .map((id) => {
          const def = UPGRADES[id];
          const lvl = g.owned[id];
          const now = def.levels[lvl];
          const found = !!def.levels[lvl + 1]?.found;
          const next = found ? undefined : def.levels[lvl + 1];
          // a level that is only found out in the world stays hidden until it is owned
          const pips = def.levels
            .filter((level, i) => !level.found || i <= lvl)
            .map((_, i) =>
              i === 0 && STARTS_EMPTY.includes(id) ? "" : `<i class="${i <= lvl ? "on" : ""}"></i>`,
            )
            .join("");
          const stock = stockAt(id, g.save.stock[id], g.save.zone, this.shopIsland);
          const soldOut = !!next && stock.open < 0;
          const action = soldOut
            ? `<button class="btn small" disabled>Buy ${money(next.cost)}</button> <span class="muted">Sold out here</span>`
            : next
              ? `<button class="btn small" data-act="buy" data-id="${id}" ${g.save.money < next.cost ? "disabled" : ""}>Buy ${money(next.cost)}</button>`
              : `<span class="maxed-tag">${found ? "Sold out" : "Maxed out"}</span>`;
          return `<div class="upg ${next ? "" : "maxed"}${!next || soldOut ? " sold" : ""}" data-id="${id}" tabindex="-1">
        ${soldOut || !next ? `<span class="sold-banner">Sold out</span>` : ""}
        <div class="upg-head"><h3>${def.title}</h3><div class="pips">${pips}</div></div>
        ${next ? `<p class="upg-next"><b>${esc(next.name)}</b> · ${esc(next.gain ?? next.effect)}</p>` : `<p class="upg-next">${esc(def.blurb)}</p>`}
        <p class="upg-now">Current: ${esc(now.name)} · ${esc(now.effect)}</p>
        ${next?.perk ? `<span class="perk-badge">ⓘ ${esc(next.perk.text)}${next.perk.key && !this.touch ? `: <kbd>${esc(next.perk.key)}</kbd>` : ""}</span>` : ""}
        ${(next ?? now).drain ? `<span class="drain-badge">⚡ ${esc((next ?? now).drain!)}</span>` : ""}
        <div class="upg-buy">${action}</div>
      </div>`;
        })
        .join("") +
      this.gearCards() +
      (island?.weights ? this.weightsCard() : "");
  }

  private shieldTip(hull: number, max: number) {
    if (max === 0)
      return "<b>No bumpers.</b> We can't take any hits, and the next one sinks the sub. Visit an island shop to buy bumpers.";
    if (hull === 0) return "<b>Out of bumpers!</b> We can't take another hit. Dock to repair them.";
    const more = max < STATS.maxHull.length - 1 ? " Visit a shop for more bumper upgrades." : "";
    const left =
      hull < max
        ? `<b>${hull} of ${max} bumpers left.</b> Docking repairs them.`
        : `<b>${max} ${max === 1 ? "bumper" : "bumpers"}.</b> Each one absorbs a hit.`;
    return left + more;
  }

  private gearCards() {
    const g = this.game;
    const sold = g.world.def.islands.find((i) => i.name === this.shopIsland)?.gear ?? [];
    return sold
      .map((id) => {
        const gear = GEAR[id];
        const cost = g.gearCost(id);
        const full = cost === null;
        const now = full ? "Installed" : "One-time purchase";
        const action = full
          ? `<span class="maxed-tag">Owned</span>`
          : `<button class="btn small" data-act="buyGear" data-id="${id}" ${g.save.money < cost ? "disabled" : ""}>Buy ${money(cost)}</button>`;
        return `<div class="upg ${full ? "maxed sold" : ""}" data-id="${id}" tabindex="-1">
        ${full ? `<span class="sold-banner">Sold out</span>` : ""}
        <div class="upg-head"><h3>${gear.name}</h3></div>
        <p class="upg-next">${gear.blurb}</p>
        <p class="upg-now">${now}</p>
        ${"batteryNote" in gear ? `<span class="drain-badge">⚡ ${esc(gear.batteryNote)}</span>` : ""}
        <div class="upg-buy">${action}</div>
      </div>`;
      })
      .join("");
  }

  private giftCard(gift: "candle" | "radio") {
    const radio = gift === "radio";
    const name = radio ? RADIO.name : GEAR.candles.name;
    const blurb = radio
      ? RADIO.blurb.replace("Press R", "Press <kbd>R</kbd>")
      : `${GEAR.candles.blurb.split(". Cleaning")[0]}.`;
    const now = radio
      ? "Works anywhere once you take it"
      : `Carry ${Math.max(this.game.save.candles, this.game.save.candleClaimed.length + 1)} of ${GEAR.candles.max} once you take it`;
    return `<div class="upg gift" data-id="${radio ? "radio" : "candle"}" tabindex="-1">
        <div class="upg-head"><h3>${name}</h3></div>
        <p class="upg-next">A thank-you for cleaning up. ${blurb}</p>
        <p class="upg-now">${now}</p>
        ${this.game.lastGift() ? `<p class="upg-now"><b>Plus a ${money(CLEANUP_BONUS)} bonus for cleaning every zone!</b></p>` : ""}
        <div class="upg-buy"><button class="btn small" data-act="claimGift">Take it · Free</button></div>
      </div>`;
  }

  private weightsCard() {
    const g = this.game;
    const action = g.save.weights
      ? '<span class="maxed-tag">Owned</span>'
      : `<button class="btn small" data-act="buyWeights" ${g.save.money < WEIGHTS.cost ? "disabled" : ""}>Buy ${money(WEIGHTS.cost)}</button>`;
    return `<div class="upg ${g.save.weights ? "maxed sold" : ""}" data-id="weights" tabindex="-1">
        ${g.save.weights ? `<span class="sold-banner">Sold out</span>` : ""}
        <div class="upg-head"><h3>${WEIGHTS.name}</h3></div>
        <p class="upg-next">${WEIGHTS.blurb} Drop them with ${this.touch ? "the <b>Drop</b> button" : "<kbd>Q</kbd> or <kbd>.</kbd>"}.</p>
        <p class="upg-now">${g.save.weights ? "Strapped on every dive" : "One-time purchase"}</p>
        <div class="upg-buy">${action}</div>
      </div>`;
  }

  private drawPreviewLoop() {
    const canvas = $<HTMLCanvasElement>(this.modal, "#shop-preview");
    const label = $(this.modal, "#preview-label");
    const ctx = canvas.getContext("2d")!;
    const frame = (now: number) => {
      if (this.modalKind !== "shop") return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      const t = now / 1000;
      const up: Loadout = { ...this.game.owned };
      const pid = this.shopPreview;
      const upgrade = pid && pid in UPGRADES ? (pid as UpgradeId) : null;
      if (upgrade && up[upgrade] < UPGRADES[upgrade].levels.length - 1) up[upgrade]++;
      const gear = { ...this.game.save };
      if (pid === "scrubbers" || pid === "electrolysis") gear[pid] = true;
      if (pid === "radio") gear.radio = true;
      if (pid === "candle") gear.candles = Math.max(gear.candles, gear.candleClaimed.length + 1);
      const name = upgrade
        ? UPGRADES[upgrade].levels[up[upgrade]].name
        : pid === "weights"
          ? WEIGHTS.name
          : pid === "candle"
            ? GEAR.candles.name
            : pid === "radio"
              ? RADIO.name
              : pid
                ? GEAR[pid as "scrubbers" | "electrolysis"].name
                : "";
      this.set(
        "preview-label",
        pid ? `Preview: ${name}` : "Your sub",
        (v) => (label.textContent = v),
      );

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#3CC3DA");
      bg.addColorStop(1, "#1F5FA8");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      for (let i = 0; i < 6; i++) {
        const y = h - ((t * 30 + i * 40) % (h + 20));
        ctx.beginPath();
        ctx.arc(w * (0.15 + ((i * 0.37) % 0.7)), y, 3 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      const scale =
        this.game.save.skin === "ulysses"
          ? Math.min(w / 680, h / 260)
          : Math.min(w / 190, h / (this.game.save.skin === "challenger" ? 210 : 130));
      ctx.translate(w / 2, h / 2 + 6 + Math.sin(t * 1.6) * 4);
      ctx.scale(scale, scale);
      drawSub(ctx, up, t, t * 6, false, pid === "weights", 0, gear, 1, this.game.save.skin, 1);
      this.shopRaf = requestAnimationFrame(frame);
    };
    this.shopRaf = requestAnimationFrame(frame);
  }
}
