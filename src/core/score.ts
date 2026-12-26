import { FAMILIES } from './families';
import type { Source } from './world';

/** Temps de référence : chaque seconde gagnée dessus rapporte des points. */
const PAR = { combat: 90, elite: 110, boss: 180 };

export interface LevelScore { time: number; lives: number; total: number }

/** Score d'un niveau : le temps gagné, et les vies qui restent. Les chapitres suivants comptent davantage. */
export function levelScore(kind: keyof typeof PAR, chapter: number, seconds: number, lives: number): LevelScore {
  const time = Math.max(0, Math.ceil(PAR[kind] - seconds)) * 10 * chapter;
  const life = lives * 100 * chapter;
  return { time, lives: life, total: time + life };
}

/** 65 devient 1:05. */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Origines des dégâts, avec la couleur de la famille qui les porte. */
export const SOURCES: Record<Source, { name: string; color: number }> = {
  ball: { name: 'Balles', color: FAMILIES.forge.color },
  arc: { name: 'Foudre', color: FAMILIES.courant.color },
  fire: { name: 'Feu', color: 0xe5484d },
  blast: { name: 'Explosions', color: FAMILIES.brasier.color },
  spore: { name: 'Spores', color: FAMILIES.souche.color },
  shot: { name: 'Tirs', color: FAMILIES.atelier.color },
  wave: { name: 'Ondes', color: FAMILIES.rebond.color },
  ghost: { name: 'Esprits', color: FAMILIES.spectre.color },
  nuke: { name: 'Bombes', color: FAMILIES.atome.color },
};
