import { WORLD_TILES } from '../config';
import { Rng } from '../engine/rng';
import type { LandmarkDef } from '../data/types';
import { T, type TileId } from './tiles';

export interface Spot {
  x: number;
  y: number;
}

/**
 * A hand-authored place (village, camp, ruin) stamped into the procedural
 * world. Layout is generated from the definition + seed, so designers only
 * specify "a village of 9 houses here" and get a consistent town.
 */
export class Landmark {
  readonly tiles = new Map<number, TileId>();
  readonly spots: Record<string, Spot> = {};
  readonly ground: TileId;

  constructor(readonly def: LandmarkDef, seed: number) {
    this.ground = def.ground === 'sand' ? T.Desert : def.ground === 'dirt' ? T.Dirt : T.Grass;
    const rng = new Rng(seed ^ hashString(def.id));
    this.spots.center = { x: def.x, y: def.y };
    switch (def.style) {
      case 'village': this.buildVillage(rng); break;
      case 'camp': this.buildCamp(rng); break;
      case 'ruin': this.buildRuin(); break;
      case 'outpost': this.buildOutpost(); break;
    }
  }

  get id(): string {
    return this.def.id;
  }

  contains(tx: number, ty: number, margin = 0): boolean {
    const dx = tx - this.def.x;
    const dy = ty - this.def.y;
    const r = this.def.radius + margin;
    return dx * dx + dy * dy <= r * r;
  }

  tileAt(tx: number, ty: number): TileId {
    return this.tiles.get(ty * WORLD_TILES + tx) ?? this.ground;
  }

  private set(x: number, y: number, id: TileId): void {
    this.tiles.set(y * WORLD_TILES + x, id);
  }

  private rect(x: number, y: number, w: number, h: number, id: TileId): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, id);
  }

  private buildVillage(rng: Rng): void {
    const { x: cx, y: cy, radius: r } = this.def;
    const sand = this.def.roof === 'sand';
    // Cross-shaped main streets and a central plaza.
    this.rect(cx - 1, cy - r, 3, r * 2 + 1, T.Path);
    this.rect(cx - r, cy - 1, r * 2 + 1, 3, T.Path);
    this.rect(cx - 4, cy - 4, 9, 9, T.Plaza);
    for (const [dx, dy] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) this.set(cx + dx, cy + dy, T.Lantern);
    this.spots.plaza = { x: cx, y: cy + 2 };
    this.spots.gate_n = { x: cx, y: cy - r + 2 };
    this.spots.gate_s = { x: cx, y: cy + r - 2 };
    this.spots.gate_e = { x: cx + r - 2, y: cy };
    this.spots.gate_w = { x: cx - r + 2, y: cy };

    // Perimeter wall/fence with four gates.
    for (let y = cy - r - 1; y <= cy + r + 1; y++) {
      for (let x = cx - r - 1; x <= cx + r + 1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > r - 0.5 && d <= r + 0.5 && Math.abs(x - cx) > 1 && Math.abs(y - cy) > 1) {
          this.set(x, y, sand ? T.SandWall : T.Fence);
        }
      }
    }

    // Houses, placed randomly without overlapping streets or each other.
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const want = this.def.houses ?? 8;
    for (let attempt = 0; attempt < 400 && placed.length < want; attempt++) {
      const w = rng.int(5, 7);
      const h = rng.int(4, 5);
      const x = cx + rng.int(-r, r);
      const y = cy + rng.int(-r, r);
      const corners = [[x, y], [x + w - 1, y], [x, y + h], [x + w - 1, y + h]];
      if (!corners.every(([px, py]) => Math.hypot(px - cx, py - cy) < r - 2)) continue;
      const hitsStreet = (a: number, len: number, c: number) => a <= c + 2 && a + len - 1 >= c - 2;
      if (hitsStreet(x, w, cx) || hitsStreet(y, h + 1, cy)) continue;
      if (placed.some((p) => x < p.x + p.w + 1 && x + w + 1 > p.x && y < p.y + p.h + 2 && y + h + 2 > p.y)) continue;
      placed.push({ x, y, w, h });
    }
    placed.forEach((p, i) => {
      this.rect(p.x, p.y, p.w, p.h - 1, sand ? T.RoofSand : T.RoofRed);
      this.rect(p.x, p.y + p.h - 1, p.w, 1, sand ? T.SandWall : T.Wall);
      const door = p.x + Math.floor(p.w / 2);
      this.set(door, p.y + p.h - 1, T.Door);
      this.set(door, p.y + p.h, T.Path);
      this.spots[`house${i}`] = { x: door, y: p.y + p.h + 1 };
    });

    // A few decorative trees in empty yards.
    for (let i = 0; i < r * 2; i++) {
      const x = cx + rng.int(-r + 2, r - 2);
      const y = cy + rng.int(-r + 2, r - 2);
      if (Math.hypot(x - cx, y - cy) < r - 2 && !this.tiles.has(y * WORLD_TILES + x)
          && !this.tiles.has((y + 1) * WORLD_TILES + x) && !this.tiles.has((y - 1) * WORLD_TILES + x)) {
        this.set(x, y, sand ? T.Cactus : T.Tree);
      }
    }
  }

  private buildCamp(rng: Rng): void {
    const { x: cx, y: cy, radius: r } = this.def;
    this.set(cx, cy, T.Campfire);
    this.spots.fire = { x: cx, y: cy + 2 };
    const tents = 5;
    for (let i = 0; i < tents; i++) {
      const a = (i / tents) * Math.PI * 2 + rng.range(-0.2, 0.2);
      const tx = Math.round(cx + Math.cos(a) * (r - 3));
      const ty = Math.round(cy + Math.sin(a) * (r - 3));
      this.rect(tx - 1, ty - 1, 2, 2, T.Tent);
      this.spots[`tent${i}`] = { x: tx, y: ty + 2 };
    }
    for (let a = 0; a < Math.PI * 2; a += 0.12) {
      if (Math.abs(Math.sin(a * 2)) < 0.35) continue; // gaps
      this.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), T.Fence);
    }
  }

  private buildRuin(): void {
    const { x: cx, y: cy, radius: r } = this.def;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d <= r && (x + y * 3) % 4 !== 0) this.set(cx + x, cy + y, d < r - 2 ? T.Plaza : T.Gravel);
      }
    }
    for (let i = 0; i < 8; i++) {
      if (i === 2) continue; // a broken pillar
      const a = (i / 8) * Math.PI * 2;
      this.set(Math.round(cx + Math.cos(a) * (r - 2)), Math.round(cy + Math.sin(a) * (r - 2)), T.Pillar);
    }
    this.set(cx, cy - 2, T.Shrine);
    this.spots.altar = { x: cx, y: cy };
  }

  private buildOutpost(): void {
    const { x: cx, y: cy, radius: r } = this.def;
    this.rect(cx - r, cy + 2, r * 2 + 1, 2, T.Path);
    this.rect(cx - 3, cy - 3, 7, 3, T.RoofRed);
    this.rect(cx - 3, cy, 7, 1, T.Wall);
    this.set(cx, cy, T.Door);
    this.set(cx - 4, cy + 1, T.Lantern);
    this.set(cx + 4, cy + 1, T.Lantern);
    this.spots.counter = { x: cx, y: cy + 2 };
  }
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
