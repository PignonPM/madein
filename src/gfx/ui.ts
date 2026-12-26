import Phaser from 'phaser';
import { GLYPH_CHARS, encode, isDeciphered } from '../core/cipher';
import { save } from '../core/save';
import type { RunState } from '../core/run';
import { wrap } from '../core/wrap';
import { GLYPHS } from './icons';

export const COLORS = { ink: 0xfff6e0, dim: 0xc4b09a, gold: 0xffd75e, red: 0xff7a78, cyan: 0x7de8e0, dark: 0x17110f };

const FONT = 'pixel';
const CHARS =
  ' !"#%&\'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz' +
  'àâçéèêëîïôöùûüœÀÂÇÉÈÊËÎÏÔÖÙÛÜŒ×' +
  GLYPH_CHARS;
const CELL = { w: 8, h: 12, perRow: 16 };

/** Convertit la police en texture à pixels nets : un texte classique serait flou une fois agrandi. */
export async function createFont(scene: Phaser.Scene): Promise<void> {
  if (scene.cache.bitmapFont.exists(FONT)) return;
  const css = '8px "Press Start 2P"';
  await document.fonts.load(css, CHARS);
  const rows = Math.ceil(CHARS.length / CELL.perRow);
  const tex = scene.textures.createCanvas(FONT, CELL.perRow * CELL.w, rows * CELL.h)!;
  const c = tex.getContext();
  c.font = css;
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  [...CHARS].forEach((ch, i) => {
    const sign = GLYPH_CHARS.indexOf(ch);
    if (sign >= 0) {
      GLYPHS[sign].split('/').forEach((line, y) => [...line].forEach((dot, x) => {
        if (dot === '#') c.fillRect((i % CELL.perRow) * CELL.w + x, Math.floor(i / CELL.perRow) * CELL.h + 3 + y, 1, 1);
      }));
      return;
    }
    c.fillText(ch, (i % CELL.perRow) * CELL.w, Math.floor(i / CELL.perRow) * CELL.h + 10);
  });
  const img = c.getImageData(0, 0, tex.width, tex.height);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 110 ? 255 : 0;
  c.putImageData(img, 0, 0);
  tex.refresh();
  const data = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: FONT, width: CELL.w, height: CELL.h, chars: CHARS, charsPerRow: CELL.perRow,
    'offset.x': 0, 'offset.y': 0, 'spacing.x': 0, 'spacing.y': 0, lineSpacing: 0,
  });
  scene.cache.bitmapFont.add(FONT, data);
}

export interface TextOptions {
  color?: number;
  /** Agrandissement entier, pour garder des pixels carrés. */
  scale?: number;
  origin?: [number, number];
  maxWidth?: number;
  align?: 'left' | 'center';
}

export function text(scene: Phaser.Scene, x: number, y: number, str: string, o: TextOptions = {}) {
  const cell = CELL.w * (o.scale ?? 1);
  const t = scene.add.bitmapText(x, y, FONT, o.maxWidth ? wrap(str, Math.floor(o.maxWidth / cell)) : str, cell);
  t.setTint(o.color ?? COLORS.ink).setOrigin(...(o.origin ?? [0, 0]));
  if (o.align === 'center') t.setCenterAlign();
  return t;
}

/** Panneau de tôle, bord clair ou doré. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, active = false) {
  const g = scene.add.graphics();
  const draw = (on: boolean) => {
    g.clear();
    g.fillStyle(COLORS.dark).fillRect(x + 1, y - 1, w - 2, h + 4).fillRect(x - 1, y + 1, w + 2, h);
    g.fillStyle(on ? 0xffd75e : 0xb0683f).fillRect(x, y, w, h);
    g.fillStyle(on ? 0x2f6664 : 0x3d2826).fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle(on ? 0x4fa08f : 0x5c3a33).fillRect(x + 1, y + 1, w - 2, 2);
  };
  draw(active);
  return { graphics: g, highlight: draw };
}

export interface ButtonOptions { x?: number; w?: number; h?: number }

export function button(scene: Phaser.Scene, y: number, label: string, onTap: () => void, o: ButtonOptions = {}) {
  const { w = 180, h = 30 } = o;
  const x = o.x ?? Math.round((240 - w) / 2);
  const { graphics, highlight } = panel(scene, x, y, w, h);
  const t = text(scene, x + w / 2, y + h / 2, label, { origin: [0.5, 0.5], align: 'center' });
  const zone = scene.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
  zone.on('pointerover', () => highlight(true));
  zone.on('pointerout', () => highlight(false));
  zone.on('pointerup', onTap);
  return { objects: [graphics, t, zone] as Phaser.GameObjects.GameObject[], label: t };
}

/** Nom d'une relique : seuls les objets anciens sont à déchiffrer. Les accolades marquent un passage chiffré. */
export const relicName = (u: { name: string; folk: boolean }): string => (u.folk ? u.name : `{${u.name}}`);

