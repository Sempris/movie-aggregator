<script setup lang="ts">
import {
  GUIDE_ANY,
  type GuideAnswers,
  type GuideQuestionId,
  guideOptions,
  guideQuestions,
  nextGuideQuestion,
} from '@ratemix/shared';
import { useTitle } from '@vueuse/core';
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import GuideResultCard from '@/components/GuideResultCard.vue';
import { useGuideResults } from '@/composables/useGuideResults';
import { answerSummary, answersFromQuery, answersToQuery } from '@/lib/guide';
import { guideOptionText } from '@/lib/labels';
import { intlLocale, t } from '@/lib/i18n';

/** The movie guide: one question at a time, then movies that fit. All answers are in the address. */
const route = useRoute();
const router = useRouter();

const answers = computed(() => answersFromQuery(route.query));
const questions = computed(() => guideQuestions(answers.value));
/** Set while changing an earlier answer; the others are kept. */
const editing = computed(
  () =>
    questions.value.find(
      (question) => question === route.query['edit'] && answers.value[question] !== undefined,
    ) ?? null,
);
const question = computed(() => editing.value ?? nextGuideQuestion(answers.value));
const options = computed(() =>
  question.value
    ? guideOptions(question.value, answers.value).map((option) =>
        guideOptionText(question.value!, option),
      )
    : [],
);
const summary = computed(() => answerSummary(answers.value));

const progress = computed(() => {
  if (!question.value || editing.value) return null;
  const position = questions.value.indexOf(question.value) + 1;
  // How many there are depends on who is watching.
  return t.guide.progress(position, questions.value.length);
});

function go(next: GuideAnswers, edit?: GuideQuestionId) {
  void router.push({
    name: 'guide',
    query: { ...answersToQuery(next), ...(edit ? { edit } : {}) },
  });
}

function choose(value: string) {
  if (question.value && question.value !== 'services') {
    go({ ...answers.value, [question.value]: value });
  }
}

const services = ref<string[]>([]);
watch(
  question,
  (value) => {
    if (value === 'services') services.value = [...(answers.value.services ?? [])];
  },
  { immediate: true },
);
function toggleService(slug: string) {
  services.value = services.value.includes(slug)
    ? services.value.filter((entry) => entry !== slug)
    : [...services.value, slug];
}

function skip() {
  if (question.value === 'services') go({ ...answers.value, services: [] });
  else choose(GUIDE_ANY);
}

function back() {
  if (editing.value) return go(answers.value);
  const previous = summary.value[summary.value.length - 1];
  if (previous) go({ ...answers.value, [previous.id]: undefined });
}

// Keyboard and screen reader users land on the new question (or the results), not on a button
// that's gone.
const heading = ref<HTMLHeadingElement | null>(null);
watch(question, async () => {
  await nextTick();
  heading.value?.focus();
});

const list = useGuideResults(computed(() => (question.value ? null : answers.value)));

const countText = computed(() => {
  const total = list.totalResults.value;
  if (list.dropped.value.length > 0) return '';
  if (total === null) return t.guide.bestOfEach;
  return t.guide.matches(total);
});
const droppedText = computed(() => {
  if (list.dropped.value.length === 0) return null;
  const exact = list.results.value.filter((result) => result.matchesAll).length;
  const others = new Intl.ListFormat(intlLocale, { type: 'disjunction' }).format(
    list.dropped.value.map((entry) => t.guide.dropped[entry]),
  );
  return exact === 0 ? t.guide.noneExact(others) : t.guide.fewExact(exact, others);
});

useTitle(
  computed(() =>
    question.value
      ? `${t.guide.questions[question.value].title} · ${t.guide.title} · RateMix`
      : `${t.guide.results} · RateMix`,
  ),
);
</script>

