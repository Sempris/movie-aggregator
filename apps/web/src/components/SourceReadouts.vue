<script setup lang="ts">
import type { MovieDetailDto } from '@ratemix/shared';
import { computed } from 'vue';
import { channelColor, formatRaw, formatVotes, relativeTime } from '@/lib/format';
import { useSourcePreferencesStore } from '@/stores/sourcePreferences';
import { useSourcesStore } from '@/stores/sources';
import { t } from '@/lib/i18n';

const props = defineProps<{ movie: MovieDetailDto }>();
const sources = useSourcesStore();
const preferences = useSourcePreferencesStore();

const rows = computed(() =>
  sources.sources.map((source) => {
    const rating = props.movie.ratings.find((entry) => entry.sourceId === source.id) ?? null;
    const provider = props.movie.providers.find((entry) => entry.provider === source.provider);
    let note: string | null = null;
    if (!rating) {
      if (provider?.status === 'queued') note = t.sources.fetching;
      else note = provider?.message ?? t.sources.noScore;
    }
    return {
      source,
      rating,
      note,
      enabled: preferences.resolved[source.id]?.enabled ?? false,
      updated: rating ? relativeTime(rating.fetchedAt) : null,
    };
  }),
);
</script>

<template>
  <section class="flex flex-col gap-3" aria-labelledby="source-details-heading">
    <h2 id="source-details-heading" class="display-condensed text-2xl">
      {{ t.sources.title }}
    </h2>
    <p class="max-w-prose text-sm text-ink-2">
      {{ t.sources.text }}
    </p>
    <div class="overflow-x-auto rounded-md border border-seam bg-strip">
      <table class="w-full min-w-[22rem] text-left text-sm">
        <thead class="text-xs text-ink-2">
          <tr class="border-b border-seam">
            <th scope="col" class="px-4 py-2 font-medium">{{ t.sources.source }}</th>
            <th scope="col" class="px-4 py-2 font-medium">{{ t.sources.theirScore }}</th>
            <th scope="col" class="px-4 py-2 font-medium">{{ t.sources.scale }}</th>
            <th scope="col" class="px-4 py-2 font-medium">{{ t.sources.details }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-seam">
          <tr v-for="row in rows" :key="row.source.id" :class="row.enabled ? '' : 'text-ink-2'">
            <th scope="row" class="px-4 py-3 font-semibold">
              <span class="flex items-center gap-2">
                <span
                  class="size-2 rounded-full"
                  :style="{ backgroundColor: channelColor(row.source.id) }"
                />
                <span>
                  {{ row.source.displayName }}
                  <span v-if="row.source.deliveredVia" class="block text-xs font-normal text-ink-2">
                    {{ t.sources.deliveredBy(row.source.deliveredVia) }}
                  </span>
                </span>
              </span>
            </th>
            <td class="numerals px-4 py-3 text-lg">
              {{ row.rating ? formatRaw(row.rating.rawDisplay) : '–' }}
            </td>
            <td class="px-4 py-3">
              <span v-if="row.rating" class="flex items-center gap-2">
                <span class="numerals w-8 text-lg">{{
                  Math.round(row.rating.normalizedValue)
                }}</span>
                <span
                  class="relative hidden h-1 w-24 overflow-hidden rounded-full bg-well sm:block"
                  aria-hidden="true"
                >
                  <span
                    class="absolute inset-y-0 left-0"
                    :style="{
                      width: `${row.rating.normalizedValue}%`,
                      backgroundColor: channelColor(row.source.id),
                    }"
                  />
                </span>
              </span>
              <span v-else>–</span>
            </td>
            <td class="px-4 py-3 text-ink-2">
              <template v-if="row.rating">
                {{
                  [
                    formatVotes(row.rating.voteCount),
                    row.updated ? t.sources.updated(row.updated) : null,
                  ]
                    .filter(Boolean)
                    .join(', ')
                }}
              </template>
              <template v-else>{{ row.note }}</template>
              <span v-if="!row.enabled" class="block text-xs">{{ t.sources.offInMix }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
