export const T = {
  DeepWater: 0, Water: 1, Sand: 2, Grass: 3, TallGrass: 4, Flowers: 5, Tree: 6, Pine: 7,
  Rock: 8, Gravel: 9, Path: 10, Desert: 11, Cactus: 12, Stump: 13, Ash: 14, Plaza: 15,
  Wall: 16, RoofRed: 17, RoofSand: 18, Door: 19, Fence: 20, Lantern: 21, Bridge: 22,
  Campfire: 23, Dirt: 24, Pillar: 25, Shrine: 26, Tent: 27, SandWall: 28,
} as const;

export type TileId = number;

export interface TileDef {
  name: string;
  solid: boolean;
  water?: boolean; // walkable only by spending chakra (water walking)
  deep?: boolean;
  flammable?: boolean;
  burnsTo?: TileId;
  cuttable?: TileId; // what a melee slash turns it into
  light?: number; // light radius in px at night
  map: string; // minimap colour
}

const t = (d: TileDef) => d;

export const TILES: TileDef[] = [];
TILES[T.DeepWater] = t({ name: 'deep water', solid: false, water: true, deep: true, map: '#1d3f7a' });
TILES[T.Water] = t({ name: 'water', solid: false, water: true, map: '#2f63b0' });
TILES[T.Sand] = t({ name: 'sand', solid: false, map: '#e0c98a' });
TILES[T.Grass] = t({ name: 'grass', solid: false, map: '#4f9a3f' });
TILES[T.TallGrass] = t({ name: 'tall grass', solid: false, flammable: true, burnsTo: T.Ash, cuttable: T.Grass, map: '#3f8a35' });
TILES[T.Flowers] = t({ name: 'flowers', solid: false, flammable: true, burnsTo: T.Ash, map: '#5fa84a' });
TILES[T.Tree] = t({ name: 'tree', solid: true, flammable: true, burnsTo: T.Stump, map: '#2a6b2c' });
TILES[T.Pine] = t({ name: 'pine', solid: true, flammable: true, burnsTo: T.Stump, map: '#1f5530' });
TILES[T.Rock] = t({ name: 'rock', solid: true, map: '#7c7a80' });
TILES[T.Gravel] = t({ name: 'gravel', solid: false, map: '#a19d99' });
TILES[T.Path] = t({ name: 'path', solid: false, map: '#b48a55' });
TILES[T.Desert] = t({ name: 'desert', solid: false, map: '#e6b866' });
TILES[T.Cactus] = t({ name: 'cactus', solid: true, flammable: true, burnsTo: T.Desert, map: '#5c8f3a' });
TILES[T.Stump] = t({ name: 'stump', solid: false, map: '#5d4a2e' });
TILES[T.Ash] = t({ name: 'ash', solid: false, map: '#3b3533' });
TILES[T.Plaza] = t({ name: 'plaza', solid: false, map: '#c9bfae' });
TILES[T.Wall] = t({ name: 'wall', solid: true, map: '#e7dcc2' });
TILES[T.RoofRed] = t({ name: 'roof', solid: true, map: '#b23b2e' });
TILES[T.RoofSand] = t({ name: 'roof', solid: true, map: '#c98f4f' });
TILES[T.Door] = t({ name: 'door', solid: true, map: '#6b4423' });
TILES[T.Fence] = t({ name: 'fence', solid: true, flammable: true, burnsTo: T.Ash, map: '#8a6338' });
TILES[T.Lantern] = t({ name: 'lantern', solid: true, light: 56, map: '#ffcf5a' });
TILES[T.Bridge] = t({ name: 'bridge', solid: false, map: '#9b6b3a' });
TILES[T.Campfire] = t({ name: 'campfire', solid: true, light: 72, map: '#ff8a2a' });
TILES[T.Dirt] = t({ name: 'dirt', solid: false, map: '#8f6d47' });
TILES[T.Pillar] = t({ name: 'pillar', solid: true, map: '#8d8a94' });
TILES[T.Shrine] = t({ name: 'shrine', solid: true, light: 40, map: '#c23b3b' });
TILES[T.Tent] = t({ name: 'tent', solid: true, flammable: true, burnsTo: T.Ash, map: '#a8874f' });
TILES[T.SandWall] = t({ name: 'sandstone', solid: true, map: '#d6a565' });

export type Biome = 'water' | 'plains' | 'forest' | 'desert' | 'highlands';

export function biomeOf(id: TileId): Biome {
  switch (id) {
    case T.DeepWater: case T.Water: return 'water';
    case T.Tree: case T.Pine: return 'forest';
    case T.Desert: case T.Cactus: case T.Sand: return 'desert';
    case T.Rock: case T.Gravel: return 'highlands';
    default: return 'plains';
  }
}
