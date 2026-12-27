# MADEIN

Le dossier et la sauvegarde du navigateur gardent l'ancien nom, « siede » : renommer la sauvegarde effacerait la progression.

Casse-brique roguelite en pixel art, jouable sur mobile et PC. Dans un futur post-apocalyptique,
on récupère les objets de notre époque sans comprendre à quoi ils servaient.

## Lancer le jeu

```sh
npm install
npm run dev      # serveur local, accessible aussi depuis un téléphone sur le même réseau
npm test         # tests de la simulation, avec un robot qui joue des runs entières
npm run build    # vérifie les types et produit dist/index.html, et dist/music à côté
```

Pour jouer sans compte, sur téléphone par exemple : `.github/workflows/pages.yml` met le jeu en ligne sur GitHub Pages à chaque envoi sur `main`. Il faut choisir une fois Settings > Pages > Source : GitHub Actions.

## Commandes

| | Mobile | PC |
|---|---|---|
| Bouger | glisser le doigt n'importe où : la raquette suit le mouvement, sans sauter sous le doigt | souris, flèches ou Q / D |
| Lancer | relâcher | clic ou espace |
| Coup de raquette | petit geste vif vers le haut, appui bref ou second doigt | clic, espace ou flèche du haut, balle en jeu |
| Pouvoir (Oeil du dedans) | bouton en bas à droite | clic droit ou E |
| Lancer un niveau depuis la carte | bouton, ou deux appuis sur l'étape | bouton, ou double clic sur l'étape |
| Pause | bouton en haut à droite | Échap ou P |

## Règles en bref

