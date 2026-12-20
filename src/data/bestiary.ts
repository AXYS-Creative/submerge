import { ZONES } from './zones';
import { CREATURES, type CreatureKind } from './creatures';

const UNLISTED: CreatureKind[] = ['leviathan', 'whitewhale', 'orcacalf', 'bluecalf', 'humpbackcalf'];

/** Every animal the catalog tracks, in the order they first show up across the zones. */
export const BESTIARY: CreatureKind[] = [];

/** The zone indexes each tracked animal lives in. */
export const BESTIARY_ZONES: Partial<Record<CreatureKind, number[]>> = {};

ZONES.forEach((z, i) => {
  if (z.catalog) return;
  for (const s of z.creatures ?? []) {
    if (UNLISTED.includes(s.kind)) continue;
    if (!BESTIARY.includes(s.kind)) BESTIARY.push(s.kind);
    const zones = (BESTIARY_ZONES[s.kind] ??= []);
    if (!zones.includes(i)) zones.push(i);
  }
});

export const creatureName = (k: CreatureKind) => CREATURES[k].name;

export const BEHAVIOR: Record<Exclude<CreatureKind, 'leviathan'>, string> = {
  crab: 'Scuttles along the sea floor and raises its claws if you come near.',
  spidercrab: 'A giant on long thin legs that creeps along the deeper floor.',
  fish: 'Darts away in schools when you get close.',
  bluetang: 'Cruises the reef in tight schools and scatters when you get close.',
  clownfish: 'Bright striped fish that stick together and scatter when you get close.',
  jelly: 'Drifts with the current, glowing softly.',
  moonjelly: 'A big, slow drifter with a soft glow.',
  shark: 'Gives chase when you come near, but even a stock propeller outswims it.',
  hammerhead: 'Patrols back and forth across its patch.',
  squid: 'Lunges when you get close, then rests.',
  angler: 'Hunts by its glowing lure. A bump takes it out.',
  stingray: 'Cruises the sea floor and flees if you come close.',
  manta: 'Glides along in long, slow passes.',
  turtle: 'Paddles lazily and shies away when you approach.',
  bluewhale: 'A gentle giant drifting through the water.',
  humpback: 'Cruises slowly, its long flippers out and its broad flukes beating.',
  whaleshark: 'A gentle giant on slow, steady passes.',
  bigfin: 'Drifts in the deep on long, harmless arms.',
  orca: 'Cruises in pods. Bump one and it hunts you down.',
  orcacalf: 'Stays close to its mother.',
  bluecalf: 'Stays close to its mother.',
  humpbackcalf: 'Stays close to its mother.',
  viperfish: 'Prowls the dark with needle fangs and a long glowing lure. It drifts slowly after you, and a bump takes it out.',
  penguin: 'Shoots through the shallows on beating flippers, and sometimes stands on the ice.',
  leopardseal: 'Glides through the icy water, spotted belly pale, hunting penguins.',
  silverfish: 'Tiny schools dart through the icy shallows, a favorite meal of the penguins.',
  narwhal: 'Cruises the icy water in small pods, long tusk first.',
  whale: 'Cruises slowly in the midnight dark, and now and then rises to the surface to breathe.',
  whitewhale: 'Lives like any sperm whale, but lunges when you get close.',
  colossal: 'Ambushes from far away with a sudden lunge.',
  giant: 'Lunges with its long tentacles when you get close.',
};
