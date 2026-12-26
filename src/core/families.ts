/** Les peuples du monde actuel : ce qu'ils vénèrent, vendent ou fabriquent, et ce que leur corps devient. */
export type FamilyId = 'courant' | 'brasier' | 'souche' | 'atelier' | 'comptoir' | 'atome' | 'forge' | 'horloge' | 'chair' | 'spectre' | 'rebond' | 'maudit';

export interface Family {
  id: FamilyId;
  name: string;
  /** Sa mécanique, en quelques mots. */
  hint: string;
  color: number;
}

export const FAMILIES: Record<FamilyId, Family> = {
  /** Religion de l'électricité : foudre en chaîne. */
  courant: { id: 'courant', name: 'Saint Courant', hint: 'Foudre en chaîne', color: 0x7de8e0 },
  /** Clan des routes et de l'essence : feu et explosions. */
  brasier: { id: 'brasier', name: 'Les Brûleurs', hint: 'Feu et explosions', color: 0xff9a4a },
  /** Mutants qui ont poussé sur nos déchets : spores et balles multiples. */
  souche: { id: 'souche', name: 'La Souche', hint: 'Spores à foison', color: 0xf58ac4 },
  /** Moines copistes des machines de bureau : tirs automatiques. */
  atelier: { id: 'atelier', name: 'Les Copistes', hint: 'Tirs automatiques', color: 0x9db8ff },
  /** Marchands : argent, intérêts et relances. */
  comptoir: { id: 'comptoir', name: 'Le Comptoir', hint: 'Boulons et affaires', color: 0xffd75e },
  /** Prêtres de l'atome : doses, contamination, masse critique. */
  atome: { id: 'atome', name: "Clergé d'Atome", hint: 'Doses et bombes', color: 0xd7f23c },
  /** Artisans des casseurs : la raquette et la balle sont leur invention. */
  forge: { id: 'forge', name: 'La Forge', hint: 'Balle et raquette', color: 0x7ddc8f },
  /** Gardiens des cadrans : ralentir, accélérer et remonter le temps. */
  horloge: { id: 'horloge', name: 'Les Horlogers', hint: 'Temps et minuteries', color: 0xc79bff },
  /** Le corps du casseur change : bras, yeux, griffes, estomac. */
  chair: { id: 'chair', name: 'Mutations', hint: 'Un corps qui change', color: 0xff8a8a },
  /** Ceux qui parlent aux esprits : balles fantômes et pouvoirs psychiques. */
  spectre: { id: 'spectre', name: 'Les Passe-murs', hint: 'Balles fantômes', color: 0xe6ecff },
  /** Foi du peuple actuel : ce qu'on lance revient. Ferveur et ondes. */
  rebond: { id: 'rebond', name: 'Le Bounce', hint: 'Ferveur et ondes', color: 0xe8c9a0 },
  /** Reliques à double tranchant : fortes, et jamais gratuites. */
  maudit: { id: 'maudit', name: 'Les Maudites', hint: 'Gros gain, vrai défaut', color: 0xd0506e },
};

/**
 * Familles d'une run : toujours celles-ci, puis d'autres tirées au sort. Un grand nombre les rend toutes présentes.
 * Les Maudites ne comptent pas : elles se glissent partout.
 */
export const ALWAYS: readonly FamilyId[] = ['forge'];
export const DRAWN_FAMILIES = 7;
