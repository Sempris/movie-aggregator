import { type Language, isLanguage } from '@ratemix/shared';
import type { Router } from 'vue-router';
import { de } from './messages.de';
import { type Messages, en } from './messages.en';

/**
 * The site's language, fixed for as long as the page is open. Switching (or opening a link with
 * ?lang=de) loads the page again, so texts, movies and tags never mix languages.
 *
 * Order: ?lang= in the address, the visitor's earlier choice, the browser's language, English.
 */
export const LANGUAGE_STORAGE_KEY = 'ratemix-language';

export function detectLanguage(
  search: string,
  stored: string | null,
  browserLanguage: string,
): Language {
  const asked = new URLSearchParams(search).get('lang');
  if (isLanguage(asked)) return asked;
  if (isLanguage(stored)) return stored;
  return browserLanguage.toLowerCase().startsWith('de') ? 'de' : 'en';
}

function storedLanguage(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export const language: Language = detectLanguage(
  window.location.search,
  storedLanguage(),
  navigator.language,
);
export const t: Messages = language === 'de' ? de : en;
/** For Intl formatting. */
export const intlLocale = language === 'de' ? 'de-DE' : 'en-US';

/** Call once at startup, before the first navigation. */
export function initLanguage(router: Router): void {
  document.documentElement.lang = language;
  document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.description);
  router.beforeEach((to) => {
    if (to.query['lang'] === undefined) return true;
    // Only an explicit choice is remembered; then the address is tidied up.
    if (isLanguage(to.query['lang'])) {
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, to.query['lang']);
      } catch {
        // Storage blocked: the choice holds until the page is loaded again.
      }
    }
    const { lang: _lang, ...query } = to.query;
    return { path: to.path, query, hash: to.hash, replace: true };
  });
}

/** Address of the current page in the other language; a normal link, so the page loads again. */
export function languageHref(fullPath: string, next: Language): string {
  const url = new URL(fullPath, window.location.origin);
  url.searchParams.set('lang', next);
  return `${url.pathname}${url.search}${url.hash}`;
}
