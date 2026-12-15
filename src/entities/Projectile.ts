import { TILE } from '../config';
import type { PlayScene } from '../scenes/PlayScene';
import { T, TILES } from '../world/tiles';
import { Entity, overlaps, type Actor } from './Entity';

export type ProjectileKind = 'fireball' | 'kunai' | 'wind';

export class Projectile extends Entity {
  life = 1.1;
  private hit = new Set<Actor>(); // wind blades pierce: hit each actor once
  constructor(
    readonly owner: Actor,
    readonly kind: ProjectileKind,
    x: number,
    y: number,
    public vx: number,
    public vy: number,
    readonly damage: number,
  ) {
    super();
    this.x = x;
    this.y = y;
  }

  update(dt: number, g: PlayScene): void {
    this.life -= dt;
    if (this.life <= 0) {
      this.removed = true;
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.kind === 'fireball') g.particles.fire(this.x, this.y, 2);

    const tx = Math.floor(this.x / TILE);
    const ty = Math.floor((this.y + 4) / TILE);
    const def = g.world.def(tx, ty);
    if (this.kind === 'wind') {
      const id = g.world.get(tx, ty);
      if (def.cuttable !== undefined || id === T.Tree || id === T.Pine || id === T.Cactus) {
        g.world.set(tx, ty, def.cuttable ?? (id === T.Cactus ? T.Desert : T.Stump));
        g.particles.burst(tx * TILE + 8, ty * TILE + 8, '#6cbf57', 8);
        g.bus.emit('tile.cut', { tx, ty });
      } else if (def.solid) {
        this.removed = true;
        return;
      }
    } else if (this.kind === 'fireball' && def.flammable && def.burnsTo !== undefined) {
      g.burnTile(tx, ty, this.owner);
      if (def.solid) return this.explode(g);
    } else if (def.solid) {
      if (this.kind === 'fireball') return this.explode(g);
      this.removed = true;
      return;
    }

    const box = { x: this.x - 3, y: this.y - 3, w: 6, h: 6 };
    for (const a of g.actors) {
      if (a.dead || a === this.owner || a.side === this.owner.side || this.hit.has(a)) continue;
      if (overlaps(box, a.body)) {
        if (this.kind === 'wind') {
          this.hit.add(a);
          a.takeDamage(this.damage, this.owner, g);
          continue;
        }
        a.takeDamage(this.damage, this.owner, g);
        if (this.kind === 'fireball') this.explode(g);
        else this.removed = true;
        return;
      }
    }
  }

  private explode(g: PlayScene): void {
    this.removed = true;
    g.particles.fire(this.x, this.y, 14);
    g.particles.smoke(this.x, this.y, 5);
    // Fire spreads to flammable neighbours.
    const tx = Math.floor(this.x / TILE);
    const ty = Math.floor((this.y + 4) / TILE);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (Math.random() < 0.35 && TILES[g.world.get(tx + dx, ty + dy)].flammable) g.burnTile(tx + dx, ty + dy, this.owner);
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const x = Math.round(this.x - camX);
    const y = Math.round(this.y - camY);
    if (this.kind === 'fireball') {
      const f = Math.random() < 0.5 ? 1 : 0;
      ctx.fillStyle = '#ff6a2a';
      ctx.fillRect(x - 3 - f, y - 3, 6 + f * 2, 6);
      ctx.fillRect(x - 2, y - 4 - f, 4, 8 + f * 2);
      ctx.fillStyle = '#ffcf5a';
      ctx.fillRect(x - 2, y - 2, 4, 4);
      ctx.fillStyle = '#fff2b0';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    } else if (this.kind === 'wind') {
      const horiz = Math.abs(this.vx) > Math.abs(this.vy);
      const back = -Math.sign(horiz ? this.vx : this.vy);
      for (let i = -5; i <= 5; i++) {
        const curve = Math.round((i * i) / 8) * back;
        ctx.fillStyle = Math.abs(i) > 3 ? 'rgba(200,255,240,0.5)' : '#e8fff8';
        ctx.fillRect(x + (horiz ? curve : i), y + (horiz ? i : curve), 1, 1);
        ctx.fillRect(x + (horiz ? curve + back * 2 : i), y + (horiz ? i : curve + back * 2), 1, 1);
      }
    } else {
      ctx.fillStyle = '#c8c8d4';
      const horiz = Math.abs(this.vx) > Math.abs(this.vy);
      ctx.fillRect(x - (horiz ? 3 : 0), y - (horiz ? 0 : 3), horiz ? 6 : 1, horiz ? 1 : 6);
      ctx.fillStyle = '#5a3a2a';
      ctx.fillRect(x - Math.sign(this.vx) * 3, y - Math.sign(this.vy) * 3, 1, 1);
    }
  }
}
