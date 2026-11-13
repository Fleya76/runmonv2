import base from '@runmon/config-eslint/base';
import { featureBoundaries } from '@runmon/config-eslint/boundaries';
import nextVitals from 'eslint-config-next/core-web-vitals';

const config = [
  { ignores: ['.next/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**'] },
  ...nextVitals,
  ...base,
  featureBoundaries('features'),
  { languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } } },
];

export default config;
