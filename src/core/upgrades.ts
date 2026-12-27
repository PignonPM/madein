import { FAMILIES, type FamilyId } from './families';
import type { Rng } from './rng';
import { STYLE_AT } from './styles';
import { SYNERGIES, TIERS } from './synergies';

/** Plus une trouvaille est rare, plus elle change la partie. */
export type Rarity = 'commun' | 'rare' | 'epique' | 'mythe';

export interface RarityDef {
  name: string;
  color: number;
  weight: number;
  /** Gain de fréquence par point de chance. */
  luck: number;
  /** Prix au marché. */
  price: number;
}

export const RARITIES: Record<Rarity, RarityDef> = {
  commun: { name: 'Commun', color: 0xc4b09a, weight: 3, luck: 0, price: 25 },
  rare: { name: 'Rare', color: 0x6fb6ff, weight: 1.7, luck: 0.6, price: 45 },
  epique: { name: 'Épique', color: 0xd08bff, weight: 0.7, luck: 1.6, price: 65 },
  mythe: { name: 'Mythe', color: 0xffb03a, weight: 0.22, luck: 3, price: 95 },
};

/**
 * Pouvoir : ce que le casseur sait faire. Il s'apprend après un combat et monte de niveau.
 * Relique : un objet rare, unique, trouvé chez les élites, les boss et au marché.
 */
export type Kind = 'pouvoir' | 'relique';

export interface Upgrade {
  id: string;
  kind: Kind;
  /** Un nom ancien s'écrit dans l'alphabet perdu tant qu'il n'est pas déchiffré. */
  name: string;
  /** Invention ou croyance du peuple actuel : son nom se lit d'emblée. */
  folk: boolean;
  /**
   * Effet, en mots simples. Une accolade contient ce qui change avec le niveau :
   * {20} vaut 20, 40, 60... ; {2+1} vaut 2, 3, 4... ; {8/} vaut 8, 4, 2,7... ; {a|b|c} donne la liste.
   */
  desc: string;
  /** Précision affichée seulement dans l'explication dépliée. */
  more?: string;
  /** Ce que le peuple en dit. */
  lore: string;
  /** Une famille, ou deux pour un duo. */
  families: readonly FamilyId[];
  max: number;
  rarity: Rarity;
  /** Proposé seulement si l'un de ces effets est possédé : il ne servirait à rien seul. */
  needs?: readonly string[];
}

/** Pouvoir : nom clair, plusieurs niveaux. */
const power = (
  family: FamilyId, id: string, max: number, rarity: Rarity, name: string, desc: string, lore: string, o: { needs?: string[]; more?: string } = {},
): Upgrade => ({ id, kind: 'pouvoir', name, folk: true, desc, lore, families: [family], max, rarity, ...o });

/** Relique : objet ancien au nom chiffré, sauf s'il vient du peuple actuel. */
const relic = (
  family: FamilyId, id: string, rarity: Rarity, name: string, desc: string, lore: string, o: { needs?: string[]; more?: string; folk?: boolean } = {},
): Upgrade => ({ id, kind: 'relique', name, folk: false, desc, lore, families: [family], max: 1, rarity, ...o });

/** Duo : pouvoir unique, offert à ceux qui ont assez suivi deux familles. */
const duo = (a: FamilyId, b: FamilyId, id: string, name: string, desc: string, lore: string): Upgrade => ({
  id, kind: 'pouvoir', name, folk: true, desc, lore, families: [a, b], max: 1, rarity: 'epique',
});

/** Talisman : les pouvoirs d'une famille sortent plus souvent, et ses duos s'ouvrent plus vite. */
const talisman = (family: FamilyId, name: string, lore: string): Upgrade =>
  relic(family, `t-${family}`, 'rare', name, 'Les pouvoirs de cette famille sortent 3 fois plus.', lore, {
    folk: true, more: 'Elle vient aussi plus souvent sur la carte. Compte pour 2 niveaux de cette famille quand il faut débloquer un duo.',
  });

/** Relique maudite : un gros gain et un vrai défaut. Tout le peuple sait la nommer. */
const cursed = (id: string, name: string, desc: string, lore: string, o: { more?: string } = {}): Upgrade =>
  relic('maudit', `m-${id}`, 'epique', name, desc, lore, { folk: true, ...o });

const ARC = ['grillepain', 'television', 'antenne', 'psaume'];
const FIRE = ['jerrican', 'briquet', 'd-boulet'];
const BLAST = ['microondes'];
const SPORE = ['frigo', 'levain', 'bouture'];
const SHOT = ['agrafeuse', 'imprimante', 'salve', 'd-rivet'];
const RAD = ['montre', 'bapteme', 'geiger', 'd-noyau'];
const TIMERS = ['television', 'lavelinge', 'moquette', 'imprimante', 'reacteur', 'sablier', 'salve', 'briquet', 'geiger', 'gong', 'frappeur'];
const GHOST = ['drap', 'voix', 'planche', 'd-possession', 'd-minuit'];
const CRIT = ['yeux', 'm-borgne', 'd-synapse', 'd-extase', 'd-oeilvert'];

