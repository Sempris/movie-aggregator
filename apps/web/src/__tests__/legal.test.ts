import { describe, expect, it } from 'vitest';
import { legalLanguage, legalOwner } from '@/lib/legal';

describe('legal pages', () => {
  const env = {
    VITE_LEGAL_NAME: ' Mara Quinn ',
    VITE_LEGAL_ADDRESS: 'Hafenstraße 1; 12345 Musterstadt;Germany;',
    VITE_LEGAL_EMAIL: 'hello@example.com',
  };

  it('reads the operator from the build settings', () => {
    expect(legalOwner(env)).toEqual({
      name: 'Mara Quinn',
      addressLines: ['Hafenstraße 1', '12345 Musterstadt', 'Germany'],
      email: 'hello@example.com',
      phone: null,
    });
    expect(legalOwner({ ...env, VITE_LEGAL_PHONE: '+49 30 1234' })?.phone).toBe('+49 30 1234');
  });

  it('is not set up when a required detail is missing', () => {
    expect(legalOwner({})).toBe(null);
    expect(legalOwner({ ...env, VITE_LEGAL_NAME: ' ' })).toBe(null);
    expect(legalOwner({ ...env, VITE_LEGAL_ADDRESS: ' ; ' })).toBe(null);
    expect(legalOwner({ ...env, VITE_LEGAL_EMAIL: 'nope' })).toBe(null);
  });

  it('shows German to German browsers unless the address says otherwise', () => {
    expect(legalLanguage(undefined, 'de-DE')).toBe('de');
    expect(legalLanguage(undefined, 'en-GB')).toBe('en');
    expect(legalLanguage('en', 'de-DE')).toBe('en');
    expect(legalLanguage('fr', 'fr-FR')).toBe('en');
  });
});
