import { CHUNK, WORLD_TILES } from '../config';
import type { Chunk } from '../world/World';
import { TILES } from '../world/tiles';

/** Fog-of-war world map: chunks are painted in as the player explores them. */
export class MapView {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = WORLD_TILES;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.fillStyle = '#0f0d1a';
    this.ctx.fillRect(0, 0, WORLD_TILES, WORLD_TILES);
  }

  paint(chunk: Chunk): void {
    const img = this.ctx.createImageData(CHUNK, CHUNK);
    for (let i = 0; i < chunk.tiles.length; i++) {
      const hex = TILES[chunk.tiles[i]].map;
      const n = parseInt(hex.slice(1), 16);
      img.data[i * 4] = (n >> 16) & 255;
      img.data[i * 4 + 1] = (n >> 8) & 255;
      img.data[i * 4 + 2] = n & 255;
      img.data[i * 4 + 3] = 255;
    }
    this.ctx.putImageData(img, chunk.cx * CHUNK, chunk.cy * CHUNK);
  }
}
