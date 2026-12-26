import type { EventChoice, EventDef, Outcome } from './events';

/** Quelqu'un que l'on recroise de run en run. Son histoire avance d'un pas à chaque rencontre. */
export interface Tale {
  id: string;
  name: string;
  /** Ce qu'il offre à toutes les runs suivantes, une fois son histoire finie. */
  gift: string;
  art: string;
  /** Visage sur la carte, 16 × 16. */
  face: string;
  /** Chemin que sa dernière rencontre révèle. Un futur chapitre s'y branchera. */
  path: string;
  steps: readonly TaleStep[];
}

export interface TaleStep {
  /** Un texte, ou deux : le personnage se souvient du choix fait à la rencontre d'avant. */
  text: string | readonly [string, string];
  choices: readonly TaleChoice[];
}

interface TaleChoice extends EventChoice {
  /** N'apparaît que si le joueur a fait ce choix, à cette rencontre passée. */
  after?: readonly [step: number, choice: number];
}

const choice = (label: string, hint: string, text: string, effect: Omit<Outcome, 'weight' | 'text'>, needs?: EventChoice['needs']): TaleChoice => ({
  label, hint, needs, outcomes: [{ weight: 1, text, ...effect }],
});

/** Choix gagné par une décision passée. */
const memory = (step: number, picked: number, c: TaleChoice): TaleChoice => ({ ...c, after: [step, picked] });

