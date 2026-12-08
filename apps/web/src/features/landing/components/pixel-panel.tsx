import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

/** Équivalent web du `PixelFrame` mobile : bord net, ombre portée pleine, sans arrondi. */
export function PixelPanel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'border-night-600 bg-night-800 border-2 shadow-[4px_4px_0_0_var(--color-night-950)]',
        className,
      )}
    >
      {children}
    </div>
  );
}
