# 0031 — Mesure de rétention avec consentement

**Statut** : acceptée — 2026-11-27. Répond à la checklist « Avant la bêta » (stratégie § 6).

## Contexte

La décision de fin de bêta repose sur D1, D7 et D30 (stratégie § 5). Rien ne les mesurait.

## Décision

- **Accord explicite**, demandé une fois sur le Camp (« Oui » / « Non merci »), modifiable dans le
  profil. `players.analytics_consent` : `null` (pas demandé), `true`, `false`.
- **Donnée minimale** : un jour UTC d'ouverture de l'app par joueur (`player_active_days`), noté
  quand l'app lit le profil (`GET /player`). Ni position, ni sortie, ni outil tiers.
- **Retrait** : refuser efface les jours déjà notés. La suppression du compte efface tout (cascade).
- **Rapport** : `pnpm --filter @runmon/api analytics:retention`, en lecture seule. Cohortes par
  semaine du choix du starter, retour exact à J+1, J+7 et J+30. Le script n'amorce pas
  l'application (ni import Strava, ni envoi de notifications).

## Conséquences

- Les joueurs qui refusent ne sont pas comptés : les taux portent sur les consentants.
- Pas d'événements fins (entonnoir d'onboarding, usage par écran). Sorties, duels et missions
  restent lisibles dans leurs propres tables.
- La politique de confidentialité doit mentionner cette mesure.
