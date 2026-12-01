# 0033 — Rappels et réglages des notifications

**Statut** : acceptée — 2026-11-27. Prolonge l'ADR 0022.

## Contexte

Les notifications ne réagissaient qu'aux actions des autres joueurs. Rien ne ramenait le joueur à
J7, et rien ne permettait d'en couper une partie.

## Décision

- **Cinq catégories**, toutes activées par défaut, coupables dans le profil
  (`GET` et `PUT /notifications/settings`) : `battles`, `territory`, `crew`, `imports`,
  `reminders`. Une catégorie coupée n'est pas mise en file (`players.push_muted`).
- **Deux rappels**, par un tour toutes les 30 min (`REMINDER_INTERVAL_MS`, 0 le coupe), de 8 h à
  18 h UTC seulement :
  - le **samedi** : « votre série est en jeu », si la semaine précédente comptait 2 sorties et la
    semaine en cours moins de 2. Une fois par semaine ;
  - les **autres jours** : « votre créature est reposée », quand la dernière sortie date de deux
    jours pleins (bonus de repos maximal). Une fois par période de repos.
- File, anti-spam et idempotence : ceux de l'ADR 0022 (clés `reminder:…:<joueur>:…`).

## Conséquences

- Heures en UTC : 9 h à 19 h en France l'hiver, 10 h à 20 h l'été. Le fuseau du joueur n'est pas
  connu.
- Au plus un rappel par jour et deux par semaine.
