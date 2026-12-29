import {
  GUIDE_ANY,
  type GuideAnswers,
  type GuideQuestionId,
  cleanGuideAnswers,
  guideOptions,
  guideQuestions,
} from '@ratemix/shared';
import type { LocationQuery, LocationQueryRaw } from 'vue-router';
import { t } from './i18n';
import { guideOptionText } from './labels';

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

/** The answers given, labelled, in question order. */
export function answerSummary(answers: GuideAnswers): Array<{ id: GuideQuestionId; text: string }> {
  return guideQuestions(answers).flatMap((id) => {
    const value = answers[id];
    if (value === undefined) return [];
    const labels = guideOptions(id, answers)
      .filter((option) =>
        Array.isArray(value) ? value.includes(option.slug) : value === option.slug,
      )
      .map((option) => guideOptionText(id, option).label);
    return [{ id, text: labels.join(', ') || t.guide.questions[id].any }];
  });
}

/** 127 → "2h07" */
export function shortRuntime(minutes: number): string {
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`;
}
