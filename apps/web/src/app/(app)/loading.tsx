import { Loader2 } from 'lucide-react';

export default function Loading() {
  return (
    <p role="status" aria-live="polite" className="text-muted-foreground flex items-center gap-2">
      <Loader2 aria-hidden="true" className="size-4 animate-spin" />
      Chargement…
    </p>
  );
}
