# Architecture

## Vue d'ensemble

```text
apps/
  api/      NestJS 12 (ESM) — REST /api/v1, Prisma 7, PostgreSQL
  web/      Next.js 16 (App Router) — React 19, TanStack Query, React Hook Form, Tailwind CSS 4, shadcn/ui
  mobile/   Expo SDK 58 — Expo Router, TanStack Query, React Hook Form, SecureStore, NativeWind 4,
            React Native Reusables
packages/
  contracts/          Schémas Zod des requêtes/réponses + génération d'openapi.json
  api-client/         Client typé (openapi-fetch) généré depuis openapi.json, ApiError, unwrap
  game-core/          Règles du jeu, pures et partagées par l'API et le mobile : catalogue des espèces,
                      moteur de combat, entraînement, missions, RULES_VERSION (ADR 0008, 0009, 0018)
  ui/                 Design tokens partagés (couleurs sémantiques clair/sombre, palette pixel, rayons,
                      typographie)
  types/              Types réellement transverses (Brand, assertNever)
  config-typescript/  tsconfig partagés (strict)
  config-eslint/      ESLint partagé (typescript-eslint, cycles, frontières entre features)
```

`packages/test-utils`, prévu par le plan, n'est pas créé : aucun utilitaire de test n'est encore
partagé entre deux paquets (les helpers de test de l'API vivent dans `apps/api/test`). À créer le jour
où un deuxième consommateur apparaît.

## Une seule source de vérité pour le contrat

```text
packages/contracts (Zod)
   ├── validation des entrées dans l'API (ZodValidationPipe)
   ├── validation des formulaires web et mobile (zodResolver)
   └── openapi.json (versionné) ──► packages/api-client (types générés) ──► web, mobile
```

- Toute modification du contrat apparaît dans la revue via le diff de `openapi.json`.
- La CI vérifie que `openapi.json` est à jour.
- Un test d'intégration compare les routes réellement déclarées par Nest et celles du document :
  une route non documentée, ou documentée mais absente, fait échouer la CI.

## Flux d'une requête

1. Web/mobile : formulaire validé avec le schéma du contrat (confort, pas sécurité).
2. Client typé (`@runmon/api-client`) : la requête respecte le contrat à la compilation.
3. API, dans l'ordre : logs + identifiant de corrélation → helmet/CORS/cookies → limitation de débit →
   version minimale du client mobile → authentification (`AuthGuard` global) → validation Zod → controller.
4. Cas d'usage (`application/`) : règles métier (`domain/`) et orchestration.
5. Repository (`infrastructure/`) : Prisma, toujours filtré par propriétaire.
6. Toute exception sort au format `ErrorResponse` (code stable, message, détails, correlationId).

## Modules de l'API

| Couche            | Contenu                                                                   | Dépend de              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------- |
| `presentation/`   | Controllers, mapping vers les DTO du contrat, décorateurs                 | application, contrats  |
| `application/`    | Cas d'usage, autorisation, traduction des erreurs métier                  | domain, infrastructure |
| `domain/`         | Règles pures (ex. `decidePatch` : un projet archivé est en lecture seule) | rien                   |
| `infrastructure/` | Prisma, services externes                                                 | Prisma                 |

Les modules triviaux (`health`, `docs`) n'ont pas ces couches : pas d'architecture imposée sans besoin.

Modules métier : `auth`, `projects` (implémentation de référence), et ceux du jeu : `activities`,
`battles`, `creatures`, `crews`, `economy`, `league`, `missions`, `notifications`, `player`,
`seasons`, `steps`, `strava`, `territories`.

`common/` contient l'outillage transverse : configuration validée, erreurs, logs, base, e-mail,
notifications push, sécurité.

Tâches de fond : pas de file externe. Les notifications push (ADR 0022) et les imports Strava
(ADR 0026) sont des files en base (`push_notifications`, `strava_imports`), vidées à intervalle
régulier par un répartiteur dans le processus de l'API (`PUSH_DISPATCH_INTERVAL_MS`,
`STRAVA_IMPORT_INTERVAL_MS`) ; réservation `FOR UPDATE SKIP LOCKED`, donc sûres à plusieurs
instances. Le tour des rappels (ADR 0033, `REMINDER_INTERVAL_MS`) alimente la file des
notifications.

## Authentification et autorisation

- **Sessions opaques** stockées en base (empreinte SHA-256 seulement), révocables, 30 jours par défaut.
  Voir [ADR 0003](decisions/0003-sessions-opaques.md).
- **Web** : cookie `httpOnly`, `SameSite=Lax`, `Secure` hors développement. Les écritures authentifiées
  par cookie doivent venir d'une origine de `CORS_ORIGINS` (protection CSRF).
  Les Server Components relaient la session vers l'API en Bearer.
- **Mobile** : jeton Bearer dans SecureStore (Keychain / Keystore).
- **Autorisation** : dans les cas d'usage. Les repositories exigent le propriétaire à chaque appel ;
  la ressource d'un autre compte répond 404, pour ne pas révéler son existence.
- Mots de passe : argon2id. Connexion : même réponse et même coût de calcul, que le compte existe ou non.
- Réinitialisation : jeton à usage unique, 1 h, consommé atomiquement ; toutes les sessions sont révoquées.

## Fronts

| État            | Web                                                                   | Mobile                                                                                                   |
| --------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Données serveur | TanStack Query (`features/*/api`) ; Server Components pour la session | TanStack Query                                                                                           |
| Formulaires     | React Hook Form + schémas du contrat                                  | idem                                                                                                     |
| Styles          | Tailwind CSS 4 ; tokens via `@runmon/ui/theme.css`                    | NativeWind 4 (Tailwind 3.4) ; tokens via `tailwind.config.ts` + `vars()`, thème unique `game` (ADR 0027) |
| Composants      | shadcn/ui (copiés dans `shared/components/ui`), Lucide                | React Native Reusables (copiés dans `shared/components/ui`), `PixelFrame`, icônes pixel `GameIcon`       |
| Session         | Cookie httpOnly, vérifié par l'API dans le layout `(app)`             | `AuthProvider` + SecureStore, `Stack.Protected`                                                          |
| Filtres         | Paramètres d'URL (`/projects?status=archived`)                        | —                                                                                                        |
| Hors ligne      | —                                                                     | `onlineManager` (expo-network), rafraîchissement au retour au premier plan                               |

Les composants d'interface sont propres à chaque plateforme. Seuls les tokens sont partagés
(`@runmon/ui`) : deux composants adaptés valent mieux qu'un composant universel plein de conditions.
Les deux bibliothèques suivent les mêmes noms de tokens (convention shadcn/ui), d'où des classes
identiques (`bg-primary`, `text-muted-foreground`) sans code commun. Voir
[ADR 0007](decisions/0007-ui-tailwind-shadcn-nativewind.md) et [conventions — Interface](conventions.md#interface).

## Frontières contrôlées par l'outillage

- ESLint interdit d'importer les fichiers internes d'une autre feature (`features/<x>/...`,
  `modules/<x>/...`) : passer par `index.ts` (ou `server.ts` côté web).
- `import-x/no-cycle` interdit les imports circulaires.
- Les paquets partagés sont compilés et n'importent jamais les applications.
