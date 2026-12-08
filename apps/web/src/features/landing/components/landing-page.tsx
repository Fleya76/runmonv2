import { ArrowRight, Footprints, MapPin, Scale, Sparkles, Swords } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { microFont, pixelFont } from '../fonts';
import { CreatureSprite, type CreatureId } from './creature-sprite';
import { PixelPanel } from './pixel-panel';
import { StoreButtons } from './store-buttons';

const STARTERS: { id: CreatureId; name: string; type: string; typeClass: string }[] = [
  { id: 'flamorce', name: 'Flamorce', type: 'Feu', typeClass: 'bg-type-fire' },
  { id: 'aquajet', name: 'Aquajet', type: 'Eau', typeClass: 'bg-type-water' },
  { id: 'florace', name: 'Florace', type: 'Plante', typeClass: 'bg-type-plant' },
];

const LOOP = [
  {
    icon: Footprints,
    title: 'Cours',
    text: 'Lance une sortie, en course ou en marche. Distance, allure, dénivelé : chaque effort fait progresser ton équipe.',
  },
  {
    icon: Sparkles,
    title: 'Collectionne',
    text: 'La pluie, la nuit, le vent ou le relief font apparaître des créatures différentes sur ton parcours.',
  },
  {
    icon: Swords,
    title: 'Combats',
    text: 'Défie d’autres coureurs en ligue et défends les zones de ta ville.',
  },
] as const;

const EVOLUTION: { id: CreatureId; name: string; condition?: string }[] = [
  { id: 'aquajet', name: 'Aquajet' },
  { id: 'castorrent', name: 'Castorrent', condition: 'Niveau 16 et 10 km sous la pluie' },
  { id: 'castorage', name: 'Castorage', condition: 'Niveau 36 et 20 km sous la pluie' },
];

const ENCOUNTERS: { id: CreatureId; name: string; where: string }[] = [
  { id: 'gouttard', name: 'Gouttard', where: 'Sous la pluie' },
  { id: 'hulotin', name: 'Hulotin', where: 'La nuit, en forêt ou au parc' },
  { id: 'apivolt', name: 'Apivolt', where: 'Par temps d’orage' },
  { id: 'hirondine', name: 'Hirondine', where: 'Par vent fort' },
  { id: 'taupiot', name: 'Taupiot', where: 'En terrain accidenté' },
  { id: 'louvelet', name: 'Louvelet', where: 'En sortie de groupe' },
];

function Overline({ children }: { children: ReactNode }) {
  return <p className="font-micro text-gold text-sm">{children}</p>;
}

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-pixel text-paper text-3xl font-bold text-balance sm:text-4xl">
      {children}
    </h2>
  );
}

/**
 * Page d'accueil publique : explique le concept, puis mène au téléchargement de
 * l'app mobile. Identité Pixel Art du jeu (ADR 0027) via `data-theme="game"`.
 */
