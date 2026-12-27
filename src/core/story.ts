import type { FamilyId } from './families';

/**
 * Textes de l'histoire principale, tirés de siede-histoire.md, dont ils gardent les numéros.
 * Un passage entre accolades s'écrit dans l'alphabet perdu. Une page tient en 9 lignes de 26 caractères.
 */
export interface Page {
  text: string;
  art: string;
  /** Cette page apprend tous les signes encore inconnus. */
  decipher?: boolean;
}

/** Les images, en « ton x,y,l,h » sur 60 × 40, avec les couleurs des icônes. */
export const ART: Record<string, string> = {
  main: 'G0,0,60,40 g3,3,12,5 g18,3,14,5 g36,3,20,5 g3,32,18,5 g25,32,12,5 g41,32,14,5 T18,5,22,28 o25,7,10,3 o22,10,16,8 o18,11,4,3 o17,13,3,4 o22,18,4,13 o27,18,3,4 o31,18,3,4 o35,18,3,3 O6,17,5,3 O8,20,1,4 O50,18,5,3 O52,21,1,4',
  puits: 'k0,0,60,40 B0,0,60,20 w8,4,1,1 w20,8,1,1 w48,5,1,1 w38,10,1,1 T0,24,60,16 O22,34,20,6 o26,35,12,5 y30,37,4,3 G22,18,16,9 g22,18,16,2 k25,19,10,3 g27,12,3,4 g31,7,3,4 g28,2,3,3 k8,17,4,4 k7,21,6,7 w14,17,2,8',
  piece: 'T0,0,60,40 t2,2,56,28 O6,5,5,2 O6,7,1,4 O8,7,1,1 O10,7,1,1 O14,3,5,2 O14,5,1,4 O16,5,1,1 O18,5,1,1 b22,5,5,2 b22,7,1,4 b24,7,1,1 b26,7,1,1 O30,3,5,2 O30,5,1,4 O32,5,1,1 O34,5,1,1 N38,5,5,2 N38,7,1,4 N40,7,1,1 N42,7,1,1 O46,3,5,2 O46,5,1,4 O48,5,1,1 O50,5,1,1 O53,5,5,2 O53,7,1,4 O55,7,1,1 O57,7,1,1 O0,30,60,10 G5,14,5,7 b5,17,5,3 G14,12,5,7 b14,15,5,3 G23,11,5,7 b23,14,5,3 G32,11,5,7 b32,14,5,3 G41,12,5,7 b41,15,5,3 G50,14,5,7 b50,17,5,3 O16,22,28,4 o16,22,28,1 w19,20,3,2 w25,20,3,2 w32,20,3,2 w38,20,3,2 G12,29,6,8 b12,32,6,4 G27,29,6,8 b27,32,6,4 G42,29,6,8 b42,32,6,4',
  siege: 'T0,0,60,40 t0,0,60,28 G14,6,32,24 g14,6,32,2 G16,30,4,6 G40,30,4,6 o27,8,6,3 o25,11,10,6 o23,12,2,3 o25,17,3,9 o29,17,2,3 o32,17,2,3',
  livre: 'O0,0,60,40 o0,0,60,2 w8,6,21,28 w31,6,21,28 g29,6,2,28 r13,11,8,8 n16,9,3,2 c14,24,2,4 c17,24,4,2 y38,11,8,8 y41,9,2,12 y36,14,12,2 c39,24,4,2 c44,23,2,5',
  lettre: 't0,0,60,40 T0,34,60,6 O6,5,5,3 O5,6,1,2 O6,8,1,5 O8,8,1,2 O10,8,1,2 R15,9,5,3 R14,10,1,2 R15,12,1,5 R17,12,1,2 R19,12,1,2 b24,4,5,3 b23,5,1,2 b24,7,1,5 b26,7,1,2 b28,7,1,2 O33,8,5,3 O32,9,1,2 O33,11,1,5 O35,11,1,2 O37,11,1,2 N42,5,5,3 N41,6,1,2 N42,8,1,5 N44,8,1,2 N46,8,1,2 O51,9,5,3 O50,10,1,2 O51,12,1,5 O53,12,1,2 O55,12,1,2 O10,20,5,3 O9,21,1,2 O10,23,1,5 O12,23,1,2 O14,23,1,2 B20,18,5,3 B19,19,1,2 B20,21,1,5 B22,21,1,2 B24,21,1,2 R29,21,5,3 R28,22,1,2 R29,24,1,5 R31,24,1,2 R33,24,1,2 b38,18,5,3 b37,19,1,2 b38,21,1,5 b40,21,1,2 b42,21,1,2 O48,20,5,3 O47,21,1,2 O48,23,1,5 O50,23,1,2 O52,23,1,2',
  village: 'k0,0,60,40 B0,0,60,22 w6,4,1,1 w50,6,1,1 w28,3,1,1 T0,26,60,14 O2,14,14,12 o2,14,14,2 k7,19,4,7 O44,13,14,13 o44,13,14,2 k49,18,4,8 O26,33,8,2 o27,26,6,7 y28,28,4,5 w29,31,2,2 k18,22,4,4 k17,26,6,6 k38,22,4,4 k37,26,6,6 t18,25,4,1 t38,25,4,1',
  atelier: 'T0,0,60,40 t0,0,60,30 G4,6,24,2 r7,8,3,10 o13,8,3,8 g19,8,3,12 b24,8,2,7 G34,6,22,2 w37,9,5,5 y45,9,5,5 O6,24,48,4 o6,24,48,1 O10,28,4,10 O46,28,4,10 g18,20,12,4 w20,18,8,2 r36,20,6,4 k0,36,60,4',
  porte: 'k0,0,60,40 T0,30,60,10 P20,4,20,28 P16,10,4,16 P40,10,4,16 p22,6,16,24 p19,12,3,12 p38,12,3,12 k25,9,10,18 k22,13,3,10 k35,13,3,10 P28,12,4,12 w30,15,1,2 w27,20,1,1 w33,18,1,1 w8,8,1,1 w50,12,1,1 w12,26,1,1 w48,26,1,1',
  fabrique: 'k0,0,60,40 G0,0,60,4 g6,4,4,18 g24,4,4,14 g44,4,4,20 G2,20,14,8 o4,22,4,4 G20,16,14,10 r22,18,10,3 G38,22,18,8 y41,24,4,4 y49,24,4,4 g0,32,60,3 w4,29,3,3 w12,29,3,3 w22,29,3,3 w33,29,3,3 w46,29,3,3 w54,29,3,3 T0,35,60,5',
  ciel: 'B0,0,60,40 b0,28,60,12 w5,6,1,1 w52,4,1,1 w12,16,1,1 w48,20,1,1 G16,6,28,14 g18,8,24,10 k24,9,12,8 r28,11,4,4 w29,12,1,1 g12,10,4,6 g44,10,4,6 G20,20,3,5 G37,20,3,5 o27,32,6,2',
  bouton: 'k0,0,60,40 G10,4,40,30 g12,6,36,26 k22,10,16,16 r24,12,12,12 R24,21,12,3 w26,13,4,2 o42,14,3,6 o40,19,7,6 o38,20,2,3',
};

