import { CHUNK, TILE, VIEW_H, VIEW_W, WORLD_CHUNKS } from '../config';
import { hash2 } from '../engine/rng';
import type { Chunk, World } from '../world/World';
import { TILES } from '../world/tiles';
import type { TileArt } from './TileArt';

const CHUNK_PX = CHUNK * TILE;

/** Draws the tile world by caching each chunk as one pre-rendered image. */
export class WorldRenderer {
  constructor(
    private world: World,
    private art: TileArt,
  ) {}

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const c0x = Math.max(0, Math.floor(camX / CHUNK_PX));
    const c0y = Math.max(0, Math.floor(camY / CHUNK_PX));
    const c1x = Math.min(WORLD_CHUNKS - 1, Math.floor((camX + VIEW_W - 1) / CHUNK_PX));
    const c1y = Math.min(WORLD_CHUNKS - 1, Math.floor((camY + VIEW_H - 1) / CHUNK_PX));
    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const chunk = this.world.chunk(cx, cy);
        if (!chunk.canvas || chunk.dirty) this.renderChunk(chunk);
        ctx.drawImage(chunk.canvas!, cx * CHUNK_PX - camX, cy * CHUNK_PX - camY);
      }
    }
  }

  private renderChunk(chunk: Chunk): void {
    if (!chunk.canvas) {
      chunk.canvas = document.createElement('canvas');
      chunk.canvas.width = chunk.canvas.height = CHUNK_PX;
    }
    const ctx = chunk.canvas.getContext('2d')!;
    const ox = chunk.cx * CHUNK;
    const oy = chunk.cy * CHUNK;
    for (let y = 0; y < CHUNK; y++) {
      for (let x = 0; x < CHUNK; x++) {
        const id = chunk.tiles[y * CHUNK + x];
        ctx.drawImage(this.art.get(id, hash2(ox + x, oy + y, 99)), x * TILE, y * TILE);
      }
    }
    chunk.dirty = false;
  }

  /** Light sources (lanterns, fires) among visible tiles, in screen coords. */
  visibleLights(camX: number, camY: number): { x: number; y: number; r: number }[] {
    const out: { x: number; y: number; r: number }[] = [];
    const tx0 = Math.floor(camX / TILE) - 4;
    const ty0 = Math.floor(camY / TILE) - 4;
    for (let ty = ty0; ty < ty0 + VIEW_H / TILE + 8; ty++) {
      for (let tx = tx0; tx < tx0 + VIEW_W / TILE + 8; tx++) {
        const r = TILES[this.world.get(tx, ty)].light;
        if (r) out.push({ x: tx * TILE + 8 - camX, y: ty * TILE + 6 - camY, r });
      }
    }
    return out;
  }
}