/**
 * Texte dont les passages entre accolades sont écrits dans l'alphabet perdu.
 * Les lettres déjà déchiffrées ressortent en or parmi les signes inconnus.
 */
export function cipherText(scene: Phaser.Scene, x: number, y: number, marked: string, o: TextOptions = {}) {
  let shown = '';
  const gold: boolean[] = [];
  marked.split(/[{}]/).forEach((part, i) => {
    const secret = i % 2 === 1;
    for (const ch of secret ? encode(part, save.known) : part) {
      shown += ch;
      gold.push(secret && isDeciphered(ch, save.known));
    }
  });
  const t = text(scene, x, y, shown, o);
  // Un retour à la ligne remplace une espace, et ne compte pas comme un caractère affiché.
  let drawn = 0;
  let source = 0;
  for (const ch of t.text) {
    if (ch !== '\n') {
      if (gold[source]) t.setCharacterTint(drawn, 1, undefined, o.color === COLORS.gold ? COLORS.cyan : COLORS.gold);
      drawn++;
    }
    source++;
  }
  return t;
}

/** Montant en boulons, avec son icône. */
export function coins(scene: Phaser.Scene, x: number, y: number, amount: number | string) {
  const icon = scene.add.image(x, y, 'icon-boulon');
  const t = text(scene, x + 9, y, String(amount), { origin: [0, 0.5], color: COLORS.gold });
  return { icon, label: t };
}

/** Ligne du haut hors des niveaux : vies, défibrillateurs, boulons. */
export function status(scene: Phaser.Scene, run: RunState): void {
  for (let i = 0; i < run.lives; i++) scene.add.image(12 + i * 11, 14, 'icon-heart');
  revives(scene, 96, 14, run.revives);
  const purse = coins(scene, 0, 14, run.coins);
  purse.label.x = 230 - purse.label.width;
  purse.icon.x = purse.label.x - 9;
}

/** Relances de niveau restantes. */
export function revives(scene: Phaser.Scene, x: number, y: number, n: number) {
  const icon = scene.add.image(x, y, 'icon-defib').setAlpha(n > 0 ? 1 : 0.35);
  const label = text(scene, x + 9, y, String(n), { origin: [0, 0.5], color: n > 0 ? COLORS.ink : COLORS.dim });
  return { icon, label };
}

/** Le canevas est plus fin que la résolution logique : la caméra agrandit tout. */
export function setupCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(scene.scale.width / 240);
}

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Bidon de feu avec son halo. */
export function fireDrum(scene: Phaser.Scene, x: number, y: number): void {
  const glow = scene.add.image(x, y - 8, 'glow').setTint(0xf5873a).setAlpha(0.4).setScale(1.6).setBlendMode('ADD');
  scene.add.image(x, y, 'drum').setOrigin(0.5, 0);
  if (!reducedMotion()) {
    scene.tweens.add({ targets: glow, alpha: 0.28, scale: 1.45, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }
  scene.add.particles(x, y + 1, 'dot', {
    speedY: { min: -34, max: -18 }, speedX: { min: -5, max: 5 }, x: { min: -5, max: 5 },
    lifespan: { min: 250, max: 520 }, frequency: 35, scale: { start: 1.8, end: 0.5 },
    color: [0xfff6e0, 0xffd75e, 0xf5873a, 0x8f2438],
  });
}

/** Reliques possédées, en grille centrée de huit par ligne. */
export function relicRow(scene: Phaser.Scene, owned: Record<string, number>, y: number): void {
  const list = Object.entries(owned);
  const perRow = 8;
  list.forEach(([id, n], i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, list.length - row * perRow);
    const x = 120 + ((i % perRow) - (inRow - 1) / 2) * 27;
    scene.add.image(x, y + row * 27, `icon-${id}`).setScale(1.5);
    if (n > 1) text(scene, x + 10, y + 9 + row * 27, String(n), { origin: [0.5, 0.5], color: COLORS.gold });
  });
}