/** I. Cinématique de début : une légende par plan, dans l'ordre des plans de IntroScene. */
export const INTRO: readonly string[] = [
  'Sous le sable, il y a des murs.',
  'Nous avons une balle et une raquette.',
  'On casse les murs pour trouver les objets des anciens.',
  'Dessous, toujours les mêmes signes. Pour nous, c\'est un dieu : Madein.',
  'Mais cette année, la terre chauffe. Quelque chose brûle tout en bas.',
  'Prends ta raquette. On descend.',
];

/** J. Après chaque boss. */
export const AFTER_BOSS: readonly Page[] = [
  { art: 'main', text: 'Sous le Colosse, une main est peinte sur le sol. Elle montre la ville.' },
  { art: 'main', text: 'Derrière la Reine, une autre main peinte. Elle montre deux cheminées.' },
  { art: 'main', text: 'Le Soleil s\'éteint. Derrière lui, il y a un mur de neuf briques, avec une main peinte sur chacune.' },
];

/** M0. Avant de frapper. */
export const BEFORE = 'Neuf briques, neuf marques. Tu as la force d\'en casser une.';

/** M. Ce qu'on découvre, selon le nombre de briques ouvertes. */
export const HOLE: readonly string[] = [
  'La brique est creuse. Un message est écrit dedans.',
  'Par le trou, on voit une pièce. Elle est propre, sans sable.',
  'On voit un siège. Il est tourné vers nous.',
  'On voit quatre sièges. Sur chacun, une couverture pliée.',
  'On voit des bols, posés à l\'envers pour rester propres.',
  'Au fond, des mains peintes. Des grandes et des petites.',
  'Neuf sièges, neuf bols. La pièce attend des invités.',
  'Il reste la brique du milieu. Sa marque ressemble à une raquette.',
  'Le mur est ouvert. Au sol, un mot peint : {Entrez.}',
];

