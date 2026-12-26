// The test DOM never downloads scripts; report the blocked gtag.js load as a success instead of an error.
// @vitest-environment-options {"settings":{"handleDisabledFileLoadingAsSuccess":true}}
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import ConsentBanner from '@/components/ConsentBanner.vue';
import {
  analyticsConsent,
  CONSENT_STORAGE_KEY,
  initAnalytics,
  reopenConsent,
  resetAnalyticsForTests,
  setAnalyticsConsent,
} from '@/lib/analytics';

const ID = 'G-TEST123';
const Blank = { template: '<div />' };

function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Blank },
      { path: '/movie/:id', component: Blank },
      { path: '/privacy', name: 'privacy', component: Blank },
      { path: '/impressum', name: 'legal-notice', component: Blank },
    ],
  });
}

function gtagScripts() {
  return document.head.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]');
}

function pageViews(): string[] {
  return (window.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter((args) => args[0] === 'event' && args[1] === 'page_view')
    .map((args) => (args[2] as { page_path: string }).page_path);
}

beforeEach(() => {
  resetAnalyticsForTests();
  localStorage.clear();
  document.head.innerHTML = '';
  delete window.dataLayer;
  delete window.gtag;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('analytics consent', () => {
  it('does nothing without a measurement ID', async () => {
    const router = makeRouter();
    initAnalytics(router, '');
    await router.push('/movie/1');
    const banner = mount(ConsentBanner, { global: { plugins: [router] } });
    expect(banner.find('[data-testid="consent-banner"]').exists()).toBe(false);
    expect(gtagScripts()).toHaveLength(0);
  });

  it('loads nothing from Google until the visitor accepts', async () => {
    const router = makeRouter();
    initAnalytics(router, ID);
    await router.push('/movie/1');
    const banner = mount(ConsentBanner, { global: { plugins: [router] } });

    expect(banner.find('[data-testid="consent-banner"]').exists()).toBe(true);
    expect(gtagScripts()).toHaveLength(0);
    expect(window.dataLayer).toBeUndefined();

    await banner
      .findAll('button')
      .find((b) => b.text() === 'Accept')!
      .trigger('click');
    expect(gtagScripts()).toHaveLength(1);
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe('granted');
    expect(pageViews()).toEqual(['/movie/1']);
    await nextTick();
    expect(banner.find('[data-testid="consent-banner"]').exists()).toBe(false);
  });

  it('counts page changes but not query-string changes from search typing', async () => {
    localStorage.setItem(CONSENT_STORAGE_KEY, 'granted');
    const router = makeRouter();
    initAnalytics(router, ID);
    await router.push('/');
    await router.replace({ path: '/', query: { q: 'a' } });
    await router.replace({ path: '/', query: { q: 'al' } });
    await router.push('/movie/7');
    await router.push('/');
    expect(pageViews()).toEqual(['/', '/movie/7', '/']);
    expect(gtagScripts()).toHaveLength(1);
  });

  it('declining stores the choice, loads nothing and removes analytics cookies', async () => {
    document.cookie = '_ga=GA1.1.123; path=/';
    document.cookie = 'rm_other=keep; path=/';
    const router = makeRouter();
    initAnalytics(router, ID);
    await router.push('/');

    setAnalyticsConsent('denied', router);
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBe('denied');
    expect(gtagScripts()).toHaveLength(0);
    expect(document.cookie).not.toContain('_ga=');
    expect(document.cookie).toContain('rm_other=keep');
  });

  it('remembers a stored choice and can be reopened from the footer link', async () => {
    localStorage.setItem(CONSENT_STORAGE_KEY, 'denied');
    const router = makeRouter();
    initAnalytics(router, ID);
    expect(analyticsConsent.value).toBe('denied');
    const banner = mount(ConsentBanner, { global: { plugins: [router] } });
    expect(banner.find('[data-testid="consent-banner"]').exists()).toBe(false);

    reopenConsent();
    await nextTick();
    expect(banner.find('[data-testid="consent-banner"]').exists()).toBe(true);
  });
});
