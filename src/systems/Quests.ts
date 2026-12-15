import type { GameEvent } from '../engine/EventBus';
import type { QuestDef, QuestTransition } from '../data/types';
import { applyAll, evaluate, type LogicContext, type QuestApi } from './Logic';

/**
 * Event-driven quest state machines. Each stage lists transitions; a transition
 * fires on a matching event and/or when a condition over world state holds.
 * Because transitions can watch *state* (flags, items, deaths) rather than one
 * scripted path, players can solve quests in any order or way: kill the target
 * before ever accepting the quest and the quest still resolves correctly.
 */
export class QuestSystem implements QuestApi {
  constructor(
    private ctx: LogicContext,
    private defs: Record<string, QuestDef>,
  ) {
    ctx.quests = this;
    ctx.bus.on('*', (e) => this.handle(e));
  }

  start(id: string): void {
    const def = this.defs[id];
    if (!def || this.ctx.state.quests[id]) return;
    this.ctx.state.quests[id] = { stage: def.start, status: 'active', log: [] };
    this.ctx.bus.emit('quest.started', { id, title: def.title });
    this.enter(id, def.start);
  }

  setStage(id: string, stage: string): void {
    if (!this.ctx.state.quests[id]) this.start(id);
    const q = this.ctx.state.quests[id];
    if (!q || q.status !== 'active' || q.stage === stage) return;
    this.enter(id, stage);
  }

  private enter(id: string, stageId: string): void {
    const def = this.defs[id];
    const stage = def.stages[stageId];
    if (!stage) throw new Error(`Quest ${id} has no stage ${stageId}`);
    const q = this.ctx.state.quests[id];
    q.stage = stageId;
    q.log.push(stage.log);
    if (stage.end) q.status = stage.end;
    this.ctx.bus.emit('quest.updated', { id, title: def.title, stage: stageId, status: q.status });
    applyAll(stage.effects, this.ctx);
  }

  /** Check transitions for every active quest. */
  handle(e: GameEvent | null): void {
    if (e && e.type.startsWith('quest.')) e = null; // quest events only trigger state checks
    for (const id of Object.keys(this.ctx.state.quests)) {
      let event = e;
      for (let i = 0; i < 10; i++) {
        const q = this.ctx.state.quests[id];
        if (q.status !== 'active') break;
        const stage = this.defs[id]?.stages[q.stage];
        const t = stage?.transitions?.find((t) => this.matches(t, event));
        if (!t) break;
        event = null; // an event can only drive one step
        applyAll(t.effects, this.ctx);
        this.setStage(id, t.to);
      }
    }
  }

  private matches(t: QuestTransition, e: GameEvent | null): boolean {
    if (t.on) {
      if (!e || e.type !== t.on) return false;
      if (t.match && !Object.entries(t.match).every(([k, v]) => e[k] === v)) return false;
    }
    return evaluate(t.when, this.ctx);
  }

  current(id: string) {
    const q = this.ctx.state.quests[id];
    return q ? this.defs[id].stages[q.stage] : undefined;
  }

  title(id: string): string {
    return this.defs[id]?.title ?? id;
  }
}
