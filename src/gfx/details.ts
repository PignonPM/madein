import Phaser from 'phaser';
import { FAMILIES, type FamilyId } from '../core/families';
import { STYLES, STYLE_AT } from '../core/styles';
import { SYNERGIES, TIERS } from '../core/synergies';
import { DANGERS, GLOSSARY, RARITIES, describe, familyCount, familyTier, isDuo, itemsOf, levelsOf, termsOf, upgradeById, type Owned, type Upgrade } from '../core/upgrades';
import { POWERS } from '../core/powers';
import { wrap } from '../core/wrap';
import { ballById, paddleById } from '../core/meta';
import type { RunState } from '../core/run';
import { sfx } from '../audio/sfx';
import { TRACKS } from '../audio/tracks';
import { COLORS, button, cipherText, relicName, text } from './ui';

/** Rareté affichée : un duo a la sienne. */
export const rarityOf = (u: Upgrade): { name: string; color: number } => (isDuo(u) ? { name: 'Duo', color: COLORS.gold } : u.families[0] === 'maudit' ? { name: 'Maudit', color: FAMILIES.maudit.color } : RARITIES[u.rarity]);

/** Avancée de la famille si l'on prenait cette carte : en or quand elle ouvre un palier. */
export function familyProgress(scene: Phaser.Scene, right: number, y: number, id: string, owned: Owned): void {
  const [family] = upgradeById(id).families;
  const n = familyCount({ ...owned, [id]: 1 }, family);
  const opens = !owned[id] && (TIERS as readonly number[]).includes(n);
  const t = text(scene, right, y, `${n}/${TIERS[3]}`, { origin: [1, 0], color: opens ? COLORS.gold : COLORS.dim });
  if (opens) scene.tweens.add({ targets: t, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
}

/** Effet au niveau visé, les nombres en or. */
export function effectText(scene: Phaser.Scene, x: number, y: number, u: { desc: string }, from: number, to: number, maxWidth: number) {
  const { text: str, marks } = describe(u, from, to);
  const t = text(scene, x, y, str, { maxWidth });
  // Les retours à la ligne ne comptent pas comme des caractères affichés.
  for (const [start, length] of marks) t.setCharacterTint(start - t.text.slice(0, start).split('\n').length + 1, length, undefined, COLORS.gold);
  return t;
}

/** Pose une page par-dessus l'écran. Elle capte les appuis, et rend la main en se fermant. */
export function page(scene: Phaser.Scene, depth: number, build: (close: () => void) => void, onClose?: () => void): void {
  const before = new Set(scene.children.list);
  scene.add.rectangle(0, 0, 240, 432, COLORS.dark).setOrigin(0).setInteractive();
  let mine: Phaser.GameObjects.GameObject[] = [];
  const close = () => {
    // Après le clic en cours : on ne détruit pas un bouton pendant son propre appui.
    scene.time.delayedCall(1, () => mine.forEach((o) => o.destroy()));
    onClose?.();
  };
  build(close);
  mine = scene.children.list.filter((o) => !before.has(o));
  mine.forEach((o) => (o as Phaser.GameObjects.Image).setDepth(depth));
}

/** Explication complète d'un pouvoir ou d'une relique, avec les mots du jeu. */
export function showDetails(scene: Phaser.Scene, id: string, level: number, owned: Owned, onClose?: () => void): void {
  const u = upgradeById(id);
  page(scene, 60, (close) => {
    const rarity = rarityOf(u);
    scene.add.rectangle(12, 14, 44, 44, rarity.color).setOrigin(0);
    scene.add.rectangle(14, 16, 40, 40, COLORS.dark).setOrigin(0);
    scene.add.image(34, 36, `icon-${id}`).setScale(3);
    cipherText(scene, 64, 14, relicName(u));
    text(scene, 64, 29, `${u.kind === 'pouvoir' ? 'Pouvoir' : 'Relique'} ${rarity.name.toLowerCase()}`, { color: rarity.color });
    u.families.forEach((f, i) => {
      scene.add.image(67 + i * 12, 50, `emblem-${f}`).setTint(FAMILIES[f].color);
      if (!isDuo(u)) text(scene, 76, 44, FAMILIES[f].name, { color: FAMILIES[f].color });
    });
    let y = 70;
    const flow = (t: Phaser.GameObjects.BitmapText, gap = 8) => (y += Math.round(t.height) + gap);
    const shown = Math.max(1, level);
    flow(effectText(scene, 14, y, u, shown, shown, 212));
    if (u.more) flow(text(scene, 14, y, u.more, { maxWidth: 212, color: COLORS.dim }));
    if (u.max > 1) {
      flow(text(scene, 14, y, 'Niveau par niveau', { color: COLORS.cyan }), 3);
      const steps = levelsOf(u);
      // Le niveau en cours ressort.
      let x = 14;
      steps.forEach((s, i) => {
        const label = `${i + 1}: ${s}`;
        if (x + label.length * 8 > 226) {
          x = 14;
          y += 14;
        }
        text(scene, x, y, label, { color: i + 1 === level ? COLORS.gold : COLORS.ink });
        x += (label.length + 2) * 8;
      });
      y += 22;
    }
    if (!isDuo(u)) {
      const [family] = u.families;
      const tier = familyTier(owned, family);
      const count = familyCount(owned, family);
      if (count < STYLE_AT) {
        flow(text(scene, 14, y, `À ${STYLE_AT} objets : ${STYLES[family].name}`, { maxWidth: 212, color: FAMILIES[family].color }), 2);
        flow(text(scene, 14, y, STYLES[family].desc, { maxWidth: 212 }), 8);
      }
      flow(text(scene, 14, y, `Synergie ${count}/${TIERS[3]}`, { color: FAMILIES[family].color }), 2);
      if (tier < TIERS.length) flow(text(scene, 14, y, `À ${TIERS[tier]} : ${SYNERGIES[family][tier].desc}`, { maxWidth: 212 }), 8);
      else y += 6;
    }
    for (const term of termsOf(u)) {
      if (y > 330) break;
      flow(text(scene, 14, y, term.word, { color: COLORS.cyan }), 2);
      flow(text(scene, 14, y, term.text, { maxWidth: 212 }), 6);
    }
    if (y < 360) text(scene, 14, y + 4, u.lore, { maxWidth: 212, color: COLORS.dim });
    button(scene, 394, 'Fermer', close, { h: 28 });
  }, onClose);
}

/** Aide : les mots du jeu, les dangers et les bonus, à feuilleter. */
export function showHelp(scene: Phaser.Scene, onClose?: () => void, first = 0): void {
  const entries = [
    ...DANGERS.map((d) => ({ ...d, color: COLORS.red })),
    ...POWERS.map((p) => ({ word: `Bonus : ${p.name}`, text: `${p.effect}.`, color: COLORS.gold })),
    ...GLOSSARY.map((g) => ({ ...g, color: COLORS.cyan })),
  ];
  page(scene, 60, (close) => {
    text(scene, 14, 12, 'Aide', { color: COLORS.gold });
    let y = 34;
    let i = first;
    for (; i < entries.length; i++) {
      const lines = wrap(entries[i].text, 26).split('\n').length;
      if (y + 14 + lines * 12 > 384) break;
      text(scene, 14, y, entries[i].word, { color: entries[i].color });
      text(scene, 14, y + 13, entries[i].text, { maxWidth: 212 });
      y += 21 + lines * 12;
    }
    const next = i < entries.length ? i : 0;
    button(scene, 394, next === 0 ? 'Début' : 'Suite', () => {
      close();
      showHelp(scene, onClose, next);
    }, { x: 14, w: 102, h: 28 });
    button(scene, 394, 'Fermer', () => {
      close();
      onClose?.();
    }, { x: 124, w: 102, h: 28 });
  });
}

/** Auteurs des musiques et des outils. Leur licence demande de les citer, avec un lien. */
export function showCredits(scene: Phaser.Scene, second = false): void {
  page(scene, 60, (close) => {
    text(scene, 14, 12, 'Crédits', { color: COLORS.gold });
    let y = 36;
    const line = (str: string, color: number = COLORS.ink, gap = 2) => {
      const t = text(scene, 14, y, str, { maxWidth: 216, color });
      y += Math.round(t.height) + gap;
      return t;
    };
    for (const { title, author, url, licence, use } of second ? TRACKS.slice(3) : TRACKS.slice(0, 3)) {
      line(use, COLORS.dim);
      line(title, COLORS.gold);
      line(`Musique : ${author}`);
      const top = y;
      // Les adresses n'ont pas d'espace : on coupe après une barre.
      line(url.replace(/^https:\/\/|\/$/g, '').replaceAll('/', '/ '), COLORS.cyan);
      scene.add.zone(0, top - 6, 240, y - top + 10).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => openLink(url));
      line(`Licence ${licence}`, COLORS.ink, 12);
    }
    if (!second) {
      button(scene, 394, 'Suite', () => {
        close();
        showCredits(scene, true);
      }, { x: 14, w: 102, h: 28 });
      button(scene, 394, 'Fermer', close, { x: 124, w: 102, h: 28 });
      return;
    }
    line('creativecommons.org/ licenses', COLORS.dim);
    line('Modifiés : boucle, volume.', COLORS.dim, 12);
    line('Boss et bruits : maison', COLORS.ink);
    line('Lettres : Press Start 2P, CodeMan38, licence OFL', COLORS.ink);
    line('Moteur : Phaser', COLORS.ink);
    button(scene, 394, 'Fermer', close, { h: 28 });
  });
}

function openLink(url: string): void {
  const a = document.createElement('a');
  Object.assign(a, { href: url, target: '_blank', rel: 'noopener' });
  a.click();
}

/** Tout ce que le joueur porte. Toucher un objet l'explique. */
export function showBag(scene: Phaser.Scene, run: RunState, onClose?: () => void): void {
  const { owned, gear } = run;
  page(scene, 40, (close) => {
    let y = 14;
    const items = Object.keys(owned).map(upgradeById);
    for (const [title, kind] of [['Pouvoirs', 'pouvoir'], ['Reliques', 'relique']] as const) {
      const list = items.filter((u) => u.kind === kind);
      text(scene, 14, y, `${title} (${list.length})`, { color: COLORS.gold });
      if (list.length === 0) text(scene, 14, y + 18, 'Rien pour l\'instant.', { color: COLORS.dim });
      // Au-delà de trois rangées, les cases se serrent.
      const per = list.length > 18 ? 8 : 6;
      const size = 216 / per;
      list.forEach((u, i) => {
        const cx = 12 + size * (i % per) + size / 2;
        const cy = y + 16 + size * Math.floor(i / per) + size / 2;
        scene.add.rectangle(cx, cy, size - 3, size - 3, 0x3d2826).setStrokeStyle(1, rarityOf(u).color);
        scene.add.image(cx, cy, `icon-${u.id}`).setScale(per === 6 ? 2 : 1.5);
        if (u.max > 1) text(scene, cx + size / 2 - 3, cy + size / 2 - 7, String(owned[u.id]), { origin: [1, 0.5], color: COLORS.gold });
        scene.add.zone(cx, cy, size, size).setInteractive({ useHandCursor: true })
          .on('pointerup', () => showDetails(scene, u.id, owned[u.id], owned));
      });
      y += 28 + Math.max(1, Math.ceil(list.length / per)) * size;
    }
    text(scene, 14, 350, `Raquette : ${paddleById(gear.paddle).name}\nBalle : ${ballById(gear.ball).name}`, { color: COLORS.cyan });
    text(scene, 14, 376, 'Touche un objet : détails.', { color: COLORS.dim }).setVisible(items.length > 0);
    button(scene, 394, 'Familles', () => showFamilies(scene, run), { x: 14, w: 102, h: 28 });
    button(scene, 394, 'Fermer', close, { x: 124, w: 102, h: 28 });
  }, onClose);
}

/** Quatre crans, pleins quand le palier est atteint. */
function notches(scene: Phaser.Scene, x: number, y: number, tier: number, color: number): void {
  TIERS.forEach((_, i) => scene.add.rectangle(x + i * 9, y, 7, 7, i < tier ? color : COLORS.dark).setOrigin(0).setStrokeStyle(1, color));
}

/** Les familles de la run et leurs paliers. En toucher une l'ouvre. Au départ d'un chapitre, on en invite une. */
export function showFamilies(scene: Phaser.Scene, run: RunState, onStart?: () => void): void {
  const { owned, families } = run;
  page(scene, 50, (close) => {
    text(scene, 14, 10, onStart ? `Chapitre ${run.chapter} : tes familles` : 'Synergies de famille', { color: COLORS.gold });
    text(scene, 14, 24, onStart ? 'Invite une famille :\nelle vient plus souvent\ndans ce chapitre.' : 'À 3, 6, 8 et 9 objets', { color: COLORS.dim });
    // Un cadeau peut venir d'une famille absente de la run, et les Maudites se glissent partout.
    const all = (Object.keys(FAMILIES) as FamilyId[]).filter((f) => families.includes(f) || (!onStart && familyCount(owned, f) > 0));
    const ids = onStart ? families : all.sort((a, b) => familyCount(owned, b) - familyCount(owned, a));
    // Une ligne par famille : son nom et sa mécanique. Elles se serrent si les cadeaux en ajoutent beaucoup.
    const top = onStart ? 68 : 44;
    const pitch = Math.min(46, Math.floor((onStart ? 290 : 344) / ids.length));
    const marks: (() => void)[] = [];
    ids.forEach((id, i) => {
      const y = top + i * pitch;
      const n = familyCount(owned, id);
      const { name, color, hint } = FAMILIES[id];
      const tall = pitch >= 34;
      const lead = pitch >= 40 ? 8 : 5;
      const middle = y + (pitch - 4) / 2;
      const row = scene.add.rectangle(12, y, 216, pitch - 4, 0x3d2826).setOrigin(0).setStrokeStyle(1, n > 0 || onStart ? color : 0x5a3c34);
      scene.add.image(28, middle, `emblem-${id}`).setScale(2).setTint(color);
      text(scene, 46, tall ? y + lead : middle - 6, name, { color: n > 0 || onStart ? COLORS.ink : COLORS.dim });
      if (tall) text(scene, 46, y + lead + 13, onStart ? (n > 0 ? `${n} objet${n > 1 ? 's' : ''} sur 9` : STYLES[id].name) : hint, { color: onStart ? color : COLORS.dim });
      if (!onStart) {
        notches(scene, 163, (tall ? y + lead + 17 : middle) - 4, familyTier(owned, id), color);
        text(scene, 224, tall ? y + lead : middle - 6, `${n}/9`, { origin: [1, 0], color: n > 0 ? COLORS.gold : COLORS.dim });
      }
      scene.add.zone(12, y, 216, pitch - 2).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => showFamily(scene, id, owned));
      if (!onStart) return;
      const invite = text(scene, 222, y + lead, '', { origin: [1, 0] });
      marks.push(() => {
        const on = run.invited === id;
        invite.setText(on ? 'Invitée' : 'Inviter').setTint(on ? COLORS.gold : COLORS.cyan);
        row.setStrokeStyle(on ? 2 : 1, on ? COLORS.gold : color);
      });
      // Toucher la famille invitée annule l'invitation.
      scene.add.zone(158, y, 70, pitch - 2).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        run.invited = run.invited === id ? null : id;
        sfx.select();
        marks.forEach((draw) => draw());
      });
    });
    marks.forEach((draw) => draw());
    if (onStart) {
      text(scene, 120, 358, 'Touche une famille\npour voir ses objets.', { origin: [0.5, 0], align: 'center', color: COLORS.dim });
      button(scene, 392, 'Choisir ma route', close, { h: 32 }).label.setTint(COLORS.gold);
      return;
    }
    button(scene, 394, 'Retour', close, { h: 28 });
  }, onStart);
}

