import { TILE } from '../config';
import type { Look } from '../data/types';
import { buildCharacter, type Dir, type SpriteSheet } from '../render/CharacterArt';
import type { PlayScene } from '../scenes/PlayScene';
import type { World } from '../world/World';

let nextId = 1;

export abstract class Entity {
  readonly id: string;
  x = 0;
  y = 0; // feet position
  removed = false;

  constructor(id?: string) {
    this.id = id ?? `e${nextId++}`;
  }

  abstract update(dt: number, g: PlayScene): void;
  abstract draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: PlayScene): void;
}

/** Which side of a fight an actor is on: the player (and clones) vs. everyone else. */
export type Side = 'player' | 'world';

export const DIRS: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Anything that walks, fights and can die. */
export abstract class Actor extends Entity {
  w = 10;
  h = 6;
  hp: number;
  maxHp: number;
  speed = 60;
  facing: Dir = 'down';
  sprite: SpriteSheet;
  moving = false;
  animT = 0;
  hurtT = 0;
  invulnT = 0;
  kx = 0;
  ky = 0;
  attackCd = 0;
  swingT = 0;
  lastHurt = 99;
  dead = false;
  waterBlocks = true;

  constructor(
    id: string | undefined,
    public name: string,
    public side: Side,
    public faction: string,
    look: Look,
    hp: number,
  ) {
    super(id);
    this.hp = hp;
    this.maxHp = hp;
    this.sprite = buildCharacter(look);
  }

  get dirVec(): [number, number] {
    return DIRS[this.facing];
  }

  get body(): Box {
    return { x: this.x - 6, y: this.y - 14, w: 12, h: 14 };
  }

  /** Area in front of the actor used for melee and interaction. */
  frontBox(reach: number): Box {
    const [fx, fy] = this.dirVec;
    const cx = this.x + fx * (reach / 2 + 4);
    const cy = this.y - 6 + fy * (reach / 2 + 4);
    return { x: cx - reach / 2, y: cy - reach / 2, w: reach, h: reach };
  }

  distTo(o: { x: number; y: number }): number {
    return Math.hypot(o.x - this.x, o.y - this.y);
  }

  faceToward(tx: number, ty: number): void {
    const dx = tx - this.x;
    const dy = ty - this.y;
    if (Math.abs(dx) > Math.abs(dy)) this.facing = dx < 0 ? 'left' : 'right';
    else this.facing = dy < 0 ? 'up' : 'down';
  }

  collides(world: World, nx: number, ny: number): boolean {
    const l = Math.floor((nx - this.w / 2) / TILE);
    const r = Math.floor((nx + this.w / 2 - 0.001) / TILE);
    const t = Math.floor((ny - this.h) / TILE);
    const b = Math.floor((ny - 0.001) / TILE);
    for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (world.blocks(tx, ty, this.waterBlocks)) return true;
    return false;
  }

  /** Axis-separated movement with corner sliding. Returns false if blocked. */
  moveBy(dx: number, dy: number, world: World): boolean {
    let ok = true;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
    for (let s = 0; s < steps; s++) {
      ok = this.step(dx / steps, 0, world) && ok;
      ok = this.step(0, dy / steps, world) && ok;
    }
    return ok;
  }

  private step(dx: number, dy: number, world: World): boolean {
    if (!dx && !dy) return true;
    if (!this.collides(world, this.x + dx, this.y + dy)) {
      this.x += dx;
      this.y += dy;
      return true;
    }
    // Corner correction: slide around edges of obstacles we only clip slightly.
    const amt = Math.abs(dx || dy);
    for (let k = 1; k <= 6; k++) {
      for (const n of [k, -k]) {
        const ox = dx ? 0 : n;
        const oy = dx ? n : 0;
        if (!this.collides(world, this.x + dx + ox, this.y + dy + oy) && !this.collides(world, this.x + ox, this.y + oy)) {
          this.x += Math.sign(ox) * Math.min(amt, Math.abs(ox));
          this.y += Math.sign(oy) * Math.min(amt, Math.abs(oy));
          return false;
        }
      }
    }
    return false;
  }

  tickTimers(dt: number, world: World): void {
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.swingT = Math.max(0, this.swingT - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.invulnT = Math.max(0, this.invulnT - dt);
    this.lastHurt += dt;
    if (this.kx || this.ky) {
      this.moveBy(this.kx * dt, this.ky * dt, world);
      this.kx *= Math.pow(0.0005, dt);
      this.ky *= Math.pow(0.0005, dt);
      if (Math.abs(this.kx) + Math.abs(this.ky) < 5) this.kx = this.ky = 0;
    }
    if (this.moving) this.animT += dt;
    else this.animT = 0;
  }

  takeDamage(amount: number, from: Actor | null, g: PlayScene): void {
    if (this.dead || this.invulnT > 0) return;
    this.hp -= amount;
    this.hurtT = 0.25;
    this.invulnT = 0.25;
    this.lastHurt = 0;
    if (from) {
      const d = Math.max(1, this.distTo(from));
      this.kx = ((this.x - from.x) / d) * 160;
      this.ky = ((this.y - from.y) / d) * 160;
    }
    g.particles.burst(this.x, this.y - 8, '#ffffff', 5);
    g.bus.emit('actor.damaged', { victim: this, attacker: from, amount });
    if (this.hp <= 0) this.die(from, g);
  }

  die(killer: Actor | null, g: PlayScene): void {
    if (this.dead) return;
    this.dead = true;
    this.hp = 0;
    this.removed = true;
    g.particles.smoke(this.x, this.y - 6, 8);
    g.bus.emit('actor.killed', { victim: this, attacker: killer });
  }

  drawActor(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    const sx = Math.round(this.x - 8 - camX);
    const sy = Math.round(this.y - 15 - camY);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(sx + 4, sy + 14, 8, 2);
    ctx.fillRect(sx + 3, sy + 15, 10, 1);
    if (this.hurtT > 0 && Math.floor(this.hurtT * 30) % 2 === 0) return;
    const frame = this.moving ? 1 + (Math.floor(this.animT * 8) % 2) : 0;
    ctx.drawImage(this.sprite[this.facing][frame], sx, sy);
    if (this.swingT > 0) {
      const b = this.frontBox(12);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      const [fx, fy] = this.dirVec;
      for (let i = -4; i <= 4; i++) {
        const px = b.x + b.w / 2 + (fy ? i : fx * 3) - camX;
        const py = b.y + b.h / 2 + (fx ? i : fy * 3) - camY;
        ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
      }
    }
  }
}
