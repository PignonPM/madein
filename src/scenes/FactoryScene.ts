import Phaser from 'phaser';
import { sfx, unlockAudio } from '../audio/sfx';
import { MUSIC, playTrack } from '../audio/tracks';
import { GOAL, MAKERS, MILESTONES, buyMaker, comeBack, costOf, goldenOf, isKnown, make, makerRate, newFactory, rateOf, short, tapOf, type Factory } from '../core/factory';
import { openAct, persist, save } from '../core/save';
import { LIFTOFF } from '../core/story';
import { COLORS, button, panel, reducedMotion, setupCamera, text } from '../gfx/ui';
import { tell } from './route';

const PIT = { x: 12, y: 60, w: 216, h: 128 };
const LIST = { y: 214, h: 27 };
/** Secondes entre deux sauvegardes, puis entre deux balles dorées. */
const SAVE_EVERY = 5;
const GOLD_EVERY = [22, 38] as const;
const MAX_GRAINS = 420;

/** Acte 3 : la fabrique. On tape, on achète, le tas monte. */
export class FactoryScene extends Phaser.Scene {
  private f!: Factory;
  private calm = false;
  private count!: Phaser.GameObjects.BitmapText;
  private speed!: Phaser.GameObjects.BitmapText;
  private goal!: Phaser.GameObjects.Rectangle;
  private pile!: Phaser.GameObjects.Graphics;
  private rain!: Phaser.GameObjects.Particles.ParticleEmitter;
  private mold!: Phaser.GameObjects.Image;
  private rows: { box: ReturnType<typeof panel>; name: Phaser.GameObjects.BitmapText; own: Phaser.GameObjects.BitmapText; cost: Phaser.GameObjects.BitmapText; gain: Phaser.GameObjects.BitmapText; can: boolean | null }[] = [];
  private leave!: Phaser.GameObjects.BitmapText;
  private saved = 0;
  private gold = 0;
  private drop = 0;
  private drawn = -1;
  private leaving = false;

  constructor() {
    super('Factory');
  }