export const UPGRADES: readonly Upgrade[] = [
  // --- Saint Courant : la foudre ---
  power('courant', 'grillepain', 5, 'commun', 'Choc foudroyant', "Un choc de balle a {20} % de chance d'appeler la foudre.", 'Deux fentes, et un choc quand on y touche.'),
  power('courant', 'antenne', 5, 'commun', 'Renvoi foudroyant', 'Chaque renvoi appelle la foudre {2} fois.', 'Une tige de fer qui attire l\'orage.'),
  power('courant', 'television', 5, 'rare', 'Orage', 'La foudre tombe {3} fois toutes les 4 s.', 'Le ciel gronde quand on l\'appelle.'),
  power('courant', 'psaume', 5, 'rare', 'Psaume du Fil', 'La foudre tombe {3} fois à chaque série de 10.', 'Un chant pour appeler l\'éclair.'),
  relic('courant', 'multiprise', 'rare', 'Multiprise', 'La foudre touche 2 briques de plus.', 'Six prises sur une seule boîte.', { needs: ARC }),
  relic('courant', 'batterie', 'rare', 'Batterie', 'La foudre fait 4 dégâts de plus.', 'Une boîte lourde, prise dans un char. Elle pique.', { needs: ARC }),
  power('courant', 'dynamo', 3, 'commun', 'Écho du Fil', "Un éclair a {20} % de chance d'en appeler un autre.", 'Un éclair en réveille un autre.', { needs: ARC }),
  relic('courant', 'paratonnerre', 'rare', 'Paratonnerre', 'La foudre vise la brique la plus solide, et fait +2 dégâts.', 'Une longue pointe de fer qui attire l\'éclair.', { needs: ARC }),

  // --- Les Brûleurs : le feu et les explosions ---
  power('brasier', 'jerrican', 3, 'commun', 'Choc ardent', 'Un choc de balle a {30} % de chance de mettre le feu.', 'L\'eau qui brûle. Elle fait avancer les chars.'),
  power('brasier', 'microondes', 6, 'commun', 'Briques volatiles', "Une brique cassée a {12} % de chance de faire une explosion.", 'Allumer, puis courir se cacher.'),
  power('brasier', 'turbo', 4, 'commun', 'Balle furieuse', 'Balle : +{1} dégât, mais {10} % plus rapide.', 'Plus elle chauffe, plus elle file.'),
  power('brasier', 'peinture', 5, 'commun', 'Rage', 'Série de 8 : +{1} dégât par choc. Série de 16 : +{2}.', 'Les Brûleurs crient avant de foncer.'),
  relic('brasier', 'pneu', 'rare', 'Pneu', 'Le feu brûle 3 fois plus fort et se propage.', 'Il brûle longtemps, avec une fumée noire.', { needs: FIRE }),
  relic('brasier', 'moteur', 'rare', 'Moteur', 'Une explosion fait 6 dégâts de plus.', 'Le coeur d\'un char. Il gronde encore.', { needs: BLAST }),
  power('brasier', 'briquet', 5, 'commun', 'Départ de feu', '{2} briques prennent feu toutes les 5 s.', 'Une petite flamme qui tient dans la main.'),
  relic('brasier', 'extincteur', 'rare', 'Extincteur', 'Une brique en feu qui casse enflamme ses voisines.', 'Une bouteille rouge, vide depuis longtemps.', { needs: FIRE }),

  // --- La Souche : les spores et les balles en plus ---
  power('souche', 'frigo', 6, 'commun', 'Semailles', 'Une brique cassée a {12} % de chance de lâcher une spore.', 'Chaque brique cassée est un champ à semer.'),
  power('souche', 'moquette', 3, 'commun', 'Mousse', 'Un filet repousse toutes les {14/} s.', 'Une mousse épaisse qui repousse seule.', { more: 'Trois filets au maximum en même temps.' }),
  power('souche', 'lavelinge', 4, 'rare', 'Balle jumelle', 'Une de tes balles se dédouble toutes les {8/} s.', 'Une balle entre, deux balles sortent.'),
  power('souche', 'levain', 4, 'rare', 'Levain sacré', 'Une balle perdue renaît en {2} spores.', 'Une pâte vivante. Elle gonfle toute seule.'),
  relic('souche', 'brosse', 'rare', 'Brosse à dents', 'Une spore fait 4 dégâts de plus.', 'Une petite brosse, pour frotter les champignons.', { needs: SPORE }),
  relic('souche', 'plastique', 'epique', 'Boîte plastique', 'Tu lances une balle de plus.', 'Une boîte légère qui ne s\'abîme jamais.', { more: 'Elle est là au début du niveau et après chaque vie perdue.' }),
  power('souche', 'bouture', 5, 'commun', 'Semis', 'Chaque balle que tu lances part avec {2} spores.', 'Une poignée de graines avant de lancer.'),
  relic('souche', 'arrosoir', 'rare', 'Arrosoir', 'Une spore perdue sur 2 remonte.', 'Un long bec percé de petits trous.', { needs: SPORE }),

  // --- Les Copistes : les tirs ---
  power('atelier', 'agrafeuse', 6, 'commun', 'Renvoi tireur', 'Chaque renvoi lance {2} tirs.', 'Une petite pince qui crache du fer.'),
  power('atelier', 'enluminure', 5, 'commun', 'Tir doré', 'Un tir a {20} % de chance de faire le triple de dégâts.', 'Les Copistes gardent l\'or pour les beaux signes.', { needs: SHOT }),
  power('atelier', 'imprimante', 6, 'rare', 'Tir continu', 'La raquette tire toute seule : un tir toutes les {0.8/} s.', 'Une machine qui crache sans jamais s\'arrêter.'),
  relic('atelier', 'toner', 'rare', 'Toner', 'Un tir fait 4 dégâts de plus.', 'Une poudre noire qui tache tout.', { needs: SHOT }),
  relic('atelier', 'aspirateur', 'rare', 'Aspirateur', 'Un robot renvoie les balles que tu rates.', 'Une bête ronde qui ramasse tout par terre.'),
  relic('atelier', 'perceuse', 'epique', 'Perceuse', 'Balles et tirs traversent 2 briques cassées.', 'Elle tourne, et elle fait des trous.', { more: "Une balle qui casse une brique continue tout droit au lieu de rebondir. Compteur remis à neuf à chaque renvoi." }),
  power('atelier', 'salve', 5, 'rare', 'Salve', '{5} tirs partent ensemble toutes les 6 s.', 'Tous les moines tirent en même temps.'),
  relic('atelier', 'tampon', 'epique', 'Tampon', 'Chaque tir part en double.', 'Il laisse la même marque à chaque coup.', { needs: SHOT }),

  // --- Le Comptoir : les boulons ---
  power('comptoir', 'parcmetre', 4, 'commun', 'Briques payantes', '{12} % de briques de plus lâchent un boulon.', 'Certains murs cachent des boulons.'),
  power('comptoir', 'caisse', 5, 'commun', 'Gros boulons', 'Un boulon ramassé vaut {30} % de plus.', 'Un bon marchand compte toujours deux fois.'),
  power('comptoir', 'ticket', 3, 'commun', 'Bonne fortune', '{7} % de briques de plus lâchent un bonus.', 'On le gratte, et on espère gagner.'),
  power('comptoir', 'carte', 5, 'rare', 'Frappe de riche', '+{1} dégât par choc, pour chaque lot de 40 boulons.', 'Plus la bourse est lourde, plus on frappe fort.'),
  relic('comptoir', 'pointeuse', 'rare', 'Pointeuse', '+20 boulons après chaque combat.', 'On tape dessus, elle sonne et elle s\'ouvre.'),
  relic('comptoir', 'tirelire', 'rare', 'Tirelire', 'Après un combat, tes boulons rapportent 30 %.', 'Un cochon creux, avec une fente sur le dos.', { more: '40 boulons au maximum à chaque fois.' }),
  relic('comptoir', 'fidelite', 'rare', 'Carte fidélité', '1 relance gratuite après chaque combat.', 'Dix cases à remplir. La dernière est gratuite.', { more: 'Elle marche aussi au marché.' }),
  relic('comptoir', 'troc', 'rare', 'Poignée de main', 'Au marché, tout coûte 30 % de moins.', 'Un marché conclu ne se discute plus.', { folk: true }),

  // --- Clergé d'Atome : les doses et les bombes ---
  power('atome', 'montre', 5, 'commun', 'Choc irradiant', 'Un choc de balle pose {1} dose sur la brique.', 'La balle laisse une tache verte qui brille.'),
  power('atome', 'bapteme', 4, 'commun', 'Baptême tiède', 'Au début du niveau, chaque brique a {1} dose.', 'Le Clergé arrose tout d\'eau qui brille.'),
  power('atome', 'chat', 2, 'rare', 'Contagion', 'Une brique cassée passe {50} % de ses doses à ses voisines.', 'La lueur passe d\'une brique à l\'autre.', { needs: RAD }),
  power('atome', 'reacteur', 5, 'epique', 'Bombe du Clergé', 'Une bombe tombe sur une brique toutes les {14/} s.', 'L\'arme secrète du Clergé d\'Atome.'),
  relic('atome', 'urane', 'rare', "Verre d'urane", 'Une brique peut porter 5 doses de plus.', 'Un beau verre qui brille la nuit.', { needs: RAD }),
  relic('atome', 'iode', 'epique', 'Iode', 'Les bombes font 2 fois plus de dégâts.', 'Une petite pilule. Le Clergé en garde sur lui.', { needs: ['reacteur', 'fut'] }),
  relic('atome', 'fut', 'mythe', 'Fût jaune', 'Une brique pleine de doses saute comme une bombe.', 'Un tonneau jaune avec un trèfle noir. Danger.', { needs: RAD }),
  relic('atome', 'geiger', 'rare', 'Compteur Geiger', 'Pose 1 dose sur 3 briques toutes les 2 s.', 'Une boîte qui crépite près de ce qui brille.'),

  // --- La Forge : la balle et la raquette ---
  power('forge', 'boule', 4, 'commun', 'Boule lourde', 'Balle plus grosse. +{1} dégât par choc.', 'Un coeur de plomb dans une peau de cuir.'),
  power('forge', 'ressort', 6, 'commun', 'Coup de fouet', 'Le premier choc après un renvoi fait +{3} dégâts.', 'Tout est dans le poignet.'),
  power('forge', 'parechocs', 4, 'commun', 'Raquette large', 'Ta raquette est {15} % plus large.', 'Une longue pièce prise sur une bête de fer.'),
  power('forge', 'bord', 3, 'commun', 'Bord tranchant', 'Renvoi avec le bord : la balle traverse {2} briques.', 'Un bord aiguisé à la pierre.', { more: "Il faut qu'elle les casse pour les traverser. Le bord, c'est le dernier cinquième de la raquette, de chaque côté." }),
  power('forge', 'clous', 5, 'rare', 'Boule à clous', 'Un choc blesse aussi {1} voisine, à moitié.', 'Chaque enfant du village y plante un clou.', { more: 'La voisine subit la moitié des dégâts du choc.' }),
  power('forge', 'toupie', 5, 'rare', 'Ricochet', 'Par mur touché : +{1} dégât, perdu au renvoi.', 'Elle prend de la force sur chaque mur.', { more: 'Trois murs comptés au maximum entre deux renvois.' }),
  relic('forge', 'comete', 'mythe', 'Balle-comète', 'Les dégâts de tes balles sont doublés.', 'Une pierre tombée du ciel, bien polie.', { folk: true }),
  relic('forge', 'enclume', 'epique', 'Poing de fonte', '1 choc sur 8 fait 5 fois plus de dégâts.', 'Un poing énorme, coulé d\'un seul bloc.', { folk: true }),

  // --- Les Horlogers : le temps ---
  power('horloge', 'reveil', 3, 'commun', 'Chute lente', 'Près de ta raquette, la balle va {15} % moins vite.', 'Le temps ralentit quand on se concentre.'),
  power('horloge', 'sablier', 3, 'rare', 'Temps lent', 'Toutes les {22|13|10} s, tout va 2 fois moins vite, 4 s.', 'Du sable dans du verre. On regarde, et tout ralentit.', { more: 'Tes tirs, tes orages et ta raquette gardent leur vitesse.' }),
  power('horloge', 'chrono', 4, 'rare', 'Temps rapide', 'Série de 10 : minuteries {2+1} fois plus vives, 4 s.', 'Le coeur bat plus vite, et tout s\'accélère.', { more: 'Tes balles vont aussi 30 % plus vite.' }),
  relic('horloge', 'metronome', 'rare', 'Métronome', 'Tes minuteries vont 50 % plus vite.', 'Une tige qui bat toujours au même rythme.', { needs: TIMERS }),
  relic('horloge', 'agenda', 'rare', 'Agenda', 'La surchauffe commence 25 s plus tôt.', 'Un livre plein de petites cases à remplir.'),
  relic('horloge', 'coucou', 'mythe', 'Coucou', 'Une fois par niveau, ta dernière balle revient.', 'Un oiseau de bois qui sort quand ça sonne.'),
  power('horloge', 'avance', 5, 'commun', "Heure d'avance", 'Tes minuteries vont {15} % plus vite.', 'Les Horlogers sont toujours en avance.', { needs: TIMERS }),
  relic('horloge', 'minuteur', 'rare', 'Minuteur', 'Au début du niveau, toutes tes minuteries sonnent.', 'Un oeuf qui sonne quand on le tourne.', { needs: TIMERS }),

  // --- Mutations : le corps ---
  power('chair', 'yeux', 5, 'commun', 'Oeil en trop', 'Montre où la balle va tomber. {10} % de coups triples.', 'Un troisième oeil, au milieu du front.'),
  power('chair', 'bras', 2, 'rare', 'Bras de plus', '{1} petite raquette de plus, tenue plus haut.', 'Un bras a poussé. Il tient bien une raquette.'),
  power('chair', 'ventouse', 1, 'rare', 'Paume collante', 'La balle colle à la raquette. Lance-la quand tu veux.', 'Une main qui colle à tout ce qu\'elle touche.', { more: 'Relâche le doigt, clique ou appuie sur espace. Elle part seule après 2,5 s.' }),
  relic('chair', 'coeur', 'epique', 'Second coeur', '+1 vie et +1 défibrillateur, tout de suite.', 'L\'un s\'arrête, l\'autre prend la suite.', { folk: true }),
  power('chair', 'peau', 1, 'commun', 'Peau dure', 'Papier et moisissure ne te gênent plus : +3 boulons.', 'Une peau épaisse comme du cuir.'),

  power('chair', 'griffes', 5, 'rare', 'Griffes', 'Un coup triple blesse aussi {2} voisines, à moitié.', 'Elles poussent plus vite qu\'on ne les coupe.', { needs: CRIT }),
  relic('chair', 'estomac', 'epique', 'Second estomac', 'Un bonus attrapé compte double.', 'Toujours faim, même après la soupe.', { folk: true }),
  power('chair', 'colere', 4, 'rare', 'Coup de sang', 'Vie perdue : dégâts de tes balles doublés pendant {10} s.', 'Le coeur s\'emballe, et le bras aussi.'),

  // --- Les Passe-murs : les balles fantômes et les pouvoirs psychiques ---
  power('spectre', 'drap', 5, 'commun', 'Balle fantôme', 'Un renvoi a {15} % de chance de rendre ta balle fantôme.', 'On la voit à peine. Le mur ne la voit pas du tout.'),
  power('spectre', 'courbe', 3, 'commun', 'Balle courbe', 'La balle qui monte tourne vers ta raquette. Force {1}.', 'Tu tends la main, et la balle tourne.'),
  power('spectre', 'frappeur', 6, 'commun', 'Esprit frappeur', 'Un esprit frappe {2} briques toutes les 3 s.', 'La nuit, quelqu\'un tape dans les murs.'),
  power('spectre', 'voix', 3, 'rare', 'Voix des murs', 'Série de {20|15|10} : toutes tes balles deviennent fantômes.', 'Les briques murmurent quand on les casse.'),
  power('spectre', 'oeil', 3, 'epique', 'Oeil du dedans', "Fige le temps {2+0.5} s. Touche l'oeil, ou clic droit.", 'Tu fermes les yeux, et tout s\'arrête.', { more: "L'oeil est en bas à droite. Avec un clavier : touche E. Il se recharge en 16 s. Tes tirs et ta raquette bougent encore." }),
  relic('spectre', 'voile', 'rare', 'Voile blanc', 'Une balle fantôme fait 2 fois plus de dégâts.', 'Un drap troué à la place des yeux.', { folk: true, needs: GHOST }),
  relic('spectre', 'planche', 'epique', 'Planche à lettres', 'Tes balles sont fantômes à chaque lancer.', 'On pose le doigt dessus, et il bouge tout seul.', { more: 'Au début du niveau et après chaque vie perdue.' }),
  relic('spectre', 'esprit', 'mythe', 'Crâne bavard', '1 balle perdue sur 3 remonte toute seule.', 'Il crie "Non !" quand une balle tombe.', { folk: true }),

  // --- Le Bounce : la foi du peuple actuel ---
  power('rebond', 'litanie', 5, 'commun', 'Litanie', 'Ta ferveur peut monter {5} points plus haut.', '"Elle part, elle revient." On le chante en jouant.', { more: 'Ferveur : chaque renvoi en donne 1, et chaque point ajoute 10 % de dégâts à tes balles.' }),
  power('rebond', 'tambour', 5, 'commun', 'Tambour de peau', 'Un renvoi au centre de la raquette frappe {3} briques.', 'On le frappe avant chaque lancer.', { more: "Une onde les touche, où qu'elles soient." }),
  power('rebond', 'offrande', 5, 'commun', 'Offrande', 'Un bonus attrapé envoie une onde sur {6} briques.', 'Tout ce qui tombe du mur est un cadeau.'),
  power('rebond', 'procession', 3, 'rare', 'Procession', 'Tous les {12|9|6} renvois, ta balle se dédouble.', 'Tout le village suit la balle en marchant.'),
  relic('rebond', 'encensoir', 'rare', 'Encensoir', 'Ta ferveur monte 2 fois plus vite.', 'Il brûle des herbes, et la fumée monte.', { folk: true }),
  relic('rebond', 'gong', 'rare', "Gong de l'aube", 'Toutes les 8 s, une onde frappe 8 briques.', 'Il sonne au lever du soleil.', { folk: true }),
  relic('rebond', 'dent', 'epique', 'Dent du Fondateur', "Perdre une vie n'efface que la moitié de ta ferveur.", 'Il l\'a perdue en jouant. On la garde ici.', { folk: true }),
  relic('rebond', 'prophete', 'mythe', 'Bras du Prophète', 'À 10 de ferveur, chaque renvoi frappe 6 briques.', 'Un bras de bois qui tient une raquette.', { folk: true, more: 'Une onde part à chaque renvoi, tant que ta ferveur reste à 10 ou plus.' }),

  // --- Les Maudites : un gros gain, un vrai défaut ---
  cursed('sang', 'Pacte de sang', 'Balle : +3 dégâts par choc. Tu perds 1 vie tout de suite.', 'Un contrat signé avec du sang.', { more: 'Elle ne prend jamais ta dernière vie.' }),
  cursed('verre', 'Balle de verre', 'Dégâts des balles doublés. Raquette 30 % plus étroite.', 'Très belle, et très fragile.'),
  cursed('soif', "Soif de l'or", 'Tes boulons valent le double. Le marché ne soigne plus.', 'Plus on en a, plus on en veut.'),
  cursed('fievre', 'Fièvre rouge', 'Surchauffe dès le début. Balles 15 % plus rapides.', 'Elle donne chaud, et elle rend pressé.'),
  cursed('jumeau', 'Jumeau jaloux', 'Tu lances 2 balles de plus. Tu n\'as plus aucun filet.', 'Il te ressemble, et il veut ta place.'),
  cursed('borgne', 'Oeil crevé', '+25 % de coups triples. Les briques ne lâchent plus de bonus.', 'Il voit les points faibles, et rien d\'autre.', { more: 'Les coffres en donnent encore.' }),
  cursed('cloche', 'Cloche fêlée', 'Tes minuteries vont 2 fois plus vite. Les machines aussi.', 'Elle sonne faux, et réveille tout le monde.'),
  cursed('dent', 'Dent de cendre', '1 brique cassée sur 4 explose. Perdre une balle coûte 3 boulons.', 'Une dent noire, encore brûlante.'),
  cursed('rouille', 'Coeur de rouille', '+2 défibrillateurs. Tu ne peux plus dépasser 2 vies.', 'Un coeur de métal. Il bat une fois sur deux.'),

  talisman('courant', 'Idole du Fil', 'Une poupée en fil de cuivre.'),
  talisman('brasier', 'Crâne de route', 'Il est accroché devant le char de tête.'),
  talisman('souche', 'Bouture sainte', 'Une jeune pousse bénie par Mère Moisie.'),
  talisman('atelier', 'Sceau des moines', 'La marque officielle des Copistes.'),
  talisman('comptoir', 'Pacte marchand', 'Un contrat. Lis bien les petites lignes.'),
  talisman('atome', 'Os de saint', 'Un os vert qui éclaire la nuit.'),
  talisman('forge', "Marteau d'aïeul", 'Il sert depuis dix générations.'),
  talisman('horloge', 'Cadran muet', 'Ses aiguilles ne bougent plus depuis longtemps.'),
  talisman('chair', 'Totem de peau', 'Un visage cousu dans plusieurs peaux.'),
  talisman('spectre', 'Bougie froide', 'Elle brûle sans chauffer.'),
  talisman('rebond', 'Chapelet de billes', 'Cent billes sur un fil. Une par prière.'),

  duo('courant', 'brasier', 'd-circuit', 'Court-circuit', 'La foudre sur une brique en feu fait une explosion.', 'Un éclair, une flamme, et tout saute.'),
  duo('courant', 'souche', 'd-nerfs', 'Spores vives', "Une spore a 30 % de chance d'appeler la foudre.", 'Des graines qui attirent les éclairs.'),
  duo('courant', 'atelier', 'd-agrafes', 'Tirs foudroyants', "Un tir a 25 % de chance d'appeler la foudre.", 'Le fer attire la foudre.'),
  duo('courant', 'comptoir', 'd-compteur', 'Dîme du Fil', 'La foudre rapporte parfois un boulon.', 'L\'éclair laisse parfois une pièce.'),
  duo('courant', 'atome', 'd-pile', 'Deux dieux', 'La foudre pose 1 dose sur ce qu\'elle touche.', 'Saint Courant et l\'Atome, pour une fois d\'accord.'),
  duo('brasier', 'souche', 'd-napalm', 'Spores ardentes', 'Les spores mettent le feu.', 'Des graines qui prennent feu en volant.'),
  duo('brasier', 'atelier', 'd-toner', 'Tirs ardents', 'Un tir a 35 % de chance de mettre le feu.', 'Des agrafes chauffées au rouge.'),
  duo('brasier', 'comptoir', 'd-assurance', 'Terre brûlée', 'Une brique soufflée rapporte parfois un boulon.', 'On fouille les cendres, on y trouve des boulons.'),
  duo('brasier', 'atome', 'd-fusion', 'Fusion', 'Une explosion pose 2 doses autour.', 'Une explosion qui laisse tout briller.'),
  duo('souche', 'atelier', 'd-copie', 'Tirs fertiles', 'Une brique cassée par un tir lâche parfois une spore.', 'Des agrafes avec une graine au bout.'),
  duo('souche', 'comptoir', 'd-compost', 'Compost', 'Une spore perdue rapporte 1 boulon.', 'Rien ne se perd, tout se vend.'),
  duo('souche', 'atome', 'd-mutation', 'Spores luisantes', 'Une spore pose 1 dose.', 'Des graines qui brillent dans le noir.'),
  duo('atelier', 'comptoir', 'd-heures', 'Tirs payants', 'Une brique cassée par un tir rapporte parfois un boulon.', 'Chaque tir réussi est payé.'),
  duo('atelier', 'atome', 'd-uranium', 'Tirs irradiants', 'Un tir pose 1 dose.', 'Des agrafes trempées dans l\'eau qui brille.'),
  duo('comptoir', 'atome', 'd-dechets', 'Déchets précieux', 'Une brique irradiée lâche plus de boulons.', 'Le Clergé achète tout ce qui brille.'),
  duo('forge', 'brasier', 'd-boulet', 'Boulet rouge', 'Tes chocs ont 33 % de chance de plus de mettre le feu.', 'Une balle qui sort tout juste du four.'),
  duo('forge', 'atome', 'd-noyau', 'Noyau', 'Un choc de balle pose 1 dose de plus.', 'À ne pas garder dans sa poche.'),
  duo('forge', 'atelier', 'd-rivet', 'Rivetage', 'Chaque mur touché par une balle lance un tir.', 'Chaque mur touché renvoie une agrafe.'),
  duo('forge', 'comptoir', 'd-doree', 'Balle dorée', 'Un choc a 6 % de chance de rapporter 1 boulon.', 'Une balle en or tape aussi fort qu\'une autre.'),
  duo('horloge', 'atome', 'd-demivie', 'Demi-vie', "Une brique irradiée s'use seule toutes les 1,2 s.", 'Ce qui brille finit par s\'user.'),
  duo('horloge', 'comptoir', 'd-prime', 'Prime de vitesse', 'Niveau fini en 45 s : +25 boulons.', 'Finir vite, c\'est gagner plus.'),
  duo('horloge', 'chair', 'd-transe', 'Transe', 'Un bonus attrapé fige le temps 1 s.', 'Une bonne surprise, et le temps s\'arrête.'),
  duo('chair', 'souche', 'd-symbiote', 'Symbiote', 'Une spore renvoyée par ta raquette se dédouble.', 'Un champignon vit sur ta raquette.'),
  duo('rebond', 'forge', 'd-serment', 'Serment du fer', 'Un renvoi avec le bord donne 2 points de ferveur de plus.', 'Un serment fait la main sur la raquette.'),
  duo('rebond', 'courant', 'd-sermon', 'Sermon foudroyant', "Une onde a 30 % de chance d'appeler la foudre par brique.", 'Le tambour appelle, la foudre répond.'),
  duo('rebond', 'souche', 'd-moisson', 'Fête des moissons', 'Une brique cassée par une onde lâche une spore.', 'On danse, et les graines tombent.'),
  duo('chair', 'courant', 'd-synapse', 'Synapse', '+10 % de coups triples. Ils appellent la foudre.', 'Une idée, puis un éclair.'),

  // Duos nés du coup de raquette, du ralenti et de la ferveur.
  duo('courant', 'forge', 'd-marteau', 'Marteau-foudre', 'Un coup réussi appelle la foudre 5 fois.', 'Un grand coup, et le ciel répond.'),
  duo('courant', 'horloge', 'd-eclipse', 'Orage figé', 'Quand le temps ralentit, la foudre tombe 3 fois par seconde.', 'Le temps s\'arrête, pas la foudre.'),
  duo('brasier', 'horloge', 'd-meche', 'Mèche lente', 'Le feu brûle 3 fois plus longtemps.', 'Une petite flamme qui prend son temps.'),
  duo('brasier', 'chair', 'd-sangchaud', 'Sang chaud', 'Un coup triple fait une explosion.', 'Les Brûleurs ont les mains chaudes.'),
  duo('brasier', 'rebond', 'd-cierge', 'Cierge', 'Avec 5 de ferveur ou plus, tes chocs mettent toujours le feu.', 'On l\'allume avant de lancer la balle.'),
  duo('souche', 'forge', 'd-racine', 'Manche vivant', 'Un coup réussi lâche 3 spores.', 'Le manche a pris racine, et il fleurit.'),
  duo('souche', 'horloge', 'd-saison', 'Belle saison', 'Toutes les 8 s, chaque spore se dédouble.', 'Quand il fait doux, tout pousse deux fois.'),
  duo('atelier', 'horloge', 'd-rafale', 'Tirs suspendus', 'Quand le temps ralentit, ta raquette tire 8 fois par seconde.', 'Les moines tirent, et le temps attend.'),
  duo('atelier', 'chair', 'd-tourelle', 'Doigts de fer', 'Un coup triple lance 3 tirs.', 'Des agrafes poussent au bout des doigts.'),
  duo('atelier', 'rebond', 'd-sceau', 'Tirs bénis', 'Chaque onde lance aussi 4 tirs.', 'On bénit les agrafes avant de tirer.'),
  duo('comptoir', 'chair', 'd-mainriche', 'Mains avides', 'Les boulons et les bonus volent vers ta raquette.', 'Des mains qui attirent tout ce qui brille.'),
  duo('comptoir', 'rebond', 'd-quete', 'Quête', 'Un boulon ramassé envoie une onde sur 2 briques.', 'On fait passer le bol, et chacun donne.'),
  duo('atome', 'chair', 'd-oeilvert', 'Oeil vert', 'Un choc sur une brique qui a 3 doses ou plus est un coup triple.', 'Un oeil qui voit briller les briques.'),
  duo('atome', 'rebond', 'd-eauverte', 'Eau bénite', 'Une onde pose 2 doses.', 'Le prêtre jette l\'eau qui brille sur le mur.'),
  duo('forge', 'horloge', 'd-elan', 'Coup suspendu', 'Un coup réussi ralentit tout pendant 1,5 s.', 'La balle part, et tout le monde retient son souffle.'),
  duo('forge', 'chair', 'd-deuxmains', 'Deux mains', 'Un coup réussi dédouble ta balle.', 'Une main frappe, l\'autre aussi.'),
  duo('horloge', 'rebond', 'd-heure', 'Heure sainte', 'Ta ferveur monte toute seule, de 1 toutes les 3 s.', 'La cloche sonne, et tout le village chante.'),
  duo('chair', 'rebond', 'd-extase', 'Extase', 'Chaque point de ferveur donne 3 % de coups triples.', 'Certains voient double quand ils prient.'),

  // Duos des Passe-murs.
  duo('courant', 'spectre', 'd-revenant', 'Fil des esprits', 'Une balle fantôme appelle la foudre 2 fois sur 5.', 'Les lampes s\'allument quand un esprit passe.'),
  duo('brasier', 'spectre', 'd-follet', 'Feu follet', 'Une balle fantôme met le feu à tout ce qu\'elle traverse.', 'Une flamme bleue qui danse sans rien toucher.'),
  duo('souche', 'spectre', 'd-brume', 'Brume vivante', 'Une balle fantôme lâche une spore toutes les 3 briques.', 'Le brouillard laisse des graines derrière lui.'),
  duo('atelier', 'spectre', 'd-ecriture', 'Main invisible', 'Quand ta balle devient fantôme, elle lance 6 tirs.', 'La plume bouge toute seule sur la page.'),
  duo('comptoir', 'spectre', 'd-obole', 'Obole', 'Une brique traversée a 12 % de chance de donner 1 boulon.', 'Même les esprits paient leur passage.'),
  duo('atome', 'spectre', 'd-rayon', 'Rayon invisible', 'Une balle fantôme pose 1 dose sur ce qu\'elle traverse.', 'On ne le voit pas, mais la boîte crépite.'),
  duo('forge', 'spectre', 'd-hantee', 'Raquette hantée', 'Une balle fantôme garde la force du coup réussi.', 'Elle frappe même quand on la pose.'),
  duo('horloge', 'spectre', 'd-minuit', 'Minuit', 'Quand le temps ralentit, un renvoi rend ta balle fantôme.', 'À minuit, les portes s\'ouvrent seules.'),
  duo('chair', 'spectre', 'd-possession', 'Possession', 'Un coup triple rend ta balle fantôme.', 'Quelqu\'un d\'autre bouge ton bras.'),
  duo('rebond', 'spectre', 'd-veillee', 'Veillée', 'Quand ta balle devient fantôme : +2 points de ferveur.', 'On chante toute la nuit pour ceux qui partent.'),
];

