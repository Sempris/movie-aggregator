import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { initVisitStats, resetVisitStatsForTests } from '@/lib/visitStats';

const ID = '4f9b1c7e-1d2a-4c3b-9e8f-0a1b2c3d4e5f';
const Blank = { template: '<div />' };

function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Blank },
      { path: '/movie/:id', component: Blank },
    ],
  });
}

interface SentRequest {
  body: { type: string; payload: Record<string, string> };
  headers: Record<string, string>;
}

let sent: SentRequest[];

beforeEach(() => {
  vi.useFakeTimers();
  resetVisitStatsForTests();
  sent = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      sent.push({
        body: JSON.parse(String(init.body)),
        headers: init.headers as Record<string, string>,
      });
      return new Response(JSON.stringify({ cache: `token-${sent.length}` }));
    }),
  );
  Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true });
  Object.defineProperty(navigator, 'globalPrivacyControl', {
    value: undefined,
    configurable: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function settle() {
  await vi.advanceTimersByTimeAsync(400);
}

describe('cookie-free visitor statistics', () => {
  it('is off without a valid website ID', async () => {
    const router = makeRouter();
    expect(initVisitStats(router, '')).toBe(false);
    expect(initVisitStats(router, 'not-a-uuid')).toBe(false);
    await router.push('/');
    await settle();
    expect(sent).toHaveLength(0);
  });

  it('respects Do Not Track and Global Privacy Control', async () => {
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
    expect(initVisitStats(makeRouter(), ID)).toBe(false);
    Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true });
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    expect(initVisitStats(makeRouter(), ID)).toBe(false);
  });

  it('sends one page view per path, without the query string, to its own domain', async () => {
    const router = makeRouter();
    expect(initVisitStats(router, ID)).toBe(true);
    await router.push('/');
    await settle();
    await router.replace({ path: '/', query: { q: 'a' } });
    await router.replace({ path: '/', query: { q: 'al' } });
    await settle();
    await router.push('/movie/550');
    await settle();

    expect(vi.mocked(fetch).mock.calls.every(([url]) => url === '/insights/api/send')).toBe(true);
    expect(sent.map((request) => request.body.payload['url'])).toEqual(['/', '/movie/550']);
    expect(sent[0]!.body).toMatchObject({ type: 'event', payload: { website: ID } });
    expect(sent[1]!.body.payload['referrer']).toBe('/');
  });

  it('keeps the visit together and marks its end when the tab is hidden', async () => {
    const router = makeRouter();
    initVisitStats(router, ID);
    await router.push('/');
    await settle();
    await router.push('/movie/550');
    await settle();
    // The visit token from the first answer goes back with the next request.
    expect(sent[0]!.headers['x-umami-cache']).toBeUndefined();
    expect(sent[1]!.headers['x-umami-cache']).toBe('token-1');

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
    await settle();
    const ends = sent.filter((request) => request.body.payload['name'] === 'visit-end');
    expect(ends).toHaveLength(1);
    expect(ends[0]!.body.payload['url']).toBe('/movie/550');
  });

  it('stores nothing on the device', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const getItem = vi.spyOn(Storage.prototype, 'getItem');
    const router = makeRouter();
    initVisitStats(router, ID);
    await router.push('/');
    await settle();
    expect(setItem).not.toHaveBeenCalled();
    expect(getItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });
});
