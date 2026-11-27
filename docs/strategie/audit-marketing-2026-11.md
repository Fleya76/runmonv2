# RunMon — Audit stratégique marketing et stratégie de lancement

**Date** : 17 novembre 2026. **Base** : état du dépôt au commit `3d710f9` (plus les changements non commités sur la refonte Pixel Art) et sources externes citées en fin de document.

**Suites** : les choix retenus sont fixés dans la [stratégie de lancement](strategie-de-lancement.md). Depuis l'audit, le suivi GPS fonctionne écran verrouillé (18 novembre 2026, à valider sur appareils).

**Légende** : **[F]** fait vérifié (code ou source citée) · **[E]** estimation raisonnée · **[H]** hypothèse à valider.

---

## 1. Executive Summary

**Verdict : concept au potentiel réel, produit encore au stade de prototype non validé, et une stratégie actuelle qui essaie de plaire à tout le monde. Note globale : 47/100, « potentiel intéressant mais nombreuses incertitudes ».**

La demande pour « bouger pour progresser dans un jeu de créatures » est **prouvée** : Pokémon GO tourne encore autour de 20 millions de joueurs hebdomadaires et environ 500 M$ de dépenses en 2025 [F], Pikmin Bloom (marcher pour faire pousser des créatures) a connu en 2025-2026 sa meilleure année avec 36 M$ [F], et INTVL, un petit studio australien qui fait courir pour conquérir du territoire, a dépassé 2,5 millions de téléchargements grâce à TikTok [F]. Le problème n'est pas l'existence d'un marché, mais **la place qu'il laisse à un nouvel entrant solo sans licence**.

Le dépôt montre une **vitesse d'exécution technique exceptionnelle** : en quatre jours (13 → 16 novembre), 16 modules d'API ont été livrés et testés (créatures, combats, territoires H3, garnisons, ligue Elo, saisons, légendaires, équipes, raids, missions, notifications, Strava, GPX). Mais cette vitesse a produit **de l'étendue, pas de la preuve** : aucun joueur, aucune mesure, aucune monétisation, et un défaut bloquant pour la cible principale.

Les trois constats qui changent tout :

1. **Le suivi GPS ne fonctionne qu'au premier plan** [F] (`apps/mobile/src/features/run/use-run-tracker.ts:67`, `watchPositionAsync` sans tâche d'arrière-plan ni maintien de l'écran). Un coureur qui met son téléphone en poche, écran verrouillé, perd son tracé sur iOS. Pour un jeu dont la promesse est « tes kilomètres comptent », c'est le défaut numéro un, avant tout marketing.
2. **Le positionnement « pour tout le monde » est une faiblesse.** Runners, collectionneurs, compétitifs et joueurs sédentaires : ce sont quatre jeux différents. Le joueur sédentaire est la cible la plus coûteuse à acquérir, la plus disputée et celle pour qui RunMon a le moins d'avantage.
3. **Le système de territoires, le plus séduisant sur le papier, est le plus risqué au lancement** : il exige une densité locale de joueurs que RunMon n'aura pas, et INTVL occupe déjà ce terrain.

**Recommandation** : se positionner comme **« le jeu de collection de créatures pensé pour les coureurs »**, cibler en priorité le **runner-gamer de 25 à 40 ans qui a grandi avec Pokémon**, lancer en France (puis francophonie), et consacrer les 90 prochains jours à **valider la rétention avec 50 à 100 bêta-testeurs** avant le moindre euro de publicité. Geler l'ajout de fonctionnalités : la prochaine victoire n'est pas une feature, c'est une courbe de rétention.

**Investirais-je ?** Pas mon argent dans de l'acquisition ou une équipe aujourd'hui. Oui, du temps et un budget plafonné (environ 1 500 €) dans une **expérience de validation de 90 jours avec des critères d'arrêt écrits à l'avance**. Réponse détaillée en fin de document.

---

## 2. Analyse du marché

### 2.1 Taille et dynamique

| Indicateur                                       | Valeur                                                                                            | Statut                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Revenus des jeux mobiles (achats intégrés, 2025) | 82 Md$                                                                                            | [F] Sensor Tower                                     |
| Téléchargements de jeux mobiles (2025)           | 50,4 Md, en baisse de 7,2 % sur un an, deuxième année de recul                                    | [F] Sensor Tower                                     |
| Concentration                                    | Top 1 % des apps = 92,2 % des revenus IAP (toutes apps)                                           | [F] Sensor Tower                                     |
| Jeux géolocalisés de Niantic (2024)              | Plus de 30 M de joueurs mensuels, plus de 1 Md$ de revenus ; rachetés 3,5 Md$ par Scopely en 2025 | [F] Scopely, Crunchbase                              |
| Pokémon GO                                       | Plus de 20 M de joueurs hebdomadaires ; environ 526 M$ de dépenses en 2025                        | [F] Scopely ; [E] Udonis (estimation par les stores) |
| Pikmin Bloom                                     | 36 M$ sur sa 5e année, la meilleure de son histoire, environ 100 M$ cumulés                       | [F] PocketGamer.biz / AppMagic                       |
| Monster Hunter Now                               | 164 M$ sur ses 8 premiers mois, désormais sous Pikmin Bloom chaque mois depuis février 2026       | [F] AppMagic, PocketGamer.biz                        |
| INTVL (course + territoire)                      | Plus de 2,5 M de téléchargements, 182 pays                                                        | [F] communication INTVL                              |
| Strava                                           | Plus de 180 M d'inscrits, nombre de clubs multiplié par 4 en 2025                                 | [F] Strava                                           |
| Coureurs en France                               | 13,2 M de pratiquants déclarés en 2025 (12,4 M en 2024)                                           | [F] Observatoire du Running 2026                     |

**Lecture critique** :

