import type { FamilyId } from './families';
import type { Stats } from './upgrades';

/** Paliers : nombre d'objets différents d'une même famille, pouvoirs et reliques confondus. Le dernier demande la famille entière. */
export const TIERS = [3, 6, 8, 9] as const;

export interface Synergy {
  desc: string;
  /** Effet sur le combat. Les effets du Comptoir hors combat se lisent dans run.ts. */
  apply?: (s: Stats) => void;
}

type Four = readonly [Synergy, Synergy, Synergy, Synergy];

export const SYNERGIES: Record<FamilyId, Four> = {
  courant: [
    { desc: 'La foudre touche 1 brique de plus.', apply: (s) => { s.arcJumps += 1; } },
    { desc: 'La foudre fait 2 fois plus de dégâts.', apply: (s) => { s.arcDamage *= 2; } },
    { desc: 'Un orage de plus : 6 éclairs toutes les 4 s.', apply: (s) => { s.storm += 6; } },
    { desc: 'Chaque choc de balle appelle 2 éclairs de plus.', apply: (s) => { s.hitArcs += 2; } },
  ],
  brasier: [
    { desc: 'Tes chocs ont 20 % de chance de plus de mettre le feu.', apply: (s) => { s.igniteChance += 0.2; } },
    { desc: 'Le feu brûle 2 fois plus fort et se propage.', apply: (s) => { s.burnDamage *= 2; s.spreadChance += 0.15; } },
    { desc: 'Une brique en feu explose quand elle casse.', apply: (s) => { s.burnBlast = true; } },
    { desc: 'Chaque choc met le feu. Explosions 3 fois plus fortes.', apply: (s) => { s.igniteChance += 1; s.blastScale *= 3; } },
  ],
  souche: [
    { desc: 'Une spore fait 2 dégâts de plus.', apply: (s) => { s.sporeDamage += 2; } },
    { desc: 'Tu lances 1 balle de plus.', apply: (s) => { s.serveBalls += 1; } },
    { desc: 'Une spore perdue sur 2 remonte.', apply: (s) => { s.sporeBack += 0.5; } },
    { desc: 'Chaque brique cassée lâche une spore. Spores 3 fois plus fortes.', apply: (s) => { s.sporeChance += 1; s.sporeDamage *= 3; } },
  ],
  atelier: [
    { desc: 'Chaque renvoi lance 2 tirs de plus.', apply: (s) => { s.staples += 2; } },
    { desc: 'Un tir fait 2 fois plus de dégâts.', apply: (s) => { s.shotDamage *= 2; } },
    { desc: 'La raquette tire toute seule, 4 fois par seconde.', apply: (s) => { s.printer += 3; } },
    { desc: 'Tirs 3 fois plus forts. Ils traversent 3 briques cassées.', apply: (s) => { s.shotDamage *= 3; s.shotPierce += 3; } },
  ],
  comptoir: [
    { desc: '+10 boulons après chaque combat.' },
    { desc: '1 relance gratuite de plus à chaque butin.' },
    { desc: 'Au marché, tout coûte 2 fois moins.' },
    { desc: '+1 dégât par choc pour chaque lot de 10 boulons.', apply: (s) => { s.goldDamage += 1; } },
  ],
  atome: [
    { desc: 'Au début du niveau, chaque brique a 1 dose de plus.', apply: (s) => { s.baptism += 1; } },
    { desc: 'Une dose ajoute 2 dégâts au lieu de 1.', apply: (s) => { s.dosePower += 1; } },
    { desc: 'Deux bombes de plus toutes les 14 s.', apply: (s) => { s.reactor += 2; } },
    { desc: 'Une brique cassée sur 3 saute comme une bombe.', apply: (s) => { s.nukeChance += 1 / 3; } },
  ],
  forge: [
    { desc: 'Balle : +1 dégât par choc.', apply: (s) => { s.damage += 1; } },
    { desc: 'Ta raquette est 25 % plus large.', apply: (s) => { s.paddleW *= 1.25; } },
    { desc: 'Tes balles traversent 3 briques cassées.', apply: (s) => { s.pierce += 3; } },
    { desc: 'Les dégâts de tes balles sont triplés.', apply: (s) => { s.damageScale *= 3; } },
  ],
  horloge: [
    { desc: 'Tes minuteries vont 25 % plus vite.', apply: (s) => { s.clockRate += 0.25; } },
    { desc: 'La surchauffe commence 20 s plus tôt.', apply: (s) => { s.earlyHeat += 20; } },
    { desc: 'Par niveau, ta dernière balle revient 2 fois de plus.', apply: (s) => { s.rewinds += 2; } },
    { desc: 'Minuteries 3 fois plus vives. La surchauffe monte 3 fois plus vite.', apply: (s) => { s.clockRate *= 3; s.heatRate *= 3; } },
  ],
  chair: [
    { desc: '+10 % de coups triples.', apply: (s) => { s.critChance += 0.1; } },
    { desc: 'Il te pousse une petite raquette de plus.', apply: (s) => { s.arms += 1; } },
    { desc: 'Tu grandis 2 fois plus vite.', apply: (s) => { s.appetite *= 2; } },
    { desc: '+50 % de coups triples, et ils comptent triple.', apply: (s) => { s.critChance += 0.5; s.critPower *= 3; } },
  ],
  spectre: [
    { desc: 'Une balle fantôme fait 50 % de dégâts en plus.', apply: (s) => { s.ghostPower *= 1.5; } },
    { desc: '25 % de renvois de plus rendent la balle fantôme.', apply: (s) => { s.ghostChance += 0.25; } },
    { desc: 'Les esprits frappent 4 briques toutes les 3 s.', apply: (s) => { s.knocks += 4; } },
    { desc: 'Chaque renvoi rend ta balle fantôme.', apply: (s) => { s.ghostChance += 1; } },
  ],
  rebond: [
    { desc: 'Chaque niveau commence avec 5 de ferveur.', apply: (s) => { s.fervorStart += 5; } },
    { desc: 'Une onde fait 2 fois plus de dégâts.', apply: (s) => { s.waveScale *= 2; } },
    { desc: 'Chaque renvoi envoie une onde sur 3 briques.', apply: (s) => { s.bounceWave += 3; } },
    { desc: 'Chaque point de ferveur compte triple.', apply: (s) => { s.fervorPower *= 3; } },
  ],
  maudit: [
    { desc: 'Tous tes dégâts : +30 %.', apply: (s) => { s.might += 0.3; } },
    { desc: 'Tous tes dégâts : encore +50 %.', apply: (s) => { s.might += 0.5; } },
    { desc: 'Tous tes dégâts sont doublés.', apply: (s) => { s.might *= 2; } },
    { desc: 'Plus aucune malédiction : tu gardes le meilleur.' },
  ],
};
