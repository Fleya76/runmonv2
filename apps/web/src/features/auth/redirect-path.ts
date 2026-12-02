import type { Route } from 'next';

/**
 * Page à rouvrir après la connexion (`?next=`), lue depuis l'URL : seul un chemin
 * interne est accepté, jamais une autre origine (`//site`, `/\site`, `https:`…),
 * sinon l'accueil. Évite d'utiliser la connexion comme redirection ouverte.
 */
export function safeRedirectPath(value: unknown): Route {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/';
  // Caractères de contrôle (tabulation, retour à la ligne) : ignorés par les navigateurs dans une URL.
  const hasControl = [...value].some((char) => {
    const code = char.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
  });
  // Chemin interne vérifié ci-dessus : les routes typées ne savent pas valider une valeur venue de l'URL.
  return hasControl ? '/' : (value as Route);
}
