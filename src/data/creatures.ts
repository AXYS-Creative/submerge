import { MONSTER_SCALE } from "../config";

export type CreatureKind =
  | "fish"
  | "bluetang"
  | "clownfish"
  | "viperfish"
  | "jelly"
  | "moonjelly"
  | "shark"
  | "hammerhead"
  | "squid"
  | "angler"
  | "whale"
  | "orca"
  | "orcacalf"
  | "narwhal"
  | "penguin"
  | "leopardseal"
  | "silverfish"
  | "crab"
  | "spidercrab"
  | "whitewhale"
  | "stingray"
  | "manta"
  | "colossal"
  | "giant"
  | "turtle"
  | "bluewhale"
  | "humpback"
  | "bluecalf"
  | "humpbackcalf"
  | "whaleshark"
  | "bigfin"
  | "leviathan";

export interface CreatureDef {
  name: string;
  radius: number;
  harmful: boolean;
  /** For long bodies: circles along the body (offset in px toward the head, radius) used for collisions. */
  body?: [number, number][];
}

/** Sharks are drawn this many times longer than their base design, and then this much bigger overall. */
export const SHARK_LENGTH = 1.5;
export const SHARK_SCALE = 0.81;
/** The hammerhead skin keeps the creatures' old size. */
export const SKIN_SHARK_SCALE = 0.9;
/** Great whites come in three sizes, the smallest a quarter bigger than the hammerhead, picked by the same third of the tint as their color. */
export const GREAT_WHITE_SCALES = [1.25, 1.35, 1.45];
export const greatWhiteScale = (tint: number) => GREAT_WHITE_SCALES[Math.floor(tint * 3) % 3];
const GREAT_WHITE_MAX = GREAT_WHITE_SCALES[GREAT_WHITE_SCALES.length - 1];
export const HAMMERHEAD_SCALE = 0.9;
/** Hammerheads come in three sizes, the middle one the usual size, picked by the same third of the tint as other animals' sizes. */
export const HAMMERHEAD_SIZES = [0.85, 1, 1.15];
export const hammerheadSize = (tint: number) => HAMMERHEAD_SIZES[Math.floor(tint * 3) % 3];
/** The bigger the shark, the slower it swims: the smallest third of the tint keeps full speed, the middle is 10% slower and the biggest 20%. */
export const sharkPace = (tint: number) => 1 - 0.1 * (Math.floor(tint * 3) % 3);
const HAMMERHEAD_MAX = HAMMERHEAD_SIZES[HAMMERHEAD_SIZES.length - 1];
/** Sea turtles come in three sizes, picked by the same third of the tint as their color. */
export const TURTLE_SCALES = [0.75, 0.85, 0.95];
export const turtleScale = (tint: number) => TURTLE_SCALES[Math.floor(tint * 3) % 3];
const TURTLE_MAX = TURTLE_SCALES[TURTLE_SCALES.length - 1];
export const JELLY_SCALE = 0.5;
/** Which of `n` color shades a creature wears, independent of its size, which also comes from the tint. */
export const shadeOf = (tint: number, n: number) => Math.floor(tint * 997) % n;
/** How many shades each kind comes in; its drawing lists that many colors. */
export const SHADE_COUNT = { bluetang: 3, clownfish: 3, viperfish: 2 };
/** A tint that gives size `size` (0 to 2) in shade `shade` of `n`. */
export const tintFor = (size: number, shade: number, n: number) => {
  let m = Math.ceil((size * 997) / 3);
  while (m % n !== shade) m++;
  return (m + 0.5) / 997;
};
/** Crab image pixels to world px, in three sizes: the largest is about 35 px across the legs. */
const CRAB_SCALES = [0.4, 0.5, 0.6];
export const crabScale = (tint: number) => 0.07 * CRAB_SCALES[Math.floor(tint * 3) % 3];
/** Left-side crab legs, top to bottom, as image points where each joins the shell and where it ends. */
export const CRAB_LEGS: { root: [number, number]; tip: [number, number] }[] = [
  { root: [290, 545], tip: [105, 372] },
  { root: [335, 585], tip: [91, 690] },
  { root: [365, 620], tip: [172, 779] },
  { root: [390, 650], tip: [300, 800] },
];
/** How an animal that walks the sea floor is placed and moved. Image values are in its reference picture's pixels. */
export interface Walker {
  scale: (tint: number) => number;
  /** The image point the creature's position refers to. */
  center: [number, number];
  /** The image height that rests on the floor; set above the lowest feet so they sink in. */
  ground: number;
  /** Image x of every foot, in the order the drawing reads `feet`. */
  feet: number[];
  /** The most a foot may reach down or up to meet the ground, in image px. */
  maxDrop: number;
  walk: number;
  scuttle: number;
  /** How near the sub must be to raise the claws, and to scuttle away. */
  notice: number;
  flee: number;
  /** Half the width used to read the slope, and the steepest slope it will stand on. */
  half: number;
  steep: number;
}
/** Spider crab sizes: the largest is about 85 px across. */
const SPIDER_CRAB_SCALES = [0.3125, 0.40625, 0.5];
export const WALKERS: Partial<Record<CreatureKind, Walker>> = {
  crab: { scale: crabScale, center: [490, 520], ground: 528, feet: [...CRAB_LEGS.map((l) => l.tip[0]), ...CRAB_LEGS.map((l) => 980 - l.tip[0])], maxDrop: 70, walk: 26, scuttle: 70, notice: 170, flee: 85, half: 25, steep: 0.9 },
  // slower and more wary of steep ground than the little crab
  spidercrab: { scale: (tint) => 0.29 * SPIDER_CRAB_SCALES[Math.floor(tint * 3) % 3], center: [321, 150], ground: 310, feet: [44, 50, 82, 130, 186, 515, 580, 557, 518, 488], maxDrop: 110, walk: 11, scuttle: 32, notice: 220, flee: 120, half: 28, steep: 0.65 },
};
/** Narwhal image pixels to world px: about 205 px of body and 275 with the tusk. */
export const NARWHAL_SCALE = 0.3;
/** The swimming penguin is drawn about 125 units long; its standing kin are drawn at `PENGUIN_STAND_SCALE`. */
export const PENGUIN_SCALE = 0.4;
export const PENGUIN_STAND_SCALE = 0.85;
/** The leopard seal drawing is 1000 units nose to tail, so this makes it about 160 px, about the narwhal's body. */
export const LEOPARD_SEAL_SCALE = 0.16;
/** The silverfish drawing is about 1110 units long, so this makes it about 28 px, smaller than a penguin. */
export const SILVERFISH_SCALE = 0.025;
/** Viperfish drawing units to world px, in three sizes: the largest is about 90 px long. */
const VIPERFISH_SCALES = [0.3, 0.35, 0.4];
export const viperfishScale = (tint: number) => VIPERFISH_SCALES[Math.floor(tint * 3) % 3];
const REEF_FISH_SCALES = [0.9, 1, 1.1];
export const reefFishScale = (tint: number) => REEF_FISH_SCALES[Math.floor(tint * 3) % 3];
/** Kinds whose schools stay together. */
export const isReefFish = (k: CreatureKind) => k === "bluetang" || k === "clownfish";
/** Kinds that spawn and flee as schools. */
export const isSchoolFish = (k: CreatureKind) => k === "fish" || k === "silverfish" || isReefFish(k);
/** How much bigger the whale shark is drawn than its 460 px design. */
export const WHALE_SHARK_SCALE = 1.25;
/** Moon jellies come in three sizes, the smallest one and a half times as big as the jellyfish, picked by the same third of the tint. */
export const MOON_JELLY_SIZES = [1.5, 1.8, 2.1];
export const moonJellyScale = (tint: number) => JELLY_SCALE * MOON_JELLY_SIZES[Math.floor(tint * 3) % 3];
const MOON_JELLY_MAX = JELLY_SCALE * MOON_JELLY_SIZES[MOON_JELLY_SIZES.length - 1];
/** Manta rays come in three sizes, the largest as they were before, picked by the same third of the tint as their color. */
export const MANTA_SCALES = [0.8, 0.9, 1].map((s) => s * 0.75);
export const STINGRAY_SCALE = 0.5;
export const mantaScale = (tint: number) => MANTA_SCALES[Math.floor(tint * 3) % 3];
/** Anglerfish come in three sizes, the largest as they were before, picked by the same third of the tint as their color. */
export const ANGLER_SCALES = [0.65, 0.75, 0.85];
const anglerIndex = (tint: number) => Math.floor(tint * 3) % 3;
/** How much the anglerfish drawing (a 120 px design) is scaled. */
export const anglerScale = (tint: number) => 0.75 * ANGLER_SCALES[anglerIndex(tint)];
const ANGLER_MAX = ANGLER_SCALES[ANGLER_SCALES.length - 1];
/** An anglerfish's size against the largest, 1 for the largest. */
export const anglerRelSize = (tint: number) => ANGLER_SCALES[anglerIndex(tint)] / ANGLER_MAX;

