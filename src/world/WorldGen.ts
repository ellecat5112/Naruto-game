import { CHUNK, WORLD_TILES } from '../config';
import { Rng, ValueNoise, hash2 } from '../engine/rng';
import type { LandmarkDef } from '../data/types';
import { Landmark } from './Landmark';
import { T, type TileId } from './tiles';

interface Segment {
  ax: number; ay: number; bx: number; by: number;
  minX: number; minY: number; maxX: number; maxY: number;
}

/**
 * Deterministic terrain: same seed -> same world, so only the player's
 * *changes* need saving. Layers, in priority order:
 *   1. landmarks (villages, camps...)   2. roads between them   3. biome terrain
 */
export class WorldGen {
  readonly landmarks: Landmark[];
  private segments: Segment[] = [];
  private elev: ValueNoise;
  private moist: ValueNoise;
  private river: ValueNoise;

  constructor(readonly seed: number, landmarkDefs: LandmarkDef[], roads: [string, string][]) {
    this.elev = new ValueNoise(seed);
    this.moist = new ValueNoise(seed + 101);
    this.river = new ValueNoise(seed + 303);
    this.landmarks = landmarkDefs.map((d) => new Landmark(d, seed));
    for (const [a, b] of roads) this.addRoad(a, b);
  }

  landmark(id: string): Landmark | undefined {
    return this.landmarks.find((l) => l.id === id);
  }

  landmarkAt(tx: number, ty: number, margin = 0): Landmark | undefined {
    return this.landmarks.find((l) => l.contains(tx, ty, margin));
  }

  private addRoad(fromId: string, toId: string): void {
    const a = this.landmark(fromId);
    const b = this.landmark(toId);
    if (!a || !b) throw new Error(`Road references unknown landmark ${fromId} -> ${toId}`);
    const rng = new Rng(this.seed ^ (a.def.x * 31 + b.def.y * 17));
    const len = Math.hypot(b.def.x - a.def.x, b.def.y - a.def.y);
    const steps = Math.max(1, Math.round(len / 12));
    const nx = -(b.def.y - a.def.y) / len;
    const ny = (b.def.x - a.def.x) / len;
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const jitter = i === 0 || i === steps ? 0 : rng.range(-5, 5);
      pts.push([a.def.x + (b.def.x - a.def.x) * t + nx * jitter, a.def.y + (b.def.y - a.def.y) * t + ny * jitter]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      this.segments.push({
        ax, ay, bx, by,
        minX: Math.min(ax, bx) - 2, minY: Math.min(ay, by) - 2,
        maxX: Math.max(ax, bx) + 2, maxY: Math.max(ay, by) + 2,
      });
    }
  }

  private onRoad(tx: number, ty: number): boolean {
    for (const s of this.segments) {
      if (tx < s.minX || tx > s.maxX || ty < s.minY || ty > s.maxY) continue;
      const dx = s.bx - s.ax;
      const dy = s.by - s.ay;
      const l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((tx - s.ax) * dx + (ty - s.ay) * dy) / l2));
      if (Math.hypot(tx - (s.ax + dx * t), ty - (s.ay + dy * t)) <= 1.0) return true;
    }
    return false;
  }

  /** Raw climate values, exposed for debugging/tools. */
  climate(tx: number, ty: number): { e: number; m: number } {
    const nx = tx / WORLD_TILES - 0.5;
    const ny = ty / WORLD_TILES - 0.5;
    const d = Math.sqrt(nx * nx + ny * ny) * 2; // 0 centre .. 1 edge
    const e = this.elev.fbm(tx / 72, ty / 72, 5) - Math.max(0, d - 0.7) * 1.8 + 0.1;
    // The north is lush; the southern third turns to desert.
    const lat = ty / WORLD_TILES;
    const m = this.moist.fbm(tx / 80 + 100, ty / 80, 4) - (lat - 0.5) * 0.4 - Math.max(0, lat - 0.6) * 2.4;
    return { e, m };
  }

  baseTile(tx: number, ty: number): TileId {
    const { e, m } = this.climate(tx, ty);
    const r = hash2(tx, ty, this.seed + 7);
    if (e < 0.28) return T.DeepWater;
    if (e < 0.34) return T.Water;
    if (e < 0.37) return m < 0.36 ? T.Desert : T.Sand;
    // Winding rivers: a thin band along a contour of a separate noise field.
    const rv = Math.abs(this.river.fbm(tx / 110, ty / 110, 3) - 0.5);
    if (e < 0.7 && rv < 0.011) return T.Water;
    if (e < 0.7 && rv < 0.016 && m >= 0.36) return T.Sand;
    if (e > 0.78) return T.Rock;
    if (e > 0.69) return r < 0.1 ? T.Rock : r < 0.2 ? T.Pine : T.Gravel;
    if (m < 0.36) return r < 0.015 ? T.Cactus : T.Desert;
    if (m < 0.48) return r < 0.04 ? T.Tree : r < 0.1 ? T.TallGrass : r < 0.13 ? T.Flowers : T.Grass;
    if (m < 0.6) return r < 0.26 ? T.Tree : r < 0.36 ? T.TallGrass : T.Grass;
    return r < 0.5 ? (e > 0.58 ? T.Pine : T.Tree) : r < 0.6 ? T.TallGrass : T.Grass;
  }

  tileAt(tx: number, ty: number): TileId {
    for (const lm of this.landmarks) {
      if (lm.contains(tx, ty)) return lm.tileAt(tx, ty);
    }
    const base = this.baseTile(tx, ty);
    if (this.onRoad(tx, ty)) {
      if (base === T.Water || base === T.DeepWater) return T.Bridge;
      return T.Path;
    }
    // Clear a ring of land around landmarks so they are always reachable.
    const near = this.landmarkAt(tx, ty, 4);
    if (near && [T.Water, T.DeepWater, T.Rock, T.Tree, T.Pine, T.Cactus].includes(base as 0)) {
      return near.ground;
    }
    return base;
  }

  generateChunk(cx: number, cy: number): Uint8Array {
    const out = new Uint8Array(CHUNK * CHUNK);
    const ox = cx * CHUNK;
    const oy = cy * CHUNK;
    for (let y = 0; y < CHUNK; y++) {
      for (let x = 0; x < CHUNK; x++) out[y * CHUNK + x] = this.tileAt(ox + x, oy + y);
    }
    return out;
  }
}
