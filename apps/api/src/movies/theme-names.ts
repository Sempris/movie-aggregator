import type { Language, ThemeDto } from '@ratemix/shared';
import { GERMAN_THEME_NAMES } from './theme-names.de';

/**
 * Theme tags in the visitor's language. In German, tags without a German name keep their English one
 * and go to the end, so the row doesn't switch back and forth between languages.
 */
export function toThemeDtos(
  themes: readonly { id: number; name: string }[],
  language: Language,
): ThemeDto[] {
  if (language !== 'de') return themes.map(({ id, name }) => ({ tmdbId: id, name }));
  const translated: ThemeDto[] = [];
  const others: ThemeDto[] = [];
  for (const { id, name } of themes) {
    const german = GERMAN_THEME_NAMES.get(name.trim().toLowerCase());
    if (german) translated.push({ tmdbId: id, name: german });
    else others.push({ tmdbId: id, name });
  }
  return [...translated, ...others];
}
