<script setup lang="ts">
import type { FskRating } from '@ratemix/shared';
import { computed } from 'vue';
import { t } from '@/lib/i18n';

/** The German age rating in its familiar colors: white, yellow, green, blue, red. */
const props = defineProps<{ fsk: FskRating }>();

const COLORS: Record<FskRating, string> = {
  '0': '#ffffff',
  '6': '#ffde00',
  '12': '#00a651',
  '16': '#00aeef',
  '18': '#ed1c24',
};

const description = computed(() =>
  props.fsk === '0' ? t.movie.fskNone : t.movie.fskFrom(props.fsk),
);
</script>

<template>
  <div class="flex items-center gap-3" data-testid="fsk">
    <span
      class="grid size-11 shrink-0 place-items-center rounded-md border border-black/25 font-bold leading-none text-black"
      :style="{ backgroundColor: COLORS[fsk] }"
      role="img"
      :aria-label="`FSK ${fsk}`"
    >
      <span class="flex flex-col items-center">
        <span class="text-[0.55rem] tracking-wider">FSK</span>
        <span class="text-lg">{{ fsk }}</span>
      </span>
    </span>
    <span class="flex flex-col text-sm leading-tight">
      <span class="font-semibold">{{ description }}</span>
      <span class="text-xs text-ink-2">{{ t.movie.fskLabel }}</span>
    </span>
  </div>
</template>
