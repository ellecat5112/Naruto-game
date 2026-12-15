import { VIEW_H, VIEW_W, WORLD_PX } from '../config';

export class Camera {
  x = 0;
  y = 0;

  snap(tx: number, ty: number): void {
    this.x = tx - VIEW_W / 2;
    this.y = ty - VIEW_H / 2;
    this.clamp();
  }

  follow(tx: number, ty: number, dt: number): void {
    const k = Math.min(1, dt * 8);
    this.x += (tx - VIEW_W / 2 - this.x) * k;
    this.y += (ty - VIEW_H / 2 - this.y) * k;
    this.clamp();
  }

  private clamp(): void {
    this.x = Math.max(0, Math.min(WORLD_PX - VIEW_W, this.x));
    this.y = Math.max(0, Math.min(WORLD_PX - VIEW_H, this.y));
  }

  /** Integer camera position: keeps pixel art aligned to the grid. */
  get ix(): number {
    return Math.round(this.x);
  }
  get iy(): number {
    return Math.round(this.y);
  }
}