const BY_ID = new Map(UPGRADES.map((u) => [u.id, u]));
export const upgradeById = (id: string): Upgrade => BY_ID.get(id)!;
export const isDuo = (u: Upgrade): boolean => u.families.length === 2;

// --- Textes -----------------------------------------------------------------

const show = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');

/** Valeur d'une accolade à un niveau donné. */
function valueAt(token: string, level: number): string {
  if (token.includes('|')) return token.split('|')[level - 1];
  if (token.endsWith('/')) return show(Number(token.slice(0, -1)) / level);
  const [base, step] = token.split('+').map(Number);
  return show(step === undefined ? base * level : base + step * (level - 1));
}

/**
 * Effet d'un pouvoir au niveau visé. Quand on monte de niveau, chaque nombre montre
 * l'ancienne et la nouvelle valeur. Les passages chiffrés sont signalés, pour les colorer.
 */
export function describe(u: { desc: string }, from: number, to: number): { text: string; marks: [start: number, length: number][] } {
  const marks: [number, number][] = [];
  let text = '';
  u.desc.split(/[{}]/).forEach((part, i) => {
    if (i % 2 === 0) {
      text += part;
      return;
    }
    const next = valueAt(part, to);
    const shown = from > 0 && from !== to ? `${valueAt(part, from)}>${next}` : next;
    marks.push([text.length, shown.length]);
    text += shown;
  });
  return { text, marks };
}

