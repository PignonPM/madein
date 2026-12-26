import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { chapterOf, skyAt } from '../core/chapters';
import { ELITES, MAP_COLS, MAP_ROWS, type MapNode } from '../core/map';
import { FAMILIES } from '../core/families';
import { announced, choices, currentNode, enterNode, friendAt, kindAt, mapOf, preview, rollPrice, rollRoads, type RunState } from '../core/run';
import { taleById, taleSteps } from '../core/tales';
import { showBag, showFamilies } from '../gfx/details';
import { COLORS, button, panel, reducedMotion, setupCamera, status, text } from '../gfx/ui';
import { keep, sceneOf } from './route';

const ROW_H = 37;
const BOTTOM = 308;
const PANEL = { x: 10, y: 327, w: 220, h: 101 };

const INFO: Record<MapNode['kind'], { name: string; desc: string; reward: string; color: number }> = {
  combat: { name: 'Ruine', desc: '', reward: 'Gain : 1 pouvoir', color: COLORS.ink },
  elite: { name: 'Élite', desc: '', reward: 'Gain : 1 relique et 25', color: COLORS.red },
  market: { name: 'Marché', desc: 'Le Comptoir vend de tout.', reward: 'Reliques et soins à vendre', color: COLORS.gold },
  camp: { name: 'Refuge', desc: 'Une halte près du feu.', reward: 'Soin, bricolage ou fouille', color: COLORS.cyan },
  event: { name: 'Signal inconnu', desc: 'Une surprise t\'attend.', reward: 'Une rencontre, un choix', color: 0xd9a8ff },
  friend: { name: '', desc: '', reward: '', color: 0xffc27a },
  boss: { name: '', desc: '', reward: 'Fin du chapitre', color: COLORS.red },
};

/** Machines qui gênent le joueur : on les annonce avant le combat. */
const DANGERS = { T: 'brick-turret', R: 'brick-repair', M: 'brick-mushroom', A: 'brick-magnet', G: 'brick-generator', W: 'brick-crawler', S: 'brick-shell', F: 'brick-roach' };

/** Ce que fait le bouton, étape par étape. */
const GO: Record<MapNode['kind'], string> = {
  combat: 'Lancer le niveau', elite: 'Lancer le niveau', market: 'Entrer au marché', camp: 'Entrer au refuge', event: 'Aller voir', friend: 'Aller lui parler', boss: 'Affronter le boss',
};
/** Écart maximal entre deux appuis pour un double clic, en millisecondes. */
const DOUBLE_TAP = 450;

const position = (n: MapNode) => ({
  x: n.kind === 'boss' ? 120 : 45 + n.col * (150 / (MAP_COLS - 1)) + ((n.row * 7 + n.col * 5) % 9) - 4,
  y: n.kind === 'boss' ? 46 : BOTTOM - n.row * ROW_H + ((n.row * 5 + n.col * 3) % 7) - 3,
});
const sizeOf = (n: MapNode) => (n.kind === 'boss' ? 40 : 22);

/**
 * Carte du chapitre. Survoler une étape, ou la toucher du doigt, montre ce qu'elle cache.
 * Seules les étapes reliées à la position actuelle peuvent être choisies.
 */
export class MapScene extends Phaser.Scene {
  private run!: RunState;
  private selected: MapNode | null = null;
  private hovered: MapNode | null = null;
  private cursor!: Phaser.GameObjects.Rectangle;
  private info: Phaser.GameObjects.GameObject[] = [];
  private leaving = false;
  private tappedAt = -Infinity;

  constructor() {
    super('Map');
  }

