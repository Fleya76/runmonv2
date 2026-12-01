# Sprites des créatures

Un PNG par espèce, nommé d'après son identifiant (`speciesIdFromName` dans
`packages/game-core/src/species.ts`) : `flamorce.png`, `herissylve.png`…

Générés avec PixelLab (`create_image_pixflux`), dans le même style que les coureurs
(`assets/characters`) :

| Paramètre | Valeur                                         |
| --------- | ---------------------------------------------- |
| Taille    | 64 × 64, fond transparent                      |
| Vue       | `low top-down`, de trois-quarts (`south-east`) |
| Contour   | `single color black outline`                   |
| Ombrage   | `basic shading`, `medium detail`               |
| Seed      | 11                                             |

## Règles de design

- Animal réel du Bestiaire (`animal`), stylisé façon compagnon de jeu, **jamais** proche
  d'une créature de franchise existante (premier jet de Flamorce écarté pour cette raison).
- Signature « course » : bandeau de sport (ou bandana pour Sociable) aux couleurs du type.
- Stade 1 « cute small … companion », stade 2 « evolved form, larger and stronger »,
  stade 3 « final evolved form, massive … game boss monster ». La palette de la ligne
  reste la même d'un stade à l'autre.

## Ajouter un sprite à l'app mobile

Ce dossier est la source. L'app embarque une copie dans `apps/mobile/assets/creatures/`, en
trois densités agrandies **au plus proche voisin** (`<id>.png`, `<id>@2x.png`, `<id>@3x.png`) :
React Native lisse toute image mise à l'échelle, et le sprite s'affiche à 64 dp pour tomber
pixel pour pixel (`CreatureAvatar`, `src/shared/components`).

1. Exporter `<id>.png` (64 × 64, RGBA) ici.
2. `pnpm --filter @runmon/mobile sprites` : agrandit chaque source au plus proche voisin pour les trois
   tailles d'affichage (64, 128 et 192 dp : racine, `md/`, `lg/`), en trois densités, et régénère
   `apps/mobile/src/shared/lib/creature-sprites.generated.ts` (ADR 0027).
3. `pnpm --filter @runmon/mobile test` vérifie que chaque source est exportée dans toutes ses tailles
   et densités et correspond à une espèce connue ; `bundle:check` qu'elle est bien embarquée.

Une espèce sans sprite s'affiche en silhouette teintée par son type.

## Avancement (47 / 89)

- Starters, lignes complètes : Flamorce, Pyrandre, Salamagma ; Aquajet, Castorrent,
  Castorage ; Florace, Hérissylve, Bogueron.
- Formes de base des lignes sauvages communes : Gouttard, Mulotin, Pipistrot, Lézarun,
  Apivolt, Taupiot, Hirondine, Trottinon, Louvelet, Piaflet.
- Stade 2 des communes, complet : Rainefoulée, Mulotrail, Chirofoulée, Ocelézard (flamme de
  queue effacée à la main : trop proche d'une créature de franchise), Bourdonvolt, Taupetrail,
  Hirondelan, Galopace, Louvrelais, Moinarun.
- Stade 3 des communes, complet : Crapaulan, Sylvamulot, Noctaile, Varambre, Frelondre,
  Taupemont, Hirondrafale, Étalongue, Loupeloton, Piafbitume. Varambre, Taupemont et Étalongue
  repartent du stade 2 en `init_image` (force 90) : le premier jet de Varambre (lézard orange
  dressé sur ses pattes arrière) était trop proche d'une créature de franchise, ceux de Taupemont
  (golem-gorille) et d'Étalongue (poney) ne ressemblaient pas à l'animal.
- Astuces de génération : passer le sprite du stade précédent en `color_image` garde la
  palette de la ligne ; quand le texte seul échoue (visage humain, bandeau changé en licol),
  partir du stade précédent en `init_image` (force 90) : c'est ce qui a marché pour Bourdonvolt
  et Galopace. À force 90, le sprite reste parfois trop proche du stade précédent (essai
  Sylvamulot écarté) : préférer le texte seul quand il donne un animal reconnaissable.
- Le compte d'essai ne lance qu'une génération à la fois : les enchaîner avec `wait_for_jobs`.
- Formes de base des rares : Écurelan, Hulotin, Dardillon, Blairelet, Goélet, Pigeolet,
  Étourniot, Matouflet. Écartés : Tritonnet (petit reptile debout à ventre orange, trop proche
  d'un starter de franchise : le refaire à plat, à quatre pattes), Martinelle (silhouette
  illisible : essayer la vue `side`), premier jet de Dardillon (bestiole jaune à poils ; décrire
  l'arachnide pièce par pièce avec `text_guidance_scale` 12 a suffi).
- Prochaines : Tritonnet et Martinelle, puis les stades 2 des rares (Tritonrun, Noisetrail,
  Hulorun, Scorpiste…, avec le stade 1 en `color_image`), puis les épiques et les légendaires.
- À revoir : Taupiot (museau peu lisible), Chirofoulée (silhouette un peu draconique),
  Galopace (à peine plus grand que Trottinon) ; stades 3 sans bandeau visible ou pas plus grands
  que leur stade 2 : Sylvamulot, Varambre, Hirondrafale, Étalongue ; Frelondre (pattes avant en
  pointes, à éloigner d'une créature de franchise). Dardillon reste sans bandeau : un scorpion
  n'a pas de front où le poser.
- Retouches à la main (gratuites, `pixelart_workbench edit`, `map_colors` limité à une zone) :
  bandana de Louvrelais passé du bleu au violet de Louvelet ; bandeaux ajoutés sur le front de
  Blairelet (brun) et Matouflet (gris), deux rangées de pixels, contour conservé.
