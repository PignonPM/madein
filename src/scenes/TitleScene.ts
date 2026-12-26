import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { persist, save } from '../core/save';
import { clock } from '../core/score';
import { showCredits, showHelp } from '../gfx/details';
import { COLORS, button, reducedMotion, setupCamera, text, fireDrum } from '../gfx/ui';
import { sceneOf, startRun } from './route';

/** Mur dégagé au fond de la fosse, par rangées. Un point : la terre le couvre encore. */
const WALL = ['. tole . .', 'radio tv . tole', 'tole grillepain radio tv', 'ordi tv tole micro'];
/** Objets encore enfouis, de part et d'autre des boutons. */
const BURIED: [icon: string, x: number, y: number, angle: number][] = [
  ['grillepain', 14, 262, -18], ['television', 226, 282, 14], ['jerrican', 14, 312, 24], ['microondes', 226, 340, -20], ['antenne', 13, 362, 35],
];

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    setupCamera(this);
    playTrack(MUSIC.road);
    this.drawDig();

    text(this, 123, 55, 'MADEIN', { scale: 4, origin: [0.5, 0.5], color: 0x7c2230 });
    text(this, 120, 51, 'MADEIN', { scale: 4, origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 120, 84, 'Casse-brique roguelite', { origin: [0.5, 0.5] });

    this.toggle(12, false, 'Son', 'muted');
    this.toggle(228, true, 'Musique', 'music');

    let y = save.run ? 230 : 246;
    const open = (scene: string, data?: object) => {
      unlockAudio();
      sfx.select();
      this.scene.start(scene, data);
    };
    if (save.run) {
      const saved = save.run;
      button(this, y, `Reprendre : chap. ${saved.chapter}`, () => open(sceneOf(saved), { run: saved }));
      y += 37;
    }
    button(this, y, 'Nouvelle run', () => this.play());
    y += 37;
    button(this, y, 'Campement', () => open('Workshop'), { x: 30, w: 108 });
    button(this, y, 'Crédits', () => showCredits(this), { x: 144, w: 66 });
    y += 37;
    button(this, y, `Archives ${save.known.length}/36`, () => open('Archive'), { x: 30, w: 118 });
    button(this, y, 'Aide', () => showHelp(this), { x: 154, w: 56 });
    this.input.keyboard?.once('keydown-ENTER', () => this.play());

    if (save.runs > 0) {
      text(this, 120, 383, save.bestTime === null ? `Record ${save.best}` : `Record ${save.best}, ${clock(save.bestTime)}`, { origin: [0.5, 0.5], color: COLORS.gold });
      text(this, 120, 396, `Runs ${save.runs}  Victoires ${save.wins}`, { origin: [0.5, 0.5], color: COLORS.dim });
    }
    button(this, 404, 'Essai : acte 2', () => open('Kit', {}), { h: 24 }).label.setTint(COLORS.cyan);
  }

  /** Son et musique se coupent dès le menu. */
  private toggle(x: number, right: boolean, label: string, key: 'muted' | 'music'): void {
    const on = () => (key === 'muted' ? !save.muted : save.music);
    const show = () => `${label} ${on() ? 'oui' : 'non'}`;
    const t = text(this, x, 10, show(), { origin: [right ? 1 : 0, 0], color: COLORS.dim });
    this.add.zone(right ? 120 : 0, 0, 120, 32).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
      save[key] = !save[key];
      persist();
      unlockAudio();
      sfx.select();
      t.setText(show());
    });
  }

  private play(): void {
    unlockAudio();
    sfx.select();
    startRun(this);
  }

  /** Le chantier : on dégage un mur des anciens, sous une balle pendue à la grue. */
  private drawDig(): void {
    this.add.image(0, 0, 'bg-dig').setOrigin(0);
    for (const [icon, x, y, angle] of BURIED) this.add.image(x, y, `icon-${icon}`).setScale(2).setAngle(angle).setTint(0xa08878).setAlpha(0.75);
    WALL.forEach((line, row) => line.split(' ').forEach((look, col) => {
      if (this.textures.exists(`brick-${look}-1`)) this.add.image(82 + col * 20 + 10, 184 + row * 10 + 5, `brick-${look}-1`);
    }));
    const still = reducedMotion();
    for (const [x, y] of [[66, 176], [168, 218], [203, 138]]) {
      this.add.rectangle(x, y, 3, 5, 0xffd75e);
      const glow = this.add.image(x, y, 'glow').setTint(0xf5a03a).setAlpha(0.5).setScale(1).setBlendMode('ADD');
      if (!still) this.tweens.add({ targets: glow, alpha: 0.32, scale: 0.9, duration: 380 + x * 2, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    fireDrum(this, 22, 126);
    // La balle se balance au bout de sa corde.
    const rope = this.add.container(121, 104, [
      this.add.rectangle(0, 0, 1, 62, 0xc9a06a).setOrigin(0.5, 0),
      this.add.circle(0, 68, 9, COLORS.dark),
      this.add.circle(0, 68, 8, 0xe8dcc0),
      this.add.circle(-2, 66, 4, 0xfff6e0),
    ]).setAngle(still ? 0 : -16);
    if (still) return;
    this.tweens.add({ targets: rope, angle: 16, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.particles(0, 0, 'dot', {
      x: { min: 76, max: 166 }, y: { min: 212, max: 226 }, speedY: { min: -14, max: -5 }, speedX: { min: -6, max: 6 }, lifespan: 2600, frequency: 240, scale: { min: 0.5, max: 1 }, alpha: { start: 0.5, end: 0 }, tint: 0xe8c98a,
    });
  }
}
