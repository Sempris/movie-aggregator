<script setup lang="ts">
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from 'reka-ui';
import { computed } from 'vue';
import { usePreferenceSyncStore } from '@/stores/preferenceSync';
import { t } from '@/lib/i18n';

const sync = usePreferenceSyncStore();
const open = computed(() => sync.conflict !== null);
</script>

<template>
  <AlertDialogRoot :open="open">
    <AlertDialogPortal>
      <AlertDialogOverlay class="fixed inset-0 z-40 bg-scrim/40" />
      <AlertDialogContent
        class="fixed top-1/2 left-1/2 z-50 flex w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-md border border-seam bg-panel p-6 shadow-2xl"
      >
        <AlertDialogTitle class="display-condensed text-2xl">{{
          t.conflict.title
        }}</AlertDialogTitle>
        <AlertDialogDescription class="text-sm text-ink-2">
          {{ t.conflict.text }}
        </AlertDialogDescription>
        <div class="flex flex-col gap-2 sm:flex-row-reverse">
          <AlertDialogAction
            class="rounded-sm bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:bg-accent-hover"
            @click="sync.resolveConflict('keep_device')"
          >
            {{ t.conflict.keepBrowser }}
          </AlertDialogAction>
          <AlertDialogCancel
            class="rounded-sm border border-seam px-4 py-2 text-sm font-semibold hover:bg-strip"
            @click="sync.resolveConflict('use_account')"
          >
            {{ t.conflict.useAccount }}
          </AlertDialogCancel>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
