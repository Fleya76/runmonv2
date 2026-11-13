import base from '@runmon/config-eslint/base';
import { featureBoundaries } from '@runmon/config-eslint/boundaries';

export default [
  ...base,
  featureBoundaries('modules'),
  {
    languageOptions: { parserOptions: { tsconfigRootDir: import.meta.dirname } },
    rules: {
      // Les modules, controllers et providers Nest sont des classes vides décorées.
      '@typescript-eslint/no-extraneous-class': 'off',
    },
  },
];
