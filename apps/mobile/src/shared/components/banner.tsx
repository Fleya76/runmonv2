import { Text } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { cn } from '@/shared/lib/utils';

type BannerTone = 'error' | 'warning' | 'success';

const EDGE: Record<BannerTone, string> = {
  error: 'border-ruby',
  warning: 'border-gold',
  success: 'border-leaf',
};

/**
 * Message d'erreur, d'avertissement (rien n'est bloqué, mais le joueur doit le
 * savoir) ou de confirmation, annoncé par les lecteurs d'écran : une boîte de
 * dialogue en parchemin, marquée d'un liseré de couleur et d'une icône (la couleur n'est
 * jamais le seul indice).
 */
export function Banner({ tone, message }: { tone: BannerTone; message: string }) {
  const error = tone === 'error';
  return (
    <PixelFrame
      variant="paper"
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      contentClassName={cn('flex-row items-center gap-3 border-2 px-3 py-3', EDGE[tone])}
    >
      <GameIcon name={tone === 'success' ? 'orb' : 'alert'} />
      <Text className="text-ink flex-1 text-base">{message}</Text>
    </PixelFrame>
  );
}
