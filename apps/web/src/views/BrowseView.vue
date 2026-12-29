<script setup lang="ts">
import {
  type BrowseSort,
  decadeLabel,
  findGenre,
  isDecade,
  isPersonRoleFilter,
} from '@ratemix/shared';
import { useTitle } from '@vueuse/core';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MovieCard from '@/components/MovieCard.vue';
import { type DiscoverFilter, useDiscover } from '@/composables/useDiscover';
import { browseLink } from '@/lib/browse';
import { departmentName, genreName, roleName } from '@/lib/labels';
import { t } from '@/lib/i18n';

/**
 * A list of movies in one genre (/genres/horror), decade (/decades/1980s) or both
 * (/genres/horror/1980s), with one theme (/themes/9715/superhero) or one person
 * (/people/287/brad-pitt).
 */
const props = defineProps<{ genre?: string; decade?: number; keyword?: number; person?: number }>();
const route = useRoute();
const router = useRouter();

const genre = computed(() => (props.genre ? findGenre(props.genre) : null));
const validDecade = computed(() =>
  props.decade !== undefined && isDecade(props.decade) ? props.decade : null,
);
const sort = computed<BrowseSort>(() => (route.query['sort'] === 'popular' ? 'popular' : 'top'));
// An unknown ?role= is ignored: the page then shows their main department.
const requestedRole = computed(() =>
  isPersonRoleFilter(route.query['role']) ? route.query['role'] : undefined,
);

const filter = computed<DiscoverFilter | null>(() => {
  // One bad part of the link makes the whole list unknown, rather than showing a wider one.
  if (props.genre !== undefined && !genre.value) return null;
  if (props.decade !== undefined && validDecade.value === null) return null;
  if (genre.value) {
    return validDecade.value === null
      ? { genre: genre.value.slug, sort: sort.value }
      : { genre: genre.value.slug, decade: validDecade.value, sort: sort.value };
  }
  if (validDecade.value !== null) return { decade: validDecade.value, sort: sort.value };
  if (props.keyword) return { keyword: props.keyword, sort: sort.value };
  if (props.person) {
    return requestedRole.value
      ? { person: props.person, role: requestedRole.value, sort: sort.value }
      : { person: props.person, sort: sort.value };
  }
  return null;
});
const list = useDiscover(filter);

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const heading = computed(() => {
  if (genre.value) {
    const name = genreName(genre.value.name);
    return validDecade.value === null ? name : t.browse.genreDecade(name, validDecade.value);
  }
  if (validDecade.value !== null) return t.browse.decade(validDecade.value);
  if (props.keyword) return list.theme.value ? capitalize(list.theme.value.name) : t.browse.theme;
  if (props.person) return list.person.value?.name ?? t.browse.movies;
  return '';
});
/** With a genre and a decade: the two wider lists, offered when nothing matches both. */
const widerLists = computed(() => {
  if (!genre.value || validDecade.value === null) return [];
  const { slug, name } = genre.value;
  const decade = decadeLabel(validDecade.value);
  return [
    { label: genreName(name), to: browseLink({ genre: slug, decade: null }, route) },
    { label: t.browse.decade(validDecade.value), to: browseLink({ genre: null, decade }, route) },
  ];
});
const kindLabel = computed(() => (props.keyword ? t.browse.theme : null));
const personInfo = computed(() => (props.person ? list.person.value : null));
// Hidden if TMDB's image server fails; initials take its place.
const photoFailed = ref(false);
watch(
  () => props.person,
  () => {
    photoFailed.value = false;
  },
);
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
const departmentLabel = computed(() => {
  const department = personInfo.value?.knownFor;
  return department ? t.browse.knownFor(departmentName(department)) : null;
});
useTitle(computed(() => (heading.value ? `${heading.value} · RateMix` : 'RateMix')));

const countText = computed(() => t.browse.count(list.totalResults.value));

const sorts: Array<{ id: BrowseSort; label: string }> = [
  { id: 'top', label: t.browse.topRated },
  { id: 'popular', label: t.browse.mostPopular },
];

function setSort(next: BrowseSort) {
  const { sort: _sort, ...rest } = route.query;
  void router.replace({ query: next === 'top' ? rest : { ...rest, sort: next } });
}

function setRole(next: string) {
  void router.replace({ query: { ...route.query, role: next } });
}

const roleOptions = computed(() => {
  const roles = personInfo.value?.roles ?? [];
  // A role filter only helps when they have more than one kind of work.
  if (roles.length < 2) return [];
  return [
    ...roles.map((role) => ({ slug: role.slug, label: `${roleName(role)} (${role.count})` })),
    { slug: 'all', label: t.browse.allRoles },
  ];
});
</script>

