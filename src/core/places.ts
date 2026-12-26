/** Lieux du passé que le peuple redécouvre en cassant les briques. */
/** Décors : trois en plein air, deux sous terre, deux au milieu des machines. */
export type Sky = 'noon' | 'dusk' | 'night' | 'cave' | 'roots' | 'hall' | 'core';
export type Look =
  | 'tole' | 'pneus' | 'grillepain' | 'radio' | 'tv' | 'micro'
  | 'voiture' | 'ordi' | 'lavelinge' | 'camion' | 'serveur' | 'distributeur'
  | 'livre' | 'siege' | 'lit' | 'coffre' | 'turbine' | 'baril';

export interface Place {
  id: string;
  /** Nom ancien, chiffré. */
  old: string;
  /** Nom que lui donne le peuple. */
  folk: string;
  /** Inscription retrouvée sur place, chiffrée. */
  text: string;
  /** Ce que le peuple en a compris. */
  tale: string;
  /** Objets qui servent de briques, du plus fragile au plus solide. */
  looks: readonly [Look, Look, Look, Look];
  /** Fresque derrière les briques : « ton x,y,l,h », sur une grille de 60 × 32. */
  art: string;
}

const ROAD = ['pneus', 'radio', 'voiture', 'camion'] as const;
const SHOP = ['grillepain', 'micro', 'lavelinge', 'distributeur'] as const;
const OFFICE = ['tole', 'tv', 'ordi', 'serveur'] as const;
const SCHOOL = ['livre', 'radio', 'ordi', 'serveur'] as const;
const TRAIN = ['tole', 'siege', 'tv', 'distributeur'] as const;
const WARD = ['micro', 'lit', 'ordi', 'lavelinge'] as const;
const HOME = ['tole', 'livre', 'lavelinge', 'lit'] as const;
const PLANT = ['pneus', 'baril', 'turbine', 'camion'] as const;
const ARENA = ['pneus', 'siege', 'voiture', 'distributeur'] as const;
const VAULT = ['livre', 'ordi', 'turbine', 'coffre'] as const;

