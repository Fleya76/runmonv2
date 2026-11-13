# 0001 — Monorepo pnpm + Turborepo, versions retenues

**Statut** : acceptée — 2026-10-14. Versions mobiles mises à jour par [0012](0012-expo-sdk-58.md)

## Contexte

Le plan impose pnpm workspaces, Turborepo, TypeScript strict, NestJS, Next.js, Expo et Prisma.

## Décision

- Node 24, pnpm 12, Turborepo 2. Paquets internes **compilés** (`tsc` vers `dist/`, ESM) : Nest, Next
  et Metro les consomment sans configuration spécifique.
- TypeScript **6.0** et non 7 : typescript-eslint ne supporte pas encore TypeScript 7.
- Prisma **7.10** (la 8 n'est qu'en release candidate), avec l'adaptateur `@prisma/adapter-pg`.
- NestJS 12 (ESM natif). `nestjs-zod` ne supportant pas Nest 12, la validation Zod passe par un pipe
  maison de 25 lignes (`ZodValidationPipe`).
- Expo SDK 57 / React Native 0.86 / React 19.2.3 ; React 19.2.3 aussi côté web pour une seule version
  de React dans le dépôt. Routes Expo dans `src/app` (convention du SDK 57).
- Dépendances en versions exactes, publiées depuis au moins deux semaines sauf correctif de sécurité.

## Conséquences

- Les paquets partagés doivent être construits avant les applications (`dependsOn: ["^build"]`).
- Turborepo filtre les variables d'environnement : toute variable utilisée par une tâche doit être
  déclarée dans `turbo.json` (`env` ou `passThroughEnv`).
