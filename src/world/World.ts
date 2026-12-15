import { CHUNK, TILE, WORLD_CHUNKS, WORLD_TILES } from '../config';
import type { Landmark } from './Landmark';
import type { WorldGen } from './WorldGen';
import { TILES, T, type TileDef, type TileId } from './tiles';

export class Chunk {
  canvas: HTMLCanvasElement | null = null;
  dirty = true;
  constructor(readonly cx: number, readonly cy: number, readonly tiles: Uint8Array) {}
}

/**
 * Chunked tile world. Chunks are generated lazily from the seed; any tile the
 * player changes (burned forests, cut grass) is recorded as a diff so the
 * world remembers what you did — and only diffs need saving.
 */
export class World {
  private chunks = new Map<number, Chunk>();
  private diffs = new Map<number, TileId>(); // global tile index -> tile

  constructor(readonly gen: WorldGen) {}

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < WORLD_TILES && ty < WORLD_TILES;
  }

  chunk(cx: number, cy: number): Chunk {
    const key = cy * WORLD_CHUNKS + cx;
    let c = this.chunks.get(key);
    if (!c) {
      const tiles = this.gen.generateChunk(cx, cy);
      const ox = cx * CHUNK;
      const oy = cy * CHUNK;
      for (let y = 0; y < CHUNK; y++) {
        for (let x = 0; x < CHUNK; x++) {
          const d = this.diffs.get((oy + y) * WORLD_TILES + ox + x);
          if (d !== undefined) tiles[y * CHUNK + x] = d;
        }
      }
      c = new Chunk(cx, cy, tiles);
      this.chunks.set(key, c);
    }
    return c;
  }

  get(tx: number, ty: number): TileId {
    if (!this.inBounds(tx, ty)) return T.DeepWater;
    const c = this.chunk(Math.floor(tx / CHUNK), Math.floor(ty / CHUNK));
    return c.tiles[(ty % CHUNK) * CHUNK + (tx % CHUNK)];
  }

  def(tx: number, ty: number): TileDef {
    return TILES[this.get(tx, ty)];
  }

  defAtPx(x: number, y: number): TileDef {
    return this.def(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  set(tx: number, ty: number, id: TileId): void {
    if (!this.inBounds(tx, ty)) return;
    const c = this.chunk(Math.floor(tx / CHUNK), Math.floor(ty / CHUNK));
    c.tiles[(ty % CHUNK) * CHUNK + (tx % CHUNK)] = id;
    c.dirty = true;
    this.diffs.set(ty * WORLD_TILES + tx, id);
  }

  /** Solid for movement. Out of bounds is always solid. */
  blocks(tx: number, ty: number, waterBlocks: boolean): boolean {
    if (!this.inBounds(tx, ty)) return true;
    const d = this.def(tx, ty);
    return d.solid || (waterBlocks && !!d.water);
  }

  landmarkAt(tx: number, ty: number): Landmark | undefined {
    return this.gen.landmarkAt(tx, ty);
  }

  loadedChunks(): IterableIterator<Chunk> {
    return this.chunks.values();
  }

  /** Free render canvases far from the camera (tile data is small, kept). */
  evictCanvases(pcx: number, pcy: number, keep = 2): void {
    for (const c of this.chunks.values()) {
      if (c.canvas && (Math.abs(c.cx - pcx) > keep || Math.abs(c.cy - pcy) > keep)) {
        c.canvas = null;
        c.dirty = true;
      }
    }
  }

  serializeDiffs(): [number, number][] {
    return [...this.diffs.entries()];
  }

  loadDiffs(entries: [number, number][]): void {
    this.diffs = new Map(entries);
    this.chunks.clear();
  }
}
