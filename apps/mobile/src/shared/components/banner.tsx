import { Text } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { cn } from '@/shared/lib/utils';

/**
 * Message d'erreur ou de confirmation, annoncé par les lecteurs d'écran : une
 * boîte de dialogue en parchemin, marquée d'une bande et d'une icône (la couleur
 * n'est jamais le seul indice).
 */
export function Banner({ tone, message }: { tone: 'error' | 'success'; message: string }) {
  const error = tone === 'error';
  return (
    <PixelFrame
      variant="paper"
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      contentClassName={cn(
        'flex-row items-center gap-3 border-l-8 py-3 pl-3 pr-4',
        error ? 'border-l-ruby' : 'border-l-leaf',
      )}
    >
      <GameIcon name={error ? 'alert' : 'orb'} />
      <Text className="text-ink flex-1 text-base">{message}</Text>
    </PixelFrame>
  );
}