/** Toutes les valeurs d'un pouvoir, niveau par niveau. */
export const levelsOf = (u: Upgrade): string[] =>
  Array.from({ length: u.max }, (_, i) => [...u.desc.matchAll(/\{(.+?)\}( %| s\b)?/g)].map((m) => valueAt(m[1], i + 1) + (m[2] ?? '')).join(' et '));

/** Mots du jeu, expliqués quand on déplie une carte. */
export const GLOSSARY: readonly { word: string; find: RegExp; text: string }[] = [
  { word: 'Coup réussi', find: /coup réussi/i, text: 'Donne un coup de raquette juste quand la balle arrive : clic, espace, ou petit geste du doigt vers le haut. La balle part plus vite et frappe 2 fois plus fort.' },
  { word: 'Choc par derrière', find: /par derrière/i, text: 'Une brique frappée par le dessus subit 50 % de dégâts en plus. Fais passer ta balle derrière le mur !' },
  { word: 'Ralenti', find: /temps ralentit/i, text: 'Tout va moins vite, sauf tes tirs, tes minuteries et ta raquette. Le temps figé compte aussi.' },
  { word: 'Balle fantôme', find: /fantômes?|traversée/i, text: 'Elle traverse les briques et les blesse toutes, à l\'aller comme au retour. Elle redevient normale sur ta raquette.' },
  { word: 'Dose', find: /doses?\b|irradi/i, text: 'La brique luit en vert. Chaque dose ajoute 1 dégât à tout ce qui la touche. Maximum : 5.' },
  { word: 'Foudre', find: /foudre|foudroy/i, text: 'Un éclair frappe une brique au hasard : 2 dégâts.' },
  { word: 'Ferveur', find: /ferveur/i, text: 'Chaque renvoi en donne 1, jusqu\'à 10. Chaque point ajoute 10 % de dégâts à tes balles. Perdre une vie la remet à 0.' },
  { word: 'Onde', find: /\bondes?\b|renvoi (au centre|frappe)|chaque renvoi frappe/i, text: 'Un coup sourd qui touche des briques au hasard : la moitié des dégâts d\'un choc de balle.' },
  { word: 'Feu', find: /\bfeu\b/i, text: 'La brique en feu perd 1 point toutes les 0,4 s, 6 fois.' },
  { word: 'Explosion', find: /explosion|soufflée/i, text: 'Elle blesse les 8 briques autour.' },
  { word: 'Bombe', find: /bombe/i, text: 'Elle blesse toutes les briques à 2 cases, même très solides.' },
  { word: 'Spore', find: /spore/i, text: 'Une petite balle rose qui casse des briques : 1 dégât. La perdre ne coûte rien.' },
  { word: 'Tir', find: /\btirs?\b|tire\b/i, text: 'Une agrafe part de la raquette vers le haut : 1 dégât.' },
  { word: 'Coup triple', find: /coups triples/i, text: 'Ce choc fait 3 fois plus de dégâts.' },
  { word: 'Série', find: /série/i, text: 'Briques cassées à la suite. Chaque tranche de 10 ajoute 10 % de dégâts à tes balles, 100 % au plus. Une balle revenue sans rien toucher en fait perdre la moitié, sauf sur un coup réussi.' },
  { word: 'Filet', find: /filet/i, text: 'La ligne rose sous la raquette. Elle sauve une balle, puis disparaît.' },
  { word: 'Surchauffe', find: /surchauffe/i, text: 'Après 60 s de niveau : +1 dégât à tes chocs, puis encore +1 toutes les 12 s.' },
  { word: 'Minuterie', find: /minuterie/i, text: "Tout ce qui se déclenche \"toutes les X s\" : orages, tirs, mousse, bombes." },
  { word: 'Machines', find: /machines/i, text: 'Tout ce qui agit contre toi : imprimantes, boîtes qui réparent, champignons, bêtes et boss.' },
  { word: 'Bonus', find: /\bbonus\b/i, text: "Une caisse dorée qui tombe d'une brique. Son effet dure tout le niveau." },
  { word: 'Renvoi', find: /renvoi/i, text: 'La balle qui rebondit sur ta raquette.' },
  { word: 'Défibrillateur', find: /défibrillateur/i, text: 'Il relance un niveau perdu, avec 3 vies au plus.' },
  { word: 'Dégât', find: /dégâts?/i, text: 'Une brique a une solidité, de 1 à plusieurs dizaines. 1 dégât lui retire 1 point.' },
];

