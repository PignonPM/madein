import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx } from '../audio/sfx';
import { chapterOf } from '../core/chapters';
import { SIGNS, signCost } from '../core/cipher';
import { FAMILIES, type FamilyId } from '../core/families';
import { MAP_ROWS } from '../core/map';
import type { RunState } from '../core/run';
import { PORTAL_WINS, craftCost, ownsGear, save, type RunRecords } from '../core/save';
import { BALLS, CRAFTS, PADDLES } from '../core/meta';
import { SOURCES, clock } from '../core/score';
import { familyCount } from '../core/upgrades';
import type { Source } from '../core/world';
import { showBag, showFamilies } from '../gfx/details';
import { COLORS, button, setupCamera, text } from '../gfx/ui';

export interface EndData { run: RunState; won: boolean; records: RunRecords }

/** Bilan de la run : le score, le temps, d'où viennent les dégâts, et ce que l'on portait. */
export class EndScene extends Phaser.Scene {
  constructor() {
    super('End');
  }

  create({ run, won, records }: EndData): void {
    setupCamera(this);
    playTrack(MUSIC.story);
    this.add.image(0, 0, 'bg-dusk').setOrigin(0);
    this.add.rectangle(0, 0, 240, 432, COLORS.dark, 0.55).setOrigin(0);
    text(this, 120, 24, won ? 'Victoire' : 'Défaite', { scale: 2, origin: [0.5, 0.5], color: won ? COLORS.gold : COLORS.red });
    text(this, 120, 44, won ? chapterOf(run.chapter).boss.fall : `Chapitre ${run.chapter}, étape ${run.row + 1}/${MAP_ROWS}`, { origin: [0.5, 0.5] });
    text(this, 120, 72, String(run.score), { scale: 3, origin: [0.5, 0.5] });
    text(this, 120, 93, records.score ? 'Nouveau record !' : `Record ${save.best}`, { origin: [0.5, 0.5], color: records.score ? COLORS.gold : COLORS.dim });

    const fact = (x: number, y: number, label: string, value: string, color = COLORS.ink) => {
      text(this, x, y, label, { color: COLORS.dim });
      text(this, x + 100, y, value, { origin: [1, 0], color });
    };
    fact(14, 110, 'Temps', clock(run.time), records.time ? COLORS.gold : COLORS.ink);
    fact(128, 110, 'Niveaux', String(run.cleared));
    fact(14, 125, 'Briques', String(run.bricks));
    fact(128, 125, 'Chutes', String(run.hurt), run.hurt === 0 ? COLORS.gold : COLORS.ink);

    this.damage(run, 146);
    this.families(run, 246);
    text(this, 14, 296, `+${run.scrap} ferraille`, { color: COLORS.gold });
    text(this, 226, 296, `+${run.fragments} frag.`, { origin: [1, 0], color: COLORS.cyan });
    // Ce que la run a fait avancer pour de bon : le portail, puis ce que l'atelier peut fabriquer.
    if (save.act < 2) {
      text(this, 14, 313, 'Portail', { color: COLORS.dim });
      for (let i = 0; i < PORTAL_WINS; i++) this.add.rectangle(84 + i * 16, 317, 12, 8, i < save.wins ? 0xc79bff : COLORS.dark).setOrigin(0, 0.5).setStrokeStyle(1, 0xc79bff);
      text(this, 226, 313, `${save.wins}/${PORTAL_WINS}`, { origin: [1, 0], color: COLORS.dim });
    }
    const ready = [...CRAFTS.map((c) => c.id), ...[...PADDLES, ...BALLS].filter((g) => !ownsGear(g)).map((g) => g.id)].filter((id) => (craftCost(id) ?? Infinity) <= save.scrap).length;

    const half = (col: number, y: number, label: string, onTap: () => void) => button(this, y, label, () => {
      sfx.select();
      onTap();
    }, { x: 14 + col * 109, w: 103, h: 28 });
    const enough = save.fragments >= signCost(save.known) && save.known.length < SIGNS.length;
    if (ready > 0) button(this, 332, `Atelier : ${ready} à fabriquer`, () => {
      sfx.select();
      this.scene.start('Workshop', { tab: 'craft' });
    }, { x: 14, w: 212, h: 30 }).label.setTint(COLORS.gold);
    half(0, 366, 'Mon sac', () => showBag(this, run));
    half(1, 366, enough ? 'Déchiffrer' : 'Archives', () => this.scene.start('Archive'));
    half(0, 398, 'Campement', () => this.scene.start('Workshop'));
    half(1, 398, 'Menu', () => this.scene.start('Title'));
  }

  /** Part de chaque origine dans les dégâts de toute la run. */
  private damage(run: RunState, top: number): void {
    const list = (Object.entries(run.dealt) as [Source, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const total = list.reduce((sum, [, n]) => sum + n, 0);
    text(this, 14, top, 'Tes dégâts', { color: COLORS.gold });
    text(this, 228, top, String(total), { origin: [1, 0], color: COLORS.dim });
    list.slice(0, 5).forEach(([source, n], i) => {
      const y = top + 16 + i * 15;
      const { name, color } = SOURCES[source];
      text(this, 14, y, name, { color });
      this.add.rectangle(104, y + 2, 84, 7, COLORS.dark).setOrigin(0);
      this.add.rectangle(104, y + 2, Math.max(1, (84 * n) / total), 7, color).setOrigin(0);
      text(this, 228, y, `${Math.round((100 * n) / total)} %`, { origin: [1, 0] });
    });
  }

  /** Les familles les plus suivies, avec leur nombre d'objets. */
  private families(run: RunState, top: number): void {
    const list = (Object.keys(FAMILIES) as FamilyId[]).map((id) => ({ id, n: familyCount(run.owned, id) })).filter((f) => f.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
    text(this, 14, top, list.length > 0 ? 'Tes familles' : 'Aucun objet porté', { color: COLORS.gold });
    list.forEach(({ id, n }, i) => {
      const x = 14 + i * 54;
      this.add.image(x + 9, top + 30, `emblem-${id}`).setScale(2).setTint(FAMILIES[id].color);
      text(this, x + 20, top + 25, `${n}/9`);
    });
    this.add.zone(0, top, 240, 48).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => showFamilies(this, run));
  }
}
