# Tests end-to-end mobiles (Maestro)

Même principe que Playwright côté web (`apps/web/e2e`) : l'application réelle (APK release)
parle à l'API compilée, sur une base PostgreSQL recréée à chaque lancement. Rien n'est simulé
entre l'écran et la base.

| Dossier     | Contenu                                                       |
| ----------- | ------------------------------------------------------------- |
| `flows/`    | Un parcours joueur par fichier, indépendant des autres        |
| `subflows/` | Étapes partagées (`inscription-et-starter.yaml`)              |
| `output/`   | Rapport JUnit, captures et logs du dernier lancement (ignoré) |

## Lancer

Prérequis : JDK 17, SDK Android avec un émulateur (API 31 ou plus, image `google_apis`),
[Maestro](https://docs.maestro.dev) 2.12.1, PostgreSQL et `TEST_DATABASE_ADMIN_URL` (comme
les tests d'intégration).

```sh
pnpm turbo run build --filter=@runmon/api   # API compilée
pnpm --filter @runmon/mobile e2e:build       # APK de test (à refaire quand l'app change)
# émulateur démarré, puis :
pnpm --filter @runmon/mobile test:e2e        # ou : test:e2e --include-tags=… / un fichier
```

En CI : `.github/workflows/mobile-e2e.yml` (sur `main`, chaque nuit, et à la demande).

## Règles d'écriture

- Cibler ce que le joueur voit : textes et libellés d'accessibilité (`tapOn: 'Démarrer'`).
  Un `testID` seulement quand aucun texte stable et unique n'existe (champs de formulaire).
- Boutons d'une alerte native : regex insensible à la casse (`'(?i)terminer'`), Android peut
  les afficher en capitales.
- Chaque parcours repart d'une app vierge (`launchApp: clearState: true`) et crée son joueur.
- Viser aussi les cas qui cassent : double appui, réseau coupé (`setAirplaneMode`), app tuée
  (`stopApp`), permission refusée, retour arrière pendant un chargement.

## GPS

`travel` et `setLocation` (Maestro) passent par un fournisseur de position fictive, que l'app
ignore volontairement (`run-session.ts`, positions `mocked`). `scripts/e2e.mjs` alimente donc
le GPS de l'émulateur lui-même (`adb emu geo fix`) pendant tout le lancement : un footing en
aller-retour à 3 m/s, qui ne compte que pendant une sortie démarrée.
