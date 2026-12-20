import { DEPTH_WARN_RANGE } from "../config";

const BASE = `${import.meta.env.BASE_URL}audio/sfx/`;

const FILES = {
  splash: ["sound-splash.m4a"],
  sonar: ["sound-sonar.m4a"],
  surface: ["sound-ocean-surface-background.m4a"],
  depths: ["sound-ocean-depths-background.mp3"],
  propeller: ["sound-propeller.m4a"],
  sailing: ["sound-ship-sailing.m4a"],
  tetherReel: ["sound-ship-tether-reel.m4a"],
  tetherHydraulic: ["sound-ship-tether-hydraulic.m4a"],
  clawHydraulic: ["sound-ship-tether-hydraulic.m4a"],
  implosion: ["sound-implosion.m4a"],
  horn: ["sound-warning-horn.m4a"],
  clank1: ["sound-clank-1.m4a"],
  clank2: ["sound-clank-2.m4a"],
  depth1: ["sound-depth-1.m4a"],
  depth2: ["sound-depth-2.m4a"],
  bite: ["sound-bite.m4a"],
  chime1: ["sound-chime-1.m4a"],
  chime2: ["sound-chime-2.m4a"],
  chime3: ["sound-chime-3.m4a"],
  chime4: ["sound-chime-4.m4a"],
  seagulls: ["sound-seagulls.m4a"],
  music: ["sound-music-1.m4a"],
  music2: ["sound-music-2.m4a"],
  whaleFar: ["sound-whale-far.m4a"],
  whaleNear: ["sound-whale-near.m4a"],
  lightSwitch: ["sound-spotlight-toggle-soft.m4a"],
  menuTick: ["sound-menu-tick.m4a"],
  breathResurface: ["sound-breathing-resurface.m4a"],
  holdBreath: ["sound-breathing-holding-breath.m4a"],
  heartbeat: ["sound-heartbeat.m4a"],
  wheeze: ["sound-breathing-wheezing.m4a"],
  crimson: ["sound-crimson-sea-vibration-1.m4a"],
  crimsonDeep: ["sound-crimson-sea-vibration-2.m4a"],
  monster: ["sound-crimson-sea-monster.m4a"],
  static: ["sound-static.m4a"],
  candle1: ["sound-oxygen-candle-1.m4a"],
  candle2: ["sound-oxygen-candle-2.m4a"],
  invalid: ["sound-invalid-1.m4a"],
  alertBeep: ["sound-alert-beeping.m4a"],
  portal1: ["sound-portal-1.m4a"],
  portal2: ["sound-portal-2.m4a"],
  portal3: ["sound-portal-3.m4a"],
  shopDoor: ["sound-shop-entry-leave.m4a"],
  sell: ["sound-shop-selling-items.m4a"],
  man1Greet1: ["sound-shop-man-1-greet-1.m4a"],
  man1Greet2: ["sound-shop-man-1-greet-2.m4a"],
  man1Bye1: ["sound-shop-man-1-bye-1.m4a"],
  man1Bye2: ["sound-shop-man-1-bye-2.m4a"],
  man1Bye3: ["sound-shop-man-1-bye-3.m4a"],
  man2Greet1: ["sound-shop-man-2-greet-1.m4a"],
  man2Bye1: ["sound-shop-man-2-bye-1.m4a"],
  man3Greet1: ["sound-shop-man-3-greet-1.m4a"],
  man3Greet2: ["sound-shop-man-3-greet-2.m4a"],
  man3Bye1: ["sound-shop-man-3-bye-1.m4a"],
  man3Bye2: ["sound-shop-man-3-bye-2.m4a"],
  woman1Greet1: ["sound-shop-woman-1-greet-1.m4a"],
  woman1Greet2: ["sound-shop-woman-1-greet-2.m4a"],
  woman1Greet3: ["sound-shop-woman-1-greet-3.m4a"],
  woman1Bye1: ["sound-shop-woman-1-bye-1.m4a"],
  woman1Bye2: ["sound-shop-woman-1-bye-2.m4a"],
  woman2Greet1: ["sound-shop-woman-2-greet-1.m4a"],
  woman2Greet2: ["sound-shop-woman-2-greet-2.m4a"],
  woman2Return: ["sound-shop-woman-2-greet-return.m4a"],
  woman2Bye1: ["sound-shop-woman-2-bye-1.m4a"],
  woman2Bye2: ["sound-shop-woman-2-bye-2.m4a"],
  woman2Bye3: ["sound-shop-woman-2-bye-3.m4a"],
  man1Buy1: ["sound-shop-man-1-purchase-1.m4a"],
  man1Buy2: ["sound-shop-man-1-purchase-2.m4a"],
  man1Buy3: ["sound-shop-man-1-purchase-3.m4a"],
  man2Buy1: ["sound-shop-man-2-purchase-1.m4a"],
  man3Buy1: ["sound-shop-man-3-purchase-1.m4a"],
  man3Buy2: ["sound-shop-man-3-purchase-2.m4a"],
  woman2Buy1: ["sound-shop-woman-2-purchase-1.m4a"],
  woman2Buy2: ["sound-shop-woman-2-purchase-2.m4a"],
  ukulele: ["sound-shop-ukulele.m4a"],
  radioSwitch: ["sound-switch.m4a"],
  radio: ["sound-radio.m4a"],
  rudders: ["sound-manual-rudders.m4a"],
  rigReveal: ["sound-oil-rig-reveal.m4a"],
  rig: ["sound-oil-rig.m4a"],
  rigPipe: ["sound-oil-rig-drilling-hum-pipe.m4a"],
  rigDrill: ["sound-oil-rig-drilling-hum-end.m4a"],
} as const;

const ZEN_TRACKS = ["sound-zen-track-1.m4a", "sound-zen-track-2.m4a", "sound-zen-track-3.m4a"];
const ZEN_VOLUME = 0.8;
/** How loud everything but the shop's own sounds stays inside a shop. */
const SHOP_DUCK = 0.25;
export const ZEN_BARS = 5;

