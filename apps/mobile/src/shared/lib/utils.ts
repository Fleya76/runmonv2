import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Combine des classes Tailwind ; la dernière l'emporte en cas de conflit. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
