import { z } from 'zod';

// Valeur intégrée au bundle à la compilation : publique, récupérable par
// quiconque installe l'application. Aucun secret ne doit transiter par EXPO_PUBLIC_*.
export const apiUrl = z
  .url({ message: 'EXPO_PUBLIC_API_URL manquante ou invalide (voir apps/mobile/.env.example)' })
  .parse(process.env.EXPO_PUBLIC_API_URL);
