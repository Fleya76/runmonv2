import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAndroidManifest } from 'expo/config-plugins';

/**
 * Configuration dynamique : `app.json` reste la source, ce fichier ne change que le
 * build des tests end-to-end mobiles (`RUNMON_E2E=1`, voir `e2e/README.md`).
 *
 * L'APK de test parle à l'API locale en HTTP (`http://localhost:3100`, via `adb reverse`) :
 * Android bloque le HTTP en clair dans un build release, on l'autorise pour ce build
 * seulement. Jamais dans un build publié.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const base: ExpoConfig = {
    ...config,
    name: config.name ?? 'RunMon',
    slug: config.slug ?? 'runmon',
  };
  if (process.env['RUNMON_E2E'] !== '1') return base;
  return withAndroidManifest(base, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) application.$['android:usesCleartextTraffic'] = 'true';
    return mod;
  });
};
