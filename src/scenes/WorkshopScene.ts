import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { FAMILIES } from '../core/families';
import { BALLS, CRAFTS, PADDLES, type Craft, type GearItem } from '../core/meta';
import { buy, craftCost, ownsGear, persist, save } from '../core/save';
import { effectText } from '../gfx/details';
import { COLORS, button, panel, setupCamera, text } from '../gfx/ui';
import { startRun } from './route';

type Tab = 'paddle' | 'ball' | 'craft';
const TABS: [Tab, string][] = [['paddle', 'Raquette'], ['ball', 'Balle'], ['craft', 'Atelier']];
const TOP = 70;
const INFO_Y = 218;

/** Campement : choisir sa raquette et sa balle, et dépenser la ferraille en améliorations permanentes. */
export class WorkshopScene extends Phaser.Scene {
  private tab: Tab = 'paddle';
  private picked: Record<Tab, string> = { paddle: '', ball: '', craft: '' };
  private busy = false;

  constructor() {
    super('Workshop');
  }

  create({ tab }: { tab?: Tab } = {}): void {
    this.tab = tab ?? this.tab;
    this.picked = { paddle: save.paddle, ball: save.ball, craft: CRAFTS[0].id };
    this.busy = false;
    setupCamera(this);
    playTrack(MUSIC.road);
    this.render();
    this.input.keyboard?.on('keydown-ENTER', (e: KeyboardEvent) => !e.repeat && this.go());
  }

  /** Redessine à l'image suivante, pour ne pas détruire un bouton pendant son propre clic. */
  private act(change: () => void): void {
    if (this.busy) return;
    this.busy = true;
    unlockAudio();
    sfx.select();
    this.time.delayedCall(30, () => {
      change();
      this.busy = false;
      this.render();
    });
  }

  private render(): void {
    this.children.removeAll(true);
    this.add.image(0, 0, 'bg-dusk').setOrigin(0);
    this.add.rectangle(0, 0, 240, 432, COLORS.dark, 0.5).setOrigin(0);
    text(this, 12, 11, 'Campement', { color: COLORS.gold });
    const scrap = text(this, 228, 11, `${save.scrap} ferraille`, { origin: [1, 0], color: COLORS.cyan });
    this.add.image(228 - scrap.width - 10, 16, 'icon-ferraille');
    TABS.forEach(([id, label], i) => {
      const b = button(this, 32, label, () => this.act(() => (this.tab = id)), { x: 10 + i * 74, w: 72, h: 28 });
      b.label.setTint(this.tab === id ? COLORS.gold : COLORS.dim);
    });

    if (this.tab === 'craft') CRAFTS.forEach((c, i) => this.cell(i, 4, c.id, this.drawCraft(c)));
    else if (this.tab === 'paddle') PADDLES.forEach((g, i) => this.cell(i, 3, g.id, this.drawGear(g)));
    else BALLS.forEach((g, i) => this.cell(i, 5, g.id, this.drawBall(g), 48));
    this.drawInfo();

    button(this, 384, 'Menu', () => this.act(() => this.scene.start('Title')), { x: 10, w: 70, h: 36 });
    const go = button(this, 384, 'Partir en run', () => this.go(), { x: 88, w: 142, h: 36 });
    go.label.setTint(COLORS.gold);
  }

  /** Case de la grille : cadre, image, puis zone d'appui. */
  private cell(i: number, cols: number, id: string, draw: (x: number, y: number) => void, h = 72): void {
    const w = 220 / cols;
    const x = 10 + (i % cols) * w;
    const y = TOP + Math.floor(i / cols) * h;
    const picked = this.picked[this.tab] === id;
    const { highlight } = panel(this, x + 2, y, w - 4, h - 4, picked);
    draw(x + w / 2, y);
    this.add.zone(x, y, w, h - 1).setOrigin(0).setInteractive({ useHandCursor: true })
      .on('pointerover', () => highlight(true))
      .on('pointerout', () => highlight(picked))
      .on('pointerup', () => this.act(() => {
        this.picked[this.tab] = id;
        // Un objet déjà acheté s'équipe d'un seul appui.
        const gear = [...PADDLES, ...BALLS].find((g) => g.id === id);
        if (gear && ownsGear(gear)) this.wear(gear);
      }));
  }

  private wear(g: GearItem): void {
    if (PADDLES.includes(g)) save.paddle = g.id;
    else save.ball = g.id;
    persist();
  }