type Sound = keyof typeof FILES;
/** Not ducked in a shop, along with every `sound-shop-*` file: purchases and button clicks. */
/** Which voiced owner a keeper is; the ukulele player (no id) is man 1, and keepers not listed have no voice yet. */
const KEEPER_VOICE: Record<string, string> = {
  aloha: "man2",
  blueshirt: "man2",
  mustache: "man3",
  curls: "woman1",
  redcurls: "woman1",
  violet: "woman2",
  blonde: "woman2",
};
/** Each owner's lines for each moment, taken in turn; `back` joins the greetings on a shop the player has been to before. */
const KEEPER_VOICES: Record<string, { greet: Sound[]; back?: Sound[]; bye: Sound[]; buy?: Sound[]; strum?: boolean }> = {
  man1: { greet: ["man1Greet1", "man1Greet2"], bye: ["man1Bye1", "man1Bye2", "man1Bye3"], buy: ["man1Buy1", "man1Buy2", "man1Buy3"], strum: true },
  man2: { greet: ["man2Greet1"], bye: ["man2Bye1"], buy: ["man2Buy1"] },
  man3: { greet: ["man3Greet1", "man3Greet2"], bye: ["man3Bye1", "man3Bye2"], buy: ["man3Buy1", "man3Buy2"] },
  woman1: { greet: ["woman1Greet1", "woman1Greet2", "woman1Greet3"], bye: ["woman1Bye1", "woman1Bye2"] },
  woman2: { greet: ["woman2Greet1", "woman2Greet2"], back: ["woman2Return"], bye: ["woman2Bye1", "woman2Bye2", "woman2Bye3"], buy: ["woman2Buy1", "woman2Buy2"] },
};
const SHOP_KEPT: Sound[] = ["chime1", "menuTick", "invalid"];
type Scene = "surface" | "dive";

const KEY = "submerge.audio.v2";
const DEFAULT_VOLUME = 0.25;
const DEFAULT_MUSIC_VOLUME = 0.15;

const VOLUME: Record<Sound, number> = {
  splash: 0.5,
  sonar: 0.35,
  surface: 0.7,
  depths: 0.7,
  propeller: 1.2,
  sailing: 0.25,
  tetherReel: 0.15,
  tetherHydraulic: 0.375,
  clawHydraulic: 0.375,
  implosion: 0.5,
  horn: 0.8,
  clank1: 0.8,
  clank2: 0.8,
  depth1: 0.7,
  depth2: 0.8,
  bite: 1.5,
  chime1: 0.5,
  chime2: 0.5,
  chime3: 0.5,
  chime4: 0.5,
  seagulls: 0.6,
  music: 0.5,
  music2: 0.5,
  whaleFar: 0.7,
  whaleNear: 0.9,
  lightSwitch: 0.8,
  menuTick: 0.5,
  breathResurface: 0.5,
  holdBreath: 0.5,
  heartbeat: 0.5,
  wheeze: 0.5,
  crimson: 0.6,
  crimsonDeep: 0.6,
  monster: 0.9,
  static: 0.6,
  candle1: 0.7,
  candle2: 0.7,
  invalid: 0.6,
  alertBeep: 0.6,
  portal1: 0.8,
  portal2: 1,
  portal3: 0.5,
  shopDoor: 0.25,
  sell: 0.5,
  man1Greet1: 0.5,
  man1Greet2: 0.5,
  man1Bye1: 0.55,
  man1Bye2: 0.5,
  man1Bye3: 0.5,
  man2Greet1: 0.5,
  man2Bye1: 0.45,
  man3Greet1: 0.35,
  man3Greet2: 0.35,
  man3Bye1: 0.35,
  man3Bye2: 0.35,
  woman1Greet1: 0.55,
  woman1Greet2: 0.6,
  woman1Greet3: 0.45,
  woman1Bye1: 0.9,
  woman1Bye2: 0.25,
  woman2Greet1: 1.35,
  woman2Greet2: 1.27,
  woman2Return: 1.5,
  woman2Bye1: 1.95,
  woman2Bye2: 1.95,
  woman2Bye3: 2.7,
  man1Buy1: 0.5,
  man1Buy2: 0.5,
  man1Buy3: 0.5,
  man2Buy1: 0.45,
  man3Buy1: 0.4,
  man3Buy2: 0.4,
  woman2Buy1: 1.95,
  woman2Buy2: 3.3,
  ukulele: 2,
  radioSwitch: 0.5,
  radio: 0.5,
  rudders: 0.7,
  rigReveal: 1,
  rig: 0.35,
  rigPipe: 1.5,
  rigDrill: 1.5,
};

/** Playback speed per sound, applied on top of any rate passed to `play`; above 1 is faster and higher pitched. */
const RATE: Partial<Record<Sound, number>> = {
  tetherHydraulic: 1.75,
  clawHydraulic: 3,
  candle2: 0.4,
  rudders: 2.4,
};

/** Which looping beds play in each scene. */
const BEDS: Record<Scene, Sound[]> = { surface: ["surface"], dive: ["depths"] };
const LOOPS: Sound[] = [
  "surface",
  "depths",
  "propeller",
  "sailing",
  "heartbeat",
  "crimson",
  "crimsonDeep",
  "alertBeep",
  "portal2",
];

