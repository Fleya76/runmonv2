# Boilerplate de référence — React Native + Expo + Next.js + NestJS

## Objectif

Construire un socle technique qui permette d'ajouter des fonctionnalités rapidement avec l'IA, sans dégrader la qualité, la cohérence ni la capacité à faire évoluer le produit.

La règle directrice :

> Une nouvelle feature doit être facile à développer, facile à tester, facile à comprendre et facile à supprimer ou à faire évoluer.

## 1. Architecture cible

### Applications

- `apps/web` : Next.js, React, TypeScript.
- `apps/mobile` : React Native, Expo, Expo Router, TypeScript.
- `apps/api` : NestJS, TypeScript.

### Packages partagés

- `packages/contracts` : contrats API, schémas et types de requête/réponse partagés ou générés.
- `packages/types` : types réellement transverses.
- `packages/config-eslint` : configuration ESLint partagée.
- `packages/config-typescript` : configuration TypeScript partagée.
- `packages/test-utils` : utilitaires de test réutilisables.
- `packages/ui` : design tokens partagés (couleurs sémantiques, typographie, rayons, thèmes clair et sombre). Les composants restent propres à chaque plateforme.

### Infrastructure

- PostgreSQL.
- Prisma et migrations versionnées.
- CI/CD.
- Logs structurés et monitoring.
- Environnements séparés : développement, test, staging et production.

### Principes d'architecture

- Utiliser `pnpm workspaces` et Turborepo pour gérer et orchestrer le monorepo.
- Laisser NestJS, Next.js et Expo conserver leurs conventions propres.
- Partager les contrats, la logique métier indépendante de l'interface et les utilitaires réellement communs.
- Ne pas chercher à mutualiser chaque composant graphique.
- Ne créer un package partagé que lorsqu'il répond à une responsabilité commune stable.

## 2. Règles fondamentales

1. **TypeScript strict partout.** Aucun `any` implicite ; toute exception doit être justifiée. Valider les données externes avant de les considérer comme fiables.
2. **Architecture orientée features.** Regrouper le code par fonctionnalité métier, pas uniquement par type technique.
3. **Une seule source de vérité.** Éviter de dupliquer les contrats API, règles de validation et migrations entre applications.
4. **Tests avant livraison.** Toute feature doit apporter les tests correspondant à ses comportements et à ses risques.
5. **Pas de régression silencieuse.** Lint, vérification des types, tests et build sont exécutés automatiquement dans la CI.
6. **Sécurité par défaut.** Aucune autorisation métier ne repose uniquement sur le front ; le serveur vérifie les opérations sensibles.
7. **Simplicité avant abstraction.** Ne pas créer de framework interne ou de couche générique sans besoin concret démontré.
8. **L'IA suit les mêmes standards.** Le code généré est relu, testé et soumis aux mêmes règles que le code écrit manuellement.

## 3. Organisation du code

Structure de départ indicative :

```text
apps/
  web/
    src/
      app/                    # Routes et layouts Next.js
      features/
        projects/
          components/
          hooks/
          api/
          schemas/
          tests/
      shared/
        components/
        lib/

  mobile/
    app/                      # Routes Expo Router
    src/
      features/
        projects/
          components/
          hooks/
          api/
          schemas/
          tests/
      shared/
        components/
        lib/

  api/
    src/
      modules/
        projects/
          application/         # Cas d'usage
          domain/              # Règles métier
          infrastructure/      # Persistance, services externes
          presentation/        # Controllers, DTO, HTTP
          projects.module.ts
      common/
      main.ts

packages/
  contracts/
  types/
  config-eslint/
  config-typescript/
  test-utils/
```

Cette structure est un point de départ, pas une obligation d'avoir quatre sous-dossiers dans chaque feature. Une petite fonctionnalité peut rester simple.

### Règles de dépendances

