# 0036 — Pixel pour le jeu, interface sobre pour la lecture

**Statut** : acceptée — 2026-12-08. Complète [0027](0027-identite-pixel-art-mobile.md), qui reste
en vigueur pour tout ce que cette décision ne précise pas.

## Contexte

L'audit de la direction artistique du 7 décembre 2026 a confirmé le pixel art pour les créatures :
il parle au runner-gamer de 25 à 40 ans (nostalgie des jeux de créatures), reste produisible seul
pour 89 formes et distingue RunMon des jeux sous licence en 3D. Il a aussi relevé deux risques :

- une interface entièrement en pixel (polices, parchemins, cadres crantés partout) paraît
  « infantile » au coureur de club non joueur, promu cible à part entière le même jour
  ([stratégie de lancement](../strategie/strategie-de-lancement.md), journal du 08/12/2026) ;
- la sortie en cours se lit en mouvement et en plein soleil : une police pixel en chiffres et des
  cadres y coûtent de la lisibilité sans rien apporter.

## Décision

1. **Le pixel est obligatoire** là où il porte le jeu : créatures (sprites, silhouettes), récompenses
   et séquences (évolution, montée de niveau, capture, victoire), combat, Camp (décor, bulle), icônes
   `GameIcon`, titres et noms de créatures.
2. **Le pixel est retiré** là où l'on lit ou agit en mouvement :
   - **Sortie en cours** (`run-recorder`) : distance, durée, allure et dénivelé en police système
     grasse à chasse fixe (`Text` variante `stat`), sans cadre pixel autour des chiffres, contraste
     maximal (`paper` sur `night-900`). Le compagnon reste un sprite.
   - **Texte courant, réglages, profil, aide** : police système, comme le prévoyait déjà la
     DA § 2.3 ; pas de parchemin ni de cadre décoratif autour d'un paragraphe.
3. Les chiffres de jeu (XP, Foulées, niveaux, PV) restent en police pixel : ce sont des récompenses.
4. Le thème sombre unique de 0027 est conservé.

## Conséquences

- `Text` gagne une variante `stat` (police système, graisse forte, chiffres tabulaires), sans
  plafond d'agrandissement.
- Une revue de design vérifie la frontière : un nouvel écran déclare s'il est « jeu » (pixel) ou
  « lecture » (sobre). En cas de doute, la sortie et les réglages sont « lecture ».
- Les captures des stores mettent en avant les écrans « jeu » (Camp, évolution, résultat, combat,
  carte) ; la sobriété de la sortie rassure le coureur non joueur.
