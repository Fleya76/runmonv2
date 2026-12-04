import { pick } from '../../shared/i18n/messages';
import { stravaMessages } from './i18n';

const DAY_MS = 24 * 3600 * 1000;

/** « aujourd’hui », « hier », « il y a 3 jours » (jours calendaires locaux). */
export function formatRelativeDays(date: Date, now: Date): string {
  const t = pick(stravaMessages);
  const startOf = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(date)) / DAY_MS);
  if (days <= 0) return t.today;
  if (days === 1) return t.yesterday;
  return t.daysAgo(days);
}