  create(): void {
    save.factory ??= newFactory(Date.now());
    this.f = save.factory;
    this.calm = reducedMotion();
    this.saved = this.drop = 0;
    this.gold = 15;
    this.drawn = -1;
    this.leaving = false;
    this.rows = [];
    setupCamera(this);
    playTrack(MUSIC.fights[1]);
    const away = comeBack(this.f, Date.now());

    this.add.rectangle(0, 0, 240, 432, 0x1c1620).setOrigin(0);
    const g = this.add.graphics();
    // Tuyaux et poutres, puis le trou du plafond par où brille la machine.
    g.fillStyle(0x3a3240).fillRect(0, 50, 240, 6).fillRect(6, 56, 5, 140).fillRect(229, 56, 5, 140);
    g.fillStyle(0x2a2430).fillRect(PIT.x, PIT.y, PIT.w, PIT.h);
    g.fillStyle(0x7de8e0, 0.08).fillRect(150, PIT.y, 44, PIT.h);
    g.fillStyle(0x5a4a5c).fillRect(PIT.x, PIT.y + PIT.h, PIT.w, 4);
    this.pile = this.add.graphics();
    this.rain = this.add.particles(0, 0, 'ball-os', { x: { min: 40, max: 200 }, y: PIT.y + 4, speedY: { min: 90, max: 150 }, lifespan: 700, scale: 0.7, emitting: false });
    this.mold = this.add.image(120, PIT.y + 34, 'icon-moule').setScale(3);
    if (!this.textures.exists('icon-moule')) this.mold.setTexture('icon-boule');

    this.count = text(this, 120, 16, '0', { scale: 2, origin: [0.5, 0.5], color: COLORS.gold });
    this.speed = text(this, 120, 34, '', { origin: [0.5, 0.5], color: COLORS.dim });
    this.add.zone(PIT.x, PIT.y, PIT.w, PIT.h).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p));
    text(this, 120, PIT.y + 72, 'Tape pour faire des balles', { origin: [0.5, 0.5], color: COLORS.ink }).setAlpha(this.f.made < 60 ? 1 : 0);

    this.add.rectangle(12, 200, 216, 8, COLORS.dark).setOrigin(0, 0.5).setStrokeStyle(1, 0x5a4a6c);
    this.goal = this.add.rectangle(13, 200, 1, 6, 0x7de8e0).setOrigin(0, 0.5);
    MAKERS.forEach((m, i) => this.row(m, i));
    button(this, 390, 'Menu', () => this.go(() => this.scene.start('Title')), { x: 12, w: 62, h: 32 });
    this.leave = button(this, 390, '', () => this.lift(), { x: 80, w: 148, h: 32 }).label;
    this.events.once('shutdown', () => this.keep());
    if (away > 0) this.float(120, 120, `Sans toi : +${short(away)}`, COLORS.cyan, 3000);
  }

  private row(m: (typeof MAKERS)[number], i: number): void {
    const y = LIST.y + i * (LIST.h + 2);
    const box = panel(this, 12, y, 216, LIST.h);
    const name = text(this, 18, y + 4, m.name);
    const own = text(this, 222, y + 4, '', { origin: [1, 0], color: COLORS.cyan });
    const cost = text(this, 222, y + 15, '', { origin: [1, 0], color: COLORS.gold });
    const gain = text(this, 18, y + 15, '', { color: COLORS.dim });
    this.rows.push({ box, name, own, cost, gain, can: null });
    this.add.zone(12, y, 216, LIST.h).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      unlockAudio();
      if (!isKnown(this.f, i) || !buyMaker(this.f, m)) return;
      sfx.power();
      const n = this.f.owned[m.id];
      if ((MILESTONES as readonly number[]).includes(n)) {
        sfx.win();
        this.float(120, y, `${m.name} : vitesse ×2`, COLORS.gold, 1600);
      }
    });
  }

  private go(run: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    unlockAudio();
    sfx.select();
    this.time.delayedCall(40, run);
  }

  private keep(): void {
    this.f.seen = Date.now();
    persist();
  }

  private tap(p: Phaser.Input.Pointer): void {
    unlockAudio();
    sfx.paddle();
    const n = tapOf(this.f);
    make(this.f, n);
    this.rain.emitParticle(this.calm ? 1 : 3);
    const at = this.cameras.main.getWorldPoint(p.x, p.y);
    this.float(at.x, at.y, `+${short(n)}`, COLORS.gold, 600);
    if (this.calm) return;
    this.tweens.killTweensOf(this.mold);
    this.mold.setScale(3.6, 2.4);
    this.tweens.add({ targets: this.mold, scaleX: 3, scaleY: 3, duration: 130 });
  }

  /** Une balle dorée traverse la fosse : la toucher rapporte du travail d'avance. */
  private golden(): void {
    const left = Math.random() < 0.5;
    const ball = this.add.image(left ? 20 : 220, 80 + Math.random() * 60, 'ball-os').setScale(3.4).setTint(COLORS.gold).setDepth(5).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: ball, x: left ? 220 : 20, duration: 5200, onComplete: () => ball.destroy() });
    if (!this.calm) this.tweens.add({ targets: ball, y: ball.y - 26, duration: 420, yoyo: true, repeat: -1, ease: 'Quad.out' });
    ball.once('pointerdown', () => {
      const n = goldenOf(this.f);
      make(this.f, n);
      sfx.streak(8);
      this.float(ball.x, ball.y, `+${short(n)}`, COLORS.gold, 1400);
      this.tweens.killTweensOf(ball);
      ball.destroy();
    });
  }

  private lift(): void {
    if (this.f.balls < GOAL) return;
    this.go(() => {
      this.keep();
      if (openAct(4)) tell(this, LIFTOFF, (s) => s.scene.start('Sky'), 'Le tas est prêt');
      else this.scene.start('Sky');
    });
  }

  private float(x: number, y: number, str: string, color: number, duration: number): void {
    const half = str.length * 4 + 4;
    const t = text(this, Phaser.Math.Clamp(x, half, 240 - half), y - 10, str, { origin: [0.5, 0.5], color }).setDepth(10);
    this.tweens.add({ targets: t, y: y - 34, alpha: { from: 1, to: 0, ease: 'Expo.in' }, duration, onComplete: () => t.destroy() });
  }

  update(_t: number, ms: number): void {
    const dt = Math.min(ms / 1000, 0.25);
    const rate = rateOf(this.f);
    make(this.f, rate * dt);
    if ((this.saved += dt) > SAVE_EVERY) {
      this.saved = 0;
      this.keep();
    }
    if ((this.gold -= dt) < 0) {
      this.gold = Phaser.Math.Between(...GOLD_EVERY);
      this.golden();
    }
    // Plus la fabrique va vite, plus il pleut de balles.
    this.drop += dt * Math.min(26, Math.log2(1 + rate) * 1.7) * (this.calm ? 0.3 : 1);
    while (this.drop >= 1) {
      this.drop--;
      this.rain.emitParticle(1);
    }
    this.count.setText(short(this.f.balls));
    this.speed.setText(rate > 0 ? `${rate < 10 ? rate.toFixed(1).replace('.', ',') : short(rate)} par seconde` : 'balles');
    this.goal.width = Math.max(1, 214 * Math.min(1, Math.log10(1 + this.f.balls) / Math.log10(GOAL)));
    const ready = this.f.balls >= GOAL;
    this.leave.setText(ready ? 'Monter au ciel' : `But : ${short(GOAL)}`).setTint(ready ? COLORS.gold : COLORS.dim);
    MAKERS.forEach((m, i) => {
      const r = this.rows[i];
      const known = isKnown(this.f, i);
      const n = this.f.owned[m.id] ?? 0;
      const cost = costOf(this.f, m);
      const can = known && this.f.balls >= cost;
      if (can !== r.can) r.box.highlight((r.can = can));
      r.name.setText(known ? m.name : '? ? ?').setTint(known ? COLORS.ink : COLORS.dim);
      r.own.setText(n > 0 ? `×${n}` : '');
      r.cost.setText(known ? short(cost) : '').setTint(can ? COLORS.gold : COLORS.dim);
      r.gain.setText(!known ? '' : n > 0 ? `${short(makerRate(this.f, m)) === '0' ? '0,5' : short(makerRate(this.f, m))}/s` : `+${String(m.rate).replace('.', ',')}/s`);
    });
    this.drawPile();
  }

  /** Le tas monte avec le nombre de zéros : on le voit grandir du début à la fin. */
  private drawPile(): void {
    const n = Math.floor(Math.min(1.25, Math.log10(1 + this.f.balls) / Math.log10(GOAL)) ** 2 * (MAX_GRAINS / 1.6));
    if (n === this.drawn) return;
    this.drawn = n;
    this.pile.clear();
    const perRow = 36;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow);
      // Rangées un peu bombées, comme un vrai tas.
      const x = PIT.x + 3 + ((i * 17) % perRow) * 6 + (row % 2) * 3;
      const y = PIT.y + PIT.h - 4 - row * 5 - Math.round(6 * Math.sin(((x - PIT.x) / PIT.w) * Math.PI) * Math.min(1, n / 60));
      if (x > PIT.x + PIT.w - 5) continue;
      this.pile.fillStyle(i % 5 === 0 ? 0xd8c8a8 : 0xfff6e0).fillRect(x, y - 3, 5, 5).fillStyle(0xb8a894).fillRect(x + 1, y + 1, 3, 1);
    }
  }
}
