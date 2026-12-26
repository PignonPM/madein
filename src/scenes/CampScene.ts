import Phaser from 'phaser';
import { skyAt } from '../core/chapters';
import { MAP_ROWS } from '../core/map';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { DIG, camp, maxLives, tinkerTarget, type CampChoice, type RunState } from '../core/run';
import { save } from '../core/save';
import { upgradeById } from '../core/upgrades';
import { effectText } from '../gfx/details';
import { COLORS, fireDrum, panel, setupCamera, status, text } from '../gfx/ui';
import { keep, sceneOf } from './route';

/** Refuge : une seule action avant de repartir. */
export class CampScene extends Phaser.Scene {
  private run!: RunState;
  private done = false;

  constructor() {
    super('Camp');
  }

  create({ run }: { run: RunState }): void {
    this.run = run;
    this.done = false;
    setupCamera(this);
    playTrack(MUSIC.road);
    this.add.image(0, 0, `bg-${skyAt(run.chapter, run.row, MAP_ROWS)}`).setOrigin(0);
    status(this, run);
    text(this, 120, 48, 'Refuge', { scale: 2, origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 120, 72, 'Une seule action.', { origin: [0.5, 0.5], color: COLORS.dim });
    fireDrum(this, 120, 372);

    const target = tinkerTarget(run);
    this.option(92, 58, 'rest', 'icon-heart', 'Dormir', run.lives < maxLives(run) ? 'Rend une vie.' : 'Vies au maximum.', run.lives < maxLives(run));
    // Le bricolage montre le pouvoir et ce que son niveau de plus change vraiment.
    const tinker = this.option(156, 112, 'tinker', target ? `icon-${target}` : 'icon-moteur', 'Bricoler', target ? '' : 'Aucun pouvoir à monter.', target !== null);
    if (target) {
      const u = upgradeById(target);
      const level = run.owned[target];
      text(this, 74, tinker + 22, u.name);
      text(this, 74, tinker + 36, `Niveau ${level}>${level + 1}`, { color: COLORS.cyan });
      effectText(this, 22, tinker + 60, u, level, level + 1, 196);
    }
    this.option(274, 58, 'dig', 'icon-boulon', 'Fouiller', `+${DIG.coins} boulons\n+${DIG.fragments} fragments`, true);
  }

  private option(y: number, h: number, choice: CampChoice, icon: string, name: string, desc: string, enabled: boolean): number {
    const { highlight } = panel(this, 14, y, 212, h);
    this.add.rectangle(20, y + 7, 44, 44, COLORS.dark).setOrigin(0);
    this.add.image(42, y + 29, icon).setScale(3);
    text(this, 74, y + 7, name, { color: COLORS.gold });
    if (desc) text(this, 74, y + 24, desc);
    if (!enabled) {
      this.add.rectangle(14, y, 212, h, COLORS.dark, 0.6).setOrigin(0);
      return y;
    }
    const zone = this.add.zone(14, y, 212, h).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => highlight(true));
    zone.on('pointerout', () => highlight(false));
    zone.on('pointerup', () => this.choose(choice));
    return y;
  }

  private choose(choice: CampChoice): void {
    if (this.done || !camp(this.run, choice)) return;
    this.done = true;
    if (choice === 'dig') save.fragments += DIG.fragments;
    unlockAudio();
    sfx.power();
    keep(this.run);
    this.time.delayedCall(250, () => this.scene.start(sceneOf(this.run), { run: this.run }));
  }
}