/** Q. Ce que chaque brique contient, puis ce qu'en dit le peuple qui reconnaît sa marque. */
export const BRICKS: Partial<Record<FamilyId, { inside: string; visit: string }>> = {
  courant: {
    inside: '{Les machines qui pensent prennent notre courant et notre eau. Elles sont utiles, mais 5 patrons décident de tout.}',
    visit: 'Soeur Volta ne sait pas la lire. "C\'est sûrement une prière", dit-elle. Elle l\'accroche dans sa chapelle.',
  },
  brasier: {
    inside: '{Je livre le pain de 2 villes. Mon camion chauffe le ciel, tout le monde le sait. Si je m\'arrête, qui les nourrit ?}',
    visit: 'Kérosène regarde la brique longtemps. "C\'est quelqu\'un de la route, comme moi."',
  },
  souche: {
    inside: '{3 étés sans pluie. Puis 1 nuit d\'orage emporte mon champ. Partout, le pain devient cher.}',
    visit: 'Mère Moisie touche la terre collée à la brique. "Plus rien ne pousse là-dedans", dit-elle.',
  },
  atelier: {
    inside: '{Les chefs promettent l\'ordre. Ils ferment 1 journal, puis tous. La nuit, je recopie ce qu\'ils effacent.}',
    visit: 'Frère Duplicata recopie tout, signe par signe. "Celui qui écrit a peur", dit-il.',
  },
  comptoir: {
    inside: '{La banque parie l\'argent des gens. Si elle gagne, elle garde. Si elle perd, ils paient.}',
    visit: 'Dame Agio t\'offre dix boulons pour la brique. Puis vingt, si tu ne la montres à personne.',
  },
  atome: {
    inside: '{La guerre commence pour l\'eau. 1 bombe part, d\'autres répondent. Plus personne ne vient refroidir ma centrale. Je reste.}',
    visit: 'La boîte de Père Geiger crépite devant la brique. Pour une fois, il ne dit rien.',
  },
  horloge: {
    inside: '{Je leur dis ce qui arrive, quand, et à quel prix. Ils me remercient. La réunion est reportée à lundi.}',
    visit: 'Maître Tantôt hoche la tête. "C\'est un avertissement", dit-il. "Personne ne l\'écoute."',
  },
  chair: {
    inside: '{Il y a des chambres pour ceux qui paient, et le couloir pour les autres. Je travaille dans le couloir.}',
    visit: 'Docteur Couture la tient de ses cinq mains. "Quelqu\'un de très fatigué écrit ça. Je connais."',
  },
  forge: {
    inside: '{Je cuis ces briques parce que l\'argile dure plus que nous. Cassez-les. Elles sont faites pour ça.}',
    visit: 'Mémé Batte suit la marque du doigt. Un manche, une lame plate. "Elle aussi, elle a une raquette."',
  },
};

/** Q9. Sous la dernière brique, là où l'on attend Madein. */
export const UNDER_LAST = '{Fabriqué ici, par nous.}';

/** V. Au village, de la première à la huitième brique. */
export const VILLAGE: readonly Page[] = [
  { art: 'puits', text: 'L\'eau du puits redevient fraîche. Tout le village fait la fête jusqu\'au matin.' },
  { art: 'puits', text: 'Le puits baisse. On compte les seaux, et on ne dit rien aux enfants.' },
  { art: 'village', text: 'Les légumes sèchent. Un bol de soupe coûte trois boulons.' },
  { art: 'village', text: 'Le Comptoir prête de l\'eau : un seau aujourd\'hui, deux à rendre demain.' },
  { art: 'village', text: 'Ceux qui peuvent payer ont de l\'eau, derrière une clôture. Les autres ont soif.' },
  { art: 'village', text: 'Un homme monte sur une caisse et promet de remettre de l\'ordre. Tout le monde l\'écoute.' },
  { art: 'village', text: 'L\'homme à la caisse interdit tes briques. Frère Duplicata les recopie la nuit.' },
  { art: 'village', text: 'Des gardes armés de raquettes entourent le puits. Plus personne ne joue.' },
];

