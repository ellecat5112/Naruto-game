import { TILE } from '../config';
import { Rng } from '../engine/rng';
import { T, TILES, type TileId } from '../world/tiles';
import { PixelCanvas, shade } from './PixelCanvas';

const VARIANTS = 4;
type Painter = (p: PixelCanvas, r: Rng) => void;

function speckle(p: PixelCanvas, r: Rng, base: string, cols: string[], density: number): void {
  p.rect(0, 0, TILE, TILE, base);
  for (let i = 0; i < TILE * TILE * density; i++) p.set(r.int(0, 15), r.int(0, 15), r.pick(cols));
}

const grass: Painter = (p, r) => {
  speckle(p, r, '#4f9a3f', ['#5aa848', '#468a37', '#63b350'], 0.18);
  for (let i = 0; i < 4; i++) {
    const x = r.int(1, 14), y = r.int(2, 14);
    p.set(x, y, '#3d7d31');
    p.set(x, y - 1, '#6cbf57');
  }
};

const water = (deep: boolean): Painter => (p, r) => {
  const base = deep ? '#1d3f7a' : '#2f63b0';
  speckle(p, r, base, [shade(base, 0.03), shade(base, -0.03)], 0.2);
  for (let i = 0; i < 3; i++) {
    const x = r.int(0, 11), y = r.int(1, 14);
    for (let k = 0; k < r.int(3, 5); k++) p.set(x + k, y, shade(base, 0.18));
  }
};

const tree = (pine: boolean): Painter => (p, r) => {
  grass(p, r);
  p.rect(7, 11, 2, 4, '#5d3c22');
  p.set(7, 14, '#4a2f1a');
  if (pine) {
    const g = '#1f5530';
    for (let row = 0; row < 12; row++) {
      const half = Math.floor(((row % 4) + 1 + row / 3) / 1.3);
      for (let x = 8 - half; x < 8 + half; x++) p.set(x, row, x < 8 ? shade(g, 0.08) : g);
    }
  } else {
    const g = '#2a6b2c';
    for (let y = 0; y < 13; y++) {
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 6);
        if (d < 6.8) {
          const light = (x - 7.5) + (y - 6) < -2;
          p.set(x, y, light ? shade(g, 0.12) : d > 5.5 ? shade(g, -0.06) : g);
        }
      }
    }
    for (let i = 0; i < 5; i++) p.set(r.int(3, 11), r.int(2, 9), shade(g, 0.2));
  }
};

const stoneTiles = (base: string, joint: string): Painter => (p, r) => {
  speckle(p, r, base, [shade(base, 0.04), shade(base, -0.04)], 0.15);
  for (let i = 0; i < 16; i++) {
    p.set(i, 7, joint);
    p.set(i, 15, joint);
  }
  for (let j = 0; j < 7; j++) {
    p.set(3, j, joint);
    p.set(11, j + 8, joint);
  }
};

const roof = (base: string): Painter => (p, r) => {
  p.rect(0, 0, 16, 16, base);
  for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) p.set(x, y + 3, shade(base, -0.15));
  for (let y = 0; y < 16; y += 4) for (let x = (y / 4) % 2 ? 0 : 4; x < 16; x += 8) p.set(x, y + 1, shade(base, 0.12));
  if (r.chance(0.2)) p.set(r.int(1, 14), r.int(1, 14), shade(base, -0.25));
};