/** Ce qui gêne le joueur, expliqué dans l'aide. */
export const DANGERS: readonly { word: string; text: string }[] = [
  { word: 'Bourrage', text: "L'imprimante crache du papier rouge. S'il touche ta raquette, elle rétrécit 4 s." },
  { word: 'Moisissure', text: 'La Reine des Serres la fait pleuvoir. Même effet que le papier.' },
  { word: 'Rayon', text: 'Un trait rouge clignote, puis le rayon tombe. Il rétrécit ta raquette et prend 5 boulons. Un filet le bloque.' },
  { word: 'Boîte qui répare', text: 'La boîte aux lumières vertes répare les briques autour.' },
  { word: 'Champignon', text: 'Il fait pousser de petites briques à côté de lui.' },
  { word: 'Chenille', text: 'Elle avance de case en case, tant que la place est libre.' },
  { word: 'Tortue', text: "Elle se ferme par moments. Fermée, rien ne la blesse : attends qu'elle s'ouvre." },
  { word: 'Cafard', text: 'Il file ailleurs quand une balle approche, 4 fois au plus.' },
  { word: 'Aimant', text: 'Il courbe la route des balles qui passent près de lui.' },
  { word: 'Portail', text: 'Un cercle bleu. La balle y entre, et ressort par un autre cercle.' },
  { word: 'Ressort', text: 'Une bosse ronde. Elle renvoie la balle ailleurs, et son prochain choc frappe plus fort.' },
  { word: 'Grille et cadenas', text: 'Casse tous les cadenas jaunes : les grilles s\'ouvrent.' },
  { word: 'Tapis roulant', text: 'Certaines rangées de briques avancent toutes seules.' },
  { word: 'Générateur', text: 'Les briques bleues autour de lui ne prennent que la moitié des dégâts.' },
  { word: 'Coeur protégé', text: "Barre du boss bleue : casse ses poches ou ses générateurs. D'ici là, son coeur prend 3 fois moins de dégâts." },
];

