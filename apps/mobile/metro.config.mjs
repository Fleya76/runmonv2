import { createRequire } from 'node:module';

// expo/metro-config et nativewind/metro sont publiés en CommonJS sans exports ESM.
const require = createRequire(import.meta.url);
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

// `inlineRem: 16` : mêmes tailles qu'en CSS sur le web (NativeWind prend 14 par défaut).
export default withNativeWind(getDefaultConfig(import.meta.dirname), {
  input: './src/global.css',
  inlineRem: 16,
});
