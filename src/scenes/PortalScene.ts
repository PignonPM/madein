import Phaser from 'phaser';
import { sfx, unlockAudio } from '../audio/sfx';
import { MUSIC, playTrack } from '../audio/tracks';
import { H, STEP, W } from '../config';
import { FAMILIES } from '../core/families';
import { FLOORS, LAYERS, isBottom, stepsAt, type Descent } from '../core/descent';
import { ARENA, CENTER, CORE_R, PAD, Portal, SHRINK, SIDES, SIDE_IDS, TRIAL, type Depth, type Kit, type PortalEvent } from '../core/portal';
import { persist, save } from '../core/save';
import { Thumb } from '../input/thumb';
import { clock } from '../core/score';
import { COLORS, button, reducedMotion, setupCamera, text } from '../gfx/ui';

const KEYBOARD_SPEED = 330;
/** Aspect des briques de chaque anneau, du dehors vers le noyau. */
const LOOKS = ['brick-tole-1', 'brick-radio-1', 'brick-tv-1'];
const RING_COLOR = [0xc9a06a, 0x7de8e0, 0xffd75e];
/** Raquette sans bonus. */
const BARE = 0xb8a894;

/** Acte 2 : quatre raquettes, un seul geste. Sans étage donné, c'est l'arène d'essai, où rien n'est enregistré. */
export class PortalScene extends Phaser.Scene {
  private portal!: Portal;
  private kit!: Kit;
  private depth!: Depth;
  /** La descente en cours, ou null pour l'essai. */
  private descent: Descent | null = null;
  private glow = 0xc79bff;
  private kick = 0;
  private accumulator = 0;
  private paused = false;
  private over = false;
  private calm = false;
  private bricks = new Map<number, Phaser.GameObjects.Image>();
  private balls = new Map<number, Phaser.GameObjects.Image>();
  private pads!: Phaser.GameObjects.Graphics;
  private core!: Phaser.GameObjects.Graphics;
  private lifeBar!: Phaser.GameObjects.Rectangle;
  private lifeText!: Phaser.GameObjects.BitmapText;
  private bolts!: Phaser.GameObjects.Graphics;
  private veil!: Phaser.GameObjects.Rectangle;
  private arcs: { x: number; y: number; tx: number; ty: number; color: number; t: number }[] = [];
  private lit = new Map<string, number>();
  private hearts: Phaser.GameObjects.Image[] = [];
  private clockText!: Phaser.GameObjects.BitmapText;
  private hint!: Phaser.GameObjects.BitmapText;
  private shards!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private menu: Phaser.GameObjects.GameObject[] = [];
  private keys?: Record<'left' | 'right' | 'q' | 'd', Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Portal');
  }

  create({ kit, depth }: { kit: Kit; depth?: Depth }): void {
    this.kit = kit;
    this.depth = depth ?? TRIAL;
    this.descent = depth ? save.descent : null;
    const layer = LAYERS[this.descent ? FLOORS[this.descent.floor].layer : 3];
    this.glow = layer.glow;
    this.kick = 0;
    this.portal = new Portal(Date.now() >>> 0, kit, this.depth, this.descent?.boons);
    if (this.descent) this.portal.lives = this.descent.lives;
    this.accumulator = 0;
    this.paused = false;
    this.over = false;
    this.calm = reducedMotion();
    this.bricks.clear();
    this.balls.clear();
    this.lit.clear();
    this.arcs = [];
    this.hearts = [];
    this.menu = [];
    setupCamera(this);
    playTrack(MUSIC.fights[this.descent ? FLOORS[this.descent.floor].layer % 3 : 2]);
    this.drawArena(layer.sky, layer.earth);
    this.raise();
    this.core = this.add.graphics().setDepth(2);
    this.lifeText = text(this, CENTER.x + 1, CENTER.y, '', { origin: [0.5, 0.5], color: 0x3d2c5c }).setDepth(2);
    text(this, 14, 33, 'Noyau', { origin: [0, 0.5], color: this.glow });
    this.add.rectangle(61, 33, 154, 8, COLORS.dark).setOrigin(0, 0.5).setStrokeStyle(1, 0x5a4a6c);
    this.lifeBar = this.add.rectangle(63, 33, 150, 4, this.glow).setOrigin(0, 0.5);
    // Un trait par palier : là, le mur se reforme.
    for (let i = 1; i < this.depth.stages; i++) this.add.rectangle(63 + (150 * i) / this.depth.stages, 33, 1, 8, COLORS.ink);
    this.trail = this.add.particles(0, 0, 'dot', { lifespan: 240, scale: { start: 1.7, end: 0.2 }, alpha: { start: 0.6, end: 0 }, emitting: false }).setDepth(3);
    this.veil = this.add.rectangle(0, 0, W, H, 0x6a4ac8, 0.2).setOrigin(0).setDepth(3).setVisible(false);
    this.pads = this.add.graphics().setDepth(4);
    this.bolts = this.add.graphics().setDepth(5);
    this.shards = this.add.particles(0, 0, 'dot', { speed: { min: 25, max: 100 }, lifespan: { min: 220, max: 480 }, scale: { start: 1.5, end: 0.4 }, emitting: false }).setDepth(5);

    for (let i = 0; i < this.portal.lives; i++) this.hearts.push(this.add.image(12 + i * 11, 14, 'icon-heart'));
    text(this, 130, 14, this.descent ? `${stepsAt(this.descent.floor)} pas` : 'Essai', { origin: [0.5, 0.5], color: COLORS.gold });
    this.clockText = text(this, 228, 14, '0:00', { origin: [1, 0.5] });
    // Bonus portés : celui de chaque raquette, puis ceux des balles.
    const row = (y: number, label: string, families: Kit['balls']) => {
      text(this, 14, y, label, { origin: [0, 0.5], color: COLORS.dim });
      families.forEach((f, i) => {
        const x = 104 + i * Math.min(40, 124 / families.length);
        if (f) this.add.image(x, y, `emblem-${f}`).setScale(2).setTint(FAMILIES[f].color);
        else this.add.rectangle(x, y, 6, 2, 0x5a4a6c);
      });
    };
    row(361, 'Raquettes', this.kit.pads);
    row(380, 'Balles', this.kit.balls);
    const touch = matchMedia('(pointer: coarse)').matches;
    this.hint = text(this, 120, 300, touch ? 'Glisse, puis relâche' : 'Clic ou espace', { origin: [0.5, 0.5] }).setDepth(6);
    button(this, 398, 'Pause', () => this.setPaused(true), { x: 150, w: 78, h: 26 });
    text(this, 14, 411, touch ? 'Vers le haut :\ncoup puissant' : 'Clic : coup', { origin: [0, 0.5], color: COLORS.dim });
    this.listen();
  }

  /** Fait apparaître les briques qui n'ont pas encore d'image. */
  private raise(): void {
    for (const k of this.portal.bricks) {
      if (this.bricks.has(k.id)) continue;
      const img = this.add.image(k.x, k.y, LOOKS[k.ring]).setScale(this.calm ? SHRINK : 0).setDepth(2);
      this.bricks.set(k.id, img);
      if (!this.calm) this.tweens.add({ targets: img, scale: SHRINK, duration: 260, ease: 'Back.out' });
    }
  }

  private drawArena(sky: number, earth: number): void {
    this.add.rectangle(0, 0, W, H, sky).setOrigin(0);
    this.add.image(CENTER.x, CENTER.y, 'glow').setScale(4.4).setTint(this.glow).setAlpha(0.32);
    const g = this.add.graphics();
    // Couches de terre au fond, de plus en plus serrées vers le bas.
    g.fillStyle(earth, 0.22);
    for (let y = ARENA.top + 8, k = 0; y < ARENA.bottom; y += 34 - k * 2, k++) for (let x = ARENA.left; x < ARENA.right; x += 4) g.fillRect(x, y + Math.round(4 * Math.sin(x / 19 + k * 2)), 4, 2);
    // L'eau montre dans quel sens elle tourne.
    const { swirl } = this.depth;
    if (swirl) {
      const w = this.add.graphics({ x: CENTER.x, y: CENTER.y }).setAlpha(0.35);
      w.lineStyle(2, this.glow);
      for (const r of [68, 88, 108]) for (let i = 0; i < 3; i++) w.beginPath().arc(0, 0, r, i * 2.1 + r, i * 2.1 + r + 0.9).strokePath();
      if (!this.calm) this.tweens.add({ targets: w, angle: 360 * Math.sign(swirl), duration: 14000 / (Math.abs(swirl) * 2), repeat: -1 });
    }
    const { left, right, top, bottom, corner } = ARENA;
    g.fillStyle(earth);
    for (const [x, y, sx, sy] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]]) {
      // Coin en escalier, à la manière du reste du jeu.
      for (let i = 0; i < corner; i += 2) g.fillRect(sx > 0 ? x : x - (corner - i), sy > 0 ? y + i : y - i - 2, corner - i, 2);
    }
    // Le bord où l'on perd la balle.
    g.fillStyle(0xd0506e, 0.55);
    g.fillRect(left + corner, top - 2, right - left - corner * 2, 1).fillRect(left + corner, bottom + 1, right - left - corner * 2, 1);
    g.fillRect(left - 2, top + corner, 1, bottom - top - corner * 2).fillRect(right + 1, top + corner, 1, bottom - top - corner * 2);
  }

  // --- Commandes --------------------------------------------------------------

  private listen(): void {
    const toGame = (e: PointerEvent) => {
      const r = this.game.canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const thumb = new Thumb();
    let pressed = false;
    const move = (e: PointerEvent) => {
      if (this.paused || this.over || !e.isPrimary) return;
      const p = toGame(e);
      if (e.pointerType === 'mouse') this.portal.move(p.x);
      else if (thumb.down) {
        const { dx, flick } = thumb.drag(p.x, p.y, performance.now());
        this.portal.move(this.portal.aim + dx);
        if (flick) this.portal.swing();
      }
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary) {
        if (!this.paused && !this.over) this.portal.swing();
        return;
      }
      unlockAudio();
      const last = toGame(e);
      if (e.pointerType !== 'mouse') thumb.press(last.x, last.y, performance.now());
      // Le bouton de pause ne lance pas la balle.
      pressed = !this.paused && !this.over && (last.y <= 392 || last.x < 145);
      if (pressed && e.pointerType === 'mouse' && !this.portal.waiting) this.portal.swing();
    };
    const up = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      const tap = thumb.release(performance.now());
      if (pressed && !this.paused && !this.over) {
        if (this.portal.waiting) this.portal.launch();
        else if (tap) this.portal.swing();
      }
      pressed = false;
    };
    const leave = () => this.setPaused(true);
    const hide = () => { if (document.hidden) leave(); };
    addEventListener('pointermove', move);
    addEventListener('pointerdown', down);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('blur', leave);
    document.addEventListener('visibilitychange', hide);
    this.events.once('shutdown', () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      removeEventListener('blur', leave);
      document.removeEventListener('visibilitychange', hide);
    });
    const kb = this.input.keyboard;
    if (!kb) return;
    this.keys = kb.addKeys({ left: 'LEFT', right: 'RIGHT', q: 'Q', d: 'D' }) as PortalScene['keys'];
    kb.on('keydown-SPACE', () => {
      unlockAudio();
      if (this.paused || this.over) return;
      if (this.portal.waiting) this.portal.launch();
      else this.portal.swing();
    });
    kb.on('keydown-UP', () => !this.paused && !this.over && this.portal.swing());
    const toggle = () => this.setPaused(!this.paused);
    kb.on('keydown-ESC', toggle);
    kb.on('keydown-P', toggle);
  }

  private setPaused(on: boolean): void {
    if (this.over || on === this.paused) return;
    this.paused = on;
    if (on) this.showMenu('Pause', COLORS.gold, ['Reprendre', () => this.setPaused(false)]);
    // Après l'appui en cours : un bouton ne se détruit pas lui-même.
    else {
      const old = this.menu;
      this.menu = [];
      this.time.delayedCall(20, () => old.forEach((o) => o.destroy()));
    }
  }

  private showMenu(title: string, color: number, [label, go]: [string, () => void], note = ''): void {
    const from = this.children.list.length;
    this.add.rectangle(0, 0, W, H, COLORS.dark, 0.82).setOrigin(0).setInteractive();
    text(this, 120, 140, title, { scale: 2, origin: [0.5, 0.5], color });
    text(this, 120, 172, note, { origin: [0.5, 0.5], align: 'center' });
    button(this, 210, label, go);
    button(this, 248, this.descent ? 'Le puits' : 'Changer les bonus', () => {
      sfx.select();
      if (this.descent) this.scene.start('Descent', { mode: 'camp' });
      else this.scene.start('Kit', {});
    });
    button(this, 286, 'Menu', () => {
      sfx.select();
      this.scene.start('Title');
    });
    this.menu = this.children.list.slice(from);
    for (const o of this.menu) (o as Phaser.GameObjects.Image).setDepth(20);
  }

  // --- Boucle -----------------------------------------------------------------

  update(_time: number, deltaMs: number): void {
    if (this.paused) return;
    const dt = Math.min(deltaMs / 1000, 0.05);
    if (!this.over) {
      const k = this.keys;
      const on = (...list: (Phaser.Input.Keyboard.Key | undefined)[]) => (list.some((key) => key?.isDown) ? 1 : 0);
      const dx = on(k?.right, k?.d) - on(k?.left, k?.q);
      if (dx) this.portal.move(this.portal.aim + dx * KEYBOARD_SPEED * dt);
      this.accumulator += dt;
      while (this.accumulator >= STEP) {
        this.accumulator -= STEP;
        this.portal.step();
      }
      for (const e of this.portal.events.splice(0)) this.handle(e);
      this.clockText.setText(clock(this.portal.time));
    }
    this.draw(dt);
  }

  private handle(e: PortalEvent): void {
    switch (e.type) {
      case 'paddle': {
        sfx.paddle();
        this.lit.set(e.side, 0.18);
        for (const c of this.colors) this.burst(e.x, e.y, c, 4);
        break;
      }
      case 'swing': sfx.swing(); this.kick = 1; break;
      case 'smash':
        sfx.smash();
        this.ring(e.x, e.y, COLORS.gold, 1.1);
        this.burst(e.x, e.y, COLORS.gold, 14);
        break;
      case 'ember': sfx.spit(); break;
      case 'burned': sfx.jam(); this.burst(e.x, e.y, 0xff7a3a, 14); break;
      case 'parry': sfx.smash(); this.ring(e.x, e.y, 0xffffff, 1); break;
      case 'wall': sfx.wall(); break;
      case 'split': sfx.spore(); this.burst(e.x, e.y, FAMILIES.souche.color, 10); break;
      case 'hit': sfx.hit(); this.burst(e.x, e.y, RING_COLOR[e.ring], 3); break;
      case 'break': sfx.break(0); this.burst(e.x, e.y, RING_COLOR[e.ring], 10); break;
      case 'arc': sfx.arc(); this.arcs.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, color: FAMILIES[e.power].color, t: 0.16 }); break;
      case 'blast': sfx.blast(); this.ring(e.x, e.y, e.big ? FAMILIES.atome.color : FAMILIES.brasier.color, e.big ? 1.3 : 0.9); break;
      case 'shot': sfx.shoot(); break;
      case 'bomb': sfx.spit(); break;
      case 'rescue': sfx.haste(); this.ring(e.x, e.y, FAMILIES.rebond.color, 1); break;
      case 'reform':
        sfx.phase();
        this.ring(e.x, e.y, this.glow, 2.2);
        this.raise();
        break;
      case 'core': sfx.clang(); this.burst(e.x, e.y, this.glow, 8); this.ring(this.portal.heart.x, this.portal.heart.y, this.glow, 0.8); break;
      case 'lifeLost': sfx.jam(); break;
      case 'won':
      case 'lost': this.finish(e.type === 'won'); break;
    }
  }

  private finish(won: boolean): void {
    this.over = true;
    if (won) {
      sfx.last();
      sfx.win();
      if (!this.calm) this.cameras.main.shake(260, 0.006);
      for (const c of RING_COLOR) this.burst(CENTER.x, CENTER.y, c, 30);
      this.ring(CENTER.x, CENTER.y, 0xffffff, 4);
    } else sfx.lose();
    if (this.descent) {
      const d = this.descent;
      d.time += this.portal.time;
      d.lives = this.portal.lives;
      const bottom = won && isBottom(d);
      if (!won) d.lives = 0;
      persist();
      this.time.delayedCall(won ? 1300 : 900, () => this.scene.start('Descent', { mode: bottom ? 'bottom' : won ? 'finds' : 'fall', left: this.portal.coreHp }));
      return;
    }
    const note = won ? `Noyau brisé en ${clock(this.portal.time)}` : `Noyau : ${this.portal.coreHp}/${this.depth.coreHp}`;
    this.time.delayedCall(won ? 900 : 500, () => this.showMenu(won ? 'Gagné' : 'Perdu', won ? COLORS.gold : COLORS.red, ['Rejouer', () => {
      sfx.select();
      this.scene.restart({ kit: this.kit });
    }], note));
  }

  /** Couleurs des raquettes : une par bonus porté. */
  private get colors(): number[] {
    const list = this.portal.pads.map((f) => FAMILIES[f].color);
    return list.length > 0 ? list : [BARE];
  }

  private burst(x: number, y: number, color: number, n: number): void {
    this.shards.setParticleTint(color);
    this.shards.emitParticleAt(x, y, this.calm ? Math.ceil(n / 3) : n);
  }

  private ring(x: number, y: number, color: number, scale: number): void {
    if (this.calm) return;
    const r = this.add.image(x, y, 'ring').setTint(color).setScale(0.1).setDepth(5);
    this.tweens.add({ targets: r, scale, alpha: 0, duration: 320, onComplete: () => r.destroy() });
  }

  private draw(dt: number): void {
    const p = this.portal;
    const alive = new Set(p.bricks.map((k) => k.id));
    for (const [id, img] of this.bricks) if (!alive.has(id)) { img.destroy(); this.bricks.delete(id); }
    for (const k of p.bricks) this.bricks.get(k.id)!.setPosition(k.x, k.y).setRotation(k.angle + Math.PI / 2).setAlpha(0.55 + (0.45 * k.hp) / k.max);

    const flying = new Set(p.balls.map((b) => b.id));
    for (const [id, img] of this.balls) if (!flying.has(id)) { img.destroy(); this.balls.delete(id); }
    for (const b of p.balls) {
      const img = this.balls.get(b.id) ?? this.add.image(0, 0, 'ball-os').setScale((p.radius * 2) / 6).setDepth(4);
      this.balls.set(b.id, img);
      // La traînée passe d'une force à l'autre : on voit tout ce que la balle porte.
      const color = b.smash > 0 ? COLORS.gold : b.powers.length > 0 ? FAMILIES[b.powers[Math.floor(p.time * 14) % b.powers.length]].color : COLORS.ink;
      img.setPosition(b.x, b.y).setTint(color).setAlpha(b.powers.includes('spectre') ? 0.75 : 1);
      if (!b.stuck) {
        this.trail.setParticleTint(color);
        this.trail.emitParticleAt(b.x, b.y, 1);
      }
    }
    this.hint.setVisible(p.waiting);
    this.hearts.forEach((h, i) => h.setAlpha(i < p.lives ? 1 : 0.2));

    this.veil.setVisible(p.slow > 0);
    this.pads.clear();
    this.kick = Math.max(0, this.kick - dt * 7);
    const push = Math.round(5 * this.kick);
    for (const side of SIDE_IDS) {
      const { nx, ny } = SIDES[side];
      const { half } = p;
      const left = Math.max(0, (this.lit.get(side) ?? 0) - dt);
      this.lit.set(side, left);
      const x = (nx ? (nx > 0 ? ARENA.left : ARENA.right - PAD.thick) : p.pad(side) - half) + nx * push;
      const y = (ny ? (ny > 0 ? ARENA.top : ARENA.bottom - PAD.thick) : p.pad(side) - half) + ny * push;
      const w = nx ? PAD.thick : half * 2;
      const h = ny ? PAD.thick : half * 2;
      this.pads.fillStyle(COLORS.dark).fillRect(x - 1, y - 1, w + 2, h + 2);
      this.colors.forEach((c, i, { length: n }) => {
        this.pads.fillStyle(left > 0 ? 0xffffff : p.burned > 0 ? 0xff5a3a : c);
        if (nx) this.pads.fillRect(x, y + (h * i) / n, w, h / n);
        else this.pads.fillRect(x + (w * i) / n, y, w / n, h);
      });
      this.pads.fillStyle(0x000000, 0.3).fillRect(nx ? (nx > 0 ? x : x + w - 3) : x, ny ? (ny > 0 ? y : y + h - 3) : y, nx ? 3 : w, ny ? 3 : h);
    }

    // Points de vie du noyau : une barre en haut, et le nombre au centre.
    this.lifeBar.width = 150 * (Math.max(0, p.coreHp) / this.depth.coreHp);
    const { x: hx, y: hy } = p.heart;
    this.lifeText.setText(p.state === 'won' ? '' : String(p.coreHp)).setPosition(hx + 1, hy);
    this.core.clear();
    if (p.state !== 'won') {
      this.core.fillStyle(COLORS.dark).fillCircle(hx, hy, CORE_R);
      this.core.lineStyle(2, p.shield > 0 ? 0xffffff : this.glow).strokeCircle(hx, hy, CORE_R - 1);
      this.core.fillStyle(p.shield > 0 ? 0x8a6ab8 : 0xe6ccff).fillCircle(hx, hy, CORE_R - 3);
    }

    this.bolts.clear();
    this.bolts.fillStyle(FAMILIES.atelier.color);
    for (const s of p.shots) this.bolts.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    for (const e of p.embers) {
      this.bolts.fillStyle(e.back ? 0xffffff : 0xff5a2a).fillCircle(e.x, e.y, 6).fillStyle(0xffd75e).fillCircle(e.x, e.y, 3);
    }
    for (const b of p.bombs) this.bolts.fillStyle(Math.floor(b.left * 12) % 2 ? 0xffffff : FAMILIES.atome.color).fillCircle(b.x, b.y, 4);
    this.arcs = this.arcs.filter((a) => (a.t -= dt) > 0);
    for (const a of this.arcs) {
      const mx = (a.x + a.tx) / 2 + (a.ty - a.y) * 0.2;
      const my = (a.y + a.ty) / 2 - (a.tx - a.x) * 0.2;
      this.bolts.lineStyle(2, a.color, Math.min(1, a.t * 10)).lineBetween(a.x, a.y, mx, my).lineBetween(mx, my, a.tx, a.ty);
    }
  }
}
