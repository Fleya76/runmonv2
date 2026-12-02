import { Plus } from 'lucide-react';
import Link from 'next/link';
import { getCurrentUser } from '@/features/auth/server';
import { Button } from '@/shared/components/ui/button';

export default async function HomePage() {
  // Mémorisé par `cache` : pas de second appel à l'API après celui du layout.
  const user = await getCurrentUser();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1>Bonjour {user?.displayName}</h1>
        <p className="text-muted-foreground">Retrouvez vos projets ou démarrez-en un nouveau.</p>
      </div>
      {/* Prochaine étape évidente après l'inscription : pas de page d'accueil en cul-de-sac. */}
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/projects" className="hover:no-underline">
            Voir mes projets
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/projects/new" className="hover:no-underline">
            <Plus aria-hidden="true" />
            Nouveau projet
          </Link>
        </Button>
      </div>
    </div>
  );
}