const PAINTERS: Record<number, Painter> = {
  [T.DeepWater]: water(true),
  [T.Water]: water(false),
  [T.Sand]: (p, r) => speckle(p, r, '#e0c98a', ['#d4bb78', '#ead59c'], 0.2),
  [T.Desert]: (p, r) => {
    speckle(p, r, '#e6b866', ['#d9a957', '#f0c77a'], 0.2);
    const y = r.int(3, 12);
    for (let x = 2; x < 10; x++) p.set(x + r.int(0, 3), y, '#d19c4a');
  },
  [T.Grass]: grass,
  [T.TallGrass]: (p, r) => {
    grass(p, r);
    for (let i = 0; i < 9; i++) {
      const x = r.int(0, 15), y = r.int(5, 15);
      for (let k = 0; k < 4; k++) p.set(x + (k > 2 ? 1 : 0), y - k, k === 3 ? '#7bcf5e' : '#357a2c');
    }
  },
  [T.Flowers]: (p, r) => {
    grass(p, r);
    for (let i = 0; i < 6; i++) {
      const x = r.int(1, 14), y = r.int(1, 14);
      const c = r.pick(['#f2e35a', '#f28ab0', '#ffffff', '#b98cf2']);
      p.set(x, y, c);
      p.set(x + 1, y, shade(c, -0.2));
    }
  },
  [T.Tree]: tree(false),
  [T.Pine]: tree(true),
  [T.Rock]: (p, r) => {
    speckle(p, r, '#7c7a80', ['#8a888e', '#6c6a70'], 0.25);
    for (let x = 0; x < 16; x++) p.set(x, 0, '#9a98a0');
    for (let i = 0; i < 2; i++) {
      let x = r.int(2, 13), y = r.int(2, 6);
      for (let k = 0; k < 6; k++) { p.set(x, y, '#55535a'); x += r.int(-1, 1); y++; }
    }
  },
  [T.Gravel]: (p, r) => speckle(p, r, '#a19d99', ['#8f8b87', '#b5b1ad', '#7e7a77'], 0.3),
  [T.Path]: (p, r) => speckle(p, r, '#b48a55', ['#a67d4a', '#c29763', '#8f6d47'], 0.22),
  [T.Dirt]: (p, r) => speckle(p, r, '#8f6d47', ['#7e5f3d', '#a17c52'], 0.25),
  [T.Cactus]: (p, r) => {
    PAINTERS[T.Desert](p, r);
    p.rect(6, 2, 4, 13, '#5c8f3a');
    p.rect(6, 2, 1, 13, '#79ad52');
    p.rect(2, 6, 4, 2, '#5c8f3a');
    p.rect(2, 3, 2, 4, '#5c8f3a');
    p.rect(10, 8, 4, 2, '#5c8f3a');
    p.rect(12, 5, 2, 4, '#5c8f3a');
  },
  [T.Stump]: (p, r) => {
    grass(p, r);
    p.rect(5, 9, 6, 5, '#5d3c22');
    p.rect(5, 9, 6, 2, '#c49a64');
    p.set(7, 10, '#8f6d47');
  },
  [T.Ash]: (p, r) => speckle(p, r, '#3b3533', ['#2b2624', '#4f4643', '#6a3a22'], 0.3),
  [T.Plaza]: stoneTiles('#c9bfae', '#a99f8f'),
  [T.Wall]: (p) => {
    p.rect(0, 0, 16, 16, '#e7dcc2');
    p.rect(0, 0, 16, 2, '#6b4423');
    p.rect(0, 14, 16, 2, '#6b4423');
    p.rect(0, 0, 2, 16, '#6b4423');
    p.rect(8, 0, 1, 16, '#6b4423');
  },
  [T.SandWall]: (p, r) => {
    speckle(p, r, '#d6a565', ['#c99555', '#e0b375'], 0.2);
    for (let x = 0; x < 16; x++) p.set(x, 0, '#efc88d');
    for (let x = 0; x < 16; x++) p.set(x, 15, '#b07d43');
  },
  [T.RoofRed]: roof('#b23b2e'),
  [T.RoofSand]: roof('#c98f4f'),
  [T.Door]: (p) => {
    p.rect(0, 0, 16, 16, '#e7dcc2');
    p.rect(3, 2, 10, 14, '#6b4423');
    p.rect(4, 3, 8, 13, '#8a5a30');
    p.set(10, 9, '#f2d36b');
  },
  [T.Fence]: (p, r) => {
    grass(p, r);
    p.rect(0, 6, 16, 2, '#8a6338');
    p.rect(0, 11, 16, 2, '#8a6338');
    for (const x of [2, 13]) p.rect(x, 3, 2, 12, '#6b4423');
  },
  [T.Lantern]: (p) => {
    stoneTiles('#c9bfae', '#a99f8f')(p, new Rng(1));
    p.rect(7, 6, 2, 9, '#3a2a20');
    p.rect(5, 1, 6, 6, '#e8483a');
    p.rect(6, 2, 4, 4, '#ffcf5a');
    p.rect(5, 0, 6, 1, '#2a1a14');
  },
  [T.Bridge]: (p) => {
    p.rect(0, 0, 16, 16, '#9b6b3a');
    for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x++) p.set(x, y, '#6b4423');
    p.set(4, 2, '#5d3c22');
    p.set(11, 10, '#5d3c22');
  },
  [T.Campfire]: (p, r) => {
    PAINTERS[T.Dirt](p, r);
    p.rect(3, 11, 10, 3, '#5d3c22');
    p.rect(5, 5, 6, 7, '#ff8a2a');
    p.rect(6, 3, 4, 6, '#ffcf5a');
    p.rect(7, 2, 2, 3, '#fff2b0');
  },
  [T.Pillar]: (p, r) => {
    PAINTERS[T.Gravel](p, r);
    p.rect(4, 0, 8, 15, '#8d8a94');
    p.rect(4, 0, 2, 15, '#a9a6b0');
    p.rect(3, 0, 10, 2, '#a9a6b0');
    p.rect(3, 13, 10, 2, '#6f6c76');
  },
  [T.Shrine]: (p) => {
    p.rect(0, 0, 16, 16, '#c9bfae');
    p.rect(1, 2, 14, 2, '#c23b3b');
    p.rect(0, 1, 16, 1, '#2a1a14');
    p.rect(3, 4, 2, 12, '#c23b3b');
    p.rect(11, 4, 2, 12, '#c23b3b');
    p.rect(2, 6, 12, 1, '#c23b3b');
    p.rect(6, 9, 4, 5, '#4a3a5a');
    p.set(7, 11, '#b98cf2');
  },
  [T.Tent]: (p, r) => {
    PAINTERS[T.Dirt](p, r);
    for (let y = 1; y < 16; y++) {
      const half = Math.floor(y / 2) + 1;
      for (let x = 8 - half; x < 8 + half; x++) p.set(x, y, x < 8 ? '#b8975f' : '#a8874f');
    }
    p.rect(7, 9, 2, 7, '#3a2a20');
  },
};

/** Pre-rendered tile images: TILE_ART[id][variant]. */
export class TileArt {
  private art = new Map<TileId, HTMLCanvasElement[]>();

  constructor() {
    for (let id = 0; id < TILES.length; id++) {
      const painter = PAINTERS[id];
      const list: HTMLCanvasElement[] = [];
      for (let v = 0; v < VARIANTS; v++) {
        const p = new PixelCanvas(TILE, TILE);
        if (painter) painter(p, new Rng(id * 977 + v * 131 + 7));
        else p.rect(0, 0, TILE, TILE, TILES[id].map);
        list.push(p.toCanvas());
      }
      this.art.set(id, list);
    }
  }

  get(id: TileId, variantSeed: number): HTMLCanvasElement {
    const list = this.art.get(id)!;
    return list[Math.floor(variantSeed * list.length) % list.length];
  }
}
