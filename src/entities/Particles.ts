interface P {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; color: string; size: number; gravity: number;
}

/** Lightweight pixel particles: smoke, sparks, embers, leaves. */
export class Particles {
  private list: P[] = [];

  add(x: number, y: number, o: Partial<P> = {}): void {
    if (this.list.length > 600) return;
    this.list.push({ x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, color: '#fff', size: 1, gravity: 0, ...o, ...(o.life ? { max: o.life } : {}) });
  }

  smoke(x: number, y: number, n = 10): void {
    for (let i = 0; i < n; i++) {
      this.add(x + rnd(6), y + rnd(6), { vx: rnd(30), vy: rnd(30) - 10, life: 0.5 + Math.random() * 0.4, color: Math.random() < 0.5 ? '#e8e8f0' : '#b8b8c8', size: 2 + Math.floor(Math.random() * 2) });
    }
  }

  burst(x: number, y: number, color: string, n = 6): void {
    for (let i = 0; i < n; i++) this.add(x, y, { vx: rnd(80), vy: rnd(80), life: 0.25, color, size: 1 });
  }

  fire(x: number, y: number, n = 3): void {
    for (let i = 0; i < n; i++) {
      this.add(x + rnd(4), y + rnd(4), { vx: rnd(15), vy: -20 - Math.random() * 25, life: 0.4 + Math.random() * 0.3, color: Math.random() < 0.5 ? '#ffcf5a' : '#ff6a2a', size: 1 + Math.floor(Math.random() * 2) });
    }
  }

  update(dt: number): void {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    for (const p of this.list) {
      ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.5);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  get lights(): { x: number; y: number }[] {
    return this.list.filter((p) => p.color === '#ffcf5a' || p.color === '#ff6a2a').slice(0, 12);
  }
}

const rnd = (s: number) => (Math.random() - 0.5) * s;
