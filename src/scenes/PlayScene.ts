import { CHUNK, DAY_LENGTH, HOSTILE_REP, SEED, TILE, VIEW_H, VIEW_W } from '../config';
import { CONTENT } from '../data';
import type { Effect } from '../data/types';
import { Camera } from '../engine/Camera';
import { EventBus } from '../engine/EventBus';
import type { Game, Scene } from '../engine/Game';
import { Actor, Entity, overlaps } from '../entities/Entity';
import { Npc } from '../entities/Npc';
import { Particles } from '../entities/Particles';
import { Player } from '../entities/Player';
import { Lighting } from '../render/Lighting';
import { MapView } from '../render/MapView';
import type { TileArt } from '../render/TileArt';
import { WorldRenderer } from '../render/WorldRenderer';
import { Consequences } from '../systems/Consequences';
import { DialogueRunner } from '../systems/Dialogue';
import { Director } from '../systems/Director';
import { apply, evaluate, type LogicContext } from '../systems/Logic';
import { QuestSystem } from '../systems/Quests';
import { readSave, writeSave, type SaveData } from '../systems/Save';
import { WorldState } from '../systems/WorldState';
import { drawCharacter, drawDefeat, drawDialogue, drawHud, drawJournal, drawMap, drawPause } from '../ui/Hud';
import { STATS } from '../systems/Progression';
import { World } from '../world/World';
import { WorldGen } from '../world/WorldGen';

export type Mode = 'play' | 'dialogue' | 'map' | 'journal' | 'character' | 'pause' | 'dead';

interface Toast {
  text: string;
  color: string;
  t: number;
}

const SIM_RADIUS = VIEW_W * 1.1; // entities further than this from the player are frozen

export class PlayScene implements Scene {
  readonly content = CONTENT;
  readonly bus = new EventBus();
  readonly state: WorldState;
  readonly logicCtx: LogicContext;
  readonly quests: QuestSystem;
  readonly dialogue: DialogueRunner;
  readonly world: World;
  readonly player: Player;
  readonly director: Director;
  readonly consequences: Consequences;
  readonly particles = new Particles();
  readonly camera = new Camera();
  readonly mapView = new MapView();
  private readonly worldRenderer: WorldRenderer;
  private readonly lighting = new Lighting();

  entities: Entity[] = [];
  actors: Actor[] = [];
  mode: Mode = 'play';
  toasts: Toast[] = [];
  banner: { text: string; sub?: string; t: number } | null = null;
  interactTarget: Npc | null = null;
  private currentLandmark: string | undefined;
  statCursor = 0;
  private areaTimer = 0;

  constructor(readonly game: Game, art: TileArt, save?: SaveData) {
    this.state = save ? WorldState.fromJSON(save.state) : this.newState();
    this.logicCtx = { state: this.state, bus: this.bus };
    this.quests = new QuestSystem(this.logicCtx, CONTENT.quests);
    this.dialogue = new DialogueRunner(this.logicCtx, CONTENT.dialogues);
    this.world = new World(new WorldGen(SEED, CONTENT.landmarks, CONTENT.roads));
    this.worldRenderer = new WorldRenderer(this.world, art);
    this.player = new Player(CONTENT.playerLook);
    this.director = new Director(this);
    this.consequences = new Consequences(this);
    this.wireEvents();

    if (save) {
      this.world.loadDiffs(save.diffs);
      Object.assign(this.player, save.player);
      this.currentLandmark = this.world.landmarkAt(Math.floor(save.player.x / TILE), Math.floor(save.player.y / TILE))?.id;
      for (const key of Object.keys(this.state.explored)) {
        const [cx, cy] = key.split(',').map(Number);
        this.mapView.paint(this.world.chunk(cx, cy));
      }
    } else {
      const lm = this.world.gen.landmark('leaf_village')!;
      this.player.x = (lm.spots.center.x + 0.5) * TILE;
      this.player.y = (lm.spots.center.y + 7) * TILE;
      this.player.facing = 'up';
      this.toast('Explore freely. Every choice is remembered.', '#ffdf3a', 6);
      this.toast('Elder Hoshiro waits in the plaza. Esc for controls.', '#f4ecd8', 6);
    }
    this.player.applyStats(this);
    if (!save) this.player.hp = this.player.maxHp;
    this.entities.push(this.player);
    this.camera.snap(this.player.x, this.player.y);
  }

