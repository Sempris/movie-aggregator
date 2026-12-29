<script setup lang="ts">
import { onMounted } from 'vue';
import AppHeader from '@/components/AppHeader.vue';
import ConsentBanner from '@/components/ConsentBanner.vue';
import MixerDrawer from '@/components/MixerDrawer.vue';
import PreferenceConflictDialog from '@/components/PreferenceConflictDialog.vue';
import SiteFooter from '@/components/SiteFooter.vue';
import { useAuthStore } from '@/stores/auth';
import { usePreferenceSyncStore } from '@/stores/preferenceSync';
import { useSourcesStore } from '@/stores/sources';
import { t } from '@/lib/i18n';

const sources = useSourcesStore();
const auth = useAuthStore();
const sync = usePreferenceSyncStore();

sync.start();
onMounted(() => {
  void sources.load();
  void auth.bootstrap();
});
</script>

<template>
  <a
    href="#main"
    class="sr-only z-50 rounded-sm bg-accent px-3 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
  >
    {{ t.common.skipToContent }}
  </a>
  <div class="flex min-h-dvh flex-col">
    <AppHeader />
    <main id="main" class="flex-1">
      <RouterView />
    </main>
    <SiteFooter />
  </div>
  <MixerDrawer />
  <PreferenceConflictDialog />
  <ConsentBanner />
</template>
