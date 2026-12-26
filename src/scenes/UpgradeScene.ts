import Phaser from 'phaser';
import { MUSIC, playTrack } from '../audio/tracks';
import { sfx, unlockAudio } from '../audio/sfx';
import { FAMILIES } from '../core/families';
import { CALLING, REST, backToMap, canHeal, canLeave, currentNode, heal, healPrice, isBoss, isDone, maxLives, openShop, priceOf, reroll, rerollPrice, take, type RunState, type Shop } from '../core/run';
import { newSteps, familyCount, isDuo, upgradeById, type Owned } from '../core/upgrades';
import { effectText, familyProgress, rarityOf, showBag, showDetails, showSynergies } from '../gfx/details';
import { COLORS, button, cipherText, coins, panel, relicName, setupCamera, text } from '../gfx/ui';
import { keep, sceneOf } from './route';

const TOP = 46;

/** Après un combat : un pouvoir, ou une relique chez une élite. Au marché : reliques et soins. Les relances se paient partout. */
export class UpgradeScene extends Phaser.Scene {
  private run!: RunState;
  private shop!: Shop;
  private ready = false;

  constructor() {
    super('Upgrade');
  }

  init(data: { run: RunState }): void {
    this.run = data.run;
    this.shop = openShop(this.run);
    keep(this.run);
    this.ready = false;
  }

