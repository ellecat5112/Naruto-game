import { DIALOGUES } from './dialogues';
import { NPCS } from './npcs';
import { QUESTS } from './quests';
import { FACTIONS, ITEMS, JUTSU, LANDMARKS, PLAYER_LOOK, RANKS, ROADS, SPAWN_RULES } from './world';

/** Everything that makes up the game's content, in one registry. */
export const CONTENT = {
  factions: FACTIONS,
  jutsu: JUTSU,
  ranks: RANKS,
  items: ITEMS,
  landmarks: LANDMARKS,
  roads: ROADS,
  npcs: NPCS,
  dialogues: DIALOGUES,
  quests: QUESTS,
  spawnRules: SPAWN_RULES,
  playerLook: PLAYER_LOOK,
};

export type Content = typeof CONTENT;
