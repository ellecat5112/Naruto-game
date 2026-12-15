import type { FactionDef, ItemDef, JutsuDef, LandmarkDef, Look, RankDef, SpawnRule } from './types';

export const FACTIONS: FactionDef[] = [
  { id: 'leaf', name: 'Hidden Leaf', startRep: 15 },
  { id: 'sand', name: 'Hidden Sand', startRep: 0 },
  { id: 'rogue', name: 'Rogue Ninja', startRep: -20 },
  { id: 'bandits', name: 'Bandits', startRep: -60 },
];

export const JUTSU: Record<string, JutsuDef> = {
  substitution: { id: 'substitution', name: 'Substitution', cost: 15, cooldown: 1.0, description: 'Vanish in smoke and reappear ahead, briefly untouchable.' },
  fireball: { id: 'fireball', name: 'Fireball', cost: 25, cooldown: 0.7, description: 'A blazing fireball. Burns grass, trees and anyone careless.' },
  shadow_clone: { id: 'shadow_clone', name: 'Shadow Clone', cost: 40, cooldown: 6, description: 'Forbidden. Two clones fight beside you.' },
  healing_palm: { id: 'healing_palm', name: 'Healing Palm', cost: 30, cooldown: 2, description: 'Medical ninjutsu: mend your wounds with chakra.' },
  wind_blade: { id: 'wind_blade', name: 'Wind Blade', cost: 20, cooldown: 0.5, description: 'A piercing gust that cuts through foes, grass and trees.' },
};

/** Ninja ranks. Granted by factions through quests and dialogue ({ rank: id } effect). */
export const RANKS: Record<string, RankDef> = {
  genin: { id: 'genin', name: 'Genin', description: 'A fresh shinobi of the Leaf.' },
  chunin: { id: 'chunin', name: 'Chunin', description: 'Passed the Chunin Exam. Trusted to lead.' },
  jonin: { id: 'jonin', name: 'Jonin', description: "One of the Leaf's elite." },
  missing_nin: { id: 'missing_nin', name: 'Missing-nin', description: 'Abandoned the village for the rogue brotherhood.' },
};

export const ITEMS: Record<string, ItemDef> = {
  ryo: { id: 'ryo', name: 'Ryo', description: 'Currency.' },
  med_pack: { id: 'med_pack', name: 'Med Pack', description: 'Restores 40 HP. [H]' },
  forbidden_scroll: { id: 'forbidden_scroll', name: 'Forbidden Scroll', description: 'Humming with sealed chakra. [U] to read.' },
  rogue_band: { id: 'rogue_band', name: 'Slashed Headband', description: 'A token of the rogue brotherhood.' },
};

export const LANDMARKS: LandmarkDef[] = [
  { id: 'leaf_village', name: 'Hidden Leaf Village', faction: 'leaf', x: 256, y: 205, radius: 22, style: 'village', houses: 10, roof: 'red', respawn: true, safe: true },
  { id: 'sand_village', name: 'Hidden Sand Village', faction: 'sand', x: 300, y: 420, radius: 17, style: 'village', houses: 7, roof: 'sand', ground: 'sand', respawn: true, safe: true },
  { id: 'tea_house', name: 'Roadside Tea House', x: 205, y: 318, radius: 7, style: 'outpost', respawn: true, safe: true },
  { id: 'bandit_camp', name: 'Bandit Camp', faction: 'bandits', x: 118, y: 290, radius: 9, style: 'camp', ground: 'dirt' },
  { id: 'old_shrine', name: 'Forgotten Shrine', x: 390, y: 118, radius: 8, style: 'ruin' },
];

export const ROADS: [string, string][] = [
  ['leaf_village', 'tea_house'],
  ['tea_house', 'sand_village'],
  ['tea_house', 'bandit_camp'],
  ['leaf_village', 'old_shrine'],
];

export const PLAYER_LOOK: Look = {
  skin: '#f1c79b', hair: '#f2c230', style: 'spiky', outfit: '#f08a24', trim: '#2b3a8c', pants: '#f08a24', band: '#2b3a8c',
};

const banditLook: Look = { skin: '#d9a377', hair: '#4a3020', style: 'short', outfit: '#6b5a44', trim: '#3a2e22', pants: '#4a4036', mask: '#7a2a2a' };
const raiderLook: Look = { skin: '#c48a5a', hair: '#2a2020', style: 'bald', outfit: '#c9a46a', trim: '#7a5a30', pants: '#8a6a40', mask: '#e8dcc0' };
const rogueLook: Look = { skin: '#e8c0a0', hair: '#30304a', style: 'long', outfit: '#2e2e3e', trim: '#7a1e2a', pants: '#24242e', band: '#555566' };

/** Random encounters, rolled per chunk per in-game day. */
export const SPAWN_RULES: SpawnRule[] = [
  { id: 'bandit', name: 'Bandit', faction: 'bandits', biomes: ['forest', 'plains'], chance: 0.3, group: [1, 3], look: banditLook, hp: 40, damage: 7, speed: 48, ryo: [5, 25], yields: true },
  { id: 'raider', name: 'Desert Raider', faction: 'bandits', biomes: ['desert'], chance: 0.3, group: [1, 2], look: raiderLook, hp: 50, damage: 9, speed: 52, ryo: [10, 30], yields: true },
  {
    id: 'rogue', name: 'Rogue Ninja', faction: 'rogue', biomes: ['forest', 'highlands'], chance: 0.2, group: [1, 1], minDistFromCenter: 110,
    look: rogueLook, hp: 70, damage: 12, speed: 60, ranged: true, ryo: [30, 60],
    // Rogues leave you alone once you've earned their trust.
    hostileWhen: { rep: 'rogue', op: '<', value: 20 },
  },
];
