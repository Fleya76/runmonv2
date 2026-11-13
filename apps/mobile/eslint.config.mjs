import base from '@runmon/config-eslint/base';
import { featureBoundaries } from '@runmon/config-eslint/boundaries';
import expoConfig from 'eslint-config-expo/flat.js';

const config = [
  { ignores: ['.expo/**', 'dist-check/**', 'expo-env.d.ts'] },
  ...expoConfig,
  ...base,
  featureBoundaries('features'),
  { languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } } },
];

export default config;
