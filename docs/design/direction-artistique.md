# RunMon — Vision de refonte « jeu mobile Pixel Art »

**Statut** : phases 1 à 3 implémentées (ADR 0027) ; phase 4 (séquences de récompense, sons,
transitions, revue accessibilité et performance sur appareils) à faire. Périmètre : l'application mobile
(`apps/mobile`). Le web ne contient que l'authentification et la gestion de compte : il reste hors
périmètre.

---

## 1. Audit de l'existant

### 1.1 Inventaire des écrans

| Zone                               | Fichiers                                          | Contenu actuel                                                                                                                      |
| ---------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Onglet Accueil                     | `app/(app)/(tabs)/index.tsx`                      | « Bonjour X », 5 tuiles de stats, carte créature active, bouton « Commencer une sortie », missions, rencontres, sièges, déconnexion |
| Onglet Créatures                   | `features/creatures/components/creature-list.tsx` | Deux sections (Équipe n/max, Réserve n/max), une ligne par créature                                                                 |
| Fiche créature                     | `creature-detail.tsx`                             | Avatar-initiale, pills, barre XP, Card « Stats », Card « Rôle », Card « Évolution », boutons                                        |
| Onglet Ligue                       | `app/(app)/(tabs)/league.tsx`, `features/league`  | Paragraphe d'intro, 3 tuiles (cote, V, D), « Lancer un duel », saison, défense, lien équipe, historique                             |
| Onglet Carte                       | `app/(app)/(tabs)/map.tsx`, `features/territory`  | Paragraphe de règles, carte de 384 px dans un défilement, légende texte, rente, lien zones, historiques                             |
| Onglet Sorties                     | `features/run/components/activity-list.tsx`       | Liste des sorties, import GPX, Strava                                                                                               |
| Combat (modal stack)               | `features/battles/components/battle-view.tsx`     | 2 cartes empilées (adversaire, joueur), journal texte, capacités en liste de boutons, Auto/Fuir                                     |
| Sortie en cours                    | `features/run/components/run-recorder.tsx`        | Choix course/marche, distance, durée/allure/D+, annonces vocales, Terminer                                                          |
| Résultat de sortie                 | `features/run/components/activity-result.tsx`     | Métriques, gains en texte, Essences, rencontre, issue territoriale                                                                  |
| Onboarding                         | `features/player/components/starter-picker.tsx`   | 3 cartes texte (nom, type, pitch), bouton                                                                                           |
| Équipe (crew), Zones, Strava, Auth | `crew.tsx`, `zones.tsx`, `strava.tsx`, `(auth)`   | Formulaires et listes                                                                                                               |

### 1.2 Ce qui est solide (à conserver)

- **L'architecture** : features cohérentes, hooks TanStack Query, `index.ts` par feature. La refonte est
  une refonte de la **couche de présentation** : requêtes, mutations, textes métier (`*-text.ts`) et
  règles (`@runmon/game-core`) ne bougent pas.
- **Le moteur de rejeu de combat** (`battle-playback.ts`, `use-battle-playback.ts`) : il produit déjà
  des évènements `hit / crit / dodge / heal / capture / ko` et des « callouts ». C'est exactement ce
  qu'il faut pour animer des sprites ; il manque seulement la scène.
- **L'accessibilité** : libellés, `accessibilityLiveRegion`, `useReducedMotion`, boutons `pending`,
  confirmations `Alert.alert`. À préserver dans chaque composant refondu.
- **Les premiers assets** : `assets/creatures/flamorce.png` (64×64) et deux coureurs 64×64 en
  8 directions. Ils fixent l'échelle de référence (voir § 7).

### 1.3 Ce qui fait « site web » — problèmes et solutions

