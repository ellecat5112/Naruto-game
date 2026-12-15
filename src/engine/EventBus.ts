/**
 * Central event bus. Gameplay systems never call each other directly for
 * consequences; they emit events ("npc.killed", "tile.burned", "dialogue.choice")
 * and other systems (quests, crime, reputation, UI) react. This keeps choices
 * composable: any system can respond to anything the player does.
 */
export interface GameEvent {
  type: string;
  [key: string]: unknown;
}

export type Handler = (e: GameEvent) => void;

export class EventBus {
  private handlers = new Map<string, Set<Handler>>();
  private queue: GameEvent[] = [];
  private flushing = false;

  on(type: string, handler: Handler): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    set.add(handler);
    return () => set!.delete(handler);
  }

  /** Queue an event; it is dispatched on the next flush (end of tick). */
  emit(type: string, data: Record<string, unknown> = {}): void {
    this.queue.push({ ...data, type });
  }

  flush(): void {
    if (this.flushing) return;
    this.flushing = true;
    let guard = 0;
    try {
      while (this.queue.length > 0) {
        if (++guard > 1000) {
          console.warn('EventBus: too many chained events, dropping the rest', this.queue.slice(0, 5));
          this.queue.length = 0;
          break;
        }
        this.dispatch(this.queue.shift()!);
      }
    } finally {
      this.flushing = false;
    }
  }

  private dispatch(e: GameEvent): void {
    for (const key of [e.type, '*']) {
      const set = this.handlers.get(key);
      if (set) for (const h of [...set]) h(e);
    }
  }
}
