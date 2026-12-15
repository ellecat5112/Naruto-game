import type { Look, NpcDef } from './types';

const leafGuard: Look = { skin: '#e8b88a', hair: '#3a2a1a', style: 'short', outfit: '#4f6b3a', trim: '#2f3f22', pants: '#2b3a5c', band: '#2b3a5c' };
const sandGuard: Look = { skin: '#c9905e', hair: '#5a3a20', style: 'short', outfit: '#d8c49a', trim: '#8a6a3a', pants: '#8a6a3a', band: '#8a6a3a' };

export const NPCS: NpcDef[] = [
  // --- Hidden Leaf ---
  {
    id: 'elder_hoshiro', name: 'Elder Hoshiro', faction: 'leaf', behavior: 'idle', dialogue: 'elder',
    home: { landmark: 'leaf_village', spot: 'center', dy: -2 }, hp: 60,
    look: { skin: '#e8c0a0', hair: '#d8d8e0', style: 'long', outfit: '#8a2a2a', trim: '#f0e0c0', pants: '#5a1a1a' },
  },
  {
    id: 'guard_tetsu', name: 'Guard Tetsu', faction: 'leaf', behavior: 'guard', dialogue: 'leaf_guard',
    home: { landmark: 'leaf_village', spot: 'gate_s', dx: -2 }, hp: 90, damage: 12, look: leafGuard,
  },
  {
    id: 'guard_mai', name: 'Guard Mai', faction: 'leaf', behavior: 'guard', dialogue: 'leaf_guard',
    home: { landmark: 'leaf_village', spot: 'gate_n', dx: 2 }, hp: 90, damage: 12,
    look: { ...leafGuard, hair: '#7a2a5a', style: 'bun' },
  },
  {
    id: 'shop_suzu', name: 'Suzu the Merchant', faction: 'leaf', behavior: 'idle', dialogue: 'shop',
    home: { landmark: 'leaf_village', spot: 'house0' }, hp: 40,
    look: { skin: '#f1c79b', hair: '#3a5aa8', style: 'bun', outfit: '#e8e0f0', trim: '#a84a6a', pants: '#5a4a6a' },
  },
  {
    id: 'kid_ren', name: 'Ren', faction: 'leaf', behavior: 'civilian', dialogue: 'kid',
    home: { landmark: 'leaf_village', spot: 'plaza', dx: 3 }, hp: 30,
    look: { skin: '#f1c79b', hair: '#2a2a2a', style: 'spiky', outfit: '#3a8ac8', trim: '#ffffff', pants: '#3a3a5a' },
  },
  {
    id: 'villager_aki', name: 'Aki', faction: 'leaf', behavior: 'civilian', dialogue: 'villager',
    home: { landmark: 'leaf_village', spot: 'house2' }, hp: 30,
    look: { skin: '#e8b88a', hair: '#8a4a2a', style: 'long', outfit: '#6aa86a', trim: '#2a5a2a', pants: '#5a4a3a' },
  },
  {
    id: 'villager_goro', name: 'Goro', faction: 'leaf', behavior: 'civilian', dialogue: 'villager',
    home: { landmark: 'leaf_village', spot: 'house4' }, hp: 30,
    look: { skin: '#d9a377', hair: '#555555', style: 'short', outfit: '#8a7a5a', trim: '#4a3a2a', pants: '#3a3a3a' },
  },
  {
    id: 'peddler', name: 'Masked Peddler', faction: 'rogue', behavior: 'idle', dialogue: 'peddler',
    home: { landmark: 'leaf_village', spot: 'gate_e', dy: 2 }, hp: 50,
    spawnWhen: { time: 'night' },
    look: { skin: '#e8c0a0', hair: '#222222', style: 'short', outfit: '#3a2a4a', trim: '#a88a3a', pants: '#2a2a2a', mask: '#e8e8e8' },
  },
  {
    id: 'proctor_rinko', name: 'Proctor Rinko', faction: 'leaf', behavior: 'guard', dialogue: 'proctor',
    home: { landmark: 'leaf_village', spot: 'gate_w', dx: 4 }, hp: 150, damage: 9, speed: 66,
    // A sparring partner: only fights during the exam duel, and yields instead of dying.
    hostileWhen: { quest: 'chunin_exam', stage: 'duel' }, yields: true, yieldDialogue: 'proctor', xp: 0,
    look: { skin: '#f1c79b', hair: '#4a2a6a', style: 'long', outfit: '#4f6b3a', trim: '#2f3f22', pants: '#2b3a5c', band: '#2b3a5c' },
  },
  // --- Forgotten Shrine ---
  {
    id: 'kazan', name: 'Kazan', faction: 'rogue', behavior: 'idle', dialogue: 'kazan',
    home: { landmark: 'old_shrine', spot: 'altar' }, hp: 140, damage: 14, speed: 62, ranged: true,
    look: { skin: '#e8c0a0', hair: '#9a2a2a', style: 'spiky', outfit: '#2e2e3e', trim: '#7a1e2a', pants: '#24242e', band: '#555566' },
    loot: [{ item: 'forbidden_scroll', when: { not: { flag: 'kazan_gave_scroll' } } }], ryo: [50, 80],
    yields: true, yieldDialogue: 'kazan',
  },
  // --- Tea House ---
  {
    id: 'tama', name: 'Old Man Tama', faction: 'leaf', behavior: 'idle', dialogue: 'tama',
    home: { landmark: 'tea_house', spot: 'counter' }, hp: 30,
    look: { skin: '#e8c0a0', hair: '#e0e0e0', style: 'bald', outfit: '#4a6a8a', trim: '#e0d0b0', pants: '#3a4a5a' },
  },
  // --- Bandit Camp ---
  {
    id: 'boss_gonzo', name: 'Boss Gonzo', faction: 'bandits', behavior: 'guard', dialogue: 'gonzo',
    home: { landmark: 'bandit_camp', spot: 'fire' }, hp: 160, damage: 16, speed: 50,
    hostileWhen: { all: [{ flag: 'gonzo_fight' }, { not: { flag: 'joined_bandits' } }] },
    spawnWhen: { not: { flag: 'bandits_gone' } }, ryo: [120, 160], yields: true, yieldDialogue: 'gonzo',
    look: { skin: '#c48a5a', hair: '#1a1a1a', style: 'short', outfit: '#7a3a2a', trim: '#2a1a14', pants: '#3a2a20', mask: '#2a1a14' },
  },
  ...[0, 1, 2].map((i): NpcDef => ({
    id: `camp_bandit_${i}`, name: 'Bandit', faction: 'bandits', behavior: 'guard',
    home: { landmark: 'bandit_camp', spot: `tent${i}` }, hp: 45, damage: 8, ranged: i === 1,
    spawnWhen: { not: { flag: 'bandits_gone' } }, ryo: [10, 25], yields: true,
    // Camp bandits wait for the boss's word: you can walk in and talk first.
    hostileWhen: { all: [{ flag: 'gonzo_fight' }, { not: { flag: 'joined_bandits' } }] },
    look: { skin: '#d9a377', hair: '#4a3020', style: i === 2 ? 'bald' : 'short', outfit: '#6b5a44', trim: '#3a2e22', pants: '#4a4036', mask: '#7a2a2a' },
  })),
  // --- Hidden Sand ---
  {
    id: 'envoy_kiyoshi', name: 'Envoy Kiyoshi', faction: 'sand', behavior: 'idle', dialogue: 'envoy',
    home: { landmark: 'sand_village', spot: 'center', dy: -2 }, hp: 80, damage: 14,
    look: { skin: '#c9905e', hair: '#c84a2a', style: 'short', outfit: '#5a3a2a', trim: '#d8c49a', pants: '#3a2a1a', band: '#8a6a3a' },
  },
  {
    id: 'sand_guard', name: 'Sand Sentry', faction: 'sand', behavior: 'guard', dialogue: 'sand_guard',
    home: { landmark: 'sand_village', spot: 'gate_n', dx: 2 }, hp: 90, damage: 12, look: sandGuard,
  },
];

NPCS.push({
  id: 'kazan_home', name: 'Kazan', faction: 'leaf', behavior: 'wander', dialogue: 'kazan_home',
  home: { landmark: 'leaf_village', spot: 'plaza', dx: -3 }, hp: 140, damage: 14,
  spawnWhen: { flag: 'kazan_home' },
  look: { skin: '#e8c0a0', hair: '#9a2a2a', style: 'spiky', outfit: '#4f6b3a', trim: '#2f3f22', pants: '#2b3a5c', band: '#2b3a5c' },
});