- Une run traverse trois chapitres. Chacun a sa carte : 6 rangées de rencontres, un refuge, puis un boss. Battre le dernier boss gagne la partie.
- **Étapes** : ruine (1 pouvoir au choix), élite (plus dur, 1 relique au choix et des boulons), marché (reliques et soins), refuge (soin, bricolage ou fouille), signal inconnu (une rencontre secrète et un choix). Survoler ou toucher une étape montre ce qu'elle cache.
- **Coup de raquette** : donné juste quand la balle arrive, il la renvoie plus vite et 2 fois plus fort. Le rater ne coûte pas de vie.
- **Passe-murs** : une balle fantôme traverse les briques et les blesse toutes, à l'aller et au retour, jusqu'à la raquette.
- **Façons de jouer** : deux objets d'une famille apprennent son geste (viser les murs, attraper des braises, rester immobile, traverser le mur...). Il gagne en force à chaque palier.
- **Série** : chaque tranche de 10 briques donne +10 % de dégâts aux balles, 100 % au plus. Une balle revenue à vide en coûte la moitié, sauf sur un coup réussi. Une brique frappée par derrière subit 50 % de dégâts en plus.
- **Butin** : la carte annonce la famille des combats à portée, jamais celle d'après, et deux cartes au moins en viennent si elle en a encore. Un duo possible sort en deux butins au plus. À partir de 4 objets d'une famille, une carte est toujours un objet qui lui manque. Un niveau fini en moins d'une minute sans perdre de vie donne une carte de plus.
- **Pouvoirs** : effets de famille, ou sur la balle et la raquette. Ils ont un nom clair et plusieurs niveaux. Quand c'est possible, un butin propose au moins un nouveau pouvoir et un pouvoir à monter.
- **Reliques** : objets uniques, rares ou mieux. Un boss en offre une épique ou mythique.
- **Info** : le bouton de chaque carte déplie l'effet, ses niveaux et le sens des mots du jeu. Le **sac** montre tout ce que l'on porte.
- **Lancement** : avec plusieurs balles, chaque appui en lance une. Les suivantes partent seules après 3 s.
- **Défibrillateurs** : à court de vies, un défibrillateur relance le niveau avec 3 vies.
- **Bonus temporaires** : ils tombent des briques, se cumulent et durent jusqu'à la fin du niveau, même après une vie perdue.
- **Familles** : onze peuples ou lignées, et les maudites, chacun avec sa mécanique. Deux niveaux dans deux familles ouvrent leur **duo**. Un **talisman** attire sa famille et compte double.
- **Familles d'une run** : la Forge, celle de la balle choisie, et d'autres tirées au sort, huit en tout. Les maudites se glissent partout.
- **Choisir ses familles** : au départ de chaque chapitre, on invite une famille, présente derrière une des premières étapes puis plus fréquente. Sur la carte, on relance les familles annoncées contre des boulons (touche R), de plus en plus cher jusqu'à l'étape suivante. Un talisman attire aussi sa famille sur la carte.
- **Renforts** : quand il reste trois briques ou moins trop tôt (`WAVE_TIME`), un nouveau mur descend, plus solide. Le chapitre 1 en a au plus un, le chapitre 3 jusqu'à six.
- **Boss** : un coup n'enlève jamais plus de 5 % du noyau et ne saute pas de phase. Entre deux phases, le noyau se protège et le mur repousse. Le Soleil Enterré tombe, puis se relève avec une nouvelle barre de vie.
- **Quatre actes** : trois victoires contre le Soleil Enterré ouvrent le portail. Chaque acte change la page d'accueil, et les précédents restent jouables. Le bouton « Essais » de l'accueil ouvre tout, il est à retirer avant la sortie.
- **Acte 2, le puits** : quatre raquettes, un seul geste, dix étages en quatre couches. On choisit une trouvaille à chaque étage. Un échec laisse reprendre à l'entrée de la couche, ou refaire une run de l'acte 1. Chaque victoire de l'acte 1 donne un bonus de raquette et un de balle, trois de chaque au plus.
- **Acte 3, la fabrique** : un jeu d'attente. 50 000 balles ouvrent l'acte 4, en faire plus rend l'acte 4 plus facile. La fabrique tourne à moitié vitesse en l'absence du joueur, huit heures au plus.
- **Acte 4, le ciel** : les balles servent de munitions et de vies. Quatre plaques, puis l'oeil. Une défaite rend la moitié du tas.
- **Rythme** : les balles montent plus vite qu'elles ne descendent (`PACE` et `RISE` dans `world.ts`). Un appui passe le bilan de fin de niveau.
- **Lisibilité** : chaque famille a sa couleur à l'écran (halo de la balle, éclat des briques, flammes, doses), et son emblème saute de la raquette quand sa façon de jouer agit. Les Horlogers font exception : le voile violet suffit.
- **Synergies** : 3, 6, 8 puis 9 objets différents d'une même famille, pouvoirs et reliques confondus, ouvrent un palier de plus en plus fort. Le sac montre l'avancée de chaque famille.
- **Maudites** : une famille à part, faite de reliques à gros gain et à vrai défaut. La réunir en entier efface les défauts.
- **Score** : chaque niveau réussi paie le temps gagné et les vies restantes. Le bilan de fin de run montre aussi l'origine des dégâts.
- **Gens** : quatre personnages attendent sur la carte, à une étape qui montre leur visage. Une est toujours à portée à chaque chapitre tant qu'une histoire continue. Chacun se voit une fois par run, se souvient des choix passés, et laisse un cadeau permanent à la fin.
- **Briques qui agissent** : la chenille avance (chapitre 1), le cafard fuit (chapitre 2), la tortue se ferme (chapitre 3). Des portails, des ressorts, des grilles à cadenas et des tapis roulants changent la route de la balle.
- **Campement** : la ferraille gagnée à chaque niveau achète des raquettes, des balles de départ et des améliorations permanentes.
- **Balles** : une par famille à l'atelier, plus l'os poli et la paire.
- **Mur de neuf briques** : chaque victoire donne un coup. Le joueur choisit sa brique, sauf celle de la Forge, qui tombe en dernier. Chacune laisse un don permanent à toutes les balles.
- **Alphabet perdu** : les noms anciens sont chiffrés. Finir un niveau rapporte des fragments, qui déchiffrent les 36 signes, lettres et chiffres, à prix croissant. Les lettres déjà lues ressortent en or.
- **Boss** : le Colosse vise avec un rayon, la Reine des Serres fait pleuvoir la moisissure, le Soleil Enterré attire les balles et tire plusieurs rayons. Les poches et les générateurs protègent le coeur des deux derniers.

| Famille | Mécanique |
|---|---|
| Saint Courant | foudre qui saute de brique en brique |
| Les Brûleurs | feu, explosions, vitesse |
| La Souche | spores, balles en plus, mousse protectrice |
| Les Copistes | tirs automatiques, robots, raquette |
| Le Comptoir | boulons, intérêts, relances |
| Clergé d'Atome | doses qui aggravent les dégâts, contamination, masse critique |
| La Forge | la balle et la raquette elles-mêmes : poids, clous, élan, bords |
| Les Horlogers | temps ralenti, accéléré ou remonté |
| Mutations | bras, yeux, griffes, et une raquette qui grandit en mangeant |
| Les Passe-murs | balles fantômes qui traversent le mur, esprits, pouvoirs psychiques |
| Le Bounce | la foi du peuple actuel : ferveur qui monte à chaque renvoi, ondes |
| Les Maudites | gros gains, vrais défauts |

## Organisation du code

