import { upgradeById } from './upgrades';
import type { FamilyId } from './families';
import type { RunState } from './run';
import { taleEvent } from './tales';

/** Ce qu'un choix change. Tout est facultatif. */
export interface Effect {
  coins?: number;
  lives?: number;
  revives?: number;
  fragments?: number;
  /** Pouvoirs gagnés au hasard, ou montés d'un niveau si on les a déjà. */
  powers?: number;
  /** Reliques gagnées au hasard. */
  relics?: number;
  /** Famille des pouvoirs gagnés, ou liste précise. Sinon, n'importe lesquels. */
  from?: FamilyId | readonly string[];
  /** Donne le talisman d'une famille, ou un de ses pouvoirs si on l'a déjà. */
  talisman?: FamilyId;
  /** Pouvoirs possédés qui montent d'un niveau. */
  improve?: number;
  /** Pouvoirs possédés qui perdent un niveau. */
  lose?: number;
}

export interface Outcome extends Effect {
  weight: number;
  text: string;
}

export interface EventChoice {
  label: string;
  /** Ce que le joueur sait avant de choisir. */
  hint: string;
  /** Il faut posséder au moins cela. */
  needs?: { coins?: number; lives?: number; power?: boolean };
  outcomes: readonly Outcome[];
}

export interface EventDef {
  id: string;
  /** Personnage d'un peuple : on le croise plus souvent qu'un simple lieu. */
  character?: boolean;
  /** Personnage suivi de run en run, dont la rencontre est un pas de l'histoire. */
  tale?: string;
  /** Il ne parle que la langue ancienne, choix compris. */
  cryptic?: boolean;
  name: string;
  /** Ce qui est entre accolades est écrit dans l'alphabet perdu. */
  text: string;
  /** Image : « ton x,y,l,h » sur une grille de 60 × 26, avec les couleurs des icônes. */
  art: string;
  choices: readonly EventChoice[];
}

const leave: EventChoice = { label: 'Passer son chemin', hint: 'Rien ne se passe.', outcomes: [{ weight: 1, text: 'Tu reprends la route.' }] };

