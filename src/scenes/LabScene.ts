import Phaser from 'phaser';
import { sfx, unlockAudio } from '../audio/sfx';
import { GOAL } from '../core/factory';
import { openAct } from '../core/save';
import { COLORS, button, setupCamera, text } from '../gfx/ui';
import { enterDescent } from './route';

/** Raccourcis pour tester les actes sans les avoir ouverts. À retirer avant la sortie. */
export class LabScene extends Phaser.Scene {
  constructor() {
    super('Lab');
  }

  create(): void {
    setupCamera(this);
    this.add.rectangle(0, 0, 240, 432, 0x120d1c).setOrigin(0);
    text(this, 120, 22, 'Essais', { scale: 2, origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 120, 40, 'Pour tester chaque acte.\nLe menu suit l\'acte ouvert.', { origin: [0.5, 0], align: 'center', color: COLORS.dim });
    const go = (y: number, label: string, run: () => void) => button(this, y, label, () => {
      unlockAudio();
      sfx.select();
      this.time.delayedCall(40, run);
    }, { w: 212, h: 32 });
    const head = (y: number, str: string) => text(this, 14, y, str, { color: COLORS.cyan });
    head(74, 'Acte 2');
    go(88, 'Ouvrir la descente', () => {
      openAct(2);
      enterDescent(this);
    });
    go(124, 'Arène, bonus au choix', () => this.scene.start('Kit', {}));
    head(170, 'Acte 3');
    go(184, 'Ouvrir la fabrique', () => {
      openAct(3);
      this.scene.start('Factory');
    });
    head(230, 'Acte 4, tas prêté');
    go(244, 'Petit tas : 50 000', () => this.scene.start('Sky', { stock: GOAL }));
    go(280, 'Gros tas : 5 millions', () => this.scene.start('Sky', { stock: GOAL * 100 }));
    go(384, 'Menu', () => this.scene.start('Title')).label.setTint(COLORS.dim);
  }
}
