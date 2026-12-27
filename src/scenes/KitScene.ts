import Phaser from 'phaser';
import { sfx, unlockAudio } from '../audio/sfx';
import { MUSIC, playTrack } from '../audio/tracks';
import { FAMILIES, type FamilyId } from '../core/families';
import { BALL_BONUS, PAD_BONUS, SLOTS, type Kit } from '../core/portal';
import { persist, save } from '../core/save';
import { COLORS, button, panel, setupCamera, text } from '../gfx/ui';

/** Après une victoire : les familles à garder, puis où aller. Sans elles, c'est l'essai, où tout est ouvert. */
export interface KitData { offered?: FamilyId[]; then?: (scene: Phaser.Scene) => void; /** Au passage du portail, toutes les places se remplissent. */ all?: boolean }

type Row = keyof Kit;
const CELL = 38;
const DEMO: Kit = { pads: ['spectre', 'brasier', 'courant'], balls: [null, null, null] };

const copy = (kit: Kit): Kit => ({ pads: [...kit.pads], balls: [...kit.balls] });

/** Les bonus de l'acte 2 : trois pour les quatre raquettes, trois pour les balles, et tous se cumulent. */
export class KitScene extends Phaser.Scene {
  /** Réglage de l'essai, gardé tant que le jeu reste ouvert. */
  private trial: Kit | null = null;
  private given!: KitData;
  private kit!: Kit;
  private picked: { row: Row; i: number } = { row: 'pads', i: 0 };
  /** Après une victoire, une seule place change par ligne. */
  private changed: Partial<Record<Row, number>> = {};

  constructor() {
    super('Kit');
  }

  create(data: KitData): void {
    this.given = data;
    this.changed = {};
    const earned = [...save.kit.pads, ...save.kit.balls].some((f) => f !== null);
    this.kit = copy(data.offered ? save.kit : this.trial ?? (earned ? save.kit : DEMO));
    const free = (row: Row) => Math.max(0, this.kit[row].indexOf(null));
    this.picked = { row: 'pads', i: data.offered ? free('pads') : 0 };
    setupCamera(this);
    playTrack(MUSIC.story);
    this.render();
  }

  private render(): void {
    this.children.removeAll(true);
    const { offered } = this.given;
    this.add.rectangle(0, 0, 240, 432, 0x120d1c).setOrigin(0);
    text(this, 120, 20, offered ? (this.given.all ? 'Prépare la descente' : 'Garde tes bonus') : 'Essai : acte 2', { origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 120, 34, offered ? (this.given.all ? 'Remplis tes 6 places' : 'Pour la descente : 1 de +') : 'Tout est ouvert ici', { origin: [0.5, 0.5], color: COLORS.dim });
    this.slots('pads', 'Raquettes', 48);
    this.slots('balls', 'Balles', 122);

    const { row, i } = this.picked;
    const list = offered ?? (Object.keys(FAMILIES) as FamilyId[]);
    const cols = Math.min(6, list.length);
    list.forEach((f, k) => {
      const x = 120 + ((k % 6) - cols / 2) * CELL;
      const y = 200 + Math.floor(k / 6) * CELL;
      const { highlight } = panel(this, x + 2, y, CELL - 4, CELL - 4, this.kit[row][i] === f);
      this.add.image(x + CELL / 2, y + CELL / 2 - 2, `emblem-${f}`).setScale(3).setTint(FAMILIES[f].color);
      this.add.zone(x, y, CELL, CELL).setOrigin(0).setInteractive({ useHandCursor: true })
        .on('pointerover', () => highlight(true))
        .on('pointerout', () => highlight(this.kit[row][i] === f))
        .on('pointerup', () => this.act(() => this.put(f)));
    });

    const family = this.kit[row][i];
    const top = 204 + Math.ceil(list.length / 6) * CELL;
    text(this, 120, top, family ? FAMILIES[family].name : 'Place vide', { origin: [0.5, 0], color: family ? FAMILIES[family].color : COLORS.dim });
    text(this, 120, top + 15, family ? (row === 'pads' ? PAD_BONUS : BALL_BONUS)[family] : 'Touche une famille pour la remplir.', { origin: [0.5, 0], maxWidth: 208, align: 'center' });
    text(this, 120, 370, row === 'pads' ? 'Pour les 4 raquettes' : 'Pour toutes tes balles', { origin: [0.5, 0.5], color: COLORS.dim });

    if (offered) button(this, 388, 'Garder', () => this.act(() => this.keep()), { h: 34 }).label.setTint(COLORS.gold);
    else {
      button(this, 388, 'Menu', () => this.act(() => this.scene.start('Title')), { x: 10, w: 70, h: 34 });
      button(this, 388, 'Jouer', () => this.act(() => {
        this.trial = copy(this.kit);
        this.scene.start('Portal', { kit: copy(this.kit) });
      }), { x: 88, w: 142, h: 34 }).label.setTint(COLORS.gold);
    }
  }

  private slots(row: Row, label: string, y: number): void {
    text(this, 14, y, label, { color: COLORS.dim });
    for (let i = 0; i < SLOTS; i++) {
      const x = 14 + i * 72;
      const on = this.picked.row === row && this.picked.i === i;
      const { highlight } = panel(this, x, y + 13, 68, 48, on);
      const f = this.kit[row][i];
      if (f) this.add.image(x + 34, y + 30, `emblem-${f}`).setScale(3).setTint(FAMILIES[f].color);
      else text(this, x + 34, y + 30, '-', { origin: [0.5, 0.5], color: COLORS.dim });
      text(this, x + 34, y + 51, `Bonus ${i + 1}`, { origin: [0.5, 0.5], color: COLORS.dim });
      this.add.zone(x, y + 13, 68, 48).setOrigin(0).setInteractive({ useHandCursor: true })
        .on('pointerover', () => highlight(true))
        .on('pointerout', () => highlight(on))
        .on('pointerup', () => this.act(() => { this.picked = { row, i }; }));
    }
  }

  /** Met une famille à la place choisie. Un second appui la retire. Une famille ne sert qu'une fois par ligne. */
  private put(f: FamilyId): void {
    const { row, i } = this.picked;
    if (this.given.offered && !this.given.all) {
      this.kit[row] = [...save.kit[row]];
      this.changed[row] = i;
    } else if (this.kit[row][i] === f) {
      this.kit[row][i] = null;
      return;
    }
    this.kit[row] = this.kit[row].map((o) => (o === f ? null : o));
    this.kit[row][i] = f;
    // Après une victoire, la raquette choisie, on passe à la balle.
    if (this.given.all) {
      const next = (r: Row) => this.kit[r].indexOf(null);
      if (next('pads') >= 0) this.picked = { row: 'pads', i: next('pads') };
      else if (next('balls') >= 0) this.picked = { row: 'balls', i: next('balls') };
    } else if (this.given.offered && row === 'pads' && this.changed.balls === undefined) this.picked = { row: 'balls', i: Math.max(0, this.kit.balls.indexOf(null)) };
  }

  private keep(): void {
    save.kit = copy(this.kit);
    persist();
    this.given.then?.(this);
  }

  /** Un appui, puis l'écran à jour : un bouton ne se détruit pas pendant son propre appui. */
  private act(change: () => void): void {
    unlockAudio();
    sfx.select();
    this.time.delayedCall(20, () => {
      change();
      if (this.scene.isActive()) this.render();
    });
  }
}
