<script setup lang="ts">
import LegalPage from '@/components/legal/LegalPage.vue';
import PrivacyDe from '@/components/legal/PrivacyDe.vue';
import PrivacyEn from '@/components/legal/PrivacyEn.vue';
import { analyticsEnabled, reopenConsent } from '@/lib/analytics';
import { language } from '@/lib/i18n';
import { legalOwner } from '@/lib/legal';
import { buyMeACoffeeUrl } from '@/lib/support';

const owner = legalOwner();
const analytics = analyticsEnabled();
const support = buyMeACoffeeUrl() !== null;
</script>

<template>
  <LegalPage
    :title="language === 'de' ? 'Datenschutzerklärung' : 'Privacy policy'"
    :language="language"
  >
    <component
      :is="language === 'de' ? PrivacyDe : PrivacyEn"
      :owner="owner"
      :analytics="analytics"
      :support="support"
      @cookie-settings="reopenConsent"
    />
  </LegalPage>
</template>
