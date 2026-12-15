import { CONTENT } from '../data';
import { SEED, TILE, VIEW_H, VIEW_W } from '../config';
import type { Game, Scene } from '../engine/Game';
import { WorldRenderer } from '../render/WorldRenderer';
import { readSave } from '../systems/Save';
import { World } from '../world/World';
import { WorldGen } from '../world/WorldGen';

export class TitleScene implements Scene {
  private world = new World(new WorldGen(SEED, CONTENT.landmarks, CONTENT.roads));
  private wr: WorldRenderer;
  private t = 0;
  private sel = 0;
  private options: { label: string; run: () => void }[];

  constructor(private game: Game) {
    this.wr = new WorldRenderer(this.world, game.art);
    this.options = [];
    if (readSave()) this.options.push({ label: 'Continue', run: () => game.continueGame() });
    this.options.push({ label: 'New Game', run: () => game.newGame() });
  }

  update(dt: number): void {
    this.t += dt;
    const inp = this.game.input;
    if (inp.pressed('up')) this.sel = (this.sel + this.options.length - 1) % this.options.length;
    if (inp.pressed('down')) this.sel = (this.sel + 1) % this.options.length;
    if (inp.pressed('confirm')) this.options[this.sel].run();
  }

  render(): void {
    const r = this.game.renderer;
    const leaf = CONTENT.landmarks[0];
    const camX = Math.round(leaf.x * TILE - VIEW_W / 2 + Math.sin(this.t * 0.1) * 120);
    const camY = Math.round(leaf.y * TILE - VIEW_H / 2 + Math.cos(this.t * 0.07) * 80);
    this.wr.draw(r.ctx, camX, camY);
    r.ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
    r.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    r.present();
    r.text('SHINOBI WORLD', VIEW_W / 2, 48, { size: 22, align: 'center', color: '#f08a24' });
    r.text('an open-world ninja RPG', VIEW_W / 2, 76, { size: 7, align: 'center', color: '#f4ecd8' });
    this.options.forEach((o, i) => {
      const sel = i === this.sel;
      r.text(`${sel ? '> ' : '  '}${o.label}`, VIEW_W / 2, 120 + i * 14, { size: 9, align: 'center', color: sel ? '#ffdf3a' : '#c8bcd8' });
    });
    r.text('Arrows to choose, Enter to start', VIEW_W / 2, VIEW_H - 18, { size: 6, align: 'center', color: '#8a8098' });
  }
}
