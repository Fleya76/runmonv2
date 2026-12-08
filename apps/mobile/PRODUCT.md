# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

- **Runner-gamer** (cœur de cible) : 25 à 40 ans, court 2 à 4 fois par semaine (10 à 30 km), a grandi
  avec les jeux de créatures (Game Boy, DS), utilise déjà Strava ou une montre. Ouvre l'app avant et
  après une sortie, et une ou deux fois par jour pour la collection.
- **Coureur régulier, non joueur** (cible à part entière depuis le 08/12/2026) : prépare des courses,
  court en club, trouve les apps de jeu « infantiles ». Il doit comprendre et lire l'app sans
  connaître les codes du jeu vidéo ; il entre souvent par son club ou l'import de ses sorties.
- Collectionneur qui court peu, joueur compétitif : bienvenus, non ciblés activement. Le joueur
  occasionnel sans lien avec la course n'est pas une cible.

## Product Purpose

Un jeu de collection de créatures dont la course est le moteur : « Tes kilomètres font évoluer tes
créatures. » Il donne une raison de plus de sortir courir. Succès à la fin de la bêta (avril 2027) :
au moins 40 % de « très déçu » au test de Sean Ellis, au moins 2 sorties par semaine chez les
coureurs actifs, moins de 2 % de distance perdue par le GPS.

## Positioning

La progression récompense l'effort de course (allure, dénivelé, régularité), pas seulement la
distance ; les combats de ligue sont équitables (niveau égalisé) ; les créatures et l'univers sont
originaux, sans licence. Ni une app sportive gamifiée, ni un clone de jeu sous licence : ne jamais
citer « Pokémon » dans l'app, l'ASO ou les noms.

## Operating Context

- Avant la sortie : voir l'enjeu (« niveau 8 dans 2,4 km »), lancer en un geste.
- Pendant la sortie : téléphone en poche ou au bras, écran consulté d'un coup d'œil, en plein soleil,
  en mouvement ; annonces vocales.
- Après : résultat, gains, rencontres, évolutions. Les jours sans course : missions, combats, collection.
- Marché : France puis francophonie ; app traduite (français, anglais, espagnol). Ville pilote Rouen.
- Acquisition organique : captures des stores, TikTok et Reels (sortie → créature qui évolue), clubs.

## Capabilities and Constraints

- Expo / React Native (iOS et Android), un seul thème sombre « jeu », portrait verrouillé.
- 89 formes de créatures (ADR 0009) ; 47 illustrées en pixel art 64 × 64 (PixelLab puis retouche),
  silhouette teintée par type en repli.
- Gel des nouveaux systèmes de jeu jusqu'à la décision de fin de bêta ; jamais de puissance payante.
- Un tracé perdu est un bug critique ; les données Strava ne sont pas montrées aux autres joueurs.

## Brand Commitments

- Nom : RunMon. Promesse : « Tes kilomètres font évoluer tes créatures. »
- Créatures en pixel art (ADR 0027), avec le bandeau de coureur comme signature récurrente.
- Direction B (08/12/2026) : le pixel art porte les créatures, les récompenses et les combats ;
  l'interface de lecture et la sortie en cours restent sobres et lisibles (ADR 0036).

## Evidence on Hand

- Sprites : `apps/mobile/assets/creatures/` (47 espèces). Aucun joueur ni témoignage à ce jour : ne
  rien inventer (chiffres d'usage, avis, classements).
- Stratégie et marché : `docs/strategie/strategie-de-lancement.md`, `docs/strategie/audit-marketing-2026-11.md`.

## Product Principles

1. La course compte toujours : une sortie enregistrée et visible prime sur tout effet.
2. La créature d'abord : chaque moment fort a un sujet vivant.
3. Lisible par un coureur qui ne joue pas : le jeu se découvre, il ne se déchiffre pas.
4. Équité : on achète du style, jamais de la puissance.
5. Améliorer l'existant avant d'ajouter des systèmes.

## Accessibility & Inclusion

Lecture en plein soleil et en mouvement (chiffres de sortie à fort contraste) ; lecteurs d'écran
(libellés, régions live) ; mouvement réduit respecté ; information jamais portée par la couleur seule.
