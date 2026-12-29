<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { t } from '@/lib/i18n';

const auth = useAuthStore();
const router = useRouter();
const failed = ref(false);

onMounted(async () => {
  await auth.bootstrap({ force: true });
  if (auth.isAuthenticated) await router.replace({ name: 'settings' });
  else failed.value = true;
});
</script>

<template>
  <div class="mx-auto flex max-w-md flex-col gap-3 px-4 py-16">
    <template v-if="failed">
      <h1 class="display-condensed text-3xl">{{ t.signin.unfinished }}</h1>
      <p class="text-ink-2">
        {{ t.signin.unfinishedText }}
      </p>
      <RouterLink :to="{ name: 'signin' }" class="font-semibold underline underline-offset-4">{{
        t.signin.backToSignIn
      }}</RouterLink>
    </template>
    <p v-else role="status" class="text-ink-2">{{ t.signin.signingIn }}</p>
  </div>
</template>
