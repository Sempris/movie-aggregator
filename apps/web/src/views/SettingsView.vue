<script setup lang="ts">
import { useTitle } from '@vueuse/core';
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import MixerConsole from '@/components/MixerConsole.vue';
import { useAuthStore } from '@/stores/auth';
import { usePreferenceSyncStore } from '@/stores/preferenceSync';
import { t } from '@/lib/i18n';

useTitle(`${t.header.yourMix} · RateMix`);
const auth = useAuthStore();
const sync = usePreferenceSyncStore();
const router = useRouter();

const syncMessage = computed(() => {
  switch (sync.status) {
    case 'saving':
      return t.settings.saving;
    case 'saved':
      return t.settings.saved;
    case 'error':
      return t.settings.saveFailed;
    default:
      return t.settings.savedHere;
  }
});

async function signOut() {
  await auth.logout();
  await router.push({ name: 'home' });
}
</script>

<template>
  <div class="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-8 sm:px-6">
    <section class="flex flex-col gap-4" aria-labelledby="mix-heading">
      <div class="flex max-w-3xl flex-col gap-2">
        <h1 id="mix-heading" class="display-condensed text-4xl leading-none">
          {{ t.header.yourMix }}
        </h1>
        <p class="max-w-[62ch] text-ink-2">
          {{ t.settings.mixText }}
        </p>
      </div>
      <MixerConsole />
    </section>

    <section class="flex max-w-xl flex-col gap-3" aria-labelledby="account-heading">
      <h2 id="account-heading" class="display-condensed text-2xl">{{ t.header.account }}</h2>
      <template v-if="auth.isAuthenticated && auth.user">
        <p>
          {{ t.settings.signedInAs }}

          <span class="font-semibold">{{
            auth.user.email ?? auth.user.displayName ?? t.settings.yourAccount
          }}</span>
        </p>
        <p
          class="text-sm"
          :class="sync.status === 'error' ? 'text-alert' : 'text-ink-2'"
          role="status"
        >
          {{ syncMessage }}
          <button
            v-if="sync.status === 'error'"
            type="button"
            class="ml-2 font-semibold underline underline-offset-4"
            @click="sync.retry()"
          >
            {{ t.common.tryAgain }}
          </button>
        </p>
        <button
          type="button"
          class="self-start rounded-sm border border-seam px-4 py-2 text-sm font-semibold hover:bg-strip"
          @click="signOut"
        >
          {{ t.settings.signOut }}
        </button>
      </template>
      <template v-else>
        <p class="text-ink-2">
          {{ t.settings.guest }}
        </p>
        <RouterLink
          :to="{ name: 'signin', query: { redirect: '/settings' } }"
          class="self-start rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover"
        >
          {{ t.header.signIn }}
        </RouterLink>
      </template>
    </section>
  </div>
</template>
