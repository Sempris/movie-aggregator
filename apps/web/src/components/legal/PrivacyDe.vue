<script setup lang="ts">
import OwnerDetails from '@/components/legal/OwnerDetails.vue';
import type { LegalOwner } from '@/lib/legal';

/**
 * What RateMix really does with personal data. Keep it in step with the code (and with
 * PrivacyEn.vue) whenever something new is stored, logged or loaded from another company.
 */
defineProps<{ owner: LegalOwner | null; analytics: boolean; support: boolean }>();
defineEmits<{ cookieSettings: [] }>();
</script>

<template>
  <p>
    RateMix kommt mit wenigen Daten aus. Ohne Konto musst du keine persönlichen Angaben machen. Hier
    steht, welche Daten anfallen, wofür und wie lange.
  </p>

  <h2>Verantwortlich</h2>
  <OwnerDetails :owner="owner" language="de" />

  <h2>Hosting und Server-Protokolle</h2>
  <p>
    Die Website läuft auf einem Server der netcup GmbH, Emmy-Noether-Straße 10, 76131 Karlsruhe, die
    ihn in unserem Auftrag betreibt. Beim Aufruf überträgt dein Browser technisch notwendige Daten:
    IP-Adresse, aufgerufene Adresse, Zeitpunkt sowie Angaben zu Browser und Gerät. Ohne sie kann die
    Seite nicht ausgeliefert werden.
  </p>
  <p>
    In unseren Zugriffsprotokollen speichern wir keine IP-Adressen. Nur Fehlermeldungen des
    Webservers können eine IP-Adresse enthalten. Wir nutzen sie ausschließlich, um Fehler zu
    beheben; ältere Einträge werden automatisch überschrieben. Rechtsgrundlage ist Art. 6 Abs. 1
    lit. f DSGVO: unser Interesse an einer sicheren, funktionierenden Website.
  </p>

  <h2>Speicher in deinem Browser</h2>
  <p>
    Damit die Seite sich deine Einstellungen merkt, speichert sie im Browser (Local Storage) deine
    Bewertungsmischung („Dein Mix“), den gewählten Tag- oder Nachtmodus, deine Sprache, deine
    Entscheidung zu Cookies und einen Hinweis, ob du angemeldet bist. Bist du angemeldet, kommt ein
    Anmelde-Cookie hinzu, das höchstens 30 Tage nach dem letzten Besuch abläuft. Das ist für die von
    dir gewünschten Funktionen nötig (§ 25 Abs. 2 Nr. 2 TDDDG). Du kannst diese Daten jederzeit in
    deinem Browser löschen.
  </p>

  <h2>Konto</h2>
  <p>
    Ein Konto ist freiwillig und dient nur dazu, deine Mischung auf mehreren Geräten zu nutzen.
    Dafür speichern wir E-Mail-Adresse, Passwort (nur als nicht umkehrbaren Hashwert), Namen, falls
    angegeben, deine Mischung und je Anmeldung die Browserkennung. Rechtsgrundlage ist Art. 6 Abs. 1
    lit. b DSGVO.
  </p>
  <p>
    Zum Schutz vor Missbrauch zählen wir Anmeldeversuche je IP-Adresse. Diese Zähler werden nach
    spätestens einer Stunde gelöscht (Art. 6 Abs. 1 lit. f DSGVO). Dein Konto speichern wir, bis du
    seine Löschung verlangst; eine kurze E-Mail genügt. In Sicherungskopien können die Daten noch
    bis zu 14 Tage enthalten sein.
  </p>

  <h2>Besucherzählung ohne Cookies</h2>
  <p>
    Wir zählen Besuche mit der Software Umami auf unserem eigenen Server. Dabei setzen wir keine
    Cookies, speichern nichts auf deinem Gerät und geben keine Daten an Dritte weiter. Erfasst
    werden die aufgerufene Seite, die verweisende Seite, Browser, Betriebssystem, Gerätetyp,
    Bildschirmgröße, Sprache, ungefähre Region und Besuchsdauer. Aus IP-Adresse und Browserkennung
    entsteht ein Code, der sich täglich ändert; die IP-Adresse selbst wird nicht gespeichert.
    Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO: unser Interesse zu verstehen, welche Seiten
    genutzt werden.
  </p>
  <p>
    Die Statistik bewahren wir auf, solange wir sie zum Vergleich der Nutzung brauchen. Du kannst
    widersprechen, indem du in deinem Browser „Do Not Track“ oder „Global Privacy Control“
    einschaltest. Dann wirst du nicht gezählt.
  </p>

  <template v-if="analytics">
    <h2>Google Analytics, nur mit Einwilligung</h2>
    <p>
      Nur wenn du zustimmst, nutzen wir Google Analytics 4 der Google Ireland Limited, Gordon House,
      Barrow Street, Dublin 4, Irland. Google setzt dann Cookies (<code>_ga</code>,
      <code>_ga_…</code>) mit einer Laufzeit von bis zu zwei Jahren und verarbeitet aufgerufene
      Seiten, Angaben zu Browser und Gerät und den ungefähren Standort. Google Analytics speichert
      nach Angaben von Google keine IP-Adressen. Nutzungsdaten werden bei Google nach 2 Monaten
      gelöscht.
    </p>
    <p>
      Rechtsgrundlage ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Daten
      können an die Google LLC in den USA gelangen. Google ist nach dem EU-US Data Privacy Framework
      zertifiziert. Mehr dazu in der
      <a href="https://policies.google.com/privacy?hl=de" target="_blank" rel="noopener"
        >Datenschutzerklärung von Google</a
      >. Du kannst deine Einwilligung jederzeit für die Zukunft widerrufen:
      <button type="button" data-testid="privacy-cookie-settings" @click="$emit('cookieSettings')">
        Cookie-Einstellungen öffnen</button
      >.
    </p>
  </template>

  <h2>Bilder von TMDB</h2>
  <p>
    Filmplakate, Fotos und die Logos der Streamingdienste lädt dein Browser direkt von The Movie
    Database (TMDB) in den USA. Dabei erhält TMDB deine IP-Adresse und Angaben zu deinem Browser.
    Wir übermitteln keine weiteren Daten über dich. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO:
    unser Interesse, Filme mit Bildern zu zeigen. Mehr dazu in der
    <a href="https://www.themoviedb.org/privacy-policy" target="_blank" rel="noopener"
      >Datenschutzerklärung von TMDB</a
    >.
  </p>
  <p>
    Bewertungen, Auszeichnungen und Streaming-Angebote ruft unser Server ab. Die Anbieter erfahren
    dabei nichts über dich.
  </p>

  <h2>Trailer von YouTube</h2>
  <p>
    Trailer laden erst, wenn du auf „Trailer abspielen“ klickst. Dann verbindet sich dein Browser im
    erweiterten Datenschutzmodus mit YouTube, einem Dienst der Google Ireland Limited. Google erhält
    deine IP-Adresse und erfährt, welches Video du ansiehst, und kann Cookies setzen. Bist du bei
    Google angemeldet, kann Google das deinem Konto zuordnen. Rechtsgrundlage ist deine Einwilligung
    durch den Klick (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG).
  </p>

  <h2>Links zu anderen Websites</h2>
  <p>
    Logos und Links führen zu Streamingdiensten und anderen Websites<template v-if="support"
      >, auch zu Buy Me a Coffee</template
    >. Erst wenn du sie anklickst, werden Daten an diese Anbieter übertragen. Es gelten deren
    Datenschutzhinweise.
  </p>

  <h2>Kontakt per E-Mail</h2>
  <p>
    Schreibst du uns, nutzen wir deine Angaben, um zu antworten (Art. 6 Abs. 1 lit. f DSGVO). Wir
    löschen die Nachrichten, wenn das Anliegen erledigt ist und keine gesetzlichen Pflichten
    entgegenstehen.
  </p>

  <h2>Deine Rechte</h2>
  <p>Du hast nach der DSGVO das Recht auf:</p>
  <ul>
    <li>Auskunft über deine Daten (Art. 15)</li>
    <li>Berichtigung (Art. 16), Löschung (Art. 17) und Einschränkung (Art. 18)</li>
    <li>Datenübertragbarkeit (Art. 20)</li>
    <li>Widerruf einer Einwilligung mit Wirkung für die Zukunft (Art. 7 Abs. 3)</li>
    <li>Beschwerde bei einer Datenschutz-Aufsichtsbehörde, etwa an deinem Wohnort (Art. 77)</li>
  </ul>
  <p>
    <strong
      >Widerspruchsrecht (Art. 21): Verarbeiten wir Daten aufgrund eines berechtigten Interesses,
      kannst du dem aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit
      widersprechen.</strong
    >
  </p>
  <p>
    Eine E-Mail an die oben genannte Adresse genügt. Automatisierte Entscheidungen oder Profiling im
    Sinne von Art. 22 DSGVO gibt es nicht.
  </p>

  <p class="text-sm text-ink-2">Stand: Dezember 2026</p>
</template>
