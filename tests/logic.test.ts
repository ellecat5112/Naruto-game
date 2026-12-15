import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/engine/EventBus';
import { CONTENT } from '../src/data';
import { DialogueRunner } from '../src/systems/Dialogue';
import { apply, evaluate, type LogicContext } from '../src/systems/Logic';
import { QuestSystem } from '../src/systems/Quests';
import { WorldState } from '../src/systems/WorldState';

function setup() {
  const state = new WorldState();
  for (const f of CONTENT.factions) state.rep[f.id] = f.startRep;
  const bus = new EventBus();
  const ctx: LogicContext = { state, bus };
  const quests = new QuestSystem(ctx, CONTENT.quests);
  const dialogue = new DialogueRunner(ctx, CONTENT.dialogues);
  const run = (...effects: Parameters<typeof apply>[0][]) => {
    for (const e of effects) apply(e, ctx);
    bus.flush();
  };
  return { state, bus, ctx, quests, dialogue, run };
}

describe('conditions & effects', () => {
  it('evaluates nested conditions', () => {
    const { ctx, run } = setup();
    run({ setFlag: 'a' }, { give: 'ryo', count: 100 }, { karma: 20 });
    expect(evaluate({ all: [{ flag: 'a' }, { item: 'ryo', count: 100 }] }, ctx)).toBe(true);
    expect(evaluate({ any: [{ flag: 'b' }, { karma: '>=', value: 15 }] }, ctx)).toBe(true);
    expect(evaluate({ not: { flag: 'a' } }, ctx)).toBe(false);
    expect(evaluate({ quest: 'missing_scroll', status: 'inactive' }, ctx)).toBe(true);
  });

  it('clamps reputation and karma', () => {
    const { state, run } = setup();
    run({ addRep: 'leaf', value: 500 }, { karma: -500 });
    expect(state.rep.leaf).toBe(100);
    expect(state.karma).toBe(-100);
  });

  it('round-trips state through JSON', () => {
    const { state, run } = setup();
    run({ setFlag: 'x' }, { learn: 'fireball' }, { give: 'med_pack', count: 2 });
    const copy = WorldState.fromJSON(JSON.parse(JSON.stringify(state.toJSON())));
    expect(copy.flags.x).toBe(true);
    expect(copy.jutsu).toContain('fireball');
    expect(copy.itemCount('med_pack')).toBe(2);
  });
});

describe('quests react to state, in any order', () => {
  it('advances to "decide" when the scroll is obtained by any means', () => {
    const { state, run } = setup();
    run({ startQuest: 'missing_scroll' });
    expect(state.quests.missing_scroll.stage).toBe('report');
    run({ give: 'forbidden_scroll' });
    expect(state.quests.missing_scroll.stage).toBe('decide');
  });

  it('resolves instantly if the player already has the scroll when accepting', () => {
    const { state, run } = setup();
    run({ give: 'forbidden_scroll' }, { startQuest: 'missing_scroll' });
    expect(state.quests.missing_scroll.stage).toBe('decide');
  });

  it('supports multiple endings', () => {
    for (const [flag, stage] of [['scroll_returned', 'returned'], ['scroll_sold', 'sold'], ['scroll_to_rogues', 'rogue']]) {
      const { state, run } = setup();
      run({ startQuest: 'missing_scroll' }, { give: 'forbidden_scroll' }, { setFlag: flag });
      expect(state.quests.missing_scroll.stage).toBe(stage);
      expect(state.quests.missing_scroll.status).toBe('success');
    }
  });

  it('bandit quest: killing the boss before accepting still counts', () => {
    const { state, run } = setup();
    state.dead.boss_gonzo = true;
    run({ startQuest: 'bandit_trouble' });
    expect(state.quests.bandit_trouble.stage).toBe('report_back');
  });

  it('bandit quest: joining the bandits fails it', () => {
    const { state, run } = setup();
    run({ startQuest: 'bandit_trouble' }, { setFlag: 'joined_bandits' });
    expect(state.quests.bandit_trouble.status).toBe('failure');
  });
});

