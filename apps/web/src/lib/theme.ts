import { ref } from 'vue';

/**
 * Day / night colour theme. "Night" re-values the colour tokens (see styles/main.css) through
 * <html data-theme="night">. A visitor's explicit choice is stored in localStorage; until they
 * choose, the theme follows the device's dark-mode setting, live.
 *
 * index.html applies the same rule in an inline script before first paint, so there is no flash
 * of the wrong theme; keep the storage key and logic there in step with this file.
 */

export type Theme = 'day' | 'night';

export const THEME_STORAGE_KEY = 'ratemix-theme';

/** Browser UI colour (mobile address bar) per theme: the panel colour. */
const THEME_COLOR: Record<Theme, string> = { day: '#d9ddd6', night: '#12161d' };

export const theme = ref<Theme>('day');

let systemQuery: MediaQueryList | null = null;

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'day' || value === 'night' ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return systemQuery?.matches ? 'night' : 'day';
}

function apply(next: Theme): void {
  theme.value = next;
  document.documentElement.dataset['theme'] = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[next]);
}

function onSystemChange(): void {
  if (!storedTheme()) apply(systemTheme());
}

export function initTheme(): void {
  systemQuery?.removeEventListener('change', onSystemChange);
  systemQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
  systemQuery?.addEventListener('change', onSystemChange);
  apply(storedTheme() ?? systemTheme());
}

export function setTheme(next: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Storage blocked: the choice holds until the page is reloaded.
  }
  apply(next);
}

export function toggleTheme(): void {
  setTheme(theme.value === 'night' ? 'day' : 'night');
}