export const TALES: readonly Tale[] = [
  {
    id: 'ilo', name: 'Ilo', gift: '+20 boulons au départ',
    art: 'T0,23,60,3 G38,2,22,21 g39,3,20,19 k41,5,16,8 n43,8,12,1 r42,16,3,3 y48,16,3,3 t20,7,8,7 T19,5,10,3 k22,10,1,1 k25,10,1,1 r24,12,2,1 b19,14,10,6 t29,13,8,2 k20,20,3,3 k25,20,3,3 g47,0,1,2 y5,18,4,2',
    face: 'T3,1,10,3 T2,3,12,2 t3,5,10,7 k5,7,2,2 k9,7,2,2 r6,10,4,1 b3,12,10,4',
    path: 'Le Toit des Voix',
    steps: [
      {
        text: 'Ilo, un enfant, colle son oreille contre une boîte grise. "Écoute ! Elle fait du bruit."',
        choices: [
          choice('Écouter avec lui', '+2 fragments', 'Ça fait comme le bruit de la pluie. Ilo sourit.', { fragments: 2 }),
          choice('Lui laisser à manger', '-10 boulons, 1 pouvoir', 'Pour te remercier, Ilo te montre un lancer.', { coins: -10, powers: 1 }, { coins: 10 }),
        ],
      },
      {
        text: [
          '"Toi, tu sais écouter !" Ilo a planté une tige de fer sur sa boîte. "Elle a dit un mot !"',
          'Ilo se souvient de ton repas. Il a planté une tige de fer sur sa boîte. "Elle a parlé !"',
        ],
        choices: [
          choice('Noter le mot', '+3 fragments', '{Allô ?} Ilo le répète jusqu\'au soir.', { fragments: 3 }),
          choice('Tenir la tige de fer', '1 pouvoir', 'Le son devient plus clair. Ilo applaudit.', { powers: 1 }),
        ],
      },
      {
        text: [
          'Ilo a gravé le mot sur la boîte. Ce soir, elle demande : {Qui est là ?}',
          'Ilo n\'a pas touché à la tige. Ce soir, la boîte demande : {Qui est là ?}',
        ],
        choices: [
          choice('Répondre : "Ilo"', '+4 fragments', '{Bonsoir, Ilo.} Quelqu\'un, très loin, connaît son nom.', { fragments: 4 }),
          choice('Lui serrer l\'épaule', '+1 vie', 'Il tremble de joie. Il partage son pain.', { lives: 1 }),
        ],
      },
      {
        text: [
          'Sur un toit, des dizaines de voix saluent Ilo dans la boîte. Au loin, des lampes clignotent.',
          'Ilo te serre l\'épaule à son tour. Sur un toit, au loin, des lampes lui répondent.',
        ],
        choices: [
          choice('Faire signe aux lampes', '1 relique', 'Le lendemain, un paquet t\'attend. "De la part des autres."', { relics: 1 }),
          memory(0, 0, choice('Écouter, comme avant', '1 relique, +5 fragments', 'Vous écoutez toute la nuit. Les voix racontent leur vie.', { relics: 1, fragments: 5 })),
          memory(0, 1, choice('Partager ton pain', '1 relique, +1 vie', 'Cette fois, Ilo a de quoi manger. Il partage aussi.', { relics: 1, lives: 1 })),
        ],
      },
    ],
  },
  {
    id: 'lueur', name: 'Soeur Lueur', gift: '+1 défibrillateur au départ',
    art: 'T0,23,60,3 B8,2,14,21 b9,3,12,20 t12,6,7,7 k14,9,1,1 k17,9,1,1 c12,4,7,2 y15,15,2,6 T36,4,1,19 G34,3,5,1 w33,4,7,6 g34,10,5,2 y35,6,3,2 G44,14,12,2 g48,8,4,14 k49,14,2,2',
    face: 'w3,1,10,2 w2,2,12,10 t4,4,8,7 k5,6,2,1 k9,6,2,1 y7,2,2,2 T6,9,4,1 b2,12,12,4 y7,12,2,4',
    path: 'La Chapelle des Roues',
    steps: [
      {
        text: 'Soeur Lueur prie devant une boule de verre éteinte. "Et si le Courant ne m\'entendait pas ?"',
        choices: [
          choice('Prier avec elle', '1 pouvoir du Courant', 'Rien ne s\'allume, mais elle te remercie.', { powers: 1, from: 'courant' }),
          choice('Douter avec elle', '+2 fragments', '"Alors il faut chercher", dit-elle.', { fragments: 2 }),
        ],
      },
      {
        text: [
          '"Prier ne sert à rien. Mais regarde." Lueur tourne une roue, et la boule rougit.',
          '"J\'ai cherché, comme tu disais." Lueur tourne une roue, et la boule rougit.',
        ],
        choices: [
          choice('Tourner la roue', '2 pouvoirs montent', 'Tu as mal aux bras, mais la boule s\'allume.', { improve: 2 }),
          choice('Lui offrir de l\'huile', '-15 boulons, 1 relique', 'La roue tourne mieux. Lueur t\'offre une relique.', { coins: -15, relics: 1 }, { coins: 15 }),
        ],
      },
      {
        text: [
          'Des prêtres en colère entourent Lueur. "On ne fabrique pas le Courant !" Elle te montre du doigt.',
          'La roue tourne sans bruit. Des prêtres en colère entourent Lueur. Elle continue.',
        ],
        choices: [
          choice('Se mettre devant elle', '-1 vie, 2 pouvoirs', 'Tu prends un coup. Lueur ne s\'arrête pas.', { lives: -1, powers: 2, from: 'courant' }, { lives: 2 }),
          choice('Toucher la boule', '1 pouvoir', 'Elle s\'allume dans ta main. Les prêtres se taisent.', { powers: 1 }),
        ],
      },
      {
        text: [
          'Les prêtres qui criaient tournent maintenant des roues. Toute la chapelle est éclairée.',
          'La boule passe de main en main. Tout le monde tourne des roues, et la chapelle s\'éclaire.',
        ],
        choices: [
          choice('Chanter avec eux', '1 relique du Courant', 'Lueur te donne sa toute première boule.', { relics: 1, from: 'courant' }),
          memory(0, 0, choice('Prier, comme avant', '2 pouvoirs du Courant', 'Lueur tourne la roue en cachette, et la boule s\'allume. Vous riez.', { powers: 2, from: 'courant' })),
          memory(0, 1, choice('Douter encore', '1 relique, +4 fragments', '"Continue de douter", dit Lueur. "C\'est utile."', { relics: 1, fragments: 4 })),
        ],
      },
    ],
  },
  {
    id: 'suie', name: 'Barbe-Suie', gift: '1 pouvoir au départ',
    art: 'T0,23,60,3 O22,12,32,7 o23,12,30,2 k25,17,6,6 k44,17,6,6 g27,19,2,2 g46,19,2,2 T37,1,1,11 w38,2,12,8 m40,3,2,6 m45,3,2,6 t8,6,7,7 k7,10,9,6 k9,8,1,1 k13,8,1,1 R7,15,9,6 t16,14,6,2 k8,21,3,2 k12,21,3,2',
    face: 't4,2,8,7 T4,1,8,2 k5,5,2,1 k9,5,2,1 k3,7,10,5 k5,12,6,2 r6,8,4,1 R2,13,12,3 k5,12,6,2',
    path: 'La Route du Vent',
    steps: [
      {
        text: 'Barbe-Suie pousse son char tout seul. "Il n\'a plus d\'eau qui brûle. Alors je pousse."',
        choices: [
          choice('Pousser avec lui', '1 pouvoir de Brûleur', 'Le char avance de dix pas. Vous êtes épuisés.', { powers: 1, from: 'brasier' }),
          choice('Lui acheter une roue', '-15 boulons, 1 relique', '"Garde tes mains, prends plutôt ça. La roue, j\'en ai besoin."', { coins: -15, relics: 1 }, { coins: 15 }),
        ],
      },
      {
        text: [
          '"Plus besoin de pousser !" Un grand rideau prend le vent et tire le char. "Un mètre !"',
          '"Ta roue m\'a donné une idée." Un grand rideau prend le vent et tire le char. "Un mètre !"',
        ],
        choices: [
          choice('Tendre le rideau', '1 pouvoir monte', 'Le char fait deux mètres. Il hurle de joie.', { improve: 1 }),
          choice('Recoudre le rideau', '+20 boulons', 'Le rideau ne se déchire plus. Il te paie.', { coins: 20 }),
        ],
      },
      {
        text: [
          'Le rideau est bien tendu, comme tu l\'as montré. Mais les autres Brûleurs se moquent.',
          'Le rideau que tu as recousu tient bien. Mais les autres Brûleurs se moquent.',
        ],
        choices: [
          choice('Parier sur lui', '-20 boulons, 2 pouvoirs', 'Il gagne la course devant tout le monde.', { coins: -20, powers: 2 }, { coins: 20 }),
          choice('Rire avec lui', '+1 vie', 'Rire vous fait du bien à tous les deux.', { lives: 1 }),
        ],
      },
      {
        text: [
          '"Mon parieur !" Dix chars à rideau filent sur la route. Barbe-Suie est devant.',
          'Plus personne ne se moque. Dix chars à rideau filent sur la route.',
        ],
        choices: [
          choice('Sauter à bord', '1 relique, 1 pouvoir', 'Le char file sans un bruit, juste avec le vent.', { relics: 1, powers: 1 }),
          memory(0, 0, choice('Pousser, comme avant', '3 pouvoirs montent', 'Le char s\'envole presque. Barbe-Suie rit aux larmes.', { improve: 3 })),
          memory(0, 1, choice('Réclamer ta roue', '1 relique, +40 boulons', '"Je te la dois depuis longtemps !"', { relics: 1, coins: 40 })),
        ],
      },
    ],
  },
  {
    id: 'rouage', name: 'Mémé Rouage', gift: '1 relance gratuite de plus',
    art: 'T0,23,60,3 y3,2,8,8 w4,3,6,6 k7,4,1,3 g14,3,7,7 w15,4,5,5 k17,6,2,1 y44,2,9,9 w45,3,7,7 k48,4,1,4 r48,7,3,1 g36,4,6,6 w37,5,4,4 k39,6,1,2 p23,12,14,11 t26,5,8,8 w25,3,10,4 k28,8,1,1 k31,8,1,1 y27,7,3,3 k28,8,1,1',
    face: 'g3,1,10,4 g6,0,4,1 t4,4,8,7 w3,6,4,3 k4,7,2,1 w9,6,4,3 k10,7,2,1 G7,7,2,1 T6,10,4,1 p2,12,12,4',
    path: 'La Vallée des Cadrans',
    steps: [
      {
        text: 'Mémé Rouage a onze horloges. "Chacune donne une heure différente. Laquelle a raison ?"',
        choices: [
          choice('Montrer la plus petite', '1 pouvoir d\'Horloger', '"Celle-là ? Je vais l\'écouter de près."', { powers: 1, from: 'horloge' }),
          choice('"Aucune."', '+3 fragments', 'Elle rit. "Alors il faut toutes les réparer."', { fragments: 3 }),
        ],
      },
      {
        text: [
          '"Tu as bien choisi." Mémé a réglé une grande horloge sur la petite. Elles battent ensemble.',
          '"Tu avais raison, elles se trompaient toutes." Deux horloges battent ensemble. "Plus que neuf."',
        ],
        choices: [
          choice('Tenir la loupe', '2 pouvoirs montent', 'Tu vois de petites roues tourner ensemble.', { improve: 2 }),
          choice('Garder le rythme', '+1 vie', 'Tu tapes dans tes mains, et tu te calmes.', { lives: 1 }),
        ],
      },
      {
        text: [
          'La loupe t\'attend. Une horloge s\'arrête dès que Mémé dort. Alors elle ne dort plus.',
          '"Aide-moi à garder le rythme." Une horloge s\'arrête dès que Mémé dort. Alors elle ne dort plus.',
        ],
        choices: [
          choice('Lui raconter une histoire', '1 pouvoir', 'Elle s\'endort. L\'horloge continue toute seule.', { powers: 1 }),
          choice('Veiller à sa place', '-1 vie, 1 relique', 'Au matin, tu es épuisé. Elle t\'offre une relique.', { lives: -1, relics: 1 }, { lives: 2 }),
        ],
      },
      {
        text: [
          '"Ton histoire m\'a fait dormir." Les onze horloges sonnent ensemble. Toute la vallée écoute.',
          'Mémé a dormi, grâce à toi. Les onze horloges sonnent ensemble. Toute la vallée écoute.',
        ],
        choices: [
          choice('Écouter le dernier coup', '1 relique d\'Horloger', 'Il résonne longtemps dans la vallée.', { relics: 1, from: 'horloge' }),
          memory(0, 0, choice('Saluer la plus petite', '2 pouvoirs d\'Horloger', 'Elle sonne une fois de plus que les autres.', { powers: 2, from: 'horloge' })),
          memory(0, 1, choice('"Elles ont raison."', '1 relique, +5 fragments', 'Mémé rit. "Cette fois, oui."', { relics: 1, fragments: 5 })),
        ],
      },
    ],
  },
];

