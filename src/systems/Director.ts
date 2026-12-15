import { CHUNK, TILE, WORLD_TILES } from '../config';
import { Rng, hash2 } from '../engine/rng';
import type { NpcDef, SpawnRule } from '../data/types';
import { Npc } from '../entities/Npc';
import type { PlayScene } from '../scenes/PlayScene';
import { biomeOf, type Biome } from '../world/tiles';
import { evaluate } from './Logic';

const CHUNK_PX = CHUNK * TILE;

/**
 * Keeps the world populated around the player:
 *  - named NPCs exist only while their spawn conditions hold and they're alive
 *    (so effects like `remove` or night-only spawns just work), and
 *  - random encounters are rolled deterministically per chunk per day.
 */
export class Director {
  readonly named = new Map<string, Npc>();
  private populated = new Set<string>();
  private killed = new Set<string>();
  private timer = 0;

  constructor(private g: PlayScene) {}

  markKilled(id: string): void {
    this.killed.add(id);
  }

  update(dt: number): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.5;
    this.updateNamed();
    this.updateProcedural();
  }

  /** Force a full refresh (after loading or respawning). */
  reset(): void {
    for (const e of this.g.entities) if (e instanceof Npc) e.removed = true;
    this.named.clear();
    this.populated.clear();
    this.timer = 0;
  }

  homeOf(def: NpcDef): { x: number; y: number } {
    const lm = this.g.world.gen.landmark(def.home.landmark);
    if (!lm) throw new Error(`NPC ${def.id} has unknown landmark ${def.home.landmark}`);
    const spot = lm.spots[def.home.spot ?? 'center'] ?? lm.spots.center;
    return { x: (spot.x + (def.home.dx ?? 0) + 0.5) * TILE, y: (spot.y + (def.home.dy ?? 0) + 1) * TILE - 1 };
  }

  private updateNamed(): void {
    const { state } = this.g;
    const p = this.g.player;
    for (const def of this.g.content.npcs) {
      const existing = this.named.get(def.id);
      if (existing?.removed) this.named.delete(def.id);
      const should = !state.dead[def.id] && !state.removed[def.id] && evaluate(def.spawnWhen, this.g.logicCtx);
      const home = this.homeOf(def);
      const near = Math.hypot(home.x - p.x, home.y - p.y) < CHUNK_PX * 1.5;
      if (should && near && !this.named.has(def.id)) {
        const npc = new Npc({
          id: def.id, name: def.name, faction: def.faction, look: def.look, x: home.x, y: home.y,
          hp: def.hp, damage: def.damage, speed: def.speed, behavior: def.behavior, ranged: def.ranged,
          dialogue: def.dialogue, hostileWhen: def.hostileWhen, named: true, loot: def.loot, ryo: def.ryo,
          yields: def.yields, yieldDialogue: def.yieldDialogue, xp: def.xp,
        });
        this.named.set(def.id, npc);
        this.g.addEntity(npc);
      } else if (existing && !existing.removed && (!should || (!near && existing.state !== 'combat'))) {
        if (!should) this.g.particles.smoke(existing.x, existing.y - 6, 10);
        existing.removed = true;
        this.named.delete(def.id);
      }
    }
  }

  private updateProcedural(): void {
    const p = this.g.player;
    const pcx = Math.floor(p.x / CHUNK_PX);
    const pcy = Math.floor(p.y / CHUNK_PX);
    // Despawn far-away encounters; their chunk will re-roll identically on return.
    for (const e of this.g.entities) {
      if (!(e instanceof Npc) || e.opts.named || !e.opts.chunkKey) continue;
      const [cx, cy] = e.opts.chunkKey.split(',').map(Number);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cy - pcy)) > 2) {
        e.removed = true;
        this.populated.delete(e.opts.chunkKey);
      }
    }
    for (let cy = pcy - 1; cy <= pcy + 1; cy++) {
      for (let cx = pcx - 1; cx <= pcx + 1; cx++) {
        const key = `${cx},${cy},${this.g.state.day}`;
        if (this.populated.has(key)) continue;
        this.populated.add(key);
        this.rollChunk(cx, cy);
      }
    }
  }

  private chunkBiome(cx: number, cy: number): Biome {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 16; i++) {
      const tx = cx * CHUNK + 2 + (i % 4) * 8;
      const ty = cy * CHUNK + 2 + Math.floor(i / 4) * 8;
      const b = biomeOf(this.g.world.get(tx, ty));
      counts[b] = (counts[b] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] as Biome;
  }

  private rollChunk(cx: number, cy: number): void {
    const { world, state } = this.g;
    if (cx < 0 || cy < 0 || cx * CHUNK >= WORLD_TILES || cy * CHUNK >= WORLD_TILES) return;
    const ccx = (cx + 0.5) * CHUNK;
    const ccy = (cy + 0.5) * CHUNK;
    for (const lm of world.gen.landmarks) {
      const d = Math.hypot(lm.def.x - ccx, lm.def.y - ccy);
      if ((lm.def.safe || lm.def.style === 'camp') && d < lm.def.radius + 26) return;
    }
    const rng = new Rng(Math.floor(hash2(cx, cy, state.day * 7919 + world.gen.seed) * 2 ** 31));
    const biome = this.chunkBiome(cx, cy);
    const distCenter = Math.hypot(ccx - WORLD_TILES / 2, ccy - WORLD_TILES / 2);
    for (const rule of this.g.content.spawnRules) {
      if (!rule.biomes.includes(biome as never)) continue;
      if (rule.minDistFromCenter && distCenter < rule.minDistFromCenter) continue;
      if (!rng.chance(rule.chance)) continue;
      this.spawnGroup(rule, cx, cy, rng);
      return; // one encounter per chunk
    }
  }

  private spawnGroup(rule: SpawnRule, cx: number, cy: number, rng: Rng): void {
    const { world, player } = this.g;
    for (let attempt = 0; attempt < 25; attempt++) {
      const tx = cx * CHUNK + rng.int(2, CHUNK - 3);
      const ty = cy * CHUNK + rng.int(2, CHUNK - 3);
      if (world.blocks(tx, ty, true) || world.landmarkAt(tx, ty)) continue;
      const x = (tx + 0.5) * TILE;
      const y = (ty + 1) * TILE - 1;
      if (Math.hypot(x - player.x, y - player.y) < TILE * 9) continue;
      const n = rng.int(rule.group[0], rule.group[1]);
      for (let i = 0; i < n; i++) {
        const id = `p:${cx},${cy},${this.g.state.day}:${rule.id}:${i}`;
        if (this.killed.has(id)) continue;
        const ox = (i % 2) * 14 - 7 * (n > 1 ? 1 : 0);
        const oy = Math.floor(i / 2) * 12;
        const npc = new Npc({
          id, name: rule.name, faction: rule.faction, look: rule.look, x: x + ox, y: y + oy,
          hp: rule.hp, damage: rule.damage, speed: rule.speed, ranged: rule.ranged, behavior: 'wander',
          hostileWhen: rule.hostileWhen, chunkKey: `${cx},${cy},${this.g.state.day}`, ryo: rule.ryo,
          yields: rule.yields, xp: rule.xp,
        });
        if (npc.collides(world, npc.x, npc.y)) {
          npc.x = x;
          npc.y = y;
        }
        this.g.addEntity(npc);
      }
      return;
    }
  }
}
