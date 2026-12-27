/** L'alphabet perdu, lettres et chiffres : chaque signe inconnu du joueur s'affiche comme un signe ancien. */
export const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Ordre d'affichage dans les archives : mélangé, pour qu'une place ne trahisse pas la lettre. */
export const SHUFFLED = 'Q7MZ0HTB4XKE9UAWC3RJ6YOLV1GSP5NID2F8';

/** Du plus utile au moins utile pour lire : l'ordre où l'on déchiffre plusieurs signes d'un coup. */
export const FREQUENT = 'EASINTRULODCMPVQFBGHJXYZKW1234567890';

/** Les signes occupent une plage privée d'Unicode, dessinée dans la police du jeu. */
const FIRST_GLYPH = 0xe000;
export const glyphOf = (sign: string): string => String.fromCharCode(FIRST_GLYPH + SIGNS.indexOf(sign));
export const GLYPH_CHARS = [...SIGNS].map(glyphOf).join('');

const baseOf = (ch: string): string => ch.normalize('NFD')[0].toUpperCase();

/** Écrit un texte ancien en ne laissant lisibles que les signes déjà déchiffrés. */
export function encode(text: string, known: string): string {
  return [...text].map((ch) => (SIGNS.includes(baseOf(ch)) && !known.includes(baseOf(ch)) ? glyphOf(baseOf(ch)) : ch)).join('');
}

/** Un signe que le joueur a déchiffré. */
export const isDeciphered = (ch: string, known: string): boolean => SIGNS.includes(baseOf(ch)) && known.includes(baseOf(ch));

/** Prix du prochain signe : presque rien au début, de plus en plus ensuite. */
export const signCost = (known: string): number => 1 + Math.floor(known.length / 3);

export interface Perk { at: number; desc: string }

/** Ce que la langue apporte aux runs suivantes. */
export const PERKS: readonly Perk[] = [
  { at: 4, desc: '1 relance gratuite' },
  { at: 7, desc: '1 défibrillateur de plus' },
  { at: 9, desc: '30 boulons au départ' },
  { at: 14, desc: '1 vie de plus' },
  { at: 17, desc: '1 défibrillateur de plus' },
  { at: 20, desc: '1 pouvoir au départ' },
  { at: 26, desc: '4 pouvoirs au choix' },
  { at: 36, desc: '1 relique au départ' },
];

export const hasPerk = (known: string, at: number): boolean => known.length >= at;
