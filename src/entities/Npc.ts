import { TILE } from '../config';
import type { Behavior, Condition, Look } from '../data/types';
import type { PlayScene } from '../scenes/PlayScene';
import { Actor, overlaps } from './Entity';
import { Projectile } from './Projectile';

export interface NpcOptions {
  id?: string;
  name: string;
  faction: string;
  look: Look;
  x: number;
  y: number;
  hp?: number;
  damage?: number;
  speed?: number;
  behavior: Behavior;
  ranged?: boolean;
  dialogue?: string;
  hostileWhen?: Condition;
  /** Named NPCs persist (death is permanent); procedural ones respawn. */
  named?: boolean;
  chunkKey?: string;
  loot?: { item: string; count?: number; when?: Condition }[];
  ryo?: [number, number];
  yields?: boolean;
  yieldDialogue?: string;
  xp?: number;
}

type AiState = 'idle' | 'wander' | 'combat' | 'flee' | 'return';

/**
 * Data-driven NPC with a small state machine. Hostility is never hard-coded:
 * it's derived each tick from world state (faction rep, personal grudges,
 * hostileWhen conditions), so player choices instantly change who fights you.
 */
export class Npc extends Actor {
  readonly opts: NpcOptions;
  readonly homeX: number;
  readonly homeY: number;
  aggro = false; // personal grudge for this session
  provokedByPlayer = false; // the player attacked first: killing it is murder
  yielded = false; // surrendered: waits for the player to decide its fate
  xpAwarded = false;
  executed = false; // killed after surrendering
  leaving = 0; // >0: spared, running off before despawning
  fleeT = 0;
  state: AiState = 'idle';
  target: Actor | null = null;
  private thinkT = Math.random() * 2;
  private wdx = 0;
  private wdy = 0;
  windupT = 0;

  constructor(o: NpcOptions) {
    super(o.id, o.name, 'world', o.faction, o.look, o.hp ?? 40);
    this.opts = o;
    this.x = this.homeX = o.x;
    this.y = this.homeY = o.y;
    this.speed = o.speed ?? 45;
  }

  get behavior(): Behavior {
    return this.opts.behavior;
  }

  /** Can talk: has a dialogue, or has surrendered. */
  get talkable(): boolean {
    return !!this.opts.dialogue || this.yielded;
  }

  get currentDialogue(): string | undefined {
    return this.yielded ? (this.opts.yieldDialogue ?? 'surrender') : this.opts.dialogue;
  }

  takeDamage(amount: number, from: Actor | null, g: PlayScene): void {
    if (this.dead || this.invulnT > 0) return;
    const threshold = this.maxHp * 0.2;
    if (this.opts.yields && !this.yielded && from?.side === 'player' && this.hp - amount <= threshold && g.isHostile(this)) {
      super.takeDamage(Math.max(0, this.hp - Math.max(1, threshold)), from, g);
      this.surrender(g);
      return;
    }
    super.takeDamage(amount, from, g);
  }

  surrender(g: PlayScene): void {
    this.yielded = true;
    this.windupT = 0;
    this.target = null;
    this.kx = this.ky = 0;
    g.bus.emit('npc.yielded', { id: this.id, victim: this });
  }

  /** Spared: named NPCs get back up; random encounters run off. */
  release(g: PlayScene): void {
    this.yielded = false;
    this.aggro = false;
    this.provokedByPlayer = false;
    delete g.state.hostileNpcs[this.id];
    delete g.state.flags[`yielded:${this.id}`];
    if (this.opts.named) this.hp = Math.max(this.hp, this.maxHp * 0.5);
    else this.leaving = 2.5;
  }

  update(dt: number, g: PlayScene): void {
    this.tickTimers(dt, g.world);
    this.fleeT = Math.max(0, this.fleeT - dt);
    this.moving = false;
    if (this.yielded) return;
    if (this.leaving > 0) {
      this.leaving -= dt;
      this.flee(dt, g);
      if (this.leaving <= 0) {
        g.particles.smoke(this.x, this.y - 6, 8);
        this.removed = true;
      }
      return;
    }
    const hostile = g.isHostile(this);

    if (this.behavior === 'civilian') {
      if (hostile || this.fleeT > 0) return this.flee(dt, g);
    } else if (hostile) {
      if (!this.target || this.target.dead || this.target.removed || this.distTo(this.target) > 220) {
        this.target = g.nearestPlayerSide(this, 130);
      }
      if (this.target && Math.hypot(this.x - this.homeX, this.y - this.homeY) < TILE * 18) {
        this.state = 'combat';
        return this.combat(dt, g, this.target);
      }
      this.target = null;
    }
    this.windupT = 0;
    if (this.behavior === 'wander' || this.behavior === 'civilian') this.wander(dt, g);
    else this.holdPost(dt, g);
  }

