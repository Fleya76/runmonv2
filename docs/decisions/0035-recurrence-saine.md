# 0035 — Récurrence saine : semaine de repos, heures calmes, Camp apaisé

**Statut** : acceptée — 2026-12-01. Prolonge les ADR 0022, 0033 (notifications) et la série
hebdomadaire (specs 6.4). Règles en **version 7**.

## Contexte

La critique « récurrence et addiction » du 1er décembre 2026 a trouvé des fondations saines
(série en semaines, bonus de repos, plafonds, rien de payant) et quatre points de pression :

- une semaine sous 2 sorties remettait la série à zéro, et le rappel du samedi poussait à
  courir, même blessé ;
- les alertes de conflit (défense, garnison, zone perdue, siège) partaient à toute heure ;
- l'arriéré de rencontres s'affichait comme une dette (« 10 » en rouge) ;
- les quêtes du jour s'empilaient sur le Camp comme une liste de corvées.

La stratégie mesure les **sorties par semaine**, pas les ouvertures par jour (§ 5). Le jeu doit
faire revenir courir, sans culpabiliser ni nuire à la santé.

## Décision

### Semaine de repos (règles v7)

- 4 semaines actives d'affilée donnent **une semaine de repos**, une au plus en réserve
  (`RULES.streak`).
- Une semaine sous 2 sorties la **consomme** au lieu de remettre la série à zéro. Elle ne compte
  pas comme semaine active. Une deuxième semaine manquée d'affilée casse la série.
- Calculée en rejouant les semaines de la fenêtre de série (10 semaines, `streakState`) : rien
  n'est stocké. La réserve est exposée dans le profil (`restWeeks`, ajout compatible).
- La semaine qui vient d'être protégée est exposée (`restWeekUsed`) : le Camp annonce « Votre
  série de 4 semaines tient : semaine de repos utilisée » pendant la semaine qui suit.
- Le **rappel du samedi** n'est pas envoyé quand une semaine de repos protège la série. Le Camp
  ne presse plus de courir et l'annonce : « Série de 5 semaines protégée ».

### Heures calmes des notifications de conflit

- `duel-defense`, `garrison-hit`, `territory-lost`, `siege-held` attendent en file de **21 h à
  8 h, heure de Paris** (le fuseau du joueur n'est pas connu).
- Plusieurs alertes en attente pour un joueur partent en **un seul résumé** : « Pendant votre
  absence : 2 défenses en ligue, 1 zone perdue. »
- Au-delà de **3 alertes de conflit en 24 h** glissantes, les suivantes retournent en file sans
  compter de tentative, et partent groupées plus tard.
- Les nouvelles d'équipe (`crew-raid-done`, `friendly-challenge`) attendent aussi le matin, une
  par une, sans résumé. Un import Strava, que le joueur vient de lancer, part tout de suite.
- Tout se fait au répartiteur : pas de colonne ni de statut nouveaux.

### Camp apaisé

- Rencontres : au-delà de 3, la bulle dit qu'elles attendent « sans se presser », la pastille de
  la tuile passe du rouge au sombre, la liste montre la plus rare d'abord et en replie le reste.
- Quêtes du jour : celles prêtes à réclamer et la première à faire restent visibles, les autres
  se replient. « Un bonus, pas une obligation. » La pastille « ! » ne signale qu'une récompense.
- XP « Partout » du jour : plus de barre ni de plafond sur le Camp. Une phrase n'apparaît qu'une
  fois des XP gagnés (« 1 200 XP gagnés aujourd'hui sans courir »). Le profil garde le détail.
- Jour de repos, semaine validée : « Aquajet récupère. Prochaine sortie : +30 % d'XP. »

## Conséquences

- Les sorties passées sont rejouées avec les règles v7 pour la série : une série cassée par une
  seule semaine creuse, il y a plus de 4 semaines actives, peut réapparaître.
- La réserve dépend de la fenêtre de 10 semaines : une semaine de repos gagnée plus tôt n'est pas
  connue. Sans effet sur le bonus de rencontre, plafonné à 10 semaines.
- Heure de Paris pour tous : décalée pour un joueur hors de France. À revoir avec le fuseau du
  joueur.
- Pas de mode « blessé » pendant la bêta : la semaine de repos suffit, à revoir avec les retours
  des testeurs. Pas de combat automatique depuis la liste des rencontres.
