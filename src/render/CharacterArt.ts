import type { Look } from '../data/types';
import { PixelCanvas, shade } from './PixelCanvas';

export type Dir = 'down' | 'up' | 'left' | 'right';
export type SpriteSheet = Record<Dir, HTMLCanvasElement[]>;

const EYE = '#201820';
const BOOT = '#2a2a3a';
const PLATE = '#c8c8d4';

/**
 * Builds a 16x16 chibi ninja with 3 walk frames per direction from a Look.
 * Every character (player, villagers, rogues) is data: swap colours/hair to
 * make a new person. Frame 0 = standing, 1/2 = alternating steps.
 */
export function buildCharacter(look: Look): SpriteSheet {
  const cache = sheetCache.get(JSON.stringify(look));
  if (cache) return cache;
  const sheet: SpriteSheet = { down: [], up: [], left: [], right: [] };
  for (let f = 0; f < 3; f++) {
    sheet.down.push(finish(front(look, f, false)));
    sheet.up.push(finish(front(look, f, true)));
    const side = profile(look, f);
    side.outline();
    sheet.left.push(side.toCanvas());
    sheet.right.push(side.mirrored().toCanvas());
  }
  sheetCache.set(JSON.stringify(look), sheet);
  return sheet;
}

const sheetCache = new Map<string, SpriteSheet>();

function finish(p: PixelCanvas): HTMLCanvasElement {
  p.outline();
  return p.toCanvas();
}

function legs(p: PixelCanvas, look: Look, f: number, lx: number, rx: number, w: number): void {
  const lUp = f === 1 ? 1 : 0;
  const rUp = f === 2 ? 1 : 0;
  p.rect(lx, 12, w, 2 - lUp, look.pants);
  p.rect(rx, 12, w, 2 - rUp, look.pants);
  p.rect(lx, 14 - lUp, w, 1, BOOT);
  p.rect(rx, 14 - rUp, w, 1, BOOT);
}

function front(look: Look, f: number, back: boolean): PixelCanvas {
  const p = new PixelCanvas(16, 16);
  const hair = look.hair;
  const hairDark = shade(hair, -0.12);
  // Body
  p.rect(5, 8, 6, 4, look.outfit);
  p.rect(5, 11, 6, 1, look.trim);
  if (!back) p.rect(7, 8, 2, 3, look.trim);
  // Arms swing opposite to legs.
  const la = f === 2 ? 1 : 0;
  const ra = f === 1 ? 1 : 0;
  p.rect(4, 8, 1, 3 - la, look.outfit);
  p.rect(11, 8, 1, 3 - ra, look.outfit);
  p.set(4, 11 - la, look.skin);
  p.set(11, 11 - ra, look.skin);
  legs(p, look, f, 5, 8, 3);
  // Head
  p.rect(5, 3, 6, 5, look.skin);
  if (look.style !== 'bald') {
    p.rect(4, 2, 8, 2, hair);
    p.rect(4, 3, 1, 3, hairDark);
    p.rect(11, 3, 1, 3, hairDark);
    if (look.style === 'spiky') for (const x of [4, 6, 9, 11]) p.set(x, 1, hair);
    if (look.style === 'short') p.rect(5, 1, 6, 1, hair);
    if (look.style === 'bun') p.rect(7, 0, 2, 2, hair);
    if (look.style === 'long') {
      p.rect(4, 3, 1, 6, hairDark);
      p.rect(11, 3, 1, 6, hairDark);
    }
  }
  if (back) {
    p.rect(5, 3, 6, 4, look.style === 'bald' ? look.skin : hair);
    p.rect(6, 7, 4, 1, look.skin);
    if (look.style === 'long') p.rect(5, 7, 6, 3, hairDark);
  } else {
    p.set(6, 5, EYE);
    p.set(9, 5, EYE);
    if (look.mask) p.rect(5, 6, 6, 2, look.mask);
  }
  if (look.band) {
    p.rect(4, 3, 8, 1, look.band);
    if (!back) p.rect(6, 3, 4, 1, PLATE);
    else {
      p.set(10, 4, look.band);
      p.set(11, 5, look.band);
    }
  }
  return p;
}

function profile(look: Look, f: number): PixelCanvas {
  const p = new PixelCanvas(16, 16);
  const hair = look.hair;
  const hairDark = shade(hair, -0.12);
  // Body (facing left)
  p.rect(6, 8, 4, 4, look.outfit);
  p.rect(6, 11, 4, 1, look.trim);
  // Legs in stride.
  if (f === 0) {
    p.rect(6, 12, 2, 2, look.pants);
    p.rect(8, 12, 2, 2, shade(look.pants, -0.1));
    p.rect(5, 14, 3, 1, BOOT);
    p.rect(8, 14, 2, 1, BOOT);
  } else {
    const fwd = f === 1;
    p.rect(fwd ? 5 : 6, 12, 2, 2, look.pants);
    p.rect(fwd ? 9 : 8, 12, 2, 2, shade(look.pants, -0.1));
    p.rect(fwd ? 4 : 5, 14, 3, 1, BOOT);
    p.rect(fwd ? 9 : 8, 14, 2, 1, BOOT);
  }
  // Arm
  const armX = f === 1 ? 6 : f === 2 ? 8 : 7;
  p.rect(armX, 8, 2, 3, shade(look.outfit, -0.1));
  p.set(armX, 11, look.skin);
  // Head
  p.rect(5, 3, 6, 5, look.skin);
  if (look.style !== 'bald') {
    p.rect(5, 2, 6, 2, hair);
    p.rect(8, 3, 3, 4, hairDark);
    if (look.style === 'spiky') for (const x of [6, 8, 10]) p.set(x, 1, hair);
    if (look.style === 'spiky') p.set(11, 3, hair);
    if (look.style === 'short') p.rect(6, 1, 5, 1, hair);
    if (look.style === 'bun') p.rect(9, 1, 2, 2, hair);
    if (look.style === 'long') p.rect(9, 3, 2, 7, hairDark);
  }
  p.set(6, 5, EYE);
  if (look.mask) p.rect(5, 6, 4, 2, look.mask);
  if (look.band) {
    p.rect(5, 3, 6, 1, look.band);
    p.rect(5, 3, 3, 1, PLATE);
    p.set(11, 4, look.band);
  }
  return p;
}
