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
import { useGameFonts } from '@/shared/lib/fonts';
import { queryClient } from '@/shared/lib/query-client';
import { ThemeProvider, useColors } from '@/shared/lib/theme';
import { useUpgradeRequired } from '@/shared/lib/upgrade-required';

// Au chargement du bundle, avant tout rendu : le système peut livrer des positions
// de sortie à l'application en arrière-plan.
registerRunLocationTask();

export default function RootLayout() {
  const fontsReady = useGameFonts();
  // Quelques millisecondes au démarrage : le fond du thème reste affiché.
  if (!fontsReady) return <View className="bg-night-900 flex-1" />;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider>
            <StatusBar style="light" />
            <RootNavigator />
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

  if (upgradeRequired) {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-4 p-6">
        <Text variant="h1">Mise à jour nécessaire</Text>
        <Text className="text-muted-foreground text-center">
          Cette version de l’application n’est plus prise en charge. Installez la dernière version
          depuis le store pour continuer.
        </Text>
      </View>
    );
  }

  if (state.status === 'restoring') {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-4 p-6">
        <ActivityIndicator accessibilityLabel="Chargement" color={colors.primary} />
      </View>
    );
  }

  if (state.status === 'unreachable') {
    return (
      <View className="bg-background flex-1 items-center justify-center gap-4 p-6">
        <Text>Impossible de joindre le serveur.</Text>
        <Button onPress={retry}>
          <Text>Réessayer</Text>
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
      <Stack.Protected guard={signedIn} redirectTo="/sign-in">
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