/** Une famille : ses quatre paliers, puis ses neuf objets. */
function showFamily(scene: Phaser.Scene, id: FamilyId, owned: Owned): void {
  page(scene, 55, (close) => {
    const { name, color } = FAMILIES[id];
    const n = familyCount(owned, id);
    scene.add.image(28, 24, `emblem-${id}`).setScale(3).setTint(color);
    text(scene, 48, 12, name, { color });
    text(scene, 48, 26, `${n} objet${n > 1 ? 's' : ''} sur 9`, { color: COLORS.dim });
    let y = 46;
    const learned = n >= STYLE_AT;
    text(scene, 14, y, String(STYLE_AT), { color: learned ? COLORS.gold : COLORS.dim });
    const style = text(scene, 32, y, `${STYLES[id].name} : ${STYLES[id].desc.charAt(0).toLowerCase()}${STYLES[id].desc.slice(1)}`, { maxWidth: 196, color: learned ? COLORS.ink : COLORS.dim });
    y += Math.round(style.height) + 9;
    SYNERGIES[id].forEach((synergy, i) => {
      const got = n >= TIERS[i];
      text(scene, 14, y, String(TIERS[i]), { color: got ? COLORS.gold : COLORS.dim });
      const t = text(scene, 32, y, synergy.desc, { maxWidth: 196, color: got ? COLORS.ink : COLORS.dim });
      y += Math.round(t.height) + 9;
    });
    y += 4;
    itemsOf(id).forEach((u, i) => {
      const cx = (i < 5 ? 36 : 57) + (i % 5) * 42;
      const cy = y + 20 + Math.floor(i / 5) * 42;
      scene.add.rectangle(cx, cy, 38, 38, 0x3d2826).setStrokeStyle(1, owned[u.id] ? rarityOf(u).color : 0x5a3c34);
      scene.add.image(cx, cy, `icon-${u.id}`).setScale(2).setAlpha(owned[u.id] ? 1 : 0.3);
      scene.add.zone(cx, cy, 42, 42).setInteractive({ useHandCursor: true }).on('pointerup', () => showDetails(scene, u.id, owned[u.id] ?? 0, owned));
    });
    button(scene, 394, 'Retour', close, { h: 28 });
  });
}