/** X. La pièce, la lettre, puis le retour au village, après la neuvième brique. */
export const LETTER: readonly Page[] = [
  { art: 'piece', text: 'La pièce est sèche et propre. Tout est prêt pour des invités.' },
  { art: 'siege', text: 'Tu retournes un siège, par habitude. Pas de Madein dessous. Juste une main peinte.' },
  { art: 'livre', text: 'Sur la table, un livre d\'images. À côté de chaque dessin, un signe. Une pomme. Un chat. Un soleil.' },
  { art: 'livre', text: 'Tu tournes les pages, et tu comprends. Tu sais maintenant lire tous les signes.', decipher: true },
  { art: 'lettre', text: '{Bonjour. Asseyez-vous, ces sièges sont pour vous.}' },
  { art: 'lettre', text: '{Nous sommes en 20...}' },
  { art: 'lettre', text: '{Vous voulez savoir ce qui nous arrive. Il n\'y a pas 1 seule cause. Il y en a beaucoup, et chacune aggrave les autres.}' },
  { art: 'lettre', text: '{Nous le savons depuis longtemps. Nous avons les chiffres, les outils, et même l\'argent.}' },
  { art: 'lettre', text: '{Ceux qui peuvent décider ont le plus à perdre. Les autres sont trop fatigués pour les forcer.}' },
  { art: 'lettre', text: '{1 matin, des bombes tombent. Ensuite tout s\'arrête, parce que plus personne ne répare.}' },
  { art: 'lettre', text: '{Nos machines ne sont pas méchantes. Elles accélèrent tout, le bon comme le mauvais.}' },
  { art: 'lettre', text: '{Regardez sous nos objets : MADE IN, puis un lieu très loin. Nous ne savons plus qui les fabrique, ni à quel prix.}' },
  { art: 'lettre', text: '{Nous n\'avons pas de trésor à vous laisser. Juste 4 questions, à poser avant d\'allumer une machine.}' },
  { art: 'lettre', text: '{Qui décide ? Qui comprend ? Qui paie ? Qui peut l\'arrêter ?}' },
  { art: 'lettre', text: '{Nous tombons. Mais si vous lisez ceci, quelque chose rebondit. C\'est vous.}' },
  { art: 'lettre', text: '{Nous éteignons en sortant.}' },
  { art: 'village', text: 'Tu lis la lettre à tout le village. L\'homme descend de sa caisse. Personne ne parle.' },
  { art: 'village', text: '"Alors Madein n\'existe pas ?" demande Osselet. "Si", dit Mémé Batte. "C\'est tout le monde."' },
  { art: 'village', text: '"Et les réponses aux quatre questions ?" Mémé Batte ramasse sa raquette. "C\'est à nous de les trouver."' },
];

/** N. Au réveil après une défaite. La ligne n'apparaît qu'à partir de ce nombre de briques. */
export const DEFEAT: readonly (Page & { from: number })[] = [
  { art: 'village', text: 'Tu te réveilles devant le village. Quelqu\'un t\'apporte de la soupe.', from: 0 },
  { art: 'village', text: '"Tomber, c\'est la moitié du rebond", dit Mémé Batte. "Fais l\'autre moitié."', from: 0 },
  { art: 'village', text: 'Osselet compte tes bosses. "Onze. C\'est moins que la dernière fois."', from: 0 },
  { art: 'puits', text: 'L\'eau du puits est tiède. Les enfants s\'y baignent. Les vieux s\'inquiètent.', from: 0 },
  { art: 'puits', text: 'On t\'a gardé un bol d\'eau. Il est plus petit qu\'avant.', from: 3 },
  { art: 'piece', text: 'Tu rêves d\'une pièce avec neuf sièges. Quelqu\'un t\'y attend.', from: 6 },
];

