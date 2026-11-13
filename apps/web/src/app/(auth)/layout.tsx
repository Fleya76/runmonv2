import type { ReactNode } from 'react';
import { Card, CardContent } from '@/shared/components/ui/card';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center p-4 sm:p-6">
      <Card className="w-full max-w-md">
        <CardContent className="p-6 sm:p-8">{children}</CardContent>
      </Card>
    </main>
  );
}
