import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogoutButton } from '@/features/auth';
import { getCurrentUser } from '@/features/auth/server';
import { NavLink } from '@/shared/components/nav-link';

/**
 * Espace connecté. La session est vérifiée par l'API à chaque rendu : le
 * `proxy` ne fait qu'une redirection rapide quand le cookie est absent.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-card flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <Link href="/" className="text-foreground font-bold hover:no-underline">
          RunMon
        </Link>
        <nav aria-label="Navigation principale" className="flex flex-wrap items-center gap-3">
          <NavLink href="/projects">Projets</NavLink>
          <span className="text-muted-foreground hidden text-sm sm:inline">{user.displayName}</span>
          <LogoutButton />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
