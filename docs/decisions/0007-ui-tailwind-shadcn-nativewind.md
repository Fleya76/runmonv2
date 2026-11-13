# 0007 — Tailwind 4 + shadcn/ui (web), NativeWind 4 + React Native Reusables (mobile)

**Statut** : acceptée — 2026-10-15. Versions mobiles mises à jour par [0012](0012-expo-sdk-58.md)

## Contexte

Les interfaces étaient écrites en CSS Modules (web) et `StyleSheet` (mobile), avec quelques composants
maison. On veut aller plus vite vers une interface professionnelle, cohérente et accessible, sans
abstraction excessive ni composant « universel » web + mobile.

## Décision

|             | Web                                                                       | Mobile                                                                                    |
| ----------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Styles      | `tailwindcss` 4.3.3, `@tailwindcss/postcss` 4.3.3, `tw-animate-css` 1.4.0 | `nativewind` 4.2.7 (+ `react-native-css-interop` 0.2.7), `tailwindcss` 3.4.19             |
| Composants  | shadcn/ui (CLI `shadcn@4.21.0`, style `radix-nova`, `radix-ui` 1.6.7)     | React Native Reusables (CLI 0.7.1, `@rn-primitives/*` 1.5.2)                              |
| Icônes      | `lucide-react` 1.49.0                                                     | `lucide-react-native` 1.49.0, `react-native-svg` 15.15.4 (version attendue par le SDK 57) |
| Utilitaires | `clsx` 2.1.1, `tailwind-merge` 3.7.0, `class-variance-authority` 0.7.1    | idem                                                                                      |

- **Deux versions de Tailwind, volontairement.** NativeWind v4 exige Tailwind 3 (pair `tailwindcss ~3`
  de `react-native-css-interop`). NativeWind v5 (compatible Tailwind 4) n'est qu'en release candidate :
  à réévaluer quand il sera déclaré prêt pour la production, dans une nouvelle ADR.
- **Composants copiés dans le code** (`src/shared/components/ui`), pas importés d'un paquet : ils sont
  relus, formatés, et adaptés au design system (tailles tactiles, état `pending`, variante `success`).
- **Tokens dans le paquet existant `@runmon/ui`**, pas de nouveau paquet `design-tokens`. Les noms
  suivent la convention shadcn/ui, utilisée aussi par React Native Reusables : les composants des deux
  bibliothèques fonctionnent sans renommage.
  - Web : le build du paquet génère `dist/theme.css` (variables + bloc `@theme inline` de Tailwind 4),
    importé par `globals.css`. Plus de `<style>` injecté au rendu.
  - Mobile : `tailwind.config.ts` lit les tokens ; `ThemeProvider` pose les variables (canaux RGB, pour
    les opacités) avec `vars()` selon le thème système. `inlineRem: 16` aligne les tailles sur le web.
- Les contrastes (texte 4,5:1, bordures de champ et focus 3:1) sont vérifiés par les tests du paquet.

## Conséquences

- Les CSS Modules et composants maison (`Button`, `Alert`, `Heading`) sont supprimés ; la feature
  `projects` sert de modèle avec les nouveaux composants. La confirmation de suppression web passe de
  `window.confirm` à `AlertDialog` (test E2E adapté).
- Mobile, contraintes d'outillage :
  - `react-native-css-interop` doit être une dépendance directe (pnpm n'expose pas les dépendances
    transitives ; la transformation JSX de NativeWind l'importe depuis l'application) ;
  - `jiti` 2.7.0 en devDependency : sans lui, Tailwind 3 (qui dépend de `jiti` 1) fait résoudre le
    pair optionnel `jiti` d'ESLint vers la version 1, ce qui duplique typescript-eslint et casse le lint ;
  - `metro.config.mjs` charge `expo/metro-config` et `nativewind/metro` par `createRequire` (paquets
    CommonJS sans exports ESM) ; `tailwind.config.ts` contient un `@ts-expect-error` documenté
    (`nativewind/preset` est publié avec un `.d.ts` vide).
- Toute mise à jour de Tailwind, NativeWind, Expo ou React Native se vérifie avec le build web et
  `pnpm --filter @runmon/mobile bundle:check`, puis sur appareil.
- Les CLIs d'ajout de composants modifient parfois plus que demandé : leur diff se relit (voir
  [conventions — Interface](../conventions.md#interface)).
- `pnpm audit` signale une vulnérabilité modérée dans `postcss-selector-parser`, tirée par Tailwind 3
  via NativeWind : outillage de build uniquement (absent du bundle), sous le seuil de la CI (`high`).
  À revoir avec la mise à jour de NativeWind (voir [ADR 0006](0006-audit-dependances.md)).
