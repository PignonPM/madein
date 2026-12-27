import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { CHAPTERS, chapterOf } from '../core/chapters';
import { FREQUENT, PERKS, SHUFFLED, glyphOf, signCost } from '../core/cipher';
import { LAYOUTS } from '../core/levels';
import { PLACES, type Place } from '../core/places';
import { TALES, taleDone, taleSteps, taleText, type Tale } from '../core/tales';
import { FAMILIES } from '../core/families';
import { BRICKS, LETTER, TRACES } from '../core/story';
import { WALL } from '../core/wall';
import { WALL_CELL, drawWall } from '../gfx/wall';
import { playIntro, strikeWall, tell } from './route';
import { bulk, decipher, decipherAll, save } from '../core/save';
import { COLORS, button, cipherText, panel, setupCamera, text } from '../gfx/ui';

type View = 'signs' | 'places' | 'people' | 'wall';
const GRID = { cols: 9, x: 12, y: 78, w: 24, h: 50 };

/** Méta progression : déchiffrer l'alphabet perdu et relire les lieux découverts. */
export class ArchiveScene extends Phaser.Scene {
  private view: View = 'signs';
  private selected: string | null = null;
  private brick: number | null = null;
  private chapter = 1;
  private place: Place | null = null;
  private tale: Tale | null = null;

  constructor() {
    super('Archive');
  }

  create({ view }: { view?: View }): void {
    this.view = view ?? 'signs';
    this.selected = null;
    this.brick = null;
    this.place = null;
    this.tale = null;
    setupCamera(this);
    playTrack(MUSIC.story);
    this.render();
  }

  /** Redessine à l'image suivante, pour ne pas détruire un bouton pendant son propre clic. */
  private go(change: () => void): void {
    unlockAudio();
    sfx.select();
    this.time.delayedCall(30, () => {
      change();
      this.render();
    });
  }

  private render(): void {
    this.children.removeAll(true);
    this.add.image(0, 0, 'bg-night').setOrigin(0);
    this.add.rectangle(0, 0, 240, 432, COLORS.dark, this.place || this.tale ? 0.8 : 0.5).setOrigin(0);
    if (this.place) {
      this.renderPlace(this.place);
      return;
    }
    if (this.tale) {
      this.renderTale(this.tale);
      return;
    }
    text(this, 12, 10, 'Archives', { color: COLORS.gold });
    text(this, 228, 10, `Fragments ${save.fragments}`, { origin: [1, 0], color: COLORS.cyan });
    const tab = (view: View, label: string, x: number) => {
      const b = button(this, 32, label, () => this.go(() => (this.view = view)), { x, w: 53, h: 30 });
      b.label.setTint(this.view === view ? COLORS.gold : COLORS.dim);
    };
    tab('signs', 'Signes', 12);
    tab('places', 'Lieux', 67);
    tab('people', 'Gens', 122);
    tab('wall', 'Mur', 177);
    if (this.view === 'signs') this.renderSigns();
    else if (this.view === 'places') this.renderPlaces();
    else if (this.view === 'people') this.renderPeople();
    else this.renderWall();
    button(this, 392, 'Menu', () => this.go(() => this.scene.start('Title')), { h: 28 });
  }

