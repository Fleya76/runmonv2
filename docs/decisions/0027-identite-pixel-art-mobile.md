# 0027 — Identité Pixel Art de l'application mobile

**Statut** : acceptée — 2026-11-17. Complète [0007](0007-ui-tailwind-shadcn-nativewind.md) pour le mobile.

## Contexte

L'application mobile ressemblait à un site web : palette neutre, composants shadcn génériques, créatures
représentées par leur initiale. La refonte vise une expérience de jeu Pixel Art ; la vision complète
est dans [docs/design/direction-artistique.md](../design/direction-artistique.md). Cette ADR fixe les
choix structurants, validés avant l'implémentation.

## Décision

1. **Thème unique et sombre sur mobile** (« Crépuscule ») : un troisième jeu de valeurs `game` dans
   `packages/ui/src/tokens.ts`, aux mêmes noms sémantiques que `light`/`dark`, plus la palette
   `tokens.pixel` (rampes `night`, `ember`, `gold`, `leaf`, `ruby`, `sky`, `violet`, couleurs des types).
   `ThemeProvider` l'applique quel que soit le réglage système ; `userInterfaceStyle: "dark"`. Le web
   garde `light`/`dark`. Contrastes vérifiés par `tokens.test.ts`.
2. **Polices Pixel Art** : Pixelify Sans (titres, chiffres, boutons) et Silkscreen (micro-étiquettes),
   licence OFL, via `@expo-google-fonts/pixelify-sans` et `@expo-google-fonts/silkscreen` 0.4.2
   (fichiers TTF versionnés dans un paquet, pas de binaire dans le dépôt) et `expo-font` (SDK 58).
   Le texte courant reste en police système (lisibilité, tailles d'accessibilité). Une famille par
   graisse (`font-pixel`, `font-pixel-semibold`, `font-pixel-bold`, `font-micro`) : Android ne
   synthétise pas les graisses d'une police embarquée.
3. **Icônes pixel maison** (`GameIcon`) : grilles 12 × 12 dans `src/shared/lib/pixel-art.ts`, couleurs
   de la palette, rendues en SVG par `react-native-svg` (déjà présent). Elles remplacent
   `lucide-react-native`, retiré au fil de la refonte des écrans : pas deux jeux d'icônes à terme.
4. **Cadres en vues, pas en images** (`PixelFrame`) : contour de 2 dp en quatre bandes (coins crantés
   transparents), biseau, ombre dure. Thémables, nets à toute taille, sans asset 9-slice
   (`capInsets` n'existe pas sur Android).
5. **Sprites pré-agrandis** : React Native lisse toute image mise à l'échelle. Un sprite (toile 64 × 64)
   ne s'affiche qu'à 64, 128 ou 192 dp, et chaque taille a ses fichiers @1x/@2x/@3x agrandis au plus
   proche voisin, produits par `pnpm --filter @runmon/mobile sprites` (script sans dépendance, qui génère
   aussi le registre). Une espèce sans sprite s'affiche en silhouette teintée par son type.
6. **`expo-haptics`** (SDK 58) pour le retour tactile de la navigation et, plus tard, des récompenses.

## Conséquences

- Les noms de variantes des composants React Native Reusables sont conservés (`Button` `default`,
  `outline`…) : les écrans existants prennent le nouveau style sans réécriture ; `reward` s'ajoute.
- Navigation : Camp · Créatures · COURIR (bouton central, ouvre `/run`) · Carte · Arène. `/activities`
  et `/profile` sont des écrans de pile ; les routes visées par les notifications ne changent pas.
- Les fichiers de sprites triplent (3 tailles × 3 densités) : quelques Ko chacun.
- Le rendu des sprites agrandis reste à confirmer sur appareils réels (Android 2,625× notamment). En
  cas de flou résiduel, un rendu Skia (filtre « nearest ») fera l'objet d'une nouvelle ADR.
