import { TICK } from '../config';
import { TileArt } from '../render/TileArt';
import { PlayScene } from '../scenes/PlayScene';
import { TitleScene } from '../scenes/TitleScene';
import { readSave } from '../systems/Save';
import { Input } from './Input';
import { Renderer } from './Renderer';

export interface Scene {
  update(dt: number): void;
  render(): void;
}

/** Owns the loop: fixed-timestep simulation, one render per animation frame. */
export class Game {
  readonly renderer: Renderer;
  readonly input: Input;
  readonly art = new TileArt();
  scene: Scene;
  private acc = 0;
  private last = 0;
  private rawKeys = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.input = new Input(window);
    window.addEventListener('keydown', (e) => this.rawKeys.add(e.code));
    this.scene = new TitleScene(this);
  }

  keyPressed(code: string): boolean {
    return this.rawKeys.has(code);
  }

  newGame(): void {
    this.scene = new PlayScene(this, this.art);
  }

  continueGame(): void {
    const save = readSave();
    this.scene = save ? new PlayScene(this, this.art, save) : new PlayScene(this, this.art);
    if (save && this.scene instanceof PlayScene) this.scene.toast('Game loaded.', '#8aff9a');
  }

  start(): void {
    const frame = (now: number) => {
      const dt = Math.min(0.25, (now - (this.last || now)) / 1000);
      this.last = now;
      this.acc += dt;
      while (this.acc >= TICK) {
        this.input.tick();
        this.scene.update(TICK);
        this.rawKeys.clear();
        this.acc -= TICK;
      }
      this.scene.render();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
