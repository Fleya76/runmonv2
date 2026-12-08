import type { Metadata } from 'next';
import { LandingPage } from '@/features/landing';

export const metadata: Metadata = {
  title: { absolute: 'RunMon · Tes kilomètres font évoluer tes créatures' },
  description:
    'Jeu de créatures pour coureurs : cours, collectionne, combats. Gratuit sur iPhone et Android.',
};

/** Servie à la place de `/` quand aucune session n'est présente (voir `proxy.ts`). */
export default function WelcomePage() {
  return <LandingPage />;
}