<template>
  <div class="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6">
    <div
      v-if="summary.length"
      class="flex flex-wrap items-center gap-2"
      data-testid="guide-answers"
    >
      <button
        v-for="entry in summary"
        :key="entry.id"
        type="button"
        class="rounded-full border px-3 py-1.5 text-sm font-semibold hover:border-ink-2"
        :class="editing === entry.id ? 'border-ink bg-strip' : 'border-seam bg-strip'"
        :aria-label="t.guide.change(t.guide.questions[entry.id].short, entry.text)"
        @click="go(answers, entry.id)"
      >
        <span class="font-normal text-ink-2">{{ t.guide.questions[entry.id].short }}</span>
        {{ entry.text }}
      </button>
      <RouterLink
        :to="{ name: 'guide' }"
        class="px-2 py-1.5 text-sm font-semibold underline underline-offset-4"
        >{{ t.guide.startAgain }}</RouterLink
      >
    </div>

    <section
      v-if="question"
      class="flex w-full max-w-4xl flex-col gap-6 self-center py-2 sm:py-6"
      aria-labelledby="guide-title"
      data-testid="guide-question"
    >
      <div class="flex flex-col gap-2">
        <p v-if="progress" class="text-sm font-semibold text-ink-2" data-testid="guide-progress">
          {{ progress }}
        </p>
        <h1
          id="guide-title"
          ref="heading"
          tabindex="-1"
          class="display-condensed text-4xl leading-none outline-none sm:text-5xl"
        >
          {{ t.guide.questions[question].title }}
        </h1>
        <p v-if="question === 'services'" class="text-ink-2">
          {{ t.guide.servicesHint }}
        </p>
      </div>

      <ul
        v-if="question === 'services'"
        class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
      >
        <li v-for="option in options" :key="option.slug">
          <button
            type="button"
            class="flex min-h-14 w-full items-center justify-between gap-2 rounded-md border px-4 py-3 text-left font-semibold"
            :class="
              services.includes(option.slug)
                ? 'border-accent bg-accent text-on-accent'
                : 'border-seam bg-strip hover:border-ink-2'
            "
            :aria-pressed="services.includes(option.slug)"
            @click="toggleService(option.slug)"
          >
            {{ option.label }}
            <span aria-hidden="true">{{ services.includes(option.slug) ? '✓' : '+' }}</span>
          </button>
        </li>
      </ul>
      <ul v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="option in options" :key="option.slug">
          <button
            type="button"
            class="flex h-full min-h-16 w-full flex-col justify-center gap-0.5 rounded-md border bg-strip px-5 py-3 text-left hover:border-ink-2"
            :class="answers[question] === option.slug ? 'border-ink' : 'border-seam'"
            :aria-current="answers[question] === option.slug || undefined"
            @click="choose(option.slug)"
          >
            <span class="text-lg leading-tight font-semibold">{{ option.label }}</span>
            <span v-if="option.hint" class="text-sm text-ink-2">{{ option.hint }}</span>
          </button>
        </li>
      </ul>

      <div class="flex flex-wrap items-center gap-3">
        <button
          v-if="question === 'services'"
          type="button"
          class="rounded-sm bg-accent px-5 py-2.5 font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-50"
          :disabled="services.length === 0"
          @click="go({ ...answers, services })"
        >
          {{ t.guide.show }}
        </button>
        <button
          type="button"
          class="rounded-sm border border-seam bg-strip px-5 py-2.5 font-semibold hover:border-ink-2"
          data-testid="guide-skip"
          @click="skip"
        >
          {{ t.guide.questions[question].any }}
        </button>
        <button
          v-if="summary.length"
          type="button"
          class="px-2 py-2.5 font-semibold underline underline-offset-4"
          @click="back"
        >
          {{ editing ? t.guide.keep : t.guide.back }}
        </button>
      </div>
    </section>

    <section
      v-else
      class="flex flex-col gap-6"
      aria-labelledby="guide-title"
      data-testid="guide-results"
    >
      <div class="flex flex-col gap-2">
        <h1
          id="guide-title"
          ref="heading"
          tabindex="-1"
          class="display-condensed text-4xl leading-none outline-none sm:text-5xl"
        >
          {{ t.guide.results }}
        </h1>
        <p class="text-ink-2" role="status">
          <template v-if="list.status.value === 'loading'">{{ t.guide.finding }}</template>
          <template v-else-if="list.status.value === 'ready' && list.results.value.length">
            {{ countText }}
            {{ list.settling.value ? t.guide.settling : t.guide.sorted }}
          </template>
        </p>
        <p
          v-if="list.status.value === 'ready' && droppedText"
          class="rounded-md border border-seam bg-strip px-4 py-3"
          data-testid="guide-dropped"
        >
          {{ droppedText }}
        </p>
      </div>

      <p v-if="list.status.value === 'error'" class="text-alert">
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
        class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-5"
        aria-hidden="true"
      >
        <li
          v-for="index in 10"
          :key="index"
          class="aspect-[2/3] animate-pulse rounded-sm bg-well"
        />
      </ul>
      <p v-else-if="list.results.value.length === 0" class="max-w-[62ch] text-lg">
        {{ answers.services?.length ? t.guide.emptyServices : t.guide.empty }}
      </p>
      <template v-else>
        <ul
          class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-5"
          data-testid="guide-grid"
        >
          <li v-for="result in list.results.value" :key="result.movie.tmdbId">
            <GuideResultCard :result="result" />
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
          {{ list.loadingMore.value ? t.common.loading : t.guide.more }}
        </button>
        <p class="text-xs text-ink-2">
          {{ t.guide.offersBefore
          }}<a
            href="https://www.justwatch.com/de"
            target="_blank"
            rel="noopener"
            class="underline underline-offset-2"
            >JustWatch</a
          >{{ t.guide.offersAfter }}
        </p>
      </template>
    </section>
  </div>
</template>
