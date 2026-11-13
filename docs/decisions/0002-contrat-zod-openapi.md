# 0002 — Zod comme source du contrat, OpenAPI généré

**Statut** : acceptée — 2026-10-14

## Contexte

Le plan demande une seule source de vérité pour les contrats, une description OpenAPI et un client
TypeScript généré plutôt que des interfaces dupliquées.

## Décision

- Les schémas de requête et de réponse sont écrits en Zod dans `packages/contracts`.
- Ils servent directement à la validation serveur (`ZodValidationPipe`) et aux formulaires
  (`zodResolver`).
- `@asteasolutions/zod-to-openapi` produit `openapi.json`, versionné. Il n'est importé que par le
  sous-chemin `@runmon/contracts/openapi` : il n'entre pas dans les bundles web et mobile.
- `openapi-typescript` génère les types du client (`--default-non-nullable=false`, sinon les champs
  ayant une valeur par défaut deviennent obligatoires en entrée), consommés par `openapi-fetch`.
- Garde-fous : la CI vérifie que `openapi.json` est à jour, et un test d'intégration compare les
  routes Nest au document.

## Alternatives écartées

- Décorateurs `@nestjs/swagger` sur des classes DTO : deuxième source de vérité à côté de Zod.
- Interfaces écrites à la main dans le web et le mobile : divergence assurée.