  private newState(): WorldState {
    const s = new WorldState();
    for (const f of CONTENT.factions) s.rep[f.id] = f.startRep;
    s.items = { ryo: 60, med_pack: 2 };
    s.jutsu = ['substitution'];
    s.vars.karma = 0;
    return s;
  }

  // ---------------------------------------------------------------- events

  private wireEvents(): void {
    const b = this.bus;
    b.on('notify', (e) => this.toast(e.text as string, (e.color as string) ?? '#f4ecd8'));
    b.on('item.gained', (e) => this.toast(`+${e.count} ${CONTENT.items[e.id as string]?.name ?? e.id}`, '#ffe08a'));
    b.on('item.lost', (e) => this.toast(`-${e.count} ${CONTENT.items[e.id as string]?.name ?? e.id}`, '#c8a070'));
    b.on('rep.changed', (e) => {
      const f = CONTENT.factions.find((x) => x.id === e.faction);
      const d = e.delta as number;
      this.toast(`${f?.name ?? e.faction} ${d > 0 ? '+' : ''}${d}`, d > 0 ? '#8aff9a' : '#ff8a7a');
    });
    b.on('karma.changed', (e) => {
      const d = e.delta as number;
      if (Math.abs(d) >= 3) this.toast(d > 0 ? 'Karma: Will of Fire' : 'Karma: Shadow', d > 0 ? '#ffb05a' : '#b07aff');
    });
    b.on('jutsu.learned', (e) => this.toast(`Learned ${CONTENT.jutsu[e.id as string].name}!`, '#7ad8ff', 5));
    b.on('quest.started', (e) => this.toast(`New quest: ${e.title}`, '#ffdf3a', 5));
    b.on('quest.updated', (e) => {
      if (e.status === 'success') this.toast(`Quest complete: ${e.title}`, '#ffdf3a', 5);
      else if (e.status === 'failure') this.toast(`Quest failed: ${e.title}`, '#ff7a6a', 5);
    });
    b.on('player.heal', (e) => {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + (e.amount as number));
      this.player.chakra = this.player.maxChakra;
    });
    b.on('xp.gained', (e) => this.toast(`+${e.amount} XP`, '#c8a8ff'));
    b.on('level.up', (e) => {
      const p = this.player;
      p.applyStats(this);
      p.hp = p.maxHp;
      p.chakra = p.maxChakra;
      for (let i = 0; i < 4; i++) this.particles.burst(p.x, p.y - 4 - i * 4, '#ffdf3a', 8);
      this.banner = { text: `Level ${e.level}!`, sub: 'Stat points gained. Press C to spend them.', t: 3.5 };
    });
    b.on('rank.changed', (e) => {
      const r = CONTENT.ranks[e.rank as string];
      this.banner = { text: `Rank: ${r?.name ?? e.rank}`, sub: r?.description, t: 4 };
    });
    b.on('area.discovered', () => this.applyEffect({ xp: 30 }));
    b.on('dialogue.end', () => {
      if (this.mode === 'dialogue') this.mode = 'play';
    });
  }

  toast(text: string, color = '#f4ecd8', seconds = 3): void {
    this.toasts.push({ text, color, t: seconds });
    if (this.toasts.length > 6) this.toasts.shift();
  }

  // ---------------------------------------------------------------- api used by entities/systems

  applyEffect(e: Effect): void {
    apply(e, this.logicCtx);
  }

  addEntity(e: Entity): void {
    this.entities.push(e);
    if (e instanceof Actor) this.actors.push(e);
  }

  /** Hostility is computed from world state every time: choices take effect instantly. */
  isHostile(a: Actor): boolean {
    if (!(a instanceof Npc) || a.dead || a.yielded || a.leaving > 0) return false;
    if (a.aggro) return true;
    if (a.opts.named && this.state.hostileNpcs[a.id]) return true;
    if (a.opts.hostileWhen) return evaluate(a.opts.hostileWhen, this.logicCtx);
    return (this.state.rep[a.faction] ?? 0) <= HOSTILE_REP;
  }

  nearestPlayerSide(from: Actor, range: number): Actor | null {
    let best: Actor | null = null;
    let bd = range;
    for (const a of this.actors) {
      if (a.side !== 'player' || a.dead || a.removed) continue;
      const d = from.distTo(a);
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    return best;
  }

  burnTile(tx: number, ty: number, by: Actor): void {
    const def = this.world.def(tx, ty);
    if (!def.flammable || def.burnsTo === undefined) return;
    this.world.set(tx, ty, def.burnsTo);
    this.particles.fire(tx * TILE + 8, ty * TILE + 8, 10);
    this.particles.smoke(tx * TILE + 8, ty * TILE + 4, 4);
    this.bus.emit('tile.burned', { tx, ty, bySide: by.side });
  }

  startDialogue(id: string, npc?: Npc): void {
    if (this.dialogue.start(id, npc ? { id: npc.id, name: npc.name } : undefined)) this.mode = 'dialogue';
  }

  private findInteractTarget(): Npc | null {
    const box = this.player.frontBox(20);
    let best: Npc | null = null;
    let bd = 30;
    for (const a of this.actors) {
      if (!(a instanceof Npc) || a.dead || !a.talkable) continue;
      const d = this.player.distTo(a);
      if (d < bd && (overlaps(box, a.body) || d < 16)) {
        bd = d;
        best = a;
      }
    }
    return best;
  }

  tryInteract(): void {
    const npc = this.interactTarget;
    if (!npc) return;
    if (this.isHostile(npc)) {
      this.toast(`${npc.name} won't talk to you!`, '#ff7a6a');
      return;
    }
    if (!npc.yielded) npc.faceToward(this.player.x, this.player.y);
    this.startDialogue(npc.currentDialogue!, npc);
  }

  onPlayerDefeated(): void {
    this.mode = 'dead';
    this.dialogue.end();
    this.bus.emit('player.defeated');
  }

  private respawn(): void {
    let lm = this.world.gen.landmark(this.state.respawn);
    if (!lm || (lm.def.faction && (this.state.rep[lm.def.faction] ?? 0) <= HOSTILE_REP)) {
      lm = this.world.gen.landmark('tea_house')!;
    }
    const spot = lm.spots.plaza ?? lm.spots.counter ?? lm.spots.center;
    const p = this.player;
    p.x = (spot.x + 0.5) * TILE;
    p.y = (spot.y + 2) * TILE;
    p.dead = false;
    p.removed = false;
    p.hp = p.maxHp;
    p.chakra = p.maxChakra;
    p.kx = p.ky = 0;
    const lost = Math.floor(this.state.itemCount('ryo') * 0.25);
    if (lost > 0) this.applyEffect({ take: 'ryo', count: lost });
    this.advanceTime(6);
    this.director.reset();
    this.entities = this.entities.filter((e) => !(e instanceof Npc));
    if (!this.entities.includes(p)) this.entities.push(p);
    this.actors = this.entities.filter((e): e is Actor => e instanceof Actor);
    this.camera.snap(p.x, p.y);
    this.mode = 'play';
    this.toast(`You recover at ${lm.def.name}.`, '#f4ecd8', 4);
  }

  // ---------------------------------------------------------------- save/load

  save(): void {
    const data: SaveData = {
      version: 1,
      savedAt: Date.now(),
      state: this.state.toJSON(),
      player: { x: this.player.x, y: this.player.y, hp: this.player.hp, chakra: this.player.chakra, selected: this.player.selected },
      diffs: this.world.serializeDiffs(),
    };
    if (writeSave(data)) this.toast('Game saved.', '#8aff9a');
  }

  // ---------------------------------------------------------------- loop

  private advanceTime(hours: number): void {
    this.state.hour += hours;
    while (this.state.hour >= 24) {
      this.state.hour -= 24;
      this.state.day += 1;
      this.bus.emit('day.new', { day: this.state.day });
    }
  }

  update(dt: number): void {
    const inp = this.game.input;
    this.toasts.forEach((t) => (t.t -= dt));
    this.toasts = this.toasts.filter((t) => t.t > 0);
    if (this.banner) this.banner.t -= dt;

    switch (this.mode) {
      case 'dialogue':
        this.dialogue.update(dt);
        if (inp.pressed('up')) this.dialogue.move(-1);
        if (inp.pressed('down')) this.dialogue.move(1);
        if (inp.pressed('confirm')) this.dialogue.confirm();
        this.bus.flush();
        return;
      case 'map':
      case 'journal':
        if (inp.pressed('map') || inp.pressed('journal') || inp.pressed('back')) {
          const next = inp.pressed('map') && this.mode !== 'map' ? 'map' : inp.pressed('journal') && this.mode !== 'journal' ? 'journal' : 'play';
          this.mode = next;
        }
        return;
      case 'character':
        if (inp.pressed('up')) this.statCursor = (this.statCursor + STATS.length - 1) % STATS.length;
        if (inp.pressed('down')) this.statCursor = (this.statCursor + 1) % STATS.length;
        if ((inp.pressed('confirm') || inp.pressed('right')) && this.state.statPoints > 0) {
          this.state.statPoints -= 1;
          this.state.stats[STATS[this.statCursor].id] += 1;
          const before = this.player.maxHp;
          this.player.applyStats(this);
          this.player.hp += this.player.maxHp - before;
        }
        if (this.game.keyPressed('KeyC') || inp.pressed('back')) this.mode = 'play';
        return;
      case 'pause':
        if (inp.pressed('pause')) this.mode = 'play';
        if (this.game.keyPressed('KeyN')) this.game.newGame();
        return;
      case 'dead':
        this.particles.update(dt);
        if (inp.pressed('confirm')) this.respawn();
        return;
    }

    // --- play mode ---
    if (inp.pressed('pause')) return void (this.mode = 'pause');
    if (inp.pressed('map')) return void (this.mode = 'map');
    if (inp.pressed('journal')) return void (this.mode = 'journal');
    if (this.game.keyPressed('KeyC')) return void (this.mode = 'character');
    if (inp.pressed('save')) this.save();
    if (inp.pressed('load')) return this.game.continueGame();

    this.advanceTime((dt * 24) / DAY_LENGTH);
    this.actors = this.entities.filter((e): e is Actor => e instanceof Actor && !e.removed);
    this.interactTarget = this.findInteractTarget();

    const p = this.player;
    for (const e of this.entities) {
      if (e.removed) continue;
      if (e === p || Math.abs(e.x - p.x) < SIM_RADIUS && Math.abs(e.y - p.y) < SIM_RADIUS) e.update(dt, this);
    }
    this.entities = this.entities.filter((e) => !e.removed || e === p);
    this.separateActors();
    this.particles.update(dt);
    this.director.update(dt);
    this.consequences.update(dt);
    this.trackArea(dt);
    this.camera.follow(p.x, p.y - 8, dt);
    this.bus.flush();
  }

  /** Soft collision so characters don't stack on top of each other. */
  private separateActors(): void {
    const near = this.actors.filter((a) => !a.dead && !a.removed && Math.abs(a.x - this.player.x) < SIM_RADIUS && Math.abs(a.y - this.player.y) < SIM_RADIUS);
    const MIN = 10;
    for (let i = 0; i < near.length; i++) {
      for (let j = i + 1; j < near.length; j++) {
        const a = near[i];
        const b = near[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) >= MIN || Math.abs(dy) >= MIN) continue;
        const d = Math.hypot(dx, dy);
        if (d >= MIN) continue;
        const [nx, ny] = d > 0.01 ? [dx / d, dy / d] : [1, 0];
        const push = (MIN - d) / 2;
        a.moveBy(-nx * push, -ny * push, this.world);
        b.moveBy(nx * push, ny * push, this.world);
      }
    }
  }

  private trackArea(dt: number): void {
    this.areaTimer -= dt;
    if (this.areaTimer > 0) return;
    this.areaTimer = 0.25;
    const tx = Math.floor(this.player.x / TILE);
    const ty = Math.floor(this.player.y / TILE);
    // Reveal every chunk the camera can see on the world map.
    const cpx = CHUNK * TILE;
    for (let cy = Math.floor(this.camera.y / cpx); cy <= Math.floor((this.camera.y + VIEW_H) / cpx); cy++) {
      for (let cx = Math.floor(this.camera.x / cpx); cx <= Math.floor((this.camera.x + VIEW_W) / cpx); cx++) {
        const ck = `${cx},${cy}`;
        if (this.state.explored[ck] || !this.world.inBounds(cx * CHUNK, cy * CHUNK)) continue;
        this.state.explored[ck] = true;
        this.mapView.paint(this.world.chunk(cx, cy));
      }
    }
    this.world.evictCanvases(Math.floor(tx / CHUNK), Math.floor(ty / CHUNK));
    const lm = this.world.landmarkAt(tx, ty);
    if (lm?.id === this.currentLandmark) return;
    this.currentLandmark = lm?.id;
    if (!lm) return;
    const faction = CONTENT.factions.find((f) => f.id === lm.def.faction);
    this.banner = { text: lm.def.name, sub: faction ? `${faction.name} territory` : undefined, t: 3.5 };
    if (!this.state.discovered[lm.id]) {
      this.state.discovered[lm.id] = true;
      this.bus.emit('area.discovered', { id: lm.id });
    }
    if (lm.def.respawn) this.state.respawn = lm.id;
    this.bus.emit('area.entered', { id: lm.id });
  }

  render(): void {
    const r = this.game.renderer;
    const ctx = r.ctx;
    const camX = this.camera.ix;
    const camY = this.camera.iy;
    this.worldRenderer.draw(ctx, camX, camY);

    const visible = this.entities
      .filter((e) => !e.removed && Math.abs(e.x - camX - VIEW_W / 2) < VIEW_W && Math.abs(e.y - camY) < 400)
      .sort((a, b) => a.y - b.y);
    for (const e of visible) e.draw(ctx, camX, camY, this);
    this.particles.draw(ctx, camX, camY);

    const lights = this.worldRenderer.visibleLights(camX, camY);
    lights.push({ x: this.player.x - camX, y: this.player.y - 8 - camY, r: 44 });
    for (const pl of this.particles.lights) lights.push({ x: pl.x - camX, y: pl.y - camY, r: 22 });
    this.lighting.draw(ctx, this.state.hour, lights);

    r.present();
    drawHud(r, this);
    if (this.mode === 'dialogue') drawDialogue(r, this.dialogue);
    else if (this.mode === 'map') drawMap(r, this);
    else if (this.mode === 'journal') drawJournal(r, this);
    else if (this.mode === 'character') drawCharacter(r, this);
    else if (this.mode === 'pause') drawPause(r);
    else if (this.mode === 'dead') drawDefeat(r);
  }

  static hasSave(): boolean {
    return readSave() !== null;
  }
}
