import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-6">
      <h1>Page introuvable</h1>
      <p>
        <Link href="/">Retour à l’accueil</Link>
      </p>
    </main>
  );
}