export const termsOf = (u: Upgrade) => GLOSSARY.filter((g) => g.find.test(u.desc));

// --- Tirage -----------------------------------------------------------------

export type Owned = Record<string, number>;

/** Rang dans une famille : la somme de ses niveaux, duos exclus. Un talisman compte double. */
export function familyRank(owned: Owned, family: FamilyId): number {
  return Object.entries(owned).reduce((sum, [id, n]) => {
    const u = upgradeById(id);
    return sum + (!isDuo(u) && u.families[0] === family ? (id.startsWith('t-') ? 2 * n : n) : 0);
  }, 0);
}

export const DUO_RANK = 2;

// --- Synergies --------------------------------------------------------------

/** Objets d'une famille, duos exclus. */
export const itemsOf = (family: FamilyId): Upgrade[] => UPGRADES.filter((u) => !isDuo(u) && u.families[0] === family);

/** Objets différents possédés dans une famille : c'est ce que comptent les synergies. */
export const familyCount = (owned: Owned, family: FamilyId): number => itemsOf(family).filter((u) => owned[u.id]).length;

/** Force de la façon de jouer d'une famille : 0 tant qu'elle n'est pas apprise, puis 1 à 5. */
export const styleLevel = (owned: Owned, family: FamilyId): number =>
  (familyCount(owned, family) >= STYLE_AT ? 1 + familyTier(owned, family) : 0);

