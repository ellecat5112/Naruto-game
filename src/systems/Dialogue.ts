import type { DialogueChoice, DialogueDef, DialogueNode } from '../data/types';
import { applyAll, evaluate, type LogicContext } from './Logic';

export interface ShownChoice {
  choice: DialogueChoice;
  index: number;
  enabled: boolean;
  label: string;
}

/**
 * Branching dialogue runner (pure logic; drawing lives in ui/DialogueBox).
 * Choices can be gated by any condition, and can either hide or show as
 * locked, so players see which paths their reputation/karma/skills open.
 */
export class DialogueRunner {
  def: DialogueDef | null = null;
  nodeId = '';
  node: DialogueNode | null = null;
  choices: ShownChoice[] = [];
  selected = 0;
  speaker = '';
  npcName = '';
  npcId?: string;
  revealed = 0; // typewriter progress in characters

  constructor(
    private ctx: LogicContext,
    private defs: Record<string, DialogueDef>,
  ) {}

  get active(): boolean {
    return this.node !== null;
  }

  start(id: string, npc?: { id: string; name: string }): boolean {
    const def = this.defs[id];
    if (!def) return false;
    const entry = def.entries.find((e) => evaluate(e.when, this.ctx));
    if (!entry) return false;
    this.def = def;
    this.npcName = npc?.name ?? '';
    this.npcId = npc?.id;
    this.ctx.speakerId = npc?.id;
    this.ctx.bus.emit('dialogue.start', { dialogue: id, npc: npc?.id });
    this.goto(entry.start);
    return true;
  }

  goto(nodeId: string): void {
    const node = this.def?.nodes[nodeId];
    if (!this.def || !node) {
      console.warn(`Dialogue ${this.def?.id} missing node ${nodeId}`);
      this.end();
      return;
    }
    this.nodeId = nodeId;
    this.node = node;
    this.speaker = node.speaker ?? this.npcName;
    this.revealed = 0;
    this.selected = 0;
    applyAll(node.effects, this.ctx);
    this.ctx.bus.emit('dialogue.node', { dialogue: this.def.id, node: nodeId, npc: this.npcId });
    this.refreshChoices();
  }

  refreshChoices(): void {
    this.choices = [];
    (this.node?.choices ?? []).forEach((choice, index) => {
      const enabled = evaluate(choice.when, this.ctx);
      if (!enabled && !choice.locked) return;
      const label = enabled ? choice.text : `${choice.text} (${choice.locked})`;
      this.choices.push({ choice, index, enabled, label });
    });
    const first = this.choices.findIndex((c) => c.enabled);
    this.selected = Math.max(0, first);
  }

  get text(): string {
    return (this.node?.text ?? '')
      .replaceAll('{ryo}', String(this.ctx.state.itemCount('ryo')))
      .replaceAll('{title}', this.ctx.state.karmaTitle());
  }

  get fullyShown(): boolean {
    return this.revealed >= this.text.length;
  }

  update(dt: number): void {
    if (this.node) this.revealed = Math.min(this.text.length, this.revealed + dt * 60);
  }

  move(delta: number): void {
    if (this.choices.length === 0) return;
    for (let i = 0; i < this.choices.length; i++) {
      this.selected = (this.selected + delta + this.choices.length) % this.choices.length;
      if (this.choices[this.selected].enabled) return;
    }
  }

  /** Confirm: skip typewriter, pick the selected choice, or advance. */
  confirm(): void {
    if (!this.node || !this.def) return;
    if (!this.fullyShown) {
      this.revealed = this.text.length;
      return;
    }
    if (this.choices.length > 0) {
      const c = this.choices[this.selected];
      if (!c?.enabled) return;
      const dialogue = this.def.id;
      const from = this.nodeId;
      applyAll(c.choice.effects, this.ctx);
      this.ctx.bus.emit('dialogue.choice', { dialogue, node: from, choice: c.index, npc: this.npcId });
      if (c.choice.next) this.goto(c.choice.next);
      else this.end();
    } else if (this.node.next) this.goto(this.node.next);
    else this.end();
  }

  end(): void {
    if (this.def) this.ctx.bus.emit('dialogue.end', { dialogue: this.def.id, npc: this.npcId });
    this.def = null;
    this.node = null;
    this.choices = [];
  }
}
