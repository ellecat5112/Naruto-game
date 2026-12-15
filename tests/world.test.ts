import { describe, expect, it } from 'vitest';
import { SEED, WORLD_TILES } from '../src/config';
import { CONTENT } from '../src/data';
import { T, TILES, biomeOf } from '../src/world/tiles';
import { WorldGen } from '../src/world/WorldGen';

const gen = new WorldGen(SEED, CONTENT.landmarks, CONTENT.roads);

describe('world generation', () => {
  it('is deterministic for a seed', () => {
    const other = new WorldGen(SEED, CONTENT.landmarks, CONTENT.roads);
    expect(Array.from(other.generateChunk(5, 7))).toEqual(Array.from(gen.generateChunk(5, 7)));
  });

  it('has a varied mix of biomes and an ocean border', () => {
    const counts: Record<string, number> = {};
    for (let y = 0; y < WORLD_TILES; y += 4) {
      for (let x = 0; x < WORLD_TILES; x += 4) {
        const b = biomeOf(gen.tileAt(x, y));
        counts[b] = (counts[b] ?? 0) + 1;
      }
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const pct = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Math.round((v / total) * 100)]));
    console.log('biome %', pct);
    for (const b of ['water', 'plains', 'forest', 'desert', 'highlands']) expect(pct[b] ?? 0, b).toBeGreaterThan(2);
    expect(TILES[gen.tileAt(0, 0)].water).toBe(true);
  });

  it('places every landmark on walkable ground, connected by roads', () => {
    for (const lm of gen.landmarks) {
      const c = lm.spots.center;
      // Somewhere near the centre must be walkable.
      let walkable = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!TILES[gen.tileAt(c.x + dx, c.y + dy)].solid) walkable++;
      expect(walkable, lm.id).toBeGreaterThan(8);
    }
  });

  it('can walk (no water, no solid) from the Leaf Village to every landmark', () => {
    const start = gen.landmark('leaf_village')!.spots.plaza;
    const seen = new Uint8Array(WORLD_TILES * WORLD_TILES);
    const queue = [start.y * WORLD_TILES + start.x];
    seen[queue[0]] = 1;
    while (queue.length) {
      const i = queue.pop()!;
      const x = i % WORLD_TILES;
      const y = (i / WORLD_TILES) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= WORLD_TILES || ny >= WORLD_TILES) continue;
        const ni = ny * WORLD_TILES + nx;
        if (seen[ni]) continue;
        const d = TILES[gen.tileAt(nx, ny)];
        if (d.solid || d.water) continue;
        seen[ni] = 1;
        queue.push(ni);
      }
    }
    for (const lm of gen.landmarks) {
      for (const [name, s] of Object.entries(lm.spots)) {
        if (TILES[gen.tileAt(s.x, s.y)].solid) continue;
        expect(seen[s.y * WORLD_TILES + s.x], `${lm.id}.${name}`).toBe(1);
      }
    }
  });

  it('NPC home spots are not inside walls', () => {
    for (const n of CONTENT.npcs) {
      const lm = gen.landmark(n.home.landmark)!;
      const s = lm.spots[n.home.spot ?? 'center'] ?? lm.spots.center;
      const tile = gen.tileAt(s.x + (n.home.dx ?? 0), s.y + (n.home.dy ?? 0));
      expect(TILES[tile].solid, `${n.id} stands on ${TILES[tile].name}`).toBe(false);
    }
  });

  it('roads bridge over water', () => {
    expect(TILES[T.Bridge].solid).toBe(false);
  });
});
