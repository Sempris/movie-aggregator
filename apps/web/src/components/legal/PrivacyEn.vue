<script setup lang="ts">
import OwnerDetails from '@/components/legal/OwnerDetails.vue';
import type { LegalOwner } from '@/lib/legal';

/** English version of PrivacyDe.vue; change both together. */
defineProps<{ owner: LegalOwner | null; analytics: boolean; support: boolean }>();
defineEmits<{ cookieSettings: [] }>();
</script>

<template>
  <p>
    RateMix gets by with little data. Without an account, you don't have to give any personal
    details. This page explains what data is processed, why and for how long. If the two versions
    differ, the German one applies.
  </p>

  <h2>Who is responsible</h2>
  <OwnerDetails :owner="owner" language="en" />

  <h2>Hosting and server logs</h2>
  <p>
    The website runs on a server operated on our behalf by netcup GmbH, Emmy-Noether-Straße 10,
    76131 Karlsruhe, Germany. When you open a page, your browser sends data that is technically
    necessary: your IP address, the address requested, the time, and details of your browser and
    device. The page can't be delivered without them.
  </p>
  <p>
    Our access logs don't store IP addresses. Only error messages from the web server can contain
    one. We use them solely to fix errors, and older entries are overwritten automatically. The
    legal basis is Art. 6(1)(f) GDPR: our interest in a secure, working website.
  </p>

  <h2>Storage in your browser</h2>
  <p>
    To remember your settings, the site stores your rating mix, your choice of day or night mode,
    your language, your decision about cookies and a note of whether you're signed in, all in your
    browser (local storage). If you sign in, a sign-in cookie is added that expires at most 30 days
    after your last visit. This is necessary for the functions you asked for (§ 25(2) no. 2 TDDDG).
    You can delete this data in your browser at any time.
  </p>

  <h2>Account</h2>
  <p>
    An account is optional and only serves to use your mix on several devices. For it we store your
    email address, your password (only as a hash that can't be reversed), your name if you give one,
    your mix, and the browser identification for each sign-in. The legal basis is Art. 6(1)(b) GDPR.
  </p>
  <p>
    To prevent abuse, we count sign-in attempts per IP address. These counters are deleted after one
    hour at the latest (Art. 6(1)(f) GDPR). We keep your account until you ask us to delete it; a
    short email is enough. The data can remain in backups for up to 14 days.
  </p>

  <h2>Counting visits without cookies</h2>
  <p>
    We count visits with the software Umami on our own server. We set no cookies, store nothing on
    your device and pass no data on to third parties. We record the page opened, the referring page,
    browser, operating system, device type, screen size, language, approximate region and length of
    the visit. Your IP address and browser identification are turned into a code that changes every
    day; the IP address itself is not stored. The legal basis is Art. 6(1)(f) GDPR: our interest in
    understanding which pages are used.
  </p>
  <p>
    We keep the statistics for as long as we need them to compare usage over time. You can object by
    turning on Do Not Track or Global Privacy Control in your browser. You are then not counted.
  </p>

  <template v-if="analytics">
    <h2>Google Analytics, only with your consent</h2>
    <p>
      Only if you agree, we use Google Analytics 4, a service of Google Ireland Limited, Gordon
      House, Barrow Street, Dublin 4, Ireland. Google then sets cookies (<code>_ga</code>,
      <code>_ga_…</code>) that last up to two years, and processes the pages you open, details of
      your browser and device, and your approximate location. According to Google, Google Analytics
      doesn't store IP addresses. Usage data is deleted at Google after 2 months.
    </p>
    <p>
      The legal basis is your consent (Art. 6(1)(a) GDPR, § 25(1) TDDDG). Data can reach Google LLC
      in the USA. Google is certified under the EU-US Data Privacy Framework. See
      <a href="https://policies.google.com/privacy" target="_blank" rel="noopener"
        >Google's privacy policy</a
      >. You can withdraw your consent for the future at any time:
      <button type="button" data-testid="privacy-cookie-settings" @click="$emit('cookieSettings')">
        open cookie settings</button
      >.
    </p>
  </template>

  <h2>Images from TMDB</h2>
  <p>
    Your browser loads movie posters, photos and the logos of streaming services directly from The
    Movie Database (TMDB) in the USA. TMDB receives your IP address and details of your browser. We
    don't pass on any other data about you. The legal basis is Art. 6(1)(f) GDPR: our interest in
    showing movies with pictures. See
    <a href="https://www.themoviedb.org/privacy-policy" target="_blank" rel="noopener"
      >TMDB's privacy policy</a
    >.
  </p>
  <p>
    Ratings, awards and streaming offers are fetched by our server. Their providers learn nothing
    about you.
  </p>

  <h2>Trailers from YouTube</h2>
  <p>
    Trailers only load when you click “Play trailer”. Your browser then connects to YouTube, a
    service of Google Ireland Limited, in its privacy-enhanced mode. Google receives your IP
    address, learns which video you watch and can set cookies. If you're signed in to Google, it can
    link this to your account. The legal basis is the consent you give by clicking (Art. 6(1)(a)
    GDPR, § 25(1) TDDDG).
  </p>

  <h2>Links to other websites</h2>
  <p>
    Logos and links lead to streaming services and other websites<template v-if="support"
      >, including Buy Me a Coffee</template
    >. Data is only sent to them once you click. Their own privacy policies apply.
  </p>

  <h2>Contact by email</h2>
  <p>
    If you write to us, we use your details to answer (Art. 6(1)(f) GDPR). We delete messages once
    the matter is settled, unless the law requires us to keep them.
  </p>

  <h2>Your rights</h2>
  <p>Under the GDPR you have the right to:</p>
  <ul>
    <li>access to your data (Art. 15)</li>
    <li>correction (Art. 16), deletion (Art. 17) and restriction (Art. 18)</li>
    <li>data portability (Art. 20)</li>
    <li>withdraw consent for the future (Art. 7(3))</li>
    <li>complain to a data protection authority, for example where you live (Art. 77)</li>
  </ul>
  <p>
    <strong
      >Right to object (Art. 21): where we process data on the basis of a legitimate interest, you
      can object at any time on grounds relating to your particular situation.</strong
    >
  </p>
  <p>
    An email to the address above is enough. There is no automated decision-making or profiling
    within the meaning of Art. 22 GDPR.
  </p>

  <p class="text-sm text-ink-2">Last updated: December 2026</p>
</template>