/** Façon de jouer apprise entre deux états, s'il y en a une. */
export const newStyles = (before: Owned, after: Owned): FamilyId[] =>
  (Object.keys(FAMILIES) as FamilyId[]).filter((f) => styleLevel(after, f) > 0 && styleLevel(before, f) === 0);

/** Paliers atteints, de 0 à 4. */
export const familyTier = (owned: Owned, family: FamilyId): number => TIERS.filter((n) => familyCount(owned, family) >= n).length;

/** Paliers franchis entre deux états, pour les fêter. */
export const newTiers = (before: Owned, after: Owned): { family: FamilyId; tier: number }[] =>
  (Object.keys(FAMILIES) as FamilyId[]).flatMap((family) => {
    const tier = familyTier(after, family);
    return tier > familyTier(before, family) ? [{ family, tier }] : [];
  });

/** Tout ce qui se fête : façons de jouer apprises (palier 0), puis paliers franchis. */
export const newSteps = (before: Owned, after: Owned): { family: FamilyId; tier: number }[] =>
  [...newStyles(before, after).map((family) => ({ family, tier: 0 })), ...newTiers(before, after)];

/** Un effet peut-il être proposé ? "like" : pouvoirs que la raquette et la balle de départ imitent. */
export function isAvailable(u: Upgrade, owned: Owned, like: readonly string[] = []): boolean {
  if ((owned[u.id] ?? 0) >= u.max) return false;
  if (isDuo(u)) return u.families.every((x) => familyRank(owned, x) >= DUO_RANK);
  return !u.needs || u.needs.some((id) => owned[id] || like.includes(id));
}

/** Un duo disponible sort souvent : c'est la récompense d'avoir suivi deux familles. */
const DUO_WEIGHT = 20;

/** Fréquence : la rareté, la chance du lieu, et les familles déjà engagées. */
function weightOf(u: Upgrade, owned: Owned, luck: number): number {
  if (isDuo(u)) return DUO_WEIGHT;
  const r = RARITIES[u.rarity];
  const pull = owned[`t-${u.families[0]}`] ? 3 : 1;
  // Plus une famille avance, plus elle attire les pièces qui lui manquent.
  const n = familyCount(owned, u.families[0]);
  const rush = owned[u.id] || n < 4 ? 1 : n < 6 ? 2.5 : 5;
  // Les maudites restent des surprises tant qu'on n'y a pas goûté.
  const shy = u.families[0] === 'maudit' ? 0.35 : 1;
  // Un pouvoir déjà pris revient plus souvent : on le fait monter plutôt que d'en empiler d'autres.
  const again = owned[u.id] ? 1.7 : 1;
  return shy * again * r.weight * (1 + r.luck * luck) * (1 + 0.5 * Math.min(5, familyRank(owned, u.families[0]))) * pull * rush;
}

export interface DrawOptions {
  count?: number;
  luck?: number;
  fits?: (u: Upgrade) => boolean;
  like?: readonly string[];
}

/** Tire des effets différents d'une même sorte. */
export function drawOffers(owned: Owned, kind: Kind, rng: Rng, { count = 3, luck = 0, fits = () => true, like = [] }: DrawOptions = {}): string[] {
  let pool = UPGRADES.filter((u) => u.kind === kind && isAvailable(u, owned, like) && fits(u));
  const out: string[] = [];
  const add = (from: Upgrade[]) => {
    const u = rng.weighted(from, (x) => weightOf(x, owned, luck));
    out.push(u.id);
    // Un seul duo par tirage.
    pool = pool.filter((x) => x !== u && !(isDuo(u) && isDuo(x)));
  };
  while (out.length < count && pool.length > 0) {
    // La dernière carte garantit le choix entre une nouveauté et une montée de niveau.
    const missing = pool.filter((u) => out.every((id) => !owned[id] === !!owned[u.id]));
    add(kind === 'pouvoir' && out.length === count - 1 && missing.length > 0 ? missing : pool);
  }
  return out;
}

export const familyName = (u: Upgrade): string => u.families.map((f) => FAMILIES[f].name).join(' + ');

// --- Effets chiffrés --------------------------------------------------------

