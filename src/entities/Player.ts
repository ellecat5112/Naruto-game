import type { Look } from '../data/types';
import type { PlayScene } from '../scenes/PlayScene';
import { Actor, overlaps } from './Entity';
import { Clone } from './Clone';
import { Projectile } from './Projectile';
import { TILE } from '../config';
import { derive, type DerivedStats } from '../systems/Progression';

export class Player extends Actor {
  chakra = 100;
  maxChakra = 100;
  selected = 0;
  jutsuCd = 0;
  dashT = 0;
  private dashVx = 0;
  private dashVy = 0;
  private sinkWarn = 0;
  stats!: DerivedStats;

  constructor(readonly look: Look) {
    super('player', 'You', 'player', 'leaf', look, 100);
    this.speed = 72;
    this.waterBlocks = false; // shinobi can walk on water... while chakra lasts
  }

  update(dt: number, g: PlayScene): void {
    const inp = g.game.input;
    const world = g.world;
    this.tickTimers(dt, world);
    this.jutsuCd = Math.max(0, this.jutsuCd - dt);
    this.sinkWarn = Math.max(0, this.sinkWarn - dt);
    this.applyStats(g);

    // --- Movement ---
    let mx = (inp.isHeld('right') ? 1 : 0) - (inp.isHeld('left') ? 1 : 0);
    let my = (inp.isHeld('down') ? 1 : 0) - (inp.isHeld('up') ? 1 : 0);
    this.moving = false;
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.moveBy(this.dashVx * dt, this.dashVy * dt, world);
    } else if (mx || my) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      const speed = this.speed * (inp.isHeld('run') ? 1.6 : 1);
      this.moveBy(mx * speed * dt, my * speed * dt, world);
      if (Math.abs(mx) > Math.abs(my)) this.facing = mx < 0 ? 'left' : 'right';
      else this.facing = my < 0 ? 'up' : 'down';
      this.moving = true;
    }

    // --- Chakra: regenerates on land, drains while water-walking ---
    const ground = world.defAtPx(this.x, this.y - 2);
    if (ground.water) {
      this.chakra -= (ground.deep ? 14 : 8) * dt;
      if (this.chakra <= 0) {
        this.chakra = 0;
        this.hp -= 12 * dt;
        this.lastHurt = 0;
        if (this.sinkWarn <= 0) {
          g.bus.emit('notify', { text: 'Out of chakra! You are sinking!', color: '#ff7a6a' });
          this.sinkWarn = 3;
        }
        if (this.hp <= 0) this.die(null, g);
      }
    } else {
      this.chakra = Math.min(this.maxChakra, this.chakra + this.stats.chakraRegen * dt);
    }
    if (this.lastHurt > 6) this.hp = Math.min(this.maxHp, this.hp + 1.5 * dt);

    // --- Actions ---
    if (inp.pressed('attack') && this.attackCd <= 0) this.melee(g);
    if (inp.pressed('jutsu')) this.cast(g);
    if (inp.pressed('cycle') && g.state.jutsu.length) {
      this.selected = (this.selected + 1) % g.state.jutsu.length;
      g.bus.emit('notify', { text: `Jutsu: ${g.content.jutsu[g.state.jutsu[this.selected]].name}` });
    }
    if (inp.pressed('interact')) g.tryInteract();
    if (inp.pressed('item')) this.useMedPack(g);
    if (inp.pressed('read')) {
      if (g.state.itemCount('forbidden_scroll') > 0) g.startDialogue('scroll_read');
      else g.bus.emit('notify', { text: 'Nothing to read.' });
    }
  }

  /** Recompute derived numbers from the stat sheet (cheap; done every tick). */
  applyStats(g: PlayScene): void {
    this.stats = derive(g.state);
    this.maxHp = this.stats.maxHp;
    this.maxChakra = this.stats.maxChakra;
    this.speed = this.stats.speed;
    this.hp = Math.min(this.hp, this.maxHp);
    this.chakra = Math.min(this.chakra, this.maxChakra);
  }

  private melee(g: PlayScene): void {
    this.attackCd = this.stats.attackCooldown;
    this.swingT = 0.15;
    const box = this.frontBox(14);
    for (const a of g.actors) {
      if (a !== this && !a.dead && a.side !== 'player' && overlaps(box, a.body)) a.takeDamage(this.stats.meleeDamage, this, g);
    }
    // Slash through tall grass: sometimes there's something hidden in it.
    const tx = Math.floor((box.x + box.w / 2) / TILE);
    const ty = Math.floor((box.y + box.h / 2) / TILE);
    const def = g.world.def(tx, ty);
    if (def.cuttable !== undefined) {
      g.world.set(tx, ty, def.cuttable);
      g.particles.burst(tx * TILE + 8, ty * TILE + 8, '#6cbf57', 8);
      g.bus.emit('tile.cut', { tx, ty });
      if (Math.random() < 0.08) g.applyEffect({ give: 'ryo', count: 1 + Math.floor(Math.random() * 10) });
    }
  }

  private cast(g: PlayScene): void {
    const id = g.state.jutsu[this.selected];
    if (!id) {
      g.bus.emit('notify', { text: 'You know no jutsu yet.' });
      return;
    }
    const def = g.content.jutsu[id];
    if (this.jutsuCd > 0) return;
    if (this.chakra < def.cost) {
      g.bus.emit('notify', { text: 'Not enough chakra!', color: '#7ab0ff' });
      return;
    }
    this.chakra -= def.cost;
    this.jutsuCd = def.cooldown;
    const [fx, fy] = this.dirVec;
    switch (id) {
      case 'fireball':
        g.addEntity(new Projectile(this, 'fireball', this.x + fx * 8, this.y - 7 + fy * 8, fx * 190, fy * 190, Math.round(30 * this.stats.jutsuPower)));
        break;
      case 'wind_blade': {
        const p = new Projectile(this, 'wind', this.x + fx * 8, this.y - 7 + fy * 8, fx * 260, fy * 260, Math.round(22 * this.stats.jutsuPower));
        p.life = 0.7;
        g.addEntity(p);
        break;
      }
      case 'healing_palm': {
        const amount = Math.round(35 * this.stats.jutsuPower);
        this.hp = Math.min(this.maxHp, this.hp + amount);
        for (let i = 0; i < 3; i++) g.particles.burst(this.x, this.y - 8 - i * 3, '#7aff8a', 6);
        break;
      }
      case 'substitution':
        g.particles.smoke(this.x, this.y - 6, 12);
        this.dashT = 0.16;
        this.dashVx = fx * 420;
        this.dashVy = fy * 420;
        this.invulnT = 0.45;
        break;
      case 'shadow_clone': {
        for (const side of [-1, 1]) {
          const cx = this.x + (fy ? side * 16 : fx * 8);
          const cy = this.y + (fx ? side * 16 : fy * 8);
          const c = new Clone(this.look, cx, cy, this.facing);
          if (c.collides(g.world, cx, cy)) {
            c.x = this.x;
            c.y = this.y;
          }
          g.particles.smoke(c.x, c.y - 6, 10);
          g.addEntity(c);
        }
        break;
      }
    }
    g.bus.emit('jutsu.cast', { id, x: this.x, y: this.y });
  }

  private useMedPack(g: PlayScene): void {
    if (g.state.itemCount('med_pack') <= 0) {
      g.bus.emit('notify', { text: 'No med packs.' });
      return;
    }
    if (this.hp >= this.maxHp) return;
    g.applyEffect({ take: 'med_pack' });
    this.hp = Math.min(this.maxHp, this.hp + 40);
    g.particles.burst(this.x, this.y - 8, '#7aff8a', 10);
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    this.drawActor(ctx, camX, camY);
  }
}