| #   | Problème constaté                                                                                                                                   | Où                                          | Solution                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | **Aucune créature n'est visible** : avatar = initiale dans un rond gris (« pastille provisoire »)                                                   | `creature-card.tsx:9`                       | Composant `CreatureSprite` (sprite ou silhouette de repli), partout où apparaît une créature          |
| 2   | Accueil = pile de widgets SaaS (tuiles de stats, sections titrées, bouton déconnexion)                                                              | `index.tsx`, `player-summary.tsx`           | Hub « Camp » : scène, créature animée au centre, HUD de ressources, actions à badges                  |
| 3   | Collection = liste de lignes avec pills et barres fines ; rareté invisible ; pas de grille                                                          | `creature-list.tsx`, `creature-card.tsx`    | Grille de tuiles-sprites encadrées par rareté, filtres par type, équipe en « slots »                  |
| 4   | Combat = 2 cartes empilées et un journal gris ; capacités en liste verticale de boutons « outline »                                                 | `battle-view.tsx`, `fighter-panel.tsx`      | Arène Pixel Art, sprites face à face, plaques de PV, boîte de dialogue, menu de capacités 2×2         |
| 5   | Carte enfermée dans un défilement (384 px), règles en paragraphe au-dessus, légende en texte, fiche d'assaut **sous** la carte (souvent hors écran) | `map.tsx`, `territory-map.tsx`              | Carte plein écran, style de carte teinté, HUD flottant, bottom sheet à la sélection d'un hexagone     |
| 6   | Paragraphes explicatifs en tête d'écran (ligue, carte) et sous les boutons                                                                          | `league.tsx`, `map.tsx`, `league-panel.tsx` | Une ligne d'aide contextuelle max ; règles derrière un bouton « ? » ; le coach du combat en bulle     |
| 7   | Récompenses en texte (« +50 Foulées · +120 XP »)                                                                                                    | `mission-text.ts`, `activity-result.tsx`    | Icônes de ressources, compteurs animés, coffre à ouvrir                                               |
| 8   | Moments forts traités comme des notifications de formulaire : une évolution = bannière verte « X est né ! »                                         | `creature-detail.tsx:139`                   | Séquences plein écran (évolution, capture, montée de niveau, victoire)                                |
| 9   | Typographie système + variantes shadcn (`h1`, `muted`) ; palette gris/bleu neutre ; clair/sombre automatique                                        | `text.tsx`, `packages/ui/src/tokens.ts`     | Police pixel pour titres, chiffres et boutons ; palette « Crépuscule » ; thème jeu unique             |
| 10  | Boutons shadcn arrondis `outline`/`ghost`, sans relief                                                                                              | `ui/button.tsx`                             | Boutons pixel à relief (ombre portée 4 dp qui s'écrase à l'appui), variantes par rôle                 |
| 11  | Barre d'onglets et en-têtes natifs par défaut (« Créature », « Combat »)                                                                            | `(tabs)/_layout.tsx`, `(app)/_layout.tsx`   | Barre d'onglets personnalisée avec bouton central « Courir » ; en-têtes de jeu (cadre + retour pixel) |
| 12  | Chargements = `ActivityIndicator` ; vides = texte gris ; erreurs = bannière                                                                         | `query-state.tsx`                           | Coureur animé ; états vides illustrés par une créature ; erreurs dans une boîte de dialogue de jeu    |
| 13  | Aucun retour haptique ni sonore                                                                                                                     | —                                           | `expo-haptics` (phase 2), `expo-audio` (phase 4), coupables dans les réglages                         |
| 14  | « Se déconnecter » sur l'accueil ; Strava et import GPX dans l'onglet Sorties                                                                       | `index.tsx`, `activity-list.tsx`            | Écran Profil / Réglages (depuis l'avatar du HUD)                                                      |

### 1.4 Nombre d'actions pour les tâches courantes

| Tâche                      | Aujourd'hui                                                                      | Cible                                                                       |
| -------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Lancer une sortie          | Accueil → défiler sous les stats et la carte créature → bouton (1–2 gestes)      | Bouton central de la barre d'onglets, depuis partout (1)                    |
| Réclamer une mission       | Accueil → défiler jusqu'aux missions → Réclamer, une par une                     | Badge « ! » sur le tableau de quêtes → « Tout réclamer » (2)                |
| Affronter une rencontre    | Accueil → défiler jusqu'aux rencontres → Affronter                               | La créature sauvage apparaît dans la scène du hub → la toucher (1)          |
| Faire évoluer              | Créatures → fiche → défiler jusqu'à la carte Évolution → bouton (3 + défilement) | Tuile qui brille dans la grille + bulle sur le hub → fiche, CTA en haut (2) |
| Changer de créature active | Créatures → fiche → défiler en bas → Rendre active (3)                           | Appui long sur une tuile → « Rendre active » (2)                            |
| Attaquer une zone rivale   | Carte → toucher l'hexagone → défiler pour trouver la fiche → bouton (3+)         | Carte → hexagone → bottom sheet → Attaquer (3, sans défilement)             |
| Lancer un duel             | Ligue → Lancer un duel (2)                                                       | Arène → Duel (2), inchangé mais sans texte autour                           |

---

## 2. Direction artistique

**Concept : « Crépuscule 16-bit ».** Le monde de RunMon se vit à l'heure où l'on court : lever et coucher
du soleil. Fonds indigo profond, panneaux bleu nuit, boîtes de dialogue en parchemin crème, et une seule
couleur d'action chaude, l'**orange braise**, qui est aussi celle du coureur et de Flamorce. Le résultat
doit évoquer Pokémon Or/Cristal pour la lisibilité des boîtes, Stardew Valley pour la chaleur, Eastward
pour la finition moderne (lumière, particules), sans jamais tomber dans le « rétro bricolé ».

Principes :

1. **La créature d'abord.** Chaque écran a un sujet vivant (créature, coureur, arène). Les données sont
   au service de ce sujet.
2. **Pixel structurel, texte lisible.** Cadres, boutons, barres, icônes et chiffres sont pixel ; les
   paragraphes longs restent dans une police lisible (§ 2.3).
3. **Une couleur d'action.** L'orange braise signale « ce que je peux faire maintenant ». L'or est
   réservé aux récompenses. Le reste est calme.
4. **Grille entière.** Tout ce qui est pixel s'affiche à un facteur entier (§ 2.4). Jamais de sprite
   mis à l'échelle ×1,5.

### 2.1 Palette

Palette maîtresse de 32 couleurs, dont dérivent l'interface **et** les sprites (les créatures n'utilisent
que des couleurs de cette palette, plus leurs teintes propres validées en revue).

**Neutres — rampe « Nuit » (froide, biaisée indigo)**

| Token       | Hex       | Usage                                          |
| ----------- | --------- | ---------------------------------------------- |
| `night-950` | `#0d0e1f` | Contours de sprites et de cadres, ombres dures |
| `night-900` | `#16182f` | Fond d'écran                                   |
| `night-800` | `#1f2346` | Panneau                                        |
| `night-700` | `#2b3060` | Panneau surélevé, tuile                        |
| `night-600` | `#3e4583` | Liseré clair des cadres, séparateurs           |
| `night-400` | `#9aa0d6` | Texte secondaire (≥ 4,5:1 sur `night-900`)     |
| `night-200` | `#c9cdef` | Texte sur panneau, icônes inactives            |
| `paper-50`  | `#f6eedb` | Boîte de dialogue, parchemin, texte principal  |
| `paper-200` | `#e3d3ad` | Ombre interne du parchemin                     |
| `paper-ink` | `#2a2238` | Texte sur parchemin                            |

**Couleurs de rôle**

| Rôle                        | Clair     | Base      | Sombre    | Usage                                                   |
| --------------------------- | --------- | --------- | --------- | ------------------------------------------------------- |
| `ember` (primary, action)   | `#ffb26b` | `#ff7a2f` | `#c24a17` | Bouton principal, Courir, onglet actif, créature active |
| `gold` (récompense)         | `#ffe27a` | `#ffc93c` | `#c98a12` | Foulées, coffres, « Réclamer », légendaire              |
| `leaf` (succès, PV)         | `#9ff08a` | `#4fcf5a` | `#2a8f3e` | PV, validation, zones alliées                           |
| `ruby` (danger, ennemi)     | `#ff8a94` | `#ff4d5e` | `#b3243a` | PV bas, dégâts, zones rivales, abandon                  |
| `sky` (joueur, information) | `#8fd3ff` | `#3fa9ff` | `#1d69c4` | Vos zones, Souffle, liens, info                         |
| `violet` (rare, mystère)    | `#d3a6ff` | `#a86bff` | `#6a3bc0` | Épique, Essences, sièges                                |