/** A. Seconde inscription de certains lieux, ajoutée à la main. Elle se voit dès la première brique ouverte. */
export const TRACES: Record<string, string> = {
  supermarche: '{2 par personne. Pas plus.}',
  aeroport: '{Vols réservés aux titulaires.}',
  station: '{Plus rien depuis mardi.}',
  datacenter: '{L\'eau va aux machines d\'abord.}',
  ecole: '{Fermée. 46 degrés en classe.}',
  metro: '{Abri : 800 places.}',
  biblio: '{Prenez tout. Cachez-les.}',
  immeuble: '{On reste. On partage au 4e.}',
  stade: '{Familles : porte sud.}',
  banque: '{Retraits suspendus.}',
  barrage: '{Zone militaire.}',
};

/** L'atelier, présenté à la fin de la toute première run. */
export const TOUR: readonly Page[] = [
  { art: 'village', text: 'Mémé Batte regarde ton sac. "Tu rapportes de la ferraille ? Suis-moi."' },
  { art: 'atelier', text: 'Elle ouvre son atelier : des outils, des raquettes, des balles de toutes sortes.' },
  { art: 'atelier', text: '"Ici, la ferraille devient une meilleure raquette. Ce que tu fabriques reste à toi, même si tu tombes."' },
];

/** Après le mur, tant que le portail reste fermé. */
export const OMENS: readonly Page[] = [
  { art: 'main', text: 'Un air chaud sort du trou. Tout le mur vibre un peu, comme un tambour.' },
  { art: 'porte', text: 'Le mur vibre plus fort. Derrière, une lumière violette tourne. Encore un coup, et il cède.' },
];

/** Le portail s'ouvre : vers l'acte 2. */
export const PORTAL: readonly Page[] = [
  { art: 'porte', text: 'Au troisième coup, le mur recule. Une porte ronde s\'ouvre dans l\'air, sans gonds.' },
  { art: 'porte', text: 'Ta raquette tremble. Elle devient quatre : une en bas, une en haut, une de chaque côté.' },
  { art: 'puits', text: 'Mémé Batte se penche. "C\'est un puits", dit-elle. "Il descend très loin sous nos pieds."' },
  { art: 'main', text: 'Tu emportes la force des familles qui t\'aident. Puis tu sautes.' },
];

/** Le Portier tombe : vers l'acte 3. */
export const BOTTOM: readonly Page[] = [
  { art: 'porte', text: 'Le Portier s\'arrête. Derrière lui, la porte s\'ouvre sur un bruit énorme.' },
  { art: 'fabrique', text: 'C\'est une fabrique. Elle est immense, et elle tourne encore. Personne ne la conduit.' },
  { art: 'fabrique', text: 'Elle fait des balles. Toutes rondes, toutes pareilles. Sous chacune, les mêmes signes : {Made in.}' },
  { art: 'ciel', text: 'Le plafond a un trou. Tout en haut, une machine brille dans le ciel. Tous les tuyaux d\'eau montent vers elle.' },
  { art: 'fabrique', text: '"Avec assez de balles, on peut la toucher", dit Mémé Batte. Elle remonte déjà ses manches.' },
];

/** Le tas suffit : vers l'acte 4. */
export const LIFTOFF: readonly Page[] = [
  { art: 'fabrique', text: 'Le tas de balles touche le plafond. On l\'attache sous ta raquette, avec tous les tuyaux.' },
  { art: 'ciel', text: 'La machine a quatre plaques. Sur chacune, une question des anciens. Aucune n\'a de réponse.' },
];

/** Fin de l'histoire. */
export const ENDING: readonly Page[] = [
  { art: 'ciel', text: 'La machine ne tire plus. Au milieu de son oeil, il y a une petite trappe.' },
  { art: 'bouton', text: 'Dedans, un bouton. À côté, une main peinte. C\'est la même que sous le Colosse.' },
  { art: 'bouton', text: 'Tu appuies. Le bruit s\'arrête. On entend le vent, puis l\'eau qui redescend.' },
  { art: 'puits', text: 'Au matin, le puits est plein et l\'eau est fraîche.' },
  { art: 'village', text: 'Des gens veulent rallumer la machine. Mémé Batte peint les quatre questions sur la porte. "D\'abord, on répond."' },
  { art: 'main', text: 'Osselet lance une balle contre le mur. Elle rebondit.' },
];