- Une feature n'importe pas les fichiers internes d'une autre feature au hasard ; elle passe par une API publique explicite.
- Les composants UI ne contiennent pas les règles métier sensibles.
- Le domaine ne dépend ni de React, ni de NestJS, ni de Prisma.
- Les controllers NestJS restent minces : validation HTTP, délégation au cas d'usage et traduction de la réponse.
- Les composants React utilisent une couche d'accès aux données cohérente au lieu de disperser les appels HTTP dans les vues.
- Les packages partagés n'importent pas les applications qui les consomment.
- Les imports circulaires sont interdits.
- Ne pas extraire du code dans un package partagé uniquement parce que deux fichiers se ressemblent : il faut une vraie responsabilité commune.

## 4. Contrats API et gestion des données

### Règles API

1. Utiliser une API REST versionnée par convention, par exemple `/api/v1`, si le produit ne nécessite pas une autre approche.
2. Décrire les endpoints avec OpenAPI et exposer une documentation exploitable.
3. Définir explicitement les schémas de requête et de réponse, les erreurs et les règles de pagination.
4. Générer si possible les clients TypeScript depuis OpenAPI plutôt que maintenir plusieurs interfaces équivalentes manuellement.
5. Ne pas exposer les modèles Prisma comme contrat public par défaut.
6. Ne pas retourner directement des entités contenant des champs internes, sensibles ou spécifiques à l'implémentation.
7. Standardiser les erreurs HTTP et leurs codes métier, sans exposer les stack traces en production.
8. Documenter les effets de bord : envoi d'e-mail, paiement, création de ressource ou lancement de traitement.

### Flux type

1. Web/mobile : formulaire et validation utilisateur.
2. Client API typé : requête conforme au contrat.
3. Controller NestJS : authentification, validation et autorisation.
4. Cas d'usage métier : règles métier et orchestration.
5. Repository/Prisma : accès aux données et transactions.

Le front peut valider les données pour améliorer l'expérience utilisateur, mais le backend reste l'autorité finale. Toute donnée reçue doit être validée côté serveur, y compris les identifiants de ressources et les champs modifiables.

### Gestion des erreurs

Un format d'erreur stable doit inclure, selon le cas :

- Un code HTTP correct.
- Un code applicatif stable, par exemple `PROJECT_NOT_FOUND`.
- Un message destiné à l'utilisateur ou à l'appelant.
- Des détails de validation structurés lorsque nécessaire.
- Un identifiant de corrélation pour retrouver l'erreur dans les logs.

Ne pas baser le comportement du client sur le texte d'un message d'erreur, qui peut changer.

### Évolution et compatibilité

- Ajouter des champs optionnels plutôt que rendre immédiatement obligatoires des champs déjà consommés.
- Ne pas supprimer ou renommer un champ utilisé sans plan de migration.
- Pour un changement incompatible, prévoir une période de transition ou une nouvelle version de contrat.
- Ajouter des tests de contrat ou de génération du client API dans la CI.
- Mesurer l'utilisation des anciennes fonctionnalités avant de retirer une API.
- Privilégier les évolutions compatibles ; ne multiplier les versions que lorsque nécessaire.

## 5. Règles spécifiques au backend NestJS

### Organisation métier

Chaque module doit avoir une responsabilité claire : `users`, `projects`, `notifications`, etc. Éviter un module global fourre-tout.

- **Controller** : protocole HTTP, entrée/sortie et délégation.
- **Application** : cas d'usage et orchestration.
- **Domain** : invariants et règles métier importantes.
- **Infrastructure** : Prisma, services externes et implémentations techniques.

Ne pas imposer une architecture hexagonale complète aux fonctionnalités triviales. Isoler les règles métier qui doivent rester indépendantes du stockage et du framework.

### Base de données et Prisma

- Les migrations sont versionnées dans Git.
- Les migrations sont appliquées via le système de migrations, jamais par modification manuelle d'une base partagée.
- Les migrations sont relues et testées sur une base représentative.
- Les contraintes d'unicité, clés étrangères et intégrité sont assurées autant que possible par PostgreSQL, pas uniquement par le code.
- Les opérations multi-écritures nécessitant une cohérence sont transactionnelles.
- Les index sont ajoutés selon les requêtes réelles et les contraintes de performance.
- Éviter les requêtes N+1 et les chargements excessifs.
- Utiliser la pagination pour les collections susceptibles de grandir.
- Les suppressions suivent une stratégie explicite : cascade, restriction, archivage ou suppression logique.

