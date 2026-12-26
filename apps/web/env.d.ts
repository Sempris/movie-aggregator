/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API origin when the SPA is not served behind a /trpc proxy, e.g. https://api.example.com */
  readonly VITE_API_URL?: string;
  readonly VITE_SENTRY_DSN?: string;
  /** Google Analytics 4 measurement ID (G-XXXXXXXXXX). Empty disables analytics and the consent banner. */
  readonly VITE_GA_MEASUREMENT_ID?: string;
  /** Buy Me a Coffee page name (buymeacoffee.com/<name>). Empty hides the support buttons. */
  readonly VITE_BUYMEACOFFEE_USERNAME?: string;
  /** Umami website ID (a UUID) for the cookie-free visitor statistics. Empty turns them off. */
  readonly VITE_UMAMI_WEBSITE_ID?: string;
  /** Who runs the site, for the legal notice and privacy policy (docs/legal-pages.md). */
  readonly VITE_LEGAL_NAME?: string;
  /** Postal address, lines separated by semicolons: "Street 1; 12345 City; Germany". */
  readonly VITE_LEGAL_ADDRESS?: string;
  readonly VITE_LEGAL_EMAIL?: string;
  /** Optional second contact, shown as a phone number. */
  readonly VITE_LEGAL_PHONE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
