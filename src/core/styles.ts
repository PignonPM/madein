import type { FamilyId } from './families';

/** Nombre d'objets d'une famille qui donnent sa façon de jouer. */
export const STYLE_AT = 2;

/**
 * Chaque famille a sa façon de jouer : un geste ou une habitude qui change la manière de tenir la raquette.
 * Elle s'apprend avec le deuxième objet, puis gagne en force à chaque palier de synergie.
 */
export const STYLES: Record<FamilyId, { name: string; desc: string }> = {
  courant: { name: 'Vise les murs', desc: 'Chaque mur touché charge la balle. Au choc suivant, elle lâche un éclair par mur.' },
  brasier: { name: 'Attrape les braises', desc: 'Les briques en feu lâchent des braises. Attrapes-en une : ta prochaine balle explose.' },
  souche: { name: 'Plante des champignons', desc: 'Un coup réussi plante un champignon devant toi. Il renvoie les balles et lâche des spores.' },
  atelier: { name: 'Tire à la main', desc: 'Chaque coup de raquette tire une rafale, même sans balle.' },
  comptoir: { name: 'Ne rate aucun boulon', desc: 'Ramasse plusieurs boulons sans en rater un : jackpot, un bonus et des boulons tombent.' },
  atome: { name: 'Fais tout sauter', desc: 'Tes chocs posent des doses. Un coup réussi fait sauter les briques qui en ont 3 ou plus.' },
  forge: { name: 'Enchaîne les coups', desc: 'Des coups réussis à la suite frappent de plus en plus fort. Un coup raté remet à zéro.' },
  horloge: { name: 'Reste immobile', desc: 'Quand ta raquette s\'arrête, le temps ralentit peu à peu, sauf tes tirs et minuteries.' },
  chair: { name: 'Mange pour grandir', desc: 'Ce que tu attrapes fait grandir ta raquette et tes dégâts. Une vie perdue en prend la moitié.' },
  spectre: { name: 'Traverse le mur', desc: 'Un coup réussi rend ta balle fantôme : elle traverse les briques. Un coup raté la rappelle.' },
  rebond: { name: 'Garde ta ferveur', desc: 'Un coup réussi avec la ferveur au maximum frappe tout le mur, puis en prend la moitié.' },
  maudit: { name: 'Perds des balles', desc: 'Perdre une balle, s\'il t\'en reste une autre, frappe fort plusieurs briques.' },
};
