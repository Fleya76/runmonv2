import { useEffect, useState } from 'react';

/** `value` une fois la saisie arrêtée depuis `delayMs` : une requête par recherche, pas par touche. */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