  private price(x: number, y: number, cost: number): void {
    const t = text(this, x + 6, y, String(cost), { origin: [0.5, 0.5], color: save.scrap >= cost ? COLORS.gold : COLORS.dim });
    this.add.image(t.x - t.width / 2 - 8, y, 'icon-ferraille');
  }

  private drawCraft(c: Craft): (x: number, y: number) => void {
    return (x, y) => {
      this.add.image(x, y + 22, `icon-${c.icon}`).setScale(2);
      const level = save.owned[c.id] ?? 0;
      // Un point par niveau, plein quand il est acheté.
      c.costs.forEach((_, i) => this.add.rectangle(x + (i - (c.costs.length - 1) / 2) * 9, y + 42, 6, 6, i < level ? COLORS.gold : COLORS.dark));
      const cost = craftCost(c.id);
      if (cost !== null) this.price(x, y + 56, cost);
      else text(this, x, y + 56, 'Max', { origin: [0.5, 0.5], color: COLORS.cyan });
    };
  }

  private drawGear(g: GearItem): (x: number, y: number) => void {
    return (x, y) => {
      const owned = ownsGear(g);
      const alpha = owned ? 1 : 0.75;
      this.add.image(x - 20, y + 22, `paddle-cap-${g.id}`).setAlpha(alpha);
      this.add.tileSprite(x, y + 22, 32, 10, `paddle-mid-${g.id}`).setAlpha(alpha);
      this.add.image(x + 20, y + 22, `paddle-cap-${g.id}`).setFlipX(true).setAlpha(alpha);
      const worn = g.id === save.paddle;
      if (!owned) this.price(x, y + 52, g.cost);
      else text(this, x, y + 52, worn ? 'Pris' : 'À toi', { origin: [0.5, 0.5], color: worn ? COLORS.gold : COLORS.ink });
    };
  }

  /** Une balle, avec la marque de sa famille dans le coin. */
  private drawBall(g: GearItem): (x: number, y: number) => void {
    return (x, y) => {
      this.add.image(x, y + 16, `ball-${g.id}`).setScale(g.id === 'plomb' ? 3.5 : 3);
      if (g.family) this.add.image(x - 14, y + 7, `emblem-${g.family}`).setTint(FAMILIES[g.family].color);
      if (!ownsGear(g)) this.price(x, y + 35, g.cost);
      else if (g.id === save.ball) text(this, x, y + 35, 'Pris', { origin: [0.5, 0.5], color: COLORS.gold });
    };
  }

  private drawInfo(): void {
    const id = this.picked[this.tab];
    panel(this, 10, INFO_Y, 220, 114);
    const craft = CRAFTS.find((c) => c.id === id);
    const gear = [...PADDLES, ...BALLS].find((g) => g.id === id);
    text(this, 18, INFO_Y + 7, (craft ?? gear)!.name, { color: COLORS.gold });
    const level = save.owned[id] ?? 0;
    if (craft) {
      const next = Math.min(craft.costs.length, level + 1);
      effectText(this, 18, INFO_Y + 25, craft, level, next, 204);
      text(this, 18, INFO_Y + 96, level === craft.costs.length ? 'Niveau maximum' : level === 0 ? 'Permanent' : `Niveau ${level}>${next}`, { color: COLORS.cyan });
    } else {
      text(this, 18, INFO_Y + 25, gear!.desc, { maxWidth: 204 });
      // Les Maudites passent dans toutes les runs : leur balle n'amène rien de plus.
      if (gear!.family && gear!.family !== 'maudit') text(this, 18, INFO_Y + 96, `Amène : ${FAMILIES[gear!.family].name}`, { color: FAMILIES[gear!.family].color });
    }

    const cost = gear && ownsGear(gear) ? null : craftCost(id);
    if (cost === null) return;
    const can = save.scrap >= cost;
    const b = button(this, 340, can ? `Fabriquer : ${cost} ferraille` : `Il manque ${cost - save.scrap} ferraille`, () => can && this.act(() => {
      if (!buy(id)) return;
      sfx.power();
      if (gear) this.wear(gear);
    }), { w: 220, h: 32 });
    if (!can) b.label.setTint(COLORS.dim);
  }

  private go(): void {
    if (this.busy) return;
    this.busy = true;
    unlockAudio();
    sfx.power();
    this.time.delayedCall(80, () => startRun(this));
  }
}
