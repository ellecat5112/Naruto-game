/**
 * Content schema. All story, NPCs, quests and dialogue are plain data built on
 * two primitives: Conditions (read world state) and Effects (change it).
 * The engine never hard-codes story logic, so any choice can gate or
 * change anything else.
 */

export type Op = '>=' | '<=' | '>' | '<' | '==' | '!=';

export type Condition =
  | { flag: string; is?: boolean }
  | { var: string; op?: Op; value: number }
  | { rep: string; op?: Op; value: number }
  | { karma: Op; value: number }
  | { item: string; count?: number }
  | { jutsu: string }
  | { quest: string; status?: QuestStatus | 'inactive'; stage?: string | string[] }
  | { dead: string }
  | { time: 'day' | 'night' }
  | { level: number } // player level is at least this
  | { rank: string | string[] } // player's ninja rank is one of these
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

export type Effect =
  | { setFlag: string; value?: boolean }
  | { setVar: string; value: number }
  | { addVar: string; value: number }
  | { addRep: string; value: number }
  | { karma: number }
  | { give: string; count?: number }
  | { take: string; count?: number }
  | { learn: string }
  | { startQuest: string }
  | { setStage: { quest: string; stage: string } }
  | { hostile: string } // make a named NPC hostile to the player
  | { remove: string } // permanently remove a named NPC from the world (leaves, moves away...)
  | { heal: number }
  | { notify: string }
  | { xp: number }
  | { rank: string }
  | { statPoints: number }
  | { if: Condition; then: Effect[]; else?: Effect[] }
  /** Act on the NPC you're talking to (used by surrender dialogues). */
  | { speaker: 'spare' | 'rob' | 'execute' }
  | { emit: string; data?: Record<string, unknown> };

export type QuestStatus = 'active' | 'success' | 'failure';

export interface Look {
  skin: string;
  hair: string;
  style: 'spiky' | 'short' | 'long' | 'bun' | 'bald';
  outfit: string;
  trim: string;
  pants: string;
  band?: string; // forehead protector cloth colour
  mask?: string;
}

export interface FactionDef {
  id: string;
  name: string;
  startRep: number;
}

export interface JutsuDef {
  id: string;
  name: string;
  cost: number;
  cooldown: number;
  description: string;
}

export interface RankDef {
  id: string;
  name: string;
  description: string;
}

export type StatId = 'vitality' | 'chakra' | 'taijutsu' | 'ninjutsu' | 'agility';

export interface ItemDef {
  id: string;
  name: string;
  description: string;
}

export type LandmarkStyle = 'village' | 'camp' | 'ruin' | 'outpost';

export interface LandmarkDef {
  id: string;
  name: string;
  faction?: string;
  x: number; // tile coords of centre
  y: number;
  radius: number;
  style: LandmarkStyle;
  houses?: number;
  roof?: 'red' | 'sand';
  ground?: 'grass' | 'sand' | 'dirt';
  respawn?: boolean; // player can recover here after defeat
  safe?: boolean; // no random hostile spawns nearby
}

export type Behavior = 'idle' | 'wander' | 'guard' | 'civilian';

export interface NpcDef {
  id: string;
  name: string;
  faction: string;
  look: Look;
  /** Landmark id + named spot (or offset in tiles from the landmark centre). */
  home: { landmark: string; spot?: string; dx?: number; dy?: number };
  behavior: Behavior;
  dialogue?: string;
  hp?: number;
  damage?: number;
  speed?: number;
  ranged?: boolean;
  /** NPC only exists while this holds (e.g. night-only merchant). */
  spawnWhen?: Condition;
  /** Overrides faction-reputation hostility. */
  hostileWhen?: Condition;
  loot?: { item: string; count?: number; when?: Condition }[];
  ryo?: [number, number];
  /** Gives up at low HP instead of dying; the player then decides their fate. */
  yields?: boolean;
  /** Dialogue opened by talking to the NPC after it yields (default: 'surrender'). */
  yieldDialogue?: string;
  /** XP for defeating it (default derived from HP and damage). */
  xp?: number;
}

export interface DialogueChoice {
  text: string;
  next?: string; // omitted = end conversation
  when?: Condition;
  /** Show the choice greyed out (with this reason) when `when` fails, instead of hiding it. */
  locked?: string;
  effects?: Effect[];
}

export interface DialogueNode {
  speaker?: string; // defaults to the NPC's name
  text: string;
  effects?: Effect[]; // applied when the node is shown
  choices?: DialogueChoice[];
  next?: string;
}

export interface DialogueDef {
  id: string;
  /** First entry whose condition holds picks the starting node. */
  entries: { when?: Condition; start: string }[];
  nodes: Record<string, DialogueNode>;
}

export interface QuestTransition {
  /** Event type to wait for. Omit for a pure state check (re-evaluated after any event). */
  on?: string;
  /** Required fields on the event, e.g. { id: 'kazan' }. */
  match?: Record<string, unknown>;
  when?: Condition;
  to: string;
  effects?: Effect[];
}

export interface QuestStage {
  objective: string;
  log: string;
  marker?: string; // landmark id shown on the map
  end?: QuestStatus;
  effects?: Effect[];
  transitions?: QuestTransition[];
}

export interface QuestDef {
  id: string;
  title: string;
  start: string;
  stages: Record<string, QuestStage>;
}

export interface SpawnRule {
  id: string;
  name: string;
  faction: string;
  biomes: ('forest' | 'plains' | 'desert' | 'highlands')[];
  chance: number; // per chunk visit
  group: [number, number];
  minDistFromCenter?: number; // tiles from world centre: dangerous wilds
  look: Look;
  hp: number;
  damage: number;
  speed: number;
  ranged?: boolean;
  hostileWhen?: Condition;
  ryo: [number, number];
  yields?: boolean;
  xp?: number;
}
