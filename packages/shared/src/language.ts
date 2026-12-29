/** Languages the site is available in. English is the original; German is added next to it. */
export const LANGUAGES = ['en', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

/** Request header naming the language movies should come back in. */
export const LANGUAGE_HEADER = 'x-language';