**Raretés** — chaque rareté a un cadre, une couleur et un traitement, pas seulement une couleur
(daltonisme) :

| Rareté     | Cadre                       | Couleur          | Traitement                                          |
| ---------- | --------------------------- | ---------------- | --------------------------------------------------- |
| Commun     | Liseré simple `night-600`   | `#a9b0cf` pierre | Aucun                                               |
| Rare       | Double liseré               | `sky`            | 1 éclat fixe dans le coin                           |
| Épique     | Double liseré + coins ornés | `violet`         | Éclat qui scintille toutes les 4 s                  |
| Légendaire | Cadre doré à motifs         | `gold`           | Reflet balayant le cadre + particules à l'ouverture |

**Types (10)** — une couleur et une **icône 12×12** chacun : Eau `#3d8bff` (goutte), Feu `#ff6a2b`
(flamme), Plante `#4fcf5a` (feuille), Électrique `#ffd23f` (éclair), Terre `#b98545` (roche),
Vent `#8fe3d8` (rafales), Ténèbres `#7b4fb8` (lune), Endurance `#ff5fa2` (cœur), Sociable `#8f9bff`
(bulle), Normal `#c4c0b4` (jeton).

**Territoires** : vos zones `sky`, alliées `leaf`, rivales `ruby`, bouclier = remplissage hachuré

- icône, jamais une simple opacité.

### 2.2 Contraste

- Texte ≥ 4,5:1 sur sa surface, chiffres de HUD ≥ 7:1 (lus en courant, en plein soleil).
- Le texte sur `ember`, `gold`, `leaf` est `night-950`, jamais blanc.
- Toute information portée par la couleur l'est aussi par une forme ou une icône (rareté, type,
  territoire, PV bas qui clignote).
- Les tests de contraste de `packages/ui` s'étendent aux nouveaux tokens.

### 2.3 Typographies

| Rôle                 | Police                              | Tailles (dp) | Usage                                                       |
| -------------------- | ----------------------------------- | ------------ | ----------------------------------------------------------- |
| Display / titres     | **Pixelify Sans** 600–700 (OFL)     | 32 · 24 · 20 | Titres d'écran, noms de créatures, « VICTOIRE »             |
| Interface / chiffres | **Pixelify Sans** 500               | 20 · 16 · 14 | Boutons, HUD, PV, XP, compteurs, onglets, badges            |
| Micro-étiquettes     | **Silkscreen** 400 (OFL), capitales | 10 · 12      | « NIV. », « RARE », coût en Souffle — 2 mots maximum        |
| Texte courant        | Police système                      | 16 / 24      | Descriptions, aide, règles, réglages : tout texte > 1 ligne |

Exception ([ADR 0036](../decisions/0036-pixel-pour-le-jeu-interface-sobre.md)) : les chiffres de la
sortie en cours sont en police système grasse à chasse fixe (variante `stat`), lus en mouvement.

Règles : pas de police pixel sous 12 dp ; interlettrage +0,5 sur Silkscreen ; `maxFontSizeMultiplier`
1,3 sur la police pixel (la mise en page tient), illimité sur le texte courant. Les polices sont
embarquées (fichiers TTF dans `apps/mobile/assets/fonts`, plugin `expo-font`).

### 2.4 Grille de pixels et composition

- **1 pixel d'art d'interface = 2 dp.** Bordures 2 dp, ombres décalées de 2 ou 4 dp, coins crantés par
  marches de 2 dp. Aucun `rounded-*` sur les éléments de jeu.
- **Sprites de créatures** : toile 64×64, affichée à **64, 128 ou 192 dp** (×1, ×2, ×3). Coureur :
  64×64, affiché à 64 ou 128 dp. Icônes : 12×12, affichées à 12, 24, 36 ou 48 dp.
- Espacements sur l'échelle Tailwind existante (pas de 4 dp), toujours pairs.
- Marges d'écran 16 dp ; zone de pouce = tiers inférieur : toutes les actions principales y sont.
- Un écran = une scène ou un sujet en haut, l'action en bas. Jamais plus de 2 niveaux de cadres
  imbriqués.

### 2.5 Cadres, bordures, ombres

| Cadre      | Construction                                                                                             | Usage                                 |
| ---------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `panel`    | Fond `night-800`, contour 2 dp `night-950`, liseré intérieur haut-gauche 2 dp `night-600`, coins crantés | Panneaux, listes, bottom sheets       |
| `paper`    | Fond `paper-50`, contour `night-950`, ombre interne bas-droite `paper-200`                               | Boîte de dialogue, coach, récompenses |
| `inset`    | Fond `night-900`, liseré intérieur bas-droite clair (creusé)                                             | Barres, champs, emplacements vides    |
| `rarity-*` | `panel` + liseré de la rareté (§ 2.1)                                                                    | Tuiles et fiches de créatures         |

Ombres : **uniquement des ombres dures** (décalage 4 dp vers le bas, `night-950`, sans flou). Pas de
`shadow-sm` flou, pas de dégradés sur l'interface. Les dégradés et halos sont réservés aux décors et
effets (lumière de lever de soleil, aura légendaire).

Les cadres sont construits **en code** (Views), pas en images 9-slice : thémables, nets à toute taille,
sans coût d'asset (Android ne gère pas `capInsets`).

### 2.6 Animations et transitions — règles

- **Sprites : animation par images, jamais interpolée** (6–8 i/s, timing en marches).
- **Interface : mouvements courts et francs** : 120 ms (appui), 200 ms (apparition), 300 ms (écran).
  Courbes `easeOut` ; rebond uniquement sur les récompenses.
- Transitions d'écran : fondu + glissement de 8 dp ; vers le combat, **volet en damier pixel** (400 ms)
  — la signature du jeu.
- Pas d'animation permanente hors : idle de la créature au hub et sur la fiche, scintillement des raretés
  épiques et légendaires, badge « ! » qui sautille quand une récompense attend.
- `useReducedMotion` : toutes les séquences gardent leur information (texte, valeurs finales) sans
  mouvement ; les secousses et flashs sont supprimés.

### 2.7 Conventions visuelles des récompenses

