import type { Router } from 'vue-router';

/**
 * Cookie-free visitor statistics (self-hosted Umami, docs/visitor-stats.md).
 *
 * Needs no consent: nothing is stored on or read from the visitor's device (no cookies, no
 * localStorage, no Umami script). Page views go to /insights/api/send on this site's own domain,
 * where Umami derives an anonymous visitor code from IP address and browser that changes daily
 * and keeps no IP address. Visitors whose browser sends Do Not Track or Global Privacy Control
 * are not counted.
 *
 * A page view is sent when the path changes (search keystrokes only change the query string), and
 * a "visit-end" event when the tab is hidden or closed, so time on the last page counts towards
 * the visit's duration.
 */

const ENDPOINT = '/insights/api/send';
/** Umami website IDs are UUIDs. */
const WEBSITE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Lets the new page set its title before the page view is sent. */
const TITLE_DELAY_MS = 300;

interface Payload {
  website: string;
  hostname: string;
  url: string;
  referrer: string;
  title: string;
  screen: string;
  language: string;
  name?: string;
}

let websiteId = '';
/** Umami's visit token, echoed back so page views count as one visit. Kept in memory only. */
let visitToken: string | undefined;
let currentPath: string | null = null;
let previousPath = '';
let lastEndSentAt = 0;

function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const dnt =
    nav.doNotTrack ?? (window as Window & { doNotTrack?: string }).doNotTrack ?? nav.msDoNotTrack;
  return nav.globalPrivacyControl === true || dnt === '1' || dnt === 'yes';
}

function payload(extra: Partial<Payload> = {}): Payload {
  return {
    website: websiteId,
    hostname: location.hostname,
    url: currentPath ?? location.pathname,
    // The first page reports the site the visitor came from; later ones the previous page.
    referrer: previousPath || document.referrer,
    title: document.title,
    screen: `${window.screen.width}x${window.screen.height}`,
    language: navigator.language,
    ...extra,
  };
}

async function send(body: Payload): Promise<void> {
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      // Lets the request finish while the tab closes.
      keepalive: true,
      credentials: 'omit',
      headers: {
        'Content-Type': 'application/json',
        ...(visitToken ? { 'x-umami-cache': visitToken } : {}),
      },
      body: JSON.stringify({ type: 'event', payload: body }),
    });
    const data = (await response.json().catch(() => null)) as { cache?: string } | null;
    if (data?.cache) visitToken = data.cache;
  } catch {
    // Statistics never get in the way of the site.
  }
}

function pageView(path: string): void {
  if (path === currentPath) return;
  if (currentPath !== null) previousPath = currentPath;
  currentPath = path;
  setTimeout(() => void send(payload()), TITLE_DELAY_MS);
}

function visitEnd(): void {
  // Hiding and closing a tab can fire both events; one end-of-visit signal is enough.
  if (currentPath === null || Date.now() - lastEndSentAt < 5000) return;
  lastEndSentAt = Date.now();
  void send(payload({ name: 'visit-end' }));
}

/** Call once at startup. `id` defaults to the build-time VITE_UMAMI_WEBSITE_ID. */
export function initVisitStats(
  router: Router,
  id = import.meta.env.VITE_UMAMI_WEBSITE_ID ?? '',
): boolean {
  websiteId = id.trim();
  if (!WEBSITE_ID.test(websiteId) || optedOut()) return false;
  router.afterEach((to, _from, failure) => {
    if (!failure) pageView(to.path);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') visitEnd();
  });
  window.addEventListener('pagehide', visitEnd);
  return true;
}

/** Test helper: forget module state between tests. */
export function resetVisitStatsForTests(): void {
  websiteId = '';
  visitToken = undefined;
  currentPath = null;
  previousPath = '';
  lastEndSentAt = 0;
}
