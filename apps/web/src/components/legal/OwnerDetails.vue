<script setup lang="ts">
import type { Language } from '@ratemix/shared';
import type { LegalOwner } from '@/lib/legal';

/** The operator's name and address, their contact details, or both. */
withDefaults(
  defineProps<{
    owner: LegalOwner | null;
    language: Language;
    show?: 'address' | 'contact' | 'both';
  }>(),
  { show: 'both' },
);
</script>

<template>
  <p
    v-if="!owner && show !== 'contact'"
    class="rounded-md border border-alert px-4 py-3 text-alert"
    role="alert"
  >
    {{
      language === 'de'
        ? 'Name und Anschrift des Betreibers sind auf diesem Server noch nicht eingerichtet.'
        : "The operator's name and address aren't set up on this server yet."
    }}
  </p>
  <template v-else-if="owner">
    <address v-if="show !== 'contact'" class="not-italic" data-testid="legal-owner">
      {{ owner.name }}<br />
      <template v-for="line in owner.addressLines" :key="line">{{ line }}<br /></template>
    </address>
    <p v-if="show !== 'address'" data-testid="legal-contact">
      {{ language === 'de' ? 'E-Mail' : 'Email' }}:
      <a :href="`mailto:${owner.email}`">{{ owner.email }}</a>
      <template v-if="owner.phone">
        <br />{{ language === 'de' ? 'Telefon' : 'Phone' }}:
        <a :href="`tel:${owner.phone.replace(/[^+\d]/g, '')}`">{{ owner.phone }}</a>
      </template>
    </p>
  </template>
</template>
