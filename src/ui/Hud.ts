import { TILE, VIEW_H, VIEW_W, WORLD_TILES } from '../config';
import type { Renderer } from '../engine/Renderer';
import type { DialogueRunner } from '../systems/Dialogue';
import type { PlayScene } from '../scenes/PlayScene';
import { STATS, derive, xpToNext } from '../systems/Progression';

const GOLD = '#e8a33c';
const DIM = '#8a8098';

function bar(r: Renderer, x: number, y: number, w: number, frac: number, color: string): void {
  r.rect(x - 1, y - 1, w + 2, 6, '#0c0a18');
  r.rect(x, y, w, 4, '#2a2438');
  r.rect(x, y, Math.max(0, w * Math.min(1, frac)), 4, color);
  r.rect(x, y, Math.max(0, w * Math.min(1, frac)), 1, 'rgba(255,255,255,0.35)');
}

function clock(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function drawHud(r: Renderer, g: PlayScene): void {
  const p = g.player;
  const s = g.state;
  // Vitals
  r.text('HP', 6, 5, { size: 6, color: '#ff9a8a' });
  bar(r, 18, 6, 70, p.hp / p.maxHp, '#e84a3a');
  r.text('CK', 6, 13, { size: 6, color: '#8ab8ff' });
  bar(r, 18, 14, 70, p.chakra / p.maxChakra, '#3a7ae8');
  // Level, rank and XP
  const rank = g.content.ranks[s.rank]?.name ?? s.rank;
  r.text(`Lv ${s.level} ${rank}${s.statPoints ? `  +${s.statPoints} [C]` : ''}`, 6, 21, { size: 6, color: s.statPoints ? '#ffdf3a' : '#e8dcc8' });
  r.rect(6, 28, 82, 2, '#2a2438');
  r.rect(6, 28, 82 * Math.min(1, s.xp / xpToNext(s.level)), 2, '#b08aff');
  const jid = s.jutsu[p.selected];
  if (jid) {
    const j = g.content.jutsu[jid];
    const ready = p.jutsuCd <= 0 && p.chakra >= j.cost;
    r.text(`[K] ${j.name} (${j.cost})${s.jutsu.length > 1 ? '  Tab' : ''}`, 6, 33, { size: 6, color: ready ? '#f4ecd8' : DIM });
  }
  // Objective tracker: most recently updated active quest.
  const active = Object.entries(s.quests).filter(([, q]) => q.status === 'active');
  const tracked = active[active.length - 1];
  if (tracked) {
    const stage = g.quests.current(tracked[0]);
    r.text(g.quests.title(tracked[0]), 6, 43, { size: 6, color: GOLD });
    r.wrap(stage?.objective ?? '', 150, 6).forEach((line, i) => r.text(line, 6, 50 + i * 7, { size: 6 }));
  }
  // Clock & karma
  const night = s.isNight();
  r.text(`Day ${s.day}  ${clock(s.hour)}`, VIEW_W - 6, 5, { size: 6, align: 'right', color: night ? '#a8b8ff' : '#ffe0a0' });
  r.text(s.karmaTitle(), VIEW_W - 6, 13, { size: 6, align: 'right', color: s.karma >= 15 ? '#ffb05a' : s.karma <= -15 ? '#b07aff' : DIM });
  // Inventory
  r.text(`Ryo ${s.itemCount('ryo')}   Med x${s.itemCount('med_pack')} [H]${s.itemCount('forbidden_scroll') ? '   Scroll [U]' : ''}`, 6, VIEW_H - 10, { size: 6 });
  r.text('M map  L journal  C ninja  Esc menu', VIEW_W - 6, VIEW_H - 10, { size: 6, align: 'right', color: DIM });

  // Interaction prompt
  const npc = g.interactTarget;
  if (npc && g.mode === 'play') {
    const x = npc.x - g.camera.ix;
    const y = npc.y - 26 - g.camera.iy;
    const label = g.isHostile(npc) ? npc.name : `[E] ${npc.name}`;
    r.text(label, x, y, { size: 6, align: 'center', color: g.isHostile(npc) ? '#ff7a6a' : '#fff6c0' });
  }

  // Toasts
  g.toasts.forEach((t, i) => {
    const a = Math.min(1, t.t / 0.5);
    r.text(t.text, VIEW_W - 6, 24 + i * 8, { size: 6, align: 'right', color: t.color, alpha: a });
  });

  // Area banner
  if (g.banner && g.banner.t > 0) {
    const a = Math.min(1, g.banner.t / 0.6, (3.5 - g.banner.t) / 0.4 + 0.01);
    r.text(g.banner.text, VIEW_W / 2, 52, { size: 11, align: 'center', color: '#fff6dc', alpha: Math.max(0, a) });
    if (g.banner.sub) r.text(g.banner.sub, VIEW_W / 2, 66, { size: 6, align: 'center', color: GOLD, alpha: Math.max(0, a) });
  }
}

export function drawDialogue(r: Renderer, d: DialogueRunner): void {
  const w = VIEW_W - 24;
  const textLines = r.wrap(d.text, w - 16, 7);
  const choiceLines = d.fullyShown ? d.choices.map((c) => r.wrap(c.label, w - 28, 7)) : [];
  const nChoice = choiceLines.reduce((n, l) => n + l.length, 0);
  const h = 18 + textLines.length * 9 + (nChoice ? nChoice * 9 + 5 : 0) + 4;
  const x = 12;
  const y = VIEW_H - h - 8;
  r.panel(x, y, w, h, 0.93);
  if (d.speaker) {
    const sw = r.measure(d.speaker, 7) + 10;
    r.panel(x + 6, y - 7, sw, 12, 1);
    r.text(d.speaker, x + 11, y - 5, { size: 7, color: GOLD });
  }
  // Typewriter reveal across wrapped lines.
  let left = Math.floor(d.revealed);
  textLines.forEach((line, i) => {
    const shown = line.slice(0, Math.max(0, left));
    left -= line.length + 1;
    r.text(shown, x + 8, y + 9 + i * 9, { size: 7 });
  });
  let cy = y + 13 + textLines.length * 9;
  d.choices.forEach((c, i) => {
    if (!d.fullyShown) return;
    const sel = i === d.selected;
    choiceLines[i].forEach((line, j) => {
      if (j === 0 && sel) r.text('>', x + 10, cy, { size: 7, color: GOLD });
      r.text(line, x + 20, cy, { size: 7, color: !c.enabled ? '#6a6078' : sel ? '#fff6c0' : '#c8bcd8' });
      cy += 9;
    });
  });
  if (d.fullyShown && d.choices.length === 0 && Math.floor(performance.now() / 400) % 2) {
    r.text('v', x + w - 12, y + h - 10, { size: 7, color: GOLD });
  }
}

export function drawMap(r: Renderer, g: PlayScene): void {
  r.rect(0, 0, VIEW_W, VIEW_H, 'rgba(5,4,12,0.75)');
  const size = VIEW_H - 30;
  const x = (VIEW_W - size) / 2;
  const y = 18;
  r.panel(x - 3, y - 3, size + 6, size + 6, 1);
  const k = r.scale;
  r.sctx.imageSmoothingEnabled = false;
  r.sctx.drawImage(g.mapView.canvas, x * k, y * k, size * k, size * k);
  const toMap = (tx: number, ty: number) => [x + (tx / WORLD_TILES) * size, y + (ty / WORLD_TILES) * size];
  // Quest leads are marked even if undiscovered.
  const leads = new Set<string>();
  for (const [id, q] of Object.entries(g.state.quests)) {
    const m = q.status === 'active' ? g.content.quests[id].stages[q.stage].marker : undefined;
    if (m) leads.add(m);
  }
  for (const lm of g.world.gen.landmarks) {
    const known = g.state.discovered[lm.id];
    if (!known && !leads.has(lm.id)) continue;
    const [mx, my] = toMap(lm.def.x, lm.def.y);
    r.rect(mx - 2, my - 2, 4, 4, leads.has(lm.id) ? '#ffdf3a' : '#f4ecd8');
    r.rect(mx - 1, my - 1, 2, 2, '#1a1222');
    r.text(known ? lm.def.name : '???', mx, my + 3, { size: 5, align: 'center', color: leads.has(lm.id) ? '#ffdf3a' : '#f4ecd8' });
  }
  const [px, py] = toMap(g.player.x / TILE, g.player.y / TILE);
  if (Math.floor(performance.now() / 250) % 2) r.rect(px - 1.5, py - 1.5, 3, 3, '#ff3a3a');
  r.text('WORLD MAP', VIEW_W / 2, 6, { size: 8, align: 'center', color: GOLD });
  r.text('Yellow: quest lead', x + size + 8, y, { size: 5, color: '#ffdf3a' });
  r.text('Red: you', x + size + 8, y + 7, { size: 5, color: '#ff7a7a' });
}

export function drawJournal(r: Renderer, g: PlayScene): void {
  r.rect(0, 0, VIEW_W, VIEW_H, 'rgba(5,4,12,0.75)');
  r.panel(12, 10, VIEW_W - 24, VIEW_H - 20, 0.96);
  r.text('JOURNAL', VIEW_W / 2, 15, { size: 8, align: 'center', color: GOLD });
  let y = 28;
  const quests = Object.entries(g.state.quests).reverse();
  if (quests.length === 0) r.text('No quests yet. Talk to people; explore.', 22, y, { size: 6, color: DIM });
  for (const [id, q] of quests) {
    if (y > VIEW_H - 40) break;
    const status = q.status === 'active' ? '' : q.status === 'success' ? '  [done]' : '  [failed]';
    r.text(`${g.quests.title(id)}${status}`, 22, y, { size: 7, color: q.status === 'active' ? '#fff6c0' : DIM });
    y += 9;
    const lines = r.wrap(g.content.quests[id].stages[q.stage].objective, 230, 6);
    for (const l of lines) {
      r.text(l, 28, y, { size: 6 });
      y += 7;
    }
    y += 4;
  }
  // Right column: standing with the world.
  const cx = VIEW_W - 130;
  r.text('Reputation', cx, 28, { size: 7, color: GOLD });
  g.content.factions.forEach((f, i) => {
    const v = g.state.rep[f.id] ?? 0;
    const label = v <= -50 ? 'Hostile' : v < -10 ? 'Wary' : v < 30 ? 'Neutral' : v < 60 ? 'Friendly' : 'Allied';
    r.text(`${f.name}`, cx, 38 + i * 14, { size: 6 });
    r.text(`${label} (${v})`, cx, 44 + i * 14, { size: 5, color: v <= -50 ? '#ff7a6a' : v >= 30 ? '#8aff9a' : DIM });
  });
  const ky = 38 + g.content.factions.length * 14 + 6;
  r.text('Karma', cx, ky, { size: 7, color: GOLD });
  r.text(`${g.state.karmaTitle()} (${g.state.karma})`, cx, ky + 10, { size: 6 });
  r.text('Jutsu', cx, ky + 22, { size: 7, color: GOLD });
  g.state.jutsu.forEach((j, i) => r.text(g.content.jutsu[j].name, cx, ky + 32 + i * 7, { size: 6 }));
}

export function drawPause(r: Renderer): void {
  r.rect(0, 0, VIEW_W, VIEW_H, 'rgba(5,4,12,0.8)');
  r.panel(VIEW_W / 2 - 120, 22, 240, 180, 0.96);
  r.text('PAUSED', VIEW_W / 2, 30, { size: 9, align: 'center', color: GOLD });
  const rows = [
    ['WASD / Arrows', 'Move'], ['Shift', 'Run'], ['J', 'Attack / slash grass'], ['K', 'Use jutsu'],
    ['Tab', 'Cycle jutsu'], ['E', 'Talk / interact'], ['H', 'Use med pack'], ['U', 'Read scroll'],
    ['M / L / C', 'Map / Journal / Ninja'], ['F5 / F9', 'Save / Load'], ['Esc', 'Resume'],
  ];
  rows.forEach(([k, v], i) => {
    r.text(k, VIEW_W / 2 - 96, 46 + i * 11, { size: 7, color: '#fff6c0' });
    r.text(v, VIEW_W / 2 - 10, 46 + i * 11, { size: 7 });
  });
  r.text('Water-walking drains chakra. Everyone can be fought. Witnesses remember.', VIEW_W / 2, 176, { size: 5, align: 'center', color: DIM });
  r.text('Press N for a new game', VIEW_W / 2, 186, { size: 5, align: 'center', color: DIM });
}

export function drawDefeat(r: Renderer): void {
  r.rect(0, 0, VIEW_W, VIEW_H, 'rgba(40,0,0,0.6)');
  r.text('DEFEATED', VIEW_W / 2, VIEW_H / 2 - 20, { size: 14, align: 'center', color: '#ff6a5a' });
  r.text('You wake up later, somewhere safe... and lighter in the purse.', VIEW_W / 2, VIEW_H / 2 + 2, { size: 6, align: 'center' });
  r.text('Press Enter', VIEW_W / 2, VIEW_H / 2 + 16, { size: 6, align: 'center', color: GOLD });
}

export function drawCharacter(r: Renderer, g: PlayScene): void {
  const s = g.state;
  const d = derive(s);
  r.rect(0, 0, VIEW_W, VIEW_H, 'rgba(5,4,12,0.75)');
  r.panel(12, 10, VIEW_W - 24, VIEW_H - 20, 0.96);
  const rank = g.content.ranks[s.rank];
  r.text('NINJA', VIEW_W / 2, 15, { size: 8, align: 'center', color: GOLD });
  r.text(`${rank?.name ?? s.rank}  -  Level ${s.level}`, 24, 28, { size: 8, color: '#fff6c0' });
  r.text(rank?.description ?? '', 24, 39, { size: 6, color: DIM });
  r.text(`XP ${s.xp} / ${xpToNext(s.level)}`, 24, 48, { size: 6 });
  r.rect(24, 56, 150, 3, '#2a2438');
  r.rect(24, 56, 150 * Math.min(1, s.xp / xpToNext(s.level)), 3, '#b08aff');

  r.text(s.statPoints > 0 ? `${s.statPoints} point${s.statPoints > 1 ? 's' : ''} to spend` : 'No points to spend', 24, 66, {
    size: 6, color: s.statPoints > 0 ? '#ffdf3a' : DIM,
  });
  STATS.forEach((st, i) => {
    const y = 78 + i * 18;
    const sel = i === g.statCursor;
    if (sel) r.rect(20, y - 2, 175, 16, 'rgba(232,163,60,0.15)');
    r.text(`${sel ? '>' : ' '} ${st.name}`, 22, y, { size: 7, color: sel ? '#fff6c0' : '#c8bcd8' });
    r.text(String(s.stats[st.id]), 150, y, { size: 7, align: 'right', color: GOLD });
    if (sel && s.statPoints > 0) r.text('+', 162, y, { size: 7, color: '#8aff9a' });
    r.text(st.description, 30, y + 8, { size: 5, color: DIM });
  });

  const cx = 220;
  r.text('Combat', cx, 28, { size: 7, color: GOLD });
  const rows: [string, string][] = [
    ['Max HP', String(d.maxHp)],
    ['Max chakra', String(d.maxChakra)],
    ['Chakra regen', `${d.chakraRegen.toFixed(1)}/s`],
    ['Melee damage', String(d.meleeDamage)],
    ['Jutsu power', `${Math.round(d.jutsuPower * 100)}%`],
    ['Move speed', String(Math.round(d.speed))],
  ];
  rows.forEach(([k, v], i) => {
    r.text(k, cx, 40 + i * 9, { size: 6 });
    r.text(v, VIEW_W - 26, 40 + i * 9, { size: 6, align: 'right', color: '#fff6c0' });
  });
  r.text('Jutsu', cx, 100, { size: 7, color: GOLD });
  s.jutsu.forEach((j, i) => {
    const def = g.content.jutsu[j];
    r.text(`${def.name} (${def.cost})`, cx, 111 + i * 14, { size: 6 });
    r.text(r.fit(def.description, VIEW_W - 30 - cx, 5), cx + 4, 117 + i * 14, { size: 5, color: DIM });
  });
  r.text('Up/Down choose   Enter spend   C close', VIEW_W / 2, VIEW_H - 18, { size: 5, align: 'center', color: DIM });
}
