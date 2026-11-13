# Socle

Boilerplate web + mobile + API construit selon [`boilerplate-engineering-rules.md`](../boilerplate-engineering-rules.md) :
Next.js, Expo (React Native), NestJS, PostgreSQL et Prisma, dans un monorepo pnpm + Turborepo.

Il contient une feature verticale complète, **projets** (créer, consulter, modifier, archiver, supprimer),
qui traverse la base, l'API, le contrat, le web et le mobile. Elle sert de modèle pour les suivantes.

## Démarrage (Windows, sans Docker)

Prérequis : Node 24, pnpm 12 (`npm i -g pnpm`), PostgreSQL 17 ou plus (installeur officiel).

```powershell
pnpm install

# API : configuration locale (fichier non versionné)
Copy-Item apps/api/.env.example apps/api/.env      # puis renseigner le mot de passe PostgreSQL
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE runmon_dev"
pnpm --filter @runmon/api db:deploy                 # applique les migrations

# Web et mobile
Copy-Item apps/web/.env.example apps/web/.env.local
Copy-Item apps/mobile/.env.example apps/mobile/.env  # adresse IP du PC sur le réseau local

pnpm turbo run build --filter=./packages/*         # paquets partagés
pnpm --filter @runmon/api dev                       # http://localhost:3000/api/docs
pnpm --filter @runmon/web dev                       # http://localhost:3001
pnpm --filter @runmon/mobile dev                    # QR code pour Expo Go ou un build de développement
```

En développement, les e-mails (réinitialisation de mot de passe) sont écrits dans les logs de l'API.

## Vérifications

| Commande                                    | Ce qu'elle vérifie                                                                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`                         | Formatage Prettier                                                                                                                                                  |
| `pnpm turbo run lint typecheck test build`  | Lint, types stricts, tests unitaires, builds de production                                                                                                          |
| `pnpm turbo run test:integration`           | API complète sur une base PostgreSQL jetable : endpoints, permissions entre comptes, contraintes SQL, migrations sur base vierge, dérive du schéma, contrat OpenAPI |
| `pnpm --filter @runmon/web test:e2e`        | Parcours navigateur → web → API → base (après `pnpm turbo run build --filter=@runmon/api`)                                                                          |
| `pnpm --filter @runmon/mobile bundle:check` | Bundle Android de l'application mobile                                                                                                                              |
| `pnpm --filter @runmon/api db:backup-check` | Sauvegarde, restauration dans une base temporaire et comparaison                                                                                                    |

La CI (`.github/workflows/ci.yml`) exécute tout cela, plus l'audit des dépendances.

## Documentation

- [AGENTS.md](AGENTS.md) — règles de travail (humains et assistants IA)
- [Architecture](docs/architecture.md) · [Conventions](docs/conventions.md) · [API](docs/api.md) · [Exploitation](docs/operations.md)
- [Décisions d'architecture](docs/decisions/)
