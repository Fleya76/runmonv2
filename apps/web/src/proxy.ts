import { SESSION_COOKIE_NAME } from '@runmon/contracts';
import { type NextRequest, NextResponse } from 'next/server';

const PUBLIC_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/bienvenue'];
const LANDING_PATH = '/bienvenue';

/**
 * Redirection rapide vers la connexion quand aucun cookie de session n'est
 * présent. Ce n'est pas un contrôle de sécurité : la session est vérifiée par
 * l'API (layout de l'espace connecté), et l'API protège chaque route.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  if (isPublic || request.cookies.has(SESSION_COOKIE_NAME)) return NextResponse.next();

  // Visiteur sans session sur la racine : page d'accueil publique, l'URL reste `/`.
  if (pathname === '/') return NextResponse.rewrite(new URL(LANDING_PATH, request.url));

  // La page demandée est rouverte après la connexion (validée par `safeRedirectPath`).
  const login = new URL('/login', request.url);
  if (pathname !== '/') login.searchParams.set('next', `${pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(login);
}

export const config = {
  // Tout sauf les fichiers statiques et les ressources internes de Next.
  matcher: ['/((?!_next/|favicon.ico|.*\\.[a-z0-9]+$).*)'],
};
