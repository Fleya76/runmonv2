# AGENTS.md — Engineering Rules

## Mission

Build a maintainable, secure and testable web + mobile product using Next.js, Expo, NestJS, TypeScript, PostgreSQL and Prisma.

Optimize for long-term maintainability and safe feature delivery, not merely implementation speed.

## Where things are

- `apps/api` — NestJS API. Modules in `src/modules/<feature>/{domain,application,infrastructure,presentation}`.
- `apps/web` — Next.js (App Router). Features in `src/features/<feature>`, routes in `src/app`.
- `apps/mobile` — Expo + Expo Router. Features in `src/features/<feature>`, routes in `src/app`.
- `packages/contracts` — **single source of truth** for API schemas (Zod) → `openapi.json` → typed client.
- `packages/api-client` — typed client generated from `openapi.json`, plus `ApiError`/`unwrap`.
- `packages/ui` — design tokens shared by web and mobile (colors, radii, typography, light/dark). Components are **not** shared, on purpose.
- `docs/` — [architecture](docs/architecture.md), [conventions](docs/conventions.md), [API](docs/api.md), [operations](docs/operations.md), [decisions](docs/decisions/), [launch strategy](docs/strategie/strategie-de-lancement.md) (its § 6 product rules apply: no new game systems before the beta decision, never sell power).

## Commands

```sh
pnpm install
pnpm turbo run lint typecheck test build   # full check (what CI runs, minus DB)
pnpm turbo run test:integration            # API against a real, throwaway PostgreSQL database
pnpm --filter @runmon/web test:e2e          # Playwright (needs `pnpm turbo run build --filter=@runmon/api` first)
pnpm --filter @runmon/api db:migrate --name <change>   # new migration after editing schema.prisma
pnpm format                                # Prettier
pnpm --filter @runmon/mobile bundle:check   # Android bundle (validates NativeWind/Babel/Metro config)
```