export const PLACES: Record<string, Place> = {
  peage: {
    id: 'peage', old: 'Le péage', folk: 'Les Portes Avares', looks: ROAD,
    text: 'Préparez votre monnaie.',
    tale: 'Une barre de bois bloque la route. Pour passer, les voyageurs laissent un boulon.',
    art: 'a0,8,60,4 b2,4,10,6 b18,4,10,6 b34,4,10,6 b49,4,9,6 c4,6,6,2 c20,6,6,2 c36,6,6,2 a6,12,3,20 a22,12,3,20 a38,12,3,20 a53,12,3,20 c9,20,11,1 c41,20,11,1 b25,14,2,1 b28,12,2,1 b31,10,2,1',
  },
  parking: {
    id: 'parking', old: 'Le parking', folk: 'Le Troupeau Endormi', looks: ROAD,
    text: '2 heures maximum.',
    tale: 'Des bêtes de fer sont rangées côte à côte. On dit qu\'elles dorment.',
    art: 'b22,1,16,18 c25,3,3,14 c28,3,7,2 c33,5,2,4 c28,9,7,2 a29,19,2,13 a2,24,14,5 a4,21,9,3 a44,24,14,5 a46,21,9,3 c3,25,2,1 c55,25,2,1 b0,30,60,1',
  },
  musee: {
    id: 'musee', old: 'Le musée', folk: 'La Maison des Os', looks: ['tole', 'tv', 'voiture', 'distributeur'],
    text: 'Ne pas toucher.',
    tale: 'De grands os tiennent debout derrière du verre. Aucune bête vivante n\'est aussi grande.',
    art: 'c8,4,12,7 a11,6,3,3 c18,9,8,2 c12,11,2,1 c15,11,2,1 b20,8,4,3 b23,11,5,3 b27,13,18,3 b45,11,6,2 b50,9,7,2 c28,16,1,7 c31,16,1,8 c34,16,1,8 c37,16,1,7 c40,16,1,5 a29,23,3,8 a41,20,3,11 a0,31,60,1',
  },
  supermarche: {
    id: 'supermarche', old: 'Le supermarché', folk: 'Le Temple de la Faim', looks: SHOP,
    text: '3 pour le prix de 2.',
    tale: 'De longues étagères vides et des cages à roues. On y cherche encore à manger.',
    art: 'b14,8,30,2 b16,10,26,10 a18,11,2,8 a22,11,2,8 a26,11,2,8 a30,11,2,8 a34,11,2,8 a38,11,2,8 c6,5,8,2 c12,7,3,2 b18,20,24,2 b20,22,20,1 c20,25,4,4 c36,25,4,4 a2,30,56,1',
  },
  bureau: {
    id: 'bureau', old: 'Le bureau', folk: 'La Ruche Grise', looks: OFFICE,
    text: 'Réunion reportée à lundi.',
    tale: 'Des centaines de sièges, chacun devant une vitre noire. Personne ne sait ce qu\'on y regarde.',
    art: 'b18,3,24,16 a20,5,20,11 c22,7,9,1 c22,9,13,1 c22,11,6,1 b27,19,6,3 b23,22,14,2 a4,26,52,3 b8,10,2,12 b5,12,8,2 b48,12,7,12 c49,14,5,2 a6,29,3,3 a51,29,3,3',
  },
  aeroport: {
    id: 'aeroport', old: "L'aéroport", folk: "L'Oiseau Creux", looks: ['tole', 'radio', 'ordi', 'camion'],
    text: 'Embarquement porte 12.',
    tale: 'Un oiseau de fer couché dans le sable. Il est creux, avec des sièges à l\'intérieur.',
    art: 'b6,14,44,5 b48,15,6,3 b4,5,4,10 b8,9,3,5 c44,14,5,2 a14,15,1,1 a18,15,1,1 a22,15,1,1 a26,15,1,1 a30,15,1,1 a34,15,1,1 a38,15,1,1 a20,19,14,3 a16,22,12,3 a13,25,9,2 c2,30,8,1 c16,30,8,1 c30,30,8,1 c44,30,8,1',
  },
  station: {
    id: 'station', old: 'La station-service', folk: "La Source d'Orage", looks: ROAD,
    text: 'Coupez le moteur.',
    tale: 'L\'eau qui brûle sort de ces tuyaux. Les Brûleurs en ramassent les dernières gouttes.',
    art: 'b4,4,52,5 c4,6,52,1 a10,9,3,22 a47,9,3,22 b22,15,9,16 c24,17,5,4 a31,18,3,1 a34,18,1,8 a32,25,2,1 b36,15,6,16 c37,17,4,3 a0,31,60,1',
  },
  datacenter: {
    id: 'datacenter', old: 'Le data center', folk: 'Les Tombes Debout', looks: OFFICE,
    text: 'Sauvegarde en cours.',
    tale: 'Des armoires noires, alignées comme des tombes. Aucune ne fait de bruit.',
    art: 'a4,2,14,30 a23,2,14,30 a42,2,14,30 b6,4,10,3 b6,9,10,3 b6,14,10,3 b6,19,10,3 b25,4,10,3 b25,9,10,3 b25,14,10,3 b25,19,10,3 b44,4,10,3 b44,9,10,3 b44,14,10,3 b44,19,10,3 c7,5,1,1 c9,10,1,1 c7,15,3,1 c26,5,3,1 c28,15,1,1 c26,20,1,1 c45,10,3,1 c47,20,1,1 c45,5,1,1',
  },
  casse: {
    id: 'casse', old: 'La casse', folk: 'Le Colosse', looks: ROAD,
    text: 'Fermé le dimanche.',
    tale: 'Une montagne de bêtes de fer écrasées. Les nuits d\'orage, elle se lève et marche.',
    art: 'a4,2,3,29 a4,2,34,3 b30,5,2,9 c26,14,10,3 b24,17,14,5 a27,19,2,2 a33,19,2,2 b2,26,14,5 a18,24,16,7 b36,26,13,5 b20,20,11,4 a50,22,9,9 b51,17,8,5 c5,28,3,1 c39,28,3,1 c52,25,3,1 a0,31,60,1',
  },
  parc: {
    id: 'parc', old: "Le parc d'attractions", folk: 'Le Géant qui Rit', looks: ['pneus', 'radio', 'lavelinge', 'distributeur'],
    text: 'Vous devez être grand comme moi.',
    tale: 'Une roue immense, plus haute que les arbres. À côté, un géant de plâtre rit.',
    art: 'b22,1,16,2 b17,3,6,3 b37,3,6,3 b14,6,3,6 b43,6,3,6 b13,12,2,6 b45,12,2,6 b14,18,3,4 b43,18,3,4 b18,22,5,2 b37,22,5,2 b23,24,14,2 a29,2,2,24 a14,13,32,1 c12,10,4,3 c44,10,4,3 c28,0,4,3 c28,23,4,3 c18,3,3,3 c39,3,3,3 c18,20,3,3 c39,20,3,3 a24,26,3,6 a33,26,3,6',
  },
  ecole: {
    id: 'ecole', old: "L'école", folk: 'La Cage aux Petits Bancs', looks: SCHOOL,
    text: 'Levez la main avant de parler.',
    tale: 'Des bancs trop petits pour nous, tournés vers un mur noir. Nos enfants y dessinent.',
    art: 'b8,2,44,14 a10,4,40,10 c13,6,8,1 c13,8,14,1 c13,10,6,1 c36,6,6,6 a38,8,2,2 b6,20,10,2 a7,22,1,6 a14,22,1,6 b25,20,10,2 a26,22,1,6 a33,22,1,6 b44,20,10,2 a45,22,1,6 a52,22,1,6 a0,30,60,1',
  },
  metro: {
    id: 'metro', old: 'Le métro', folk: 'La Gorge du Ver', looks: TRAIN,
    text: 'Attention à la marche.',
    tale: 'Un long ver de fer est arrêté sous la ville. La mousse pousse à l\'intérieur.',
    art: 'a0,2,60,3 b4,8,52,17 c7,11,8,7 c19,11,6,12 a21,11,1,12 c29,11,8,7 c41,11,6,12 a43,11,1,12 c50,11,4,7 b2,12,2,10 a8,25,6,3 a24,25,6,3 a44,25,6,3 c0,29,60,1 a0,31,60,1',
  },
  cinema: {
    id: 'cinema', old: 'Le cinéma', folk: 'La Salle au Drap Blanc', looks: TRAIN,
    text: 'Silence pendant la séance.',
    tale: 'Des centaines de sièges face à un grand drap blanc. Des champignons occupent les places.',
    art: 'c10,2,40,14 b8,1,2,17 b50,1,2,17 a4,0,4,20 a52,0,4,20 a6,22,6,4 a14,22,6,4 a22,22,6,4 a30,22,6,4 a38,22,6,4 a46,22,6,4 b2,27,6,5 b10,27,6,5 b18,27,6,5 b26,27,6,5 b34,27,6,5 b42,27,6,5 b50,27,6,5',
  },
  hopital: {
    id: 'hopital', old: "L'hôpital", folk: 'La Maison des Lits', looks: WARD,
    text: 'Sonnez pour appeler.',
    tale: 'Des lits à roulettes remplissent les couloirs. Nos enfants font la course avec.',
    art: 'b14,6,32,25 b4,14,10,17 b46,14,10,17 c27,9,6,2 c29,7,2,6 a18,16,4,4 a26,16,4,4 a34,16,4,4 a40,16,3,4 a7,18,4,4 a49,18,4,4 a18,23,4,4 a40,23,3,4 a27,23,6,8 c28,24,4,7 a0,31,60,1',
  },
  biblio: {
    id: 'biblio', old: 'La bibliothèque', folk: 'La Forêt de Papier', looks: SCHOOL,
    text: 'Retour sous 21 jours.',
    tale: 'Des murs couverts de feuilles pleines de signes. Les Copistes y passent leur vie.',
    art: 'a4,2,52,29 b6,4,48,7 b6,13,48,7 b6,22,48,7 c8,5,2,6 c12,6,1,5 a15,5,2,6 c20,5,3,6 a26,6,2,5 c31,5,1,6 c35,5,2,6 a40,5,3,6 c46,6,2,5 a9,14,2,6 c14,15,2,5 c19,14,1,6 a24,14,3,6 c30,14,2,6 a36,15,1,5 c41,14,3,6 c48,14,2,6 c8,23,3,6 a14,23,2,6 c21,24,2,5 a28,23,2,6 c34,23,1,6 c39,23,2,6 a45,24,3,5',
  },
  immeuble: {
    id: 'immeuble', old: "L'immeuble", folk: 'La Falaise aux Fenêtres', looks: HOME,
    text: 'Ascenseur en panne.',
    tale: 'Cent maisons carrées, posées les unes sur les autres. Le vent passe par les fenêtres.',
    art: 'b16,1,28,30 a18,3,5,4 c25,3,5,4 a32,3,5,4 a39,3,4,4 c18,10,5,4 a25,10,5,4 a32,10,5,4 c39,10,4,4 a18,17,5,4 a25,17,5,4 c32,17,5,4 a39,17,4,4 a27,24,6,7 a18,24,5,4 a37,24,5,4 a2,14,12,17 b4,17,3,3 b9,22,3,3 a46,10,12,21 b49,14,3,3 b54,20,2,3',
  },
  serre: {
    id: 'serre', old: 'La serre', folk: 'La Reine des Serres', looks: HOME,
    text: 'Merci de refermer la porte.',
    tale: 'Une maison de verre pleine de plantes. La Reine y pousse, et grandit chaque saison.',
    art: 'b8,12,44,19 b14,6,32,6 b22,2,16,4 a10,14,9,15 a21,14,8,15 a31,14,8,15 a41,14,9,15 a16,7,12,4 a32,7,12,4 c12,20,3,9 c11,18,5,3 c24,22,2,7 c22,19,6,4 c34,17,2,12 c32,14,6,4 c44,21,3,8 c43,19,5,3 a0,31,60,1',
  },
  usine: {
    id: 'usine', old: "L'usine", folk: 'Le Ventre aux Bras', looks: PLANT,
    text: 'Port du casque obligatoire.',
    tale: 'De grands bras de fer au-dessus d\'un tapis. On dit que l\'un d\'eux bouge encore.',
    art: 'a6,6,4,14 a14,4,4,16 b2,18,56,13 b22,10,12,8 b36,13,10,5 b48,10,10,8 c4,21,6,4 c14,21,6,4 a26,22,8,9 c40,21,6,4 c50,21,6,4 b5,2,4,3 b9,0,8,3 b17,1,5,2 a0,31,60,1',
  },
  stade: {
    id: 'stade', old: 'Le stade', folk: 'Le Grand Bol', looks: ARENA,
    text: 'Entrée par la porte nord.',
    tale: 'Un bol immense entouré de sièges. Quand on crie au milieu, l\'écho répond.',
    art: 'b4,12,52,4 b2,16,56,8 b6,24,48,5 a10,14,40,3 a8,17,44,6 c14,18,32,4 a29,18,1,4 c6,4,1,8 c4,2,5,3 c53,4,1,8 c51,2,5,3 a0,31,60,1',
  },
  banque: {
    id: 'banque', old: 'La banque', folk: 'Le Temple Fermé', looks: VAULT,
    text: '1 personne à la fois.',
    tale: 'Une porte ronde, trop lourde à ouvrir. Derrière, des paquets de feuilles vertes.',
    art: 'b28,0,4,2 b20,2,20,2 b12,4,36,2 b6,6,48,3 a8,10,44,18 b10,10,5,18 b19,10,5,18 b36,10,5,18 b45,10,5,18 c27,14,7,7 a29,16,3,3 b4,28,52,2 b2,30,56,2',
  },
  observatoire: {
    id: 'observatoire', old: "L'observatoire", folk: "L'Oeil du Mont", looks: VAULT,
    text: 'Ne pas regarder le soleil.',
    tale: 'Un long tube de fer vise le ciel. Les Horlogers y regardent les étoiles.',
    art: 'b20,4,20,2 b16,6,28,3 b14,9,32,8 a28,3,5,14 c34,0,3,3 c31,3,4,4 c29,7,3,4 b12,17,36,3 b16,20,28,8 a27,22,6,6 a2,28,56,4 a8,26,44,2 c5,4,1,1 c50,3,1,1 c54,12,1,1 c9,12,1,1',
  },
  antenne: {
    id: 'antenne', old: "L'antenne relais", folk: "L'Arbre qui Bourdonne", looks: PLANT,
    text: 'Danger de mort.',
    tale: 'Un arbre de fer sans feuilles, qui bourdonne. Pour Saint Courant, il est sacré.',
    art: 'a29,0,2,31 a24,10,1,21 a35,10,1,21 b25,12,10,1 b24,18,12,1 b22,24,16,1 c21,3,3,7 c36,3,3,7 c26,1,2,6 c32,1,2,6 b20,28,20,3 c14,2,1,5 c11,1,1,8 c45,2,1,5 c48,1,1,8 a0,31,60,1',
  },
  barrage: {
    id: 'barrage', old: 'Le barrage', folk: 'Le Mur des Eaux', looks: PLANT,
    text: 'Baignade interdite.',
    tale: 'Un mur géant retient un lac. Chaque mois, il fuit un peu plus.',
    art: 'c0,6,60,3 a0,9,60,3 b4,10,52,20 a12,14,2,16 a22,14,2,16 a32,14,2,16 a42,14,2,16 c16,18,4,12 c36,16,4,14 a2,8,6,4 b26,5,8,5 a0,30,60,2',
  },
  nucleaire: {
    id: 'nucleaire', old: 'La centrale nucléaire', folk: 'Le Soleil Enterré', looks: PLANT,
    text: 'Zone contrôlée, niveau 4.',
    tale: 'Deux grandes cheminées sans fumée. Dessous, quelque chose brille et chauffe la terre.',
    art: 'b6,8,14,2 b7,10,12,6 b6,16,14,6 b4,22,18,8 b38,8,14,2 b39,10,12,6 b38,16,14,6 b36,22,18,8 c8,2,8,3 c10,5,6,2 c41,1,8,3 c42,4,6,3 a24,18,10,12 c27,21,4,4 a0,30,60,2',
  },
};
