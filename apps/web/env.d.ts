/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API origin when the SPA is not served behind a /trpc proxy, e.g. https://api.example.com */
  readonly VITE_API_URL?: string;
  readonly VITE_SENTRY_DSN?: string;
  /** Google Analytics 4 measurement ID (G-XXXXXXXXXX). Empty disables analytics and the consent banner. */
  readonly VITE_GA_MEASUREMENT_ID?: string;
  /** Buy Me a Coffee page name (buymeacoffee.com/<name>). Empty hides the support buttons. */
  readonly VITE_BUYMEACOFFEE_USERNAME?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
