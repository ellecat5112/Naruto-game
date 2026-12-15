import { describe, expect, it } from 'vitest';
import { CONTENT } from '../src/data';
import { EventBus } from '../src/engine/EventBus';
import { DialogueRunner } from '../src/systems/Dialogue';
import { apply, evaluate, type LogicContext } from '../src/systems/Logic';
import { derive, xpToNext } from '../src/systems/Progression';
import { QuestSystem } from '../src/systems/Quests';
import { WorldState } from '../src/systems/WorldState';

function setup() {
  const state = new WorldState();
  for (const f of CONTENT.factions) state.rep[f.id] = f.startRep;
  const bus = new EventBus();
  const ctx: LogicContext = { state, bus };
  new QuestSystem(ctx, CONTENT.quests);
  const dialogue = new DialogueRunner(ctx, CONTENT.dialogues);
  const events: string[] = [];
  bus.on('*', (e) => events.push(e.type));
  const run = (...effects: Parameters<typeof apply>[0][]) => {
    for (const e of effects) apply(e, ctx);
    bus.flush();
  };
  return { state, bus, ctx, dialogue, run, events };
}

describe('progression', () => {
  it('levels up across multiple thresholds and grants stat points', () => {
    const { state, run, events } = setup();
    run({ xp: xpToNext(1) + xpToNext(2) + 5 });
    expect(state.level).toBe(3);
    expect(state.xp).toBe(5);
    expect(state.statPoints).toBe(6);
    expect(events.filter((e) => e === 'level.up')).toHaveLength(2);
  });

  it('derives combat numbers from stats', () => {
    const s = new WorldState();
    const base = derive(s);
    s.stats.vitality = 3;
    s.stats.taijutsu = 5;
    s.stats.agility = 5;
    const d = derive(s);
    expect(d.maxHp).toBe(base.maxHp + 30);
    expect(d.meleeDamage).toBe(base.meleeDamage + 10);
    expect(d.speed).toBeGreaterThan(base.speed);
    s.flags.style_taijutsu = true;
    expect(derive(s).meleeDamage).toBe(Math.round(d.meleeDamage * 1.5));
  });

  it('supports level/rank conditions and conditional effects', () => {
    const { state, ctx, run } = setup();
    expect(evaluate({ rank: 'genin' }, ctx)).toBe(true);
    expect(evaluate({ level: 2 }, ctx)).toBe(false);
    run({ if: { level: 2 }, then: [{ setFlag: 'a' }], else: [{ setFlag: 'b' }] });
    expect(state.flags).toEqual({ b: true });
    run({ rank: 'chunin' });
    expect(evaluate({ rank: ['chunin', 'jonin'] }, ctx)).toBe(true);
  });

  it('old saves without progression fields load with defaults', () => {
    const s = WorldState.fromJSON({ flags: { x: true }, stats: { vitality: 2 } });
    expect(s.level).toBe(1);
    expect(s.rank).toBe('genin');
    expect(s.stats).toEqual({ vitality: 2, chakra: 0, taijutsu: 0, ninjutsu: 0, agility: 0 });
  });
});

describe('chunin exam', () => {
  const pick = (d: DialogueRunner, bus: EventBus, text: string) => {
    d.revealed = 999;
    d.selected = d.choices.findIndex((c) => c.label.includes(text));
    expect(d.selected, text).toBeGreaterThanOrEqual(0);
    expect(d.choices[d.selected].enabled, text).toBe(true);
    d.confirm();
    bus.flush();
  };

  it('is locked below level 3', () => {
    const { dialogue } = setup();
    dialogue.start('proctor');
    dialogue.revealed = 999;
    const c = dialogue.choices.find((x) => x.label.includes('take the exam'))!;
    expect(c.enabled).toBe(false);
    expect(c.label).toContain('level 3');
  });

  it('duel -> lose -> retry -> win -> choose a specialty', () => {
    const { state, dialogue, run, bus } = setup();
    run({ xp: 500 });
    dialogue.start('proctor');
    pick(dialogue, bus, 'take the exam');
    pick(dialogue, bus, "Let's go");
    expect(state.quests.chunin_exam.stage).toBe('duel');
    bus.emit('player.defeated');
    bus.flush();
    expect(state.quests.chunin_exam.stage).toBe('ready');
    expect(state.flags.exam_duel).toBe(false);
    dialogue.start('proctor');
    pick(dialogue, bus, "Let's go");
    expect(state.quests.chunin_exam.stage).toBe('duel');
    bus.emit('npc.yielded', { id: 'proctor_rinko' });
    bus.flush();
    expect(state.quests.chunin_exam.stage).toBe('passed');
    dialogue.start('proctor');
    pick(dialogue, bus, 'Wind style');
    expect(state.rank).toBe('chunin');
    expect(state.jutsu).toContain('wind_blade');
    expect(state.jutsu).not.toContain('healing_palm');
    expect(state.quests.chunin_exam.status).toBe('success');
  });

  it('killing the proctor fails the exam', () => {
    const { state, run, bus } = setup();
    run({ xp: 500 }, { startQuest: 'chunin_exam' }, { setFlag: 'exam_duel' });
    state.dead.proctor_rinko = true;
    bus.emit('npc.killed', { id: 'proctor_rinko' });
    bus.flush();
    expect(state.quests.chunin_exam.status).toBe('failure');
  });

  it('joining the rogues makes you a Missing-nin', () => {
    const { state, run } = setup();
    run({ startQuest: 'missing_scroll' }, { give: 'forbidden_scroll' }, { setFlag: 'scroll_to_rogues' });
    expect(state.rank).toBe('missing_nin');
  });

  it('beating Kazan hands over the scroll (once)', () => {
    const { state, dialogue, run, bus } = setup();
    run({ startQuest: 'missing_scroll' }, { setFlag: 'yielded:kazan' });
    dialogue.start('kazan');
    expect(dialogue.nodeId).toBe('beaten');
    bus.flush();
    expect(state.itemCount('forbidden_scroll')).toBe(1);
    expect(state.quests.missing_scroll.stage).toBe('decide');
    dialogue.end();
    dialogue.start('kazan');
    bus.flush();
    expect(state.itemCount('forbidden_scroll')).toBe(1);
  });
});