<template>
  <div class="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
    <div v-if="!filter || list.notFound.value" class="flex max-w-xl flex-col gap-3 py-12">
      <h1 class="display-condensed text-3xl">{{ t.browse.notFound }}</h1>
      <p class="text-ink-2">{{ t.browse.notFoundText }}</p>
    </div>

    <template v-else>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="flex items-center gap-5">
          <img
            v-if="personInfo?.photoUrl && !photoFailed"
            :src="personInfo.photoUrl"
            alt=""
            class="size-20 shrink-0 rounded-full bg-well object-cover sm:size-24"
            data-testid="person-photo"
            @error="photoFailed = true"
          />
          <span
            v-else-if="personInfo"
            class="grid size-20 shrink-0 place-items-center rounded-full bg-well text-2xl font-semibold text-ink-2 sm:size-24"
            aria-hidden="true"
            >{{ initials(personInfo.name) }}</span
          >
          <div class="flex flex-col gap-1">
            <p v-if="kindLabel" class="text-xs font-semibold tracking-wide text-ink-2 uppercase">
              {{ kindLabel }}
            </p>
            <h1
              class="display-condensed text-4xl leading-none sm:text-5xl"
              data-testid="browse-title"
            >
              {{ heading }}
            </h1>
            <p class="text-sm text-ink-2" role="status">
              <template v-if="list.status.value === 'ready'">
                {{ countText }} ·
                {{
                  sort === 'top'
                    ? person
                      ? t.browse.byPerson
                      : t.browse.byRating
                    : t.browse.byPopularity
                }}
              </template>
              <template v-else-if="list.status.value === 'loading'">{{
                t.common.loading
              }}</template>
            </p>
            <p v-if="personInfo" class="flex flex-wrap gap-x-4 text-sm">
              <span v-if="departmentLabel" class="text-ink-2" data-testid="person-department">{{
                departmentLabel
              }}</span>
              <a
                :href="personInfo.url"
                target="_blank"
                rel="noopener"
                class="font-semibold underline underline-offset-4"
                >{{ t.movie.onTmdb }}</a
              >
            </p>
          </div>
        </div>
        <div
          class="flex rounded-sm border border-seam bg-strip p-1"
          role="group"
          :aria-label="t.browse.sort"
        >
          <button
            v-for="option in sorts"
            :key="option.id"
            type="button"
            class="h-8 rounded-[3px] px-3 text-sm font-semibold"
            :class="sort === option.id ? 'bg-accent text-on-accent' : 'text-ink hover:bg-panel'"
            :aria-pressed="sort === option.id"
            @click="setSort(option.id)"
          >
            {{ option.label }}
          </button>
        </div>
      </div>

      <div
        v-if="roleOptions.length"
        class="flex flex-wrap gap-2"
        role="group"
        :aria-label="t.browse.kindOfWork"
        data-testid="person-roles"
      >
        <button
          v-for="option in roleOptions"
          :key="option.slug"
          type="button"
          class="h-8 rounded-full border px-3 text-sm font-semibold"
          :class="
            personInfo?.role === option.slug
              ? 'border-accent bg-accent text-on-accent'
              : 'border-seam bg-strip text-ink hover:border-ink-2'
          "
          :aria-pressed="personInfo?.role === option.slug"
          @click="setRole(option.slug)"
        >
          {{ option.label }}
        </button>
      </div>

      <p
        v-if="list.origin.value === 'local' && list.status.value === 'ready'"
        class="text-sm text-ink-2"
      >
        {{ t.common.catalogOffline }}
      </p>

      <p v-if="list.status.value === 'error'" class="text-sm text-alert">
        {{ list.error.value }}
        <button
          type="button"
          class="ml-2 font-semibold underline underline-offset-4"
          @click="list.reload"
        >
          {{ t.common.tryAgain }}
        </button>
      </p>
      <ul
        v-else-if="list.status.value === 'loading'"
        class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-6"
        aria-hidden="true"
      >
        <li
          v-for="index in 12"
          :key="index"
          class="aspect-[2/3] animate-pulse rounded-sm bg-well"
        />
      </ul>
      <div v-else-if="list.movies.value.length === 0" class="flex flex-col gap-3 text-ink-2">
        <p>{{ t.browse.empty }}</p>
        <p v-if="widerLists.length" class="flex flex-wrap gap-x-4 gap-y-2">
          {{ t.browse.seeInstead }}
          <RouterLink
            v-for="wider in widerLists"
            :key="wider.label"
            :to="wider.to"
            class="font-semibold text-ink underline underline-offset-4"
            >{{ wider.label }}</RouterLink
          >
        </p>
      </div>
      <template v-else>
        <ul
          class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-6"
          data-testid="browse-grid"
        >
          <li v-for="movie in list.movies.value" :key="movie.tmdbId">
            <MovieCard :movie="movie" />
          </li>
        </ul>
        <p v-if="list.error.value" class="text-sm text-alert">{{ list.error.value }}</p>
        <button
          v-if="list.hasMore.value"
          type="button"
          class="self-center rounded-sm border border-seam bg-strip px-6 py-2 text-sm font-semibold hover:border-ink-2 disabled:opacity-60"
          :disabled="list.loadingMore.value"
          @click="list.loadMore"
        >
          {{ list.loadingMore.value ? t.common.loading : t.browse.loadMore }}
        </button>
      </template>
    </template>
  </div>
</template>
