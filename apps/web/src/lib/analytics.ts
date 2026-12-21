import { ref } from 'vue';
import type { Router } from 'vue-router';

/**
 * Google Analytics 4, loaded only after the visitor opts in (GDPR / TDDDG).
 *
 * Off unless VITE_GA_MEASUREMENT_ID is set at build time. Until the visitor accepts, no Google script is
 * requested and no cookie is set. Page views are sent on route changes; search keystrokes only change
 * the query string and are not counted.
 */

export type AnalyticsConsent = 'granted' | 'denied';

export const CONSENT_STORAGE_KEY = 'ratemix-analytics-consent';

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/** The visitor's stored choice; null means they haven't answered (show the banner). */
export const analyticsConsent = ref<AnalyticsConsent | null>(null);

let measurementId = '';
let loaded = false;
let lastTrackedPath: string | null = null;

export function analyticsEnabled(): boolean {
  return measurementId !== '';
}

function readStoredConsent(): AnalyticsConsent | null {
  try {
    const value = localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function loadGoogleTag(): void {
  if (loaded) return;
  loaded = true;
  const dataLayer = (window.dataLayer = window.dataLayer ?? []);
  // gtag.js expects the arguments object itself, not an array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  // Page views are sent from the router, so they follow route changes rather than history events.
  window.gtag('config', measurementId, { send_page_view: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

function trackPageView(path: string): void {
  if (!loaded || !window.gtag || path === lastTrackedPath) return;
  lastTrackedPath = path;
  window.gtag('event', 'page_view', {
    page_path: path,
    page_location: window.location.origin + path,
    page_title: document.title,
  });
}

/** Removes Google Analytics cookies (_ga, _ga_<id>) for this host and its parent domain. */
function clearAnalyticsCookies(): void {
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0]?.trim();
    if (!name || !name.startsWith('_ga')) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  }
}

export function setAnalyticsConsent(choice: AnalyticsConsent, router?: Router): void {
  const wasLoaded = loaded;
  analyticsConsent.value = choice;
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Storage blocked: the choice holds for this page view only.
  }
  if (choice === 'granted') {
    loadGoogleTag();
    if (router) trackPageView(router.currentRoute.value.path);
    return;
  }
  clearAnalyticsCookies();
  // gtag.js can't be unloaded; a reload drops it from the page.
  if (wasLoaded) window.location.reload();
}

/** Re-opens the consent banner, e.g. from the footer's "Cookie settings" link. */
export function reopenConsent(): void {
  analyticsConsent.value = null;
}

/** Call once at startup. `id` defaults to the build-time VITE_GA_MEASUREMENT_ID. */
export function initAnalytics(
  router: Router,
  id = import.meta.env.VITE_GA_MEASUREMENT_ID ?? '',
): void {
  measurementId = id.trim();
  if (!measurementId) return;
  analyticsConsent.value = readStoredConsent();
  if (analyticsConsent.value === 'granted') loadGoogleTag();
  router.afterEach((to, _from, failure) => {
    if (!failure) trackPageView(to.path);
  });
}

/** Test helper: forget module state between tests. */
export function resetAnalyticsForTests(): void {
  measurementId = '';
  loaded = false;
  lastTrackedPath = null;
  analyticsConsent.value = null;
}
