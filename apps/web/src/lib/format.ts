import type { SourceId } from '@ratemix/shared';
import { intlLocale, language, t } from './i18n';

export function formatScore(score: number | null | undefined): string {
  return score === null || score === undefined ? '–' : String(Math.round(score));
}

export function formatVotes(count: number | null): string | null {
  if (!count) return null;
  const formatted = new Intl.NumberFormat(intlLocale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(count);
  return t.sources.votes(formatted, count);
}

export function formatRuntime(minutes: number | null): string | null {
  if (!minutes) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} h ${rest.toString().padStart(2, '0')} min` : `${rest} min`;
}

/** A source's own notation: "7.8/10" and "91%", in German "7,8/10" and "91 %". */
export function formatRaw(display: string): string {
  return language === 'de' ? display.replace('.', ',').replace(/(\d)%/, '$1\u00a0%') : display;
}

export function formatWeight(weight: number): string {
  return `×${Number.isInteger(weight) ? weight : weight.toLocaleString(intlLocale, { minimumFractionDigits: 1 })}`;
}

export function formatPercent(share: number): string {
  return formatRaw(`${Math.round(share * 100)}%`);
}

export function relativeTime(iso: string | null, now = Date.now()): string | null {
  if (!iso) return null;
  const diffMinutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (diffMinutes < 1) return t.time.justNow;
  if (diffMinutes < 60) return t.time.minutesAgo(diffMinutes);
  const hours = Math.round(diffMinutes / 60);
  if (hours < 48) return t.time.hoursAgo(hours);
  return t.time.daysAgo(Math.round(hours / 24));
}

/** CSS custom property holding each source's channel color. */
export function channelColor(sourceId: SourceId): string {
  return `var(--color-ch-${sourceId.replace('_', '-')})`;
}
