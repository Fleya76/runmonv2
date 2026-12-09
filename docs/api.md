# API

Documentation interactive : `GET /api/docs` (hors production, sauf `API_DOCS_ENABLED=true`).
Document brut : `GET /api/docs/openapi.json`, identique à `packages/contracts/openapi.json`.

## Conventions HTTP

- REST, préfixe `/api`, version dans l'URL : `/api/v1/...`.
- JSON en entrée et en sortie. Les champs inconnus des requêtes sont ignorés.
- Dates : ISO 8601 UTC (`2026-10-14T19:25:31.425Z`). Identifiants : UUID v7.
- Toutes les routes exigent une session, sauf celles marquées publiques (santé, documentation,
  inscription, connexion, réinitialisation, et pour Strava : retour OAuth `GET /strava/callback`,
  webhooks `GET` et `POST /strava/webhook`).
- `x-request-id` : repris s'il est fourni (8 à 64 caractères `[A-Za-z0-9_-]`), sinon généré ; renvoyé
  dans chaque réponse et présent dans chaque ligne de log.

## Erreurs

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "La requête est invalide.",
    "details": [{ "path": "name", "message": "Too small: expected string to have >=1 characters" }],
    "correlationId": "0199e5b1-…"
  }
}
```

| HTTP | Codes                                                                              |
| ---- | ---------------------------------------------------------------------------------- |
| 400  | `VALIDATION_FAILED` (avec `details`), `INVALID_RESET_TOKEN`                        |
| 401  | `UNAUTHENTICATED`, `INVALID_CREDENTIALS`                                           |
| 403  | `FORBIDDEN` (dont origine refusée pour une écriture par cookie)                    |
| 404  | `NOT_FOUND`, `PROJECT_NOT_FOUND`                                                   |
| 409  | `CONFLICT`, `EMAIL_ALREADY_REGISTERED`, `PROJECT_NAME_TAKEN`, `PROJECT_ARCHIVED`   |
| 426  | `CLIENT_UPGRADE_REQUIRED` (application mobile trop ancienne)                       |
| 429  | `RATE_LIMITED`                                                                     |
| 500  | `INTERNAL_ERROR` (sans détail ni pile ; chercher le `correlationId` dans les logs) |

Ce tableau ne liste que les codes communs et ceux de l'authentification et des projets. Chaque
domaine du jeu déclare les siens dans son schéma de `packages/contracts/src/<domaine>/schemas.ts`
(`ActivityErrorCode`, `BattleErrorCode`, `CreatureErrorCode`…), qui fait foi.

Les clients décident à partir de `code`, jamais de `message`. Le champ `code` du schéma est une chaîne
libre : un ancien client doit accepter un code apparu après sa publication.

## Pagination

Par curseur : `GET /api/v1/projects?limit=20&cursor=<nextCursor>`. `limit` entre 1 et 100 (20 par
défaut). `nextCursor` vaut `null` sur la dernière page. Ordre : identifiants décroissants (UUID v7,
donc du plus récent au plus ancien à la milliseconde près).

## Effets de bord

| Route                               | Effet                                                                  |
| ----------------------------------- | ---------------------------------------------------------------------- |
| `POST /auth/register`               | Crée un utilisateur et une session                                     |
| `POST /auth/login`                  | Crée une session                                                       |
| `POST /auth/logout`                 | Révoque la session courante                                            |
| `POST /auth/password-reset/request` | Envoie un e-mail si le compte existe (réponse 202 dans tous les cas)   |
| `POST /auth/password-reset/confirm` | Change le mot de passe, consomme le jeton, révoque toutes les sessions |
| `DELETE /projects/{id}`             | Suppression définitive (l'archivage est l'alternative réversible)      |

## Compatibilité

Les applications mobiles installées ne sont pas mises à jour en même temps que l'API.

- Ajouter un champ de réponse ou un champ de requête **optionnel** : compatible.
- Rendre obligatoire un champ existant, en supprimer ou en renommer un, changer un type : **incompatible**.
  Passer par _expand and contract_ (ajouter le nouveau, migrer les clients, retirer l'ancien plus tard)
  ou par une nouvelle version (`/api/v2/...`) pour la route concernée.
- Ajouter un code d'erreur : compatible. Renommer ou supprimer un code : incompatible.
- En dernier recours, `MOBILE_MIN_VERSION` force la mise à jour des applications plus anciennes (426).
  Les clients natifs envoient `x-client-platform` et `x-client-version`.