/** How much bigger the sperm whale is drawn and collides than its base 480 px design. */
export const WHALE_SCALE = 1.5;
/** The white whale is a sperm whale about 40% bigger again. */
export const WHITE_WHALE_SCALE = WHALE_SCALE * 1.125 * 1.25;

/** Blue whale image pixels to world px: about 1360 px of body, about 54 m against a 6 m great white. */
export const BLUE_WHALE_SCALE = 0.636;
/** Whale calves are the same drawings, smaller. */
export const BLUE_CALF_SCALE = BLUE_WHALE_SCALE * 0.4;

/** Humpback image pixels to world px: about 690 px of body. */
export const HUMPBACK_SCALE = 0.4;
export const HUMPBACK_CALF_SCALE = HUMPBACK_SCALE * 0.5;

/** The speed in px/s at which a fish's tail beats hardest and fastest. */
export const FISH_FULL_SPEED = 120;

/** How much the squid is scaled down from its base design. */
export const SQUID_SCALE = 0.5625;

/** How much the bigfin squid is scaled down from its base design. */
export const BIGFIN_SCALE = 0.5;

/** How much bigger the colossal squid is drawn than the squid's base design. */
export const COLOSSAL_SCALE = 1.40625;
/** The giant squid is drawn a quarter smaller than the colossal squid. */
export const GIANT_SCALE = COLOSSAL_SCALE * 0.75;
/** Segments in each of the giant squid's two long tentacles (an ordinary squid has 11). */
export const GIANT_TENTACLE = 24;