/** Ce que donnent les pouvoirs et les reliques, chacun de son côté. */
function baseStats(owned: Owned) {
  const n = (id: string) => owned[id] ?? 0;
  const has = (id: string) => n(id) > 0;
  /** La famille maudite au complet garde ses gains sans ses défauts. */
  const cursedBy = (id: string) => has(id) && familyTier(owned, 'maudit') < TIERS.length;
  return {
    paddleW: Math.round(52 * (1 + 0.15 * n('parechocs')) * (cursedBy('m-verre') ? 0.7 : 1)),
    /** Vitesse maximale de la raquette, en pixels par seconde. */
    paddleSpeed: Infinity,
    /** Filets offerts en plus au début de chaque niveau. */
    shields: 0,
    damage: 1 + n('turbo') + n('boule') + 3 * n('m-sang'),
    damageScale: (has('comete') ? 2 : 1) * (has('m-verre') ? 2 : 1),
    /** Facteur sur tous les dégâts, quelle que soit leur source. */
    might: 1,
    comboDamage: n('peinture'),
    speed: 1 + 0.1 * n('turbo') + (cursedBy('m-fievre') ? 0.15 : 0),
    ballR: 3 + n('boule'),
    charge: 3 * n('ressort'),
    edgePierce: 2 * n('bord'),
    spikes: n('clous'),
    wallDamage: n('toupie'),
    critChance: 0.1 * n('yeux') + (has('d-synapse') ? 0.1 : 0) + 0.25 * n('m-borgne'),
    critPower: 3,
    anvil: has('enclume'),
    serveBalls: 1 + n('plastique') + 2 * n('m-jumeau'),
    pierce: 2 * n('perceuse'),
    dropChance: 0.13 + 0.07 * n('ticket'),
    noDrops: cursedBy('m-borgne'),
    noShield: cursedBy('m-jumeau'),
    ballTax: cursedBy('m-dent') ? 3 : 0,
    machineRate: cursedBy('m-cloche') ? 2 : 1,

    arcChance: 0.2 * n('grillepain'),
    arcJumps: 1 + 2 * n('multiprise'),
    arcDamage: 2 + 4 * n('batterie') + 2 * n('paratonnerre'),
    arcEcho: 0.2 * n('dynamo'),
    arcAim: has('paratonnerre'),
    /** Éclairs appelés à coup sûr par chaque choc. */
    hitArcs: 0,
    storm: 3 * n('television'),
    paddleArcs: 2 * n('antenne'),

    igniteChance: 0.3 * n('jerrican') + (has('d-boulet') ? 0.33 : 0),
    burnDamage: 1 + 2 * n('pneu'),
    spreadChance: 0.25 * n('pneu'),
    burnBlast: false,
    burnPass: has('extincteur'),
    kindle: 2 * n('briquet'),
    blastChance: 0.12 * n('microondes') + 0.25 * n('m-dent'),
    blastDamage: 6 * n('moteur'),
    blastScale: 1,

    sporeChance: 0.12 * n('frigo'),
    sporeDamage: 1 + 4 * n('brosse'),
    sporeBack: 0.5 * n('arrosoir'),
    sowing: 2 * n('bouture'),
    mitosis: n('lavelinge'),
    moss: n('moquette'),

    staples: 2 * n('agrafeuse'),
    printer: n('imprimante'),
    shotDamage: 1 + 4 * n('toner'),
    shotPierce: 0,
    volley: 5 * n('salve'),
    twinShot: has('tampon'),
    robots: n('aspirateur'),

    coinChance: 0.3 + 0.12 * n('parcmetre'),
    coinValue: (1 + 0.3 * n('caisse')) * (has('m-soif') ? 2 : 1),
    /** Dégâts par lot de 40 boulons, puis par lot de 10. */
    richDamage: n('carte'),
    goldDamage: 0,

    radOnHit: n('montre') + n('d-noyau'),
    baptism: n('bapteme'),
    maxDose: 5 + 5 * n('urane'),
    dosePower: 1,
    geiger: 3 * n('geiger'),
    nukeChance: 0,
    contamination: 0.5 * n('chat'),
    reactor: n('reacteur'),
    critical: has('fut'),
    nuke: 1 + n('iode'),

    nearSlow: 0.15 * n('reveil'),
    clockRate: 1 + 0.5 * n('metronome') + 0.15 * n('avance') + n('m-cloche'),
    earlyBell: has('minuteur'),
    earlyHeat: 25 * n('agenda') + 80 * n('m-fievre'),
    heatRate: 1,
    hourglass: n('sablier'),
    chrono: n('chrono'),
    rewinds: n('coucou'),

    sight: has('yeux'),
    curve: 0.7 * n('courbe'),
    arms: n('bras'),
    sticky: has('ventouse'),
    eye: n('oeil'),
    mind: has('esprit') ? 1 / 3 : 0,
    thickSkin: has('peau'),

    critSpikes: 2 * n('griffes'),
    doubleBonus: has('estomac'),
    /** Durée de la colère après une vie perdue, en secondes. */
    fury: 10 * n('colere'),
    /** Vitesse à laquelle la raquette grandit avec ce qu'elle attrape. */
    appetite: 1,

    ghostChance: 0.15 * n('drap'),
    ghostPower: 1 * (has('voile') ? 2 : 1),
    ghostServe: has('planche'),
    ghostSeries: [0, 20, 15, 10][n('voix')],
    /** Briques frappées par les esprits toutes les 3 secondes. */
    knocks: 2 * n('frappeur'),
    ghostArc: has('d-revenant'),
    ghostFire: has('d-follet'),
    ghostSpore: has('d-brume'),
    ghostShots: has('d-ecriture') ? 6 : 0,
    ghostCoin: has('d-obole'),
    ghostRad: has('d-rayon'),
    ghostBoost: has('d-hantee'),
    ghostSlow: has('d-minuit'),
    critGhost: has('d-possession'),
    ghostFervor: has('d-veillee') ? 2 : 0,

    psalm: 3 * n('psaume'),
    leaven: 2 * n('levain'),
    goldShot: 0.2 * n('enluminure'),

    wallShot: has('d-rivet'),
    /** Tirs lancés par chaque renvoi d'une balle, en plus des agrafes. */
    bounceShots: 0,
    /** Chance de poser une dose à chaque choc, en plus des doses sûres. */
    doseChance: 0,
    ballCoin: has('d-doree') ? 0.06 : 0,
    halfLife: has('d-demivie'),
    fastPay: has('d-prime'),
    trance: has('d-transe'),
    symbiote: has('d-symbiote'),
    critArc: has('d-synapse'),

    /** Ferveur : n'importe quel objet du Bounce la réveille. */
    fervor: Object.keys(owned).some((id) => upgradeById(id).families.includes('rebond')),
    fervorMax: 10 + 5 * n('litanie'),
    fervorGain: has('encensoir') ? 2 : 1,
    fervorPower: 0.1,
    fervorStart: 0,
    fervorKept: has('dent') ? 0.5 : 0,
    edgeFervor: has('d-serment') ? 2 : 0,
    waveScale: 1,
    bounceWave: 0,
    centerWave: 3 * n('tambour'),
    bonusWave: 6 * n('offrande'),
    gong: 8 * n('gong'),
    prophet: 6 * n('prophete'),
    procession: [0, 12, 9, 6][n('procession')],
    waveArc: has('d-sermon'),
    waveSpore: has('d-moisson'),

    /** Façons de jouer des familles, de 0 à 5. */
    style: Object.fromEntries((Object.keys(FAMILIES) as FamilyId[]).map((f) => [f, styleLevel(owned, f)])) as Record<FamilyId, number>,
    smashArcs: has('d-marteau') ? 5 : 0,
    slowArcs: has('d-eclipse'),
    burnTime: has('d-meche') ? 3 : 1,
    critBlast: has('d-sangchaud'),
    fervorFire: has('d-cierge'),
    smashSpores: has('d-racine') ? 3 : 0,
    sporeSeason: has('d-saison'),
    slowShots: has('d-rafale'),
    critShots: has('d-tourelle') ? 3 : 0,
    waveShots: has('d-sceau') ? 4 : 0,
    magnet: has('d-mainriche'),
    coinWave: has('d-quete') ? 2 : 0,
    doseCrit: has('d-oeilvert'),
    waveRad: has('d-eauverte') ? 2 : 0,
    smashSlow: has('d-elan') ? 1.5 : 0,
    smashClone: has('d-deuxmains'),
    prayer: has('d-heure'),
    fervorCrit: has('d-extase') ? 0.03 : 0,

    shortCircuit: has('d-circuit'),
    sporeArc: has('d-nerfs'),
    shotArc: has('d-agrafes'),
    arcCoin: has('d-compteur'),
    arcRad: has('d-pile'),
    sporeFire: has('d-napalm'),
    shotFire: has('d-toner'),
    blastCoin: has('d-assurance'),
    blastRad: has('d-fusion'),
    shotSpore: has('d-copie'),
    sporeCoin: has('d-compost'),
    sporeRad: has('d-mutation'),
    shotCoin: has('d-heures'),
    shotRad: has('d-uranium'),
    radCoin: has('d-dechets'),
  };
}

export type Stats = ReturnType<typeof baseStats>;

/** Valeurs de jeu, synergies de famille comprises. */
export function computeStats(owned: Owned): Stats {
  const stats = baseStats(owned);
  for (const family of Object.keys(FAMILIES) as FamilyId[]) {
    for (const synergy of SYNERGIES[family].slice(0, familyTier(owned, family))) synergy.apply?.(stats);
  }
  stats.paddleW = Math.round(stats.paddleW);
  // Le détonateur du Clergé a besoin de doses, quels que soient les objets réunis.
  if (stats.style.atome > 0) stats.doseChance += 0.4;
  return stats;
}
