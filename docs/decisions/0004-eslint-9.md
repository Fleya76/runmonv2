# 0004 — ESLint 9 plutôt que 10

**Statut** : acceptée — 2026-10-14

## Contexte

`eslint-config-next` et `eslint-config-expo` reposent sur `eslint-plugin-react`, `jsx-a11y` et
`import`, qui ne supportent pas ESLint 10 : `eslint-plugin-react` 7.37 plante au chargement
(`contextOrFilename.getFilename is not a function`).

## Décision

ESLint 9.39 dans tout le monorepo, avec la configuration plate (`eslint.config.js`).

## Conséquences

Passer à ESLint 10 dès que les configurations Next et Expo le supportent ; aucun changement de
configuration attendu au-delà des versions.
