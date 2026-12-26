import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { FAMILIES } from '../core/families';
import { learnAll, save, strike } from '../core/save';
import { BEFORE, BRICKS, HOLE, LETTER, UNDER_LAST, VILLAGE, type Page } from '../core/story';
import { LAST_BRICK, WALL, canStrike } from '../core/wall';
import { WALL_CELL, drawWall } from '../gfx/wall';
import { COLORS, button, cipherText, reducedMotion, setupCamera, text } from '../gfx/ui';

/** Des pages à lire, ou le mur à frapper, puis où aller ensuite. */
export type StoryData = { then: (scene: Phaser.Scene) => void } & (
  | { pages: readonly Page[]; title?: string }
  | { wall: true }
);

const WALL_TOP = 40;

/** Pages d'histoire, et mur que chaque victoire entame. */
export class StoryScene extends Phaser.Scene {
  private leaving = false;
  private then!: StoryData['then'];

  constructor() {
    super('Story');
  }

  create(data: StoryData): void {
    this.leaving = false;
    this.then = data.then;
    setupCamera(this);
    playTrack(MUSIC.story);
    if ('pages' in data) this.show(data.pages, () => this.leave(), data.title);
    else this.wall();
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx.select();
    this.time.delayedCall(40, () => this.then(this));
  }

  // --- Pages ----------------------------------------------------------------

