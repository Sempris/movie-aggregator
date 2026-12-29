<script setup lang="ts">
import { t } from '@/lib/i18n';
</script>

<template>
  <div class="mx-auto flex max-w-xl flex-col gap-3 px-4 py-16">
    <h1 class="display-condensed text-3xl">{{ t.notFound.title }}</h1>
    <p class="text-ink-2">
      {{ t.notFound.text }}
    </p>
    <RouterLink :to="{ name: 'home' }" class="font-semibold underline underline-offset-4">{{
      t.common.goHome
    }}</RouterLink>
  </div>
</template>