describe('dialogue', () => {
  it('picks the entry matching world state', () => {
    const { dialogue, run, bus } = setup();
    dialogue.start('elder');
    expect(dialogue.nodeId).toBe('intro');
    dialogue.end();
    run({ give: 'forbidden_scroll' });
    dialogue.start('elder');
    bus.flush();
    expect(dialogue.nodeId).toBe('found_early'); // found it before ever being asked
    dialogue.revealed = 999;
    dialogue.confirm();
    expect(dialogue.nodeId).toBe('has_scroll');
  });

  it('shows gated choices as locked and blocks selecting them', () => {
    const { dialogue, state, run } = setup();
    run({ startQuest: 'missing_scroll' });
    dialogue.start('kazan');
    dialogue.revealed = 999;
    dialogue.confirm(); // confront -> options
    dialogue.revealed = 999;
    expect(dialogue.nodeId).toBe('options');
    const honor = dialogue.choices.find((c) => c.label.includes('Will of Fire'))!;
    expect(honor.enabled).toBe(false);
    expect(honor.label).toContain('honorable');
    state.vars.karma = 20;
    dialogue.refreshChoices();
    expect(dialogue.choices.find((c) => c.label.includes('Will of Fire'))!.enabled).toBe(true);
  });

  it('full peaceful path: persuade Kazan, learn the truth, pardon his clan', () => {
    const { dialogue, state, run, bus } = setup();
    const pick = (text: string) => {
      dialogue.revealed = 999;
      dialogue.selected = dialogue.choices.findIndex((c) => c.label.includes(text));
      expect(dialogue.selected).toBeGreaterThanOrEqual(0);
      dialogue.confirm();
      bus.flush();
    };
    const next = () => {
      dialogue.revealed = 999;
      dialogue.confirm();
      bus.flush();
    };
    run({ startQuest: 'missing_scroll' }, { karma: 20 });
    dialogue.start('kazan');
    next();
    pick('Will of Fire');
    next();
    expect(state.itemCount('forbidden_scroll')).toBe(1);
    expect(state.quests.missing_scroll.stage).toBe('decide');
    dialogue.start('scroll_read');
    pick('sealed record');
    expect(state.flags.knows_truth).toBe(true);
    next();
    pick('Roll it back');
    dialogue.start('elder');
    pick('[Truth]');
    expect(state.quests.missing_scroll.stage).toBe('returned');
    expect(state.flags.clan_pardon).toBe(true);
    expect(state.jutsu).toContain('fireball');
    next();
    dialogue.start('kazan');
    expect(dialogue.nodeId).toBe('pardoned');
    expect(state.removed.kazan).toBe(true);
  });
});

describe('content integrity', () => {
  it('every dialogue reference points to a real node', () => {
    for (const d of Object.values(CONTENT.dialogues)) {
      const ids = new Set(Object.keys(d.nodes));
      for (const e of d.entries) expect(ids.has(e.start), `${d.id}:${e.start}`).toBe(true);
      for (const [nid, n] of Object.entries(d.nodes)) {
        if (n.next) expect(ids.has(n.next), `${d.id}:${nid}.next`).toBe(true);
        for (const c of n.choices ?? []) if (c.next) expect(ids.has(c.next), `${d.id}:${nid} choice`).toBe(true);
      }
    }
  });

  it('every NPC references existing dialogue and landmark', () => {
    const lms = new Set(CONTENT.landmarks.map((l) => l.id));
    for (const n of CONTENT.npcs) {
      expect(lms.has(n.home.landmark), n.id).toBe(true);
      if (n.dialogue) expect(CONTENT.dialogues[n.dialogue], n.id).toBeDefined();
      if (n.yieldDialogue) expect(CONTENT.dialogues[n.yieldDialogue], n.id).toBeDefined();
    }
  });

  it('every quest transition targets a real stage', () => {
    for (const q of Object.values(CONTENT.quests)) {
      expect(q.stages[q.start]).toBeDefined();
      for (const s of Object.values(q.stages)) for (const t of s.transitions ?? []) expect(q.stages[t.to], `${q.id}->${t.to}`).toBeDefined();
    }
  });
});