  private renderSigns(): void {
    [...SHUFFLED].forEach((sign, i) => {
      const x = GRID.x + (i % GRID.cols) * GRID.w;
      const y = GRID.y + Math.floor(i / GRID.cols) * GRID.h;
      const known = save.known.includes(sign);
      panel(this, x + 1, y, GRID.w - 3, GRID.h - 6, this.selected === sign);
      text(this, x + GRID.w / 2, y + 15, glyphOf(sign), { scale: 2, origin: [0.5, 0.5], color: known ? COLORS.cyan : COLORS.ink });
      text(this, x + GRID.w / 2, y + 34, known ? sign : '?', { origin: [0.5, 0.5], color: known ? COLORS.gold : COLORS.dim });
      if (known) return;
      this.add.zone(x, y, GRID.w, GRID.h).setOrigin(0).setInteractive({ useHandCursor: true })
        .on('pointerup', () => this.go(() => (this.selected = sign)));
    });

    const next = PERKS.find((p) => save.known.length < p.at);
    text(this, 120, 290, next ? `${save.known.length}/${next.at} signes pour gagner\n${next.desc}` : 'La langue est entière.', {
      origin: [0.5, 0], align: 'center', color: COLORS.dim,
    });
    const sign = this.selected;
    const cost = signCost(save.known);
    if (save.known.length === SHUFFLED.length) return;
    const lot = bulk();
    if (!sign && lot.count > 1) {
      text(this, 120, 322, 'Touche un signe, ou :', { origin: [0.5, 0], align: 'center' });
      button(this, 344, `Déchiffrer ${lot.count} signes : ${lot.cost}`, () => this.go(() => {
        if (decipherAll(FREQUENT).length > 0) sfx.win();
      }), { w: 216 }).label.setTint(COLORS.gold);
    } else if (!sign) {
      text(this, 120, 350, `Touche un signe.\nLe prochain coûte ${cost}.`, { origin: [0.5, 0], align: 'center' });
    } else if (save.fragments < cost) {
      text(this, 120, 344, `Il faut ${cost} fragment${cost > 1 ? 's' : ''}.\nTermine des niveaux.`, { origin: [0.5, 0], align: 'center', color: COLORS.red });
    } else {
      button(this, 344, `Déchiffrer : ${cost}`, () => this.go(() => {
        if (decipher(sign)) sfx.win();
        this.selected = null;
      }));
    }
  }

  private renderPlaces(): void {
    CHAPTERS.forEach((_, i) => {
      const b = button(this, 68, `Chap. ${i + 1}`, () => this.go(() => (this.chapter = i + 1)), { x: 12 + i * 73, w: 70, h: 24 });
      b.label.setTint(this.chapter === i + 1 ? COLORS.gold : COLORS.dim);
    });
    // Un lieu a plusieurs dessins de niveau, mais une seule ligne ici.
    const ids = [...new Set([...LAYOUTS.filter((l) => l.chapter === this.chapter).map((l) => l.place), chapterOf(this.chapter).boss.place])];
    ids.map((id) => PLACES[id]).forEach((p, i) => {
      const y = 101 + i * 28;
      const found = save.places.includes(p.id);
      const b = button(this, y, found ? p.folk : '. . .', () => found && this.go(() => (this.place = p)), { w: 216, h: 23 });
      if (!found) b.label.setTint(COLORS.dim);
    });
  }