  private walk(dx: number, dy: number, dt: number, g: PlayScene, speedMul = 1): boolean {
    const d = Math.hypot(dx, dy);
    if (d < 0.5) return true;
    const sp = this.speed * speedMul * dt;
    const ok = this.moveBy((dx / d) * sp, (dy / d) * sp, g.world);
    this.faceToward(this.x + dx, this.y + dy);
    this.moving = true;
    return ok;
  }

  private combat(dt: number, g: PlayScene, t: Actor): void {
    const d = this.distTo(t);
    if (this.windupT > 0) {
      this.windupT -= dt;
      this.faceToward(t.x, t.y);
      if (this.windupT <= 0) this.strike(g, t);
      return;
    }
    const dmgRange = this.opts.ranged ? 120 : 18;
    if (this.opts.ranged) {
      if (d < 48) this.walk(this.x - t.x, this.y - t.y, dt, g, 0.9);
      else if (d > 90) this.walk(t.x - this.x, t.y - this.y, dt, g);
      else this.faceToward(t.x, t.y);
    } else if (d > 13) {
      if (!this.walk(t.x - this.x, t.y - this.y, dt, g, 1.15)) this.walk(t.y - this.y, this.x - t.x, dt, g);
    }
    if (d < dmgRange && this.attackCd <= 0) this.windupT = this.opts.ranged ? 0.4 : 0.3; // telegraph
  }

  private strike(g: PlayScene, t: Actor): void {
    this.attackCd = this.opts.ranged ? 1.5 : 0.9;
    const dmg = this.opts.damage ?? 8;
    if (this.opts.ranged && this.distTo(t) > 24) {
      const dx = t.x - this.x;
      const dy = t.y - 6 - (this.y - 6);
      const d = Math.hypot(dx, dy) || 1;
      g.addEntity(new Projectile(this, 'kunai', this.x, this.y - 6, (dx / d) * 170, (dy / d) * 170, dmg));
    } else {
      this.swingT = 0.15;
      if (overlaps(this.frontBox(16), t.body)) t.takeDamage(dmg, this, g);
    }
  }

  private flee(dt: number, g: PlayScene): void {
    const p = g.player;
    if (this.distTo(p) < 120 || this.leaving > 0) {
      if (!this.walk(this.x - p.x, this.y - p.y, dt, g, 1.3)) this.walk(p.y - this.y, this.x - p.x, dt, g, 1.3);
    }
  }

  private wander(dt: number, g: PlayScene): void {
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 1 + Math.random() * 2.5;
      const far = Math.hypot(this.x - this.homeX, this.y - this.homeY) > TILE * 5;
      if (far) {
        this.wdx = this.homeX - this.x;
        this.wdy = this.homeY - this.y;
      } else if (Math.random() < 0.45) {
        this.wdx = this.wdy = 0;
      } else {
        const a = Math.random() * Math.PI * 2;
        this.wdx = Math.cos(a);
        this.wdy = Math.sin(a);
      }
    }
    if (this.distTo(g.player) < 28 && !g.isHostile(this)) {
      this.faceToward(g.player.x, g.player.y);
      return;
    }
    if ((this.wdx || this.wdy) && !this.walk(this.wdx, this.wdy, dt, g, 0.5)) this.thinkT = 0;
  }

  private holdPost(dt: number, g: PlayScene): void {
    const dx = this.homeX - this.x;
    const dy = this.homeY - this.y;
    if (Math.hypot(dx, dy) > 4) {
      this.walk(dx, dy, dt, g, 0.8);
    } else if (this.distTo(g.player) < 40) {
      this.faceToward(g.player.x, g.player.y);
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: PlayScene): void {
    const sx = Math.round(this.x - camX);
    if (this.yielded) {
      // Kneeling: sprite pressed down, white flag above.
      this.facing = 'down';
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx - 8, Math.round(this.y - 13 - camY), 16, 14);
      ctx.clip();
      ctx.translate(0, 3);
      this.drawActor(ctx, camX, camY);
      ctx.restore();
      const fy = Math.round(this.y - 22 - camY);
      ctx.fillStyle = '#5a3a2a';
      ctx.fillRect(sx + 5, fy, 1, 9);
      ctx.fillStyle = '#f4f4f4';
      ctx.fillRect(sx + 6, fy, 4, 3);
      return;
    }
    this.drawActor(ctx, camX, camY);
    const sy = Math.round(this.y - 18 - camY);
    if (this.windupT > 0) {
      ctx.fillStyle = '#ff4a3a';
      ctx.fillRect(sx, sy - 6, 1, 3);
      ctx.fillRect(sx, sy - 2, 1, 1);
    }
    if (this.hp < this.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(sx - 7, sy, 14, 2);
      ctx.fillStyle = g.isHostile(this) ? '#e84a3a' : '#e8c83a';
      ctx.fillRect(sx - 7, sy, Math.ceil((14 * this.hp) / this.maxHp), 2);
    }
  }
}
