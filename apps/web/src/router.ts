import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    {
      path: '/movie/:tmdbId(\\d+)',
      name: 'movie',
      component: () => import('./views/MovieView.vue'),
      props: (route) => ({ tmdbId: Number(route.params['tmdbId']) }),
    },
    {
      // /genres/horror, or together with a decade: /genres/horror/1980s
      path: '/genres/:slug/:decade(\\d{4}s)?',
      name: 'genre',
      component: () => import('./views/BrowseView.vue'),
      props: (route) => ({
        genre: String(route.params['slug']),
        decade: route.params['decade']
          ? Number(String(route.params['decade']).slice(0, 4))
          : undefined,
      }),
    },
    {
      // /decades/1980s
      path: '/decades/:decade(\\d{4}s)',
      name: 'decade',
      component: () => import('./views/BrowseView.vue'),
      props: (route) => ({ decade: Number(String(route.params['decade']).slice(0, 4)) }),
    },
    {
      // /themes/9715/superhero; the name part is only for readable links.
      path: '/themes/:id(\\d+)/:slug?',
      name: 'theme',
      component: () => import('./views/BrowseView.vue'),
      props: (route) => ({ keyword: Number(route.params['id']) }),
    },
    {
      // /people/287/brad-pitt
      path: '/people/:id(\\d+)/:slug?',
      name: 'person',
      component: () => import('./views/BrowseView.vue'),
      props: (route) => ({ person: Number(route.params['id']) }),
    },
    { path: '/guide', name: 'guide', component: () => import('./views/GuideView.vue') },
    {
      path: '/impressum',
      alias: '/legal-notice',
      name: 'legal-notice',
      component: () => import('./views/LegalNoticeView.vue'),
    },
    {
      path: '/privacy',
      alias: '/datenschutz',
      name: 'privacy',
      component: () => import('./views/PrivacyView.vue'),
    },
    { path: '/settings', name: 'settings', component: () => import('./views/SettingsView.vue') },
    { path: '/signin', name: 'signin', component: () => import('./views/SignInView.vue') },
    {
      path: '/auth/callback',
      name: 'auth-callback',
      component: () => import('./views/AuthCallbackView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('./views/NotFoundView.vue'),
    },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    // Typing in search only changes the query string; keep the scroll position.
    if (to.name === from.name && to.path === from.path) return false;
    return { top: 0 };
  },
});