/** Long clips loaded after everything else, so they don't hold up the other sounds. */
const LATE: Sound[] = ["rigReveal", "rig", "rigPipe", "rigDrill"];
const RIG_LOOPS: Sound[] = ["rig", "rigPipe", "rigDrill"];
/** Seconds after the oil rig comes into view before its own sound starts under the reveal. */
const RIG_AMBIENT_DELAY = 5;
/** Share of the pipe hum left right beside the drill bit, so the bit's hum takes over. */
const RIG_PIPE_AT_BIT = 0.5;
/** Share of the music's volume left underwater beside the oil rig; at the surface there it is silent. */
const RIG_MUSIC_DIVE_GAIN = 0.3;
/** Share of the ocean waves', ship motor's and rain's volume left at `FAR_ZOOM`, the oil rig's pull-out. */
const FAR_GAIN = 0.5;
const FAR_ZOOM = 0.31;
const DISTANCE_DIMMED: Sound[] = ["surface", "sailing"];

/** How loud those sounds are with the camera pulled out to `zoom`: full at 1, falling evenly to `FAR_GAIN`. */
export const distanceGain = (zoom: number) => 1 - (1 - FAR_GAIN) * Math.min(1, Math.max(0, (1 - zoom) / (1 - FAR_ZOOM)));

const HORN_GAP = 0.5;

/** Distances in px from the nearest whale: the far call plays between these, the near call inside the first. */
const WHALE_NEAR_PX = 1200;
const WHALE_FAR_PX = 3000;
/** The far call starts beyond this, so the whale itself is still off screen. */
const WHALE_FAR_FROM_PX = 1500;

/** Depth in meters at which the music is fully muffled, and the cutoff range it sweeps through. */
const MUFFLE_DEPTH = 220;
const UNDERWATER_LOWPASS: Partial<Record<Sound, number>> = { tetherReel: 2500, tetherHydraulic: 2500, clawHydraulic: 2500 };
const OPEN_HZ = 18000;
const MUFFLED_HZ = 250;
const MUFFLED_GAIN = 0.2;
const GULL_MUFFLED_HZ = 450;
const RAIN_VOLUME = 0.0675;
/** Depth in meters over which the rain dulls to a muffled drumming, and where it can no longer be heard. */
const RAIN_MUFFLE_M = 6;
const RAIN_REACH_M = 40;
const RAIN_MUFFLED_HZ = 700;

/** Meters left above the depth rating at which each hull creak plays: soft, soft, sharp twice, sharp. */
const CREAK_MARKS = [DEPTH_WARN_RANGE + 100, DEPTH_WARN_RANGE + 50, DEPTH_WARN_RANGE, 0];
const CREAK_REARM_M = 20;
const CREAK_RED_REARM_M = 5;
const CREAK_REPEAT_GAP = 0.4;

