# 0020 — Saisons de ligue et légendaire de saison

**Statut** : acceptée — 2026-11-15. Étape 4 de l’audit de gameplay (long terme).

## Contexte

- Le jeu n’avait pas d’horizon long : un classement de ligue qui ne bouge plus décourage les
  nouveaux venus comme les anciens.
- Les dix légendaires du Bestiaire étaient inaccessibles : ils n’apparaissent jamais au
  hasard, et leurs quêtes n’étaient pas codées.

## Décision

### Saisons

- Une **saison dure 8 semaines**, du lundi (UTC). Son numéro se calcule à partir de la date :
  il n’y a pas de table des saisons.
- **Remise à plat douce du classement.** À la première lecture d’un profil de ligue dans une
  nouvelle saison, le joueur garde la moitié de son écart au classement de départ (1 600
  devient 1 300), et ses compteurs de victoires et de défaites repartent de zéro.
  - **Sans tâche planifiée** : une instruction SQL conditionnée à la saison, exécutée à la
    lecture du profil, sans effet si la saison est déjà à jour.
  - Le classement et le numéro de la saison terminée sont gardés sur le profil.
- **Récompense de fin de saison** : des Foulées selon la division atteinte (100 en Bronze,
  1 200 en Maître), à prendre une fois (clé du registre `season:<n>:reward`).

### Légendaire de saison

- Chaque saison met en jeu **un légendaire** ; les dix tournent.
- **Quête** : 150 points dans la saison, à raison de 1 point par km couru et 2 par duel ou
  assaut gagné. Un coureur y arrive en courant, un joueur à distance en combattant, la
  plupart en mêlant les deux.
- Quête terminée, le joueur reçoit la créature (dans l’équipe s’il reste une place, sinon en
  réserve), **une seule fois par saison** (table `legendary_claims`).
- Un légendaire n’est pas plus fort qu’une créature commune au stade final (400 points de
  stats de base contre 390) : c’est un objectif de prestige, pas un avantage.

### Aide de combat

Un aide-mémoire repliable explique le Souffle, les types, les rôles et le changement de
créature sur l’écran de combat.

## Conséquences

- **La carte n’est pas remise à plat.** L’audit le proposait ; on y renonce pour l’instant :
  effacer les territoires de tous les joueurs toutes les 8 semaines est une décision lourde,
  à prendre avec des chiffres de rotation réels. La règle des 30 jours et la garnison
  suffisent en attendant.
- **Adversaires non synchronisés.** Le choix de l’adversaire d’un duel lit le classement
  stocké. Un joueur qui n’a pas ouvert la ligue depuis le début de la saison y figure avec
  son ancien classement, jusqu’à son premier duel (subi ou lancé), qui le remet à plat.
- **Valeur par défaut calculée par la base** pour `league_profiles.season` : toute ligne
  créée, par l’application ou à la main, naît dans la saison en cours.
- **Pas encore faits** : passe de saison (cosmétiques), points de saison par équipe,
  tournois.
