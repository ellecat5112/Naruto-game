import type { EventBus } from '../engine/EventBus';
import type { Condition, Effect, Op } from '../data/types';
import type { WorldState } from './WorldState';
import { addXp } from './Progression';

export interface QuestApi {
  start(id: string): void;
  setStage(id: string, stage: string): void;
}

export interface LogicContext {
  state: WorldState;
  bus: EventBus;
  quests?: QuestApi;
  /** NPC the player is currently talking to (set by the dialogue runner). */
  speakerId?: string;
}

function compare(a: number, op: Op, b: number): boolean {
  switch (op) {
    case '>=': return a >= b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '<': return a < b;
    case '==': return a === b;
    case '!=': return a !== b;
  }
}

export function evaluate(c: Condition | undefined, ctx: LogicContext): boolean {
  if (!c) return true;
  const s = ctx.state;
  if ('all' in c) return c.all.every((x) => evaluate(x, ctx));
  if ('any' in c) return c.any.some((x) => evaluate(x, ctx));
  if ('not' in c) return !evaluate(c.not, ctx);
  if ('flag' in c) return (s.flags[c.flag] ?? false) === (c.is ?? true);
  if ('var' in c) return compare(s.vars[c.var] ?? 0, c.op ?? '>=', c.value);
  if ('rep' in c) return compare(s.rep[c.rep] ?? 0, c.op ?? '>=', c.value);
  if ('karma' in c) return compare(s.karma, c.karma, c.value);
  if ('item' in c) return s.itemCount(c.item) >= (c.count ?? 1);
  if ('jutsu' in c) return s.jutsu.includes(c.jutsu);
  if ('dead' in c) return !!s.dead[c.dead];
  if ('time' in c) return s.isNight() === (c.time === 'night');
  if ('level' in c) return s.level >= c.level;
  if ('rank' in c) return (Array.isArray(c.rank) ? c.rank : [c.rank]).includes(s.rank);
  if ('quest' in c) {
    const q = s.quests[c.quest];
    if (c.status === 'inactive') return !q;
    if (!q) return false;
    if (c.status && q.status !== c.status) return false;
    if (c.stage) {
      const stages = Array.isArray(c.stage) ? c.stage : [c.stage];
      if (!stages.includes(q.stage)) return false;
    }
    return true;
  }
  console.warn('Unknown condition', c);
  return false;
}

export function apply(e: Effect, ctx: LogicContext): void {
  const s = ctx.state;
  const bus = ctx.bus;
  if ('setFlag' in e) s.flags[e.setFlag] = e.value ?? true;
  else if ('setVar' in e) s.vars[e.setVar] = e.value;
  else if ('addVar' in e) s.vars[e.addVar] = (s.vars[e.addVar] ?? 0) + e.value;
  else if ('addRep' in e) {
    s.rep[e.addRep] = Math.max(-100, Math.min(100, (s.rep[e.addRep] ?? 0) + e.value));
    bus.emit('rep.changed', { faction: e.addRep, delta: e.value });
  } else if ('karma' in e) {
    s.vars.karma = Math.max(-100, Math.min(100, s.karma + e.karma));
    bus.emit('karma.changed', { delta: e.karma });
  } else if ('give' in e) {
    const n = e.count ?? 1;
    s.items[e.give] = s.itemCount(e.give) + n;
    bus.emit('item.gained', { id: e.give, count: n });
  } else if ('take' in e) {
    const n = Math.min(e.count ?? 1, s.itemCount(e.take));
    s.items[e.take] = s.itemCount(e.take) - n;
    if (s.items[e.take] <= 0) delete s.items[e.take];
    bus.emit('item.lost', { id: e.take, count: n });
  } else if ('learn' in e) {
    if (!s.jutsu.includes(e.learn)) {
      s.jutsu.push(e.learn);
      bus.emit('jutsu.learned', { id: e.learn });
    }
  } else if ('startQuest' in e) ctx.quests?.start(e.startQuest);
  else if ('setStage' in e) ctx.quests?.setStage(e.setStage.quest, e.setStage.stage);
  else if ('hostile' in e) {
    s.hostileNpcs[e.hostile] = true;
    bus.emit('npc.provoked', { id: e.hostile });
  } else if ('remove' in e) {
    s.removed[e.remove] = true;
    bus.emit('npc.removed', { id: e.remove });
  } else if ('heal' in e) bus.emit('player.heal', { amount: e.heal });
  else if ('notify' in e) bus.emit('notify', { text: e.notify });
  else if ('xp' in e) addXp(s, e.xp, bus);
  else if ('rank' in e) {
    s.rank = e.rank;
    bus.emit('rank.changed', { rank: e.rank });
  } else if ('statPoints' in e) s.statPoints += e.statPoints;
  else if ('if' in e) {
    applyAll(evaluate(e.if, ctx) ? e.then : e.else, ctx);
    return;
  } else if ('speaker' in e) bus.emit('speaker.action', { action: e.speaker, id: ctx.speakerId });
  else if ('emit' in e) bus.emit(e.emit, e.data ?? {});
  else console.warn('Unknown effect', e);
  bus.emit('state.changed');
}

export function applyAll(effects: Effect[] | undefined, ctx: LogicContext): void {
  if (effects) for (const e of effects) apply(e, ctx);
}
