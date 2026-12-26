<script setup lang="ts">
import type { AwardsDto } from '@ratemix/shared';
import { computed } from 'vue';

/** IMDb's awards summary: the headline award (Oscars first), then all wins and nominations. */
const props = defineProps<{ awards: AwardsDto }>();

const plural = (n: number, word: string) =>
  `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;

const totals = computed(() =>
  [
    props.awards.wins !== null ? plural(props.awards.wins, 'win') : null,
    props.awards.nominations !== null ? plural(props.awards.nominations, 'nomination') : null,
  ].filter((part): part is string => Boolean(part)),
);
const parsed = computed(() => Boolean(props.awards.headline) || totals.value.length > 0);
</script>

<template>
  <section class="flex flex-col gap-2" aria-labelledby="awards-heading" data-testid="awards">
    <h2 id="awards-heading" class="text-sm font-semibold text-ink-2">Awards</h2>
    <div class="flex items-start gap-3">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        class="mt-0.5 size-5 shrink-0"
        :class="awards.headlineWon ? 'text-accent' : 'text-ink-2'"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
        <path d="M17 6h3v1a4 4 0 0 1-3.5 4M7 6H4v1a4 4 0 0 0 3.5 4" />
      </svg>
      <p v-if="parsed" class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span v-if="awards.headline" class="font-semibold" data-testid="awards-headline">{{
          awards.headline
        }}</span>
        <span v-if="totals.length" class="text-sm text-ink-2" data-testid="awards-totals">
          {{ totals.join(' · ') }}{{ awards.headline ? ' in total' : '' }}
        </span>
      </p>
      <p v-else class="text-sm">{{ awards.text }}</p>
    </div>
  </section>
</template>
