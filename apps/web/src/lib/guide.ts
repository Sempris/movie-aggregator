import {
  GUIDE_ANY,
  type GuideAnswers,
  type GuideQuestionId,
  cleanGuideAnswers,
  guideOptions,
  guideQuestions,
} from '@ratemix/shared';
import type { LocationQuery, LocationQueryRaw } from 'vue-router';

/**
 * The movie guide's answers live in the address: /guide?who=adults&mood=think&services=netflix.prime
 * That makes the browser's Back button undo an answer and lets a result be shared or bookmarked.
 */
const SINGLE = ['who', 'mood', 'kind', 'story', 'style', 'length', 'era'] as const;

export function answersFromQuery(query: LocationQuery): GuideAnswers {
  const raw: GuideAnswers = {};
  for (const question of SINGLE) {
    const value = query[question];
    if (typeof value === 'string') raw[question] = value;
  }
  const services = query['services'];
  if (typeof services === 'string') {
    raw.services = services === GUIDE_ANY ? [] : services.split('.');
  }
  return cleanGuideAnswers(raw);
}

export function answersToQuery(answers: GuideAnswers): LocationQueryRaw {
  const { services, ...single } = cleanGuideAnswers(answers);
  return { ...single, ...(services ? { services: services.join('.') || GUIDE_ANY } : {}) };
}

export const GUIDE_QUESTIONS: Record<GuideQuestionId, { title: string; short: string }> = {
  who: { title: 'Who is watching?', short: 'Watching' },
  mood: { title: 'What are you in the mood for?', short: 'Mood' },
  kind: { title: 'What kind?', short: 'Kind' },
  story: { title: 'What kind of story?', short: 'Story' },
  style: { title: 'Animated, or with real actors?', short: 'Style' },
  length: { title: 'How much time do you have?', short: 'Length' },
  era: { title: 'New or old?', short: 'Years' },
  services: { title: 'Where can you watch?', short: 'Watch on' },
};

/** What skipping each question means, as a button and in the summary of answers. */
export const GUIDE_ANY_LABELS: Record<GuideQuestionId, string> = {
  who: 'Anyone',
  mood: 'Any mood',
  kind: 'A mix of all',
  story: 'Any story',
  style: 'Either',
  length: 'Any length',
  era: 'Any year',
  services: 'Anywhere',
};

/** The answers given, labelled, in question order. */
export function answerSummary(answers: GuideAnswers): Array<{ id: GuideQuestionId; text: string }> {
  return guideQuestions(answers).flatMap((id) => {
    const value = answers[id];
    if (value === undefined) return [];
    const labels = guideOptions(id, answers)
      .filter((option) =>
        Array.isArray(value) ? value.includes(option.slug) : value === option.slug,
      )
      .map((option) => option.label);
    return [{ id, text: labels.join(', ') || GUIDE_ANY_LABELS[id] }];
  });
}

/** 127 → "2h07" */
export function shortRuntime(minutes: number): string {
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
}
