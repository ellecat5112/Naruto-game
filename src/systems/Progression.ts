import type { EventBus } from '../engine/EventBus';
import type { StatId } from '../data/types';
import type { WorldState } from './WorldState';

/**
 * Character growth. XP comes from defeating foes (sparing counts the same as
 * killing), finishing quests and discovering places. Each level grants stat
 * points the player spends freely on the character screen [C].
 */
export const STAT_POINTS_PER_LEVEL = 3;
export const MAX_LEVEL = 30;

export const STATS: { id: StatId; name: string; description: string }[] = [
  { id: 'vitality', name: 'Vitality', description: '+10 max HP' },
  { id: 'chakra', name: 'Chakra', description: '+10 max chakra, faster regen' },
  { id: 'taijutsu', name: 'Taijutsu', description: '+2 melee damage' },
  { id: 'ninjutsu', name: 'Ninjutsu', description: '+10% jutsu power' },
  { id: 'agility', name: 'Agility', description: '+4% move speed, faster strikes' },
];

export function xpToNext(level: number): number {
  return 100 + (level - 1) * 60;
}

export function addXp(s: WorldState, amount: number, bus: EventBus): void {
  if (amount <= 0 || s.level >= MAX_LEVEL) return;
  s.xp += Math.round(amount);
  bus.emit('xp.gained', { amount: Math.round(amount) });
  while (s.level < MAX_LEVEL && s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level += 1;
    s.statPoints += STAT_POINTS_PER_LEVEL;
    bus.emit('level.up', { level: s.level });
  }
}

/** Derived combat numbers: one place to balance the game. */
export interface DerivedStats {
  maxHp: number;
  maxChakra: number;
  chakraRegen: number;
  meleeDamage: number;
  jutsuPower: number; // multiplier
  speed: number;
  attackCooldown: number;
}

export function derive(s: WorldState): DerivedStats {
  const st = s.stats;
  const fist = s.flags.style_taijutsu ? 1.5 : 1;
  return {
    maxHp: 100 + st.vitality * 10,
    maxChakra: 100 + st.chakra * 10,
    chakraRegen: 6 + st.chakra * 0.6,
    meleeDamage: Math.round((10 + st.taijutsu * 2) * fist),
    jutsuPower: 1 + st.ninjutsu * 0.1,
    speed: 72 * (1 + st.agility * 0.04),
    attackCooldown: Math.max(0.18, 0.32 - st.agility * 0.012),
  };
}

/** Default XP for defeating an enemy. */
export function defeatXp(maxHp: number, damage: number): number {
  return Math.round(maxHp / 3 + damage * 1.5);
}