  create(): void {
    setupCamera(this);
    this.render();
    // Court délai : un appui de fin de niveau ne doit pas choisir une carte par erreur.
    this.time.delayedCall(350, () => (this.ready = true));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const digit = Number(e.key);
      if (digit >= 1 && digit <= this.shop.offers.length) this.choose(digit - 1);
      else if (e.key.toLowerCase() === 'r') this.refresh();
      else if (e.key === 'Enter') this.leave();
    });
  }

  private render(): void {
    this.children.removeAll(true);
    this.add.image(0, 0, 'bg-dusk').setOrigin(0);
    this.add.rectangle(0, 0, 240, 432, COLORS.dark, 0.35).setOrigin(0);
    const market = this.run.phase === 'market';
    // Le butin garde l'élan du combat.
    if (market) playTrack(MUSIC.meeting);
    const boss = isBoss(this.run);
    const elite = boss || currentNode(this.run)?.kind === 'elite';
    text(this, 12, 8, market ? 'Marché' : boss ? 'Butin de boss' : elite ? 'Butin d\'élite' : 'Butin', { color: COLORS.dim });
    text(this, 12, 24, market ? 'Achète des reliques' : elite ? 'Choisis une relique' : this.run.aced ? 'Sans faute : 4 cartes' : 'Choisis un pouvoir', { color: COLORS.gold });
    coins(this, 186, 14, this.run.coins);
    if (this.shop.income > 0) text(this, 228, 24, `+${this.shop.income}`, { origin: [1, 0], color: COLORS.dim });

    if (boss) text(this, 120, TOP + 327, `Chapitre ${this.run.chapter + 1} : +${REST.lives} vie, +${REST.revives} défib.`, { origin: [0.5, 0.5], color: COLORS.cyan });
    // Quatre cartes tiennent aussi, en se serrant : la légende disparaît alors.
    const compact = this.shop.offers.length > 3;
    this.shop.offers.forEach((id, i) => id && this.card(id, i, TOP + i * (compact ? 82 : 108), compact));

    const cost = rerollPrice(this.shop);
    const action = (x: number, w: number, label: string, enabled: boolean, onTap: () => void) => {
      const b = button(this, 380, label, onTap, { x, w, h: 38 });
      if (!enabled) b.label.setTint(COLORS.dim).setAlpha(0.6);
    };
    action(8, 80, cost === 0 ? 'Relancer\ngratuit' : `Relancer\n${cost} boul.`, this.run.coins >= cost, () => this.refresh());
    if (market) {
      const price = healPrice(this.run, this.shop);
      const full = this.run.lives >= maxLives(this.run) || !canHeal(this.run);
      action(94, 66, !canHeal(this.run) ? 'Soins\nrefusés' : full ? 'Vies au\nmaximum' : `+1 vie\n${price} boul.`, !full && this.run.coins >= price, () => this.heal());
    } else {
      action(94, 66, 'Sac', true, () => this.bag());
    }
    action(166, 66, 'Partir', canLeave(this.run, this.shop), () => this.leave());
  }

  private card(id: string, i: number, y: number, compact: boolean): void {
    const u = upgradeById(id);
    const h = compact ? 78 : 102;
    const price = priceOf(this.run, id);
    const x = 12;
    const w = 216;
    const { highlight } = panel(this, x, y, w, h);
    const rarity = rarityOf(u);
    this.add.rectangle(x + w / 2, y + h / 2, w - 3, h - 3).setStrokeStyle(1, rarity.color);
    this.add.rectangle(x + 8, y + 7, 44, 44, rarity.color).setOrigin(0);
    this.add.rectangle(x + 10, y + 9, 40, 40, COLORS.dark).setOrigin(0);
    this.add.image(x + 30, y + 29, `icon-${id}`).setScale(3);
    text(this, x + 30, y + 59, rarity.name, { origin: [0.5, 0.5], color: rarity.color });

    const tx = x + 62;
    const owned = this.run.owned[id] ?? 0;
    cipherText(this, tx, y + 5, relicName(u), { color: COLORS.ink });
    if (!compact) {
      u.families.forEach((f, k) => {
        const color = FAMILIES[f].color;
        this.add.image(tx + 3 + k * 12, y + 24, `emblem-${f}`).setTint(color);
        if (!isDuo(u)) text(this, tx + 12, y + 18, FAMILIES[f].name, { color });
      });
      if (!isDuo(u)) familyProgress(this, x + w - 2, y + 18, id, this.run.owned);
      if (isDuo(u)) text(this, tx + 28, y + 18, 'Deux familles', { color: COLORS.gold });
    }
    // Les trouvailles d'exception brillent.
    if (isDuo(u) || u.rarity === 'mythe') {
      const glow = this.add.rectangle(x + w / 2, y + h / 2, w + 3, h + 3).setStrokeStyle(2, rarity.color);
      this.tweens.add({ targets: glow, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });
    }
    const effect = effectText(this, tx, y + (compact ? 18 : 33), u, owned, owned + 1, 150);
    const bottom = y + h - 15;
    // Une carte serrée n'a la place que d'un effet de trois lignes au-dessus de son étiquette.
    const roomy = !compact || effect.height < 40;
    if (roomy && u.kind === 'relique' && this.run.phase === 'reward') text(this, tx, bottom, 'Relique', { color: COLORS.cyan });
    const called = !isDuo(u) && owned === 0 && familyCount(this.run.owned, u.families[0]) >= CALLING;
    if (called && !compact) text(this, x + 30, y + 74, 'Il te\nmanque', { origin: [0.5, 0], align: 'center', color: COLORS.gold }).setVisible(price === 0);
    if (roomy && u.kind === 'pouvoir') {
      text(this, tx, bottom, owned > 0 ? `${compact ? 'Niv.' : 'Niveau'} ${owned}>${owned + 1}` : 'Nouveau', { color: owned > 0 ? COLORS.gold : COLORS.cyan });
    }
    if (roomy && compact && !isDuo(u)) familyProgress(this, x + w - 50, bottom, id, this.run.owned);
    if (price > 0) coins(this, x + 18, y + 78, price);
    const affordable = this.run.coins >= price;
    if (!affordable) this.add.rectangle(x, y, w, h, COLORS.dark, 0.55).setOrigin(0);
    else {
      const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => highlight(true));
      zone.on('pointerout', () => highlight(false));
      zone.on('pointerup', () => this.choose(i));
    }
    // L'explication reste ouverte à tous, même sans un boulon.
    this.add.rectangle(x + w - 44, bottom - 3, 40, 15, COLORS.dark).setOrigin(0).setStrokeStyle(1, COLORS.cyan);
    text(this, x + w - 24, bottom + 5, 'Info', { origin: [0.5, 0.5], color: COLORS.cyan });
    this.add.zone(x + w - 60, bottom - 14, 60, 30).setOrigin(0).setInteractive({ useHandCursor: true })
      .on('pointerup', () => this.explain(id, owned + 1));
  }

  private explain(id: string, level: number): void {
    if (!this.ready) return;
    this.ready = false;
    sfx.select();
    showDetails(this, id, level, this.run.owned, () => this.resume());
  }

  private bag(): void {
    if (!this.ready) return;
    this.ready = false;
    sfx.select();
    showBag(this, this.run, () => this.resume());
  }

  /** Une page vient de se fermer : l'appui qui la ferme ne doit rien choisir dessous. */
  private resume(): void {
    this.time.delayedCall(120, () => (this.ready = true));
  }

  private heal(): void {
    if (!this.ready || !heal(this.run)) return;
    unlockAudio();
    sfx.power();
    this.after();
  }

  private choose(i: number): void {
    const before: Owned = { ...this.run.owned };
    if (!this.ready || !take(this.run, i)) return;
    unlockAudio();
    sfx.power();
    const reached = newSteps(before, this.run.owned);
    if (reached.length === 0) {
      this.after();
      return;
    }
    // Un palier de famille se fête avant de repartir.
    keep(this.run);
    this.ready = false;
    showSynergies(this, reached, () => this.after());
  }

  private refresh(): void {
    if (!this.ready || !reroll(this.run)) return;
    unlockAudio();
    sfx.select();
    this.after();
  }

  /** Sauvegarde, puis redessine à l'image suivante : on ne détruit pas un bouton pendant son propre clic. */
  private after(): void {
    keep(this.run);
    this.ready = false;
    this.time.delayedCall(60, () => {
      this.render();
      this.time.delayedCall(140, () => {
        this.ready = true;
        // Le butin est pris : on repart sans clic de plus.
        if (this.run.phase === 'reward' && isDone(this.run, this.shop)) this.leave();
      });
    });
  }

  private leave(): void {
    if (!this.ready || !canLeave(this.run, this.shop)) return;
    this.ready = false;
    unlockAudio();
    sfx.select();
    backToMap(this.run);
    keep(this.run);
    this.time.delayedCall(80, () => this.scene.start(sceneOf(this.run), { run: this.run }));
  }
}