export class AudioManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<Sound, AudioBuffer>();
  private beds = new Map<Sound, GainNode>();
  private bedRates = new Map<Sound, AudioParam>();
  private portalPan: StereoPannerNode | null = null;
  private master: GainNode | null = null;
  private out: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicDepth: GainNode | null = null;
  private muffle = 0;
  private zenPaused = true;
  zenTrack = 0;
  private zenEl: HTMLAudioElement | null = null;
  private zenBus: GainNode | null = null;
  private zenAnalyser: AnalyserNode | null = null;
  private zenData: Uint8Array<ArrayBuffer> | null = null;
  private zenStop = 0;
  private musicOff = false;
  private inMenu = true;
  private musicTracks: GainNode[] = [];
  private musicTrack = 0;
  private scene: Scene = "surface";
  private propeller = false;
  private propellerLevel = 1;
  private hornTimer = 0;
  private creakStage = 0;
  private gullTimer = 3;
  private gullFilter: BiquadFilterNode | null = null;
  private gullBus: GainNode | null = null;
  private gullMuffled = 0;
  private gullInRange = false;
  private gullEndsAt = 0;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private hitIndex = 0;
  private whaleFarTimer = 4;
  private whaleNearTimer = 0;
  private rigLoops = new Map<Sound, { gain: GainNode; pan: StereoPannerNode }>();
  private rigReveal: GainNode | null = null;
  private rigRevealBus: GainNode | null = null;
  private backdrop: GainNode | null = null;
  private shopBus: GainNode | null = null;
  private inShop = false;
  private lineTurn = new Map<string, number>();
  private rigRevealDue = false;
  private rigRevealed = false;
  /** Seconds spent in the oil rig's area, or -1 outside it. */
  private rigNearFor = -1;
  private rigMusic = 1;
  private distanceDimmers: GainNode[] = [];
  private distanceRain = 1;
  volume = DEFAULT_VOLUME;
  musicVolume = DEFAULT_MUSIC_VOLUME;
  subMusicVolume = DEFAULT_MUSIC_VOLUME;
  muted = false;

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      if (typeof saved.volume === "number") this.volume = Math.min(1, Math.max(0, saved.volume));
      if (typeof saved.musicVolume === "number")
        this.musicVolume = Math.min(1, Math.max(0, saved.musicVolume));
      this.subMusicVolume = typeof saved.subMusicVolume === "number" ? Math.min(1, Math.max(0, saved.subMusicVolume)) : this.musicVolume;
      this.muted = saved.muted === true;
    } catch {}
    const wake = () => {
      if (!this.ctx) void this.unlock();
      else if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    };
    for (const type of ["pointerdown", "pointerup", "touchend", "click", "keydown"]) addEventListener(type, wake, true);
    document.addEventListener("visibilitychange", () => (document.hidden ? this.sleep() : this.resume()));
    addEventListener("pagehide", () => this.sleep());
    addEventListener("pageshow", () => this.resume());
  }

  private sleep() {
    void this.ctx?.suspend().catch(() => {});
    this.zenEl?.pause();
  }

  private resume() {
    if (!this.ctx || document.hidden) return;
    void this.ctx.resume().catch(() => {});
    if (this.zenPlaying) this.zenEl?.play().catch(() => {});
  }

  setScene(scene: Scene) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.applyBeds();
    if (this.ctx)
      for (const [name, filters] of this.underwaterFilters)
        for (const f of filters) f.frequency.setTargetAtTime(this.lowpassFor(name), this.ctx.currentTime, 0.05);
  }

  /** Fades the music out (or back in) without touching the volume setting, for zones that should only have ambient sound. */
  setMusicOff(off: boolean) {
    if (off === this.musicOff) return;
    this.musicOff = off;
    this.fadeMusic();
  }

  /** No music on the title screens; the themes start from the top the first time the player is in a zone. */
  setMenu(on: boolean) {
    if (on === this.inMenu) return;
    this.inMenu = on;
    if (!on && this.beds.size && !this.musicTracks.length) this.startMusic();
    this.fadeMusic();
  }

  private fadeMusic() {
    if (!this.ctx || !this.musicBus) return;
    const off = this.inMenu || this.musicOff || this.zenPlaying;
    this.musicBus.gain.setTargetAtTime(
      off ? 0 : this.musicVolume * VOLUME.music,
      this.ctx.currentTime,
      1.2,
    );
  }

  /** The sub's music player: while playing it replaces the zone themes and ignores the depth muffle, as if played inside the sub. */
  get zenPlaying() {
    return !this.zenPaused;
  }

  zenPlayPause() {
    this.zenPaused = !this.zenPaused;
    this.fadeMusic();
    this.applyZen();
  }

  zenPause() {
    if (this.zenPaused) return;
    this.zenPaused = true;
    this.fadeMusic();
    this.applyZen();
  }

  zenSkip(dir: 1 | -1) {
    this.zenTrack = (this.zenTrack + dir + ZEN_TRACKS.length) % ZEN_TRACKS.length;
    this.zenPaused = false;
    this.fadeMusic();
    if (this.zenEl) this.zenEl.src = BASE + ZEN_TRACKS[this.zenTrack];
    this.applyZen();
  }

  /** Bar heights 0..1 from the playing track's spectrum. */
  zenLevels(out: number[]) {
    if (!this.zenAnalyser || !this.zenData || !this.zenPlaying) return out.fill(0);
    this.zenAnalyser.getByteFrequencyData(this.zenData);
    const per = Math.floor(this.zenData.length / 2 / out.length);
    for (let i = 0; i < out.length; i++) {
      let sum = 0;
      for (let j = 0; j < per; j++) sum += this.zenData[i * per + j];
      out[i] = Math.min(1, (sum / per / 255) * 1.4);
    }
    return out;
  }

  private applyZen() {
    if (!this.ctx || !this.zenBus || !this.zenEl) return;
    clearTimeout(this.zenStop);
    const playing = this.zenPlaying;
    this.zenBus.gain.setTargetAtTime(
      playing ? this.subMusicVolume * ZEN_VOLUME : 0,
      this.ctx.currentTime,
      playing ? 1.2 : 0.4,
    );
    if (playing) this.zenEl.play().catch(() => {});
    else this.zenStop = window.setTimeout(() => this.zenEl?.pause(), 1500);
  }

  private startZen() {
    if (!this.ctx || !this.out) return;
    const el = new Audio(BASE + ZEN_TRACKS[this.zenTrack]);
    el.crossOrigin = "anonymous";
    el.loop = true;
    this.zenEl = el;
    this.zenBus = this.ctx.createGain();
    this.zenBus.gain.value = 0;
    this.zenAnalyser = this.ctx.createAnalyser();
    this.zenAnalyser.fftSize = 256;
    this.zenData = new Uint8Array(this.zenAnalyser.frequencyBinCount);
    this.ctx.createMediaElementSource(el).connect(this.zenBus).connect(this.zenAnalyser).connect(this.backdrop!);
    this.applyZen();
  }

  setPropeller(on: boolean, level = 1, pitch = 1) {
    this.setPitch("propeller", pitch);
    if (on === this.propeller && level === this.propellerLevel) return;
    this.propeller = on;
    this.propellerLevel = level;
    this.applyBeds();
  }

  /** The Crimson Sea's low vibration, which fades in once the sub is under the surface there and changes tone in the great cavern. */
  setCrimson(on: boolean, cavern: boolean) {
    if (!this.ctx) return;
    for (const [name, here] of [
      ["crimson", !cavern],
      ["crimsonDeep", cavern],
    ] as const) {
      this.beds
        .get(name)
        ?.gain.setTargetAtTime(on && here ? VOLUME[name] : 0, this.ctx.currentTime, 1.5);
    }
  }

  setHeartbeat(on: boolean) {
    const gain = this.beds.get("heartbeat");
    if (!this.ctx || !gain) return;
    gain.gain.setTargetAtTime(on ? VOLUME.heartbeat : 0, this.ctx.currentTime, on ? 0.1 : 0.3);
  }

  /** The open portal's endless hum: `level` is 0 out of earshot up to 1 beside it, `pan` leans toward its side. */
  setPortal(level: number, pan: number) {
    const gain = this.beds.get("portal2");
    if (!this.ctx || !gain) return;
    gain.gain.setTargetAtTime(VOLUME.portal2 * level, this.ctx.currentTime, 0.3);
    this.portalPan?.pan.setTargetAtTime(pan, this.ctx.currentTime, 0.3);
  }

  /**
   * The oil rig's sounds. `near` is the listener being in its area, `aboard` is arriving there on the ship and `surface` the listener being above water;
   * `pipe` and `drill` are how close the sub is to the riser and to its bit, 0 to 1.
   * `approach` is how far the music has to give way, 0 to 1.
   */
  rigTick(dt: number, near: boolean, aboard: boolean, surface: boolean, pipe: number, drill: number, pan: number, approach: number) {
    const music = 1 - (1 - (surface ? 0 : RIG_MUSIC_DIVE_GAIN)) * approach;
    this.rigMusic += (music - this.rigMusic) * (1 - Math.exp(-1.5 * dt));
    if (!near) {
      this.rigNearFor = -1;
      this.rigRevealDue = false;
      this.rigRevealed = false;
    } else {
      this.rigNearFor = this.rigNearFor < 0 ? 0 : this.rigNearFor + dt;
      if (aboard && !this.rigRevealed) this.rigRevealed = this.rigRevealDue = true;
    }
    if (!this.ctx) return;
    if (this.rigRevealDue && surface) this.startRigReveal();
    const now = this.ctx.currentTime;
    const above = near && surface;
    this.rigReveal?.gain.setTargetAtTime(surface && approach > 0 ? 1 : 0, now, 0.8);
    const set = (name: Sound, level: number, fade: number, side = 0) => {
      const loop = this.rigLoops.get(name);
      loop?.gain.gain.setTargetAtTime(VOLUME[name] * level, now, fade);
      loop?.pan.pan.setTargetAtTime(side, now, 0.3);
    };
    const ambient = above && this.rigNearFor >= RIG_AMBIENT_DELAY;
    set("rig", ambient ? 1 : 0, ambient ? 1.5 : 0.8);
    set("rigPipe", pipe * (1 - (1 - RIG_PIPE_AT_BIT) * drill), 0.6, pan);
    set("rigDrill", drill, 0.6, pan);
  }

  /** Plays the reveal rising over its first 2 seconds; it follows the sound effects volume but is at full level at that setting's default. One still playing from an earlier arrival fades away under it. */
  private startRigReveal() {
    const buffer = this.buffers.get("rigReveal");
    if (!this.ctx || !this.rigRevealBus || !buffer) return;
    this.rigRevealDue = false;
    this.rigReveal?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    const src = this.ctx.createBufferSource();
    const rise = this.ctx.createGain();
    const gate = this.ctx.createGain();
    rise.gain.setValueAtTime(0, this.ctx.currentTime);
    rise.gain.linearRampToValueAtTime(VOLUME.rigReveal, this.ctx.currentTime + 2);
    src.buffer = buffer;
    src.connect(rise).connect(gate).connect(this.rigRevealBus);
    src.onended = () => {
      if (this.rigReveal === gate) this.rigReveal = null;
    };
    src.start();
    this.rigReveal = gate;
  }

  /** Quietens the ocean waves, ship motor and surface rain to `gain` as the view gets further away. */
  setDistance(gain: number, surface: boolean) {
    this.distanceRain = surface ? gain : 1;
    if (!this.ctx) return;
    for (const dimmer of this.distanceDimmers) dimmer.gain.setTargetAtTime(gain, this.ctx.currentTime, 1);
  }

  /** Loops the low-battery beeping while `on`. */
  setBatteryBeep(on: boolean) {
    const gain = this.beds.get("alertBeep");
    if (!this.ctx || !gain) return;
    gain.gain.setTargetAtTime(on ? VOLUME.alertBeep : 0, this.ctx.currentTime, 0.02);
  }

  /** Fades the ship's engine loop up quickly while it is being driven and down slowly once it stops. */
  setSailing(on: boolean, boost = 1, pitch = 1) {
    this.setPitch("sailing", pitch);
    const gain = this.beds.get("sailing");
    if (!this.ctx || !gain) return;
    gain.gain.setTargetAtTime(on ? VOLUME.sailing * boost : 0, this.ctx.currentTime, on ? 0.5 : 1.8);
  }

  private setPitch(name: Sound, rate: number) {
    if (this.ctx) this.bedRates.get(name)?.setTargetAtTime(rate, this.ctx.currentTime, 0.1);
  }

  /** Repeats the single-blast horn while a warning is active. */
  tick(dt: number, warning: boolean) {
    if (!warning) {
      this.hornTimer = 0;
      return;
    }
    this.hornTimer -= dt;
    const horn = this.buffers.get("horn");
    if (this.hornTimer <= 0 && horn) {
      this.play("horn");
      this.hornTimer = horn.duration + HORN_GAP;
    }
  }

  /** Seagulls go through their own low-pass, so a call already playing is muffled the moment the sub dips under. */
  private playGull(volume: number, clip: AudioBuffer) {
    if (!this.ctx || !this.master) return;
    if (!this.gullFilter) {
      this.gullFilter = this.ctx.createBiquadFilter();
      this.gullFilter.type = "lowpass";
      this.gullFilter.frequency.value = OPEN_HZ;
      this.gullBus = this.ctx.createGain();
      this.gullFilter.connect(this.gullBus).connect(this.master);
    }
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    gain.gain.value = VOLUME.seagulls * volume;
    src.buffer = clip;
    src.connect(gain).connect(this.gullFilter);
    src.start();
  }

  /** Muffles seagulls fast as soon as the sub is below the surface. */
  gullMuffleTick(dt: number, depthM: number) {
    if (!this.gullFilter || !this.gullBus) return;
    const target = Math.min(1, Math.max(0, (depthM - 0.8) / 1.5));
    this.gullMuffled += (target - this.gullMuffled) * (1 - Math.exp(-10 * dt));
    this.gullFilter.frequency.value = OPEN_HZ * (GULL_MUFFLED_HZ / OPEN_HZ) ** this.gullMuffled;
    this.gullBus.gain.value = 1 - 0.55 * this.gullMuffled;
  }

  /** A whale's blow: a breathy burst of air, then a shorter breath in. Muffled and quieter when heard from underwater. */
  blow(volume = 1, pan = 0, muffled = false) {
    if (!this.ctx || !this.master || volume <= 0.001) return;
    const ctx = this.ctx;
    const start = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const out = ctx.createGain();
    out.gain.value = 0.55 * volume * (muffled ? 0.4 : 1);
    let tail: AudioNode = out;
    if (muffled) {
      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 500;
      tail = out.connect(low);
    }
    if (pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      tail = tail.connect(panner);
    }
    tail.connect(this.master);
    const breath = (at: number, dur: number, from: number, to: number, peak: number) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = 0.7;
      band.frequency.setValueAtTime(from, start + at);
      band.frequency.exponentialRampToValueAtTime(to, start + at + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start + at);
      g.gain.exponentialRampToValueAtTime(peak, start + at + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, start + at + dur);
      src.connect(band).connect(g).connect(out);
      src.start(start + at, Math.random());
      src.stop(start + at + dur + 0.05);
    };
    breath(0, 0.9, 2200, 700, 1);
    breath(0, 0.5, 400, 250, 0.7);
    breath(1.0, 0.45, 600, 1500, 0.35);
  }

  /** A steady hiss of rain, loud at the surface and muffled to a murmur once the sub is under. */
  rainTick(dt: number, level: number, depthM: number) {
    if (!this.ctx || !this.master) return;
    if (!this.rainGain) {
      if (level <= 0.01) return;
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const high = this.ctx.createBiquadFilter();
      high.type = "highpass";
      high.frequency.value = 700;
      this.rainFilter = this.ctx.createBiquadFilter();
      this.rainFilter.type = "lowpass";
      this.rainFilter.frequency.value = 9000;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      src.connect(high).connect(this.rainFilter).connect(this.rainGain).connect(this.master);
      src.start();
    }
    const under = Math.min(1, Math.max(0, depthM / RAIN_MUFFLE_M));
    const reach = Math.max(0, 1 - Math.max(0, depthM) / RAIN_REACH_M);
    const now = this.ctx.currentTime;
    this.rainFilter!.frequency.setTargetAtTime(9000 * (RAIN_MUFFLED_HZ / 9000) ** under, now, 0.3);
    this.rainGain!.gain.setTargetAtTime(RAIN_VOLUME * this.distanceRain * level * (1 - 0.5 * under) * reach * reach, now, 0.4);
  }

  /** Plays the seagull clip every so often at the surface, by day, when within earshot of an island (nearness 0..1). */
  gulls(dt: number, nearness: number) {
    if (this.scene !== "surface" || !this.ctx || !this.master || nearness <= 0) {
      this.gullInRange = false;
      return;
    }
    this.gullTimer -= dt;
    const clip = this.buffers.get("seagulls");
    if (!clip) return;
    const arrived = !this.gullInRange;
    this.gullInRange = true;
    const playing = this.ctx.currentTime < this.gullEndsAt;
    if (this.gullTimer > 0 && !(arrived && !playing)) return;
    if (playing) return;
    this.playGull((0.4 + 0.6 * nearness) * (0.8 + Math.random() * 0.2), clip);
    this.gullEndsAt = this.ctx.currentTime + clip.duration;
    this.gullTimer = clip.duration + 8 + Math.random() * 17;
  }

  /**
   * Whale calls: a far call when the nearest whale is distant and off screen, a near call once it is close.
   * `dist` is in px (Infinity for none) and `dx` its sideways offset from the sub, used to pan the sound.
   */
  whales(dt: number, dist: number, dx: number) {
    this.whaleFarTimer -= dt;
    this.whaleNearTimer -= dt;
    const far = this.buffers.get("whaleFar");
    const near = this.buffers.get("whaleNear");
    const pan = Math.max(-1, Math.min(1, dx / 1500));
    if (near && dist < WHALE_NEAR_PX && this.whaleNearTimer <= 0) {
      this.play("whaleNear", 0.6 + 0.4 * (1 - dist / WHALE_NEAR_PX), pan);
      this.whaleNearTimer = near.duration + 12 + Math.random() * 18;
      this.whaleFarTimer = Math.max(this.whaleFarTimer, near.duration + 6);
    } else if (far && dist >= WHALE_FAR_FROM_PX && dist < WHALE_FAR_PX && this.whaleFarTimer <= 0) {
      this.play(
        "whaleFar",
        0.45 + 0.55 * (1 - (dist - WHALE_FAR_FROM_PX) / (WHALE_FAR_PX - WHALE_FAR_FROM_PX)),
        pan,
      );
      this.whaleFarTimer = far.duration + 15 + Math.random() * 25;
    }
  }

  /** Alternates the two clanks so repeated hits don't sound identical. */
  hit(volume = 1) {
    this.play(this.hitIndex++ % 2 ? "clank2" : "clank1", volume);
  }

  /** Marks creak only on the way down; the red one re-arms just above the red, the rest well above the first. */
  depthCreaks(metersLeft: number) {
    if (metersLeft > CREAK_MARKS[0] + CREAK_REARM_M) this.creakStage = 0;
    else if (metersLeft > CREAK_RED_REARM_M) this.creakStage = Math.min(this.creakStage, 3);
    const stage = CREAK_MARKS.filter((m) => metersLeft <= m).length;
    if (stage <= this.creakStage) return;
    this.creakStage = stage;
    const name = stage <= 2 ? "depth1" : "depth2";
    this.play(name);
    const clip = this.buffers.get(name);
    if (stage === 3 && clip) this.play(name, 1, 0, 1, clip.duration + CREAK_REPEAT_GAP);
  }

  resetSound() {
    this.volume = DEFAULT_VOLUME;
    this.musicVolume = DEFAULT_MUSIC_VOLUME;
    this.subMusicVolume = DEFAULT_MUSIC_VOLUME;
    this.setMuted(false);
  }

  setVolume(v: number) {
    this.volume = Math.min(1, Math.max(0, v));
    this.applyMaster();
    this.persist();
  }

  setMusicVolume(v: number) {
    this.musicVolume = Math.min(1, Math.max(0, v));
    this.applyMaster();
    this.persist();
  }

  setSubMusicVolume(v: number) {
    this.subMusicVolume = Math.min(1, Math.max(0, v));
    this.applyMaster();
    this.persist();
  }

  /** Muffles the music the deeper the sub is: a low-pass sweep plus a fade. */
  musicTick(dt: number, depthM: number) {
    if (!this.musicFilter || !this.musicDepth) return;
    const target = Math.min(1, Math.max(0, depthM / MUFFLE_DEPTH));
    this.muffle += (target - this.muffle) * (1 - Math.exp(-3 * dt));
    this.musicFilter.frequency.value = OPEN_HZ * (MUFFLED_HZ / OPEN_HZ) ** this.muffle;
    this.musicDepth.gain.value = (1 - (1 - MUFFLED_GAIN) * this.muffle) * this.rigMusic;
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.applyMaster();
    this.persist();
  }

  private persist() {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ volume: this.volume, musicVolume: this.musicVolume, subMusicVolume: this.subMusicVolume, muted: this.muted }),
      );
    } catch {}
  }

  setShopDuck(on: boolean) {
    this.inShop = on;
    if (this.ctx) this.backdrop?.gain.setTargetAtTime(on ? SHOP_DUCK : 1, this.ctx.currentTime, 0.15);
  }

  private applyMaster() {
    if (this.out) this.out.gain.value = this.muted ? 0 : 1;
    if (this.master) this.master.gain.value = this.volume;
    if (this.shopBus) this.shopBus.gain.value = this.volume;
    if (this.rigRevealBus) this.rigRevealBus.gain.value = this.volume / DEFAULT_VOLUME;
    if (this.musicBus)
      this.musicBus.gain.value = this.inMenu || this.musicOff || this.zenPlaying ? 0 : this.musicVolume * VOLUME.music;
    if (this.zenBus) this.zenBus.gain.value = this.zenPlaying ? this.subMusicVolume * ZEN_VOLUME : 0;
  }

  private voices = new Map<Sound, Set<AudioBufferSourceNode>>();
  private underwaterFilters = new Map<Sound, Set<BiquadFilterNode>>();

  private lowpassFor(name: Sound) {
    return this.scene === "dive" ? (UNDERWATER_LOWPASS[name] ?? OPEN_HZ) : OPEN_HZ;
  }

  private echoIn: GainNode | null = null;

  /** A cave echo: repeats about every fifth of a second, each one quieter and duller. */
  private echo() {
    if (this.echoIn || !this.ctx || !this.master) return this.echoIn;
    const input = this.ctx.createGain();
    const delay = this.ctx.createDelay(1);
    const dull = this.ctx.createBiquadFilter();
    const feedback = this.ctx.createGain();
    const wet = this.ctx.createGain();
    delay.delayTime.value = 0.21;
    dull.type = "lowpass";
    dull.frequency.value = 2200;
    feedback.gain.value = 0.48;
    wet.gain.value = 0.6;
    input.connect(delay).connect(dull).connect(wet).connect(this.master);
    dull.connect(feedback).connect(delay);
    return (this.echoIn = input);
  }

  /** `echo` is for sounds made in the open air of a cave, so they also skip the underwater muffling. */
  play(name: Sound, volume = 1, pan = 0, rate = 1, delay = 0, echo = false, fadeAt = 0) {
    const buf = this.buffers.get(name);
    if (!this.ctx || !this.master || !buf) return;
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    gain.gain.value = VOLUME[name] * volume;
    src.buffer = buf;
    src.playbackRate.value = rate * (RATE[name] ?? 1);
    let tail: AudioNode = src.connect(gain);
    if (UNDERWATER_LOWPASS[name] && !echo) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = this.lowpassFor(name);
      tail = tail.connect(filter);
      const filters = this.underwaterFilters.get(name) ?? new Set<BiquadFilterNode>();
      this.underwaterFilters.set(name, filters);
      filters.add(filter);
      src.addEventListener("ended", () => filters.delete(filter));
    }
    if (pan) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = pan;
      tail = tail.connect(panner);
    }
    const kept = FILES[name][0].startsWith("sound-shop") || SHOP_KEPT.includes(name);
    tail.connect(kept ? this.shopBus! : this.master);
    const bounce = echo && this.echo();
    if (bounce) tail.connect(bounce);
    const voices = this.voices.get(name) ?? new Set<AudioBufferSourceNode>();
    this.voices.set(name, voices);
    voices.add(src);
    src.onended = () => voices.delete(src);
    src.start(this.ctx.currentTime + delay);
    if (fadeAt) {
      const at = this.ctx.currentTime + delay + fadeAt;
      gain.gain.setValueAtTime(gain.gain.value, at);
      gain.gain.setTargetAtTime(0, at, 0.04);
      src.stop(at + 0.25);
    }
  }

  /** The spotlight switch above water: quicker and higher, with the file's echo tail cut off. */
  shipLightSwitch() {
    this.play("lightSwitch", 1, 0, 1.3, 0, false, 0.26);
  }

  /** Plays the low-battery beeping once, cut off after 2 seconds. */
  batteryBlip() {
    if (!this.ctx) return;
    this.play("alertBeep");
    const voices = this.voices.get("alertBeep");
    const last = voices && [...voices].pop();
    last?.stop(this.ctx.currentTime + 2);
  }

  isPlaying(name: Sound) {
    return (this.voices.get(name)?.size ?? 0) > 0;
  }

  /** The oxygen candle's strike, then its burn. */
  candle() {
    this.play("candle1");
    this.play("candle2", 1, 0, 1, this.buffers.get("candle1")?.duration ?? 0);
  }

  /** The radio's click, then its chatter at 1.5 times speed. */
  radioCall() {
    this.play("radioSwitch");
    this.play("radio", 1, 0, 1.5, this.buffers.get("radioSwitch")?.duration ?? 0);
  }

  /** A shop owner's hello a second after the door, then the ukulele player's strum. */
  shopGreet(keeper?: string, returning = false) {
    const voice = KEEPER_VOICE[keeper ?? ""] ?? (keeper ? "" : "man1");
    const line = this.nextLine(voice, returning && KEEPER_VOICES[voice]?.back ? "back" : "greet");
    if (!line) return;
    this.play(line, 1, 0, 1, 1);
    if (KEEPER_VOICES[voice].strum) this.play("ukulele", 1, 0, 1, 1 + (this.buffers.get(line)?.duration ?? 0) + 0.5);
  }

  shopBye(keeper?: string) {
    const line = this.nextLine(KEEPER_VOICE[keeper ?? ""] ?? (keeper ? "" : "man1"), "bye");
    if (line) this.play(line);
  }

  /** The owner's thanks for a purchase, over any greeting still going. */
  shopBuy(keeper?: string) {
    const line = this.nextLine(KEEPER_VOICE[keeper ?? ""] ?? (keeper ? "" : "man1"), "buy");
    if (!line) return;
    this.stopShopGreeting(false);
    this.play(line, 1, 0, 1, 0.2);
  }

  /** Cuts off a greeting that has not finished, when the player leaves early. */
  stopShopGreeting(strum = true) {
    for (const lines of Object.values(KEEPER_VOICES)) for (const name of [...lines.greet, ...(lines.back ?? [])]) this.stop(name);
    if (strum) this.stop("ukulele");
  }

  private nextLine(voice: string, kind: "greet" | "back" | "bye" | "buy") {
    const v = KEEPER_VOICES[voice];
    const lines = kind === "back" ? [...v.greet, ...v.back!] : v?.[kind];
    if (!lines?.length) return undefined;
    const key = `${voice}${kind}`;
    const n = this.lineTurn.get(key) ?? 0;
    this.lineTurn.set(key, n + 1);
    return lines[n % lines.length];
  }

  stop(name: Sound) {
    for (const src of this.voices.get(name) ?? []) src.stop();
  }

  private async unlock() {
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "playback";
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.connect(this.ctx.destination);
      this.backdrop = this.ctx.createGain();
      this.backdrop.gain.value = this.inShop ? SHOP_DUCK : 1;
      this.backdrop.connect(this.out);
      this.shopBus = this.ctx.createGain();
      this.shopBus.connect(this.out);
      this.master = this.ctx.createGain();
      this.master.connect(this.backdrop);
      this.rigRevealBus = this.ctx.createGain();
      this.rigRevealBus.connect(this.backdrop);
      this.musicBus = this.ctx.createGain();
      this.musicBus.connect(this.backdrop);
      this.applyMaster();
      await this.ctx.resume();
      await Promise.all((Object.keys(FILES) as Sound[]).filter((n) => !LATE.includes(n)).map((n) => this.load(n)));
      for (const name of LOOPS) {
        const buffer = this.buffers.get(name);
        if (!buffer) continue;
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        src.buffer = buffer;
        src.loop = true;
        if (name === "portal2") {
          this.portalPan = this.ctx.createStereoPanner();
          src.connect(gain).connect(this.portalPan).connect(this.master);
        } else if (DISTANCE_DIMMED.includes(name)) {
          const dimmer = this.ctx.createGain();
          this.distanceDimmers.push(dimmer);
          src.connect(gain).connect(dimmer).connect(this.master);
        } else src.connect(gain).connect(this.master);
        src.start();
        this.beds.set(name, gain);
        this.bedRates.set(name, src.playbackRate);
      }
      if (!this.inMenu) this.startMusic();
      this.startZen();
      this.applyBeds();
      void this.loadLate();
    } catch {
      this.ctx = null;
    }
  }

  private async load(name: Sound) {
    for (const file of FILES[name]) {
      try {
        const res = await fetch(BASE + file);
        if (!res.ok) continue;
        this.buffers.set(name, await this.ctx!.decodeAudioData(await res.arrayBuffer()));
        return;
      } catch {}
    }
    console.warn(`No audio file found for "${name}". Tried: ${FILES[name].join(", ")}`);
  }

  private async loadLate() {
    await Promise.all(LATE.map((n) => this.load(n)));
    if (!this.ctx || !this.master) return;
    for (const name of RIG_LOOPS) {
      const buffer = this.buffers.get(name);
      if (!buffer) continue;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      const pan = this.ctx.createStereoPanner();
      gain.gain.value = 0;
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain).connect(pan).connect(this.master);
      src.start();
      this.rigLoops.set(name, { gain, pan });
    }
  }

  private startMusic() {
    if (!this.ctx || !this.musicBus || !this.buffers.get("music")) return;
    this.musicFilter = this.ctx.createBiquadFilter();
    this.musicFilter.type = "lowpass";
    this.musicFilter.frequency.value = OPEN_HZ;
    this.musicDepth = this.ctx.createGain();
    this.musicFilter.connect(this.musicDepth).connect(this.musicBus);
    this.musicTracks = [];
    for (const name of ["music", "music2"] as const) {
      const buffer = this.buffers.get(name);
      if (!buffer) continue;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      gain.gain.value = this.musicTracks.length === this.musicTrack ? 1 : 0;
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain).connect(this.musicFilter);
      src.start();
      this.musicTracks.push(gain);
    }
  }

  /** Plays the first track by day and the second by night, crossfading when it changes; both keep playing in step so the swap is seamless. */
  setNightMusic(night: boolean) {
    const track = night && this.musicTracks.length > 1 ? 1 : 0;
    if (track === this.musicTrack) return;
    this.musicTrack = track;
    if (!this.ctx) return;
    this.musicTracks.forEach((gain, i) =>
      gain.gain.setTargetAtTime(i === track ? 1 : 0, this.ctx!.currentTime, 1.2),
    );
  }

  private applyBeds() {
    if (!this.ctx) return;
    for (const [name, gain] of this.beds) {
      if (
        name === "sailing" ||
        name === "heartbeat" ||
        name === "crimson" ||
        name === "crimsonDeep" ||
        name === "portal2"
      )
        continue;
      const on = name === "propeller" ? this.propeller : BEDS[this.scene].includes(name);
      gain.gain.setTargetAtTime(
        on ? VOLUME[name] * (name === "propeller" ? this.propellerLevel : 1) : 0,
        this.ctx.currentTime,
        name === "propeller" ? 0.15 : 0.6,
      );
    }
  }
}