| Récompense   | Icône                  | Couleur | Arrivée                                                       |
| ------------ | ---------------------- | ------- | ------------------------------------------------------------- |
| XP           | Orbe à étoile          | `sky`   | Orbes qui volent vers la barre d'XP, qui se remplit par crans |
| Foulées      | Pièce-empreinte        | `gold`  | Compteur qui défile + « tink »                                |
| Essence (×8) | Cristal teinté du type | type    | Cristal qui tombe et rebondit une fois                        |
| Créature     | Sprite                 | rareté  | Silhouette → flash → révélation (§ 5)                         |
| Objet rare   | Coffre                 | rareté  | Coffre qui tremble puis s'ouvre, rayons de la couleur         |

---

## 3. Architecture de navigation

```
┌──────────────────────────────────────────────┐
│ HUD : [avatar] Foulées · Essences   [cloche]  │  ← avatar → Profil / Réglages / Sorties
│                                               │
│                  (écran)                      │
│                                               │
├──────┬──────────┬──────────┬────────┬────────┤
│ Camp │ Créatures│ ▲COURIR▲ │ Carte  │ Arène  │
└──────┴──────────┴──────────┴────────┴────────┘
```

| Onglet        | Contenu                                                                  | Remplace             |
| ------------- | ------------------------------------------------------------------------ | -------------------- |
| **Camp**      | Hub : scène, créature active, quêtes, rencontres, sièges à jouer, saison | Accueil              |
| **Créatures** | Collection (grille), équipe, réserve, bestiaire                          | Créatures            |
| **COURIR**    | Bouton central surélevé (64 dp), ouvre la sortie en modal plein écran    | Bouton de l'accueil  |
| **Carte**     | Carte plein écran, zones, sièges, garnisons, rente                       | Carte + écran Zones  |
| **Arène**     | Duel de ligue, saison, défense, équipe & boss de la semaine, historique  | Ligue + écran Équipe |

- **Sorties** (historique, import GPX, Strava) passent dans **Profil**, ouvert depuis l'avatar du HUD :
  c'est un journal consulté occasionnellement, pas une destination de jeu. Le résultat d'une sortie
  reste accessible depuis la notification et le hub (« Dernière sortie »).
- Les routes Expo Router existantes restent valides (`/battle/[id]`, `/creature/[id]`, `/run`…) :
  les liens des notifications push ne cassent pas. `/league` et `/activities` deviennent des
  redirections si l'onglet est renommé.
- Le HUD est le même composant partout ; il se masque en combat et pendant une sortie.

---

## 4. Écrans principaux

### 4.1 Camp (hub)

Haut : HUD. Centre (≈ 55 % de l'écran) : **scène** 2 couches (ciel qui suit l'heure locale : aube,
jour, crépuscule, nuit ; sol avec feu de camp). La **créature active à 192 dp** respire (idle), le
**coureur** du joueur est assis à côté. Une **bulle** au-dessus de la créature porte le message le plus
utile du moment, par priorité :

1. Rencontre en attente → « Une créature sauvage t'a suivi ! » (la créature sauvage apparaît en
   silhouette dans les buissons ; la toucher lance le combat).
2. Évolution possible → « Je me sens changer… »
3. Missions à réclamer → « 2 récompenses t'attendent ! »
4. Siège à jouer, défense subie, fin de saison proche.
5. Série menacée → « Plus qu'une sortie cette semaine pour garder votre série ! » (lance une sortie).
6. Première sortie pas encore faite → invitation à courir (lance une sortie).
7. Sinon : progression (« Encore 2,4 km avant le niveau 13 »).

Toucher la créature : elle saute, cœur pixel (petit plaisir sans coût). Sous la scène, une rangée de
**3 boutons-icônes à badge** — Quêtes, Rencontres, Série (semaines de série, ouvre Profil). Puis un
panneau **« Prochaine sortie »** (liseré braise, bouton Courir) dit ce qu'une sortie rapporterait
maintenant, en 3 lignes au plus, seulement celles qui s'appliquent : série à garder ou à lancer, niveau
suivant de la créature active, bonus de repos, quêtes qui avancent en courant (version « première
sortie » pour un nouveau joueur). Ce sont des gains à venir, pas des statistiques. Puis la jauge « XP du
jour sans courir », suivie de la comparaison avec la course (1 XP par mètre). Pas de tuiles de statistiques :
totaux et détail de la série restent dans Profil. Les quêtes de course passent en tête de liste.

### 4.2 Créatures

