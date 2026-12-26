<script setup lang="ts">
import BuyMeACoffeeButton from '@/components/BuyMeACoffeeButton.vue';
import { analyticsEnabled, reopenConsent } from '@/lib/analytics';
import { buyMeACoffeeUrl } from '@/lib/support';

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
          RateMix is free to use. If you find it useful, a coffee helps keep the server running.
        </p>
        <BuyMeACoffeeButton />
      </div>
      <p>
        Movie data and TMDB scores come from
        <a
          class="underline underline-offset-2"
          href="https://www.themoviedb.org"
          rel="noopener"
          target="_blank"
          >TMDB</a
        >. This product uses the TMDB API but is not endorsed or certified by TMDB.
      </p>
      <p>
        IMDb, Rotten Tomatoes and Metacritic scores are delivered by
        <a
          class="underline underline-offset-2"
          href="https://www.omdbapi.com"
          rel="noopener"
          target="_blank"
          >OMDb</a
        >, not by those sites directly. Trakt scores come from the
        <a
          class="underline underline-offset-2"
          href="https://trakt.tv"
          rel="noopener"
          target="_blank"
          >Trakt</a
        >
        API.
      </p>
      <nav aria-label="Legal" class="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink">
        <RouterLink :to="{ name: 'legal-notice' }" class="underline underline-offset-4"
          >Legal notice (Impressum)</RouterLink
        >
        <RouterLink :to="{ name: 'privacy' }" class="underline underline-offset-4"
          >Privacy policy (Datenschutz)</RouterLink
        >
        <button
          v-if="analyticsEnabled()"
          type="button"
          class="underline underline-offset-4"
          @click="reopenConsent"
        >
          Cookie settings
        </button>
      </nav>
    </div>
  </footer>
</template>
