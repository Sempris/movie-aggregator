<script setup lang="ts">
import type { WatchOfferDto, WatchProvidersDto } from '@ratemix/shared';
import { computed } from 'vue';
import { t } from '@/lib/i18n';

/** Platform logos for streaming, free viewing and rental in Germany (offers via JustWatch). */
const props = defineProps<{ watch: WatchProvidersDto }>();

const groups = computed(() =>
  (
    [
      { key: 'stream', label: t.movie.stream, offers: props.watch.stream },
      { key: 'free', label: t.movie.free, offers: props.watch.free },
      { key: 'rent-or-buy', label: t.movie.rentOrBuy, offers: props.watch.rentOrBuy },
    ] satisfies Array<{ key: string; label: string; offers: WatchOfferDto[] }>
  ).filter((group) => group.offers.length),
);

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
</script>

<template>
  <section class="flex flex-col gap-3" aria-labelledby="watch-heading" data-testid="where-to-watch">
    <h2 id="watch-heading" class="text-sm font-semibold text-ink-2">{{ t.movie.watchTitle }}</h2>

    <div v-for="group in groups" :key="group.key" class="flex flex-col gap-1.5">
      <h3 class="text-xs font-semibold uppercase tracking-wider text-ink-2">{{ group.label }}</h3>
      <ul class="flex flex-wrap gap-2" :data-testid="`watch-${group.key}`">
        <li v-for="offer in group.offers" :key="offer.providerId">
          <a
            :href="offer.url"
            target="_blank"
            rel="noopener"
            :title="offer.name"
            :aria-label="offer.name"
            class="block size-10 overflow-hidden rounded-md ring-1 ring-seam transition hover:ring-2 hover:ring-ink-2"
          >
            <img
              v-if="offer.logoUrl"
              :src="offer.logoUrl"
              alt=""
              width="40"
              height="40"
              loading="lazy"
              class="size-full object-cover"
            />
            <span
              v-else
              class="grid size-full place-items-center bg-strip text-xs font-bold text-ink-2"
              >{{ initials(offer.name) }}</span
            >
          </a>
        </li>
      </ul>
    </div>

    <p v-if="!groups.length" class="text-sm text-ink-2">
      {{ t.movie.noOffers }}
    </p>

    <p class="text-xs text-ink-2">
      {{ t.movie.logosLink }}
      <template v-if="watch.overviewUrl">
        <a
          :href="watch.overviewUrl"
          target="_blank"
          rel="noopener"
          class="underline underline-offset-2"
          >{{ t.movie.allOffers }}</a
        >.
      </template>
      {{ t.movie.dataBy }}

      <a
        href="https://www.justwatch.com/de"
        target="_blank"
        rel="noopener"
        class="underline underline-offset-2"
        >JustWatch</a
      >.
    </p>
  </section>
</template>