  /** Le mur derrière le dernier boss : les dons gagnés, et la cinématique à revoir. */
  private renderWall(): void {
    const bricks = drawWall(this, 68, save.wall);
    bricks.forEach((_, i) => this.add.zone(WALL_CELL.x + (i % 3) * WALL_CELL.w, 68 + Math.floor(i / 3) * WALL_CELL.h, WALL_CELL.w, WALL_CELL.h)
      .setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => this.go(() => (this.brick = i))));
    const say = (y: number, str: string, color: number = COLORS.ink) => text(this, 120, y, str, { origin: [0.5, 0], maxWidth: 212, align: 'center', color });
    let y = 194;
    const flow = (t: Phaser.GameObjects.BitmapText, gap = 6) => (y += Math.round(t.height) + gap);
    if (this.brick === null) {
      flow(say(y, `${save.wall.length}/${WALL.length} briques ouvertes`, COLORS.gold), 8);
      say(y, 'Chaque victoire contre le dernier boss ouvre une brique, et rend toutes tes balles plus fortes.', COLORS.dim);
    } else {
      const { family, gift, desc } = WALL[this.brick];
      const got = save.wall.includes(this.brick);
      flow(say(y, got ? gift : FAMILIES[family].name, FAMILIES[family].color));
      if (got) flow(cipherText(this, 120, y, BRICKS[family]!.inside, { origin: [0.5, 0], maxWidth: 212, align: 'center', color: COLORS.cyan }));
      else flow(say(y, 'Encore debout', COLORS.dim));
      say(y, desc, got ? COLORS.ink : COLORS.dim);
    }
    const back = (s: Phaser.Scene) => s.scene.start('Archive', { view: 'wall' });
    if (save.strikes > 0) button(this, 318, 'Frapper le mur', () => this.go(() => strikeWall(this, back)), { h: 30 }).label.setTint(COLORS.gold);
    else if (save.wall.length === WALL.length) button(this, 318, 'Relire la lettre', () => this.go(() => tell(this, LETTER, back)), { h: 30 });
    button(this, 354, 'Revoir le début', () => this.go(() => playIntro(this, back)), { h: 30 });
  }

  /** Ceux que l'on recroise de run en run. */
  private renderPeople(): void {
    text(this, 120, 74, 'Tu les croises sur la carte,\nlà où un visage t\'attend.', { origin: [0.5, 0], align: 'center', color: COLORS.dim });
    TALES.forEach((t, i) => {
      const y = 108 + i * 68;
      const n = taleSteps(save.tales, t.id);
      const { highlight } = panel(this, 12, y, 216, 60);
      text(this, 22, y + 8, n > 0 ? t.name : 'Quelqu\'un, quelque part', { color: n > 0 ? COLORS.gold : COLORS.dim });
      t.steps.forEach((_, k) => this.add.rectangle(180 + k * 11, y + 10, 8, 8, k < n ? COLORS.gold : COLORS.dark).setOrigin(0).setStrokeStyle(1, COLORS.dim).setVisible(n > 0));
      text(this, 22, y + 28, n === 0 ? 'Pas encore rencontré.' : taleDone(save.tales, t.id) ? t.gift : 'Son histoire continue.', { color: taleDone(save.tales, t.id) ? COLORS.cyan : COLORS.dim });
      if (n === 0) return;
      this.add.zone(12, y, 216, 60).setOrigin(0).setInteractive({ useHandCursor: true })
        .on('pointerover', () => highlight(true))
        .on('pointerout', () => highlight(false))
        .on('pointerup', () => this.go(() => (this.tale = t)));
    });
  }

  private renderTale(t: Tale): void {
    const picks = save.tales[t.id];
    const finished = taleDone(save.tales, t.id);
    this.add.image(24, 22, `node-friend-${t.id}`).setScale(1.5);
    text(this, 44, 9, t.name, { color: COLORS.gold });
    text(this, 44, 23, finished ? t.gift : 'À suivre dans une autre run.', { color: COLORS.cyan });
    let y = 44;
    picks.forEach((picked, i) => {
      const said = cipherText(this, 14, y, taleText(t.steps[i], picks[i - 1]), { maxWidth: 212 });
      y += Math.round(said.height) + 2;
      text(this, 14, y, `> ${t.steps[i].choices[picked].label}`, { color: COLORS.gold });
      y += 19;
    });
    if (finished) text(this, 14, y, `Un chemin s'ouvrira : ${t.path}.`, { maxWidth: 212, color: COLORS.cyan });
    button(this, 392, 'Retour', () => this.go(() => (this.tale = null)), { h: 28 });
  }

  private renderPlace(p: Place): void {
    text(this, 120, 20, p.folk, { origin: [0.5, 0.5], color: COLORS.gold });
    panel(this, 22, 40, 196, 112);
    this.add.rectangle(26, 44, 188, 104, COLORS.dark).setOrigin(0);
    this.add.image(120, 96, `place-${p.id}`);
    cipherText(this, 120, 172, `{${p.old}}`, { origin: [0.5, 0.5], color: COLORS.cyan });
    cipherText(this, 120, 192, `{${p.text}}`, { origin: [0.5, 0], maxWidth: 210, align: 'center' });
    const trace = save.wall.length > 0 && TRACES[p.id];
    if (trace) {
      text(this, 120, 230, 'Ajouté par une autre main :', { origin: [0.5, 0], color: COLORS.dim });
      cipherText(this, 120, 246, trace, { origin: [0.5, 0], maxWidth: 210, align: 'center', color: COLORS.red });
    }
    text(this, 16, trace ? 284 : 250, p.tale, { maxWidth: 212, color: COLORS.dim });
    button(this, 392, 'Retour', () => this.go(() => (this.place = null)), { h: 28 });
  }
}
