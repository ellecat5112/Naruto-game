import type { Look } from '../data/types';
import type { Dir } from '../render/CharacterArt';
import type { PlayScene } from '../scenes/PlayScene';
import { Actor, overlaps } from './Entity';

/** Shadow clone: fights hostile NPCs for a few seconds, and draws their aggro. */
export class Clone extends Actor {
  life = 9;
  constructor(look: Look, x: number, y: number, facing: Dir) {
    super(undefined, 'Clone', 'player', 'leaf', look, 30);
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.speed = 80;
    this.waterBlocks = false;
  }

  update(dt: number, g: PlayScene): void {
    this.tickTimers(dt, g.world);
    this.life -= dt;
    if (this.life <= 0) {
      this.removed = true;
      g.particles.smoke(this.x, this.y - 6, 10);
      return;
    }
    let target: Actor | null = null;
    let best = 150;
    for (const a of g.actors) {
      if (a.side === 'player' || a.dead || !g.isHostile(a)) continue;
      const d = this.distTo(a);
      if (d < best) {
        best = d;
        target = a;
      }
    }
    const goal = target ?? g.player;
    const d = this.distTo(goal);
    this.moving = false;
    if (d > (target ? 12 : 24)) {
      this.moveBy(((goal.x - this.x) / d) * this.speed * dt, ((goal.y - this.y) / d) * this.speed * dt, g.world);
      this.faceToward(goal.x, goal.y);
      this.moving = true;
    }
    if (target && d < 18 && this.attackCd <= 0) {
      this.faceToward(target.x, target.y);
      this.attackCd = 0.45;
      this.swingT = 0.15;
      if (overlaps(this.frontBox(14), target.body)) target.takeDamage(8, this, g);
    }
  }

  die(_killer: Actor | null, g: PlayScene): void {
    this.dead = true;
    this.removed = true;
    g.particles.smoke(this.x, this.y - 6, 10);
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    ctx.globalAlpha = 0.85;
    this.drawActor(ctx, camX, camY);
    ctx.globalAlpha = 1;
  }
}
