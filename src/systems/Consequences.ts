import { WITNESS_RANGE } from '../config';
import type { Actor } from '../entities/Entity';
import { Npc } from '../entities/Npc';
import type { PlayScene } from '../scenes/PlayScene';
import { apply, evaluate } from './Logic';

/**
 * Systemic consequences: nothing in the world is "essential" or invulnerable.
 * Hurting, killing or burning things is always allowed, and the world reacts:
 * witnesses report crimes to their faction, grudges persist, karma shifts,
 * and quests that watch world state adapt to whatever happened.
 */
export class Consequences {
  private cooldown = new Map<string, number>();

  constructor(private g: PlayScene) {
    const bus = g.bus;
    bus.on('actor.damaged', (e) => this.onDamaged(e.victim as Actor, e.attacker as Actor | null));
    bus.on('actor.killed', (e) => this.onKilled(e.victim as Actor, e.attacker as Actor | null));
    bus.on('tile.burned', (e) => this.onBurned(e.tx as number, e.ty as number, e.bySide as string));
  }

  update(dt: number): void {
    for (const [k, v] of this.cooldown) {
      if (v - dt <= 0) this.cooldown.delete(k);
      else this.cooldown.set(k, v - dt);
    }
  }

  private onDamaged(victim: Actor, attacker: Actor | null): void {
    if (!(victim instanceof Npc) || attacker?.side !== 'player') return;
    const innocent = !this.g.isHostile(victim);
    victim.aggro = true;
    if (innocent) {
      victim.provokedByPlayer = true;
      victim.fleeT = 8;
      if (victim.opts.named) this.g.state.hostileNpcs[victim.id] = true;
      this.crime('assault', victim.faction, victim, 8, victim.id);
    }
  }

  private onKilled(victim: Actor, attacker: Actor | null): void {
    const g = this.g;
    if (victim === g.player) return g.onPlayerDefeated();
    if (!(victim instanceof Npc)) return;
    if (victim.opts.named) {
      g.state.dead[victim.id] = true;
      g.bus.emit('npc.killed', { id: victim.id, faction: victim.faction });
    } else g.director.markKilled(victim.id);

    if (attacker?.side !== 'player') return;
    // Loot goes straight to the pack.
    const [lo, hi] = victim.opts.ryo ?? [0, 0];
    const ryo = lo + Math.floor(Math.random() * (hi - lo + 1));
    if (ryo > 0) g.applyEffect({ give: 'ryo', count: ryo });
    for (const l of victim.opts.loot ?? []) {
      if (evaluate(l.when, g.logicCtx)) g.applyEffect({ give: l.item, count: l.count ?? 1 });
    }
    if (victim.provokedByPlayer) {
      apply({ karma: -15 }, g.logicCtx);
      this.crime('murder', victim.faction, victim, 25, `${victim.id}:murder`);
    } else if (victim.faction === 'bandits') {
      apply({ karma: 1 }, g.logicCtx);
    }
  }

  private onBurned(tx: number, ty: number, bySide: string): void {
    if (bySide !== 'player') return;
    const lm = this.g.world.landmarkAt(tx, ty);
    if (lm?.def.faction) this.crime('arson', lm.def.faction, { x: tx * 16 + 8, y: ty * 16 + 8 }, 3, `arson:${lm.id}`);
  }

  /** A crime only costs reputation if someone from the faction saw it. */
  private crime(kind: string, faction: string, at: { x: number; y: number }, penalty: number, key: string): void {
    const g = this.g;
    if (!(faction in g.state.rep) || this.cooldown.has(key)) return;
    const witnesses = g.actors.filter(
      (a): a is Npc => a instanceof Npc && !a.dead && a.faction === faction && Math.hypot(a.x - at.x, a.y - at.y) < WITNESS_RANGE,
    );
    if (witnesses.length === 0) {
      if (kind === 'murder') g.bus.emit('notify', { text: 'No one saw that...', color: '#b0a0c0' });
      return;
    }
    this.cooldown.set(key, 3);
    apply({ addRep: faction, value: -penalty }, g.logicCtx);
    for (const w of witnesses) {
      if (w.behavior === 'guard') w.aggro = true;
      else w.fleeT = 8;
    }
    g.bus.emit('crime.witnessed', { kind, faction, witnesses: witnesses.length });
    g.bus.emit('notify', { text: `${kind.toUpperCase()} witnessed!`, color: '#ff7a6a' });
  }
}
