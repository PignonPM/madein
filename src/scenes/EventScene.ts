import Phaser from 'phaser';
import { skyAt } from '../core/chapters';
import { MAP_ROWS } from '../core/map';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { canChoose, eventById, type EventChoice } from '../core/events';
import { chooseEvent, type EventResult, type RunState } from '../core/run';
import { rememberTale, save } from '../core/save';
import { newSteps, upgradeById, type Owned } from '../core/upgrades';
import { effectText, showDetails, showSynergies } from '../gfx/details';
import { COLORS, button, cipherText, panel, relicName, setupCamera, status, text } from '../gfx/ui';
import { keep, sceneOf } from './route';

/** Rencontre secrète : une image, un récit, et un choix dont on ne connaît pas toujours la suite. */
export class EventScene extends Phaser.Scene {
  private run!: RunState;
  private result: EventResult | null = null;
  private busy = false;
  /** Paliers de famille franchis grâce à la rencontre. */
  private reached: ReturnType<typeof newSteps> = [];

  constructor() {
    super('Event');
  }

  create({ run }: { run: RunState }): void {
    this.run = run;
    this.result = null;
    this.busy = false;
    setupCamera(this);
    playTrack(MUSIC.meeting);
    const event = eventById(run.event!);
    this.add.image(0, 0, `bg-${skyAt(this.run.chapter, this.run.row, MAP_ROWS)}`).setOrigin(0);
    this.add.rectangle(0, 0, 240, 432, COLORS.dark, 0.6).setOrigin(0);
    status(this, run);
    text(this, 120, 36, event.name, { origin: [0.5, 0.5], color: COLORS.gold });
    panel(this, 28, 48, 184, 82);
    this.add.rectangle(30, 50, 180, 78, 0x20302f).setOrigin(0);
    this.add.image(120, 89, `event-${event.tale ?? event.id}`);
    cipherText(this, 16, 140, event.text, { maxWidth: 212 });
    event.choices.forEach((choice, i) => this.option(208 + i * 62, choice, i));
  }

  private option(y: number, choice: EventChoice, index: number): void {
    const { highlight } = panel(this, 12, y, 216, 48);
    cipherText(this, 22, y + 9, choice.label, { color: COLORS.gold });
    cipherText(this, 22, y + 27, choice.hint);
    if (!canChoose(this.run, choice)) {
      this.add.rectangle(12, y, 216, 48, COLORS.dark, 0.65).setOrigin(0);
      return;
    }
    const zone = this.add.zone(12, y, 216, 48).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => highlight(true));
    zone.on('pointerout', () => highlight(false));
    zone.on('pointerup', () => this.choose(index));
  }

  private choose(index: number): void {
    if (this.busy) return;
    const { event } = this.run;
    const before: Owned = { ...this.run.owned };
    const result = chooseEvent(this.run, index);
    if (!result) return;
    this.reached = newSteps(before, this.run.owned);
    this.busy = true;
    this.result = result;
    save.fragments += result.fragments;
    rememberTale(event!, index);
    keep(this.run);
    unlockAudio();
    if (result.lives < 0) sfx.lose();
    else sfx.power();
    this.time.delayedCall(80, () => this.showResult());
  }

  /** Un objet gagné ou monté d'un niveau, avec son effet. Le toucher ouvre sa page. Renvoie la hauteur prise. */
  private item(y: number, id: string, roomy: boolean): number {
    const u = upgradeById(id);
    const level = this.run.owned[id] ?? 1;
    const better = this.result!.improved.includes(id);
    this.add.image(30, y, `icon-${id}`).setScale(2);
    cipherText(this, 50, y, relicName(u), { origin: [0, 0.5], color: COLORS.gold });
    this.add.rectangle(188, y - 8, 40, 15, COLORS.dark).setOrigin(0).setStrokeStyle(1, COLORS.cyan);
    text(this, 208, y, 'Info', { origin: [0.5, 0.5], color: COLORS.cyan });
    let height = 22;
    if (roomy) {
      const effect = effectText(this, 50, y + 12, u, better ? level - 1 : level, level, 176);
      height = 12 + Math.round(effect.height);
    }
    this.add.zone(12, y - 14, 216, height + 14).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
      sfx.select();
      showDetails(this, id, level, this.run.owned);
    });
    return height;
  }

  private showResult(): void {
    const r = this.result!;
    this.children.removeAll(true);
    this.add.image(0, 0, `bg-${skyAt(this.run.chapter, this.run.row, MAP_ROWS)}`).setOrigin(0);
    this.add.rectangle(0, 0, 240, 432, COLORS.dark, 0.6).setOrigin(0);
    status(this, this.run);
    cipherText(this, 120, 96, r.text, { origin: [0.5, 0], maxWidth: 208, align: 'center' });

    const lines: [icon: string, label: string, good: boolean][] = [];
    const amount = (n: number, icon: string, one: string) => {
      if (n !== 0) lines.push([icon, `${n > 0 ? '+' : ''}${n} ${one}${Math.abs(n) > 1 ? 's' : ''}`, n > 0]);
    };
    amount(r.lives, 'icon-heart', 'vie');
    amount(r.revives, 'icon-defib', 'défibrillateur');
    amount(r.coins, 'icon-boulon', 'boulon');
    amount(r.fragments, 'icon-fragment', 'fragment');
    for (const id of r.lost) lines.push([`icon-${id}`, `Perdu : ${relicName(upgradeById(id))}`, false]);
    const items = [...r.gained, ...r.improved];
    // Les effets s'écrivent en entier tant qu'ils tiennent. Au-delà, « Info » les donne.
    const roomy = items.length <= 2 && lines.length <= 2;
    let y = 160;
    for (const [icon, label, good] of lines) {
      this.add.image(30, y, icon).setScale(2);
      cipherText(this, 50, y, label, { origin: [0, 0.5], color: good ? COLORS.gold : COLORS.red });
      y += roomy ? 30 : 27;
    }
    for (const id of items) y += this.item(y, id, roomy) + (roomy ? 14 : 5);
    const go = () => this.scene.start(sceneOf(this.run), { run: this.run });
    button(this, 372, 'Reprendre la route', () => {
      if (this.reached.length > 0) showSynergies(this, this.reached, go);
      else go();
    });
  }
}
