import { computed } from 'vue';
import { useRoute } from 'vue-router';

/** Who runs the site. Set at build time and never committed: the repository is public. */
export interface LegalOwner {
  name: string;
  addressLines: string[];
  email: string;
  phone: string | null;
}

interface LegalEnv {
  readonly VITE_LEGAL_NAME?: string;
  readonly VITE_LEGAL_ADDRESS?: string;
  readonly VITE_LEGAL_EMAIL?: string;
  readonly VITE_LEGAL_PHONE?: string;
}

/** Null when a required detail is missing, e.g. in local development. */
export function legalOwner(env: LegalEnv = import.meta.env): LegalOwner | null {
  const name = env.VITE_LEGAL_NAME?.trim();
  const email = env.VITE_LEGAL_EMAIL?.trim();
  const addressLines = (env.VITE_LEGAL_ADDRESS ?? '')
    .split(';')
    .map((line) => line.trim())
    .filter(Boolean);
  if (!name || !email?.includes('@') || addressLines.length === 0) return null;
  return { name, addressLines, email, phone: env.VITE_LEGAL_PHONE?.trim() || null };
}

export type LegalLanguage = 'de' | 'en';

/** ?lang=de or ?lang=en; otherwise German for German browsers, English for everyone else. */
export function legalLanguage(
  query: unknown,
  browserLanguage: string = navigator.language,
): LegalLanguage {
  if (query === 'de' || query === 'en') return query;
  return browserLanguage.toLowerCase().startsWith('de') ? 'de' : 'en';
}

export function useLegalLanguage() {
  const route = useRoute();
  return computed(() => legalLanguage(route.query['lang']));
}
