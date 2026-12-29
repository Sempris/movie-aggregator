<script setup lang="ts">
import { nextTick, useId, watch } from 'vue';
import { useScrollArrows } from '@/composables/useScrollArrows';
import type { BrowseItem } from '@/lib/browse';
import { t } from '@/lib/i18n';

/** One header row of browse links (genres or decades) that scrolls sideways with arrows. */
const props = defineProps<{ label: string; items: BrowseItem[] }>();

const listId = useId();
const { track, leftButton, rightButton, canScrollLeft, canScrollRight, update, scrollPage } =
  useScrollArrows();

const arrowClass =
  'pointer-events-auto flex size-8 items-center justify-center rounded-full border border-seam bg-strip text-ink shadow-md hover:bg-panel';
// The row fades into the header under each arrow, so half-hidden links don't peek out from behind.
const fadeClass = 'pointer-events-none absolute inset-y-0 z-10 flex w-16 items-center';

// Bring the current genre or decade into view, e.g. after following a link to the 1980s.
watch(
  () => props.items.findIndex((item) => item.active),
  async (index) => {
    await nextTick();
    const el = track.value;
    const link = index >= 0 ? (el?.children[index] as HTMLElement | undefined) : undefined;
    if (
      el &&
      link &&
      (link.offsetLeft < el.scrollLeft ||
        link.offsetLeft + link.offsetWidth > el.scrollLeft + el.clientWidth)
    ) {
      el.scrollLeft = link.offsetLeft - (el.clientWidth - link.offsetWidth) / 2;
    }
    void update();
  },
  { immediate: true, flush: 'post' },
);
</script>

<template>
  <div class="flex items-center gap-3">
    <span class="w-16 shrink-0 text-xs font-semibold tracking-wide text-ink-2 uppercase">
      {{ label }}
    </span>
    <div class="relative min-w-0 flex-1">
      <ul
        :id="listId"
        ref="track"
        :aria-label="label"
        class="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        @scroll.passive="update"
      >
        <li v-for="item in items" :key="item.key" class="shrink-0">
          <!-- "relative" keeps the hidden text inside the scrolling row, not beside the page. -->
          <RouterLink
            :to="item.to"
            :aria-current="item.removes ? 'true' : item.active ? 'page' : undefined"
            class="relative inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold whitespace-nowrap"
            :class="
              item.active
                ? 'border-accent bg-accent text-on-accent'
                : 'border-seam bg-strip text-ink hover:border-ink-2'
            "
          >
            {{ item.label }}
            <template v-if="item.removes">
              <span class="sr-only">{{ t.browse.removeFilter }}</span>
              <svg viewBox="0 0 24 24" class="size-3.5" aria-hidden="true">
                <path
                  d="M6 6l12 12M18 6 6 18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                  stroke-linecap="round"
                />
              </svg>
            </template>
          </RouterLink>
        </li>
      </ul>
      <div
        v-if="canScrollLeft"
        :class="[
          fadeClass,
          'left-0 justify-start bg-linear-to-r from-panel from-50% to-transparent',
        ]"
      >
        <button
          ref="leftButton"
          type="button"
          :class="arrowClass"
          :aria-controls="listId"
          :aria-label="t.header.scrollLeft(t.header.rowName(label))"
          @click="scrollPage(-1)"
        >
          <svg viewBox="0 0 24 24" class="size-4" aria-hidden="true">
            <path
              d="m15 18-6-6 6-6"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
      <div
        v-if="canScrollRight"
        :class="[
          fadeClass,
          'right-0 justify-end bg-linear-to-l from-panel from-50% to-transparent',
        ]"
      >
        <button
          ref="rightButton"
          type="button"
          :class="arrowClass"
          :aria-controls="listId"
          :aria-label="t.header.scrollRight(t.header.rowName(label))"
          @click="scrollPage(1)"
        >
          <svg viewBox="0 0 24 24" class="size-4" aria-hidden="true">
            <path
              d="m9 18 6-6-6-6"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>
