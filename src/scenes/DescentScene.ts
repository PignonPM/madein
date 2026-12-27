import Phaser from 'phaser';
import { sfx, unlockAudio } from '../audio/sfx';
import { MUSIC, playTrack } from '../audio/tracks';
import { BOONS, FLOORS, LAYERS, climbBack, descend, finds, kitOf, stepsAt, type Descent, type Find } from '../core/descent';
import { FAMILIES } from '../core/families';
import { PAD_BONUS } from '../core/portal';
import { openAct, persist, save } from '../core/save';
import { clock } from '../core/score';
import { BOTTOM } from '../core/story';
import { COLORS, button, panel, reducedMotion, setupCamera, text } from '../gfx/ui';
import { enterDescent, playFloor, startRun, tell } from './route';

/** Le puits vu en coupe, le choix d'une trouvaille, une chute, ou le fond. */
export interface DescentData { mode: 'camp' | 'finds' | 'fall' | 'bottom'; left?: number }

const SHAFT = { x: 14, y: 44, w: 58, h: 250 };

export class DescentScene extends Phaser.Scene {
  private busy = false;

  constructor() {
    super('Descent');
  }

  create({ mode, left = 0 }: DescentData): void {
    this.busy = false;
    setupCamera(this);
    playTrack(MUSIC.story);
    const d = save.descent;
    if (!d) {
      enterDescent(this);
      return;
    }
    this.add.rectangle(0, 0, 240, 432, LAYERS[FLOORS[d.floor].layer].sky).setOrigin(0);
    if (mode === 'camp') this.camp(d);
    else if (mode === 'finds') this.finds(d);
    else if (mode === 'fall') this.fall(d, left);
    else this.bottom(d);
  }

  private go(run: () => void): void {
    if (this.busy) return;
    this.busy = true;
    unlockAudio();
    sfx.select();
    this.time.delayedCall(40, run);
  }

  /** Coupe du puits : une bande par couche, un point par étage. */
  private shaft(d: Descent): void {
    const { x, y, w, h } = SHAFT;
    const step = h / FLOORS.length;
    this.add.rectangle(x - 2, y - 2, w + 4, h + 4, COLORS.dark).setOrigin(0);
    FLOORS.forEach(({ layer, first }, i) => {
      const l = LAYERS[layer];
      this.add.rectangle(x, y + i * step, w, step, l.earth).setOrigin(0).setAlpha(i <= d.floor ? 1 : 0.45);
      this.add.rectangle(x + 18, y + i * step, 22, step, l.sky).setOrigin(0);
      if (first) this.add.rectangle(x, y + i * step, w, 1, l.glow).setOrigin(0);
      this.add.circle(x + 29, y + (i + 0.5) * step, i === d.floor ? 6 : 3, i < d.floor ? 0x8a7a6a : i === d.floor ? l.glow : 0x4a4048);
    });
    const spot = this.add.image(x + 29, y + (d.floor + 0.5) * step, 'glow').setTint(LAYERS[FLOORS[d.floor].layer].glow).setScale(0.7).setBlendMode('ADD');
    if (!reducedMotion()) this.tweens.add({ targets: spot, scale: 1, duration: 700, yoyo: true, repeat: -1 });
  }

  private bonuses(d: Descent, x: number, y: number): void {
    const { pads, balls } = kitOf(d, save.kit);
    const row = (label: string, list: (keyof typeof FAMILIES | null)[], top: number) => {
      text(this, x, top, label, { color: COLORS.dim });
      const worn = list.filter((f) => f !== null);
      if (worn.length === 0) text(this, x, top + 15, 'Aucun bonus', { color: COLORS.dim });
      worn.forEach((f, i) => this.add.image(x + 7 + i * 22, top + 20, `emblem-${f}`).setScale(2).setTint(FAMILIES[f].color));
    };
    row('Raquettes', pads, y);
    row('Balles', balls, y + 36);
  }

  private camp(d: Descent): void {
    const { layer, first } = FLOORS[d.floor];
    const l = LAYERS[layer];
    text(this, 120, 18, 'Le puits', { scale: 2, origin: [0.5, 0.5], color: COLORS.gold });
    this.shaft(d);
    text(this, 84, 46, l.name, { color: l.glow });
    text(this, 84, 60, `${stepsAt(d.floor)} pas sous\nle mur`);
    const rule = text(this, 84, 90, l.rule, { maxWidth: 148 });
    if (first) text(this, 84, 98 + rule.height, l.tale, { maxWidth: 148, color: COLORS.dim });
    for (let i = 0; i < d.lives; i++) this.add.image(90 + i * 12, 216, 'icon-heart');
    this.bonuses(d, 84, 230);
    button(this, 308, 'Descendre', () => this.go(() => playFloor(this)), { w: 212, h: 38 }).label.setTint(COLORS.gold);
    button(this, 354, 'Acte 1 : plus de bonus', () => this.go(() => startRun(this)), { w: 212, h: 28 });
    button(this, 390, 'Du début', () => this.go(() => {
      save.descent = null;
      enterDescent(this);
    }), { x: 14, w: 102, h: 28 }).label.setTint(COLORS.dim);
    button(this, 390, 'Menu', () => this.go(() => this.scene.start('Title')), { x: 124, w: 102, h: 28 });
  }

