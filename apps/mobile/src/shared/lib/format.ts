/** Formats d'affichage dans la langue courante. Fonctions pures, testées sans React Native. */
import { getLocale, type Locale, LOCALE_TAGS } from '../i18n/locale';
import { defineMessages, pick } from '../i18n/messages';

const messages = defineMessages({
  fr: { lessThanAMinute: 'moins d’une minute' },
  en: { lessThanAMinute: 'under a minute' },
  es: { lessThanAMinute: 'menos de un minuto' },
});

interface Formatters {
  km: Intl.NumberFormat;
  integer: Intl.NumberFormat;
  dateTime: Intl.DateTimeFormat;
}

const cache = new Map<Locale, Formatters>();

/** Les formats `Intl` coûtent cher à créer : un jeu par langue, créé au premier usage. */
function formatters(): Formatters {
  const locale = getLocale();
  let entry = cache.get(locale);
  if (!entry) {
    const tag = LOCALE_TAGS[locale];
    entry = {
      km: new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      integer: new Intl.NumberFormat(tag),
      dateTime: new Intl.DateTimeFormat(tag, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    cache.set(locale, entry);
  }
  return entry;
}

/** 5 023 m → « 5,02 km » (« 5.02 km » en anglais) ; sous 1 km → « 850 m ». */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${formatters().km.format(meters / 1000)} km`;
}

export function formatNumber(value: number): string {
  return formatters().integer.format(value);
}

/** 1 930 s → « 32:10 » ; au-delà d'une heure → « 1:02:03 ». */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** Allure en min/km ; « — » tant que la distance est trop courte pour être significative. */
export function formatPace(durationS: number, distanceM: number): string {
  if (distanceM < 100 || durationS <= 0) return '—';
  const secondsPerKm = Math.round(durationS / (distanceM / 1000));
  const minutes = Math.floor(secondsPerKm / 60);
  return `${minutes}:${String(secondsPerKm % 60).padStart(2, '0')} /km`;
}

/** Temps restant avant une échéance, arrondi : « 5 h », « 40 min », « moins d’une minute ». */
export function formatTimeLeft(untilIso: string, now = Date.now()): string {
  const minutes = Math.floor((Date.parse(untilIso) - now) / 60_000);
  if (minutes < 1) return pick(messages).lessThanAMinute;
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h`;
}

export function formatDateTime(iso: string): string {
  return formatters().dateTime.format(new Date(iso));
}