### Déploiement des migrations

Privilégier les changements compatibles avec les versions déjà en production. Pour un renommage ou une suppression de colonne, utiliser si nécessaire une stratégie _expand and contract_ :

1. Ajouter le nouveau champ ou la nouvelle structure.
2. Migrer les données.
3. Basculer les lecteurs et écrivains.
4. Supprimer l'ancienne structure dans un déploiement ultérieur.

### Asynchronisme

Pour toute opération longue ou susceptible d'être rejouée, évaluer le besoin d'une file de tâches ou d'un traitement asynchrone.

- Les tâches ont des délais d'expiration et sont observables.
- Les retries sont bornés et tiennent compte des erreurs permanentes.
- Les opérations non idempotentes sont protégées contre les doublons.
- Les événements importants ne doivent pas être perdus entre une transaction SQL et leur publication ; utiliser un outbox transactionnel si la fiabilité l'exige.
- Les tâches ont des états explicites et une stratégie de reprise.
- Ne pas installer Redis, un broker ou un système de jobs sans besoin identifié. Isoler les interfaces de traitement si cela facilite une évolution future.

## 6. Règles spécifiques aux fronts Next.js et Expo

### Gestion de l'état

Distinguer les catégories d'état :

| Type d'état                                | Stratégie recommandée                                         |
| ------------------------------------------ | ------------------------------------------------------------- |
| Données du serveur                         | TanStack Query ou solution cohérente avec les besoins Next.js |
| État local de l'interface                  | `useState`, `useReducer`                                      |
| État global partagé                        | Context ou Zustand selon la complexité                        |
| État de navigation et filtres partageables | URL et paramètres de navigation quand pertinent               |
| Formulaires                                | React Hook Form + validation par schéma                       |

Ne pas ajouter Redux, Zustand, TanStack Query et plusieurs bibliothèques concurrentes sans rôle précis. Pour le web, tenir compte du rendu serveur Next.js ; pour le mobile, gérer le chargement, le cache, les erreurs et la perte de connexion.

### Composants et interface