- **Le marché du jeu mobile est mature et se concentre** [F]. Les téléchargements baissent et les revenus montent légèrement : on gagne en monétisant mieux une base existante, pas en arrivant. C'est défavorable à un nouvel entrant financé par la publicité.
- **Le sous-marché « bouger pour jouer » est stable et rentable, mais dominé par des licences** (Pokémon, Pikmin, Monster Hunter). Sans licence, le meilleur cas observable est INTVL : une traction réelle, mais sur une mécanique simple et très visuelle (dessiner une boucle et posséder ce qu'elle entoure).
- **Le running est en croissance** [F], c'est le vent porteur le plus solide du dossier. Les coureurs sont déjà équipés d'apps (Strava, Garmin, Runna) : on ne leur vend pas une app de course, on leur vend **une raison supplémentaire de sortir**.

### 2.2 Segments et marché adressable

Le chiffrage descendant (« 1 % des 13 M de coureurs ») n'a aucune valeur prédictive. Le calcul utile est **ascendant** :

- **Segment prioritaire** [H] : coureurs de 25 à 40 ans ayant grandi avec Pokémon (Game Boy, DS) et jouant encore occasionnellement. Aucune donnée publique ne mesure ce recoupement. **Il faut le mesurer par la liste d'attente** (voir § 7).
- **Ordre de grandeur** [E] : si 5 à 10 % des 13,2 M de coureurs français ont moins de 40 ans et une affinité forte avec les jeux de créatures, on obtient 0,6 à 1,3 M de personnes. C'est **largement suffisant** pour un jeu indépendant : 10 000 joueurs mensuels représenteraient moins de 2 % de ce segment.

### 2.3 Marché géographique initial

**France, puis francophonie (Belgique, Suisse, Québec)**, pour quatre raisons :

- Le jeu est entièrement en français [F] (pas d'i18n dans `apps/mobile`).
- La France est le 4e marché du running en Europe par la pratique [F].
- Le coût d'installation y est plus bas que dans les pays anglophones : sur Android, RPG France 4,13 $ contre 8,95 $ aux États-Unis [F] (AppsFlyer, T3 2026).
- Le fondateur peut animer une communauté francophone lui-même.

**Pour les territoires** : lancer **une seule agglomération** d'abord (densité), pas la France entière.

### 2.4 Différenciation suffisante ?

**Aujourd'hui, non.** Un joueur de Pokémon GO a déjà la synchro aventure, les œufs à faire éclore et les copains qui marchent [F, connaissance publique du jeu]. Un coureur a déjà Strava et peut-être INTVL. Ce que RunMon peut faire et que personne ne fait bien :

- **une progression pensée pour la course** (allure, dénivelé, régularité) plutôt que pour la marche ;
- **des combats équitables** : niveau égalisé à 40 en ligue [F] (ADR 0014), donc le joueur payant ou le plus kilométré n'écrase pas les autres ;
- **une identité indépendante** (Pixel Art, créatures originales) qui ne dépend d'aucune licence.

Ces trois points sont des **promesses**, pas encore des expériences vécues.

---

## 3. Analyse concurrentielle

### 3.1 Tableau des concurrents

|                             | Pokémon GO                                                                                                                              | Pikmin Bloom                                         | Monster Hunter Now                                               | Zombies, Run!                                                                                                                                                                                       | Strava                                  | INTVL                                                                                                       |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Promesse**                | Attraper des Pokémon dans le monde réel                                                                                                 | Marcher fait fleurir le monde                        | Chasser des monstres en marchant                                 | Courir comme dans une fiction audio                                                                                                                                                                 | Suivre ses sorties et être vu           | Posséder sa ville en courant                                                                                |
| **Cible**                   | Fans de la licence, familles, tout âge                                                                                                  | Joueurs détendus, Japon et Taïwan                    | Fans de MH, Asie                                                 | Coureurs débutants à intermédiaires                                                                                                                                                                 | Sportifs d'endurance                    | Coureurs, marcheurs et cyclistes compétitifs localement                                                     |
| **Rétention**               | Événements constants, raids sociaux, collection quasi infinie, licence                                                                  | Habitude quotidienne, collection douce, journal      | Chasse, armes, multijoueur                                       | Histoire épisodique, programmes                                                                                                                                                                     | Kudos, segments, clubs, défis           | Rivalité locale, vol de territoire, notifications                                                           |
| **Acquisition**             | Licence, presse, bouche-à-oreille                                                                                                       | Licence Nintendo                                     | Licence Capcom, pub                                              | Presse, App Store, bouche-à-oreille                                                                                                                                                                 | Réseau, viralité des partages           | **TikTok et Reels (cartes colorées)**                                                                       |
| **Modèle**                  | F2P, IAP (passes de raid, objets)                                                                                                       | F2P, IAP (cosmétiques, objets)                       | F2P, IAP                                                         | Abonnement                                                                                                                                                                                          | Freemium, abonnement                    | Gratuit et abonnement                                                                                       |
| **Avantage**                | Licence, contenu, 10 ans de données de cartes                                                                                           | Licence, douceur                                     | Licence, combat                                                  | Narration, crédibilité running                                                                                                                                                                      | Effet réseau, données                   | Simplicité, visuel partageable                                                                              |
| **Faiblesses**              | Monétisation jugée agressive, jeu « à pied » peu adapté à la course, rachat par Scopely mal vécu par une partie des joueurs [F, forums] | Peu de profondeur                                    | Déclin après le lancement [F]                                    | Pas de collection ni de méta-jeu                                                                                                                                                                    | Pas un jeu                              | Profondeur limitée ; frustration contre les marcheurs qui volent les zones des coureurs [F, avis App Store] |
| **Opportunité pour RunMon** | Le joueur de GO **qui court** n'est pas récompensé pour sa vitesse ni son effort                                                        | Prouve qu'un jeu « doux » peut croître sans pression | Les combats et la chasse intéressent, mais la licence porte tout | **Les coureurs paient pour un jeu de course** (environ 50 000 abonnés pour 300 000 utilisateurs mensuels, plus de 25 £ par an et par abonné, chiffres anciens publiés lors du rachat du studio) [F] | Se brancher dessus, ne pas le combattre | Les coureurs veulent plus de profondeur et une séparation course/marche                                     |

### 3.2 Ce que RunMon ne doit surtout pas reproduire

- **Une carte mondiale peuplée de points d'intérêt façon Pokémon GO** : impossible à peupler seul, c'est 10 ans de données Niantic.
- **Le territoire « tout le monde contre tout le monde » à l'échelle nationale** : sans densité, la carte est vide ; avec la densité, INTVL l'a déjà.
- **Le gacha ou la vente de créatures** : incompatible avec la promesse d'équité et avec une cible de sportifs adultes méfiants envers le pay-to-win.
- **Une app de suivi complète** (plans d'entraînement, analyses) : Strava, Garmin et Runna le font mieux.

### 3.3 Avantages concurrentiels possibles

1. **« L'effort compte, pas seulement la distance »** : allure, dénivelé et régularité influencent la créature (en partie déjà codé : rôles, spécialités et essences [F]).
2. **Des combats équitables entre profils** (niveau égalisé en ligue) : argument rare et vérifiable.
3. **Une créature par sortie à montrer** : le moment de partage (« ma sortie de 10 km a fait évoluer X ») est le levier TikTok et Strava.
4. **L'import Strava** comme porte d'entrée sans friction pour les coureurs déjà équipés, **sous réserve de conformité** (voir risque 3).

---

## 4. Positionnement recommandé

### 4.1 Trois positionnements comparés

|                  | **A. « Le jeu de créatures des coureurs »**                                            | **B. « Conquiers ta ville en courant »**                                         | **C. « Un jeu de créatures à jouer partout, la course en bonus »**                                                |
| ---------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Cible**        | Runners de 25 à 40 ans, joueurs nostalgiques de Pokémon                                | Coureurs compétitifs urbains                                                     | Joueurs mobiles de collection et de RPG                                                                           |
| **Promesse**     | « Chaque kilomètre fait éclore et évoluer tes créatures. »                             | « Chaque rue que tu cours devient la tienne. Défends-la. »                       | « Collectionne, combats, et cours si tu veux aller plus vite. »                                                   |
| **Arguments**    | Motivation à sortir, collection, combats équitables, import Strava                     | Rivalité locale, carte vivante, équipes                                          | Accessibilité, profondeur RPG                                                                                     |
| **Avantages**    | Niche claire, faible concurrence directe, partage naturel, cohérent avec le code       | Très viral visuellement (prouvé par INTVL)                                       | Marché le plus large                                                                                              |
| **Risques**      | Niche à mesurer ; dépend de la qualité des créatures                                   | Concurrent installé ; densité indispensable ; ville vide = jeu mort ; triche GPS | Concurrence frontale avec Pokémon, les gachas et des studios à budgets de 8 chiffres ; CPI élevé ; aucun avantage |
| **Acquisition**  | Moyenne à bonne (communautés running et nostalgie)                                     | Forte si densité, nulle sinon                                                    | Faible (rien à raconter de neuf)                                                                                  |
| **Fidélisation** | Bonne si la boucle « sortie → récompense » est forte (habitude de course préexistante) | Forte localement (rivalité), fragile ailleurs                                    | Faible (contenu insuffisant face aux leaders)                                                                     |

### 4.2 Recommandation : A, avec B comme fonctionnalité locale plus tard

**Catégorie** : un **jeu de collection** dont la course est le moteur. Ce n'est ni une « app sportive gamifiée » (cela attire des sportifs qui détestent les jeux), ni une « nouvelle catégorie hybride » (trop long à expliquer en 3 secondes).

- **Phrase d'accroche** [H, à tester] : « Tes kilomètres font évoluer tes créatures. »
- **Sous-titre ASO** : « Jeu de créatures pour coureurs : cours, collectionne, combats. »
- **Le jeu « sans courir »** n'est **pas un argument d'acquisition**. C'est un **argument de rétention** : les jours de repos, de blessure ou de pluie, on garde une raison d'ouvrir l'app. La cible reste le coureur.
- **Distance avec Pokémon** : ne jamais utiliser « Pokémon » dans l'ASO, les publicités ou le nom des créatures (marque déposée et risque de rejet sur les stores). « Inspiré des jeux de créatures des années 2000 » suffit. **Vérifier la disponibilité de la marque « RunMon »** à l'INPI, à l'EUIPO et sur les stores avant toute dépense de marque [H, non vérifié ici].

---

## 5. Segmentation et personas

| Priorité                 | Persona                                      | Profil et habitudes                                                                                           | Motivations                                                            | Frustrations                                             | Ce qui le fait installer                                                      | Ce qui le fait partir                                                                               | Fréquence potentielle                                  | Sensibilité à la monétisation                                                          | Canaux                                                                                                                  |
| ------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **1 (cœur)**             | **Julien, 31 ans, runner-gamer nostalgique** | Court 2 à 4 fois par semaine, 10 à 30 km. A joué à Pokémon Rouge et Or, parfois à Pokémon GO. Strava, Switch. | Rendre la course moins monotone, retrouver le plaisir de la collection | GO récompense la marche lente ; la course est répétitive | Une vidéo « ma sortie de 10 km a fait évoluer ma créature » ; l'import Strava | Tracé perdu ; créatures sans charme ; combats trop longs ; sensation de pay-to-win                  | 2 à 4 sorties par semaine et 1 à 2 ouvertures par jour | Moyenne : paie pour des cosmétiques ou un abonnement « soutien », refuse le pay-to-win | TikTok et Reels running-humour, Reddit (r/running, r/pokemongo, r/france), groupes de clubs, micro-influenceurs running |
| **2**                    | **Sarah, 38 ans, runner passionnée**         | Prépare un marathon, Garmin et Strava, club                                                                   | Régularité, défis, communauté                                          | Les apps de jeu sont jugées infantiles                   | Défis entre membres d'un club ; « bonus de régularité »                       | Toute friction (lancer une 2e app pendant la course) ; ton enfantin                                 | Passive, via l'import Strava ou Garmin                 | Faible pour le jeu ; paie pour des dons ou des cosmétiques de club                     | Clubs, Strava, newsletters running                                                                                      |
| **3**                    | **Léo, 24 ans, collectionneur**              | Joue à GO, Pokémon TCG Pocket, gachas. Court peu ou pas.                                                      | Compléter, montrer sa collection                                       | La course comme obligation                               | Une créature au design marquant                                               | Progression trop lente sans courir ; contenu trop mince (19 sprites sur 89 espèces aujourd'hui [F]) | Quotidienne courte                                     | Élevée, mais habitué aux gachas : risque de pression sur le modèle                     | TikTok gaming, Discord, YouTube Shorts                                                                                  |
| **4**                    | **Inès, 29 ans, compétitive**                | Ligues, classements, équipes                                                                                  | Gagner, rang, reconnaissance                                           | Pay-to-win, triche                                       | Saisons et classement équitable                                               | Triche GPS ; classements vides                                                                      | Quotidienne                                            | Moyenne (passe saisonnier)                                                             | Discord, Twitch, Reddit                                                                                                 |
| **5 (pas au lancement)** | **Marc, 45 ans, occasionnel**                | Joue parfois dans les transports                                                                              | Passer le temps                                                        | Complexité                                               | Rien de spécifique à RunMon                                                   | Tout ce qui demande d'apprendre                                                                     | Faible                                                 | Faible                                                                                 | Coûteux (publicité large)                                                                                               |

**Cible du lancement : Julien (1), avec Sarah (2) comme relais social via les clubs.** Léo et Inès viendront si Julien reste. Marc n'est pas une cible.

---

## 6. Stratégie d'acquisition

### 6.1 Acquisition organique

| Canal                                                    | Intérêt                                    | Contenu                                                                                                                                                 | Cible              | Coût [E]                         | Conversion [E]                        | Délai           |
| -------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | -------------------------------- | ------------------------------------- | --------------- |
| **TikTok**                                               | **Très élevé** (prouvé par INTVL)          | « Ma sortie de ce matin a fait éclore… », avant/après d'une évolution, carte du tracé et créature, humour de coureur, coulisses « je code un jeu seul » | Julien, Léo        | Temps (3 à 5 vidéos par semaine) | Faible par vue, fort sur un pic viral | 4 à 12 semaines |
| **Reels Instagram**                                      | Élevé (coureurs plus présents qu'ailleurs) | Mêmes vidéos, plus cartes de sortie partageables                                                                                                        | Julien, Sarah      | Temps                            | Moyenne                               | 4 à 12 semaines |
| **YouTube Shorts**                                       | Moyen                                      | Recyclage                                                                                                                                               | Léo                | Temps                            | Faible                                | Long            |
| **Reddit**                                               | Élevé pour la bêta                         | Posts « devlog », demande de testeurs (r/france, r/running, r/IndieGaming, r/pokemongo selon les règles)                                                | Julien, Léo        | 0 €                              | Élevée pour le recrutement qualitatif | Immédiat        |
| **Discord**                                              | Indispensable pour la communauté           | Serveur bêta, votes, retours                                                                                                                            | Tous les adoptants | 0 €                              | — (rétention)                         | Continu         |
| **Groupes Facebook running**                             | Moyen (public de 30 à 50 ans)              | Défis, recrutement de bêta-testeurs                                                                                                                     | Sarah              | 0 €                              | Moyenne                               | Rapide          |
| **Clubs Strava**                                         | Élevé                                      | Club « RunMon », défis mensuels                                                                                                                         | Sarah, Julien      | 0 €                              | Moyenne                               | 1 à 2 mois      |
| **Influenceurs running (micro, 5 000 à 50 000 abonnés)** | Élevé                                      | Une semaine de test, créature dédiée                                                                                                                    | Julien, Sarah      | Produit, 0 à 300 € par créateur  | Bonne si le créateur joue vraiment    | 2 à 6 semaines  |
| **Influenceurs gaming**                                  | Moyen                                      | Démonstration de collection et de combat                                                                                                                | Léo                | 200 à 1 000 €                    | Variable                              | —               |
| **ASO**                                                  | Indispensable au lancement                 | Captures montrant **la créature et la sortie**, pas des menus                                                                                           | Tous               | 0 €                              | —                                     | Continu         |
| **SEO**                                                  | Faible au départ                           | Landing page, pages de créatures                                                                                                                        | —                  | 0 €                              | Faible                                | 6 à 12 mois     |

### 6.2 Acquisition payante

**Règle** : pas un euro de publicité tant que la rétention n'est pas mesurée. Les publicités ne corrigent pas une rétention faible, elles la font payer plus cher.

| Levier                                     | Pertinence                                                  | Repères de coût                                                            |
| ------------------------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| Meta Ads                                   | Bonne pour cibler « course à pied » plus « jeux vidéo »     | CPI Android France : RPG 4,13 $, stratégie 4,27 $ [F] (AppsFlyer, T3 2026) |
| TikTok Ads                                 | Bonne pour des créatifs organiques déjà validés (Spark Ads) | Non publié pour ce genre [—]                                               |
| Google App Campaigns                       | Faible au début (optimise mal sans volume)                  | —                                                                          |
| Influenceurs rémunérés                     | **Meilleur premier euro dépensé**                           | 0 à 300 € par micro-créateur [E]                                           |
| Partenariats avec des clubs et des courses | **Excellent rapport coût/qualité**                          | Cadeaux, créature de l'événement, stand [E]                                |

**Conditions pour activer la publicité payante** (seuils [H] cohérents avec les références publiées) :

- D1 ≥ 35 %, D7 ≥ 15 %, D30 ≥ 6 % sur des cohortes organiques **hors bêta** (pour comparaison, la médiane du marché est à 22 % / 4 % / environ 0,7 %, le top 10 % européen à environ 4 % en D30 [F] GameAnalytics) ;
- revenu cumulé par installation à J90 supérieur ou égal au CPI observé sur un test de 300 à 500 € ;
- un créatif organique qui a déjà dépassé 50 000 vues.

### 6.3 Stratégie communautaire

- **Discord dès maintenant**, avec un petit nombre de salons (annonces, bêta, retours, créatures, défis). Un serveur vide fait plus de mal que pas de serveur : ouvrir au moment de la liste d'attente.
- **Communauté de bêta-testeurs** : 50 à 100 personnes (§ 7.2), avec un rôle « Fondateur » permanent et une créature cosmétique exclusive (non transférable, sans avantage de combat).
- **Devlog hebdomadaire** : la vitesse de développement est un vrai contenu (« un jeu de créatures codé seul en X semaines »).
- **Présentation des créatures** : une par semaine, avec un vote sur l'évolution ou le nom.
- **Défis communautaires** : « 10 000 km collectifs en décembre débloquent un légendaire pour tous ».
- **Votes** : sur des choix cosmétiques ou de contenu, jamais sur l'équilibrage.
- **Ambassadeurs** : un ambassadeur par club de course (code de parrainage, créature de club, mise en avant dans le jeu). Transformer un premier utilisateur en ambassadeur demande trois choses : **le reconnaître** (rôle, nom dans les crédits), **lui donner un outil** (code, défi de club) et **lui donner un statut** (accès anticipé, vote).

---

## 7. Stratégie de lancement

### Phase 1 — Pré-lancement (semaines 1 à 6)

- **Landing page** : une page, une vidéo de 15 secondes (sortie → créature qui évolue), un formulaire de liste d'attente avec **trois questions de qualification** : « Tu cours combien de fois par semaine ? », « Tu as joué à des jeux de créatures ? », « iPhone ou Android ? ».
- **Message** : « Tes kilomètres font évoluer tes créatures. »
- **Tests de positionnement** : trois variantes de la page (A, B et C du § 4) avec trois accroches TikTok, à budget égal (100 € chacune en Meta ou TikTok **pour mesurer l'intérêt, pas pour acquérir**) ; comparer le coût par inscription qualifiée.
- **Premiers contenus** : 15 à 20 vidéos courtes, 10 créatures montrées en sprite final.
- **Communautés à contacter** : 10 clubs de course locaux, 5 subreddits, 3 groupes Facebook, 10 micro-créateurs.
- **Objectifs** : **1 000 inscrits en 6 semaines, dont au moins 50 % de coureurs réguliers** ; conversion visiteur → inscrit ≥ 15 % sur le trafic ciblé [H]. En dessous de 300 inscrits avec un effort réel : revoir le message avant de revoir le produit.

### Phase 2 — Bêta fermée (semaines 6 à 12)

- **Prérequis techniques** (voir § 12) : suivi GPS en arrière-plan, analytics, build installable sur iOS (TestFlight) et Android (test interne).
- **Testeurs** : 50 à 100 invités pour 30 à 60 actifs ; au moins 60 % de profils « Julien », 20 % « Sarah », 20 % « Léo ». Si possible, **deux groupes de 15 à 20 joueurs dans la même ville** pour tester les territoires en densité.
- **Indicateurs** : D1, D7 et D30 ; sorties par joueur et par semaine ; part des sorties au tracé complet ; part des joueurs qui courent au moins une fois ; part des joueurs « sans course » encore actifs à J14 ; actions par session ; usage de la ligue, des territoires et des missions.
- **Questionnaires** : test de Sean Ellis (« À quel point seriez-vous déçu si RunMon disparaissait ? ») à J14 ; NPS à J30 ; **5 entretiens individuels de 30 minutes par semaine**.
- **Critères pour ouvrir** [H, à relever pour un public plus large] : D7 bêta ≥ 25 % ; D30 bêta ≥ 12 % ; **au moins 40 % de « très déçu »** chez les profils Julien ; au moins 2 sorties par semaine chez les coureurs actifs ; taux de tracé perdu inférieur à 2 %.

### Phase 3 — Lancement initial (mois 4 à 6)

- **Marché** : France ; pour les territoires, **une agglomération pilote** (celle où le fondateur peut animer clubs et événements).
- **Calendrier** : viser **mars ou avril 2027** (saison des semi-marathons et marathons de printemps, regain de motivation) plutôt qu'un lancement d'hiver.
- **Canaux prioritaires** : TikTok et Reels organiques, clubs, 10 à 20 micro-influenceurs, une course locale partenaire.
- **Budget** : 1 500 à 3 000 € (créateurs, goodies, événement), **sans publicité à la performance**.
- **Objectifs** [E] : 5 000 à 10 000 installations, 1 000 joueurs actifs mensuels à 3 mois, D30 ≥ 6 %.
- **Actions communautaires** : défi de lancement collectif, légendaire communautaire, classement par club.

### Phase 4 — Croissance (mois 6 et plus, **uniquement si les seuils du § 6.2 sont atteints**)

- **Amplifier** ce qui a marché organiquement (Spark Ads TikTok sur les meilleures vidéos), puis Meta.
- **Viralité** : carte de sortie partageable (créature et tracé), parrainage avec récompense cosmétique pour les deux joueurs, défis entre amis (déjà codés [F]).
- **Partenariats** : courses (créature événementielle), marques de running (cosmétiques), Strava (clubs).
- **Expansion** : Belgique, Suisse et Québec (même langue), puis anglais (nécessite l'i18n).
- **Conditions pour investir davantage** : D30 ≥ 8 % stable sur trois cohortes, revenu par installation à J90 supérieur au CPI, au moins 10 000 joueurs mensuels organiques.

---

## 8. Modèle économique

### 8.1 Options

| Modèle                                                                 | Compatibilité                                                     | Commentaire                                                                                                                                               |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Free-to-play                                                           | ✅ indispensable                                                  | La barrière à l'installation doit être nulle                                                                                                              |
| Cosmétiques (skins de créatures, coureur, cadres, effets)              | ✅ cœur du modèle                                                 | Aucun effet sur le combat                                                                                                                                 |
| Passe saisonnier (8 semaines, aligné sur les saisons codées [F])       | ✅ si gratuit et payant, avec un payant **uniquement cosmétique** | Bien adapté à la boucle saisons et légendaires                                                                                                            |
| Abonnement « RunMon+ » (environ 4,99 € par mois ou 39,99 € par an) [H] | ✅ pour les coureurs                                              | Statistiques avancées de créature et de course, cosmétique mensuel, emplacements de réserve, file d'import prioritaire. **Précédent : Zombies, Run!** [F] |
| Extensions de contenu (régions, histoires)                             | 🟡 plus tard                                                      | Exige du contenu qui n'existe pas encore                                                                                                                  |
| Vente de créatures, d'XP, de boosts de combat, de gacha                | ❌                                                                | Détruit la promesse d'équité et la confiance des sportifs                                                                                                 |
| Publicité                                                              | ❌                                                                | Faible rendement en France, détériore l'expérience                                                                                                        |

**Aujourd'hui, aucune monétisation n'existe dans le code** [F] (pas de SDK d'achat ; la seule économie est la monnaie gratuite des Foulées).

### 8.2 Trois scénarios à 12 mois après le lancement (France)

**Toutes les valeurs sont des [E] ou des [H].** Les coûts n'incluent pas la rémunération du fondateur. Commission des stores : 15 % (programmes pour petits développeurs d'Apple et de Google).

|                                      | Prudent                                                         | Réaliste                                | Optimiste                                                       |
| ------------------------------------ | --------------------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------- |
| Installations cumulées               | 8 000                                                           | 40 000                                  | 300 000 (un pic viral façon INTVL)                              |
| D1 / D7 / D30                        | 20 % / 5 % / 1,5 %                                              | 30 % / 10 % / 4 %                       | 40 % / 18 % / 8 %                                               |
| Joueurs actifs mensuels (stabilisés) | 500 à 800                                                       | 4 000 à 5 000                           | 35 000 à 45 000                                                 |
| Conversion payante mensuelle         | 1,5 %                                                           | 3 %                                     | 4 %                                                             |
| ARPPU mensuel                        | 6 €                                                             | 7 €                                     | 8 €                                                             |
| ARPU mensuel (par joueur actif)      | 0,09 €                                                          | 0,21 €                                  | 0,32 €                                                          |
| Revenu mensuel brut                  | environ 55 €                                                    | environ 950 €                           | environ 12 800 €                                                |
| Revenu net des stores                | environ 45 €                                                    | environ 800 €                           | environ 10 900 €                                                |
| CAC                                  | ~0 € (organique)                                                | < 0,30 € moyen (organique et créateurs) | Organique, plus pub éventuelle à 2 à 4 € de CPI                 |
| Coûts d'exploitation mensuels        | 100 à 200 € (hébergement, comptes stores, Strava, outils d'art) | 300 à 700 €                             | 2 000 à 4 000 € (infrastructure, support, modération, outils)   |
| Bilan d'exploitation                 | Déficit                                                         | Équilibre approximatif hors salaire     | Excédent de 7 000 à 9 000 €, soit **environ un salaire chargé** |

**Seuils de rentabilité** [E] :

- **Couvrir l'exploitation** : environ 2 000 à 4 000 joueurs mensuels avec un ARPU de 0,20 €.
- **Payer un développeur à temps plein** (environ 5 000 à 6 000 € chargés par mois) : **environ 30 000 joueurs mensuels**, avec un ARPU de 0,20 à 0,25 € et des coûts maîtrisés.
- **Publicité payante rentable** : avec un CPI de 2 à 4 € et un ARPU mensuel de 0,21 €, il faut qu'une installation reste en moyenne **10 à 20 mois de joueur actif**, impossible avec un D30 à 4 %. D'où l'interdiction de la publicité avant d'atteindre D30 ≥ 6-8 % **et** un ARPU plus élevé.

### 8.3 Risques de coûts

- **Contenu artistique** : 19 sprites sur 89 espèces [F]. Une collection non illustrée ne se vend pas. C'est le premier coût réel (temps ou outils de génération, plus de la retouche).
- **Maintenance** : 16 modules, des règles versionnées (`RULES_VERSION` en v5 et plus), des migrations : chaque fonctionnalité ajoutée alourdit le support pour un développeur seul.
- **Strava** : l'application doit appartenir à un compte abonné [F] (`docs/operations.md`) ; quotas d'API à faire relever ; durcissement des conditions en 2026 [F, à vérifier dans le texte officiel].
- **Support et modération** : triche GPS, pseudos, équipes ; un jeu compétitif attire les tricheurs. L'attestation d'appareil est absente [F] (ADR 0014).
- **Conformité RGPD** : données de localisation (traces), sensibles : politique de confidentialité, durée de conservation et suppression de compte avant la publication.

---

## 9. Notation détaillée sur 100

| Critère                               |   Poids |   Note | Justification                                                                                                                               | Positif                                                                 | Risques                                                              | Manque                                                  | Pour améliorer                                                    |
| ------------------------------------- | ------: | -----: | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------- |
| Potentiel du marché                   |      15 |  **9** | Demande prouvée, running en croissance, mais marché du jeu mobile concentré et dominé par des licences                                      | GO, Pikmin, INTVL, Zombies Run ; 13,2 M de coureurs en France           | Power law ; baisse des téléchargements                               | Taille réelle du segment runner-gamer                   | Mesurer l'intérêt par la liste d'attente                          |
| Concept et proposition de valeur      |      15 |  **8** | « Tes km font évoluer tes créatures » est clair et désirable ; dilué par l'ambition « pour tout le monde » et le nombre de systèmes         | Promesse émotionnelle forte, équité en ligue                            | Confusion (jeu de course ? de territoire ? de combat ?)              | Compréhension en 5 secondes testée                      | Une promesse, une boucle principale, le reste en profondeur       |
| Différenciation                       |      15 |  **6** | GO récompense déjà la marche ; INTVL possède le territoire ; la différence réelle (effort et équité) n'est pas encore perceptible           | Créatures originales, Pixel Art, combats égalisés                       | Facile à copier ; perçu comme « un Pokémon pour coureurs » sans plus | Une créature ou une mécanique « signature »             | Rendre visible l'effet de l'allure et du dénivelé sur la créature |
| Adéquation produit/marché potentielle |      15 |  **6** | Zéro utilisateur, zéro mesure ; défaut GPS bloquant pour la cible                                                                           | Boucles quotidiennes, hebdomadaires et saisonnières codées              | Aucune preuve que la boucle retient                                  | Toute donnée de rétention                               | Bêta mesurée de 90 jours                                          |
| Potentiel d'acquisition               |      10 |  **5** | Contenu très partageable (créature et sortie) ; organique prouvé par INTVL ; mais pas encore d'assets complets, français seulement          | Niche joignable par clubs et TikTok                                     | Dépend de la régularité du contenu                                   | Créatifs testés                                         | 20 vidéos, 3 accroches testées                                    |
| Potentiel de rétention                |      10 |  **5** | Beaucoup de mécaniques de rétention prévues et codées ; la course est une habitude préexistante ; mais territoires vides, contenu mince     | Missions, saisons, légendaires, ligue, défis                            | Démarrage à froid des territoires ; profondeur de collection         | D7 et D30                                               | Contenu (sprites, évolutions) plutôt que nouveaux systèmes        |
| Viabilité économique                  |      10 |  **3** | Aucune monétisation ; niche à ARPU faible ; coûts de contenu                                                                                | Coûts d'infrastructure faibles ; abonnement plausible pour les coureurs | Pas de revenus avant 6 à 12 mois ; risque Strava                     | Disposition à payer                                     | Test de fausse porte « RunMon+ » en bêta                          |
| Faisabilité et exécution              |      10 |  **5** | Vélocité technique et qualité d'ingénierie remarquables (tests, ADR, contrats) ; mais seul, pas de marketing, pas d'art complet, dispersion | Capacité de livraison hors norme                                        | Dispersion ; épuisement ; un seul profil (développeur)               | Temps disponible, budget, compétences art et communauté | Gel des fonctionnalités, binôme art ou communauté                 |
| **Total**                             | **100** | **47** |                                                                                                                                             |                                                                         |                                                                      |                                                         |                                                                   |

**Interprétation : 47/100, « potentiel intéressant mais nombreuses incertitudes ».** Ce n'est pas une mauvaise note pour un projet de quatre jours sans utilisateurs : c'est une note **plafonnée par l'absence de preuves**, pas par la qualité de l'idée.

### Quatre lectures distinctes

|                                                                          | Évaluation                                                                                                                                                                                                          |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Potentiel théorique du concept**                                    | **Environ 62/100**, prometteur : demande prouvée, niche claire, contenu partageable                                                                                                                                 |
| **2. Maturité actuelle du produit**                                      | **Environ 25/100** : prototype fonctionnel riche, mais non publié, GPS au premier plan seulement, 19 sprites sur 89, aucune analytics ni monétisation, identifiants de store provisoires (`com.example.runmon` [F]) |
| **3. Probabilité de réussite commerciale dans les conditions actuelles** | **Faible** : sans correction GPS, contenu visuel et mesure, le lancement échouerait silencieusement (on ne saurait même pas pourquoi)                                                                               |
| **4. Potentiel après validation des hypothèses**                         | **Environ 55 à 65/100** si la bêta confirme D30 ≥ 10 % et au moins 40 % de « très déçu » ; une bêta mauvaise ferait tomber la note sous 35                                                                          |

---

## 10. Évaluation des chances de réussite

Ce ne sont pas des probabilités statistiques, mais des jugements qualitatifs conditionnés.

| Objectif                           | Évaluation                                             | Conditions                                                                                                                                      |
| ---------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **1 000 joueurs mensuels**         | **Atteignable** (probable avec une exécution correcte) | GPS fiable, 40 créatures illustrées, 2 à 3 mois de contenu organique régulier, une agglomération pilote                                         |
| **10 000 joueurs mensuels**        | **Possible, sans garantie**                            | D30 ≥ 6 %, au moins une vidéo virale, réseau de clubs ambassadeurs, francophonie                                                                |
| **100 000 joueurs mensuels**       | **Peu probable dans les conditions actuelles**         | Version anglaise, équipe (art, communauté, live-ops), financement, et un moment viral : c'est le niveau d'INTVL, avec une mécanique plus simple |
| **Activité rentable (un salaire)** | **Peu probable sous 18 mois ; envisageable ensuite**   | Environ 30 000 joueurs mensuels avec un ARPU de 0,20 € et plus, monétisation cosmétique et abonnement, coûts maîtrisés                          |

---

## 11. Les cinq risques majeurs (pourquoi RunMon pourrait échouer)

1. **La promesse cœur ne fonctionne pas sur le terrain.** Le GPS s'arrête quand l'écran se verrouille [F] ; il n'y a ni HealthKit, ni Health Connect, ni Garmin [F]. Un coureur dont la sortie « ne compte pas » désinstalle et le dit en commentaire. **Gravité maximale, correction prioritaire.**
2. **La dispersion tue la profondeur.** 16 systèmes livrés en quatre jours, mais 19 créatures dessinées sur 89. Un joueur juge un jeu de créatures sur **ses créatures**, pas sur son moteur de sièges. Chaque nouveau système augmente le coût de compréhension (D1) et de maintenance.
3. **Dépendance et conformité Strava.** Les conditions de l'API Strava interdisent d'afficher les données d'un athlète à d'autres utilisateurs [F] (Strava, novembre 2024). Des territoires calculés à partir de sorties Strava et **visibles par les autres joueurs** pourraient y contrevenir ; en 2026, Strava a aussi durci l'accès (abonnement requis, nombre d'athlètes limité avant revue selon des sources secondaires [F, à confirmer dans le texte officiel]). **Faire valider ce point par écrit par Strava avant de bâtir l'acquisition dessus**, et ajouter HealthKit et Health Connect comme alternative.
4. **Démarrage à froid des systèmes sociaux.** Territoires, ligue, équipes et raids supposent des joueurs. Avec 500 joueurs dispersés en France, la carte est vide et la ligue affronte toujours les mêmes défenses. Un jeu social vide est pire qu'un jeu solo.
5. **Un fondateur seul, sans boucle marketing.** Le talent est technique ; le goulot d'étranglement est désormais l'art, le contenu, la communauté et la distribution. Sans temps alloué à ces tâches (environ 50 % du temps à partir de maintenant), le meilleur moteur restera invisible. **Risque secondaire** : la propriété intellectuelle (proximité avec Pokémon dans la communication, marque « RunMon » non vérifiée).

---

## 12. Plan d'action sur 90 jours

### 12.1 Actions classées

| Action                                                                                                                                                                 | Impact           | Coût                | Difficulté          | Temps                              | Risque                                                  | Priorité      | Quand                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------- | ------------------- | ---------------------------------- | ------------------------------------------------------- | ------------- | ------------------------- |
| Suivi GPS en arrière-plan (`expo-task-manager`, `startLocationUpdatesAsync`, service de premier plan Android, mode arrière-plan iOS) avec test réel téléphone en poche | Critique         | 0 €                 | Moyenne             | 1 à 2 semaines                     | Revue Apple (justifier la localisation en arrière-plan) | **P0**        | Immédiat                  |
| **Gel des nouvelles fonctionnalités** de jeu (aucun nouveau module avant la fin de la bêta)                                                                            | Élevé            | 0 €                 | Faible (discipline) | —                                  | —                                                       | **P0**        | Immédiat                  |
| Analytics produit (événements : installation, starter, sortie démarrée, terminée, tracé perdu, combat, mission, duel ; cohortes D1, D7, D30)                           | Critique         | 0 à 50 € par mois   | Faible              | 2 à 3 jours                        | RGPD (consentement)                                     | **P0**        | Immédiat                  |
| Landing page, liste d'attente qualifiée, 3 variantes de positionnement                                                                                                 | Élevé            | 0 à 300 €           | Faible              | 1 semaine                          | —                                                       | **P0**        | Immédiat                  |
| Vérifier la marque « RunMon » et les conditions Strava (demande écrite)                                                                                                | Élevé            | 0 à 250 €           | Faible              | 1 à 3 semaines                     | Rebranding si conflit                                   | **P0**        | Immédiat                  |
| 40 créatures illustrées et animées (lignées complètes des starters et des plus fréquentes)                                                                             | Élevé            | Temps et outils     | Moyenne             | 4 à 6 semaines                     | Cohérence de style                                      | **P1**        | Avant la bêta             |
| Onboarding de 60 secondes : starter, sortie simulée ou premier combat, première récompense                                                                             | Élevé            | 0 €                 | Moyenne             | 1 semaine                          | —                                                       | **P1**        | Avant la bêta             |
| HealthKit et Health Connect (import des courses de la montre sans Strava)                                                                                              | Élevé            | 0 €                 | Moyenne             | 1 à 2 semaines                     | Revue des stores                                        | **P1**        | Avant la bêta             |
| Masquer ou limiter les territoires et les équipes hors de la ville pilote (feature flag)                                                                               | Moyen            | 0 €                 | Faible              | 2 jours                            | —                                                       | **P1**        | Avant la bêta             |
| Builds TestFlight et Android interne, vrais identifiants de bundle, politique de confidentialité, suppression de compte                                                | Indispensable    | 99 $ par an et 25 $ | Faible              | 3 à 5 jours                        | —                                                       | **P1**        | Avant la bêta             |
| Discord et devlog hebdomadaire TikTok et Reels                                                                                                                         | Élevé            | 0 €                 | Faible              | Continu (3 à 5 heures par semaine) | —                                                       | **P1**        | Immédiat                  |
| Carte de sortie partageable (tracé, créature, gains)                                                                                                                   | Élevé (viralité) | 0 €                 | Moyenne             | 1 semaine                          | —                                                       | **P2**        | Avant le lancement        |
| Test de fausse porte « RunMon+ » (bouton, prix, liste d'intérêt)                                                                                                       | Moyen            | 0 €                 | Faible              | 2 jours                            | Frustration si mal présenté                             | **P2**        | Pendant la bêta           |
| Achats intégrés réels (RevenueCat ou natif), passe saisonnier cosmétique                                                                                               | Moyen            | 0 € et commission   | Moyenne             | 2 à 3 semaines                     | —                                                       | **P2**        | Avant le lancement        |
| Attestation d'appareil et détection de la triche GPS (vitesse, téléportation)                                                                                          | Moyen            | 0 €                 | Moyenne             | 1 à 2 semaines                     | —                                                       | **P2**        | Avant le lancement        |
| Version anglaise (i18n)                                                                                                                                                | Élevé à terme    | Temps               | Moyenne             | 2 à 3 semaines                     | —                                                       | **Repousser** | Après la preuve du PMF    |
| Publicité payante (Meta, TikTok, Google)                                                                                                                               | —                | —                   | —                   | —                                  | Brûler du cash                                          | **Repousser** | Après les seuils du § 6.2 |
| Nouveaux systèmes (tournois, échanges, guerres de clans, raids en direct)                                                                                              | —                | —                   | —                   | —                                  | Dispersion                                              | **Repousser** | Après la preuve du PMF    |

### 12.2 Feuille de route

| Période                           | Objectifs mesurables                                                                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **J1 à J30 : réparer et écouter** | GPS en arrière-plan validé sur 10 sorties réelles (iOS et Android) avec moins de 2 % de distance perdue ; analytics en place ; landing page en ligne ; **300 inscrits qualifiés** ; 10 vidéos publiées ; marque et conditions Strava vérifiées ; 25 créatures illustrées |
| **J31 à J60 : bêta fermée**       | **1 000 inscrits** (au moins 50 % de coureurs réguliers) ; 60 testeurs installés, au moins 35 actifs à J7 ; 40 créatures ; onboarding en moins de 90 secondes jusqu'à la première récompense ; 15 entretiens réalisés ; D1 bêta ≥ 50 %                                   |
| **J61 à J90 : décision**          | D7 bêta ≥ 25 %, D30 bêta ≥ 12 % ; au moins 40 % de « très déçu » (profils Julien) ; au moins 2 sorties par semaine chez les coureurs actifs ; au moins 15 % de clics sur « RunMon+ » ; **comité de décision : continuer, repositionner ou arrêter**                      |

**Critères d'arrêt ou de repositionnement écrits à l'avance** [H] : si à J90 le D30 bêta est inférieur à 6 % **et** que moins de 25 % des testeurs se disent « très déçus », ne pas lancer publiquement ; reprendre la boucle centrale ou pivoter (par exemple vers une app de motivation par la collection, sans PvP ni territoire), puis refaire une bêta.

---

## 13. Les décisions à prendre immédiatement

1. **Choisir la cible : le runner-gamer.** Abandonner « toucher tout le monde ». Le jeu sans courir reste, comme outil de rétention les jours sans course, pas comme argument de vente.
2. **Geler l'ajout de systèmes pendant 90 jours.** Toute l'énergie va au GPS, à l'onboarding, aux créatures, aux analytics et à la bêta. Plus de nouvelle ADR de gameplay avant les premières données de rétention.
3. **Réduire les territoires au lancement** à une ville pilote (ou les masquer), et valider avec Strava par écrit que des territoires issus de sorties importées peuvent être visibles des autres joueurs ; sinon, limiter les territoires aux sorties enregistrées dans l'app, à HealthKit et à Health Connect.
4. **Fixer le modèle économique maintenant** : cosmétiques, passe saisonnier cosmétique et abonnement « RunMon+ » ; **jamais** de pouvoir payant. L'écrire dans une ADR pour que l'équilibrage en tienne compte.
5. **Allouer environ 50 % du temps à la distribution** (contenu, communauté, clubs) dès cette semaine, et décider d'un budget plafonné (environ 1 500 € sur 90 jours) et des critères d'arrêt du § 12.2.

---

## Question finale : investirais-je dans RunMon aujourd'hui ?

**Mon argent dans de l'acquisition, du marketing ou une équipe : non, pas aujourd'hui.** Il n'existe aucune donnée qui permette d'estimer le retour : zéro joueur, zéro rétention mesurée, zéro revenu, et un défaut (GPS au premier plan) qui ferait échouer un lancement auprès de la cible exacte du jeu. Mettre de l'argent maintenant, c'est payer pour apprendre ce qu'une bêta gratuite de 60 personnes peut apprendre.

**Mon temps et un budget plafonné à environ 1 500 € pour 90 jours : oui.** Pour trois raisons :

- **La demande de fond est réelle et documentée** (Pokémon GO, Pikmin Bloom en croissance, INTVL à 2,5 M de téléchargements sans licence, Zombies, Run! qui prouve que des coureurs paient pour un jeu).
- **La niche runner-gamer est peu servie** : personne ne fait un vrai jeu de créatures pensé pour l'effort de course.
- **Le coût de la validation est minuscule par rapport à la capacité d'exécution démontrée** : ce qui manque, c'est la preuve.

Ce que j'achèterais, ce n'est pas « RunMon », c'est **la réponse à une seule question : est-ce que 40 % des coureurs-joueurs qui l'essaient seraient très déçus de le perdre ?** Si oui à J90, je réévaluerais un investissement réel (art, communauté, version anglaise). Si non, je m'arrêterais ou je pivoterais sans regret, parce que le coût de l'expérience aura été faible.

---

## Annexe — Ville pilote : Rouen

_Ajoutée le 18 novembre 2026._

### Pourquoi Rouen convient

| Critère               | Rouen                                                                                                                                                                           | Statut                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Présence du fondateur | Oui : sorties, clubs et entretiens en face à face possibles                                                                                                                     | [F]                              |
| Population jeune      | Plus de 50 000 étudiants dans la métropole, dont 30 860 à l'université de Rouen Normandie au 15 janvier 2026                                                                    | [F] Métropole, Université        |
| Taille                | Métropole d'environ 500 000 habitants : assez grande pour 50 bêta-testeurs, assez petite pour que les joueurs se croisent                                                       | [E] INSEE (densité 757 hab./km²) |
| Écosystème running    | Seine Marathon 76 (marathon, semi, 10 km de Rouen, 5 km), magasins i-Run Rouen (ouvert en 2026) et Foulées Rouen-Isneauville                                                    | [F]                              |
| Écosystème collection | 7 boutiques de cartes recensées, dont Konoba Cards (tournois mensuels), Le Warp et La Boutique du Rétrogaming ; un « Pokémon Day » local (6e édition, à L'Entrepôt)             | [F]                              |
| Points faibles        | Météo d'hiver pluvieuse pendant la bêta ; portée virale locale plus faible qu'à Lyon ou Lille ; relief marqué (un avantage pour le dénivelé, une difficulté pour les débutants) | [E]                              |

**Conclusion** : Rouen est une bonne ville pilote. La proximité du fondateur compte plus que l'écart de taille avec Nantes ou Lille.

### Concentrer la densité : trois pôles, pas toute la métropole

Pour que les territoires vivent, les 40 à 60 testeurs doivent se croiser sur les mêmes cellules H3. Viser trois pôles et ne pas recruter ailleurs pendant la bêta :

1. **Centre et Seine** : quais bas rive gauche et rive droite, île Lacroix (boucle classique), Jardin des Plantes. C'est le pôle commun, où les rivalités se jouent.
2. **Campus de Mont-Saint-Aignan** (université, NEOMA) : étudiants, sport universitaire, bureaux des sports.
3. **Campus du Madrillet** (INSA Rouen Normandie, ESIGELEC) : écoles d'ingénieurs, où le recoupement « coureur et joueur » est sans doute le plus fort [H], avec la forêt du Madrillet à côté.

La côte Sainte-Catherine et la forêt Verte sont des spots de dénivelé, intéressants pour les défis, mais trop dispersés pour la densité.

### Canaux de recrutement à Rouen

| Canal                                                                                        | Action concrète                                                                                             | Profil visé                    |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Bureaux des sports de l'INSA, de l'ESIGELEC, de NEOMA et sport universitaire                 | Défi inter-écoles : « Quelle école tient le plus de territoire en mars ? »                                  | Julien, Inès                   |
| Run clubs sociaux rouennais (Instagram `#runclubrouen`, recherche de clubs Strava « Rouen ») | Proposer une « sortie RunMon » avec une créature exclusive pour le club                                     | Julien, Sarah                  |
| i-Run Rouen, Foulées Rouen-Isneauville                                                       | QR code en caisse ; départ de la sortie de lancement depuis le magasin                                      | Sarah, Julien                  |
| Konoba Cards, Le Warp, La Boutique du Rétrogaming                                            | Flyers et passage pendant un tournoi : « Le jeu de créatures où tes kilomètres comptent »                   | Léo, Julien                    |
| Organisation du Pokémon Day local                                                            | Stand ou démonstration à la prochaine édition                                                               | Léo                            |
| Clubs d'athlétisme et organisation de Seine Marathon 76                                      | Partenariat pour la prochaine édition (créature événementielle, à l'automne 2027 si la date se confirme)    | Sarah                          |
| r/rouen, groupes Facebook « Running Rouen »                                                  | Post « un Rouennais code un jeu de créatures pour coureurs : 50 testeurs recherchés »                       | Tous                           |
| Presse locale (76actu, Paris-Normandie, Tendance Ouest, France 3 Normandie)                  | Communiqué « jeu rouennais, bêta à Rouen » : gratuit, et la presse locale aime ce sujet                     | Tous                           |
| Campagne Meta de test                                                                        | 15 km autour de Rouen, 18 à 40 ans, centres d'intérêt course à pied plus jeux vidéo ou Pokémon, 150 à 300 € | Mesure du coût par inscription |

### Calendrier proposé

| Période                      | Étape                                                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fin novembre à décembre 2026 | Landing page avec un formulaire qui demande le pôle ; prise de contact avec 3 bureaux des sports, 2 run clubs, 2 magasins, 2 boutiques de cartes |
| Janvier 2027                 | 150 inscrits qualifiés à Rouen ; sélection de 3 ou 4 groupes constitués et d'individus                                                           |
| Février à mars 2027          | Bêta fermée (40 à 60 actifs) ; sortie de lancement depuis un magasin partenaire ; défi inter-écoles                                              |
| Avril 2027                   | Décision du § 12.2 ; si elle est positive, ouverture publique depuis Rouen, puis Le Havre et Caen avant les autres métropoles                    |

**Les dates d'événements et les noms de clubs sont à confirmer directement auprès des organisateurs.** Certaines pages consultées ne publiaient pas la date de la prochaine édition.

---

## Sources

- Sensor Tower, _State of Gaming 2026_ (82 Md$ IAP mobile en 2025) : <https://sensortower.com/press/press-release-sensor-tower-state-of-gaming-gaming-drove-52-billion-downloads-82b-iap-revenue-on-mobile-and-12b-premium-revenue-on-steam>
- Sensor Tower, _State of Mobile 2026_ (via GameDev Reports : baisse des téléchargements, concentration) : <https://gamedevreports.substack.com/p/sensor-tower-the-state-of-the-mobile>
- Scopely, rachat de Niantic Games (plus de 100 M de joueurs en 2024, plus de 20 M hebdomadaires) : <https://www.scopely.com/en/news/scopely-to-acquire-niantic-games-business-which-includes-pokemon-go-one-of-the-most-successful-mobile-games-of-all-time>
- Crunchbase News (plus de 30 M de joueurs mensuels, plus de 1 Md$ en 2024) : <https://news.crunchbase.com/ma/scopely-acquires-niantic-gaming/>
- Udonis, statistiques Pokémon GO (environ 525,6 M$ en 2025, estimation) : <https://www.blog.udonis.co/mobile-marketing/mobile-games/pokemon-go>
- PocketGamer.biz / AppMagic, Pikmin Bloom (36,1 M$ sur la 5e année, environ 97 M$ cumulés, au-dessus de MH Now depuis février) : <https://www.pocketgamer.biz/pikmin-bloom-blossoms-in-fifth-year-with-record-36m/>
- Game World Observer / AppMagic (Monster Hunter Now : 164 M$ sur ses premiers mois) : <https://gameworldobserver.com/2024/04/26/pokemon-go-revenue-8-billion-vs-other-ar-games>
- GamesIndustry.biz, rachat de Six to Start (Zombies, Run! : 300 000 utilisateurs mensuels, environ 50 000 abonnés, plus de 25 £ par an) : <https://www.gamesindustry.biz/zombies-run-dev-six-to-start-acquired-for-usd9-5m>
- INTVL : Google Play (plus de 1 M de téléchargements, avis) <https://play.google.com/store/apps/details?id=com.intvl.app> ; App Store (avis sur les marcheurs) <https://apps.apple.com/au/app/intvl/id6472631698> ; communication TikTok (plus de 2,5 M de téléchargements, 182 pays) <https://www.tiktok.com/discover/running-app-taking-over-territory>
- Strava, _Year in Sport 2025_ (plus de 180 M d'utilisateurs, clubs multipliés par 4) : <https://press.strava.com/articles/strava-releases-12th-annual-year-in-sport-trend-report-2025>
- Strava, mise à jour des conditions d'API (pas d'affichage des données aux autres utilisateurs) : <https://support.strava.com/en-us/articles/15401608-api-agreement-update-how-data-appears-on-3rd-party-apps>
- Sahha, analyse des changements de l'API Strava en 2026 (source secondaire, à confirmer) : <https://sahha.ai/blog/strava-api-changes-2026/>
- Observatoire du Running 2026 (13,2 M de coureurs en France en 2025) : <https://www.marathons.com/tips-recos/observatoire-du-running-2026-132-millions-de-pratiquants-et-un-marche-toujours-en-croissance>
- GameAnalytics, _2026 Mobile & PC Gaming Benchmarks_ (rétention médiane et par région) : <https://www.gameanalytics.com/reports/2026-mobile-pc-gaming-benchmarks>
- AppsFlyer, _Gaming App Benchmarks Q3 2026_ (CPI par genre et pays) : <https://www.appsflyer.com/blog/measurement-analytics/gaming-app-market-benchmarks-q3/>

- Métropole Rouen Normandie (plus de 50 000 étudiants) : <https://www.metropole-rouen-normandie.fr/infos-pro/enseignement-superieur-et-recherche>
- Université de Rouen Normandie (30 860 étudiants au 15 janvier 2026) : <https://donneesreglementaires.univ-rouen.fr/les-etudiants-en-chiffres/>
- INSEE, Métropole Rouen Normandie : <https://www.insee.fr/fr/statistiques/1405599?geo=EPCI-200023414>
- Seine Marathon 76 : <https://www.seinemarathon76.fr/les-courses/>
- i-Run Rouen : <https://www.i-run.fr/magasins/rouen/> ; Foulées Rouen-Isneauville : <https://foulees.com/-rouen-isneauville->
- Boutiques de cartes à Rouen : <https://valotcg.com/market/boutiques/rouen> ; Konoba Cards : <https://rouen.fr/fr/boutique/konoba-cards>

### Constats tirés du dépôt

- GPS au premier plan seulement : `apps/mobile/src/features/run/use-run-tracker.ts:52` et `:67` ; aucune dépendance `expo-task-manager` dans `apps/mobile/package.json`.
- Aucune analytics, aucun SDK d'achat, aucune intégration HealthKit ou Health Connect (recherche dans `apps/` et `packages/`).
- 89 formes dans le Bestiaire (ADR 0009) ; 19 sprites dans `assets/creatures/`.
- Identifiants de store provisoires `com.example.runmon` (`apps/mobile/app.json`).
- Pas d'attestation d'appareil (ADR 0014, § Triche).
- Abonnement Strava requis pour le propriétaire de l'application (`docs/operations.md`, § Brancher Strava).
- Historique : premier commit le 13 novembre 2026, 26 commits, 16 modules d'API.
