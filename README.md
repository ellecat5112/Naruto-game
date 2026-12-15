# Shinobi World — open-world ninja RPG engine

A browser-based, pixel-art, open-world ninja RPG engine (Naruto-inspired) built
around **freedom and consequences**: go anywhere, talk to or fight anyone, solve
quests in any order or any way, and the world remembers.

Pure TypeScript + HTML5 Canvas. No game framework and no asset files: all
pixel art is generated in code, so you can swap in hand-drawn sprites later.

```bash
npm install
npm run dev        # play at http://localhost:5173
npm test           # logic and world-generation tests
npm run build      # production build in dist/
```

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move (Shift to run) |
| J | Attack, or slash tall grass |
| K / Tab | Use jutsu / cycle jutsu |
| E | Talk / interact |
| H | Use med pack |
| U | Read the Forbidden Scroll (once you have it) |
| M / L | World map / journal (quests, reputation, karma) |
| C | Ninja screen: level, rank, spend stat points |
| F5 / F9 | Save / load |
| Esc | Pause and show controls (N starts a new game) |

## What the engine does

**Open world**
- A 512×512-tile island (8192 px square) generated from a seed: biomes from
  elevation and moisture noise, with a lush north, a desert south, mountains,
  winding rivers and lakes.
- Hand-authored **landmarks** (villages, camps, ruins, outposts) are stamped
  into the procedural terrain and joined by roads with bridges.
- **Chunk streaming:** the world loads in 32×32-tile chunks, and each chunk is
  drawn once and cached as an image.
- **Persistent world edits:** burned forests, cut grass and other changes are
  stored as diffs from the seed, so a save only holds what you changed.
- A **day/night cycle** with dynamic lighting (lanterns, campfires, fireballs).
  Some NPCs only appear at night.
- A fog-of-war **world map** that fills in as you explore and marks quest leads.

**Freedom and consequences**
- **Nothing is essential.** Every NPC can be fought and killed, quest-givers
  included. Quests watch world state rather than a script, so they adapt.
  - Kill Kazan before anyone asks you to: the Elder recognises the scroll and
    the quest starts already advanced.
  - Kill the bandit boss before taking the job: the job is already done when
    you accept it.
- **Witness system:** attacking innocents, murder and arson only cost
  reputation if someone from that faction sees it. Guards turn on you and
  civilians run.
- **Faction reputation** (Leaf, Sand, Rogues, Bandits) decides who attacks on
  sight. Hostility is worked out live from world state, so a choice takes effect
  immediately. Join the bandits and every bandit on the roads becomes friendly.
- **Karma**, from *Path of Shadow* to *Will of Fire*, unlocks and locks
  dialogue options. Locked options are still shown with the reason, so you
  can see which paths your choices have opened or closed.
- **Systemic abilities:** water-walking costs chakra, and running dry means you
  sink. Fireballs set grass and trees alight, and fire spreads. Shadow clones
  draw enemy attention. Substitution lets you dash and dodge.

**Progression**
- **XP and levels.** You earn XP by defeating enemies, finishing quests and
  discovering places. Sparing an enemy earns the same XP as killing it, so
  mercy never costs you. Each level gives 3 stat points to spend on the
  Ninja screen (C): Vitality, Chakra, Taijutsu, Ninjutsu or Agility. All
  balance formulas are in `src/systems/Progression.ts`.
- **Ninja ranks**, granted through story choices:
  - **Genin** at the start.
  - **Chunin** by passing the Chunin Exam, a duel against Proctor Rinko
    that you must win without killing her. If you lose, you can retry; if
    you kill her, the exam fails. Passing ends with a one-time choice of
    specialty: Healing Palm (medical ninjutsu), Wind Blade (pierces enemies
    and fells trees) or the Taijutsu style (+50% melee damage).
  - **Jonin**, offered by the Elder once you are trusted and strong enough.
  - **Missing-nin**, if you join the rogues instead.
- **Surrender.** Bandits, Kazan and Boss Gonzo give up at low HP instead of
  dying. Talk to them to spare them, rob them, or execute them. Executing
  someone who surrendered costs karma, and it is a crime if anyone from
  their faction sees it. Defeating Kazan in a fight is now another way to
  get the scroll.