- `src/core/` : les règles, sans affichage ni Phaser, donc testables seules
  - `world.ts` : simulation d'un niveau (balles, briques, foudre, feu, radiations, tirs, boulons)
  - `chapters.ts` : les chapitres, leur difficulté et leurs boss
  - `levels.ts` et `places.ts` : les niveaux dessinés en texte, et les lieux qu'ils cachent
  - `map.ts` : la carte à embranchements et les élites
  - `events.ts` : les rencontres secrètes, leurs choix et leurs issues
  - `families.ts` et `upgrades.ts` : les familles, les pouvoirs, les reliques, le lexique et les effets chiffrés
  - `styles.ts` : la façon de jouer de chaque famille
  - `synergies.ts` : les paliers de chaque famille
  - `tales.ts` : les personnages suivis de run en run
  - `story.ts` : les textes et les images de l'histoire principale (cinématique, mur, lettre, village, défaites, secondes inscriptions)
  - `wall.ts` : les neuf briques et leurs dons
  - `score.ts` : le score d'un niveau et les origines des dégâts
  - `meta.ts` : le campement, ses raquettes, ses balles et ses améliorations
  - `powers.ts` : les bonus temporaires
  - `run.ts` : l'état d'une run et l'étal entre les niveaux
  - `descent.ts` et `portal.ts` : l'acte 2, ses couches, ses trouvailles et la simulation à quatre raquettes
  - `factory.ts` : l'acte 3, machines, prix et gains
  - `sky.ts` : l'acte 4, la machine du ciel
  - `cipher.ts` : l'alphabet perdu et ses avantages
  - `save.ts` : la sauvegarde dans le navigateur
- `src/scenes/` : les écrans Phaser. `route.ts` choisit l'écran suivant, `LabScene.ts` est la page Essais
- `src/input/thumb.ts` : le doigt, partagé par les actes 1, 2 et 4
- `src/gfx/` : sprites, icônes, signes et interface, dessinés par le code
- `src/audio/` : bruitages, musique synthétisée des boss (`music.ts`) et morceaux enregistrés (`tracks.ts`). Un morceau reprend là où on l'a quitté. L'auteur d'un morceau se prend dans le champ « Author » de sa page d'origine, jamais dans les commentaires
- `public/music/` : les morceaux, sous licence CC BY ou CC0. Leurs auteurs sont cités dans la page Crédits, tirée de `TRACKS`

## Régler l'équilibrage

- Solidité, vitesse, filets offerts et boss de chaque chapitre : `CHAPTERS` dans `chapters.ts`.
- Renforts : `waves` dans `levels.ts`, `WAVE_TIME` dans `world.ts`. Actes 2 à 4 : tableaux en tête de `descent.ts`, `factory.ts` et `sky.ts`. Victoires avant le portail : `PORTAL_WINS`.
- Coup de raquette, séries et façons de jouer : constantes en tête de `world.ts`.
- Butins : `draw`, `lootFamily` et `CALLING` dans `run.ts`.
- Paliers de famille : `TIERS` et `SYNERGIES` dans `synergies.ts`. Une famille doit garder autant d'objets que le dernier palier.
- Familles par run : `ALWAYS` et `DRAWN_FAMILIES` dans `families.ts`. Un grand nombre les rend toutes présentes.
- Dons du mur et ordre des briques : `WALL` et `LAST_BRICK` dans `wall.ts`.
- Points au temps et aux vies : `levelScore` dans `score.ts`.
- Force des pouvoirs et des reliques : `baseStats` dans `upgrades.ts`. Le texte de l'effet, avec ses nombres entre accolades, est à changer en même temps.
- Prix et fréquences : `RARITIES` dans `upgrades.ts`, `cost` et `rerollPrice` dans `run.ts`.
- Campement : prix et effets dans `meta.ts`, ferraille gagnée dans `scrapFor`.
- `npm test` fait jouer un robot sur 14 runs complètes et échoue si un niveau ne se termine pas ou traîne trop.

## Où brancher la suite

- **Un niveau de plus** : une entrée dans `LAYOUTS`. Un même lieu peut en avoir plusieurs, tirés au sort.
- **Une musique de plus** : un fichier mp3 dans `public/music`, avec une demi-seconde de débord de chaque côté de la boucle, une entrée dans `TRACKS` et son moment dans `MUSIC`.
- **Un chapitre de plus** : une entrée dans `CHAPTERS`, au moins six niveaux dans `LAYOUTS` avec ce numéro de chapitre, et leurs lieux dans `PLACES`. La victoire se déplace toute seule au dernier chapitre.
- **Chapitres à débloquer, comme dans Isaac** : une condition sur `SaveData` dans `isFinal`.
- **Un personnage de plus** : une entrée dans `TALES`, et son cadeau dans `newRun`.
- **Chapitre ouvert par une histoire** : `path` dans `TALES` nomme déjà le chemin, et `taleDone` dit s'il est ouvert.
- **Autre attaque de boss** : une valeur de `BossAttack`, et son cas dans `attack` de `world.ts`.

## Ton des textes

Tout est au présent, à partir de ce que le peuple observe. Il ne sait ni comment vivaient les anciens, ni à quoi servaient leurs objets.
