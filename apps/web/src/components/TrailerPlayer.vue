<script setup lang="ts">
import type { TrailerDto } from '@ratemix/shared';
import { ref, watch } from 'vue';
import { t } from '@/lib/i18n';

/**
 * Click-to-load trailer. Until the visitor presses play, nothing is requested from YouTube
 * (no player, no thumbnail): the placeholder uses the movie's TMDB backdrop. That keeps the
 * page free of Google requests without consent, as German privacy rules expect.
 */
const props = defineProps<{ trailer: TrailerDto; title: string; backdropUrl: string | null }>();

const playing = ref(false);
// Hidden if TMDB's image server fails, rather than showing a broken-image icon.
const backdropFailed = ref(false);
// A different movie (client-side navigation) starts with the placeholder again.
watch(
  () => props.trailer.embedUrl,
  () => {
    playing.value = false;
    backdropFailed.value = false;
  },
);
</script>

<template>
  <section id="trailer" class="flex scroll-mt-6 flex-col gap-3" aria-labelledby="trailer-heading">
    <h2 id="trailer-heading" class="display-condensed text-2xl">{{ t.movie.trailer }}</h2>
    <div
      class="relative aspect-video w-full max-w-4xl overflow-hidden rounded-md border border-seam bg-display"
      data-testid="trailer"
    >
      <iframe
        v-if="playing"
        :src="trailer.embedUrl"
        :title="`${trailer.name}: ${title}`"
        class="absolute inset-0 size-full"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
        data-testid="trailer-frame"
      />
      <template v-else>
        <img
          v-if="backdropUrl && !backdropFailed"
          :src="backdropUrl"
          alt=""
          class="absolute inset-0 size-full object-cover opacity-60"
          @error="backdropFailed = true"
        />
        <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4">
          <button
            type="button"
            class="flex items-center gap-3 rounded-full bg-vfd py-3 pr-6 pl-4 text-base font-semibold text-display shadow-lg hover:brightness-110 focus-visible:outline-vfd"
            data-testid="trailer-play"
            @click="playing = true"
          >
            <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" />
            </svg>
            {{ t.movie.playTrailer }}
          </button>
          <p class="max-w-md rounded-sm bg-display/80 px-3 py-1.5 text-center text-xs text-vfd">
            {{ t.movie.trailerNote }}
          </p>
        </div>
      </template>
    </div>
    <p class="text-sm text-ink-2">
      {{ trailer.name }} ·
      <a
        :href="trailer.watchUrl"
        target="_blank"
        rel="noopener"
        class="font-semibold text-ink underline underline-offset-4"
        >{{ t.movie.onYoutube }}</a
      >
    </p>
  </section>
</template>
