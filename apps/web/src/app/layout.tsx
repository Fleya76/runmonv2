import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { QueryProvider } from '@/shared/lib/query-provider';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'RunMon', template: '%s · RunMon' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