/** Un palier de famille vient d'être franchi. Au palier 0, c'est sa façon de jouer que l'on apprend. */
export function showSynergies(scene: Phaser.Scene, [first, ...rest]: { family: FamilyId; tier: number }[], onClose: () => void): void {
  const { name, color } = FAMILIES[first.family];
  page(scene, 60, (close) => {
    sfx.phase();
    const emblem = scene.add.image(120, 128, `emblem-${first.family}`).setScale(2).setTint(color).setAlpha(0);
    scene.tweens.add({ targets: emblem, scale: 9, alpha: 1, duration: 420, ease: 'Back.out' });
    text(scene, 120, 48, first.tier === 0 ? 'Nouvelle façon de jouer' : first.tier === TIERS.length ? 'Famille entière !' : 'Synergie !', { scale: first.tier === 0 || first.tier === TIERS.length ? 1 : 2, origin: [0.5, 0.5], color: COLORS.gold });
    text(scene, 120, 196, name, { origin: [0.5, 0.5], color });
    if (first.tier > 0) notches(scene, 103, 210, first.tier, color);
    else text(scene, 120, 214, STYLES[first.family].name, { origin: [0.5, 0.5], color: COLORS.gold });
    text(scene, 120, 236, first.tier === 0 ? STYLES[first.family].desc : SYNERGIES[first.family][first.tier - 1].desc, { origin: [0.5, 0], align: 'center', maxWidth: 200 });
    const next = TIERS[first.tier];
    if (next) text(scene, 120, 306, `Prochain palier : ${next} objets`, { origin: [0.5, 0], color: COLORS.dim });
    button(scene, 350, 'Continuer', () => {
      close();
      if (rest.length > 0) showSynergies(scene, rest, onClose);
      else onClose();
    });
  });
}
