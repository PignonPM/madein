import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { LAYERS, stepsAt } from '../core/descent';
import { GOAL, short } from '../core/factory';
import { PORTAL_WINS, persist, save } from '../core/save';
import { clock } from '../core/score';
import { showCredits, showHelp } from '../gfx/details';
import { COLORS, button, reducedMotion, setupCamera, text, fireDrum } from '../gfx/ui';
import { enterDescent, sceneOf, startRun } from './route';

/** Ombre du titre, selon l'acte. */
const SHADE = [0x7c2230, 0x4c2f74, 0x9a4a24, 0x275a86];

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
    const { act } = save;
    playTrack([MUSIC.road, MUSIC.story, MUSIC.fights[1], MUSIC.fights[2]][act - 1]);
    if (act === 1) this.drawDig();
    else if (act === 2) this.drawWell();
    else if (act === 3) this.drawFactory();
    else this.drawSky();

    text(this, 123, 55, 'MADEIN', { scale: 4, origin: [0.5, 0.5], color: SHADE[act - 1] });
    text(this, 120, 51, 'MADEIN', { scale: 4, origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 120, 84, save.ended ? 'La machine est éteinte' : act === 1 ? 'Casse-brique roguelite' : `Acte ${act}`, { origin: [0.5, 0.5] });

    this.toggle(12, false, 'Son', 'muted');
    this.toggle(228, true, 'Musique', 'music');

    const wide = (y: number, label: string, onTap: () => void) => button(this, y, label, () => this.open(onTap), { x: 26, w: 188, h: 32 });
    const share = (y: number, list: [string, () => void][]) => {
      const w = Math.floor((188 - 6 * (list.length - 1)) / list.length);
      list.forEach(([label, onTap], i) => button(this, y, label, () => this.open(onTap), { x: 26 + i * (w + 6), w, h: 28 }));
    };
    // L'acte en cours d'abord, puis les précédents : on y retourne pour gagner des bonus ou des balles.
    const saved = save.run;
    const run: [string, () => void] = saved ? [act === 1 ? `Reprendre : chap. ${saved.chapter}` : `Run chap. ${saved.chapter}`, () => this.scene.start(sceneOf(saved), { run: saved })] : ['Nouvelle run', () => startRun(this)];
    const well: [string, () => void] = [save.descent ? `Puits, ${stepsAt(save.descent.floor)} pas` : 'Le puits', () => enterDescent(this)];
    const mill: [string, () => void] = ['Fabrique', () => this.scene.start('Factory')];
    const ready = (save.factory?.balls ?? 0) >= GOAL;
    const main = act === 1 ? run : act === 2 ? [save.descent ? `Descendre : ${stepsAt(save.descent.floor)} pas` : 'Descendre', well[1]] as typeof run : act === 3 || !ready ? ['La fabrique', mill[1]] as typeof run : ['Monter au ciel', () => this.scene.start('Sky')] as typeof run;
    wide(234, ...main).label.setTint(COLORS.gold);
    if (act === 1 && saved) wide(270, 'Nouvelle run', () => startRun(this));
    else if (act > 1) share(270, act === 2 ? [['Acte 1', run[1]]] : act === 3 || !ready ? [['Le puits', well[1]], ['Acte 1', run[1]]] : [['Fabrique', mill[1]], ['Puits', well[1]]]);
    if (act === 4 && ready) share(302, [['Acte 1', run[1]]]);
    const y = act === 1 && !saved ? 276 : act === 4 && ready ? 334 : 306;
    share(y, [['Campement', () => this.scene.start('Workshop')], [`Signes ${save.known.length}`, () => this.scene.start('Archive')]]);
    button(this, y + 32, 'Crédits', () => this.open(() => showCredits(this)), { x: 26, w: 66, h: 26 });
    button(this, y + 32, 'Aide', () => this.open(() => showHelp(this)), { x: 98, w: 46, h: 26 });
    button(this, y + 32, 'Essais', () => this.open(() => this.scene.start('Lab')), { x: 150, w: 64, h: 26 }).label.setTint(COLORS.cyan);
    this.input.keyboard?.once('keydown-ENTER', () => this.open(main[1]));

    if (act === 1 && save.runs > 0) {
      text(this, 120, 392, save.bestTime === null ? `Record ${save.best}` : `Record ${save.best}, ${clock(save.bestTime)}`, { origin: [0.5, 0.5], color: COLORS.gold });
      text(this, 120, 408, `Runs ${save.runs}  Portail ${save.wins}/${PORTAL_WINS}`, { origin: [0.5, 0.5], color: COLORS.dim });
    } else if (act >= 3 && save.factory) text(this, 120, 412, `${short(save.factory.balls)} balles`, { origin: [0.5, 0.5], color: save.ended ? COLORS.dark : COLORS.gold });
  }

  private open(run: () => void): void {
    unlockAudio();
    sfx.select();
    run();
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

  /** Acte 2 : le puits en coupe, et les quatre raquettes autour du noyau. */
  private drawWell(): void {
    const still = reducedMotion();
    LAYERS.forEach((l, i) => {
      this.add.rectangle(0, i * 108, 240, 108, l.earth).setOrigin(0).setAlpha(0.75);
      const g = this.add.graphics();
      for (let k = 0; k < 40; k++) g.fillStyle(l.sky, 0.5).fillRect((k * 53 + i * 17) % 240, i * 108 + ((k * 37) % 106), 6, 2);
      g.fillStyle(l.glow, 0.5);
      for (let x = 0; x < 240; x += 4) g.fillRect(x, i * 108 + Math.round(3 * Math.sin(x / 15 + i)), 4, 2);
    });
    this.add.rectangle(120, 0, 176, 432, 0x0e0a14, 0.82).setOrigin(0.5, 0);
    const at = { x: 120, y: 160 };
    this.add.image(at.x, at.y, 'glow').setScale(2.6).setTint(0xc79bff).setAlpha(0.55);
    const rings = [[42, 16, 'brick-tole-1', 26000], [27, 9, 'brick-tv-1', -17000]] as const;
    for (const [r, n, look, time] of rings) {
      const ring = this.add.container(at.x, at.y, Array.from({ length: n - 2 }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return this.add.image(Math.cos(a) * r, Math.sin(a) * r, look).setScale(0.7).setRotation(a + Math.PI / 2);
      }));
      if (!still) this.tweens.add({ targets: ring, angle: time > 0 ? 360 : -360, duration: Math.abs(time), repeat: -1 });
    }
    this.add.circle(at.x, at.y, 10, 0xe6ccff);
    const pads = this.add.container(at.x, at.y, [[0, -62, 44, 7], [0, 62, 44, 7], [-72, 0, 7, 44], [72, 0, 7, 44]].map(([x, y, w, h]) => this.add.rectangle(x, y, w, h, 0xe8dcc0).setStrokeStyle(1, COLORS.dark)));
    if (!still) this.tweens.add({ targets: pads, scale: 1.05, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** Acte 3 : il pleut des balles dans la fabrique. */
  private drawFactory(): void {
    this.add.rectangle(0, 0, 240, 432, 0x1c1620).setOrigin(0);
    const g = this.add.graphics();
    g.fillStyle(0x3a3240).fillRect(0, 96, 240, 8).fillRect(20, 104, 14, 130).fillRect(206, 104, 14, 130).fillRect(90, 104, 60, 26).fillStyle(0x5a4a5c).fillRect(96, 110, 48, 14);
    g.fillStyle(0xf5873a).fillRect(104, 114, 32, 6);
    this.add.image(120, 118, 'glow').setTint(0xf5873a).setScale(1.6).setAlpha(0.6).setBlendMode('ADD');
    // Le tas, plus haut quand la fabrique a déjà beaucoup donné.
    const high = 14 + 8 * Math.min(9, Math.log10(1 + (save.factory?.balls ?? 0)));
    for (let i = 0; i < 620; i++) {
      const x = (i * 47) % 240;
      const top = 230 - high * Math.sin((x / 240) * Math.PI);
      const y = top + Math.floor(i / 240 * 7) * 5 + (i % 3);
      g.fillStyle(i % 4 ? 0xfff6e0 : 0xd8c8a8).fillRect(x, y, 5, 5);
    }
    g.fillStyle(0x241c28).fillRect(0, 236, 240, 196);
    if (!reducedMotion()) this.add.particles(0, 0, 'ball-os', { x: { min: 98, max: 142 }, y: 130, speedY: { min: 40, max: 90 }, speedX: { min: -40, max: 40 }, gravityY: 90, lifespan: 850, frequency: 90, scale: 0.8 });
  }

  /** Acte 4 : la machine attend dans le ciel. Éteinte, elle ne brille plus et le jour se lève. */
  private drawSky(): void {
    const { ended } = save;
    const bands = ended ? [0x3a5a8a, 0x6a8ab0, 0xe8b88a, 0xf5d8a0] : [0x101428, 0x161c38, 0x1c2444, 0x2a3260];
    bands.forEach((c, i) => this.add.rectangle(0, i * 108, 240, 108, c).setOrigin(0));
    const g = this.add.graphics();
    if (!ended) for (let i = 0; i < 60; i++) g.fillStyle(0xffffff, 0.3 + (i % 5) * 0.14).fillRect((i * 71) % 240, (i * 43) % 300, 1, 1);
    const [x, y] = [120, 158];
    g.fillStyle(0x2c3350).fillRect(x - 84, y - 24, 168, 44).fillStyle(0x4a5478).fillRect(x - 80, y - 20, 160, 34).fillStyle(0xcfd6e0).fillCircle(x, y, 34).fillStyle(0x1a1a2a).fillCircle(x, y, 28);
    if (ended) {
      g.fillStyle(0x59606e).fillRect(x - 20, y - 1, 40, 3);
      return;
    }
    const eye = this.add.container(x, y, [this.add.circle(0, 0, 13, 0xff5a4d), this.add.rectangle(-3, -3, 5, 5, 0xffffff)]);
    this.add.image(x, y, 'glow').setTint(0xff5a4d).setScale(2).setAlpha(0.5).setBlendMode('ADD');
    if (!reducedMotion()) this.tweens.add({ targets: eye, x: { from: x - 9, to: x + 9 }, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut', hold: 500 });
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