  /** Un étage fini : une trouvaille parmi trois. Le choix part aussitôt, on descend. */
  private finds(d: Descent): void {
    text(this, 120, 26, 'Le noyau s\'ouvre', { origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 120, 42, 'Choisis ce que tu gardes', { origin: [0.5, 0.5], color: COLORS.dim });
    finds(d, save.kit).forEach((f, i) => this.card(f, 60 + i * 92, d));
    this.bonuses(d, 14, 342);
  }

  private card(find: Find, y: number, d: Descent): void {
    const family = 'family' in find ? FAMILIES[find.family] : null;
    const boon = 'boon' in find ? BOONS[find.boon] : null;
    const { highlight } = panel(this, 12, y, 216, 84);
    if ('family' in find) this.add.image(34, y + 40, `emblem-${find.family}`).setScale(4).setTint(FAMILIES[find.family].color);
    else this.add.image(34, y + 40, `icon-${boon!.icon}`).setScale(2);
    text(this, 60, y + 10, family ? family.name : boon!.name, { color: family?.color ?? COLORS.gold });
    text(this, 60, y + 26, 'family' in find ? PAD_BONUS[find.family] : boon!.desc, { maxWidth: 160 });
    this.add.zone(12, y, 216, 84).setOrigin(0).setInteractive({ useHandCursor: true })
      .on('pointerover', () => highlight(true))
      .on('pointerout', () => highlight(false))
      .on('pointerup', () => this.go(() => {
        sfx.power();
        const before = FLOORS[d.floor].layer;
        descend(d, find);
        persist();
        // Une couche nouvelle se présente. Sinon on enchaîne.
        if (FLOORS[d.floor].layer !== before) this.scene.start('Descent', { mode: 'camp' });
        else playFloor(this);
      }));
  }

  private fall(d: Descent, left: number): void {
    const { layer } = FLOORS[d.floor];
    text(this, 120, 40, 'Tu remontes', { scale: 2, origin: [0.5, 0.5], color: COLORS.red });
    text(this, 120, 66, `Noyau : encore ${left}`, { origin: [0.5, 0.5] });
    text(this, 120, 82, `${stepsAt(d.floor)} pas, ${clock(d.time)}`, { origin: [0.5, 0.5], color: COLORS.dim });
    climbBack(d);
    persist();
    panel(this, 12, 108, 216, 112);
    text(this, 120, 122, 'Acte 2', { origin: [0.5, 0], color: COLORS.gold });
    text(this, 120, 138, `Tu repars de l'entrée :\n${LAYERS[layer].name}.`, { origin: [0.5, 0], align: 'center' });
    button(this, 176, 'Redescendre', () => this.go(() => playFloor(this)), { w: 196, h: 34 }).label.setTint(COLORS.gold);
    panel(this, 12, 232, 216, 126);
    text(this, 120, 246, 'Acte 1', { origin: [0.5, 0], color: COLORS.gold });
    text(this, 120, 262, 'Une victoire là-haut\najoute un bonus de\nraquette et un de balle.', { origin: [0.5, 0], align: 'center' });
    button(this, 314, 'Refaire une run', () => this.go(() => startRun(this)), { w: 196, h: 34 });
    button(this, 378, 'Menu', () => this.go(() => this.scene.start('Title')), { w: 196, h: 30 }).label.setTint(COLORS.dim);
  }

  private bottom(d: Descent): void {
    text(this, 120, 60, 'Le fond', { scale: 2, origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 120, 100, `${FLOORS.length} étages en ${clock(d.time)}\n${d.falls} chute${d.falls > 1 ? 's' : ''}`, { origin: [0.5, 0], align: 'center' });
    openAct(3);
    save.descent = null;
    persist();
    button(this, 384, 'Ouvrir la porte', () => this.go(() => tell(this, BOTTOM, (s) => s.scene.start('Factory'), 'Derrière la porte')), { h: 36 }).label.setTint(COLORS.gold);
    this.add.image(120, 220, 'story-porte');
  }
}
