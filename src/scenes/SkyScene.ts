import Phaser from 'phaser';
import { sfx, unlockAudio } from '../audio/sfx';
import { MUSIC, playTrack } from '../audio/tracks';
import { H, STEP, W } from '../config';
import { GOAL, newFactory, short } from '../core/factory';
import { persist, save } from '../core/save';
import { clock } from '../core/score';
import { EYE, QUESTIONS, SHIP, SWEEP, Sky, foeR, type SkyEvent } from '../core/sky';
import { ENDING } from '../core/story';
import { COLORS, button, cipherText, reducedMotion, setupCamera, text } from '../gfx/ui';
import { Thumb } from '../input/thumb';
import { tell } from './route';

const KEYBOARD_SPEED = 230;
/** Une défaite rend cette part du tas : le reste retombe trop loin. */
const BACK = 0.5;
const PLATES = [0xffd75e, 0x7de8e0, 0xf5873a, 0xf58ac4, 0xff5a4d];

/** Acte 4 : la raquette vole, le tas de balles sert de munitions et de vie. */
export class SkyScene extends Phaser.Scene {
  private sky!: Sky;
  /** Essai depuis le menu : le tas est prêté, rien n'est enregistré. */
  private trial = false;
  private accumulator = 0;
  private paused = false;
  private over = false;
  private calm = false;
  private g!: Phaser.GameObjects.Graphics;
  private stars!: Phaser.GameObjects.Graphics;
  private field: { x: number; y: number; v: number }[] = [];
  private count!: Phaser.GameObjects.BitmapText;
  private bar!: Phaser.GameObjects.Rectangle;
  private foeBar!: Phaser.GameObjects.Rectangle;
  private asks: Phaser.GameObjects.GameObject[] = [];
  private shards!: Phaser.GameObjects.Particles.ParticleEmitter;
  private menu: Phaser.GameObjects.GameObject[] = [];
  private entry = 0;
  private ring = 0;
  private keys?: Record<'left' | 'right' | 'up' | 'down', Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Sky');
  }

  create({ stock }: { stock?: number } = {}): void {
    this.trial = stock !== undefined;
    this.sky = new Sky(Date.now() >>> 0, stock ?? Math.max(GOAL, Math.floor(save.factory?.balls ?? GOAL)));
    this.accumulator = 0;
    this.paused = this.over = false;
    this.calm = reducedMotion();
    this.asks = [];
    this.menu = [];
    this.entry = 0;
    this.ring = 0;
    setupCamera(this);
    playTrack(MUSIC.fights[2]);
    this.add.rectangle(0, 0, W, H, 0x101428).setOrigin(0);
    this.add.rectangle(0, 300, W, 132, 0x1c2444).setOrigin(0);
    this.field = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 20 + Math.random() * 90 }));
    this.stars = this.add.graphics();
    this.g = this.add.graphics().setDepth(2);
    this.shards = this.add.particles(0, 0, 'dot', { speed: { min: 25, max: 110 }, lifespan: { min: 200, max: 460 }, scale: { start: 1.6, end: 0.4 }, emitting: false }).setDepth(3);
    this.add.rectangle(0, 0, W, 28, COLORS.dark, 0.8).setOrigin(0).setDepth(8);
    this.count = text(this, 10, 9, '', { origin: [0, 0.5], color: COLORS.gold }).setDepth(9);
    this.add.rectangle(10, 20, 170, 5, 0x3a3240).setOrigin(0, 0.5).setDepth(9);
    this.bar = this.add.rectangle(10, 20, 170, 5, COLORS.gold).setOrigin(0, 0.5).setDepth(9);
    this.foeBar = this.add.rectangle(20, 34, 200, 4, COLORS.red).setOrigin(0, 0.5).setDepth(9).setVisible(false);
    const pause = this.add.graphics().setDepth(9);
    pause.fillStyle(COLORS.ink).fillRect(222, 9, 3, 10).fillRect(228, 9, 3, 10);
    const touch = matchMedia('(pointer: coarse)').matches;
    const how = text(this, 120, 250, `${touch ? 'Glisse pour voler' : 'Souris ou flèches'}\n${touch ? 'Vers le haut' : 'Clic ou espace'} : renvoie\nles tirs proches`, { origin: [0.5, 0.5], align: 'center' }).setDepth(9);
    this.tweens.add({ targets: how, alpha: 0, delay: 3600, duration: 500, onComplete: () => how.destroy() });
    this.listen();
  }

  private listen(): void {
    const toGame = (e: PointerEvent) => {
      const r = this.game.canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const thumb = new Thumb();
    const live = () => !this.paused && !this.over;
    const move = (e: PointerEvent) => {
      if (!live() || !e.isPrimary) return;
      const p = toGame(e);
      if (e.pointerType === 'mouse') {
        this.sky.move(p.x - this.sky.ship.x, p.y - this.sky.ship.y);
        return;
      }
      if (!thumb.down) return;
      const { dx, dy, flick } = thumb.drag(p.x, p.y, performance.now());
      this.sky.move(dx, dy);
      if (flick) this.sky.sweep();
    };
    const down = (e: PointerEvent) => {
      unlockAudio();
      const p = toGame(e);
      if (live() && p.x > 205 && p.y < 34) {
        this.pause(true);
        return;
      }
      if (!live()) return;
      if (!e.isPrimary || e.pointerType === 'mouse') this.sky.sweep();
      else thumb.press(p.x, p.y, performance.now());
    };
    const up = (e: PointerEvent) => {
      if (e.isPrimary && thumb.release(performance.now()) && live()) this.sky.sweep();
    };
    const leave = () => this.pause(true);
    const hide = () => { if (document.hidden) leave(); };
    const on = { pointermove: move, pointerdown: down, pointerup: up, pointercancel: up } as const;
    for (const [k, fn] of Object.entries(on)) addEventListener(k as 'pointermove', fn);
    addEventListener('blur', leave);
    document.addEventListener('visibilitychange', hide);
    this.events.once('shutdown', () => {
      for (const [k, fn] of Object.entries(on)) removeEventListener(k as 'pointermove', fn);
      removeEventListener('blur', leave);
      document.removeEventListener('visibilitychange', hide);
    });
    const kb = this.input.keyboard;
    if (!kb) return;
    this.keys = kb.addKeys({ left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN' }) as SkyScene['keys'];
    kb.on('keydown-SPACE', () => live() && this.sky.sweep());
    kb.on('keydown-ESC', () => this.pause(!this.paused));
    kb.on('keydown-P', () => this.pause(!this.paused));
  }

  private overlay(build: () => void): void {
    const before = new Set(this.children.list);
    this.add.rectangle(0, 0, W, H, COLORS.dark, 0.84).setOrigin(0).setInteractive();
    build();
    this.menu = this.children.list.filter((o) => !before.has(o));
    this.menu.forEach((o) => (o as Phaser.GameObjects.Image).setDepth(20));
  }

  private pause(on: boolean): void {
    if (this.over || on === this.paused) return;
    this.paused = on;
    if (!on) {
      const old = this.menu;
      this.menu = [];
      this.time.delayedCall(20, () => old.forEach((o) => o.destroy()));
      return;
    }
    this.overlay(() => {
      text(this, 120, 130, 'Pause', { scale: 2, origin: [0.5, 0.5], color: COLORS.gold });
      text(this, 120, 164, 'Partir garde ton tas.', { origin: [0.5, 0.5], color: COLORS.dim });
      button(this, 200, 'Reprendre', () => this.pause(false));
      button(this, 240, this.trial ? 'Menu' : 'La fabrique', () => this.scene.start(this.trial ? 'Title' : 'Factory'));
    });
  }

  update(_t: number, ms: number): void {
    if (this.paused) return;
    const dt = Math.min(ms / 1000, 0.05);
    if (!this.over) {
      const k = this.keys;
      if (k) this.sky.move((Number(k.right.isDown) - Number(k.left.isDown)) * KEYBOARD_SPEED * dt, (Number(k.down.isDown) - Number(k.up.isDown)) * KEYBOARD_SPEED * dt);
      this.accumulator += dt;
      while (this.accumulator >= STEP) {
        this.accumulator -= STEP;
        this.sky.step();
      }
      for (const e of this.sky.events.splice(0)) this.handle(e);
    }
    this.draw(dt);
  }

  private burst(x: number, y: number, color: number, n: number): void {
    this.shards.setParticleTint(color);
    this.shards.emitParticleAt(x, y, this.calm ? Math.ceil(n / 3) : n);
  }

  private handle(e: SkyEvent): void {
    switch (e.type) {
      case 'hit': sfx.hit(); this.burst(e.x, e.y, 0xffffff, 1); break;
      case 'break': sfx.break(0); this.burst(e.x, e.y, 0xc9a06a, 10); break;
      case 'spit': sfx.spit(); break;
      case 'sweep': sfx.swing(); this.ring = 1; break;
      case 'back': sfx.smash(); this.burst(e.x, e.y, COLORS.gold, 4); break;
      case 'gain': sfx.coin(); this.burst(e.x, e.y, COLORS.gold, 8); break;
      case 'hurt':
        sfx.lose();
        this.burst(e.x, e.y, 0xfff6e0, 30);
        if (!this.calm) this.cameras.main.shake(140, 0.008);
        break;
      case 'plate': this.ask(e.stage); break;
      case 'down':
        sfx.nuke();
        this.burst(EYE.x, EYE.y, PLATES[e.stage], 50);
        if (!this.calm) this.cameras.main.shake(400, 0.01);
        break;
      case 'won':
      case 'lost': this.finish(e.type === 'won'); break;
    }
  }

  /** La plaque suivante descend, avec sa question. */
  private ask(stage: number): void {
    sfx.phase();
    this.entry = 1;
    this.asks.forEach((o) => o.destroy());
    const str = stage < 4 ? `{${QUESTIONS[stage]}}` : 'L\'oeil est nu';
    this.asks = [cipherText(this, 120, 170, str, { origin: [0.5, 0.5], color: PLATES[stage] }).setDepth(9)];
    this.tweens.add({ targets: this.asks, alpha: 0, delay: 2200, duration: 600 });
  }

  private finish(won: boolean): void {
    this.over = true;
    if (won) {
      sfx.last();
      this.time.delayedCall(300, () => sfx.win());
    } else sfx.lose();
    if (!this.trial) {
      const f = (save.factory ??= newFactory(Date.now()));
      f.balls = won ? this.sky.balls : Math.floor(this.sky.stock * BACK);
      f.seen = Date.now();
      if (won) save.ended = true;
      persist();
    }
    this.time.delayedCall(won ? 1600 : 900, () => {
      if (won) {
        tell(this, ENDING, (s) => s.scene.start('Title'), 'Le bouton');
        return;
      }
      this.overlay(() => {
        text(this, 120, 110, 'Plus de balles', { scale: 2, origin: [0.5, 0.5], color: COLORS.red });
        text(this, 120, 140, this.sky.stage < 4 ? `Plaque ${this.sky.stage + 1} sur 4` : 'L\'oeil est presque éteint', { origin: [0.5, 0.5] });
        text(this, 120, 160, `${clock(this.sky.time)} de vol`, { origin: [0.5, 0.5], color: COLORS.dim });
        text(this, 120, 182, this.trial ? 'Un plus gros tas donne\ndes tirs plus forts.' : 'La moitié retombe dans\nla fabrique. Un plus gros\ntas tire plus fort.', { origin: [0.5, 0], align: 'center' });
        button(this, 246, this.trial ? 'Rejouer' : 'La fabrique', () => {
          sfx.select();
          if (this.trial) this.scene.restart({ stock: this.sky.stock });
          else this.scene.start('Factory');
        }).label.setTint(COLORS.gold);
        button(this, 286, 'Menu', () => this.scene.start('Title'));
      });
    });
  }

  // --- Dessin ---------------------------------------------------------------

  private draw(dt: number): void {
    const s = this.sky;
    const { g } = this;
    this.count.setText(`${short(s.balls)} balles`);
    this.bar.width = 170 * Math.max(0, s.fuel);
    this.bar.setFillStyle(s.fuel < 0.2 ? COLORS.red : COLORS.gold);
    this.stars.clear();
    for (const p of this.field) {
      if (!this.calm && !this.over) p.y = (p.y + p.v * dt) % H;
      this.stars.fillStyle(0xffffff, p.v / 160).fillRect(Math.round(p.x), Math.round(p.y), 1, p.v > 70 ? 3 : 1);
    }
    g.clear();
    this.entry = Math.max(0, this.entry - dt * 0.9);
    const shown = s.mode === 'fight' && s.state !== 'won';
    this.foeBar.setVisible(shown).setFillStyle(PLATES[s.stage]);
    if (shown) {
      this.foeBar.width = 200 * Math.max(0, s.hp / s.maxHp);
      this.drawMachine(EYE.y - 130 * this.entry ** 2);
    }
    for (const f of s.foes) this.drawFoe(f.kind, f.x, f.y, f.hp / f.max);
    for (const b of s.shots) g.fillStyle(b.force > s.force ? COLORS.gold : 0xfff6e0).fillRect(b.x - 2, b.y - 2, b.force > s.force ? 6 : 4, b.force > s.force ? 6 : 4);
    for (const b of s.lost) g.fillStyle(0x8a6a2c).fillCircle(b.x, b.y, 5).fillStyle(COLORS.gold).fillCircle(b.x, b.y, 4);
    // Les tirs ennemis gardent toujours un bord sombre et un coeur blanc : on les lit partout.
    for (const p of s.sparks) {
      const r = p.r + 1;
      g.fillStyle(COLORS.dark).fillCircle(p.x, p.y, r + 1).fillStyle(p.coin ? 0xf5873a : 0xff4a6a).fillCircle(p.x, p.y, r).fillStyle(0xffffff).fillRect(p.x - 1, p.y - 1, 2, 2);
    }
    this.drawShip();
    this.ring = Math.max(0, this.ring - dt * 3.5);
    if (this.ring > 0) g.lineStyle(3, COLORS.gold, this.ring).strokeCircle(s.ship.x, s.ship.y, SWEEP.reach * (1.1 - this.ring * 0.5));
  }

  private drawShip(): void {
    const { g } = this;
    const { x, y } = this.sky.ship;
    if (this.sky.safe > 0 && Math.floor(this.sky.safe * 12) % 2 === 0) return;
    // La raquette, son sac de balles, et la flamme.
    g.fillStyle(0xf5873a, 0.9).fillRect(x - 3, y + 12, 6, 6 + Math.random() * 6);
    g.fillStyle(0x7a4a35).fillRect(x - 8, y + 2, 16, 11).fillStyle(0xfff6e0).fillRect(x - 6, y + 4, 3, 3).fillRect(x - 1, y + 4, 3, 3).fillRect(x + 4, y + 4, 3, 3).fillRect(x - 4, y + 8, 3, 3).fillRect(x + 1, y + 8, 3, 3);
    g.fillStyle(COLORS.dark).fillRect(x - SHIP.half - 1, y - 5, SHIP.half * 2 + 2, 8).fillStyle(0xe8dcc0).fillRect(x - SHIP.half, y - 4, SHIP.half * 2, 6);
    g.fillStyle(0xe5484d).fillRect(x - SHIP.half, y - 4, 5, 6).fillRect(x + SHIP.half - 5, y - 4, 5, 6);
    for (let i = 0; i < this.sky.tubes; i++) g.fillStyle(0x645d74).fillRect(x + (i - (this.sky.tubes - 1) / 2) * 7 - 1, y - 9, 3, 5);
    // Le seul point fragile.
    g.fillStyle(this.sky.rest > 0 ? 0x7a6a5a : 0x7de8e0).fillRect(x - 2, y - 3, 4, 4);
  }

  private drawFoe(kind: keyof typeof FOE_COLOR, x: number, y: number, life: number): void {
    const { g } = this;
    const r = foeR(kind);
    const c = FOE_COLOR[kind];
    g.fillStyle(COLORS.dark).fillRect(x - r - 1, y - r / 2 - 1, r * 2 + 2, r + 2).fillStyle(c, 0.55 + 0.45 * life).fillRect(x - r, y - r / 2, r * 2, r);
    if (kind === 'drone') g.fillStyle(0xe5484d).fillRect(x - 2, y - 2, 4, 4).fillStyle(0xcfd6e0).fillRect(x - r - 3, y - r / 2 - 3, 8, 2).fillRect(x + r - 5, y - r / 2 - 3, 8, 2);
    else if (kind === 'gun') g.fillStyle(0x3a3240).fillRect(x - 3, y, 6, 10).fillStyle(0xffd75e).fillRect(x - 6, y - 3, 3, 3).fillRect(x + 3, y - 3, 3, 3);
    else g.fillStyle(0x000000, 0.25).fillRect(x - r, y + r / 2 - 2, r * 2, 2);
  }

  /** La machine : un oeil, et une plaque par question encore debout. */
  private drawMachine(y: number): void {
    const { g, sky: s } = this;
    const { x, r } = EYE;
    g.fillStyle(0x2c3350).fillRect(x - 74, y - 22, 148, 40).fillStyle(0x4a5478).fillRect(x - 70, y - 18, 140, 30);
    for (let i = 0; i < 6; i++) g.fillStyle(Math.floor(s.time * 3 + i) % 3 === 0 ? 0x7de8e0 : 0x2c3350).fillRect(x - 62 + i * 8 + (i > 2 ? 76 : 0), y - 8, 5, 5);
    g.fillStyle(COLORS.dark).fillCircle(x, y, r + 5).fillStyle(0xcfd6e0).fillCircle(x, y, r + 2);
    const look = Math.max(-7, Math.min(7, (s.ship.x - x) / 12));
    g.fillStyle(0x1a1a2a).fillCircle(x, y, r - 2).fillStyle(PLATES[s.stage]).fillCircle(x + look, y + 5, 10).fillStyle(0xffffff).fillRect(x + look - 2, y + 2, 4, 4);
    // Plaques restantes, posées sur l'oeil comme des volets.
    for (let i = s.stage; i < 4; i++) {
      const k = i - s.stage;
      g.fillStyle(COLORS.dark).fillRect(x - 60 + k * 32, y + 22, 26, 8).fillStyle(PLATES[i]).fillRect(x - 59 + k * 32, y + 23, 24, 6);
    }
  }
}

const FOE_COLOR = { drone: 0x8f9ab8, block: 0xb0683f, gun: 0x9a5a7c } as const;
