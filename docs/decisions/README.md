# Décisions d'architecture (ADR)

Une décision par fichier, numérotée, jamais réécrite : une décision remplacée reçoit le statut
« Remplacée par NNNN » et une nouvelle ADR explique le changement.

| N°                                                   | Décision                                                                     | Statut               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------- |
| [0001](0001-monorepo-et-versions.md)                 | Monorepo pnpm + Turborepo, versions retenues                                 | Acceptée             |
| [0002](0002-contrat-zod-openapi.md)                  | Zod comme source du contrat, OpenAPI généré                                  | Acceptée             |
| [0003](0003-sessions-opaques.md)                     | Sessions opaques en base, cookie web et Bearer mobile                        | Acceptée             |
| [0004](0004-eslint-9.md)                             | ESLint 9 plutôt que 10                                                       | Acceptée             |
| [0005](0005-postgresql-utc.md)                       | Sessions PostgreSQL forcées en UTC                                           | Acceptée             |
| [0006](0006-audit-dependances.md)                    | Audit des dépendances et exceptions                                          | Acceptée             |
| [0007](0007-ui-tailwind-shadcn-nativewind.md)        | Tailwind 4 + shadcn/ui (web), NativeWind 4 + React Native Reusables (mobile) | Acceptée             |
| [0008](0008-moteur-de-combat.md)                     | Moteur de combat dans game-core, écarts d'équilibrage aux specs              | Acceptée             |
| [0009](0009-catalogue-especes-game-core.md)          | Catalogue des espèces dans game-core, pas en base                            | Acceptée             |
| [0010](0010-rencontres-sauvages.md)                  | Rencontres sauvages : capture en combat, combat rejoué depuis ses actions    | Acceptée             |
| [0011](0011-territoires-h3-sieges.md)                | Territoires H3 et sièges                                                     | Acceptée             |
| [0012](0012-expo-sdk-58.md)                          | Montée vers Expo SDK 58                                                      | Acceptée             |
| [0013](0013-essences-repos-rencontres.md)            | Essences, bonus de repos, rencontres multiples et rapport de défense         | Acceptée             |
| [0014](0014-jouer-partout-foulees-ligue-missions.md) | Jouer partout : Foulées, ligue de duels et missions                          | Acceptée             |
| [0015](0015-import-gpx.md)                           | Import de traces GPX                                                         | Acceptée             |
| [0016](0016-terrain-et-sorties-de-groupe.md)         | Terrain réel et sorties de groupe                                            | Acceptée             |
| [0017](0017-garnison-assauts-rente.md)               | Garnison, assauts à distance et rente                                        | Acceptée             |
| [0018](0018-roles-specialites-versions-de-regles.md) | Rôles de combat, spécialités, rejeu des anciennes versions de règles         | Acceptée             |
| [0019](0019-equipes-et-raid-hebdomadaire.md)         | Équipes de joueurs et raid hebdomadaire                                      | Acceptée             |
| [0020](0020-saisons-et-legendaires.md)               | Saisons de ligue et légendaire de saison                                     | Acceptée             |
| [0021](0021-missions-hebdo-defis-annonces.md)        | Missions de la semaine, défis amicaux et annonces vocales                    | Acceptée             |
| [0022](0022-notifications-push.md)                   | Notifications push                                                           | Acceptée             |
| [0023](0023-exclusion-membre-equipe.md)              | Exclusion d'un membre d'équipe                                               | Acceptée             |
| [0024](0024-revanche-du-defenseur.md)                | Revanche du défenseur                                                        | Acceptée             |
| [0025](0025-tutoriel-de-combat.md)                   | Tutoriel de combat : conseils du tour                                        | Acceptée             |
| [0026](0026-import-strava.md)                        | Import des sorties Strava                                                    | Acceptée             |
| [0027](0027-identite-pixel-art-mobile.md)            | Identité Pixel Art de l'application mobile                                   | Acceptée             |
| [0028](0028-pas-quotidiens.md)                       | Pas quotidiens : XP « Partout » plafonnée, missions de pas                   | Acceptée (API seule) |
| [0029](0029-import-apple-sante-health-connect.md)    | Import depuis Apple Santé et Health Connect                                  | Acceptée             |
| [0030](0030-bestiaire-joueur.md)                     | Bestiaire du joueur : espèces vues et capturées, sans nouvelle table         | Acceptée             |
| [0031](0031-mesure-de-retention.md)                  | Mesure de rétention D1, D7, D30 avec consentement                            | Acceptée             |
| [0032](0032-regles-v6.md)                            | Règles v6 : premier jour, Essences, boutique, pauses, ligue, anti-triche     | Acceptée             |
| [0033](0033-rappels-et-reglages-notifications.md)    | Rappels push et catégories de notifications                                  | Acceptée             |
| [0034](0034-invitation-equipe-et-boss-vaincu.md)     | Code d'invitation d'équipe et notification « boss vaincu »                   | Acceptée             |
| [0035](0035-recurrence-saine.md)                     | Récurrence saine : semaine de repos, heures calmes, Camp apaisé              | Acceptée             |
| [0036](0036-pixel-pour-le-jeu-interface-sobre.md)    | Pixel pour le jeu, interface sobre pour la lecture                           | Acceptée             |
| [0037](0037-evenements-fins-internes.md)             | Événements fins internes, avec consentement                                  | Proposée             |
