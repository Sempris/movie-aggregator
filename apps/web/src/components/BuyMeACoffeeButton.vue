<script setup lang="ts">
import CoffeeIcon from '@/components/CoffeeIcon.vue';
import { buyMeACoffeeUrl } from '@/lib/support';
import { t } from '@/lib/i18n';

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });

const href = buyMeACoffeeUrl();
</script>

<template>
  <a
    v-if="href"
    :href="href"
    target="_blank"
    rel="noopener"
    data-testid="buy-me-a-coffee"
    class="inline-flex h-10 items-center gap-2 rounded-sm bg-[#ffdd00] px-3 text-sm font-semibold text-[#0d0c22] hover:bg-[#f5d400] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
  >
    <CoffeeIcon class="size-5" />
    <span>{{ compact ? t.header.support : t.header.buyCoffee }}</span>
    <span class="sr-only">{{ t.header.opensNewTab }}</span>
  </a>
</template>
