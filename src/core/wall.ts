import type { FamilyId } from './families';
import type { Stats } from './upgrades';

/**
 * Le mur derrière le dernier boss. Chaque victoire donne un coup, qui casse une brique au choix.
 * Une brique porte la marque d'un peuple, et laisse à toutes les balles un don permanent.
 */
export interface WallBrick { family: FamilyId; gift: string; desc: string; apply: (s: Stats) => void }

export const WALL: readonly WallBrick[] = [
  { family: 'courant', gift: 'Le fil noué', desc: "Un choc a 10 % de chance d'appeler la foudre.", apply: (s) => { s.arcChance += 0.1; } },
  { family: 'brasier', gift: 'La goutte noire', desc: 'Un choc a 12 % de chance de mettre le feu.', apply: (s) => { s.igniteChance += 0.12; } },
  { family: 'souche', gift: 'La graine', desc: 'Une brique cassée a 6 % de chance de lâcher une spore.', apply: (s) => { s.sporeChance += 0.06; } },
  { family: 'atelier', gift: "La goutte d'encre", desc: 'Chaque renvoi lance 1 tir.', apply: (s) => { s.bounceShots += 1; } },
  { family: 'forge', gift: 'Le noyau', desc: '+2 dégâts par choc.', apply: (s) => { s.damage += 2; } },
  { family: 'comptoir', gift: 'Le boulon fondu', desc: 'Un choc a 4 % de chance de rapporter 1 boulon.', apply: (s) => { s.ballCoin += 0.04; } },
  { family: 'atome', gift: 'La lueur', desc: 'Un choc a 15 % de chance de poser 1 dose.', apply: (s) => { s.doseChance += 0.15; } },
  { family: 'horloge', gift: 'Le grain de sable', desc: 'Près de ta raquette, la balle va 10 % moins vite.', apply: (s) => { s.nearSlow += 0.1; } },
  { family: 'chair', gift: "L'oeil clos", desc: '8 % de coups triples.', apply: (s) => { s.critChance += 0.08; } },
];

/** Cette brique attend que toutes les autres soient cassées. Un null laisserait l'ordre entièrement libre. */
export const LAST_BRICK: number | null = WALL.findIndex((b) => b.family === 'forge');

/** Peut-on viser cette brique ? */
export const canStrike = (broken: readonly number[], i: number): boolean =>
  i in WALL && !broken.includes(i) && (i !== LAST_BRICK || broken.length === WALL.length - 1);