- En-tête : **équipe** en 6 emplacements (sprites 64 dp, créature active marquée d'une couronne `ember`),
  réordonnables plus tard.
- Grille 3 colonnes de **tuiles** (sprite 64 dp, cadre de rareté, icône de type, niveau). Les tuiles
  « peut évoluer » ont un liseré pulsant `gold`.
- Filtres en puces-icônes : type, rareté, équipe/réserve ; tri niveau / récent / rareté. Pas de champ
  de recherche avant 50 créatures.
- `FlatList` (virtualisée) : la réserve grandit.
- **Bestiaire** ([ADR 0030](../decisions/0030-bestiaire-joueur.md)) : deuxième vue de l'onglet
  (« Collection | Bestiaire »). Grille numérotée de tout le catalogue : capturée (sprite, cadre de
  rareté), vue (silhouette, nom), inconnue (silhouette creusée, « ??? ») ; filtres type et
  capturées / manquantes. La fiche d'espèce donne toujours l'indice « Où la trouver ».

**Fiche créature** : fond de la couleur du type ; sprite 192 dp animé sur un socle ; nom, rareté, type ;
barre d'XP pixel. Onglets internes **Stats · Capacités · Évolution** (au lieu de 4 cartes empilées).
Stats en barres horizontales avec la part « entraînement » en surbrillance. CTA collé en bas : « Rendre
active » ou « Faire évoluer » quand c'est possible.

### 4.3 Combat

```
┌───────────────────────────────┐
│ ┌plaque ennemi┐               │
│ │Nom   NIV 12 │      [sprite] │  ← arène : décor selon le terrain / la zone
│ │PV ▮▮▮▮▮▯▯   │     ═socle═   │
│ └─────────────┘               │
│ [sprite dos]   ┌plaque joueur┐│
│   ═socle═      │PV 48/60 ◆◆◇ ││  ◆ = Souffle
│                └─────────────┘│
├───────────────────────────────┤
│ « Flamorce utilise Braise ! » │  ← boîte de dialogue parchemin
├───────────────┬───────────────┤
│ Braise    ◆◆  │ Charge     —  │  ← capacités 2×2, bord à la couleur du type
│ Rugir     ◆   │ Esquive   ◆   │
├───────┬───────┼───────┬───────┤
│Équipe │Capture│ Auto  │ Fuir  │
└───────┴───────┴───────┴───────┘
```

- Arène : 5 décors (route, ville, forêt/trail, montagne, berge), choisis par terrain ou zone.
- Animations branchées sur les évènements existants du rejeu : `act` = élan vers l'avant ; `hit` =
  clignotement blanc 2 images + secousse ; `crit` = gel 80 ms + flash + « CRITIQUE ! » ; `dodge` = pas
  de côté + traînée ; `heal` = étincelles vertes ; `ko` = chute et fondu en damier ; `capture` = anneau
  qui se resserre, 3 oscillations, puis éclat.
- Les chiffres de dégâts sortent du sprite touché (police pixel, contour noir), couleur de l'efficacité.
- Le coach (`BattleCoach`) devient une **bulle de la créature** au-dessus du menu, fermable.
- Le journal complet reste accessible (bouton « Journal ») pour les lecteurs d'écran et les curieux.
- **Victoire** : bandeau « VICTOIRE » qui tombe, XP en orbes, Foulées qui défilent, puis la rencontre
  ou le coffre. **Défaite** : écran calme, créature K.O. qui se relève, un conseil du coach, « Revanche »
  si disponible. Pas de punition visuelle.

### 4.4 Carte

- **Plein écran**, style de carte personnalisé (JSON Google Maps sur Android, `provider="google"` à
  évaluer sur iOS) : terres `night-800`, eau `#1d2a5c`, routes `night-600`, libellés réduits. La carte
  reste une vraie carte (rues lisibles), le Pixel Art vient de ce qui est posé dessus.
- Hexagones : contour 3 dp, remplissage 35 %, hachures pour le bouclier.
- Marqueurs pixel 24×24 (affichés 48 dp) : drapeau de siège, tour de garnison (avec mini-sprite du
  défenseur), coffre de rente, et **le coureur du joueur orienté dans sa direction** (les 8 directions
  existent déjà).
- HUD flottant : nombre de zones, rente prête (pièce qui brille), bouton « ? » (règles), bouton
  « Mes zones ».
- Toucher un hexagone → **bottom sheet** : propriétaire (anonymisé comme aujourd'hui), garnison en
  sprites, bouclier, actions (Attaquer / Renforcer / Voir). Historiques de sièges et d'assauts dans
  « Mes zones ».

### 4.5 Quêtes et progression

- **Tableau de quêtes** (modal depuis le Camp) : missions du jour en **parchemins** (titre, barre à
  crans, icônes de récompense). Mission terminée → le parchemin s'illumine, bouton `gold` « Réclamer » ;
  « Tout réclamer » si plusieurs. Remplacer = petite icône de dé.
- **Hebdomadaire** : une piste à jalons (coffres sur une ligne), le prochain coffre mis en avant.
- **Saison** : piste horizontale vers le légendaire (silhouette dorée au bout), temps restant en compte
  à rebours.
- Non couverts par l'API aujourd'hui (changements fonctionnels, à décider séparément) : niveau de
  joueur, succès, prestige. La refonte prépare les composants (`AchievementBadge`, `LevelRing`) mais
  n'invente pas les règles.

---

## 5. Feedbacks

| Évènement               | Visuel                                                                                                | Haptique (`expo-haptics`) | Son (phase 4)        | Durée         |
| ----------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------- | -------------------- | ------------- |
| Gain d'XP               | Orbes → barre qui se remplit par crans                                                                | légère, par cran (max 5)  | « blip » montant     | 0,6–1,2 s     |
| Montée de niveau        | Barre pleine qui flashe, « NIV. 13 ! », rayons derrière le sprite                                     | `success`                 | jingle 1 s           | 1,5 s         |
| Mission terminée        | Parchemin qui s'illumine, badge « ! » au Camp                                                         | légère                    | « ding »             | 0,4 s         |
| Récompense réclamée     | Icônes qui volent vers le HUD, compteurs qui défilent                                                 | moyenne                   | « tink » ×n          | 0,8 s         |
| Nouvelle créature       | Fond noir, silhouette, flash, révélation, cadre de rareté, nom en grand                               | `success`                 | fanfare selon rareté | 2–3 s         |
| Évolution               | Plein écran : sprite qui alterne avec la silhouette de plus en plus vite, flash blanc, nouvelle forme | lourde au flash           | montée + accord      | 3 s, passable |
| Victoire                | Bandeau qui tombe, confettis pixel (40 particules max)                                                | `success`                 | fanfare courte       | 1,5 s         |
| Défaite                 | Désaturation, le sprite se relève                                                                     | aucune                    | 2 notes descendantes | 1 s           |
| Territoire conquis      | Hexagone qui se remplit depuis le centre, drapeau planté                                              | moyenne                   | « clac » de drapeau  | 1 s           |
| Objet rare / légendaire | Coffre qui tremble, rayons de la couleur de rareté                                                    | lourde à l'ouverture      | carillon             | 2 s           |

Règles : une seule séquence plein écran à la fois (file d'attente), toujours **passable** d'un toucher,
jamais rejouée au retour sur l'écran ; particules plafonnées ; sons et vibrations désactivables (Profil)
et coupés en mode silencieux.

---

## 6. Design system

Emplacement : `src/shared/components/ui` (composants RN Reusables restylés) et
`src/shared/components/game` (composites de jeu partagés). Les composants propres à une feature restent
dans la feature. Variantes en `cva`, pas de props fourre-tout.

### 6.1 Fondamentaux

| Composant      | Apparence / variantes                                                                                                                           | États                                                                                 | Mobile                                    |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------- |
| `Button`       | Pixel à relief. `primary` (ember), `reward` (gold), `secondary` (panel), `danger` (ruby), `ghost`. Tailles `md` 44 dp, `lg` 52 dp, `icon` 44×44 | normal, appuyé (−4 dp, ombre 0), désactivé (grisé + motif), `pending` (points animés) | Haptique légère à l'appui ; zone ≥ 44 dp  |
| `PixelFrame`   | `panel`, `paper`, `inset`, `rarity` (+ `rarity` prop)                                                                                           | sélectionné (liseré `ember`)                                                          | Construit en Views, pas d'image           |
| `Text`         | `display`, `title`, `label`, `micro`, `number`, `body`, `caption`                                                                               | —                                                                                     | Multiplicateur de taille plafonné (pixel) |
| `GameIcon`     | Sprite 16×16, tailles 16/32 dp, teinte optionnelle                                                                                              | inactif (night-400)                                                                   | Remplace `lucide` dans l'interface de jeu |
| `Badge`        | `count` (pastille ruby), `alert` (« ! » qui sautille), `new`                                                                                    | —                                                                                     | Toujours doublé d'un libellé accessible   |
| `StatBar`      | `hp` (vert → jaune → rouge sous 25 %, clignote), `xp` (sky, crans), `breath` (losanges), `progress` (ember), `mission` (gold)                   | animation de remplissage par crans                                                    | `progressbar` accessible                  |
| `ResourceChip` | Icône + nombre (Foulées, Essence de type, XP du jour)                                                                                           | gain (+n qui flotte)                                                                  | Touch → infobulle                         |
| `Tooltip`      | Petite boîte `paper` avec flèche pixel                                                                                                          | —                                                                                     | Sur appui long, fermeture au toucher      |
| `DialogBox`    | Boîte `paper`, texte qui s'écrit (désactivé si mouvement réduit), flèche ▼ qui clignote                                                         | en cours, terminé                                                                     | Toucher = finir / suivant                 |
| `GameModal`    | Cadre `panel`, titre `display`, entrée en zoom 0,9 → 1                                                                                          | —                                                                                     | Plein écran sur petit téléphone           |
| `BottomSheet`  | `panel`, poignée pixel, 2 hauteurs                                                                                                              | —                                                                                     | Respecte l'encart du bas                  |
| `Toast`        | Bandeau `paper` qui glisse depuis le HUD, icône de l'évènement                                                                                  | —                                                                                     | Région live polie                         |
| `EmptyState`   | Créature qui dort + une phrase + une action                                                                                                     | —                                                                                     | —                                         |
| `LoadingState` | Coureur qui court sur place (sprite) + libellé                                                                                                  | —                                                                                     | `accessibilityLabel` conservé             |
| `ErrorState`   | `DialogBox` avec la créature inquiète + Réessayer                                                                                               | —                                                                                     | —                                         |

Les confirmations destructives restent des `Alert.alert` natives (règle du projet).

### 6.2 Composants de jeu

| Composant                                                         | Rôle                                                                              | Variantes / états                                        |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `CreatureSprite`                                                  | Affiche une espèce : sprite animé si disponible, statique sinon, silhouette sinon | tailles 64/128/192 ; `idle`, `still`, `silhouette`, `ko` |
| `CreatureTile`                                                    | Tuile de grille                                                                   | rareté, active, peut évoluer, sélectionnée, réserve      |
| `CreatureHero`                                                    | En-tête de fiche : socle, sprite, nom, rareté, type                               | —                                                        |
| `RarityFrame`/`RarityBadge`                                       | Cadre et étiquette de rareté (§ 2.1)                                              | 4 raretés                                                |
| `TypeBadge`                                                       | Icône + nom du type                                                               | compact (icône seule + libellé accessible)               |
| `RewardIcon` / `RewardReveal`                                     | Récompense en icône ; séquence de révélation                                      | XP, Foulées, Essence, créature, coffre                   |
| `QuestScroll`                                                     | Mission en parchemin                                                              | en cours, terminée, réclamée, d'hier                     |
| `MilestoneTrack`                                                  | Piste à jalons (hebdo, saison)                                                    | —                                                        |
| `LeagueEmblem`                                                    | Blason de division                                                                | par division                                             |
| `RankRow`                                                         | Ligne de classement / duel                                                        | victoire, défaite, revanche dispo                        |
| `HexMarker` / `ZoneSheet`                                         | Marqueurs et fiche de zone                                                        | mienne, alliée, rivale, bouclier                         |
| `Arena`, `FighterPlate`, `MoveButton`, `DamageNumber`, `BattleFx` | Combat                                                                            | effets par évènement de rejeu                            |
| `HudBar`, `GameTabBar`                                            | Navigation                                                                        | —                                                        |

Règle de réutilisation : un composant de jeu reçoit des **données du contrat** (`Creature`, `Mission`…)
ou des primitives, jamais une requête ; il ne connaît pas l'API.

---

## 7. Assets et production

### 7.1 Inventaire

| Famille                 | Contenu                                                                                                                                 | Volume                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Créatures               | ≈ 90 espèces (44 lignes d'évolution du catalogue `game-core` : communes à 3 stades, rares et épiques à 2, légendaires à 1) ; face + dos | ≈ 180 vues statiques         |
| Animations de créatures | idle 4 im. (face, dos), attaque 4 im., touché 2 im., K.O. 4 im.                                                                         | par vagues (§ 7.3)           |
| Coureur                 | 2 coureurs × 8 directions (existants) ; course 6 im. ×8 dir. ; assis (hub)                                                              | 2 × (8 + 48 + 1)             |
| Décors                  | Camp (aube, jour, crépuscule, nuit), 5 arènes, fond de fiche par type                                                                   | 4 + 5 + 8                    |
| Icônes                  | Onglets (5), ressources (Foulées, XP, 8 Essences), types (8), raretés, statuts, actions, quêtes                                         | ≈ 60 icônes 16×16            |
| Marqueurs de carte      | Siège, garnison, coffre de rente, bouclier, joueur                                                                                      | ≈ 8 × 24×24                  |
| Effets (VFX)            | Impact, critique, soin, capture, montée de niveau, coups des 8 types, confettis                                                         | ≈ 16 planches 32×32 ou 64×64 |
| Interface               | Aucun asset image : cadres et barres en code                                                                                            | —                            |
| Sons (phase 4)          | ≈ 20 bruitages courts + 2 jingles                                                                                                       | —                            |

### 7.2 Règles de production

- **Toiles** : créatures et coureur 64×64 ; icônes 12×12 (affichées à 12, 24, 36 ou 48 dp, dessinées
  en grilles dans `apps/mobile/src/shared/lib/pixel-art.ts`, rendues en SVG) ; marqueurs 24×24 ; effets 32×32 ou 64×64 ;
  décors à 1 px d'art = 2 dp, largeur 200 px (couvre 400 dp), hauteur selon l'usage.
- **Style** : contour sombre de 1 px (`night-950`, « selout » coloré autorisé sur les zones claires),
  lumière en haut à gauche, 3 à 4 tons par matière, pas d'anticrénelage externe, pas de dithering
  sur les sprites de 64 px. Créature centrée, pieds sur la ligne y = 58, 4 px de marge.
- **Palette** : couleurs de la palette maîtresse + au plus 4 teintes propres à l'espèce ; la teinte
  dominante suit le type.
- **Directions** : créatures en face (sud) et dos (nord) ; coureur en 8 directions.
- **Images** : idle 4 images à 6 i/s ; attaque 4 à 8 i/s ; planches horizontales, images de taille égale.
- **Formats** : PNG 32 bits sources ; en sortie, PNG pré-agrandis au plus proche voisin (§ 9.3).
- **Arborescence** :
  ```
  assets/                         ← sources (hors bundle) : .png/.aseprite, une espèce par dossier
    creatures/<speciesId>/front.png, back.png, idle-front.png, …
  apps/mobile/assets/sprites/     ← exports générés (bundle), même arborescence
  apps/mobile/src/shared/sprites/registry.ts  ← table générée speciesId → require()
  ```
- **Variantes** (chromatiques/« shiny », saisonnières) : même toile, palette échangée par un script, jamais
  redessinées.

### 7.3 Cohérence à grande échelle

1. Une **planche de style** de référence (les 3 starters + 1 de chaque rareté) validée avant la
   production en série ; chaque nouvelle créature est générée **à partir de cette référence** (PixelLab
   avec image de style, puis retouche).
2. Une **revue côte à côte** : chaque sprite est vu dans la grille avec ses voisins avant intégration.
3. Un **test automatisé** : chaque espèce de `@runmon/game-core` a une entrée dans le registre (ou est
   listée comme « silhouette » volontairement) ; dimensions et nombre d'images vérifiés.
4. **Ordre de production** : starters et leurs évolutions → espèces communes (les plus rencontrées) →
   rares → épiques → légendaires (une par saison). Tant qu'un sprite manque, la silhouette de repli
   aux couleurs du type s'affiche : le jeu n'est jamais bloqué par l'art.

---

## 8. Appareils et responsive

- **Portrait verrouillé** (déjà le cas). Cible de conception : 375×667 dp (iPhone SE) à 430×932 dp.
- Petits écrans (< 700 dp de haut) : la scène du Camp passe de 55 % à 45 %, sprite à 128 dp.
- Tablette (`supportsTablet: true`) : colonne de jeu centrée de 480 dp max, décor étendu sur les côtés ;
  aucune mise en page spécifique.
- **Encoches et encarts** : HUD sous l'encart du haut ; barre d'onglets au-dessus de l'encart du bas
  (le bouton COURIR déborde vers le haut, pas vers le bas) ; carte plein écran sous les encarts, contrôles
  décalés.
- Zones tactiles ≥ 44 dp ; capacités de combat 72 dp de haut ; espace ≥ 8 dp entre deux actions.
- Lisibilité extérieure : chiffres du HUD et de la sortie en cours ≥ 20 dp, contraste ≥ 7:1.
- Web (`react-native-web`) : l'app mobile n'est pas une cible web ; aucune adaptation desktop prévue.

---

## 9. Architecture technique

### 9.1 Modifications par nature

| Nature            | Contenu                                                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Visuelle**      | Tokens de jeu, polices, cadres, boutons, barres, sprites, icônes, décors                                                                             |
| **UX**            | Navigation (onglet central, Profil, fusion Ligue+Équipe, Carte+Zones), hub, bottom sheet de carte, onglets de fiche, file de séquences de récompense |
| **Fonctionnelle** | Aucune pour les phases 1–3. Hors périmètre, à décider : niveau de joueur, succès, bestiaire, préférences son/vibrations côté serveur                 |
| **Architecture**  | Thème « jeu » unique ; registre de sprites généré ; ADR polices / icônes pixel / thème ; dépendances Expo listées ci-dessous                         |

### 9.2 Composants : conserver, refondre, supprimer, créer

| Action    | Composants                                                                                                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conserver | Toute la logique : `*-queries.ts`, `*-text.ts`, `battle-playback`, `use-battle-coach`, `run-session`, `use-run-tracker`, `map-geometry`, `form-errors`, `text-field` (restylé), `Screen`                                                                                                                                                                                                          |
| Refondre  | `ui/button`, `ui/text`, `ui/card` → `PixelFrame`, `pill` → `Badge`/`TypeBadge`, `progress-bar` → `StatBar`, `query-state`, `banner`, `creature-card`, `creature-list`, `creature-detail`, `fighter-panel`, `battle-view`, `mission-list`, `weekly-missions`, `drop-card`, `player-summary`, `territory-map`, `league-panel`, `season-card`, `activity-result`, `starter-picker`, `(tabs)/_layout` |
| Supprimer | `CreatureAvatar` (initiale), `MapLegend` (devient une aide « ? »), le paragraphe d'intro de Ligue et Carte                                                                                                                                                                                                                                                                                        |
| Créer     | `shared/components/game/*` (§ 6.2), `HudBar`, `GameTabBar`, `CreatureSprite` + registre, `RewardQueue` (file de séquences), écran `profile`                                                                                                                                                                                                                                                       |

### 9.3 Points techniques à valider tôt

1. **Netteté des sprites.** `Image` de React Native agrandit en bilinéaire (flou). Solution retenue :
   exporter des PNG **pré-agrandis au plus proche voisin** à la taille physique maximale utilisée
   (×9 : 576 px pour une toile de 64), de sorte que l'appareil ne fasse que **réduire**. À vérifier sur
   un Android 2,625× et un iPhone 3×. Repli si le flou persiste : rendu par `@shopify/react-native-skia`
   (filtre « nearest »), dépendance lourde, à justifier dans une ADR seulement si nécessaire.
2. **Animation de planche** : une `View` à `overflow: hidden` qui décale une image de planche par pas
   entiers (Reanimated, sur le thread UI). Pas de bibliothèque supplémentaire.
3. **Thème unique** : un troisième jeu de valeurs `game` dans `packages/ui/src/tokens.ts` (mêmes noms
   sémantiques, contrastes testés) + tokens de jeu (`rarity-*`, `type-*`, `territory-*`, rampe `night`).
   `ThemeProvider` mobile applique `game` quel que soit le thème système ; `userInterfaceStyle: "dark"`.
   Le web garde `light`/`dark`.
4. **Dépendances** (toutes du SDK Expo 58, une ADR 0027 les justifie) : `expo-font` (polices pixel),
   `expo-haptics` (retours tactiles), `expo-audio` (phase 4). Rien d'autre sans besoin démontré.
5. **Icônes** : les icônes pixel deviennent le jeu d'icônes de l'application ; `lucide-react-native`
   est retiré progressivement (pas deux jeux d'icônes en parallèle à terme, règle du projet).
6. **Performance** : idle animé seulement au Camp, sur la fiche et en combat ; la grille est statique
   (animation à l'appui) ; `FlatList` pour la collection ; particules plafonnées ; préchargement des
   polices et du décor du Camp derrière l'écran de démarrage.

---

## 10. Plan d'action

| Écran / Composant                         | Problème actuel                              | Solution                                              | Impact        | Complexité | Priorité |
| ----------------------------------------- | -------------------------------------------- | ----------------------------------------------------- | ------------- | ---------- | -------- |
| Tokens + thème jeu                        | Palette SaaS, clair/sombre auto              | Palette Crépuscule, thème unique                      | Très fort     | Faible     | P0       |
| Polices                                   | Police système partout                       | Pixelify Sans + Silkscreen                            | Très fort     | Faible     | P0       |
| `CreatureSprite` + registre               | Initiale dans un rond                        | Sprite / silhouette, pré-agrandi                      | Très fort     | Moyenne    | P0       |
| `Button`, `PixelFrame`, `StatBar`, `Text` | Composants shadcn génériques                 | Primitives pixel                                      | Très fort     | Moyenne    | P0       |
| Barre d'onglets + HUD                     | Onglets natifs, pas de ressources visibles   | `GameTabBar` + COURIR central, `HudBar`               | Fort          | Moyenne    | P1       |
| Camp (hub)                                | Pile de widgets                              | Scène vivante, bulle, actions à badges                | Très fort     | Élevée     | P1       |
| Profil                                    | Déconnexion sur l'accueil, Sorties en onglet | Écran Profil (stats, sorties, Strava, réglages)       | Moyen         | Faible     | P1       |
| Collection                                | Liste administrative                         | Équipe en slots, grille par rareté, filtres           | Fort          | Moyenne    | P1       |
| Fiche créature                            | 4 cartes empilées                            | Héros + onglets + CTA collé                           | Fort          | Moyenne    | P2       |
| Combat                                    | Cartes + journal                             | Arène, sprites, plaques, menu 2×2, FX                 | Très fort     | Élevée     | P2       |
| Résultat de sortie                        | Métriques + texte                            | Séquence de récompenses                               | Fort          | Moyenne    | P2       |
| Carte                                     | Carte dans un défilement                     | Plein écran, style, marqueurs, bottom sheet           | Fort          | Élevée     | P2       |
| Quêtes / saison                           | Cartes avec barre                            | Parchemins, pistes à jalons                           | Fort          | Moyenne    | P2       |
| Arène (ligue)                             | Texte + tuiles                               | Blason de division, duel en un geste                  | Moyen         | Moyenne    | P2       |
| Onboarding                                | 3 cartes texte                               | Les 3 starters animés, choix en scène                 | Fort          | Moyenne    | P2       |
| Séquences (évolution, capture, niveau)    | Bannières                                    | `RewardQueue` + séquences plein écran                 | Très fort     | Élevée     | P3       |
| Haptique                                  | Aucune                                       | `expo-haptics` sur actions et récompenses             | Moyen         | Faible     | P3       |
| Sons                                      | Aucun                                        | `expo-audio`, bruitages, réglage                      | Moyen         | Moyenne    | P3       |
| Transitions                               | Navigation native par défaut                 | Volet damier vers le combat                           | Moyen         | Moyenne    | P3       |
| Accessibilité / perf                      | —                                            | Revue VoiceOver/TalkBack, mouvement réduit, profilage | Indispensable | Moyenne    | P3       |

**Phase 1 — Identité visuelle** : tokens et thème, polices, primitives (`Button`, `PixelFrame`,
`Text`, `StatBar`, `Badge`, `GameIcon`), `CreatureSprite` avec silhouettes + spike de netteté,
planche de style des 3 starters. _Dépendances : validation § 11._

**Phase 2 — Transformation mobile** : `GameTabBar` + COURIR, `HudBar`, Profil, Camp, états
chargement/vide/erreur. _Dépend de la phase 1._

**Phase 3 — Interfaces de jeu** : collection, fiche, combat, résultat de sortie, carte, quêtes, arène,
onboarding. _Dépend des phases 1–2 et des sprites des starters ; le reste du bestiaire s'affiche en
silhouette en attendant._

**Phase 4 — Finitions** : séquences de récompense, haptique, sons, transitions, revue accessibilité et
performance sur appareils réels.

Chaque étape : lint, typecheck, tests, `bundle:check`, vérification sur appareil ; aucun changement
d'API.

---

## 11. Choix structurants à valider

1. **Thème jeu unique et sombre (« Crépuscule »)** sur mobile, à la place du clair/sombre automatique.
2. **Navigation** : Camp · Créatures · COURIR · Carte · Arène ; Sorties déplacées dans Profil.
3. **Polices** : Pixelify Sans + Silkscreen pour le jeu, police système pour le texte long.
4. **Icônes pixel** maison qui remplacent `lucide-react-native` à terme (ADR).
5. **Production des sprites** : PixelLab à partir d'une planche de style validée, puis retouche ;
   silhouettes de repli en attendant.