export function LandingPage() {
  return (
    <div
      data-theme="game"
      className={cn(
        pixelFont.variable,
        microFont.variable,
        'bg-background text-foreground flex min-h-dvh flex-col',
      )}
    >
      <a
        href="#contenu"
        className="bg-gold text-night-950 sr-only z-20 px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Aller au contenu
      </a>

      <header className="border-night-700 bg-night-900/95 sticky top-0 z-10 border-b-2 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <span className="font-pixel text-paper text-2xl font-bold">RunMon</span>
          <nav aria-label="Navigation principale" className="flex items-center gap-2 sm:gap-4">
            <Link
              href="/login"
              className="text-night-200 hover:text-paper inline-flex h-11 items-center px-2 text-sm whitespace-nowrap"
            >
              Se connecter
            </Link>
            <a
              href="#telecharger"
              className="font-pixel border-night-950 bg-ember text-night-950 inline-flex h-11 items-center border-2 px-4 font-bold shadow-[3px_3px_0_0_var(--color-night-950)] transition-transform duration-150 hover:-translate-y-0.5 hover:no-underline active:translate-y-0.5 active:shadow-none"
            >
              Télécharger
            </a>
          </nav>
        </div>
      </header>

      <main id="contenu" className="flex-1">
        {/* Héros : la promesse, le téléchargement, les trois starters. */}
        <section
          aria-labelledby="hero-title"
          className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_1fr]"
        >
          <div className="flex flex-col gap-6">
            <Overline>Jeu de créatures pour coureurs</Overline>
            <h1
              id="hero-title"
              className="font-pixel text-paper text-4xl leading-tight font-bold text-balance sm:text-6xl sm:leading-tight"
            >
              Tes kilomètres font évoluer tes&nbsp;créatures.
            </h1>
            <p className="text-night-200 max-w-xl text-lg">
              Chaque sortie fait grandir ton équipe. Cours, collectionne, combats. Gratuit, sur
              iPhone et Android.
            </p>
            <StoreButtons />
            <a
              href="#concept"
              className="text-night-200 hover:text-paper inline-flex h-11 w-fit items-center gap-2 text-sm"
            >
              Découvrir le principe
              <ArrowRight aria-hidden="true" className="size-4" />
            </a>
          </div>

          <PixelPanel className="p-6 sm:p-8">
            <p className="font-micro text-night-400 mb-6 text-center text-xs">
              Choisis ton premier compagnon
            </p>
            <ul className="grid grid-cols-3 gap-2">
              {STARTERS.map(({ id, name, type, typeClass }, index) => (
                <li key={id} className="flex flex-col items-center gap-3">
                  <CreatureSprite
                    id={id}
                    size="md"
                    priority
                    className={cn(
                      'motion-safe:animate-bob h-auto w-full max-w-32',
                      index === 1 && '[animation-delay:400ms]',
                      index === 2 && '[animation-delay:800ms]',
                    )}
                  />
                  <span className="font-pixel text-paper text-base font-bold sm:text-lg">
                    {name}
                  </span>
                  <span className={cn('font-micro text-night-950 px-2 py-0.5 text-xs', typeClass)}>
                    {type}
                  </span>
                </li>
              ))}
            </ul>
          </PixelPanel>
        </section>

        {/* Le concept en trois temps. */}
        <section
          id="concept"
          aria-labelledby="concept-title"
          className="border-night-700 bg-night-950 scroll-mt-20 border-y-2"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6">
            <div className="flex flex-col gap-3">
              <Overline>Le principe</Overline>
              <SectionTitle id="concept-title">Ta course est la manette.</SectionTitle>
            </div>
            <ol className="grid gap-6 md:grid-cols-3">
              {LOOP.map(({ icon: Icon, title, text }, index) => (
                <li key={title}>
                  <PixelPanel className="flex h-full flex-col gap-4 p-6">
                    <div className="flex items-center gap-3">
                      <span className="border-night-950 bg-gold text-night-950 grid size-11 place-items-center border-2">
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="font-micro text-night-400 text-xs">Étape {index + 1}</span>
                    </div>
                    <h3 className="font-pixel text-paper text-2xl font-bold">{title}</h3>
                    <p className="text-night-200">{text}</p>
                  </PixelPanel>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* L'évolution, liée à la façon de courir. */}
        <section
          aria-labelledby="evolution-title"
          className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6"
        >
          <div className="flex max-w-2xl flex-col gap-3">
            <Overline>Évolution</Overline>
            <SectionTitle id="evolution-title">
              Ta façon de courir décide de leur forme.
            </SectionTitle>
            <p className="text-night-200 text-lg">
              Chaque type évolue avec sa météo ou son terrain : la pluie pour l’eau, la chaleur pour
              le feu, la forêt pour la plante. Par exemple, la ligne d’Aquajet :
            </p>
          </div>
          <ol className="flex flex-col items-stretch gap-4 md:flex-row md:items-center">
            {EVOLUTION.map(({ id, name, condition }) => (
              <li
                key={id}
                className={cn(
                  'flex flex-col items-center gap-4 md:flex-row',
                  condition && 'md:flex-1',
                )}
              >
                {condition && (
                  <p className="font-micro text-gold max-w-40 text-center text-xs md:mx-auto">
                    <ArrowRight
                      aria-hidden="true"
                      className="mx-auto mb-2 size-5 rotate-90 md:rotate-0"
                    />
                    {condition}
                  </p>
                )}
                <PixelPanel className="flex w-full max-w-60 flex-col items-center gap-2 p-4 md:w-56 md:shrink-0">
                  <CreatureSprite id={id} size="lg" className="h-auto w-32 md:w-48" />
                  <span className="font-pixel text-paper text-xl font-bold">{name}</span>
                </PixelPanel>
              </li>
            ))}
          </ol>
        </section>

        {/* Les rencontres selon les conditions de sortie. */}
        <section aria-labelledby="encounters-title" className="border-night-700 border-t-2">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6">
            <div className="flex max-w-2xl flex-col gap-3">
              <Overline>Rencontres</Overline>
              <SectionTitle id="encounters-title">Chaque sortie a ses habitants.</SectionTitle>
              <p className="text-night-200 text-lg">
                89 formes à découvrir. Celles que tu croises dépendent du temps, de l’heure, du
                terrain et de ceux qui courent avec toi.
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {ENCOUNTERS.map(({ id, name, where }) => (
                <li key={id}>
                  <PixelPanel className="flex h-full flex-col items-center gap-2 p-4 text-center">
                    <CreatureSprite id={id} size="sm" />
                    <span className="font-pixel text-paper text-lg font-bold">{name}</span>
                    <span className="text-night-400 text-sm">{where}</span>
                  </PixelPanel>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Équité : les promesses qui comptent pour des sportifs. */}
        <section aria-labelledby="fair-title" className="bg-night-950 border-night-700 border-y-2">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-[auto_1fr] md:items-center">
            <span className="border-night-950 bg-leaf text-night-950 grid size-14 place-items-center border-2">
              <Scale aria-hidden="true" className="size-7" />
            </span>
            <div className="flex flex-col gap-2">
              <h2 id="fair-title" className="font-pixel text-paper text-2xl font-bold">
                Équitable, par principe.
              </h2>
              <p className="text-night-200 text-lg">
                En ligue, les niveaux sont égalisés : c’est la stratégie qui gagne. Tout le jeu est
                gratuit et la puissance ne s’achète jamais.
              </p>
            </div>
          </div>
        </section>

        {/* Appel final au téléchargement. */}
        <section
          id="telecharger"
          aria-labelledby="download-title"
          className="mx-auto flex max-w-3xl scroll-mt-20 flex-col items-center gap-6 px-4 py-20 text-center sm:px-6"
        >
          <CreatureSprite id="flamorce" size="md" className="motion-safe:animate-bob" />
          <SectionTitle id="download-title">Ta prochaine sortie compte déjà.</SectionTitle>
          <p className="text-night-200 text-lg">
            Installe RunMon, choisis ton compagnon et pars courir.
          </p>
          <StoreButtons className="justify-center" />
          <p className="text-night-400 flex items-center gap-2 text-sm">
            <MapPin aria-hidden="true" className="size-4 shrink-0" />
            Bêta d’abord à Rouen, puis dans d’autres villes.
          </p>
        </section>
      </main>

      <footer className="border-night-700 text-night-400 border-t-2 px-4 py-6 text-sm sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <span>RunMon · Inspiré des jeux de créatures des années 2000.</span>
          <Link href="/login" className="text-night-200 hover:text-paper">
            Se connecter
          </Link>
        </div>
      </footer>
    </div>
  );
}
