import { VIEW_H, VIEW_W } from '../config';

export interface TextOpts {
  color?: string;
  size?: number;
  align?: CanvasTextAlign;
  shadow?: boolean;
  alpha?: number;
}

/**
 * Two-layer renderer:
 *  - `ctx` is a tiny VIEW_W x VIEW_H canvas where the pixel-art world is drawn.
 *  - it is blitted to the window canvas at an integer scale (crisp pixels),
 *  - UI helpers then draw text/panels on the window canvas in *virtual* pixel
 *    units so text stays sharp while layout matches the pixel grid.
 */
export class Renderer {
  readonly view: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly sctx: CanvasRenderingContext2D;
  scale = 1;

  constructor(readonly screen: HTMLCanvasElement) {
    this.view = document.createElement('canvas');
    this.view.width = VIEW_W;
    this.view.height = VIEW_H;
    this.ctx = this.view.getContext('2d')!;
    this.sctx = screen.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    this.scale = Math.max(1, Math.floor(fit));
    this.screen.width = VIEW_W * this.scale;
    this.screen.height = VIEW_H * this.scale;
    // If the window is smaller than 1x, let CSS shrink it.
    const cssScale = fit < 1 ? fit : this.scale;
    this.screen.style.width = `${VIEW_W * cssScale}px`;
    this.screen.style.height = `${VIEW_H * cssScale}px`;
  }

  present(): void {
    const s = this.sctx;
    s.imageSmoothingEnabled = false;
    s.drawImage(this.view, 0, 0, this.screen.width, this.screen.height);
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    const k = this.scale;
    this.sctx.fillStyle = color;
    this.sctx.fillRect(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k));
  }

  panel(x: number, y: number, w: number, h: number, alpha = 0.88): void {
    this.rect(x, y, w, h, `rgba(12, 10, 24, ${alpha})`);
    this.rect(x, y, w, 1, '#e8a33c');
    this.rect(x, y + h - 1, w, 1, '#e8a33c');
    this.rect(x, y, 1, h, '#e8a33c');
    this.rect(x + w - 1, y, 1, h, '#e8a33c');
  }

  font(size: number): string {
    return `bold ${size * this.scale}px "Courier New", ui-monospace, monospace`;
  }

  text(str: string, x: number, y: number, o: TextOpts = {}): void {
    const s = this.sctx;
    const k = this.scale;
    s.save();
    s.globalAlpha = o.alpha ?? 1;
    s.font = this.font(o.size ?? 7);
    s.textAlign = o.align ?? 'left';
    s.textBaseline = 'top';
    if (o.shadow !== false) {
      s.fillStyle = 'rgba(0,0,0,0.85)';
      s.fillText(str, x * k + Math.max(1, k / 2), y * k + Math.max(1, k / 2));
    }
    s.fillStyle = o.color ?? '#f4ecd8';
    s.fillText(str, x * k, y * k);
    s.restore();
  }

  /** Width of a string in virtual pixels. */
  measure(str: string, size = 7): number {
    this.sctx.font = this.font(size);
    return this.sctx.measureText(str).width / this.scale;
  }

  /** Truncate with an ellipsis to fit a width in virtual pixels. */
  fit(str: string, maxW: number, size = 7): string {
    if (this.measure(str, size) <= maxW) return str;
    let out = str;
    while (out.length > 1 && this.measure(`${out}...`, size) > maxW) out = out.slice(0, -1);
    return `${out.trimEnd()}...`;
  }

  /** Greedy word wrap in virtual pixels. */
  wrap(str: string, maxW: number, size = 7): string[] {
    const lines: string[] = [];
    for (const para of str.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const test = line ? `${line} ${word}` : word;
        if (this.measure(test, size) > maxW && line) {
          lines.push(line);
          line = word;
        } else line = test;
      }
      lines.push(line);
    }
    return lines;
  }
}
