import type { ReactElement, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  type RefreshControlProps,
  ScrollView,
  View,
} from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';
import { cn } from '@/shared/lib/utils';

/** Dans un onglet, le HUD gère le haut de l'écran et la barre d'onglets le bas. */
const TAB_EDGES: Edge[] = ['left', 'right'];

/** Conteneur d'écran : zones sûres, défilement et clavier qui ne masque pas les champs. */
export function Screen({
  children,
  header,
  inTabs = false,
  refreshControl,
  fill = false,
  footer,
}: {
  children: ReactNode;
  /** Bandeau fixe au-dessus du défilement (HUD d'un onglet). */
  header?: ReactNode;
  /** Écran d'onglet : zones sûres du haut et du bas laissées au HUD et à la barre d'onglets. */
  inTabs?: boolean;
  refreshControl?: ReactElement<RefreshControlProps>;
  /** Le contenu remplit la hauteur de l'écran (écran de jeu fixe) ; il défile s'il déborde. */
  fill?: boolean;
  /** Commandes ancrées en bas, sous le pouce : elles ne bougent pas quand le contenu change. */
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView className="bg-background flex-1" edges={inTabs ? TAB_EDGES : undefined}>
      {header}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          // Tablette : colonne centrée de largeur lisible plutôt qu'une mise en page de téléphone étirée.
          contentContainerClassName={cn(
            'w-full max-w-2xl gap-4 self-center p-4 pb-8',
            fill && 'grow',
          )}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
        {footer ? (
          <View className="bg-background border-night-700 border-t-2 px-4 pb-2 pt-3">
            <View className="w-full max-w-2xl gap-2 self-center">{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