/** How big the orca is drawn against its 330 px design, and how much smaller a calf is than an adult. */
export const ORCA_SCALE = 1;
/** The orca is drawn turned this far nose-down (10 degrees) to level out its arched body. */
export const ORCA_TILT = (10 * Math.PI) / 180;
export const ORCA_CALF_SCALE = 0.38;

/** Kinds drawn behind the sea floor and scenery, so the sub passes in front of them. */
export const BACKGROUND_KINDS: CreatureKind[] = ["bluewhale", "humpback", "bluecalf", "humpbackcalf"];

export const CREATURES: Record<CreatureKind, CreatureDef> = {
  fish: { name: "Fish", radius: 10, harmful: false },
  bluetang: { name: "Blue Tang", radius: 8.4, harmful: false },
  clownfish: { name: "Clownfish", radius: 7.2, harmful: false },
  viperfish: { name: "Viperfish", radius: 12, harmful: true },
  jelly: { name: "Jellyfish", radius: 16 * JELLY_SCALE, harmful: false },
  moonjelly: { name: "Moon Jelly", radius: 18 * MOON_JELLY_MAX, harmful: false },
  shark: { name: "Great White Shark", radius: 30 * SHARK_SCALE * GREAT_WHITE_MAX, harmful: true },
  hammerhead: { name: "Hammerhead Shark", radius: 32 * SHARK_SCALE * HAMMERHEAD_SCALE * HAMMERHEAD_MAX, harmful: true },
  squid: { name: "Squid", radius: 32 * SQUID_SCALE, harmful: true },
  angler: { name: "Anglerfish", radius: 21 * ANGLER_MAX, harmful: true },
  stingray: { name: "Stingray", radius: 26 * STINGRAY_SCALE, harmful: false },
  manta: { name: "Manta Ray", radius: 62 * 0.75, harmful: false },
  turtle: { name: "Sea Turtle", radius: 26 * TURTLE_MAX, harmful: false },
  bluewhale: { name: "Blue Whale", radius: 132, harmful: false },
  humpback: { name: "Humpback Whale", radius: 60, harmful: false },
  bluecalf: { name: "Blue Whale Calf", radius: 132 * 0.4, harmful: false },
  humpbackcalf: { name: "Humpback Calf", radius: 60 * 0.5, harmful: false },
  whaleshark: { name: "Whale Shark", radius: 70 * WHALE_SHARK_SCALE, harmful: false },
  bigfin: { name: "Bigfin Squid", radius: 26 * BIGFIN_SCALE, harmful: false },
  leviathan: { name: "Leviathan", radius: 95 * MONSTER_SCALE, harmful: true },
  colossal: { name: "Colossal Squid", radius: 38.5 * COLOSSAL_SCALE, harmful: true },
  giant: { name: "Giant Squid", radius: 38.5 * GIANT_SCALE, harmful: true },
  orca: {
    name: "Orca",
    radius: 44 * ORCA_SCALE,
    harmful: true,
    body: (
      [
        [125, 36],
        [50, 42],
        [-40, 36],
        [-110, 22],
      ] as [number, number][]
    ).map(([dx, r]): [number, number] => [dx * ORCA_SCALE, r * ORCA_SCALE]),
  },
  narwhal: { name: "Narwhal", radius: 36, harmful: false },
  penguin: { name: "Emperor Penguin", radius: 9, harmful: false },
  leopardseal: { name: "Leopard Seal", radius: 22, harmful: false },
  silverfish: { name: "Antarctic Silverfish", radius: 160 * SILVERFISH_SCALE, harmful: false },
  crab: { name: "Crab", radius: 12, harmful: false },
  spidercrab: { name: "Spider Crab", radius: 15, harmful: false },
  orcacalf: { name: "Orca Calf", radius: 44 * ORCA_CALF_SCALE, harmful: false },
  whale: {
    name: "Sperm Whale",
    radius: 130 * WHALE_SCALE,
    harmful: true,
    body: (
      [
        [150, 92],
        [40, 92],
        [-70, 80],
        [-170, 48],
      ] as [number, number][]
    ).map(([dx, r]): [number, number] => [dx * WHALE_SCALE, r * WHALE_SCALE]),
  },
  whitewhale: {
    name: "White Whale",
    radius: 130 * WHITE_WHALE_SCALE,
    harmful: true,
    body: (
      [
        [150, 92],
        [40, 92],
        [-70, 80],
        [-170, 48],
      ] as [number, number][]
    ).map(([dx, r]): [number, number] => [dx * WHITE_WHALE_SCALE, r * WHITE_WHALE_SCALE]),
  },
};

