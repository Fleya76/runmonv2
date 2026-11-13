# 0006 — Audit des dépendances et exceptions

**Statut** : acceptée — 2026-10-14

## Décision

La CI échoue sur toute vulnérabilité de niveau élevé ou critique des dépendances de production
(`pnpm audit --prod --audit-level high`). Une exception n'est admise que si aucune version corrigée
n'existe et que le code vulnérable ne s'exécute pas en production. Elle est listée dans
`pnpm-workspace.yaml` (`auditConfig.ignoreGhsas`) avec sa justification.

## Exceptions en vigueur

| Avis                | Paquet     | Chemin                   | Justification                                                             |
| ------------------- | ---------- | ------------------------ | ------------------------------------------------------------------------- |
| GHSA-86w9-cpqp-85rv | node-forge | `expo` → `@expo/cli`     | Outil en ligne de commande (signature des mises à jour), absent du bundle |
| GHSA-vfj7-8cjw-p6xm | braces     | `react-native` → `metro` | Bundler, exécuté seulement au build                                       |

À réexaminer à chaque mise à jour du SDK Expo.

## Correctif appliqué

Next.js 16.3.7 → 16.3.8 (GHSA-cjq9-62q9-8jv4, SSRF dans l'optimisation d'images), malgré la règle
des deux semaines : les correctifs de sécurité en sont exemptés.
