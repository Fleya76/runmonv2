# 0023 — Exclusion d’un membre d’équipe

**Statut** : acceptée — 2026-11-16. Complète l’ADR 0019 (équipes).

## Contexte

L’entrée dans une équipe est libre (ADR 0019). Un responsable ne pouvait donc rien contre un
membre inactif, qui occupe une place sur 30 et gonfle les PV du boss de la semaine, ni contre un
membre indésirable.

## Décision

- `POST /crews/members/{playerId}/exclude` : **réservé au responsable** (403
  `CREW_NOT_OWNER`). Joueur absent de l’équipe : 404 `CREW_MEMBER_NOT_FOUND`. Soi-même : 409
  `CREW_CANNOT_EXCLUDE_SELF` (le responsable quitte l’équipe, la passation existe déjà).
- **Retour bloqué 7 jours** (`RULES.crew.exclusionDays`) dans cette équipe : sans délai,
  l’entrée libre rendrait l’exclusion sans effet. Rejoindre une autre équipe reste possible tout
  de suite. Table `crew_exclusions`, une ligne par équipe et joueur ; une nouvelle exclusion
  repart de zéro.
- L’exclu reçoit une notification push (`crew-excluded`, ADR 0022).
- Le raid se calcule à la lecture (ADR 0019) : les points de l’exclu quittent l’équipe avec
  lui, et les PV du boss baissent d’autant.

## Conséquences

- **Rétrocompatibilité** : une route et des codes d’erreur ajoutés ; `CREW_EXCLUDED` peut
  désormais répondre à `join`. Les anciennes versions de l’app affichent le message du serveur.
- Mobile : bouton « Exclure » pour le responsable, confirmé par `Alert.alert`.
