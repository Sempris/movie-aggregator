import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import ThemeToggle from '@/components/ThemeToggle.vue';
import { initTheme, setTheme, theme, THEME_STORAGE_KEY } from '@/lib/theme';

type Listener = () => void;
let systemDark = false;
let listeners: Listener[] = [];
const originalMatchMedia = window.matchMedia;

function fakeMatchMedia(query: string) {
  return {
    get matches() {
      return query.includes('prefers-color-scheme: dark') ? systemDark : false;
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, fn: Listener) => listeners.push(fn),
    removeEventListener: (_: string, fn: Listener) => {
      listeners = listeners.filter((l) => l !== fn);
    },
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;
}

function setSystemDark(dark: boolean) {
  systemDark = dark;
  listeners.forEach((fn) => fn());
}

beforeEach(() => {
  localStorage.clear();
  systemDark = false;
  listeners = [];
  window.matchMedia = fakeMatchMedia;
  document.head.innerHTML = '<meta name="theme-color" content="#d9ddd6">';
  delete document.documentElement.dataset['theme'];
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

const themeColor = () =>
  document.querySelector('meta[name="theme-color"]')?.getAttribute('content');

describe('theme', () => {
  it('follows the device setting until the visitor chooses', () => {
    initTheme();
    expect(theme.value).toBe('day');
    expect(document.documentElement.dataset['theme']).toBe('day');

    setSystemDark(true);
    expect(theme.value).toBe('night');
    expect(document.documentElement.dataset['theme']).toBe('night');
    expect(themeColor()).toBe('#12161d');
  });

  it('starts in night mode on a dark device', () => {
    systemDark = true;
    initTheme();
    expect(theme.value).toBe('night');
  });

  it('keeps an explicit choice over the device setting, across reloads', () => {
    initTheme();
    setTheme('night');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('night');

    setSystemDark(false);
    expect(theme.value).toBe('night');

    // A fresh page load reads the stored choice.
    initTheme();
    expect(document.documentElement.dataset['theme']).toBe('night');
  });

  it('ignores a corrupt stored value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    initTheme();
    expect(theme.value).toBe('day');
  });

  it('the header button switches and labels the mode it switches to', async () => {
    initTheme();
    const button = mount(ThemeToggle).get('button');
    expect(button.attributes('aria-label')).toBe('Switch to night mode');

    await button.trigger('click');
    expect(document.documentElement.dataset['theme']).toBe('night');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('night');
    await nextTick();
    expect(button.attributes('aria-label')).toBe('Switch to day mode');

    await button.trigger('click');
    expect(document.documentElement.dataset['theme']).toBe('day');
    expect(themeColor()).toBe('#d9ddd6');
  });
});
