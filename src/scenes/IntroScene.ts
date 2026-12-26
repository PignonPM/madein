import Phaser from 'phaser';
import { sfx, unlockAudio } from '../audio/sfx';
import { MUSIC, playTrack } from '../audio/tracks';
import { H, W } from '../config';
import { INTRO } from '../core/story';
import { PALETTE } from '../gfx/icons';
import { COLORS, button, cipherText, reducedMotion, setupCamera, text } from '../gfx/ui';

export interface IntroData { then: (scene: Phaser.Scene) => void }

/** Image carrée de 60 × 60 cases, entre deux bandes noires. */
const CELL = 4;
const TOP = 56;
const SIZE = 60 * CELL;
const COLOR = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, Number.parseInt(v.slice(1), 16)]));

const NIGHT = 'k0,0,60,60 B0,0,60,18 w6,4,1,1 w15,9,1,1 w27,3,1,1 w38,7,1,1 w49,3,1,1 w55,9,1,1';
const DUSK = 'P0,0,60,20 M0,20,60,9 O0,29,60,7 o0,36,60,12';
const TOASTER = 'g0,3,26,17 w0,3,26,2 G0,18,26,2 k5,3,6,2 k15,3,6,2 k21,8,3,6 r21,9,3,2 G2,20,4,2 G20,20,4,2';

type Shot = { build: () => void; seconds: number };

/** Cinématique de début : six plans animés, très peu de mots. Un appui passe au plan suivant. */
export class IntroScene extends Phaser.Scene {
  private then!: IntroData['then'];
  private stage!: Phaser.GameObjects.Container;
  private words: Phaser.GameObjects.GameObject[] = [];
  private shot = 0;
  private busy = false;
  private next?: Phaser.Time.TimerEvent;

  private readonly shots: readonly Shot[] = [
    { build: () => this.desert(), seconds: 4.5 },
    { build: () => this.bounce(), seconds: 5 },
    { build: () => this.breakWall(), seconds: 6 },
    { build: () => this.underside(), seconds: 7 },
    { build: () => this.heat(), seconds: 6 },
    { build: () => this.dive(), seconds: 0 },
  ];

  constructor() {
    super('Intro');
  }

