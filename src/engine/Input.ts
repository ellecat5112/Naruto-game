export type Action =
  | 'up' | 'down' | 'left' | 'right' | 'run'
  | 'attack' | 'jutsu' | 'cycle' | 'interact' | 'item' | 'read'
  | 'map' | 'journal' | 'save' | 'load' | 'pause'
  | 'confirm' | 'back';

/** Rebindable key map (KeyboardEvent.code values). */
export const BINDINGS: Record<Action, string[]> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  attack: ['KeyJ'],
  jutsu: ['KeyK'],
  cycle: ['Tab'],
  interact: ['KeyE'],
  item: ['KeyH'],
  read: ['KeyU'],
  map: ['KeyM'],
  journal: ['KeyL'],
  save: ['F5'],
  load: ['F9'],
  pause: ['Escape', 'KeyP'],
  confirm: ['Enter', 'Space', 'KeyE', 'KeyJ'],
  back: ['Escape', 'Backspace'],
};

const PREVENT = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F5', 'F9']);

export class Input {
  private held = new Set<string>();
  private pending = new Set<string>();
  private pressedNow = new Set<string>();

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!this.held.has(e.code)) this.pending.add(e.code);
      this.held.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }

  /** Call once at the start of each simulation tick. */
  tick(): void {
    this.pressedNow = this.pending;
    this.pending = new Set();
  }

  isHeld(a: Action): boolean {
    return BINDINGS[a].some((k) => this.held.has(k));
  }

  pressed(a: Action): boolean {
    return BINDINGS[a].some((k) => this.pressedNow.has(k));
  }

  /** Consume a press so that two handlers in one tick don't both react. */
  consume(a: Action): void {
    for (const k of BINDINGS[a]) this.pressedNow.delete(k);
  }
}
