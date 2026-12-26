<script setup lang="ts">
import LegalPage from '@/components/legal/LegalPage.vue';
import OwnerDetails from '@/components/legal/OwnerDetails.vue';
import { legalOwner, useLegalLanguage } from '@/lib/legal';

/** Impressum, required by § 5 of Germany's Digital Services Act (DDG). */
const language = useLegalLanguage();
const owner = legalOwner();
</script>

<template>
  <LegalPage v-if="language === 'de'" title="Impressum" language="de">
    <p>Angaben gemäß § 5 DDG</p>
    <OwnerDetails :owner="owner" language="de" show="address" />
    <h2>Kontakt</h2>
    <OwnerDetails :owner="owner" language="de" show="contact" />
    <h2>Quellen und Marken</h2>
    <p>
      Filmdaten, Bilder und TMDB-Bewertungen stammen von
      <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a>. RateMix nutzt
      die TMDB-API, wird von TMDB aber weder unterstützt noch zertifiziert. Bewertungen von IMDb,
      Rotten Tomatoes und Metacritic sowie Angaben zu Auszeichnungen liefert
      <a href="https://www.omdbapi.com" target="_blank" rel="noopener">OMDb</a>, Trakt-Bewertungen
      liefert <a href="https://trakt.tv" target="_blank" rel="noopener">Trakt</a>. Angaben zu
      Streaming-Angeboten stammen von
      <a href="https://www.justwatch.com/de" target="_blank" rel="noopener">JustWatch</a>.
    </p>
    <p>
      Alle genannten Namen, Marken und Logos gehören ihren jeweiligen Inhabern. RateMix ist mit
      diesen Unternehmen nicht verbunden.
    </p>
  </LegalPage>

  <LegalPage v-else title="Legal notice" language="en">
    <p>Information required by § 5 of the German Digital Services Act (DDG)</p>
    <OwnerDetails :owner="owner" language="en" show="address" />
    <h2>Contact</h2>
    <OwnerDetails :owner="owner" language="en" show="contact" />
    <h2>Sources and trademarks</h2>
    <p>
      Movie details, images and TMDB scores come from
      <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a>. This product
      uses the TMDB API but is not endorsed or certified by TMDB. IMDb, Rotten Tomatoes and
      Metacritic scores and awards are delivered by
      <a href="https://www.omdbapi.com" target="_blank" rel="noopener">OMDb</a>, Trakt scores by
      <a href="https://trakt.tv" target="_blank" rel="noopener">Trakt</a>. Streaming offers come
      from <a href="https://www.justwatch.com/de" target="_blank" rel="noopener">JustWatch</a>.
    </p>
    <p>
      All names, trademarks and logos belong to their respective owners. RateMix is not affiliated
      with these companies.
    </p>
  </LegalPage>
</template>
