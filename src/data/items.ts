export type ItemKind =
  | 'seaweed'
  | 'shell'
  | 'conch'
  | 'boot'
  | 'bottle'
  | 'can'
  | 'sack'
  | 'jug'
  | 'canister'
  | 'tire'
  | 'box'
  | 'openbox'
  | 'coin'
  | 'anchor'
  | 'wheel'
  | 'pearl'
  | 'giantpearl'
  | 'goldbar'
  | 'gem'
  | 'diamond'
  | 'idol'
  | 'chest';

export interface ItemDef {
  name: string;
  value: number;
  /** Depth band in meters where this item can appear on the sea floor. */
  minDepth: number;
  maxDepth: number;
  /** Relative spawn chance; 0 means it only appears in special places (wrecks). */
  weight: number;
  size: number;
  /** Treasure shows up on sonar. */
  treasure: boolean;
  /** Junk placed at fixed spots that never respawns while you are in the zone, counted by the zone's clean-up achievement. */
  trash?: boolean;
  /** Cargo junk: only laid around the container and freighter wrecks, drawn in front of the floor and set into it a little. */
  cargo?: boolean;
  /** Never found in caves, which were once dry land: only things from ships belong in the open sea. */
  wreckOnly?: boolean;
  /** Spawn chance inside caves, ignoring depth, instead of `weight`. */
  caveWeight?: number;
  /** Overrides where random picks may place it in a zone (by zone index); zones not listed allow both the sea floor and caves. */
  where?: Partial<Record<number, 'none' | 'floor' | 'cave' | 'both'>>;
}

export const ITEMS: Record<ItemKind, ItemDef> = {
  seaweed: { name: 'Seaweed', value: 5, minDepth: 0, maxDepth: 160, weight: 10, size: 30, treasure: false, where: { 5: 'none' } },
  shell: { name: 'Common Limpet Shell', value: 12, minDepth: 0, maxDepth: 220, weight: 6, size: 12, treasure: false, where: { 5: 'none' } },
  conch: { name: 'Conch Shell', value: 20, minDepth: 0, maxDepth: 220, weight: 2, size: 12, treasure: false, where: { 5: 'none' } },
  boot: { name: 'Old Boot', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 19.5, treasure: false, trash: true },
  bottle: { name: 'Message in a Bottle', value: 0, minDepth: 0, maxDepth: 550, weight: 0, size: 19.5, treasure: false, trash: true },
  can: { name: 'Bent Can', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 18, treasure: false, trash: true },
  sack: { name: 'Plastic Bag', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 30, treasure: false, trash: true },
  jug: { name: 'Cleaner Jug', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 22.5, treasure: false, trash: true },
  canister: { name: 'Gas Can', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 30, treasure: false, trash: true },
  tire: { name: 'Old Tire', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 32, treasure: false, trash: true },
  box: { name: 'Cardboard Box', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 35, treasure: false, trash: true, cargo: true },
  openbox: { name: 'Torn Cardboard Box', value: 0, minDepth: 0, maxDepth: 900, weight: 0, size: 35, treasure: false, trash: true, cargo: true },
  coin: { name: 'Gold Coins', value: 45, minDepth: 20, maxDepth: 900, weight: 7, size: 12, treasure: true },
  anchor: { name: 'Anchor', value: 60, minDepth: 40, maxDepth: 900, weight: 4, size: 34, treasure: true, wreckOnly: true },
  wheel: { name: 'Ship Wheel', value: 90, minDepth: 80, maxDepth: 900, weight: 3, size: 27, treasure: true, wreckOnly: true },
  pearl: { name: 'Pearl Clam', value: 180, minDepth: 0, maxDepth: 900, weight: 3, size: 14, treasure: true, where: { 5: 'none' } },
  giantpearl: { name: 'Giant Pearl Clam', value: 360, minDepth: 0, maxDepth: 900, weight: 1, size: 28, treasure: true, where: { 0: 'none', 1: 'cave', 5: 'none' } },
  goldbar: { name: 'Gold Bars', value: 275, minDepth: 180, maxDepth: 900, weight: 2.5, size: 30, treasure: true, wreckOnly: true },
  gem: { name: 'Sea Sapphire', value: 750, minDepth: 300, maxDepth: 900, weight: 1.5, size: 13, treasure: true, where: { 0: 'none' } },
  diamond: { name: 'Diamond', value: 1250, minDepth: 0, maxDepth: 0, weight: 0, size: 18, treasure: true },
  idol: { name: 'Sunken Idol', value: 900, minDepth: 450, maxDepth: 900, weight: 1, size: 34, treasure: true, wreckOnly: true },
  chest: { name: 'Treasure Chest', value: 400, minDepth: 0, maxDepth: 0, weight: 0, size: 38, treasure: true, caveWeight: 2 },
};

/** The cheap finds that grow back after the player sells them. */
export const REGROW_KINDS: ItemKind[] = ['seaweed', 'shell', 'conch'];

export const ITEM_KINDS = Object.keys(ITEMS) as ItemKind[];
