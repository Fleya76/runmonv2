import Link from 'next/link';
import { getCurrentUser } from '@/features/auth/server';

export default async function HomePage() {
  // Mémorisé par `cache` : pas de second appel à l'API après celui du layout.
  const user = await getCurrentUser();

  return (
    <div className="flex flex-col gap-4">
      <h1>Bonjour {user?.displayName}</h1>
      <p>
        <Link href="/projects">Voir mes projets</Link>
      </p>
    </div>
  );
}