/** Choix déjà faits avec chaque personnage, rencontre après rencontre. */
export type TaleProgress = Record<string, readonly number[]>;

export const taleById = (id: string): Tale => TALES.find((t) => t.id === id)!;
export const taleSteps = (progress: TaleProgress, id: string): number => progress[id]?.length ?? 0;
export const taleDone = (progress: TaleProgress, id: string): boolean => taleSteps(progress, id) >= taleById(id).steps.length;

/** Ce que dit le personnage, selon le choix fait la fois d'avant. */
export const taleText = ({ text }: TaleStep, before: number | undefined): string => (typeof text === 'string' ? text : text[before ?? 0]);

/** Identifiant d'une rencontre : le personnage, puis tous les choix qui y ont mené. "ilo-01" est la troisième d'Ilo. */
export const taleKey = (progress: TaleProgress, id: string): string => `${id}-${(progress[id] ?? []).join('')}`;

/** Rencontre suivie correspondant à un identifiant, ou null si c'est une rencontre ordinaire. */
export function taleEvent(key: string): EventDef | null {
  const [id, path] = key.split('-');
  const tale = path === undefined ? undefined : TALES.find((t) => t.id === id);
  if (!tale) return null;
  const past = [...path].map(Number);
  const step = tale.steps[past.length];
  return {
    id: key, tale: id, name: tale.name, art: tale.art, text: taleText(step, past.at(-1)),
    choices: step.choices.filter(({ after }) => !after || past[after[0]] === after[1]),
  };
}
