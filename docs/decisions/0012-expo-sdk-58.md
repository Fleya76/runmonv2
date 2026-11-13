# 0012 — Montée vers Expo SDK 58

**Statut** : acceptée — 2026-11-13. Met à jour les versions mobiles des ADR 0001, 0007 et 0011.

## Contexte

L'application Expo Go installée sur les téléphones de test est en SDK 58 : elle n'ouvre plus un
projet en SDK 57.

## Décision

- `expo` fixé à **58.0.0**, comme demandé (le dernier correctif publié est 58.0.25).
- Les autres paquets suivent les versions attendues par le SDK 58 (`npx expo install --fix`) :
  - React Native 0.88.1 et React 19.3.0 ;
  - `react-native-reanimated` 4.7.1 et `react-native-worklets` 0.13.0 ;
  - `react-native-maps` 1.29.11 et `react-native-svg` 15.16.0 ;
  - `react-native-screens` ~4.30.1 et `react-native-safe-area-context` ~5.11.1 ;
  - `expo-router` ~58.0.31 et les modules `expo-*` en ~58.0.x ;
  - `@react-native/metro-config` 0.88.1 et `babel-preset-expo` 58.0.25.
- NativeWind 4.2.7 et `react-native-css-interop` 0.2.7 restent en place : aucune dépendance pair
  en conflit, et le bundle Android se construit.

Deux corrections ont suivi :

- `expo` déclare désormais ses `exports`. `tsconfig.json` hérite donc de
  `expo/tsconfig.base.json` : sans l'extension, Vitest ne trouvait plus le fichier.
- Les types de React Native 0.88 refusent `null` pour `ListFooterComponent` : il faut passer
  `undefined`.

## Conséquences

- React n'a plus une seule version dans le dépôt : 19.3.0 côté mobile (exigé par le SDK 58),
  19.2.3 côté web. À réaligner lors de la prochaine montée de Next.js.
- `npx expo install --check` signale `expo` 58.0.0 comme en retard sur 58.0.25. C'est attendu :
  passer à 58.0.25 est une décision séparée.
