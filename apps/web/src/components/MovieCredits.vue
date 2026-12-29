<script setup lang="ts">
import { type CreditsDto, type PersonDto, slugify } from '@ratemix/shared';
import { computed, reactive } from 'vue';
import { writingJob } from '@/lib/labels';
import { t } from '@/lib/i18n';

/** Key crew and the top-billed cast, right under a movie's title and description. */
const props = defineProps<{ credits: CreditsDto }>();

interface CrewRow {
  label: string;
  /** The person-page role this credit belongs to. */
  role: string;
  people: Array<PersonDto & { note?: string }>;
}

/** Each name opens that person's movies on RateMix, in the role credited here. */
const personRoute = (person: PersonDto, role: string) => ({
  name: 'person',
  params: { id: person.tmdbId, slug: slugify(person.name) },
  query: { role },
});

const crew = computed<CrewRow[]>(() => {
  const { directors, writers, music, cinematography } = props.credits;

  return [
    {
      label: t.movie.crew.director(directors.length),
      role: 'directing',
      people: directors,
    },
    {
      label: t.movie.crew.writer(writers.length),
      role: 'writing',
      people: writers.map((writer) => ({ ...writer, note: writingJob(writer.job) })),
    },
    { label: t.movie.crew.music, role: 'sound', people: music },
    { label: t.movie.crew.camera, role: 'camera', people: cinematography },
  ].filter((row) => row.people.length > 0);
});

// Photos that fail to load fall back to initials.
const brokenPhotos = reactive(new Set<number>());
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
</script>

<template>
  <section class="flex flex-col gap-5" :aria-label="t.movie.castAndCrew" data-testid="credits">
    <dl
      v-if="crew.length"
      class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-sm"
    >
      <template v-for="row in crew" :key="row.label">
        <dt class="font-semibold text-ink-2">{{ row.label }}</dt>
        <dd>
          <template v-for="(person, index) in row.people" :key="`${person.tmdbId}-${index}`">
            <RouterLink
              :to="personRoute(person, row.role)"
              class="font-semibold underline-offset-4 hover:underline"
              >{{ person.name }}</RouterLink
            ><span v-if="person.note" class="text-ink-2"> ({{ person.note }})</span
            ><span v-if="index < row.people.length - 1">, </span>
          </template>
        </dd>
      </template>
    </dl>

    <div v-if="credits.cast.length" class="flex flex-col gap-3">
      <h2 class="text-sm font-semibold text-ink-2">{{ t.movie.cast }}</h2>
      <ul class="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-5" data-testid="cast">
        <li v-for="member in credits.cast" :key="member.tmdbId">
          <RouterLink
            :to="personRoute(member, 'acting')"
            class="group flex items-center gap-3 rounded-sm"
          >
            <img
              v-if="member.photoUrl && !brokenPhotos.has(member.tmdbId)"
              :src="member.photoUrl"
              alt=""
              loading="lazy"
              class="size-12 shrink-0 rounded-full bg-well object-cover"
              @error="brokenPhotos.add(member.tmdbId)"
            />
            <span
              v-else
              class="grid size-12 shrink-0 place-items-center rounded-full bg-well text-sm font-semibold text-ink-2"
              aria-hidden="true"
              >{{ initials(member.name) }}</span
            >
            <span class="flex min-w-0 flex-col">
              <span
                class="text-sm leading-tight font-semibold group-hover:underline group-hover:underline-offset-4"
                >{{ member.name }}</span
              >
              <span
                v-if="member.character"
                class="truncate text-xs text-ink-2"
                :title="member.character"
              >
                {{ member.character }}
              </span>
            </span>
          </RouterLink>
        </li>
      </ul>
    </div>
  </section>
</template>
