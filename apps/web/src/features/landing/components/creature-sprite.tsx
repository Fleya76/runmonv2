import Image from 'next/image';
import { cn } from '@/shared/lib/utils';

/** Sprites copiés depuis `apps/mobile/assets/creatures/lg/*@2x.png` (384 px). */
export type CreatureId =
  | 'flamorce'
  | 'aquajet'
  | 'florace'
  | 'castorrent'
  | 'castorage'
  | 'gouttard'
  | 'hulotin'
  | 'apivolt'
  | 'hirondine'
  | 'taupiot'
  | 'louvelet';

/**
 * Tailles multiples de 64 (comme `CreatureAvatar` sur le mobile) : le pixel art
 * reste net. `unoptimized` : le redimensionnement de Next flouterait les pixels.
 */
const SIZES = { sm: 96, md: 128, lg: 192 } as const;

export function CreatureSprite({
  id,
  size = 'md',
  priority = false,
  className,
}: {
  id: CreatureId;
  size?: keyof typeof SIZES;
  priority?: boolean;
  className?: string;
}) {
  const px = SIZES[size];
  return (
    <Image
      src={`/creatures/${id}.png`}
      alt=""
      width={px}
      height={px}
      unoptimized
      priority={priority}
      className={cn('[image-rendering:pixelated]', className)}
    />
  );
}
