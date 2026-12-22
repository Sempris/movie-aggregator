import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BuyMeACoffeeButton from '@/components/BuyMeACoffeeButton.vue';
import { buyMeACoffeeUrl } from '@/lib/support';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('buyMeACoffeeUrl', () => {
  it('builds the page link from a username', () => {
    expect(buyMeACoffeeUrl('ratemix')).toBe('https://buymeacoffee.com/ratemix');
    expect(buyMeACoffeeUrl(' @rate_mix-1 ')).toBe('https://buymeacoffee.com/rate_mix-1');
  });

  it('is off when unset or not a plain page name', () => {
    expect(buyMeACoffeeUrl(undefined)).toBeNull();
    expect(buyMeACoffeeUrl('')).toBeNull();
    expect(buyMeACoffeeUrl('https://buymeacoffee.com/x')).toBeNull();
    expect(buyMeACoffeeUrl('a b')).toBeNull();
  });
});

describe('BuyMeACoffeeButton', () => {
  it('renders nothing without a configured username', () => {
    vi.stubEnv('VITE_BUYMEACOFFEE_USERNAME', '');
    const wrapper = mount(BuyMeACoffeeButton);
    expect(wrapper.find('a').exists()).toBe(false);
  });

  it('links to the page in a new tab', () => {
    vi.stubEnv('VITE_BUYMEACOFFEE_USERNAME', 'ratemix');
    const link = mount(BuyMeACoffeeButton).get('a');
    expect(link.attributes('href')).toBe('https://buymeacoffee.com/ratemix');
    expect(link.attributes('target')).toBe('_blank');
    expect(link.attributes('rel')).toContain('noopener');
    expect(link.text()).toContain('Buy me a coffee');
  });
});