/** How far from its center each kind is drawn, in world px: sizes sonar outlines and keeps big animals from popping in or out at the screen edge. */
export const CREATURE_EXTENT: Record<CreatureKind, number> = {
  fish: 36,
  bluetang: 21,
  clownfish: 19,
  viperfish: 55,
  jelly: 70 * JELLY_SCALE,
  moonjelly: 110 * MOON_JELLY_MAX,
  shark: 110 * SHARK_LENGTH * SHARK_SCALE * GREAT_WHITE_MAX,
  hammerhead: 110 * SHARK_LENGTH * SHARK_SCALE * HAMMERHEAD_SCALE * HAMMERHEAD_MAX,
  squid: 140 * SQUID_SCALE,
  angler: 80 * ANGLER_MAX,
  orca: 215 * ORCA_SCALE,
  orcacalf: 215 * ORCA_CALF_SCALE,
  narwhal: 465 * NARWHAL_SCALE,
  penguin: 120 * PENGUIN_SCALE,
  leopardseal: 560 * LEOPARD_SEAL_SCALE,
  silverfish: 580 * SILVERFISH_SCALE,
  crab: 22,
  spidercrab: 48,
  whale: 270 * WHALE_SCALE,
  whitewhale: 270 * WHITE_WHALE_SCALE,
  stingray: 130 * STINGRAY_SCALE,
  manta: 170 * 0.75,
  turtle: 70 * TURTLE_MAX,
  bluewhale: 1100 * BLUE_WHALE_SCALE,
  humpback: 880 * HUMPBACK_SCALE,
  bluecalf: 1100 * BLUE_CALF_SCALE,
  humpbackcalf: 880 * HUMPBACK_CALF_SCALE,
  whaleshark: 240 * WHALE_SHARK_SCALE,
  bigfin: 1000 * BIGFIN_SCALE,
  leviathan: 2700,
  colossal: 138.5 * COLOSSAL_SCALE,
  giant: (23 + 11 * GIANT_TENTACLE) * GIANT_SCALE,
};

/** How far a sperm whale pitches nose-up or nose-down, in radians. */
const WHALE_PITCH_MAX = 0.55;

/** The tilt of a sperm whale from how it is moving; the drawing and the collision body both follow it. */
export const whalePitch = (c: { vx: number; vy: number; pitch?: number }) => pitchOf(c, WHALE_PITCH_MAX, 30);

/** A swimmer's tilt from how it is moving, held to `limit` radians; one coming up to breathe may tilt much further. */
export const pitchOf = (c: { vx: number; vy: number; pitch?: number }, limit: number, minSpeed: number) =>
  c.pitch ?? Math.max(-limit, Math.min(limit, Math.atan2(c.vy, Math.max(Math.abs(c.vx), minSpeed))));

/** A creature's own collision radius: turtles vary in size, every other kind has one radius. */
export type SonarDot = "medium" | "large";
const SONAR_DOTS: Partial<Record<CreatureKind, SonarDot>> = {
  orca: "medium",
  whale: "large",
  whitewhale: "large",
  bluewhale: "large",
  humpback: "large",
  whaleshark: "large",
};
export const sonarDot = (kind: CreatureKind) => SONAR_DOTS[kind];

export const creatureRadius = (c: { kind: CreatureKind; tint: number }) =>
  c.kind === "turtle"
    ? 26 * turtleScale(c.tint)
    : c.kind === "moonjelly"
      ? 18 * moonJellyScale(c.tint)
      : c.kind === "hammerhead"
      ? 32 * SHARK_SCALE * HAMMERHEAD_SCALE * hammerheadSize(c.tint)
      : c.kind === "shark"
      ? 30 * SHARK_SCALE * greatWhiteScale(c.tint)
      : c.kind === "manta"
        ? 62 * mantaScale(c.tint)
        : c.kind === "angler"
          ? 21 * ANGLER_SCALES[anglerIndex(c.tint)]
          : CREATURES[c.kind].radius;