- Privilégier des composants petits, cohérents et testables.
- Séparer présentation, accès aux données et règles métier.
- Éviter les composants de plusieurs centaines de lignes.
- Utiliser des tokens de design pour couleurs, espacements, typographies et rayons ; couleurs sémantiques uniquement (`background`, `foreground`, `primary`, `muted`, `destructive`…), thèmes clair et sombre.
- Web : Tailwind CSS v4 et shadcn/ui (composants copiés dans le projet et adaptés au design system), icônes Lucide.
- Mobile : NativeWind v4 stable (avec la version de Tailwind qu'il exige) et React Native Reusables, icônes Lucide ; Reanimated seulement pour les animations avancées. Ne pas imposer une version unique de Tailwind aux deux applications.
- Réutiliser les composants de la bibliothèque de référence avant d'en créer ; ne pas mélanger plusieurs bibliothèques UI concurrentes.
- Partager les tokens, pas les composants : autoriser des composants spécifiques au web et au mobile lorsque les interactions diffèrent.
- Le code d'interface généré (v0…) est relu et adapté aux composants, tokens et états du projet avant intégration.
- Prévoir les états de chargement, vide, erreur, succès et désactivé.
- Respecter l'accessibilité : navigation clavier sur le web, labels, contrastes, lecteurs d'écran et zones tactiles adaptées sur mobile.
- Ne jamais faire dépendre une règle de sécurité du masquage d'un bouton.

### Particularités Next.js

- Choisir explicitement entre Server Components et Client Components.
- Utiliser le rendu serveur lorsqu'il apporte un bénéfice réel, notamment pour le SEO et l'affichage initial.
- Garder les secrets exclusivement côté serveur.
- Éviter les requêtes redondantes entre serveur et client.
- Ne pas mettre en cache des données personnalisées d'une manière qui pourrait les partager entre utilisateurs.
- Traiter les erreurs et les états de chargement des routes de manière cohérente.

### Particularités Expo / React Native

- Utiliser Expo Router pour la navigation et organiser les routes selon les conventions du projet.
- Isoler les APIs natives derrière des modules dédiés lorsque cela facilite les tests ou la compatibilité.
- Ne pas supposer que toutes les APIs du navigateur existent dans React Native, ni que toutes les bibliothèques React Native fonctionnent sur le web.
- Tester les permissions natives, le comportement en arrière-plan, les interruptions et les changements de cycle de vie.
- Vérifier la compatibilité des dépendances avec les versions Expo et React Native retenues.
- Prévoir une gestion sécurisée des sessions et des secrets, ainsi que les cas de perte réseau et de reprise.
- Documenter les étapes de génération, signature et publication des applications.

### Stratégie de partage

Partager d'abord les contrats API, les schémas de validation compatibles, les règles métier pures et les fonctions utilitaires. Mutualiser l'UI seulement lorsque l'expérience reste naturelle sur les deux plateformes.

Il vaut mieux deux composants adaptés qu'un composant universel plein de conditions `isWeb`, `isMobile` et de comportements exceptionnels.

## 7. Tests et non-régression

### Niveaux de tests

1. **Tests unitaires — Vitest :** règles métier, transformations, validations et cas limites sans infrastructure externe.
2. **Tests d'intégration — NestJS + PostgreSQL de test :** endpoints, permissions, transactions, contraintes de base de données et erreurs.
3. **Tests end-to-end — Playwright pour le web et tests mobiles adaptés au risque :** parcours critiques, par exemple inscription, connexion, création et modification d'une ressource.
4. **Tests de sécurité et non-régression :** permissions, dépendances et migrations.

### Règles obligatoires

- Chaque correction de bug significatif apporte un test qui aurait détecté le problème.
- Chaque nouvelle règle métier a des tests positifs, négatifs et de limites.
- Les tests sont déterministes, isolés et indépendants de l'ordre d'exécution.
- Ne pas tout mocker : les tests d'intégration doivent vérifier réellement les interactions critiques.
- Tester le comportement attendu, pas uniquement l'implémentation interne.
- Ne pas ignorer arbitrairement les erreurs, supprimer les assertions ou désactiver les contrôles pour faire passer les tests.
- Les tests end-to-end restent ciblés sur les parcours importants.

Ne pas fixer une obligation arbitraire de 90 ou 100 % de couverture globale. Viser une couverture forte des règles métier critiques et des branches à risque. La couverture mesure ce qui a été exécuté, pas nécessairement ce qui a été vérifié.

## 8. Qualité de code et conventions

### Outils recommandés

- TypeScript en mode strict, avec `strictNullChecks` et les options de sécurité pertinentes.
- ESLint avec des configurations partagées adaptées aux frameworks.
- Prettier pour le formatage automatique.
- Vitest pour les tests unitaires.
- Playwright pour les tests web.
- OpenAPI pour les contrats API.
- Prisma Migrate pour les migrations.
- Turborepo pour orchestrer les tâches du monorepo.
- pnpm pour gérer les dépendances.

### Interdictions ou restrictions

- `any` sans justification documentée.
- `@ts-ignore` sans justification ; préférer `@ts-expect-error` lorsqu'une exception est réellement nécessaire.
- Désactivation globale de règles ESLint pour contourner une erreur.
- Casts de type utilisés pour faire taire le compilateur sans validation.
- `console.log` résiduels dans le code de production.
- Secrets, tokens ou données personnelles dans les logs.
- Dépendances ajoutées sans besoin explicite.
- Copie de code métier entre applications au lieu d'une extraction réfléchie.
- Méthodes, hooks ou composants géants concentrant plusieurs responsabilités.

Les règles doivent être assez strictes pour éviter les problèmes récurrents, mais pas au point d'obliger l'équipe à contourner l'outillage.

## 9. Sécurité et environnements

### Authentification et autorisation

- Distinguer authentification et autorisation.
- Centraliser les mécanismes d'autorisation sans disperser des vérifications incohérentes.
- Appliquer les permissions au niveau de la ressource et de l'action, pas seulement de la route.
- Tester systématiquement les accès interdits, notamment entre deux comptes.
- Ne jamais faire confiance à un `userId`, `role` ou `tenantId` fourni par le client sans vérification serveur.
- Utiliser des bibliothèques et protocoles éprouvés ; ne pas réinventer la cryptographie.
- Limiter les tentatives, protéger les endpoints sensibles et configurer correctement CORS, cookies et protections pertinentes.

### Secrets et configuration

- Valider les variables d'environnement au démarrage.
- Séparer développement, test, staging et production.
- Ne jamais versionner les secrets.
- Ne jamais exposer les variables serveur dans les variables publiques du front (`NEXT_PUBLIC_*` ou équivalent).
- Considérer toute valeur intégrée dans le bundle mobile comme récupérable : aucune clé secrète ne doit y être embarquée.
- Utiliser des droits de base de données minimaux et des comptes distincts lorsque pertinent.

### Données et observabilité

- Prévoir des logs structurés avec niveaux, horodatage et identifiant de corrélation.
- Masquer secrets, tokens, mots de passe et données personnelles inutiles.
- Mettre en place des alertes sur les erreurs serveur, indisponibilités et échecs de tâches critiques.
- Prévoir des sauvegardes de base de données et tester leur restauration.
- Documenter les politiques de conservation et de suppression des données personnelles.
- Définir des endpoints de santé distincts pour l'application et, si nécessaire, ses dépendances.

## 10. Git et intégration continue

### Pipeline obligatoire d'une pull request

1. Installation reproductible avec lockfile vérifié.
2. Formatage et lint.
3. Vérification des types pour web, mobile, API et packages partagés.
4. Tests unitaires, d'intégration et tests ciblés de non-régression.
5. Build des applications impactées.
6. Revue et fusion uniquement si la CI est verte et qu'aucune régression connue ne subsiste.

### Règles Git

- Une PR vise une intention identifiable et reste aussi petite que raisonnablement possible.
- Les migrations de données et changements de contrat sont explicitement signalés.
- Les changements d'architecture expliquent leur motivation et leurs conséquences.
- Les commits sont descriptifs ; Conventional Commits est une convention utile, pas une fin en soi.
- Les dépendances sont mises à jour de manière contrôlée, avec tests et revue des changements.
- Les branches ne restent pas ouvertes pendant des semaines si le travail peut être découpé.
- Le déploiement est reproductible, avec une stratégie de rollback adaptée au changement.

### Versionnage

Une version coordonnée du monorepo peut suffire au début. Les applications mobiles demandent davantage d'attention, car une ancienne version installée peut continuer à appeler le backend après une publication.

- Maintenir la compatibilité avec les versions mobiles encore supportées.
- Définir une politique minimale de versions prises en charge.
- Pouvoir détecter les versions clientes obsolètes.
- Prévoir une mise à jour obligatoire uniquement lorsque nécessaire.
- Éviter les changements backend incompatibles avec les clients déjà distribués.

## 11. Pair programming avec l'IA

### Protocole pour chaque feature

1. **Comprendre avant de coder :** besoins, critères d'acceptation, applications touchées, contrats API et risques.
2. **Proposer un plan court :** fichiers et couches à modifier, tests, migrations et impacts.
3. **Implémenter par petites étapes :** une évolution cohérente à la fois, sans réécrire des fichiers hors sujet.
4. **Vérifier à chaque étape :** lancer les tests et contrôles pertinents, corriger les erreurs sans contourner les règles.
5. **Faire une revue critique :** permissions, validation, cas limites, performances et compatibilité.
6. **Livrer avec des preuves :** changements, tests réellement exécutés, risques résiduels et opérations de déploiement.

### L'IA ne doit jamais faire sans justification explicite

- Modifier des contrats publics ou supprimer des champs sans analyser les consommateurs existants.
- Ajouter une bibliothèque pour une fonction déjà couverte par le projet.
- Introduire un pattern d'architecture dans une feature sans besoin démontré.
- Modifier les règles de lint, TypeScript ou CI pour faire passer une implémentation.
- Désactiver un test existant pour masquer une régression.
- Faire confiance aux permissions du client ou à des données non validées.
- Réécrire une zone hors périmètre sans bénéfice démontré.
- Déclarer les tests réussis sans les avoir exécutés.
- Effectuer des migrations destructives ou modifier la production sans procédure approuvée.

### Contexte IA à la racine du projet

Maintenir des instructions courtes qui renvoient vers les documents détaillés :

- `AGENTS.md` : règles de travail et commandes du projet.
- `docs/architecture.md` : architecture, dépendances et responsabilités.
- `docs/conventions.md` : conventions de code et de tests.
- `docs/api.md` : contrats et conventions HTTP.
- `docs/decisions/` : décisions d'architecture (ADR).

Ces documents doivent évoluer avec le code. Éviter de recopier toutes les règles dans plusieurs fichiers d'instructions contradictoires.

## 12. Definition of Done

Une feature n'est terminée que si les points applicables ci-dessous sont vérifiés.

### Fonctionnel

- [ ] Les critères d'acceptation sont satisfaits.
- [ ] Les cas d'erreur et cas limites sont traités.
- [ ] Les états de chargement, vide et erreur sont prévus côté UI.

### Architecture

- [ ] Les responsabilités sont au bon endroit.
- [ ] Aucune duplication ou abstraction inutile n'a été introduite.
- [ ] Les contrats et dépendances existants restent compatibles.

### Qualité

- [ ] Les tests pertinents ont été ajoutés et exécutés.
- [ ] Lint, type-check et build passent.
- [ ] Les erreurs et exceptions sont traitées explicitement.

### Sécurité

- [ ] Les entrées sont validées côté serveur.
- [ ] Les droits sont contrôlés côté backend.
- [ ] Aucun secret ou donnée sensible ne fuit dans les logs.

### Exploitation

- [ ] Les migrations et variables de configuration sont documentées.
- [ ] Les logs permettent de diagnostiquer les échecs.
- [ ] Les changements incompatibles disposent d'un plan de transition.

Cette checklist est un standard de livraison, pas une invitation à multiplier les tâches administratives. Pour une modification purement visuelle, certains points seront évidents ; pour une modification d'authentification ou de schéma de données, ils sont essentiels.

## 13. Ordre de construction du boilerplate

### Étape 1 — Fondations du monorepo

Configurer pnpm, Turborepo, TypeScript strict, ESLint, Prettier, conventions Git, commandes communes et CI minimale.

### Étape 2 — Backend et persistance

Mettre en place NestJS, PostgreSQL, Prisma, migrations, validation, format d'erreur, logs structurés, endpoint de santé et tests d'intégration.

### Étape 3 — Contrats et clients API

Configurer OpenAPI, génération du client TypeScript, gestion des erreurs et règles de compatibilité.

### Étape 4 — Authentification complète

Implémenter inscription, connexion, récupération de compte, sessions, protection des routes et tests d'autorisation. Ne pas confondre utilisateur authentifié et utilisateur autorisé.

### Étape 5 — Fondations web et mobile

Configurer Next.js, Expo Router, navigation, design tokens, formulaires, gestion des erreurs, états de chargement et intégration API.

### Étape 6 — Première feature verticale

Développer une fonctionnalité complète traversant web, mobile, API, base de données et tests. Exemple : créer, consulter, modifier et supprimer un projet.

### Étape 7 — Durcissement et documentation

Ajouter tests de sécurité, migrations sur base vierge, builds de production, sauvegarde/restauration, observabilité, instructions IA et procédure de déploiement.

La première feature verticale est le test décisif du boilerplate : si elle nécessite de contourner l'architecture, de dupliquer les contrats ou d'ajouter des exceptions partout, corriger le socle avant d'enchaîner les fonctionnalités.

## 14. Fichier de règles initial : `AGENTS.md`

Le fichier suivant peut être placé à la racine du dépôt pour donner aux assistants IA des règles de travail concises.

```markdown
# AGENTS.md — Engineering Rules

## Mission

Build a maintainable, secure and testable web + mobile product using Next.js, Expo, NestJS, TypeScript, PostgreSQL and Prisma.

Optimize for long-term maintainability and safe feature delivery, not merely implementation speed.

## Mandatory principles

1. Use strict TypeScript. Avoid `any`, unsafe casts and ignored compiler errors.
2. Follow feature-oriented architecture and keep business logic independent from UI frameworks and persistence.
3. Keep modules cohesive and dependencies explicit. Avoid circular dependencies and cross-feature internal imports.
4. Reuse code only when the responsibility and contract are genuinely shared.
5. Treat API contracts as explicit public interfaces. Never expose Prisma models directly by default.
6. Validate all external input on the server. Enforce authorization on every protected resource and operation.
7. Keep controllers thin. Put orchestration in application services and business invariants in the appropriate domain layer.
8. Version database migrations in Git. Never alter shared or production schemas manually.
9. Add tests for new behavior, important edge cases and bug fixes.
10. Never disable tests, lint rules or type checks to make a change pass.
11. Never introduce a dependency, abstraction or architectural pattern without a concrete justification.
12. Preserve backward compatibility unless a breaking change has been explicitly planned.
13. Keep secrets out of source code, client bundles and logs.
14. Do not refactor unrelated code unless necessary to complete the task safely.

## Feature workflow

Before implementation:

- Understand the requirements and acceptance criteria.
- Identify affected applications, modules, API contracts and database schemas.
- Assess security, compatibility and migration risks.
- Propose a concise implementation plan for non-trivial changes.

During implementation:

- Make small, coherent changes.
- Follow existing project conventions.
- Add or update tests alongside the implementation.
- Run relevant checks and resolve failures rather than bypassing them.

Before completion:

- Run the relevant lint, type-check, tests and build commands.
- Review authorization, input validation and error handling.
- Verify that existing consumers and mobile clients remain compatible.
- Document configuration changes, migrations and deployment implications.
- Report exactly which checks were run and any remaining limitations.

## Frontend rules

- Separate UI, server data, local state and business logic.
- Handle loading, empty, success and error states.
- Keep web and mobile experiences appropriate to their platforms.
- Do not assume browser APIs are available in React Native.
- Do not expose server secrets through public environment variables.
- Treat client-side validation as a UX feature, never as a security boundary.
- Style with the shared design tokens; reuse the reference component library of each platform before writing new components.

## Backend rules

- Keep controllers focused on HTTP concerns.
- Validate requests and return consistent error structures.
- Enforce authorization server-side at resource and operation level.
- Use database constraints and transactions where required for integrity.
- Avoid N+1 queries and unbounded collection queries.
- Make retries and asynchronous operations safe and observable.

## Testing rules

- Unit-test business rules and edge cases.
- Integration-test persistence, endpoints and permissions.
- Cover critical user journeys with end-to-end tests.
- Add a regression test for significant bug fixes.
- Do not claim tests passed unless they were actually executed.

## Scope and communication

- Prefer the smallest complete solution.
- Ask for clarification when requirements are materially ambiguous or security-sensitive.
- Do not make destructive changes or production operations without explicit authorization.
- Summarize changed behavior, architectural decisions, tests executed and known risks.
```

## 15. Principes à préserver dans le temps

Trois investissements auront le plus d'impact :

1. **Architecture par fonctionnalité et frontières claires entre modules.** Empêcher le monorepo de devenir un ensemble de dépendances incontrôlées.
2. **Chaîne de tests et de vérifications automatisée.** L'IA peut produire plus de code ; une bonne boucle de validation permet d'augmenter durablement la vitesse de livraison.
3. **Contrats API stables et migrations compatibles avec les clients mobiles existants.** Les applications ne sont pas toutes mises à jour au même rythme.

Garder le boilerplate volontairement minimal : pas de microservices, pas de système de permissions ultra-générique, pas de moteur de plugins interne et pas de surcouche abstraite autour de chaque bibliothèque. Le socle doit être robuste dès le départ, mais ne devenir complexe que lorsque les besoins réels le justifient.
