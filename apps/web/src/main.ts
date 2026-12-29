import '@fontsource-variable/archivo/wdth.css';
import './styles/main.css';
import * as Sentry from '@sentry/vue';
import { createPinia } from 'pinia';
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate';
import { createApp } from 'vue';
import App from './App.vue';
import { initAnalytics } from './lib/analytics';
import { initTheme } from './lib/theme';
import { initVisitStats } from './lib/visitStats';
import { router } from './router';
import { initLanguage } from './lib/i18n';

initTheme();
initLanguage(router);

const app = createApp(App);
const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({ app, dsn: import.meta.env.VITE_SENTRY_DSN, tracesSampleRate: 0 });
}

app.use(pinia);
app.use(router);
initAnalytics(router);
initVisitStats(router);
app.mount('#app');
