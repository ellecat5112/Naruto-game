import { VIEW_H, VIEW_W } from '../config';

export interface Light {
  x: number;
  y: number;
  r: number;
}

/** Day/night cycle: a darkness layer with light holes punched out. */
export class Lighting {
  private canvas: HTMLCanvasElement;
  private lctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = VIEW_W;
    this.canvas.height = VIEW_H;
    this.lctx = this.canvas.getContext('2d')!;
  }

  static darkness(hour: number): number {
    const MAX = 0.74;
    if (hour >= 21 || hour < 4) return MAX;
    if (hour >= 18) return ((hour - 18) / 3) * MAX;
    if (hour < 7) return (1 - (hour - 4) / 3) * MAX;
    return 0;
  }

  draw(ctx: CanvasRenderingContext2D, hour: number, lights: Light[]): void {
    // Warm dusk / cool dawn tint.
    if (hour >= 16.5 && hour < 20) {
      const a = Math.sin(((hour - 16.5) / 3.5) * Math.PI) * 0.18;
      ctx.fillStyle = `rgba(255, 120, 40, ${a})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    const dark = Lighting.darkness(hour);
    if (dark <= 0.01) return;
    const l = this.lctx;
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, VIEW_W, VIEW_H);
    l.fillStyle = `rgba(6, 8, 30, ${dark})`;
    l.fillRect(0, 0, VIEW_W, VIEW_H);
    l.globalCompositeOperation = 'destination-out';
    for (const li of lights) {
      const g = l.createRadialGradient(li.x, li.y, 0, li.x, li.y, li.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.7)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = g;
      l.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
    }
    ctx.drawImage(this.canvas, 0, 0);
    // Warm glow around light sources.
    ctx.globalCompositeOperation = 'lighter';
    for (const li of lights) {
      const g = ctx.createRadialGradient(li.x, li.y, 0, li.x, li.y, li.r * 0.6);
      g.addColorStop(0, `rgba(255, 150, 60, ${0.16 * dark})`);
      g.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