  create({ run, pick }: { run: RunState; pick?: number }): void {
    this.run = run;
    this.leaving = false;
    this.hovered = null;
    this.info = [];
    keep(run);
    // S'il n'y a qu'un chemin, il est déjà choisi.
    const open = choices(run);
    this.selected = open.length === 1 ? open[0] : open.find((n) => n.col === pick) ?? null;
    setupCamera(this);
    playTrack(MUSIC.road);
    this.drawMap();
    this.focus();
    if (!run.briefed) {
      showFamilies(this, run, () => {
        run.briefed = true;
        keep(run);
        // L'invitation change les familles annoncées.
        this.scene.restart({ run });
      });
    }
    // La souris qui quitte le jeu ne survole plus rien.
    this.input.on('gameout', () => this.peek(null));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (!run.briefed) return;
      const list = choices(this.run);
      const i = this.selected ? list.indexOf(this.selected) : -1;
      if (e.key === 'ArrowRight') this.select(list[(i + 1) % list.length]);
      else if (e.key === 'ArrowLeft') this.select(list[(Math.max(0, i) + list.length - 1) % list.length]);
      else if (e.key.toLowerCase() === 'r') this.reroll();
      else if (e.key === 'Enter' || e.key === ' ') this.go();
    });
  }

  private select(node: MapNode): void {
    if (this.leaving) return;
    // Un double clic sur l'étape la lance.
    const again = this.selected === node && performance.now() - this.tappedAt < DOUBLE_TAP;
    this.tappedAt = performance.now();
    if (again) {
      this.go();
      return;
    }
    this.selected = node;
    this.hovered = null;
    this.focus();
  }

  private drawMap(): void {
    this.add.image(0, 0, `bg-${skyAt(this.run.chapter, this.run.row, MAP_ROWS)}`).setOrigin(0);
    this.add.rectangle(0, 0, 240, 432, COLORS.dark, 0.55).setOrigin(0);
    status(this, this.run);
    text(this, 10, 38, `Chapitre ${this.run.chapter}`, { origin: [0, 0.5], color: COLORS.dim });

    // La run est déjà sauvegardée ici : on peut partir sans rien perdre.
    text(this, 230, 38, 'Menu', { origin: [1, 0.5] });
    this.add.zone(212, 40, 56, 36).setInteractive({ useHandCursor: true }).on('pointerup', () => this.scene.start('Title'));

    text(this, 164, 38, 'Sac', { origin: [0.5, 0.5] });
    this.add.zone(163, 40, 42, 36).setInteractive({ useHandCursor: true }).on('pointerup', () => showBag(this, this.run));

    const map = mapOf(this.run);
    const open = choices(this.run);
    const here = currentNode(this.run);

    // Pistes en pointillés, plus claires quand on peut les prendre.
    const g = this.add.graphics();
    for (const node of map.flat()) {
      for (const col of node.next) {
        const to = map[node.row + 1].find((n) => n.col === col)!;
        const a = position(node);
        const b = position(to);
        const active = node === here && open.includes(to);
        const steps = Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 5);
        g.fillStyle(active ? COLORS.gold : 0x8a7468, active ? 1 : 0.55);
        for (let i = 2; i < steps - 1; i++) g.fillRect(a.x + ((b.x - a.x) * i) / steps - 1, a.y + ((b.y - a.y) * i) / steps - 1, 2, 2);
      }
    }
    this.cursor = this.add.rectangle(0, 0, 26, 26, COLORS.gold);
    for (const node of map.flat()) this.drawNode(node, node === here, open.includes(node));
  }

  private drawNode(node: MapNode, here: boolean, open: boolean): void {
    const { x, y } = position(node);
    const past = node.row <= this.run.row && !here;
    const size = sizeOf(node);
    if (here) this.add.rectangle(x, y, size + 4, size + 4, COLORS.cyan);
    this.add.rectangle(x, y, size, size, COLORS.dark);
    const friend = friendAt(this.run, node);
    const icon = this.add.image(x, y, friend ? `node-friend-${friend}` : `node-${kindAt(this.run, node)}`).setScale(node.kind === 'boss' ? 2 : 1).setAlpha(past ? 0.3 : 1);
    if (open && !reducedMotion()) {
      this.tweens.add({ targets: icon, scale: icon.scale * 1.25, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // La famille du butin s'affiche au coin des étapes à portée. Plus loin, elle reste à découvrir.
    const loot = announced(this.run, node);
    if (loot) {
      this.add.rectangle(x + 11, y + 10, 11, 11, COLORS.dark);
      this.add.image(x + 11, y + 10, `emblem-${loot}`).setTint(FAMILIES[loot].color);
    }
    // Toutes les étapes se consultent, même lointaines, pour prévoir sa route.
    this.add.zone(x, y, Math.max(40, size), Math.max(ROW_H + 3, size)).setInteractive({ useHandCursor: open })
      .on('pointerover', (p: Phaser.Input.Pointer) => {
        if (!p.wasTouch) this.peek(node);
      })
      .on('pointerout', (p: Phaser.Input.Pointer) => {
        if (!p.wasTouch && this.hovered === node) this.peek(null);
      })
      .on('pointerup', () => {
        unlockAudio();
        sfx.select();
        if (open) this.select(node);
        else this.peek(node);
      });
  }

  private peek(node: MapNode | null): void {
    if (this.leaving) return;
    this.hovered = node;
    this.focus();
  }

  /** Met à jour le cadre et le panneau, sans toucher au reste de la carte. */
  private focus(): void {
    const node = this.hovered ?? this.selected;
    this.cursor.setVisible(node !== null);
    if (node) {
      const { x, y } = position(node);
      this.cursor.setPosition(x, y).setSize(sizeOf(node) + 4, sizeOf(node) + 4);
      this.cursor.setFillStyle(choices(this.run).includes(node) ? COLORS.gold : COLORS.dim);
    }
    this.info.forEach((o) => o.destroy());
    const before = new Set(this.children.list);
    this.drawInfo(node);
    this.info = this.children.list.filter((o) => !before.has(o));
  }

  private drawInfo(node: MapNode | null): void {
    panel(this, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    const at = (line: number) => PANEL.y + 5 + line * 13;
    if (!node) {
      if (this.run.row < 0) text(this, 120, at(0) + 4, chapterOf(this.run.chapter).name, { origin: [0.5, 0], color: COLORS.cyan });
      text(this, 120, at(2), 'Choisis ta route.', { origin: [0.5, 0], color: COLORS.gold });
      const touch = matchMedia('(pointer: coarse)').matches;
      text(this, 120, at(4), touch ? 'Touche une étape\npour voir ce qu\'elle cache.' : 'Survole une étape\npour voir ce qu\'elle cache.', {
        origin: [0.5, 0], align: 'center', color: COLORS.dim,
      });
      return;
    }
    const open = choices(this.run).includes(node);
    const { boss } = chapterOf(this.run.chapter);
    const friend = friendAt(this.run, node);
    const info = node.kind === 'boss' ? { ...INFO.boss, name: boss.name, desc: boss.hint } : friend ? this.friendInfo(friend) : INFO[kindAt(this.run, node)];
    if (friend) this.add.image(203, PANEL.y + 26, `node-friend-${friend}`).setScale(2);
    const elite = node.elite && ELITES[node.elite];
    const level = preview(this.run, node);
    const fight = node.kind === 'combat' || node.kind === 'elite';
    text(this, 18, at(0), elite ? `Élite : ${elite.name}` : info.name, { color: info.color });
    if (fight) text(this, 18, at(1), level ? level.place.folk : 'Lieu encore inconnu');
    if (level) {
      this.thumbnail(level.rows);
      if (fight) this.dangers(level.rows, at(2) + 5);
    }
    const loot = announced(this.run, node);
    if (fight && !loot && !elite && node.row > this.run.row) text(this, 18, at(3), 'Butin : famille inconnue', { color: COLORS.dim });
    else if (loot && !elite) text(this, 18, at(3), `Butin : ${FAMILIES[loot].name}`, { color: FAMILIES[loot].color });
    else text(this, 18, at(3), elite ? elite.desc : info.desc);
    if (loot) this.add.image(218, at(4) + 6, `emblem-${loot}`).setTint(FAMILIES[loot].color);
    const reward = text(this, 18, at(4), info.reward, { color: COLORS.gold });
    if (node.kind === 'elite') this.add.image(reward.x + reward.width + 8, at(4) + 6, 'icon-boulon');
    if (open) {
      button(this, 397, GO[friend ? 'friend' : kindAt(this.run, node)], () => this.go(), loot ? { x: 14, w: 134, h: 26 } : { h: 26 });
      if (loot) {
        const price = rollPrice(this.run);
        const roll = button(this, 397, `Relancer\n${price} boul.`, () => this.reroll(), { x: 152, w: 74, h: 26 });
        if (this.run.coins < price) roll.label.setTint(COLORS.dim).setAlpha(0.6);
      }
    } else {
      const label = node === currentNode(this.run) ? 'Tu es ici.' : node.row <= this.run.row ? 'Derrière toi.' : `Étape ${node.row + 1}/${MAP_ROWS}, trop loin.`;
      text(this, 120, 411, label, { origin: [0.5, 0.5], color: COLORS.dim });
    }
  }

  /** Où en est l'histoire de celui qui attend là. */
  private friendInfo(id: string) {
    const tale = taleById(id);
    const step = taleSteps(this.run.tales, id);
    const last = step === tale.steps.length - 1;
    return {
      ...INFO.friend, name: tale.name,
      desc: step === 0 ? 'Première rencontre.' : 'Il se souvient de toi.',
      reward: last ? 'Fin de son histoire' : `Rencontre ${step + 1} sur ${tale.steps.length}`,
    };
  }

  /** Le niveau en miniature. */
  private thumbnail(rows: string[]): void {
    const colors: Record<string, number> = {
      1: 0xb9603c, 2: 0x4fa08f, 3: 0xc9473f, 4: 0xe8b83a, '#': 0x7b756d, B: 0xf5873a, C: 0x7de8e0,
      T: 0xfff6e0, R: 0x8fcf5b, M: 0xf58ac4, E: 0x7de8e0, K: 0xffd75e, A: 0xd23a44, G: 0x3f9fc4, P: 0xd7f23c, W: 0xc98a4a, S: 0x8fdc8f, F: 0xa8603a, O: 0x3f9fc4, U: 0xf5873a, H: 0xa9a3b5, Y: 0xffd75e,
    };
    const g = this.add.graphics();
    g.fillStyle(COLORS.dark).fillRect(179, PANEL.y + 5, 46, 33);
    rows.slice(0, 10).forEach((line, y) => [...line].forEach((ch, x) => {
      if (ch !== '.') g.fillStyle(colors[ch]).fillRect(180 + x * 4, PANEL.y + 7 + y * 3, 3, 2);
    }));
  }

  private dangers(rows: string[], y: number): void {
    let x = 18;
    for (const [symbol, texture] of Object.entries(DANGERS)) {
      const n = rows.join('').split(symbol).length - 1;
      // Quatre sortes tiennent à côté de la miniature.
      if (n === 0 || x > 150) continue;
      this.add.image(x, y, texture).setOrigin(0, 0.5);
      text(this, x + 23, y + 1, `×${n}`, { origin: [0, 0.5], color: COLORS.dim });
      x += 42;
    }
  }

  /** D'autres familles pour les étapes à portée. La carte se redessine sans perdre le choix en cours. */
  private reroll(): void {
    if (this.leaving || !rollRoads(this.run)) return;
    this.leaving = true;
    unlockAudio();
    sfx.select();
    this.time.delayedCall(60, () => this.scene.restart({ run: this.run, pick: this.selected?.col }));
  }

  private go(): void {
    if (this.leaving || !this.selected || !enterNode(this.run, this.selected)) return;
    this.leaving = true;
    unlockAudio();
    sfx.power();
    keep(this.run);
    this.time.delayedCall(80, () => this.scene.start(sceneOf(this.run), { run: this.run }));
  }
}
