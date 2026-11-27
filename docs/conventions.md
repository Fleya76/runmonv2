# Conventions

## Code

- TypeScript strict partout (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `useUnknownInCatchVariables`).
- `any` interdit ; `@ts-ignore` interdit ; `@ts-expect-error` seulement avec une description.
- Imports de types explicites (`import { type X }`).
- `console.log` interdit hors scripts (`scripts/**`) ; `console.warn` / `console.error` tolérés.
- Fichiers en kebab-case ; composants React en PascalCase ; une feature par dossier.
- Commentaires : expliquer le _pourquoi_ (règle métier, contrainte, piège), pas le _quoi_.
- Prettier formate ; ne pas discuter de style en revue.

## Ajouter une feature (modèle : `projects`)

1. **Contrat** — `packages/contracts/src/<feature>/schemas.ts` (Zod, `.meta({ id })` pour les objets
   réutilisés) et `openapi.ts` (`registerXPaths`, codes d'erreur documentés). Exporter depuis `index.ts`
   et enregistrer dans `src/openapi.ts`. Codes d'erreur : `<FEATURE>_<CAUSE>` en majuscules.
2. **Base** — modèle dans `schema.prisma`, puis `pnpm --filter @runmon/api db:migrate --name <feature>`.
   Contraintes non exprimables (CHECK, index fonctionnels) : `--create-only`, SQL ajouté à la main.
3. **API** — `apps/api/src/modules/<feature>/` : `domain/` (règles pures + tests unitaires),
   `infrastructure/` (repository filtré par propriétaire), `application/` (cas d'usage),
   `presentation/` (controller mince, mapper vers le DTO). Exporter le module depuis `index.ts`,
   l'ajouter à `AppModule`.
4. **Tests d'intégration** — `apps/api/test/<feature>.int.test.ts` : parcours nominal, validation,
   règles métier, **accès d'un autre compte**, pagination, contraintes de base.
5. **Web** — `apps/web/src/features/<feature>/` : hooks TanStack Query (`api/`), composants,
   `index.ts`. Routes minces dans `src/app/(app)/`.
6. **Mobile** — même découpage dans `apps/mobile/src/features/<feature>/`, écrans dans `src/app/(app)/`.
7. **E2E** — un parcours critique dans `apps/web/e2e/` si la feature en ajoute un.

## Interface

Choix et versions : [ADR 0007](decisions/0007-ui-tailwind-shadcn-nativewind.md). Règles courtes : [AGENTS.md](../AGENTS.md#ui-and-design-system).

### Où sont les choses

| Quoi                   | Web                                                     | Mobile                                                      |
| ---------------------- | ------------------------------------------------------- | ----------------------------------------------------------- |
| Tokens (source unique) | `packages/ui/src/tokens.ts`                             | idem                                                        |
| Branchement des tokens | `src/app/globals.css` importe `@runmon/ui/theme.css`    | `tailwind.config.ts` + `ThemeProvider` (`shared/lib/theme`) |
| Composants de base     | `src/shared/components/ui/` (shadcn/ui)                 | `src/shared/components/ui/` (React Native Reusables)        |
| Composites partagés    | `src/shared/components/` (`TextField`, `TextareaField`) | `src/shared/components/` (`TextField`, `Banner`, `Screen`)  |
| `cn()`                 | `src/shared/lib/utils.ts`                               | idem                                                        |
| Configuration CLI      | `components.json`                                       | `components.json`                                           |

### Ajouter ou personnaliser un composant

```sh
cd apps/web    && pnpm dlx shadcn@4.21.0 add dialog dropdown-menu tabs   # web
cd apps/mobile && pnpm dlx @react-native-reusables/cli@0.7.1 add dialog  # mobile
pnpm format
```

Puis relire le diff comme du code écrit à la main :

- dépendances ajoutées en versions exactes (`^` → version fixe, publiée depuis au moins deux semaines) ;
- l'import de `cn` doit pointer vers `@/shared/lib/utils` (la CLI shadcn a déjà installé par erreur le
  paquet npm `cn`) ; aucune modification hors du composant (la CLI mobile a déjà réécrit `.env.example`) ;
- adapter au design system : tailles tactiles (≥ 44 px, `h-11`), couleurs de tokens uniquement,
  variantes réellement utilisées. Personnalisations déjà faites : `Button` (`pending`, tailles),
  `Input` (`h-11`), `Alert` web (variante `success`), `Text` mobile (`h1` aligné à gauche).

Un composant est créé à la main seulement si aucune des deux bibliothèques ne le fournit. Pas de
composant « universel » web + mobile : deux implémentations adaptées partagent les tokens.

### Design system

- **Couleurs** : uniquement les classes sémantiques (`bg-background`, `text-muted-foreground`,
  `border-input`, `bg-destructive`…), clair et sombre suivant la préférence du système. Les opacités
  Tailwind (`bg-primary/90`) fonctionnent sur les deux plateformes. Une nouvelle couleur s'ajoute dans
  `tokens.ts`, dans les deux thèmes, avec son test de contraste.
- **Typographie** : `text-xs` à `text-2xl` (tailles et interlignes des tokens), `font-medium` pour les
  libellés, `font-bold` pour les titres. Un seul `h1` par page.
- **Espacements** : échelle Tailwind par défaut (pas de 4 px : `gap-3` = 12 px, `p-6` = 24 px), identique
  sur mobile (`inlineRem: 16`). Pas de valeurs arbitraires (`p-[13px]`) sans raison écrite.
- **Rayons** : `rounded-sm` à `rounded-xl` (tokens) ; `rounded-full` pour les pastilles.
- **Icônes** : Lucide sur le web ; `GameIcon` (pixel, ADR 0027) sur le mobile. Décoratives par défaut, jamais seules sans libellé accessible.

### Formulaires et états

- React Hook Form + schéma du contrat (`zodResolver`) ; erreurs serveur via `applyApiError` (par
  `error.code`).
- Champs : `TextField` / `TextareaField` (libellé, aide et erreur reliés au champ).
- Bouton d'envoi : `pending={isSubmitting}` (désactivé, indicateur, `aria-busy`) : pas de double envoi.
- Chaque écran de données prévoit chargement, vide, erreur avec « Réessayer », succès.
- Confirmation des actions destructrices : `AlertDialog` (web), `Alert.alert` (mobile).

### Responsive et accessibilité

- Web : mobile-first (classes de base pour le petit écran, `sm:`/`md:` pour agrandir), HTML
  sémantique, focus visible, navigation au clavier, `prefers-reduced-motion` respecté (`globals.css`).
- Mobile : `Screen` (zones sûres, clavier, défilement), zones tactiles ≥ 44 px,
  `accessibilityRole` / `accessibilityLabel` / `accessibilityLiveRegion`, vérification sur petit
  écran et en thème sombre.

### Interfaces générées (v0…)

Point de départ seulement : remplacer les composants et couleurs générés par ceux du projet, retirer
les dépendances non justifiées, ajouter les états manquants, vérifier accessibilité et responsive.

## Tests

| Niveau          | Outil              | Où                            | Base                                     |
| --------------- | ------------------ | ----------------------------- | ---------------------------------------- |
| Unitaire        | Vitest             | `*.test.ts` à côté du code    | aucune                                   |
| Intégration API | Vitest + supertest | `apps/api/test/*.int.test.ts` | PostgreSQL jetable par exécution         |
| End-to-end      | Playwright         | `apps/web/e2e/*.spec.ts`      | `runmon_e2e`, recréée à chaque lancement |

- Chaque bug significatif corrigé apporte un test qui l'aurait détecté (exemple : décalage horaire
  des `timestamptz`, `auth.int.test.ts`).
- Chaque règle métier : cas positifs, négatifs et limites.
- Tests indépendants de l'ordre : chaque test crée ses propres comptes (`signUp` dans `test/helpers.ts`).
- Pas de seuil de couverture global ; couvrir fortement les règles métier et les permissions.

## Git

- Une PR = une intention, aussi petite que raisonnable ; CI verte obligatoire.
- Signaler explicitement dans la PR : migration, changement de contrat (`openapi.json`), nouvelle variable d'environnement.
- Messages de commit descriptifs ; Conventional Commits recommandé (`feat(projects): …`).
- Dépendances : versions exactes, mises à jour volontaires et testées. Préférer des versions publiées
  depuis au moins deux semaines, sauf correctif de sécurité.
