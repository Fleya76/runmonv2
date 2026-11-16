/**
 * Annonces vocales pendant la sortie (ADR 0021), sans dépendance à React Native :
 * ce qu'il faut dire quand la distance passe de `previousM` à `currentM`.
 */
import { RULES } from '@runmon/game-core';

/** « 5 minutes 40 » ; les secondes sont omises quand elles sont nulles. */
export function spokenPace(elapsedS: number, distanceM: number): string | null {
  if (distanceM <= 0 || elapsedS <= 0) return null;
  const secondsPerKm = Math.round(elapsedS / (distanceM / 1000));
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = secondsPerKm % 60;
  // Au-delà de 30 min/km, l'allure n'a plus de sens (pause, GPS qui démarre).
  if (minutes >= 30) return null;
  const minuteWord = minutes > 1 ? 'minutes' : 'minute';
  return seconds === 0 ? `${minutes} ${minuteWord}` : `${minutes} ${minuteWord} ${seconds}`;
}

/** Ce que le jeu ouvre à ce kilomètre : la première rencontre, puis une par tranche de 5 km. */
function gameCue(km: number): string | null {
  const { minDistanceM, extraRollEveryM, maxPerRun } = RULES.drop;
  if (km * 1000 === minDistanceM) return 'Une créature peut maintenant croiser votre route.';
  const extra = (km * 1000) / extraRollEveryM;
  if (Number.isInteger(extra) && extra >= 1 && extra < maxPerRun) {
    return 'Une rencontre de plus est possible.';
  }
  return null;
}

/**
 * Phrases à dire pour les kilomètres franchis entre deux mesures : le kilomètre,
 * l'allure moyenne, et ce que ce kilomètre ouvre dans le jeu.
 */
export function runCues(previousM: number, currentM: number, elapsedS: number): string[] {
  const from = Math.floor(Math.max(0, previousM) / 1000);
  const to = Math.floor(Math.max(0, currentM) / 1000);
  const cues: string[] = [];
  for (let km = from + 1; km <= to; km += 1) {
    const pace = spokenPace(elapsedS, currentM);
    cues.push(
      pace ? `Kilomètre ${km}. Allure moyenne : ${pace} au kilomètre.` : `Kilomètre ${km}.`,
    );
    const game = gameCue(km);
    if (game) cues.push(game);
  }
  return cues;
}
