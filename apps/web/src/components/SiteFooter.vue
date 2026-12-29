<script setup lang="ts">
import BuyMeACoffeeButton from '@/components/BuyMeACoffeeButton.vue';
import { analyticsEnabled, reopenConsent } from '@/lib/analytics';
import { buyMeACoffeeUrl } from '@/lib/support';
import { t } from '@/lib/i18n';

const hasSupportLink = buyMeACoffeeUrl() !== null;
</script>

<template>
  <footer class="mt-16 border-t border-seam">
    <div class="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-xs text-ink-2 sm:px-6">
      <div
        v-if="hasSupportLink"
        class="mb-4 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4"
      >
        <p class="text-sm text-ink">
          {{ t.footer.coffee }}
        </p>
        <BuyMeACoffeeButton />
      </div>
      <p>
        {{ t.footer.tmdbBefore
        }}<a
          class="underline underline-offset-2"
          href="https://www.themoviedb.org"
          rel="noopener"
          target="_blank"
          >TMDB</a
        >{{ t.footer.tmdbAfter }}
      </p>
      <p>
        {{ t.footer.omdbBefore
        }}<a
          class="underline underline-offset-2"
          href="https://www.omdbapi.com"
          rel="noopener"
          target="_blank"
          >OMDb</a
        >{{ t.footer.traktBefore
        }}<a
          class="underline underline-offset-2"
          href="https://trakt.tv"
          rel="noopener"
          target="_blank"
          >Trakt</a
        >{{ t.footer.traktAfter }}
      </p>
      <nav
        :aria-label="t.footer.legal"
        class="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink"
      >
        <RouterLink :to="{ name: 'legal-notice' }" class="underline underline-offset-4">{{
          t.footer.legalNotice
        }}</RouterLink>
        <RouterLink :to="{ name: 'privacy' }" class="underline underline-offset-4">{{
          t.footer.privacy
        }}</RouterLink>
        <button
          v-if="analyticsEnabled()"
          type="button"
          class="underline underline-offset-4"
          @click="reopenConsent"
        >
          {{ t.footer.cookies }}
        </button>
      </nav>
    </div>
  </footer>
</template>
