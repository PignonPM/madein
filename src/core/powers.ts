import type { IconId } from '../gfx/icons';

/** Bonus temporaires : lâchés par les briques, cumulables, gardés jusqu'à la fin du niveau. */
export type PowerId = 'multi' | 'wide' | 'fire' | 'laser' | 'power' | 'shield' | 'big' | 'bomb' | 'rain' | 'robot' | 'bolt' | 'garden' | 'slow' | 'magnet' | 'arm' | 'spores';

export interface Power {
  id: PowerId;
  name: string;
  /** Effet, dit à la prise du bonus et dans le menu pause. */
  effect: string;
  icon: IconId;
  /** Nombre de cumuls. 0 : effet immédiat, sans limite. */
  max: number;
  weight: number;
}

export const POWERS: readonly Power[] = [
  { id: 'multi', name: 'Multiballe', effect: 'Chaque balle devient 3 balles', icon: 'multi', max: 0, weight: 4 },
  { id: 'wide', name: 'Rallonge', effect: 'Raquette 30 % plus large', icon: 'wide', max: 2, weight: 2 },
  { id: 'fire', name: 'Balles en feu', effect: '1 choc sur 4 met le feu', icon: 'fire', max: 3, weight: 2 },
  { id: 'laser', name: 'Tirs', effect: 'La raquette tire seule', icon: 'agrafeuse', max: 4, weight: 3 },
  { id: 'power', name: 'Balles fortes', effect: '+1 dégât par choc', icon: 'pile', max: 5, weight: 3 },
  { id: 'shield', name: 'Filet', effect: 'Sauve une balle perdue', icon: 'shield', max: 3, weight: 2 },
  { id: 'big', name: 'Grosses balles', effect: 'Balles plus grosses, +1 dégât', icon: 'boule', max: 2, weight: 2 },
  { id: 'bomb', name: 'Bombes', effect: '3 bombes tombent sur le mur', icon: 'reacteur', max: 0, weight: 2 },
  { id: 'rain', name: 'Pluie de boulons', effect: '8 boulons tombent', icon: 'boulon', max: 0, weight: 2 },
  { id: 'robot', name: 'Robot', effect: 'Il renvoie les balles ratées', icon: 'aspirateur', max: 1, weight: 1.5 },
  { id: 'bolt', name: 'Foudre', effect: '2 éclairs à chaque renvoi', icon: 'antenne', max: 3, weight: 2 },
  { id: 'garden', name: 'Champignons', effect: '3 champignons renvoient tes balles', icon: 'mousse', max: 0, weight: 2 },
  { id: 'slow', name: 'Balles lentes', effect: 'Balles 12 % plus lentes', icon: 'sablier', max: 2, weight: 1.5 },
  { id: 'magnet', name: 'Aimant', effect: 'Boulons et bonus viennent à toi', icon: 'aimant', max: 1, weight: 1.5 },
  { id: 'arm', name: 'Seconde raquette', effect: 'Une petite raquette, plus haut', icon: 'bras', max: 2, weight: 1.5 },
  { id: 'spores', name: 'Nuage de spores', effect: '8 spores montent vers le mur', icon: 'bouture', max: 0, weight: 2 },
];

export const powerById = (id: PowerId): Power => POWERS.find((p) => p.id === id)!;
