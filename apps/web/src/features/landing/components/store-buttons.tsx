import { Smartphone } from 'lucide-react';
import { storeUrls } from '@/shared/lib/env';
import { cn } from '@/shared/lib/utils';

const STORES = [
  { key: 'appStore', overline: 'Télécharger sur', name: 'l’App Store', device: 'iPhone' },
  { key: 'playStore', overline: 'Disponible sur', name: 'Google Play', device: 'Android' },
] as const;

const base =
  'inline-flex h-14 min-w-52 items-center gap-3 border-2 px-4 text-left font-pixel transition-transform duration-150';

/**
 * Boutons de téléchargement. Sans lien de store configuré (app pas encore
 * publiée), le bouton devient une mention « Bientôt » non cliquable.
 */
export function StoreButtons({ className }: { className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-4', className)}>
      {STORES.map(({ key, overline, name, device }) => {
        const href = storeUrls[key];
        const content = (
          <>
            <Smartphone aria-hidden="true" className="size-6 shrink-0" />
            <span className="flex flex-col leading-tight">
              <span className="font-micro text-xs">{href ? overline : `Bientôt · ${device}`}</span>
              <span className="text-lg font-bold">{name}</span>
            </span>
          </>
        );
        return (
          <li key={key}>
            {href ? (
              <a
                href={href}
                rel="noopener"
                className={cn(
                  base,
                  'border-night-950 bg-ember text-night-950 shadow-[4px_4px_0_0_var(--color-night-950)] hover:-translate-y-0.5 hover:no-underline active:translate-y-0.5 active:shadow-none',
                )}
              >
                {content}
              </a>
            ) : (
              <span
                aria-disabled="true"
                className={cn(base, 'border-night-600 bg-night-800 text-night-200')}
              >
                {content}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