  create({ then }: IntroData): void {
    this.then = then;
    this.busy = false;
    this.words = [];
    setupCamera(this);
    playTrack(MUSIC.story);
    this.add.rectangle(0, 0, W, H, COLORS.dark).setOrigin(0);
    this.stage = this.add.container(0, TOP).setScale(CELL);
    // Les bandes passent devant l'image : ce qui en sort est caché.
    this.add.rectangle(0, 0, W, TOP, COLORS.dark).setOrigin(0).setDepth(1);
    this.add.rectangle(0, TOP + SIZE, W, H - TOP - SIZE, COLORS.dark).setOrigin(0).setDepth(1);
    this.add.zone(0, 0, W, 376).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => this.advance());
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => !e.repeat && this.advance());
    this.play(0);
  }

  // --- Déroulé --------------------------------------------------------------

  private play(i: number): void {
    this.shot = i;
    this.busy = false;
    this.next?.remove();
    this.time.removeAllEvents();
    for (const o of [...this.stage.list, ...this.words]) this.tweens.killTweensOf(o);
    this.stage.removeAll(true);
    this.words.forEach((o) => o.destroy());
    this.words = [];
    const { build, seconds } = this.shots[i];
    build();
    this.cameras.main.fadeIn(350, 23, 17, 15);
    const last = i === this.shots.length - 1;
    const caption = text(this, W / 2, 310, INTRO[i].replace(/\. /g, '.\n'), { origin: [0.5, 0], maxWidth: 208, align: 'center' });
    this.tweens.add({ targets: caption.setAlpha(0).setDepth(2), alpha: 1, delay: 500, duration: 500 });
    this.words.push(caption);
    const first = new Set(this.children.list);
    if (last) button(this, 384, "C'est parti", () => this.advance(), { h: 34 }).label.setTint(COLORS.gold);
    else button(this, 390, 'Passer', () => this.leave(), { x: 80, w: 80, h: 28 }).label.setTint(COLORS.dim);
    for (const o of this.children.list.filter((c) => !first.has(c))) {
      (o as Phaser.GameObjects.Image).setDepth(2);
      this.words.push(o);
    }
    if (!last) this.next = this.time.delayedCall(seconds * 1000, () => this.advance());
  }

  private advance(): void {
    if (this.busy) return;
    unlockAudio();
    if (this.shot === this.shots.length - 1) return this.leave();
    this.busy = true;
    // Après le clic en cours : on ne détruit pas un bouton pendant son propre appui.
    this.time.delayedCall(30, () => this.play(this.shot + 1));
  }

  private leave(): void {
    if (this.busy) return;
    this.busy = true;
    unlockAudio();
    sfx.select();
    this.time.delayedCall(40, () => this.then(this));
  }

  // --- Dessin ---------------------------------------------------------------

  /** Dessine « ton x,y,l,h » dans l'image, à partir d'un point qui servira aussi de pivot. */
  private draw(spec: string, x = 0, y = 0): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    for (const part of spec.split(' ')) {
      const [a, b, w, h] = part.slice(1).split(',').map(Number);
      g.fillStyle(COLOR[part[0]]).fillRect(a, b, w, h);
    }
    this.stage.add(g);
    return g;
  }

  /** Balle d'os, tenue par son centre. */
  private ball(x: number, y: number): Phaser.GameObjects.Graphics {
    return this.draw('w-1,-2,2,4 w-2,-1,4,2 y-1,1,2,1', x, y);
  }

  private shake(force: number): void {
    if (!reducedMotion()) this.cameras.main.shake(90, force);
  }

  // --- Plans ----------------------------------------------------------------

  /** Le désert défile, des immeubles dépassent du sable. */
  private desert(): void {
    this.draw(DUSK);
    const sun = this.draw('y2,0,10,14 y0,2,14,10 w4,3,6,8', 38, 14);
    const far = this.draw('G4,26,7,16 G14,20,6,22 G30,24,9,18 G52,18,7,24 G64,26,8,16 M5,29,2,2 M8,33,2,2 M16,24,2,2 M33,28,2,2 M54,23,2,2');
    const near = this.draw('k8,18,14,36 k40,26,16,28 k70,20,12,30 '
      + 'O10,21,3,3 O16,21,3,3 k10,27,3,3 O16,27,3,3 O10,33,3,3 y42,29,3,3 O49,29,3,3 O42,36,3,3 O49,36,3,3 O73,24,3,3');
    const sand = this.draw('O-4,44,90,16 o0,42,20,3 o26,46,24,3 o56,43,24,3 T-4,54,90,6 O10,50,14,2 O40,52,18,2 T18,47,6,1 T52,48,8,1');
    if (reducedMotion()) return;
    const slide = (o: Phaser.GameObjects.Graphics, by: number) => this.tweens.add({ targets: o, x: o.x - by, duration: 6500 });
    slide(sun, 1);
    slide(far, 5);
    slide(near, 12);
    slide(sand, 20);
    for (let k = 0; k < 14; k++) {
      const grain = this.draw('y0,0,3,0.5', 62, 30 + ((k * 7) % 28));
      this.tweens.add({ targets: grain, x: -6, duration: 900 + ((k * 137) % 700), delay: k * 160, repeat: -1 });
    }
  }

  /** Un enfant joue contre un mur. */
  private bounce(): void {
    this.draw(DUSK);
    this.draw('T0,48,60,12 O0,48,60,2 k44,8,16,40 G45,9,15,39');
    for (let row = 0; row < 6; row++) this.draw(`k45,${14 + row * 6},15,1 k${row % 2 ? 50 : 54},${9 + row * 6},1,5`);
    this.draw('t6,24,9,8 k5,22,11,4 k14,27,1,2 r5,32,11,10 R5,39,11,3 k6,42,3,6 k12,42,3,6');
    const arm = this.draw('t0,-1,8,3 g7,-7,3,14 w8,-7,2,14', 14, 35);
    const ball = this.ball(26, 34);
    if (reducedMotion()) return;
    const go = () => {
      sfx.paddle();
      this.tweens.add({ targets: arm, angle: { from: -16, to: 0 }, duration: 260, ease: 'Quad.out' });
      this.tweens.add({ targets: ball, x: 42, y: 22, duration: 420, onComplete: () => {
        sfx.wall();
        const dust = this.draw('w0,-2,1,1 w-1,0,1,1 w0,2,1,1', 42, 22);
        this.tweens.add({ targets: dust, x: 38, alpha: 0, duration: 250 });
        this.tweens.add({ targets: ball, x: 26, duration: 520 });
        this.tweens.add({ targets: ball, y: 34, duration: 520, ease: 'Quad.in', onComplete: go });
      } });
    };
    this.time.delayedCall(500, go);
  }

  /** La balle ouvre un mur, et la lumière tombe sur un grille-pain. */
  private breakWall(): void {
    this.draw('k0,0,60,60 T0,52,60,8 O0,52,60,1');
    const light = this.draw('O14,0,32,52 o18,0,24,52 y22,0,16,52').setAlpha(0);
    this.draw('G15,46,30,6 g15,46,30,1');
    const prize = this.draw(TOASTER, 17, 24);
    const bricks: Phaser.GameObjects.Graphics[] = [];
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 5; col++) {
        const tone = ['Rr', 'Oo', 'Gg'][(row * 2 + col) % 3];
        bricks.push(this.draw(`k0,0,12,8 ${tone[0]}0,0,11,7 ${tone[1]}0,0,11,2`, col * 12, 4 + row * 8));
      }
    }
    const reveal = () => {
      sfx.win();
      this.tweens.add({ targets: light, alpha: 0.75, duration: 500 });
      if (!reducedMotion()) this.tweens.add({ targets: prize, y: 21, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    };
    if (reducedMotion()) {
      bricks.forEach((b) => b.destroy());
      return reveal();
    }
    const ball = this.ball(30, 56);
    // Chaque coup emporte les briques autour du point touché.
    const hits = [[30, 48], [10, 40], [50, 36], [24, 24], [44, 16], [10, 12]];
    const strike = (k: number) => {
      if (k === hits.length) return void this.tweens.add({ targets: ball, y: 66, duration: 300 });
      const [x, y] = hits[k];
      this.tweens.add({ targets: ball, x, y, duration: 200, onComplete: () => {
        sfx.break(k * 2 + 1);
        this.shake(0.004);
        const alive = bricks.filter((b) => b.getData('gone') !== true);
        alive.sort((a, b) => Math.hypot(a.x + 6 - x, a.y + 4 - y) - Math.hypot(b.x + 6 - x, b.y + 4 - y));
        for (const b of k === hits.length - 1 ? alive : alive.slice(0, 5)) {
          b.setData('gone', true);
          this.tweens.add({ targets: b, y: b.y + 60, x: b.x + (b.x + 6 - x) * 0.8, angle: b.x + 6 < x ? -50 : 50, duration: 650, ease: 'Quad.in' });
        }
        if (k === hits.length - 1) this.time.delayedCall(250, reveal);
        this.tweens.add({ targets: ball, x: 30, y: 54, duration: 200, onComplete: () => strike(k + 1) });
      } });
    };
    this.time.delayedCall(600, () => strike(0));
  }

  /** On retourne l'objet : dessous, les signes s'allument. */
  private underside(): void {
    this.draw('k0,0,60,60 T0,48,60,12 O0,48,60,1');
    const glow = this.draw('O4,8,52,38 o8,11,44,32').setAlpha(0);
    const front = this.draw(TOASTER.replace(/([a-zA-Z])(\d+),(\d+)/g, (_, c, x, y) => `${c}${x - 13},${y - 12}`), 30, 27).setScale(1.7);
    const under = this.draw('G-24,-15,48,30 g-23,-14,46,28 k-21,-12,3,3 k18,-12,3,3 k-21,9,3,3 k18,9,3,3 G-19,-6,38,12 k-18,-5,36,10', 30, 27).setScale(1, 0);
    const show = () => {
      sfx.power();
      this.tweens.add({ targets: glow, alpha: 0.6, duration: 500, yoyo: true, repeat: -1, hold: 300 });
      const signs = cipherText(this, W / 2, TOP + 27 * CELL + 1, '{MADE IN}', { origin: [0.5, 0.5], scale: 2, color: COLORS.gold }).setDepth(0);
      this.words.push(signs);
      this.tweens.add({ targets: signs.setAlpha(0), alpha: 1, duration: 400 });
    };
    if (reducedMotion()) {
      front.destroy();
      under.setScale(1);
      return show();
    }
    this.tweens.add({ targets: front, y: 24, duration: 500, delay: 400, ease: 'Quad.out' });
    this.tweens.add({ targets: front, scaleY: 0, duration: 260, delay: 900, onComplete: () => {
      sfx.wall();
      this.tweens.add({ targets: under, scaleY: 1, duration: 260, onComplete: show });
    } });
  }

  /** Le village et ce qu'il y a dessous, en coupe. Le puits descend vers la lueur. */
  private ground(): Phaser.GameObjects.Graphics {
    this.draw(NIGHT);
    this.draw('T0,18,60,42 O0,18,60,1 k0,30,60,30 T0,30,60,6 G3,38,9,3 G14,42,6,8 G44,37,10,3 G48,43,5,9 G6,50,4,4');
    this.draw('O3,9,12,9 o3,8,12,2 k8,13,3,5 y5,12,2,2 O45,10,12,8 o45,9,12,2 k50,13,3,5 y54,13,2,2');
    this.draw('k27,18,6,30 G25,14,10,4 g25,14,10,1 T24,7,1,8 T35,7,1,8 T23,6,14,1');
    const glow = this.draw('R-20,-7,40,14 R-14,-11,28,22 O-14,-5,28,10 O-9,-8,18,16 o-9,-4,18,8 y-5,-3,10,6 w-2,-1,4,2', 30, 54);
    if (!reducedMotion()) this.tweens.add({ targets: glow, scale: { from: 0.85, to: 1.1 }, duration: 750, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return glow;
  }

  private heat(): void {
    this.ground();
    this.draw('t18,12,3,3 r18,15,3,3 t39,12,3,3 b39,15,3,3');
    for (let k = 0; k < 5; k++) {
      const puff = this.draw('g-1,-1,3,2 w0,-2,2,2', 28 + (k % 3) * 2, 13);
      if (reducedMotion()) puff.setPosition(27 + (k % 3) * 2, 12 - k * 2.5).setAlpha(0.7 - k * 0.1);
      else this.tweens.add({ targets: puff, y: 0, x: puff.x + (k % 2 ? 4 : -4), alpha: { from: 0.9, to: 0 }, scale: { from: 0.7, to: 1.8 }, duration: 2000, delay: k * 400, repeat: -1 });
    }
    for (const at of [900, 2400, 3900]) this.time.delayedCall(at, () => sfx.wave());
  }

  /** La balle plonge dans le puits, et le titre sort de la lueur. */
  private dive(): void {
    const glow = this.ground();
    const title = () => {
      const name = text(this, W / 2, TOP + 27 * CELL, 'MADEIN', { origin: [0.5, 0.5], scale: 4, color: COLORS.gold }).setDepth(0);
      const shade = this.add.rectangle(W / 2, TOP + 27 * CELL, W, 48, COLORS.dark, 0.75).setDepth(0);
      this.children.moveBelow(shade as Phaser.GameObjects.GameObject, name as Phaser.GameObjects.GameObject);
      this.words.push(shade, name);
      this.tweens.add({ targets: [shade, name], alpha: { from: 0, to: 1 }, duration: 500 });
    };
    if (reducedMotion()) return title();
    const ball = this.ball(18, 6);
    this.tweens.add({ targets: ball, x: 30, duration: 500, delay: 300 });
    this.tweens.add({ targets: ball, y: 48, duration: 1100, delay: 500, ease: 'Quad.in', onStart: () => sfx.paddle(), onComplete: () => {
      ball.destroy();
      sfx.last();
      this.shake(0.012);
      this.tweens.killTweensOf(glow);
      this.tweens.add({ targets: glow, scale: 3, duration: 250, yoyo: true, onComplete: title });
    } });
  }
}