  /** Une image et quelques lignes par page. Tout l'écran fait avancer. */
  private show(pages: readonly Page[], done: () => void, title = '', i = 0): void {
    this.children.removeAll(true);
    this.input.keyboard?.removeAllListeners('keydown');
    const { art, text: said, decipher } = pages[i];
    if (decipher) learnAll();
    this.add.rectangle(0, 0, 240, 432, COLORS.dark).setOrigin(0);
    text(this, 120, 40, title, { origin: [0.5, 0.5], color: COLORS.gold });
    const picture = this.add.image(120, 130, `story-${art}`);
    const words = cipherText(this, 120, 222, said, { origin: [0.5, 0], maxWidth: 208, align: 'center' });
    // Une image qui reste d'une page à l'autre ne clignote pas.
    if (pages[i - 1]?.art !== art) {
      this.tweens.add({ targets: picture.setAlpha(0), alpha: 1, duration: 500 });
      if (!reducedMotion()) this.tweens.add({ targets: picture, scale: 1.05, duration: 6000 });
    } else picture.setScale(reducedMotion() ? 1 : 1.05);
    this.tweens.add({ targets: words.setAlpha(0), alpha: 1, delay: 150, duration: 400 });
    if (decipher) this.cameras.main.flash(500, 125, 232, 224);
    const gap = Math.min(12, 200 / pages.length);
    if (pages.length > 1) pages.forEach((_, k) => this.add.rectangle(120 + (k - (pages.length - 1) / 2) * gap, 360, 6, 6, k <= i ? COLORS.gold : 0x5a3c34));

    let turned = false;
    // Après le clic en cours : on ne détruit pas un bouton pendant son propre appui.
    const turn = (go: () => void) => {
      if (turned) return;
      turned = true;
      unlockAudio();
      sfx.select();
      this.time.delayedCall(30, go);
    };
    const last = i === pages.length - 1;
    const next = () => turn(last ? done : () => this.show(pages, done, title, i + 1));
    this.add.zone(0, 0, 240, 370).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', next);
    if (last) button(this, 384, 'Continuer', next, { h: 34 }).label.setTint(COLORS.gold);
    else {
      const skip = () => turn(() => {
        if (pages.some((p) => p.decipher)) learnAll();
        done();
      });
      button(this, 384, 'Passer', skip, { x: 14, w: 80, h: 34 }).label.setTint(COLORS.dim);
      button(this, 384, 'Suite', next, { x: 104, w: 122, h: 34 }).label.setTint(COLORS.gold);
    }
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => !e.repeat && next());
  }

  // --- Mur ------------------------------------------------------------------

  /** Le joueur choisit sa brique : la toucher montre son don, le bouton lance la balle. */
  private wall(): void {
    this.add.rectangle(0, 0, 240, 432, COLORS.dark).setOrigin(0);
    text(this, 120, 18, 'Le mur sous le soleil', { origin: [0.5, 0.5], color: COLORS.gold });
    const bricks = drawWall(this, WALL_TOP, save.wall);
    let shown: Phaser.GameObjects.GameObject[] = [];
    let busy = false;
    const show = (build: () => void) => {
      shown.forEach((o) => o.destroy());
      const before = new Set(this.children.list);
      build();
      shown = this.children.list.filter((o) => !before.has(o));
    };
    show(() => {
      text(this, 120, 184, BEFORE, { origin: [0.5, 0], maxWidth: 208, align: 'center' });
      text(this, 120, 260, 'Touche une brique.', { origin: [0.5, 0], color: COLORS.gold });
    });
    const pick = (i: number) => {
      if (busy) return;
      unlockAudio();
      sfx.select();
      show(() => {
        const { family, gift, desc } = WALL[i];
        const at = bricks[i]!;
        this.add.rectangle(at.x + 1, at.y + 1, WALL_CELL.w - 2, WALL_CELL.h - 2).setOrigin(0).setStrokeStyle(2, COLORS.gold);
        text(this, 120, 178, `Marque : ${FAMILIES[family].name}`, { origin: [0.5, 0], color: FAMILIES[family].color });
        text(this, 120, 200, gift, { origin: [0.5, 0], color: COLORS.gold });
        text(this, 120, 220, desc, { origin: [0.5, 0], maxWidth: 208, align: 'center' });
        text(this, 120, 276, 'Pour toutes tes balles,\net pour toujours.', { origin: [0.5, 0], align: 'center', color: COLORS.dim });
        if (!canStrike(save.wall, i)) {
          text(this, 120, 330, 'Elle ne bouge pas.\nLes autres la tiennent.', { origin: [0.5, 0], align: 'center', color: COLORS.red });
          return;
        }
        button(this, 336, 'Lancer la balle', () => {
          if (busy || !strike(i)) return;
          busy = true;
          this.time.delayedCall(30, () => {
            show(() => {});
            this.hit(i, bricks[i]!, () => show(() => this.open(i, () => show(() => this.visit(i)))));
          });
        }, { h: 40 }).label.setTint(COLORS.gold);
      });
    };
    bricks.forEach((b, i) => b && this.add.zone(b.x, b.y, WALL_CELL.w, WALL_CELL.h).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => pick(i)));
  }

  /** La balle frappe trois fois, et y laisse toute sa force. */
  private hit(i: number, target: Phaser.GameObjects.Container, done: () => void): void {
    const x = target.x + WALL_CELL.w / 2;
    const y = target.y + WALL_CELL.h / 2;
    const ball = this.add.image(120, 400, `ball-${save.ball}`).setScale(2);
    const fly = (left: number) => this.tweens.add({
      targets: ball, x, y: y + WALL_CELL.h / 2, duration: 260 + left * 90, ease: 'Quad.in',
      onComplete: () => {
        if (left > 0) {
          sfx.clang();
          if (!reducedMotion()) this.cameras.main.shake(90, 0.006);
          target.setAlpha(0.7 + left * 0.1);
          this.tweens.add({ targets: ball, x: 120, y: 320, duration: 300, ease: 'Quad.out', onComplete: () => fly(left - 1) });
          return;
        }
        sfx.last();
        sfx.win();
        if (!reducedMotion()) this.cameras.main.shake(300, 0.012);
        target.destroy();
        for (let k = 0; k < 10; k++) {
          const bit = this.add.rectangle(x + ((k % 5) - 2) * 11, y + (k > 4 ? 8 : -8), 9, 9, k % 2 ? 0x8a7468 : FAMILIES[WALL[i].family].color);
          this.tweens.add({ targets: bit, y: bit.y + 220, x: bit.x + ((k % 5) - 2) * 14, angle: 180, alpha: 0, duration: 800, ease: 'Quad.in', onComplete: () => bit.destroy() });
        }
        this.tweens.add({ targets: ball, y: 440, alpha: 0.2, duration: 900, ease: 'Quad.in', onComplete: () => ball.destroy() });
        this.time.delayedCall(950, done);
      },
    });
    fly(2);
  }

  /** Première page : ce qu'on voit par le trou, et ce que la brique contient. */
  private open(i: number, next: () => void): void {
    const { family } = WALL[i];
    text(this, 120, 170, HOLE[save.wall.length - 1].replace(/\{.*\}/, ''), { origin: [0.5, 0], maxWidth: 208, align: 'center' });
    if (save.wall.length === WALL.length) cipherText(this, 120, 202, HOLE[WALL.length - 1].replace(/^[^{]*/, ''), { origin: [0.5, 0], color: COLORS.cyan });
    text(this, 120, 222, 'Dans la brique :', { origin: [0.5, 0], color: COLORS.dim });
    this.add.rectangle(120, 306, 224, 128, 0x3d2826).setStrokeStyle(1, FAMILIES[family].color);
    cipherText(this, 120, 246, BRICKS[family]!.inside, { origin: [0.5, 0], maxWidth: 208, align: 'center', color: COLORS.cyan });
    button(this, 384, 'Rentrer au village', () => {
      sfx.select();
      this.time.delayedCall(30, next);
    }, { h: 34 });
  }

  /** Seconde page : le peuple qui reconnaît sa marque, et son don. */
  private visit(i: number): void {
    const { family, gift, desc } = WALL[i];
    const count = save.wall.length;
    this.add.image(26, 184, `emblem-${family}`).setScale(2).setTint(FAMILIES[family].color);
    const said = text(this, 44, 172, BRICKS[family]!.visit, { maxWidth: 184 });
    if (i === LAST_BRICK) cipherText(this, 120, 182 + said.height, UNDER_LAST, { origin: [0.5, 0], color: COLORS.cyan });
    this.add.rectangle(120, 314, 216, 66, 0x3d2826).setStrokeStyle(1, FAMILIES[family].color);
    text(this, 120, 288, gift, { origin: [0.5, 0], color: COLORS.gold });
    text(this, 120, 306, desc, { origin: [0.5, 0], maxWidth: 208, align: 'center' });
    text(this, 120, 364, `${count}/${WALL.length} briques ouvertes`, { origin: [0.5, 0.5], color: COLORS.dim });
    const pages = count === WALL.length ? LETTER : [VILLAGE[count - 1]];
    button(this, 384, 'Continuer', () => {
      sfx.select();
      this.time.delayedCall(30, () => this.show(pages, () => this.leave()));
    }, { h: 34 });
  }
}
