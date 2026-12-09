# Factory IA de RunMon

Des sessions Claude Code font avancer RunMon toutes seules, sur ce PC. Tu valides leurs directives
une fois par jour, par écrit, dans une issue GitHub « Daily ». Rien ne part en production, ni sur
`main`, sans toi.

## Comment ça tourne

| Tâche Windows    | Quand                         | Ce qu'elle fait                                                                                                                      |
| ---------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `RunMon Morning` | 7 h, du lundi au vendredi     | Le PM fait le bilan de la veille et ouvre l'issue `Daily AAAA-MM-JJ` (label `factory-daily`) avec 1 à 3 directives numérotées.       |
| `RunMon Worker`  | Toutes les 2 h, de 8 h à 22 h | Le worker prend une tâche, la code sur une branche `factory/<id>`, la vérifie, pousse et ouvre une PR. Jusqu'à 3 tâches par passage. |

- Les sessions tournent dans le worktree `..\runmon-factory`, jamais dans ton dossier de travail.
- Quand la limite de tokens tombe, le script lit l'heure de déblocage, attend, puis relance la même
  session (`scripts/factory/run-session.ps1`). Un verrou empêche deux workers en même temps.
- Plafond : 15 sessions par jour (`FACTORY_DAILY_CAP` dans `scripts/factory/common.ps1`).
- Journaux locaux : `.factory/logs/` (ignoré par Git).

## Ton rôle chaque matin

Réponds dans l'issue `Daily` du jour par un commentaire :

- `ok` : toutes les directives sont validées ;
- `ok 1, 3` / `non 2` / une consigne en clair : le worker suit ta dernière réponse ;
- pas de réponse : le worker ne fait que du travail sans risque (tests, refactors, brouillons de doc).

Puis relis les PR `factory/*` et merge celles qui te conviennent. Un commentaire de revue sur une
PR est traité en priorité au passage suivant.

Le worker utilise les skills de Claude Code installés sur ce PC : `write-spec`, `ux-copy`,
`accessibility-review`, `security-audit`, puis `simplify` et `code-review` avant chaque PR. La
liste fait foi dans [prompts/worker.md](prompts/worker.md). Les skills sont chargés depuis
`~/.claude` : une session ne voit que ce qui y est installé.

Les sessions signent tout ce qu'elles écrivent sur GitHub par `[factory]`. Un commentaire sans
cette marque vient de toi.

## Garde-fous

1. **Jamais de merge ni de push sur `main`**, jamais de `push --force` : interdit dans les permissions
   des sessions, et à doubler par une protection de branche sur GitHub.
2. **Pas de déploiement ni de publication** (stores, EAS submit, Vercel, posts, e-mails) : interdit
   dans les permissions ; ce sont des directives que tu exécutes toi-même.
3. **Règles produit** de la [stratégie § 6](../strategie/strategie-de-lancement.md) : aucun nouveau
   système de jeu avant la décision de fin de bêta, jamais de puissance payante.
4. **Interrupteur d'arrêt** : crée le fichier `.factory/PAUSE` à la racine du repo principal. Toute
   session qui démarre s'arrête aussitôt ; une session en attente de déblocage aussi. Supprime-le
   pour relancer.
5. **Journal de décisions** : les issues `Daily` (fermées le lendemain) gardent chaque directive et
   ta réponse. Les décisions durables restent dans des ADR (`docs/decisions/`).

## Fichiers

| Fichier                                  | Rôle                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------- |
| [backlog.md](backlog.md)                 | Tâches que la factory peut prendre, par priorité. Tu le tiens à jour. |
| [prompts/morning.md](prompts/morning.md) | Consignes du PM pour la réunion du matin.                             |
| [prompts/worker.md](prompts/worker.md)   | Consignes du worker.                                                  |
| `scripts/factory/setup.ps1`              | Crée le worktree, copie les `.env`, installe les dépendances.         |
| `scripts/factory/register-tasks.ps1`     | Crée les deux tâches Windows (`-Unregister` pour les retirer).        |
| `scripts/factory/run-session.ps1`        | Lance une session, gère la limite de tokens, le verrou et le plafond. |

## Prérequis

- GitHub CLI installé et connecté : `winget install GitHub.cli`, puis `gh auth login`.
- Le PC allumé et la session Windows ouverte aux heures des tâches.
- Une protection de branche sur `main` (PR obligatoire) dans les réglages du repo GitHub.
