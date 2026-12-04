import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '../global.css';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/features/auth';
import { registerRunLocationTask } from '@/features/run';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useRestoredLocale } from '@/shared/i18n/locale-preference';
import { defineMessages, useLocale, useMessages } from '@/shared/i18n/messages';
import { useGameFonts } from '@/shared/lib/fonts';
import { queryClient } from '@/shared/lib/query-client';
import { ThemeProvider, useColors } from '@/shared/lib/theme';
import { useUpgradeRequired } from '@/shared/lib/upgrade-required';

// Au chargement du bundle, avant tout rendu : le système peut livrer des positions
// de sortie à l'application en arrière-plan.
registerRunLocationTask();

const messages = defineMessages({
  fr: {
    upgradeTitle: 'Mise à jour nécessaire',
    upgradeBody:
      'Cette version de l’application n’est plus prise en charge. Installez la dernière version depuis le store pour continuer.',
    loading: 'Chargement',
    unreachable: 'Impossible de joindre le serveur.',
    retry: 'Réessayer',
  },
  en: {
    upgradeTitle: 'Update required',
    upgradeBody:
      'This version of the app is no longer supported. Install the latest version from the store to continue.',
    loading: 'Loading',
    unreachable: 'Can’t reach the server.',
    retry: 'Try again',
  },
  es: {
    upgradeTitle: 'Actualización necesaria',
    upgradeBody:
      'Esta versión de la aplicación ya no es compatible. Instala la última versión desde la tienda para continuar.',
    loading: 'Cargando',
    unreachable: 'No se puede conectar con el servidor.',
    retry: 'Reintentar',
  },
});

export default function RootLayout() {
  const fontsReady = useGameFonts();
  const localeReady = useRestoredLocale();
  const locale = useLocale();
  // Quelques millisecondes au démarrage : le fond du thème reste affiché.
  if (!fontsReady || !localeReady) return <View className="bg-night-900 flex-1" />;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <StatusBar style="light" />
            {/* Changer de langue remonte les écrans : aucun texte mémorisé ne reste dans l'ancienne. */}
            <RootNavigator key={locale} />
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { state, retry } = useAuth();
  const colors = useColors();
  const upgradeRequired = useUpgradeRequired();
  const t = useMessages(messages);

  if (upgradeRequired) {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-4 p-6">
        <Text variant="h1">{t.upgradeTitle}</Text>
        <Text className="text-muted-foreground text-center">{t.upgradeBody}</Text>
      </View>
    );
  }

  if (state.status === 'restoring') {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-4 p-6">
        <ActivityIndicator accessibilityLabel={t.loading} color={colors.primary} />
      </View>
    );
  }

  if (state.status === 'unreachable') {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-4 p-6">
        <Text>{t.unreachable}</Text>
        <Button onPress={retry}>
          <Text>{t.retry}</Text>
        </Button>
      </View>
    );
  }

  const signedIn = state.status === 'signed-in';
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* L'écran affiché dépend de la session ; l'API reste seule juge des droits.
          `redirectTo` est indispensable : sans lui, expo-router 58 redirige vers la première route
          non protégée, qui est sa route « +not-found » (« Unmatched Route »). */}
      <Stack.Protected guard={signedIn} redirectTo="/welcome">
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