/** Rencontres secrètes de la carte : on ne sait laquelle qu'une fois sur place. */
export const EVENTS: readonly EventDef[] = [
  {
    id: 'cabine', name: 'La boîte qui sonne',
    text: 'Dans le désert, une cabine de verre se met à sonner. Tout le monde recule.',
    art: 'T0,23,60,3 r22,1,16,22 R36,1,2,22 b24,5,12,16 c25,6,4,6 k30,8,5,8 g31,9,3,2 G31,12,3,3 w24,2,12,2 y15,5,3,1 y14,8,4,1 y42,5,3,1 y42,8,4,1 y17,2,1,2 y42,2,1,2',
    choices: [
      { label: 'Décrocher', hint: 'Qui peut bien appeler ?', outcomes: [
        { weight: 5, text: 'Une voix dit des mots inconnus. Tu les notes tous.', fragments: 4 },
        { weight: 3, text: 'La voix rit. Quelqu\'un a posé un paquet derrière toi.', relics: 1 },
        { weight: 2, text: 'Un bruit horrible sort de la boîte. Tu tombes.', lives: -1 },
      ] },
      { label: 'L\'ouvrir de force', hint: '+20 boulons', outcomes: [{ weight: 1, text: 'La sonnerie s\'arrête. Des boulons roulent au sol.', coins: 20 }] },
    ],
  },
  {
    id: 'distributeur', name: 'Le coffre affamé',
    text: 'Un coffre clignote encore. Il a une fente pour payer, et des trésors derrière une vitre.',
    art: 'T0,23,60,3 r19,1,22,22 R39,1,2,22 k21,3,13,15 c22,4,3,4 y26,4,3,4 n30,4,3,4 o22,9,3,4 p26,9,3,4 w30,9,3,4 g22,14,11,3 y36,5,2,3 k36,10,2,1 k21,19,13,3 w20,1,18,1',
    choices: [
      { label: 'Payer', hint: '-30 boulons, +1 relique', needs: { coins: 30 }, outcomes: [{ weight: 1, text: 'Il avale tes boulons, gronde, puis lâche un trésor.', coins: -30, relics: 1 }] },
      { label: 'Le secouer', hint: 'Il peut te tomber dessus.', outcomes: [
        { weight: 1, text: 'Des dizaines de boulons en tombent.', coins: 35 },
        { weight: 1, text: 'Il te tombe dessus.', lives: -1 },
      ] },
      leave,
    ],
  },
  {
    id: 'colporteur', name: 'Le troc à trois mains',
    text: 'Un mutant à trois bras te propose un échange : un de tes pouvoirs contre une relique.',
    art: 'T0,23,60,3 N24,8,12,15 n25,2,10,8 k27,4,2,2 k31,4,2,2 r28,7,4,1 n14,11,10,3 n36,11,10,3 n36,16,8,3 y9,8,6,6 O11,10,2,2 c46,8,6,6 w48,10,2,2 n43,18,4,2 P22,9,16,2',
    choices: [
      { label: 'Accepter', hint: '-1 pouvoir, +1 relique', needs: { power: true }, outcomes: [{ weight: 1, text: 'Il te tend la relique et repart très vite.', lose: 1, relics: 1 }] },
      { label: 'Le voler', hint: 'Il a l\'air rapide.', outcomes: [
        { weight: 1, text: 'Tu repars avec ses boulons.', coins: 40 },
        { weight: 1, text: 'Il te voit. Trois mains, trois gifles.', lives: -1, coins: -10 },
      ] },
      leave,
    ],
  },
  {
    id: 'piscine', name: 'L\'eau qui luit',
    text: 'Un bassin d\'eau bleue et tiède, qui brille. Le Clergé d\'Atome vient s\'y baigner.',
    art: 'G0,9,60,17 g2,10,56,2 B4,12,52,14 b6,14,48,10 c10,16,40,6 w18,18,24,2 y26,2,8,5 k29,3,2,2 k27,5,2,1 k31,5,2,1 l12,5,1,4 l20,3,1,5 l40,4,1,4 l48,6,1,3 g8,6,1,7 g11,6,1,7',
    choices: [
      { label: 'Plonger', hint: '-1 vie, 2 pouvoirs +1', needs: { lives: 2, power: true }, outcomes: [{ weight: 1, text: 'Tu ressors en brillant. Tes pouvoirs sont plus forts.', lives: -1, improve: 2 }] },
      { label: 'Boire une gorgée', hint: 'Elle picote la langue.', outcomes: [
        { weight: 3, text: 'Une chaleur douce. Tes blessures se referment.', lives: 1 },
        { weight: 2, text: 'Tu es malade, et tu perds des boulons en chemin.', coins: -15 },
      ] },
      leave,
    ],
  },
  {
    id: 'autel', name: 'L\'autel du Courant',
    text: 'Un arbre de fer couvert d\'offrandes. Au pied, un prêtre de Saint Courant dort.',
    art: 'T0,23,60,3 G28,0,4,23 G20,4,20,2 G22,9,16,2 g24,13,12,1 g22,18,16,1 y18,5,2,3 y40,5,2,3 c16,9,1,4 c43,9,1,4 c15,12,1,2 c44,12,1,2 P7,18,12,5 t8,16,4,4 g14,17,5,4 k15,17,3,1 y44,20,3,3 y48,21,2,2 r40,20,3,3',
    choices: [
      { label: 'Faire une offrande', hint: '-20 boulons, +1 vie', needs: { coins: 20 }, outcomes: [{ weight: 1, text: 'Un frisson te parcourt. Tu te sens mieux.', coins: -20, lives: 1 }] },
      { label: 'Voler les offrandes', hint: 'Le prêtre dort à côté.', outcomes: [
        { weight: 3, text: 'Personne ne t\'a vu. Tes poches sont pleines.', coins: 45 },
        { weight: 2, text: 'Un éclair te touche. Le prêtre ouvre un oeil.', lives: -1 },
      ] },
      leave,
    ],
  },
  {
    id: 'bus', name: 'Le long char jaune',
    text: 'Un long char jaune est coincé dans le sable. Quelque chose gratte à l\'intérieur.',
    art: 'T0,21,60,5 y8,5,44,14 O8,17,44,2 o8,5,44,1 b11,8,6,5 b19,8,6,5 b27,8,6,5 b35,8,6,5 k43,8,6,11 k14,17,7,6 k38,17,7,6 G16,19,3,2 G40,19,3,2 r29,10,1,1 r31,10,1,1 w49,14,2,2 t0,20,14,2',
    choices: [
      { label: 'Ouvrir la porte', hint: 'Ça gratte plus fort.', outcomes: [
        { weight: 3, text: 'Un chat s\'enfuit. Il dormait sur une relique.', relics: 1 },
        { weight: 2, text: 'Une bête te mord et s\'enfuit. Il reste quelques boulons.', lives: -1, coins: 15 },
      ] },
      { label: 'Démonter les roues', hint: '+20 boulons', outcomes: [{ weight: 1, text: 'Tu vends les roues. Ça gratte toujours.', coins: 20 }] },
    ],
  },
  {
    id: 'ecran', name: 'La vitre qui demande',
    text: 'Une vitre s\'allume et pose une question. Personne ne sait la lire. {Accepter les cookies ?}',
    art: 'T0,23,60,3 k14,1,32,17 G15,2,30,15 B16,3,28,13 w20,5,20,1 w20,7,14,1 n19,11,9,3 r31,11,9,3 G27,18,6,5 P4,19,5,4 t5,17,3,3 P11,20,5,3 t12,18,3,3 P44,20,5,3 t45,18,3,3 P51,19,5,4 t52,17,3,3',
    choices: [
      { label: 'Toucher le signe vert', hint: '+1 relique, -15 boulons', outcomes: [{ weight: 1, text: 'La vitre fait un petit bruit joyeux. Une trappe s\'ouvre.', relics: 1, coins: -15 }] },
      { label: 'Toucher le signe rouge', hint: '+3 fragments', outcomes: [{ weight: 1, text: 'La vitre s\'éteint. Tu notes les signes gravés dessous.', fragments: 3 }] },
    ],
  },
  {
    id: 'ambulance', name: 'Le char blanc',
    text: 'Un char blanc, portes ouvertes. Dedans, des bandages et une machine à deux poignées.',
    art: 'T0,22,60,4 w8,4,34,15 g8,17,34,2 w42,9,10,10 b44,10,6,4 r8,13,44,2 r18,6,4,6 r17,8,6,2 b28,1,6,3 r34,1,4,3 k13,17,7,6 k41,17,7,6 G15,19,3,2 G43,19,3,2 k0,6,8,12 r2,10,5,5 y3,11,3,1 y4,12,1,2',
    choices: [
      { label: 'Emporter la machine', hint: '-1 vie, +1 défibrillateur', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Tu l\'essaies sur toi. Le choc fait mal, mais elle marche.', lives: -1, revives: 1 }] },
      { label: 'Se soigner', hint: '+1 vie', outcomes: [{ weight: 1, text: 'Les bandages sont vieux, mais propres.', lives: 1 }] },
    ],
  },

  {
    id: 'escalier', name: 'L\'escalier qui marche',
    text: 'Un escalier de fer descend tout seul. Un vieux le monte sans jamais arriver en haut.',
    art: 'T0,23,60,3 G8,20,10,3 G16,17,10,6 G24,14,10,9 G32,11,10,12 G40,8,12,15 g8,20,10,1 g16,17,10,1 g24,14,10,1 g32,11,10,1 g40,8,12,1 k6,14,2,7 k14,11,2,3 k22,8,2,3 k30,5,2,3 k38,2,2,3 t27,5,4,4 w26,4,6,2 P26,9,6,5 y52,3,4,2',
    choices: [
      { label: 'Marcher avec lui', hint: 'Il a l\'air heureux.', outcomes: [
        { weight: 3, text: 'Vous parlez longtemps. Tu te sens mieux.', lives: 1 },
        { weight: 2, text: 'Ta botte se coince, et tu perds des boulons.', coins: -15 },
      ] },
      { label: 'Fouiller les marches', hint: '+20 boulons', outcomes: [{ weight: 1, text: 'Des boulons sont coincés entre les marches.', coins: 20 }] },
    ],
  },
  {
    id: 'visages', name: 'La boîte à visages',
    text: 'Une cabine avec un rideau. Un éclair blanc, et elle te donne quatre petits portraits de toi.',
    art: 'T0,23,60,3 b16,2,28,21 B16,2,28,3 k20,7,12,16 P20,7,5,10 p21,7,1,10 p23,7,1,10 G26,19,5,2 g28,21,1,2 w35,8,6,13 k36,9,4,2 t36,9,4,2 k36,12,4,2 t36,12,4,2 k36,15,4,2 t36,15,4,2 k36,18,4,2 t36,18,4,2 y18,3,24,1',
    choices: [
      { label: 'En garder un sur toi', hint: '1 pouvoir de Mutation', outcomes: [{ weight: 1, text: 'Le lendemain, tu ne lui ressembles plus tout à fait.', powers: 1, from: 'chair' }] },
      { label: 'Les vendre', hint: '+25 boulons', outcomes: [{ weight: 1, text: 'On se les arrache. Personne n\'en a jamais vu d\'aussi ressemblants.', coins: 25 }] },
    ],
  },
  {
    id: 'serpent', name: 'Le train de cages',
    text: 'Cent cages à roues, rangées l\'une dans l\'autre. La première a une fente pour un boulon.',
    art: 'T0,23,60,3 g6,8,16,9 G7,9,14,7 g14,8,16,9 G15,9,14,7 g22,8,16,9 G23,9,14,7 g30,8,16,9 G31,9,14,7 r28,7,3,2 r44,7,4,2 k46,7,1,1 k8,19,3,3 k18,19,3,3 k26,19,3,3 k34,19,3,3 k42,19,3,3 g8,17,36,1 y52,20,3,2',
    choices: [
      { label: 'Mettre des boulons', hint: '-10 boulons, 1 pouvoir', needs: { coins: 10 }, outcomes: [{ weight: 1, text: 'Clac. Une cage se détache. Il y avait un pouvoir au fond.', coins: -10, powers: 1 }] },
      { label: 'Pousser tout le train', hint: 'Il y a une pente.', outcomes: [
        { weight: 1, text: 'Il casse un mur. Derrière, un trésor.', relics: 1 },
        { weight: 1, text: 'Il redescend la pente, et te roule dessus.', lives: -1 },
      ] },
      leave,
    ],
  },
  {
    id: 'manege', name: 'Les bêtes qui tournent',
    text: 'Des chevaux de bois tournent en rond, en musique. Il n\'y a personne autour.',
    art: 'T0,23,60,3 r12,1,36,5 y16,1,4,5 y24,1,4,5 y32,1,4,5 y40,1,4,5 R12,6,36,1 g18,7,1,14 g30,7,1,14 g42,7,1,14 w13,12,9,4 w20,9,4,4 w14,16,1,4 w20,16,1,4 m25,14,9,4 m32,11,4,4 m26,18,1,3 m32,18,1,3 c37,12,9,4 c44,9,4,4 c38,16,1,4 c44,16,1,4 O12,21,36,2',
    choices: [
      { label: 'Monter le blanc', hint: '-1 vie, 3 pouvoirs +1', needs: { lives: 2, power: true }, outcomes: [{ weight: 1, text: 'Tu descends malade, mais plus fort.', lives: -1, improve: 3 }] },
      { label: 'Écouter la musique', hint: '1 pouvoir d\'Horloger', outcomes: [{ weight: 1, text: 'Tu apprends à compter les temps.', powers: 1, from: 'horloge' }] },
    ],
  },
  {
    id: 'guide', name: 'La vitre qui guide',
    text: 'Dans un vieux char, une petite vitre te parle. {Faites demi-tour. Vous êtes arrivé.}',
    art: 'T0,23,60,3 G6,10,48,13 g6,10,48,1 k10,13,18,8 c20,3,18,12 k21,4,16,10 n22,5,14,8 w28,5,2,8 w22,9,14,1 r28,8,3,3 G28,15,2,3 k40,13,10,10 G42,15,6,6 k44,17,2,2',
    choices: [
      { label: 'Faire demi-tour', hint: 'Elle a l\'air sûre.', outcomes: [
        { weight: 3, text: 'Il y a un coffre juste derrière toi.', coins: 35, fragments: 2 },
        { weight: 2, text: '{Recalcul en cours.} Tu tournes en rond toute la journée.', coins: -10, fragments: 3 },
      ] },
      { label: 'La décoller', hint: '1 pouvoir', outcomes: [{ weight: 1, text: 'Elle continue de parler dans ton sac.', powers: 1 }] },
    ],
  },
  {
    id: 'pince', name: 'La pince et les peluches',
    text: 'Une boîte de verre pleine de petites bêtes en tissu. Au-dessus pend une pince de fer.',
    art: 'T0,23,60,3 r18,0,24,23 R40,0,2,23 b20,3,20,12 g29,3,2,4 g27,7,6,1 g27,8,1,2 g32,8,1,2 m21,11,4,4 y25,12,4,3 n30,11,4,4 o35,12,4,3 p23,9,3,3 k21,12,1,1 k31,12,1,1 k18,16,22,2 g22,15,2,2 y27,15,2,2 k24,19,8,3',
    choices: [
      { label: 'Essayer la pince', hint: '-15 boulons, un pari', needs: { coins: 15 }, outcomes: [
        { weight: 3, text: 'Elle attrape une bête en tissu. Une relique est cousue dedans.', coins: -15, relics: 1 },
        { weight: 2, text: 'Elle lâche tout au dernier moment.', coins: -15, fragments: 1 },
      ] },
      { label: 'Briser le verre', hint: '-1 vie, 1 relique', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Tu te coupes, mais la relique est à toi.', lives: -1, relics: 1 }] },
      leave,
    ],
  },
  {
    id: 'mannequins', name: 'Les gens sans visage',
    text: 'Trente personnes bien habillées derrière une vitre. Elles n\'ont pas de visage et ne bougent pas.',
    art: 'T0,23,60,3 B2,2,56,21 b3,3,54,19 w8,6,4,5 r6,11,8,8 k7,19,2,4 k11,19,2,4 w20,6,4,5 y18,11,8,8 k19,19,2,4 k23,19,2,4 w32,6,4,5 n30,11,8,8 k31,19,2,4 k35,19,2,4 w44,6,4,5 p42,11,8,8 k43,19,2,4 k47,19,2,4 c4,4,2,8 c54,14,2,7',
    choices: [
      { label: 'Échanger ta veste', hint: '-1 pouvoir, 2 nouveaux', needs: { power: true }, outcomes: [{ weight: 1, text: 'La nouvelle te va très bien. Ses poches ne sont pas vides.', lose: 1, powers: 2 }] },
      { label: 'Leur faire les poches', hint: 'Personne ne bouge.', outcomes: [
        { weight: 2, text: 'Des étiquettes, et quelques boulons.', coins: 25, fragments: 2 },
        { weight: 1, text: 'L\'une d\'elles te tombe dessus.', lives: -1 },
      ] },
      { label: 'Leur parler', hint: '+2 fragments', outcomes: [{ weight: 1, text: 'Elles écoutent bien. Tu retiens deux signes écrits sur leurs vestes.', fragments: 2 }] },
    ],
  },

  // --- Personnages : un par famille, et deux pour la Forge ---
  {
    id: 'volta', character: true, name: 'Soeur Volta',
    text: 'Une prêtresse de Saint Courant tient un fil nu. "Touche-le, si tu as la foi."',
    art: 'T0,23,60,3 B22,12,16,12 b24,12,12,12 w27,12,6,12 t26,4,8,8 k28,7,1,1 k32,7,1,1 R28,9,4,1 w24,3,12,2 w23,4,3,9 w34,4,3,9 y20,0,1,4 y25,0,1,3 y30,0,1,3 y35,0,1,3 y40,0,1,4 t38,14,6,2 y44,11,1,8 y45,10,2,2 y46,17,3,1 y47,8,1,2 c12,6,1,5 c10,10,3,1 c10,11,1,4',
    choices: [
      { label: 'Toucher le fil', hint: '-1 vie, 2 pouvoirs', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Le choc te jette au sol. Elle applaudit.', lives: -1, powers: 2, from: 'courant' }] },
      { label: 'Prier avec elle', hint: 'Talisman du Courant', outcomes: [{ weight: 1, text: 'Vous chantez ensemble. Elle te donne sa petite idole.', talisman: 'courant' }] },
    ],
  },
  {
    id: 'kerosene', character: true, name: 'Kérosène',
    text: 'Une pilote des Brûleurs s\'arrête à côté de toi. "On fait la course ?"',
    art: 'T0,23,60,3 R12,14,36,7 r12,13,36,3 k14,18,8,8 g16,20,4,4 k38,18,8,8 g40,20,4,4 y46,15,3,2 T26,8,8,6 t26,2,8,7 k25,4,10,3 o26,4,3,2 o31,4,3,2 r25,0,10,2 r33,1,8,2 G6,15,6,2 o2,14,4,3 y0,15,3,1',
    choices: [
      { label: 'Faire la course', hint: 'Elle conduit très vite.', outcomes: [
        { weight: 3, text: 'Tu gagnes de justesse. Elle te donne ses trophées.', powers: 2, from: 'brasier' },
        { weight: 2, text: 'Tu finis dans un mur.', lives: -1 },
      ] },
      { label: 'Saluer le convoi', hint: 'Talisman des Brûleurs', outcomes: [{ weight: 1, text: 'Elle t\'offre le crâne accroché à son char.', talisman: 'brasier' }] },
    ],
  },
  {
    id: 'moisie', character: true, name: 'Mère Moisie',
    text: 'Une femme couverte de champignons te parle doucement. Elle t\'en propose un.',
    art: 'T0,23,60,3 T22,8,16,16 t24,8,3,15 k26,12,2,2 k32,12,2,2 k27,17,6,2 m17,4,12,4 M17,7,12,1 w20,5,2,1 w25,5,2,1 m30,1,14,5 M30,5,14,1 w33,2,3,1 w39,3,2,1 T35,6,3,4 m12,14,8,3 T15,17,2,6 m42,15,8,3 T45,18,2,5 n20,21,3,2 n38,21,4,2',
    choices: [
      { label: 'Goûter un champignon', hint: '1 pouvoir, et un pari', outcomes: [
        { weight: 1, text: 'C\'est bon, et tu te sens plus fort.', powers: 1, from: 'souche', lives: 1 },
        { weight: 1, text: 'Tu dors trois jours. On t\'a pris des boulons.', powers: 1, from: 'souche', coins: -15 },
      ] },
      { label: 'Demander une pousse', hint: 'Talisman de la Souche', outcomes: [{ weight: 1, text: 'Elle en coupe une pour toi, avec soin.', talisman: 'souche' }] },
    ],
  },
  {
    id: 'duplicata', character: true, name: 'Frère Duplicata',
    text: 'Un moine recopie des signes du matin au soir. Il n\'a presque plus d\'encre.',
    art: 'T0,23,60,3 P22,10,14,14 p24,10,3,13 t25,3,8,7 T25,2,8,2 k26,5,3,2 k30,5,3,2 w26,5,1,1 w30,5,1,1 g38,14,18,9 G38,14,18,2 k41,17,12,2 w42,8,10,6 k44,10,2,3 k47,9,1,4 k49,10,1,3 w6,20,9,3 w5,17,9,3 w7,14,9,3 g5,19,9,1 g7,16,9,1',
    choices: [
      { label: 'Payer l\'encre', hint: '-20 boulons, 1 pouvoir', needs: { coins: 20 }, outcomes: [{ weight: 1, text: 'Il te remercie et t\'apprend un de ses tours.', coins: -20, powers: 1, from: 'atelier' }] },
      { label: 'Signer le registre', hint: 'Talisman des Copistes', outcomes: [{ weight: 1, text: 'Tu signes ton nom. Il te donne son tampon.', talisman: 'atelier' }] },
      { label: 'Voler une page', hint: '+3 fragments', outcomes: [{ weight: 1, text: 'Il ne dit rien. Il en a déjà une copie.', fragments: 3 }] },
    ],
  },
  {
    id: 'agio', character: true, name: 'Dame Agio',
    text: 'La patronne du Comptoir te regarde de la tête aux pieds. "Tout se vend. Et toi ?"',
    art: 'T0,23,60,3 O20,11,16,13 y22,12,2,11 y32,12,2,11 t23,3,10,8 k25,5,2,2 k29,5,2,2 w24,8,8,2 k26,8,1,2 k28,8,1,2 k30,8,1,2 O21,1,14,3 y27,0,2,2 g46,4,1,16 g39,5,15,1 g38,6,1,4 g54,6,1,6 y36,10,6,2 y51,12,7,2 y52,10,2,2 y55,10,2,2 y8,20,4,3 y11,18,4,5 y5,21,3,2',
    choices: [
      { label: 'Emprunter', hint: '+50 boulons, -1 vie', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Elle prend une goutte de sang en garantie.', coins: 50, lives: -1 }] },
      { label: 'Faire affaire', hint: '-20 boulons, 1 pouvoir', needs: { coins: 20 }, outcomes: [{ weight: 1, text: 'Vous êtes tous les deux contents. C\'est rare.', coins: -20, powers: 1, from: 'comptoir' }] },
      { label: 'Signer le pacte', hint: 'Talisman du Comptoir', outcomes: [{ weight: 1, text: 'Tu signes sans tout lire. Elle sourit.', talisman: 'comptoir' }] },
    ],
  },
  {
    id: 'geiger', character: true, name: 'Père Geiger',
    text: 'Un prêtre du Clergé d\'Atome s\'approche. La boîte à son cou crépite sans arrêt.',
    art: 'T0,23,60,3 y20,9,18,15 k20,12,18,2 k20,19,18,2 l24,1,10,8 L24,7,10,2 k26,4,2,2 k30,4,2,2 k27,7,4,1 y22,0,14,2 k28,0,2,1 l40,11,3,3 g41,6,1,18 l40,3,3,3 l38,4,1,1 l44,4,1,1 l12,8,1,2 l15,4,1,2 l9,14,1,2 l49,8,1,2 l52,14,1,2 l47,1,1,2 G14,17,5,6 g15,18,3,2 r15,21,1,1',
    choices: [
      { label: 'Recevoir sa bénédiction', hint: '-1 vie, 2 pouvoirs', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Il te verse de l\'eau qui brille sur la tête. Ça brûle.', lives: -1, powers: 2, from: 'atome' }] },
      { label: 'Toucher l\'os sacré', hint: 'Talisman d\'Atome', outcomes: [{ weight: 1, text: 'L\'os brille dans ta main. Il te le confie.', talisman: 'atome' }] },
    ],
  },
  {
    id: 'osselet', character: true, name: 'Osselet, fondeur de balles',
    text: 'Un enfant du village polit une balle presque aussi grosse que lui.',
    art: 'T0,23,60,3 t14,8,7,6 T13,6,9,3 k15,10,1,1 k18,10,1,1 r16,12,3,1 N13,14,9,9 t21,15,7,2 t21,18,7,2 w30,3,16,20 w28,6,20,14 g30,18,16,4 g42,8,5,11 G33,9,3,2 G39,14,3,2 G34,16,2,2 y31,5,4,2 o50,18,8,5 y52,16,4,4 r50,21,8,2',
    choices: [
      { label: 'Acheter une balle', hint: '-20 boulons, 1 pouvoir', needs: { coins: 20 }, outcomes: [{ weight: 1, text: '"C\'est ma meilleure", dit-il.', coins: -20, powers: 1, from: ['boule', 'clous', 'toupie'] }] },
      { label: 'Jouer contre lui', hint: 'Il joue très bien.', outcomes: [
        { weight: 1, text: 'Tu gagnes. Il te paie sans discuter.', coins: 35 },
        { weight: 1, text: 'Il gagne. Tu paies.', coins: -15 },
      ] },
      { label: 'L\'aider à la forge', hint: 'Talisman de la Forge', outcomes: [{ weight: 1, text: 'Pour te remercier, il te donne un vieux marteau.', talisman: 'forge' }] },
    ],
  },
  {
    id: 'batte', character: true, name: 'Mémé Batte',
    text: 'La plus vieille joueuse du village. Personne n\'a cassé plus de murs qu\'elle.',
    art: 'T0,23,60,3 N22,11,14,13 n24,11,3,12 t24,3,10,8 w23,1,12,3 w22,3,3,5 w33,3,3,5 k26,6,2,1 k30,6,2,1 T27,9,4,1 t36,13,5,2 T40,11,2,8 w38,4,18,6 g38,8,18,2 G40,10,2,2 G44,10,2,2 G48,10,2,2 G52,10,2,2 r38,4,2,6 r54,4,2,6 B6,17,7,6 r8,19,7,4',
    choices: [
      { label: 'Prendre une leçon', hint: '-1 vie, 2 pouvoirs', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Tu as mal partout, mais tu joues mieux.', lives: -1, powers: 2, from: ['ressort', 'bord', 'parechocs', 'bras'] }] },
      { label: 'Porter son sac', hint: '1 pouvoir', outcomes: [{ weight: 1, text: 'Il est très lourd. Elle te montre un geste en chemin.', powers: 1, from: ['ressort', 'bord', 'parechocs'] }] },
    ],
  },
  {
    id: 'tantot', character: true, name: 'Maître Tantôt',
    text: 'Un Horloger entouré de montres. Aucune ne donne la même heure.',
    art: 'T0,23,60,3 P22,10,14,14 p22,10,3,13 y28,12,2,2 y28,16,2,2 t25,3,8,7 k24,1,10,2 k26,0,6,2 k26,5,2,2 k30,5,2,2 w26,8,6,2 y40,6,14,14 w42,8,10,10 k46,9,2,5 k47,13,4,1 y45,3,4,3 y8,5,8,1 p9,6,6,5 y11,11,2,3 p9,14,6,5 y8,19,8,1',
    choices: [
      { label: 'Vendre une heure', hint: '-1 vie, 2 pouvoirs', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'D\'un coup, tu te sens plus vieux.', lives: -1, powers: 2, from: 'horloge' }] },
      { label: 'Régler sa montre', hint: 'Talisman des Horlogers', outcomes: [{ weight: 1, text: 'Rien à faire, elle est cassée. Il te l\'offre.', talisman: 'horloge' }] },
      { label: 'Lui demander l\'avenir', hint: '+3 fragments', outcomes: [{ weight: 1, text: 'Il parle longtemps. Tu notes tout.', fragments: 3 }] },
    ],
  },
  {
    id: 'couture', character: true, name: 'Docteur Couture',
    text: 'Un docteur à cinq bras te montre son lit. "Je te change quelque chose ?"',
    art: 'T0,23,60,3 w22,10,14,14 g27,10,4,13 r24,13,2,2 t25,2,8,8 k26,4,3,3 k30,4,2,2 c27,5,1,1 R26,8,6,1 g24,1,10,2 t12,9,11,2 t10,14,13,2 t15,19,8,2 t35,10,12,2 t35,16,10,2 g47,5,1,7 g44,16,6,1 r8,13,3,4 n10,7,3,3 k44,20,14,1 b46,17,3,3 l50,15,3,5 m54,17,3,3',
    choices: [
      { label: 'S\'allonger', hint: '1 pouvoir, et un pari', outcomes: [
        { weight: 3, text: 'Tu te réveilles avec quelque chose en plus.', powers: 1, from: 'chair' },
        { weight: 2, text: 'Tu te réveilles très changé, et ça fait mal.', powers: 2, from: 'chair', lives: -1 },
      ] },
      { label: 'Donner son sang', hint: '+30 boulons, -1 vie', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Il remplit une bouteille et te paie bien.', coins: 30, lives: -1 }] },
      { label: 'Prendre le totem', hint: 'Talisman des Mutations', outcomes: [{ weight: 1, text: 'Il est tiède. Le docteur te le laisse.', talisman: 'chair' }] },
    ],
  },

  {
    id: 'brume', character: true, name: 'La Dame de Brume',
    text: 'Une dame flotte à un doigt du sol. "Enfin quelqu\'un qui me voit", dit-elle.',
    art: 'T0,23,60,3 w25,3,10,2 w23,5,14,12 w24,17,3,3 w29,17,3,4 w34,17,3,3 g35,6,2,11 k27,8,2,3 k32,8,2,3 g19,9,4,2 g37,9,4,2 T8,17,10,2 T9,19,1,4 T16,19,1,4 w10,13,1,4 y10,11,1,2 w14,14,1,3 y14,12,1,2 T43,17,11,2 T44,19,1,4 T52,19,1,4 t45,15,7,2 k46,15,1,1 k48,15,1,1 k50,15,1,1 c21,2,1,2 c39,1,1,2 c41,13,1,2',
    choices: [
      { label: 'Lui tenir la main', hint: '1 pouvoir, et un pari', outcomes: [
        { weight: 3, text: 'Elle est froide. Ta main traverse la table.', powers: 1, from: 'spectre' },
        { weight: 2, text: 'Tu la serres trop longtemps. Une partie de toi reste avec elle.', powers: 2, from: 'spectre', lives: -1 },
      ] },
      { label: 'L\'écouter', hint: '+3 fragments', outcomes: [{ weight: 1, text: 'Elle répète : {Je suis encore là.} Tu notes tout.', fragments: 3 }] },
      { label: 'Souffler sa bougie', hint: 'Talisman des Passe-murs', outcomes: [{ weight: 1, text: 'Elle rit, et te la donne. La mèche est glacée.', talisman: 'spectre' }] },
    ],
  },
  {
    id: 'sifflet', character: true, name: 'Le Grand Sifflet',
    text: 'Le prêtre du Bounce siffle, et la foule se tait. "Montre-nous ton plus beau lancer."',
    art: 'T0,23,60,3 w24,10,12,14 k26,10,2,14 k30,10,2,14 k34,10,2,14 t26,3,8,7 k28,5,1,1 k31,5,1,1 T25,1,10,3 g31,7,5,2 g35,6,2,2 t18,8,3,10 w16,2,7,7 T18,8,3,2 r17,3,5,5 y44,6,4,4 y49,3,2,2 y41,3,2,2 P2,16,6,7 t3,13,4,4 P10,17,5,6 t11,14,3,3 P50,17,6,6 t51,14,4,4',
    choices: [
      { label: 'Lancer devant tous', hint: 'Il compte les rebonds.', outcomes: [
        { weight: 3, text: 'Neuf rebonds de suite. La foule crie ton nom.', powers: 2, from: 'rebond' },
        { weight: 2, text: 'Ta balle roule sous une charrette. On rit, puis on t\'aide.', powers: 1, from: 'rebond', coins: -10 },
      ] },
      { label: 'Prier avec lui', hint: 'Talisman du Bounce', outcomes: [{ weight: 1, text: 'Il te donne son chapelet.', talisman: 'rebond' }] },
    ],
  },
  {
    id: 'veuve', character: true, name: 'La Veuve Ortie',
    text: 'Elle donne des reliques maudites. "Elles sont très fortes", dit-elle. "Mais tout a un prix."',
    art: 'T0,23,60,3 P24,4,13,19 p25,3,11,4 k27,6,7,7 t28,7,5,5 r29,8,1,1 r31,8,1,1 k28,10,5,1 P20,12,21,11 T4,16,14,7 t4,16,14,1 r6,12,3,4 y11,11,2,5 w14,13,3,3 k15,14,1,1 T43,16,14,7 t43,16,14,1 o46,11,3,5 m51,12,4,4 k52,13,2,2 y1,3,2,4 y57,3,2,4',
    choices: [
      { label: 'En prendre une', hint: '1 maudite, au hasard', outcomes: [{ weight: 1, text: '"Bon courage", dit-elle en souriant.', relics: 1, from: 'maudit' }] },
      { label: 'En prendre deux', hint: '2 maudites, -1 vie', needs: { lives: 2 }, outcomes: [{ weight: 1, text: 'Tes mains tremblent en les prenant.', relics: 2, from: 'maudit', lives: -1 }] },
      { label: 'Refuser', hint: '+15 boulons', outcomes: [{ weight: 1, text: '"Tu es prudent", dit-elle. Elle te donne quelques boulons.', coins: 15 }] },
    ],
  },
  // --- Ceux qui parlent la langue ancienne ---
  {
    id: 'repondeur', cryptic: true, name: 'La Voix du Mur',
    text: 'Une voix polie sort d\'un mur. {Pour une vie, tapez 1. Pour 40 boulons, tapez 2. Ne tapez pas 3.}',
    art: 'G0,0,60,26 g2,2,56,1 k20,3,20,20 g21,4,18,18 k23,6,14,5 n24,7,8,1 n24,9,5,1 w23,13,3,2 w28,13,3,2 w33,13,3,2 w23,17,3,2 w28,17,3,2 w33,17,3,2 r37,13,1,2 T0,23,60,3 k8,8,1,6 k50,5,1,9',
    choices: [
      { label: '{Taper 2}', hint: '{40 boulons}', outcomes: [{ weight: 1, text: '{Merci de votre confiance.}', coins: 40, fragments: 1 }] },
      { label: '{Taper 3}', hint: '{Danger}', outcomes: [{ weight: 1, text: '{Je vous avais prévenu.} Le mur t\'envoie une décharge.', lives: -1, fragments: 3 }] },
      { label: '{Taper 1}', hint: '{1 vie}', outcomes: [{ weight: 1, text: '{Votre vie est importante.}', lives: 1, fragments: 1 }] },
    ],
  },
  {
    id: 'guichetier', cryptic: true, name: "L'Homme au Guichet",
    text: 'Derrière une vitre, un homme sourit sans bouger. {Vous avez le numéro 47. Nous servons le 12. Il faut attendre.}',
    art: 'T0,23,60,3 t6,12,48,11 T6,12,48,2 k14,2,32,10 B15,3,30,9 t26,3,8,7 k28,5,1,1 k31,5,1,1 w28,8,4,1 k24,10,12,2 r29,10,2,2 w40,9,5,3 r41,10,3,1 k48,2,9,6 r49,3,3,4 r53,3,3,4 y10,10,3,2',
    choices: [
      { label: '{Passer devant}', hint: '{Interdit}', outcomes: [{ weight: 1, text: '{Au bout de la file !} Il te tamponne le front.', lives: -1, fragments: 2 }] },
      { label: '{Attendre}', hint: '{Vous serez remboursé}', outcomes: [{ weight: 1, text: '{Numéro 47 ! Voici votre colis.}', relics: 1, fragments: 1 }] },
      { label: '{Se plaindre}', hint: '{Formulaire 28}', outcomes: [{ weight: 1, text: '{Signez ici, ici et ici.} Tu repars avec 28 feuilles.', fragments: 6, coins: -10 }] },
    ],
  },
  {
    id: 'speakerine', cryptic: true, name: 'La Dame de Verre',
    text: 'Une femme te parle dans une vitre allumée. {Une seule boîte est piégée : la rouge. La verte soigne vos pouvoirs.}',
    art: 'T0,23,60,3 T14,1,32,19 k16,3,28,15 b17,4,26,13 t26,6,8,8 T25,5,10,2 k28,9,1,1 k31,9,1,1 r29,12,2,1 m24,14,12,3 c18,5,3,1 r4,18,7,5 n24,20,7,4 b49,18,7,5 w4,18,7,1 w24,20,7,1 w49,18,7,1',
    choices: [
      { label: '{La boîte rouge}', hint: '{Piège}', outcomes: [{ weight: 1, text: '{Dommage !} Elle rit sans bruit.', lives: -1, coins: -10, fragments: 3 }] },
      { label: '{La boîte bleue}', hint: '{1 pouvoir}', outcomes: [{ weight: 1, text: '{Bravo ! À la semaine prochaine.}', powers: 1, fragments: 1 }] },
      { label: '{La boîte verte}', hint: '{2 pouvoirs montent}', outcomes: [{ weight: 1, text: '{Félicitations, vous avez gagné !}', improve: 2, fragments: 1 }] },
    ],
  },
  {
    id: 'gardien', cryptic: true, name: 'Le Gardien Têtu',
    text: 'Un tas de fer barre une porte. {Le code est 7 fois 6. Vous avez un seul essai.}',
    art: 'G0,0,60,23 T0,23,60,3 k22,1,16,22 g23,2,14,21 y34,12,2,2 g4,8,12,12 k6,10,8,4 r7,11,2,2 r11,11,2,2 k5,20,3,3 k12,20,3,3 y9,5,2,3 k44,7,9,12 w45,8,2,2 w48,8,2,2 w51,8,1,2 w45,11,2,2 w48,11,2,2 w45,14,2,2 w48,14,2,2',
    choices: [
      { label: '{36}', hint: '{Entrer ce code}', outcomes: [{ weight: 1, text: '{Code faux.} Une main de fer te repousse.', lives: -1, fragments: 2 }] },
      { label: '{42}', hint: '{Entrer ce code}', outcomes: [{ weight: 1, text: '{Bienvenue.} La porte garde un trésor.', relics: 1, coins: 25 }] },
      { label: '{48}', hint: '{Entrer ce code}', outcomes: [{ weight: 1, text: '{Code faux.} Il te prend une poignée de boulons.', coins: -25, fragments: 2 }] },
    ],
  },
];

/** Familles dont une rencontre donne des objets : absentes de la run, elle n'a pas lieu. */
export const familiesOf = (e: EventDef): FamilyId[] =>
  e.choices.flatMap((c) => c.outcomes).flatMap((o) => [o.talisman, typeof o.from === 'string' ? o.from : undefined]).filter((f) => f !== undefined);

export const eventById = (id: string): EventDef => taleEvent(id) ?? EVENTS.find((e) => e.id === id)!;

export function canChoose(run: RunState, choice: EventChoice): boolean {
  const n = choice.needs;
  if (!n) return true;
  if (n.power && !Object.keys(run.owned).some((id) => upgradeById(id).kind === 'pouvoir')) return false;
  return run.coins >= (n.coins ?? 0) && run.lives >= (n.lives ?? 0);
}
