# 0017 — Garnison, assauts à distance et rente

**Statut** : acceptée — 2026-11-14. Étape 3 de l’audit de gameplay (territoires). Complète
[0011](0011-territoires-h3-sieges.md).

## Contexte

L’audit de gameplay relève trois limites de la carte :

- un joueur qui ne court pas n’a aucun rôle sur les territoires ;
- tenir des cellules ne rapporte rien ;
- rien ne freine un joueur qui accumule des zones qu’il ne parcourt plus, hormis leur
  disparition brutale après 30 jours.

La règle à préserver : **seule la course prend une cellule**.

## Décision

### Garnison

- Chaque zone a une **garnison** de 0 à 100.
- Elle **remonte de 25 points par jour**. La base stocke une valeur et sa date ; la valeur
  actuelle se calcule (`garrisonNow`) : pas de tâche planifiée.
- Quand le propriétaire **repasse dans sa zone en courant**, la garnison revient au maximum.
- **Zone vulnérable** : sans passage du propriétaire depuis 7 jours, la garnison est
  plafonnée à 50. La règle des 30 jours (cellule neutre) reste en place.
- **Garnison à 0** : un coureur qui traverse au moins 30 % de la zone prend les cellules
  traversées sans siège, comme pour une zone sans défenseur.
- Un morceau détaché d’une zone garde la garnison de sa zone d’origine.

### Assauts à distance

- **Jouables partout** : la créature active de l’attaquant affronte le défenseur de la zone,
  joué par son IA. Le combat réutilise le moteur et la table `battles` (mode `assault`).
  - Niveaux réels, comme pour un siège : sur la carte, la force acquise en courant compte.
- **Gagné**, un assaut retire 30 points de garnison. **Il ne prend jamais de cellule.**
- **Limites** :
  - 3 assauts par joueur et par jour ;
  - un assaut par zone et par joueur et par jour ;
  - une zone perd au plus 60 points par jour à distance, tous attaquants confondus ;
  - pas d’assaut sous bouclier, sur une zone sans défenseur, ni sur une garnison déjà à 0.
- **Gains de l’attaquant** : 10 Foulées et 300 XP « Partout » pour une victoire, 100 XP pour
  une défaite (dans le plafond quotidien d’XP).
- **Défenseur** : il voit l’assaut dans sa liste et revoit le combat une fois terminé.
- La carte indique, pour chaque cellule, la garnison de sa zone et si elle est défendue. Le
  propriétaire reste anonyme.

Les deux profils de joueurs deviennent complémentaires : **le joueur à distance affaiblit, le
coureur conclut**.

### Rente

- Une fois par jour (UTC), le joueur collecte `10 × √cellules` Foulées pour ses cellules
  actives.
  - La racine carrée freine l’accumulation : 400 cellules rapportent 2 fois plus que 100,
    pas 4 fois.
- La collecte est un mouvement du registre à clé (`rent:<jour>`) : une seule par jour.
- Rien n’est perdu si le joueur ne collecte pas un jour, mais rien ne s’accumule non plus.

## Conséquences

- **Rétrocompatibilité** : ajouts seulement (`garrison` et `defended` sur les cellules,
  `garrison` et `vulnerable` sur les zones, routes d’assaut et de rente, mode `assault`).
- **Concurrence** : le règlement d’un assaut prend le verrou de carte après celui du joueur,
  dans le même ordre que les sorties et les sièges.
- **Équilibrage à suivre** : 60 points par jour et 25 de remontée font tomber en deux à trois
  jours une zone attaquée sans relâche et jamais parcourue. À ajuster avec les premiers
  chiffres (rotation des cellules, concentration par quartier).
- **Pas encore faits** : rôle des équipes (crews) et quartiers, lieux rares, usure des zones
  tenues longtemps.