**Example story: "The Forbidden Scroll".** Recover the scroll by persuading
Kazan (needs an honorable reputation), buying it, offering a dark bargain
(needs a ruthless reputation) or killing him. Read the scroll to learn a
forbidden jutsu, and you may also uncover a cover-up. Then return it to the
Leaf, sell it to the Sand, or join the rogues. If you reveal the truth,
Kazan's clan is pardoned and he moves back into the village.

## Architecture

```
src/
  config.ts            tile size, view resolution, world size, day length, seed
  engine/              Game loop (fixed 60 Hz), Input (rebindable), Renderer
                       (integer-scaled pixel canvas + crisp UI), Camera,
                       EventBus, seeded RNG/noise
  world/               tiles (properties: solid, water, flammable, light...),
                       WorldGen (biomes, rivers, roads), Landmark layouts,
                       World (chunks + persistent diffs)
  systems/             WorldState (all player-driven state, JSON-serializable)
                       Logic (Condition/Effect language), Quests, Dialogue,
                       Director (NPC spawning), Consequences (crime/witness/
                       karma/loot/XP/surrender), Progression (XP curve, stats,
                       balance formulas), Save
  entities/            Actor physics, Player, Npc AI, Clone, Projectile, Particles
  render/              procedural TileArt / CharacterArt, chunk WorldRenderer,
                       Lighting, MapView
  ui/                  HUD, dialogue box, map, journal, menus
  scenes/              TitleScene, PlayScene (wires everything together)
  data/                ALL CONTENT: factions, jutsu, items, landmarks, roads,
                       NPCs, dialogues, quests, random-encounter rules
```

### The core idea: content is data built from Conditions and Effects

Story logic is never hard-coded. Content in `src/data/` uses two primitives
(see `src/data/types.ts`):

```ts
// Condition: reads world state
{ all: [{ quest: 'missing_scroll', stage: 'decide' }, { item: 'forbidden_scroll' }] }
{ karma: '>=', value: 15 }   { rep: 'leaf', op: '<=', value: -30 }   { time: 'night' }   { dead: 'kazan' }

// Effect: changes world state
{ give: 'ryo', count: 300 }  { addRep: 'leaf', value: 30 }  { karma: -15 }  { learn: 'fireball' }
{ startQuest: 'bandit_trouble' }  { hostile: 'kazan' }  { remove: 'kazan' }  { setFlag: 'clan_pardon' }
{ xp: 150 }  { rank: 'chunin' }  { statPoints: 2 }  { speaker: 'spare' | 'rob' | 'execute' }
{ if: { level: 3 }, then: [...], else: [...] }
```

The progression conditions are `{ level: 3 }` and `{ rank: ['chunin', 'jonin'] }`.

Anything can gate anything. Dialogue choices, quest transitions, NPC spawning
(`spawnWhen`), NPC hostility (`hostileWhen`) and loot all use the same
language.

### Adding content

- **NPC:** add an entry to `src/data/npcs.ts`, with a look (colours and hair
  style generate the sprite), a home landmark and spot, a behaviour
  (`idle | wander | guard | civilian`) and optionally a dialogue. Set
  `yields: true` (and optionally `yieldDialogue`) to make the NPC
  surrender instead of dying.
- **Dialogue:** add to `src/data/dialogues.ts`. The first `entries` item whose
  condition holds picks the opening node. A choice can carry `when`,
  `locked`, `effects` and `next`.
- **Quest:** add to `src/data/quests.ts`. Prefer state-based transitions
  (`when: { item: 'x' }`) over event-based ones (`on: 'npc.killed'`) so players
  can finish the quest in any order.
- **Place:** add to `LANDMARKS` and `ROADS` in `src/data/world.ts`. The styles
  are `village | camp | ruin | outpost`.
- **Random encounters:** add to `SPAWN_RULES` (by biome, rolled per chunk per day).

`npm test` checks content integrity: every dialogue node, quest stage, NPC
home and landmark must resolve. It also checks that every landmark can be
reached on foot from the start.

## Roadmap ideas

- Hand-drawn sprite sheets to replace the procedural art (the `Look` and tile
  painters are the only places to change)
- Interiors, NPC daily schedules, a trading economy, more jutsu and items
- A bounty system for crimes, and more exams and rank-gated missions
- Sound and music, and gamepad input