Adding a UI component: web `cd apps/web && pnpm dlx shadcn@4.21.0 add <name>`; mobile
`cd apps/mobile && pnpm dlx @react-native-reusables/cli@0.7.1 add <name>`. Then review the diff:
pin new dependencies to exact versions, revert unrelated edits (the CLIs may touch `.env.example`
or add a `cn` npm package), run Prettier. See [conventions — Interface](docs/conventions.md#interface).

Adding an endpoint: schema + `registerXPaths` in `packages/contracts` → `pnpm turbo run build --filter=@runmon/contracts` regenerates `openapi.json` (commit it) → controller in the API → the contract test fails until both match.

## Mandatory principles

1. Use strict TypeScript. Avoid `any`, unsafe casts and ignored compiler errors.
2. Follow feature-oriented architecture and keep business logic independent from UI frameworks and persistence.
3. Keep modules cohesive and dependencies explicit. Avoid circular dependencies and cross-feature internal imports (import another feature only through its `index.ts`, or `server.ts` on the web).
4. Reuse code only when the responsibility and contract are genuinely shared.
5. Treat API contracts as explicit public interfaces. Never expose Prisma models directly by default.
6. Validate all external input on the server. Enforce authorization on every protected resource and operation.
7. Keep controllers thin. Put orchestration in application services and business invariants in the appropriate domain layer.
8. Version database migrations in Git. Never alter shared or production schemas manually. Never edit an applied migration.
9. Add tests for new behavior, important edge cases and bug fixes.
10. Never disable tests, lint rules or type checks to make a change pass.
11. Never introduce a dependency, abstraction or architectural pattern without a concrete justification.
12. Preserve backward compatibility unless a breaking change has been explicitly planned (installed mobile apps keep calling old endpoints).
13. Keep secrets out of source code, client bundles (`NEXT_PUBLIC_*`, `EXPO_PUBLIC_*`) and logs.
14. Do not refactor unrelated code unless necessary to complete the task safely.

## Project-specific rules

- Every route requires a session unless marked `@Public()`. Authorization is checked in the use case, through repositories that always filter by owner; another account's resource answers 404, never 403.
- Errors use `AppError` with a stable code from `@runmon/contracts`. Clients branch on `error.code`, never on `error.message`.
- Web authenticates with an httpOnly cookie (never readable by JS); mobile with a Bearer token in SecureStore.
- Server data goes through TanStack Query hooks in `features/<feature>/api`; no `fetch` inside components.
- Prisma cannot express functional indexes or CHECK constraints: add them as SQL in the migration (`--create-only`), next to a comment in `schema.prisma`.

## Feature workflow

Before implementation:

- Understand the requirements and acceptance criteria.
- Identify affected applications, modules, API contracts and database schemas.
- Assess security, compatibility and migration risks.
- Propose a concise implementation plan for non-trivial changes.

During implementation:

- Make small, coherent changes.
- Follow existing project conventions (the `projects` feature is the reference implementation).
- Add or update tests alongside the implementation.
- Run relevant checks and resolve failures rather than bypassing them.

Before completion:

- Run the relevant lint, type-check, tests and build commands.
- Review authorization, input validation and error handling.
- Verify that existing consumers and mobile clients remain compatible.
- Document configuration changes, migrations and deployment implications.
- Report exactly which checks were run and any remaining limitations.

## Frontend rules

- Separate UI, server data, local state and business logic.
- Handle loading, empty, success and error states.
- Keep web and mobile experiences appropriate to their platforms.
- Do not assume browser APIs are available in React Native.
- Do not expose server secrets through public environment variables.
- Treat client-side validation as a UX feature, never as a security boundary.

## UI and design system

Stack (versions and rationale: [ADR 0007](docs/decisions/0007-ui-tailwind-shadcn-nativewind.md); mobile Pixel Art identity: [ADR 0027](docs/decisions/0027-identite-pixel-art-mobile.md), [art direction](docs/design/direction-artistique.md)):

|            | Web (`apps/web`)                                        | Mobile (`apps/mobile`)                                                                                    |
| ---------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Styling    | Tailwind CSS **v4** (CSS-first, `@tailwindcss/postcss`) | NativeWind **v4** stable + Tailwind CSS **3.4** (required by NativeWind v4)                               |
| Components | shadcn/ui, copied into `src/shared/components/ui`       | React Native Reusables, copied into `src/shared/components/ui`                                            |
| Icons      | `lucide-react`                                          | Pixel icons `GameIcon` (grids in `src/shared/lib/pixel-art.ts`, SVG); `lucide-react-native` being removed |
| Animation  | CSS / `tw-animate-css`                                  | Reanimated, only when CSS-like transitions are not enough                                                 |
| Tokens     | `@runmon/ui/theme.css` (generated)                      | `tailwind.config.ts` + `ThemeProvider` (`vars()`), single `game` theme                                    |

- **Do not unify Tailwind versions** across apps, and do not adopt NativeWind v5 until it is declared production-ready. Check peer dependencies before any styling upgrade, then run the web build and `bundle:check`.
- **Mobile is a Pixel Art game**: single dark `game` theme, pixel palette `tokens.pixel` (`bg-night-800`, `text-ember-light`…), `PixelFrame` instead of rounded cards, sprites only at 64/128/192 dp (`CreatureAvatar`), new sprites via `pnpm --filter @runmon/mobile sprites`.
- **Tokens live only in `packages/ui/src/tokens.ts`.** Semantic names (`background`, `foreground`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `success`, `border`, `input`, `ring`, each with `-foreground` where relevant), light and dark. Never hard-code colors (`bg-[#…]`, `text-blue-600`) or repeat arbitrary values when a token or Tailwind scale step exists. Add a token there (contrast tests included) rather than in an app.
- **Reuse before creating**: use an existing `ui/` component, then add one with the CLI, and only then write a new one. shadcn/RN Reusables components are project code: customize them to the design system (sizes, variants), keep them readable, don't wrap them in extra abstraction layers.
- Shared, app-level composites (e.g. `TextField`) go in `src/shared/components`; feature-specific UI stays in the feature. Use explicit `cva` variants for components with several appearances or sizes; no catch-all prop soup.
- Do not mix competing UI kits, add a second icon set or styling library, or use inline `style` where a class or token exists (raw colors only via `useColors()` for props that don't take `className`, such as `ActivityIndicator`).
- Web: mobile-first (`sm:`/`md:` add, never remove), semantic HTML, visible focus (`focus-visible:ring`), keyboard navigation, hover/focus/disabled/loading/error states. Destructive confirmations use `AlertDialog`, not `window.confirm`.
- Mobile: native components only (no DOM elements or unsupported CSS), touch targets ≥ 44 px (`h-11`), safe areas (`Screen`), keyboard-aware forms, `accessibilityRole`/labels/live regions, platform conventions (`Alert.alert` for native confirmations).
- Forms: React Hook Form + contract schema (`zodResolver`), shared field components, server errors mapped by `error.code` (`applyApiError`), submit buttons use `pending` (disabled + busy) to prevent double submission, success confirmation shown.
- AI-generated UI (v0, etc.) is a draft: adapt it to these components and tokens, remove foreign dependencies, and check accessibility, responsiveness and loading/empty/error states before merging.

## Backend rules

- Keep controllers focused on HTTP concerns.
- Validate requests and return consistent error structures.
- Enforce authorization server-side at resource and operation level.
- Use database constraints and transactions where required for integrity.
- Avoid N+1 queries and unbounded collection queries (paginate).
- Make retries and asynchronous operations safe and observable.

## Testing rules

- Unit-test business rules and edge cases.
- Integration-test persistence, endpoints and permissions (including cross-account access).
- Cover critical user journeys with end-to-end tests.
- Add a regression test for significant bug fixes.
- Do not claim tests passed unless they were actually executed.

## Scope and communication

- Prefer the smallest complete solution.
- Ask for clarification when requirements are materially ambiguous or security-sensitive.
- Do not make destructive changes or production operations without explicit authorization.
- Summarize changed behavior, architectural decisions, tests executed and known risks.
