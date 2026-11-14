# 0014 — Jouer partout : Foulées, ligue de duels et missions

**Statut** : acceptée — 2026-11-14. Étape 2 de l’audit de gameplay (fondations).

## Contexte

Jusqu’ici, tout gain de jeu demandait une sortie : sans courir, on ne pouvait que gérer ses
créatures. L’audit de gameplay demande l’inverse : **le jeu se joue partout, et la course
accélère**. Il fallait donc :

- une monnaie et une progression qui ne dépendent pas d’une sortie ;
- des combats accessibles sans géolocalisation ;
- une raison d’ouvrir l’app chaque jour ;
- un équilibre qui garde l’avantage aux joueurs qui courent, sans écraser les autres.

## Décision

Les règles passent en **version 3** (`RULES_VERSION`).

### Foulées et registre

- **Foulées** : la monnaie du jeu. Une sortie en rapporte 10 par km crédité.
- **Registre** (`ledger_entries`) : chaque gain porte une clé unique par joueur
  (`run:<sortie>`, `duel:<duel>:foulees`, `mission:<jour>:<n>:xp`…). Un gain rejoué n’est
  écrit qu’une fois (`ON CONFLICT DO NOTHING`).
- Le solde est tenu dans `players.foulees`, avec un CHECK qui l’empêche d’être négatif.

### XP « Partout »

- Les duels et les missions donnent de l’XP à la créature active, **plafonnée à 3 000 par
  jour** (l’équivalent de 3 km).
- La course garde son propre plafond (60 km par jour). Un coureur à 20 km par semaine
  progresse donc environ deux fois plus vite qu’un joueur qui ne court pas.
- Le total du jour se lit dans le registre (`home_xp`) : pas de compteur séparé.

### Ligue de duels asynchrones

- **Format.** On affronte l’équipe de défense d’un autre joueur (3 créatures au plus), jouée
  par l’IA avec le profil qu’il a choisi. Le combat réutilise le moteur et la table
  `battles` (mode `duel`).
- **Niveau égalisé.** Toutes les créatures sont ramenées au niveau 40. L’espèce, les points
  d’entraînement et les capacités apprises sont conservés. Courir donne une collection plus
  large, pas une créature plus forte en duel.
- **Équipe de défense.** Sans équipe choisie, les premières créatures de l’équipe défendent :
  tout joueur est attaquable dès son starter.
- **Adversaire.** Le serveur le choisit : d’abord ceux que l’attaquant a le moins affrontés
  aujourd’hui (les duels arrangés rapportent moins), puis les classements proches, par
  tranches de 100 points ; le hasard départage.
- **Classement.** Elo, départ à 1 000, K = 32. Divisions : Bronze, Argent (1 100), Or
  (1 250), Platine (1 400), Maître (1 600).
  - Elo plutôt que Glicko-2 : plus simple à expliquer et à vérifier ; à revoir si le
    classement se montre instable avec peu de duels par joueur.
- **Quota.** 5 duels classés par jour. Au-delà, un duel ne change ni le classement ni les
  gains, mais reste jouable.
- **Gains de l’attaquant.** Victoire : 20 Foulées et 600 XP ; défaite : 5 Foulées et 200 XP.
  Une défense réussie rapporte 5 Foulées au défenseur.
- **Concurrence.** Le règlement se fait dans la transaction de l’attaquant. Les deux
  classements sont mis à jour dans l’ordre des identifiants, par incréments atomiques : deux
  duels croisés ne s’interbloquent pas.
- **Défenseur.** Il revoit le combat une fois terminé (`perspective: defender`), comme pour
  un siège.

### Missions quotidiennes

- **Trois par jour (UTC)** : une de course, deux jouables partout, tirées de façon stable
  pour un joueur et un jour.
- **Remplacement** : une fois par jour, une mission peut être remplacée par une mission
  jouable partout. Le jeu n’exige donc jamais de sortir.
- **Avancement calculé à la lecture**, à partir des sorties, combats et duels du jour. Aucun
  compteur n’est stocké : rien à synchroniser, rien à corrompre.
- **Récompense** : Foulées et XP « Partout », réclamables le jour même et le lendemain.

### Écran de combat

Les duels se jouent à plusieurs créatures. L’app gagne donc le changement de créature
pendant un tour et le choix du remplaçant après un K.O. (le moteur les gérait déjà).

## Conséquences

- **Rétrocompatibilité.** Les contrats ne font qu’ajouter : `foulees` et `homeXp` au profil,
  `foulees` au résultat de sortie, `duelId` et le mode `duel` aux combats, et les routes
  `/league` et `/missions`.
  - Une ancienne version de l’app qui recevrait un combat `duel` ne sait pas l’afficher, mais
    elle ne peut pas en lancer.
- **Lecture directe.** Le module des missions lit les tables des sorties, des combats et des
  duels pour calculer l’avancement. C’est une lecture seule, assumée pour éviter des
  compteurs à tenir à jour.
- **Triche.** Le plafond d’XP et le quota de duels limitent l’intérêt de multiplier les
  comptes. Il manque encore une attestation d’appareil.
- **Pas encore faits** (étapes suivantes) : missions hebdomadaires, tournois, défis d’amis
  en direct, influence des duels sur les territoires.
