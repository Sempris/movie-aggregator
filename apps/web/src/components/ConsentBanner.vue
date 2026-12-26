<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { analyticsConsent, analyticsEnabled, setAnalyticsConsent } from '@/lib/analytics';

const router = useRouter();
const visible = computed(() => analyticsEnabled() && analyticsConsent.value === null);
</script>

<template>
  <section
    v-if="visible"
    aria-labelledby="consent-title"
    class="fixed inset-x-2 bottom-2 z-40 mx-auto flex max-w-3xl flex-col gap-3 rounded-md border border-seam bg-panel p-4 shadow-2xl sm:flex-row sm:items-center sm:gap-6"
    data-testid="consent-banner"
  >
    <div class="flex-1 text-sm">
      <h2 id="consent-title" class="font-semibold">Help improve RateMix?</h2>
      <p class="text-ink-2">
        With your permission we use Google Analytics to see which pages are visited. It sets cookies
        and sends usage data to Google. You can change your choice any time under "Cookie settings"
        at the bottom of the page.
      </p>
      <!-- The banner covers the footer, so its legal links are repeated here. -->
      <p class="mt-1 flex flex-wrap gap-x-4">
        <RouterLink :to="{ name: 'privacy' }" class="underline underline-offset-2"
          >Privacy policy</RouterLink
        >
        <RouterLink :to="{ name: 'legal-notice' }" class="underline underline-offset-2"
          >Legal notice (Impressum)</RouterLink
        >
      </p>
    </div>
    <div class="flex shrink-0 gap-2">
      <button
        type="button"
        class="flex-1 rounded-sm border border-seam px-4 py-2 text-sm font-semibold hover:bg-strip sm:flex-none"
        @click="setAnalyticsConsent('denied', router)"
      >
        Decline
      </button>
      <button
        type="button"
        class="flex-1 rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover sm:flex-none"
        @click="setAnalyticsConsent('granted', router)"
      >
        Accept
      </button>
    </div>
  </section>
</template>
