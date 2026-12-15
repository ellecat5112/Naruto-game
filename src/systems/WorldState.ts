import type { QuestStatus, StatId } from '../data/types';

export interface QuestProgress {
  stage: string;
  status: QuestStatus;
  log: string[];
}

/**
 * The single source of truth for everything the player has done.
 * Serializable as plain JSON; conditions read it, effects write it.
 */
export class WorldState {
  flags: Record<string, boolean> = {};
  vars: Record<string, number> = {};
  rep: Record<string, number> = {};
  items: Record<string, number> = {};
  jutsu: string[] = [];
  quests: Record<string, QuestProgress> = {};
  dead: Record<string, boolean> = {};
  removed: Record<string, boolean> = {};
  hostileNpcs: Record<string, boolean> = {};
  discovered: Record<string, boolean> = {};
  explored: Record<string, boolean> = {};
  respawn = 'leaf_village';
  // --- progression ---
  level = 1;
  xp = 0;
  statPoints = 0;
  stats: Record<StatId, number> = { vitality: 0, chakra: 0, taijutsu: 0, ninjutsu: 0, agility: 0 };
  rank = 'genin';
  day = 1;
  hour = 8;

  get karma(): number {
    return this.vars.karma ?? 0;
  }

  itemCount(id: string): number {
    return this.items[id] ?? 0;
  }

  isNight(): boolean {
    return this.hour >= 20 || this.hour < 5;
  }

  karmaTitle(): string {
    const k = this.karma;
    if (k >= 40) return 'Will of Fire';
    if (k >= 15) return 'Honorable';
    if (k <= -40) return 'Path of Shadow';
    if (k <= -15) return 'Ruthless';
    return 'Wanderer';
  }

  toJSON(): Record<string, unknown> {
    return { ...this } as unknown as Record<string, unknown>;
  }

  static fromJSON(data: Record<string, unknown>): WorldState {
    const s = Object.assign(new WorldState(), structuredClone(data));
    s.stats = { ...new WorldState().stats, ...s.stats }; // older saves
    return s;
  }
}
