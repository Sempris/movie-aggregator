import { z } from 'zod';
import type { FskRating, MovieSummaryDto, ThemeDto, WatchOfferDto } from './dto';

/**
 * The movie guide: a few questions that turn a mood into a list of movies. This file holds the
 * questions and which one follows which answer; the API maps the answers to TMDB filters
 * (apps/api/src/movies/guide-query.ts).
 */
export interface GuideOption {
  slug: string;
  label: string;
  /** A few words under the label. */
  hint?: string;
}

export interface GuideAudience extends GuideOption {
  /** Highest FSK rating shown; null for no limit. Never widened. */
  maxFsk: FskRating | null;
  /** 'mood' for adults and teens; 'story' for children, who get fewer and simpler questions. */
  path: 'mood' | 'story';
}

export const GUIDE_AUDIENCES = [
  { slug: 'adults', label: 'Only adults', hint: 'No age limit', maxFsk: null, path: 'mood' },
  { slug: 'teens', label: 'Kids 12 to 15', hint: 'Up to FSK 12', maxFsk: '12', path: 'mood' },
  { slug: 'kids', label: 'Kids 6 to 11', hint: 'Up to FSK 6', maxFsk: '6', path: 'story' },
  { slug: 'little-kids', label: 'Kids under 6', hint: 'FSK 0 only', maxFsk: '0', path: 'story' },
] as const satisfies readonly GuideAudience[];

export interface GuideKind extends GuideOption {
  /** Not offered when 12 to 15 year olds are watching. */
  adultsOnly?: boolean;
}

export interface GuideMood extends GuideOption {
  kinds: readonly GuideKind[];
  adultsOnly?: boolean;
}

export const GUIDE_MOODS = [
  {
    slug: 'laugh',
    label: 'Laugh',
    hint: 'Something light or funny',
    kinds: [
      { slug: 'feel-good', label: 'Feel-good', hint: 'Warm, friendly, uplifting' },
      { slug: 'dark-humor', label: 'Dark humor', hint: 'Satire with a bite' },
      { slug: 'silly', label: 'Silly', hint: 'Parody and slapstick' },
      { slug: 'romantic', label: 'Romantic', hint: 'Romantic comedies' },
    ],
  },
  {
    slug: 'edge',
    label: 'On the edge',
    hint: 'Tension and suspense',
    kinds: [
      { slug: 'heist', label: 'Heist', hint: 'A plan, a team, a prize' },
      { slug: 'whodunit', label: 'Whodunit', hint: 'Murder and detectives' },
      { slug: 'mind-games', label: 'Mind games', hint: 'Twists and unease', adultsOnly: true },
      { slug: 'spies', label: 'Spy stories', hint: 'Agents and conspiracies' },
    ],
  },
  {
    slug: 'escape',
    label: 'Escape',
    hint: 'Another world for a while',
    kinds: [
      { slug: 'space', label: 'Space', hint: 'Ships, stars and beyond' },
      { slug: 'magic', label: 'Magic', hint: 'Wizards and fairy tales' },
      { slug: 'superheroes', label: 'Superheroes', hint: 'Capes and powers' },
      { slug: 'adventure', label: 'Adventure', hint: 'Big journeys on Earth' },
    ],
  },
  {
    slug: 'feel',
    label: 'Feel something',
    hint: 'Stories that stay with you',
    kinds: [
      { slug: 'love', label: 'Love story', hint: 'Romance, not comedy' },
      { slug: 'growing-up', label: 'Growing up', hint: 'Coming of age' },
      { slug: 'true-story', label: 'True story', hint: 'It really happened' },
      { slug: 'family-ties', label: 'Family ties', hint: 'Family, love and loss' },
    ],
  },
  {
    slug: 'think',
    label: 'Think',
    hint: 'Ideas to talk about after',
    kinds: [
      { slug: 'time-twists', label: 'Time twists', hint: 'Time travel, other realities' },
      { slug: 'dark-futures', label: 'Dark futures', hint: 'Dystopias' },
      { slug: 'ai-robots', label: 'AI and robots', hint: 'People and machines' },
      { slug: 'big-questions', label: 'Big questions', hint: 'Life, memory, meaning' },
    ],
  },
  {
    slug: 'scared',
    label: 'Be scared',
    hint: 'Lights off',
    adultsOnly: true,
    kinds: [
      { slug: 'ghosts', label: 'Ghosts', hint: 'Haunted houses' },
      { slug: 'slashers', label: 'Slashers', hint: 'A killer on the loose' },
      { slug: 'monsters', label: 'Monsters', hint: 'Creatures big and small' },
      { slug: 'zombies', label: 'Zombies', hint: 'The dead and the desperate' },
    ],
  },
] as const satisfies readonly GuideMood[];

export const GUIDE_STORIES = [
  { slug: 'funny', label: 'Funny', hint: 'Lots to laugh about' },
  { slug: 'magic', label: 'Magic', hint: 'Spells and fairy tales' },
  { slug: 'adventure', label: 'Adventure', hint: 'Off on a journey' },
  { slug: 'animals', label: 'Animals', hint: 'Furry, feathered, talking' },
  { slug: 'songs', label: 'Songs', hint: 'Music to sing along to' },
] as const satisfies readonly GuideOption[];

export const GUIDE_STYLES = [
  { slug: 'animated', label: 'Animated' },
  { slug: 'real', label: 'Real actors' },
] as const satisfies readonly GuideOption[];

export const GUIDE_LENGTHS = [
  { slug: 'short', label: 'Up to 1h45', maxMinutes: 105 },
  { slug: 'medium', label: 'Up to 2h15', maxMinutes: 135 },
] as const satisfies readonly (GuideOption & { maxMinutes: number })[];

export const GUIDE_ERAS = [
  { slug: 'new', label: '2020 to now', from: 2020, to: null },
  { slug: 'modern', label: '2000 to 2019', from: 2000, to: 2019 },
  { slug: 'classic', label: 'Before 2000', from: null, to: 1999 },
] as const satisfies readonly (GuideOption & { from: number | null; to: number | null })[];

/** Streaming services in Germany, with their TMDB watch-provider IDs (a service can have plans). */
export const GUIDE_SERVICES = [
  { slug: 'netflix', label: 'Netflix', providerIds: [8, 1796] },
  { slug: 'prime', label: 'Prime Video', providerIds: [9, 2100] },
  { slug: 'disney', label: 'Disney+', providerIds: [337] },
  { slug: 'hbo-max', label: 'HBO Max', providerIds: [1899] },
  { slug: 'wow', label: 'WOW', providerIds: [30] },
  { slug: 'sky', label: 'Sky Go', providerIds: [29] },
  { slug: 'rtl', label: 'RTL+', providerIds: [2750] },
  { slug: 'joyn', label: 'Joyn', providerIds: [304] },
  { slug: 'paramount', label: 'Paramount+', providerIds: [531] },
  { slug: 'magenta', label: 'MagentaTV+', providerIds: [2412] },
  { slug: 'apple', label: 'Apple TV', providerIds: [350] },
  { slug: 'public', label: 'ARD, ZDF, arte', providerIds: [219, 537, 234] },
] as const satisfies readonly (GuideOption & { providerIds: readonly number[] })[];

export type GuideQuestionId =
  'who' | 'mood' | 'kind' | 'story' | 'style' | 'length' | 'era' | 'services';

/** Stands for "skipped" or "no preference"; it never narrows the list. */
export const GUIDE_ANY = 'any';

/** Answers so far; a missing entry is a question not asked yet. */
export type GuideAnswers = Partial<Record<Exclude<GuideQuestionId, 'services'>, string>> & {
  services?: string[];
};

export function guideAudience(who: string | undefined): GuideAudience {
  return GUIDE_AUDIENCES.find((audience) => audience.slug === who) ?? GUIDE_AUDIENCES[0];
}

export function guideMoods(who: string | undefined): GuideMood[] {
  const teens = guideAudience(who).maxFsk !== null;
  return (GUIDE_MOODS as readonly GuideMood[]).filter((mood) => !(teens && mood.adultsOnly));
}

export function guideKinds(who: string | undefined, moodSlug: string | undefined): GuideKind[] {
  const teens = guideAudience(who).maxFsk !== null;
  const mood = guideMoods(who).find((entry) => entry.slug === moodSlug);
  return (mood?.kinds ?? []).filter((kind) => !(teens && kind.adultsOnly));
}

/** The questions for these answers, in order. Skipping the mood skips the question about its kinds. */
export function guideQuestions(answers: GuideAnswers): GuideQuestionId[] {
  if (guideAudience(answers.who).path === 'story') return ['who', 'story', 'style', 'services'];
  return answers.mood === GUIDE_ANY
    ? ['who', 'mood', 'length', 'era', 'services']
    : ['who', 'mood', 'kind', 'length', 'era', 'services'];
}

/** What a question offers, given the answers before it. */
export function guideOptions(question: GuideQuestionId, answers: GuideAnswers): GuideOption[] {
  switch (question) {
    case 'who':
      return [...GUIDE_AUDIENCES];
    case 'mood':
      return guideMoods(answers.who);
    case 'kind':
      return guideKinds(answers.who, answers.mood);
    case 'story':
      return [...GUIDE_STORIES];
    case 'style':
      return [...GUIDE_STYLES];
    case 'length':
      return [...GUIDE_LENGTHS];
    case 'era':
      return [...GUIDE_ERAS];
    case 'services':
      return [...GUIDE_SERVICES];
  }
}

/**
 * Keeps the answers that fit together, in question order: a mood that isn't offered to this
 * audience, a kind from another mood or an unknown value counts as "not answered yet".
 */
export function cleanGuideAnswers(raw: GuideAnswers): GuideAnswers {
  const clean: GuideAnswers = {};
  const known = (question: GuideQuestionId, value: string) =>
    guideOptions(question, clean).some((option) => option.slug === value);
  for (const question of ['who', 'mood', 'kind', 'story', 'style', 'length', 'era'] as const) {
    const value = raw[question];
    if (value === undefined || !guideQuestions(clean).includes(question)) continue;
    if (value === GUIDE_ANY || known(question, value)) clean[question] = value;
  }
  if (raw.services) {
    const services = GUIDE_SERVICES.map((service) => service.slug as string).filter((slug) =>
      raw.services!.includes(slug),
    );
    // An empty list means "anywhere"; a list of only unknown names is no answer.
    if (services.length > 0 || raw.services.length === 0) clean.services = services;
  }
  return clean;
}

/** The first question without an answer; null when it's time for the results. */
export function nextGuideQuestion(answers: GuideAnswers): GuideQuestionId | null {
  return guideQuestions(answers).find((question) => answers[question] === undefined) ?? null;
}

const answer = z.string().max(40).optional();

export const guideInput = z
  .object({
    who: answer,
    mood: answer,
    kind: answer,
    story: answer,
    style: answer,
    length: answer,
    era: answer,
    services: z.array(z.string().max(40)).max(GUIDE_SERVICES.length).optional(),
    page: z.number().int().min(1).max(50).default(1),
  })
  .superRefine(({ page: _page, ...answers }, ctx) => {
    // Above all the audience must be right: a typo there would quietly remove the age limit.
    const clean = cleanGuideAnswers(answers);
    for (const key of Object.keys(answers) as Array<keyof typeof answers>) {
      const given = answers[key];
      if (given === undefined) continue;
      const kept = clean[key];
      if (kept === undefined || (Array.isArray(given) && given.length !== kept.length)) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'Unknown answer' });
      }
    }
  });

export type GuideInput = z.infer<typeof guideInput>;

/** An answer the guide left out because too few movies matched all of them. */
export type GuideDropped = 'era' | 'length' | 'kind' | 'style' | 'story';

export interface GuideMovieDto {
  movie: MovieSummaryDto;
  /** False for movies that are only listed because an answer was left out (`dropped`). */
  matchesAll: boolean;
  runtimeMinutes: number | null;
  fsk: FskRating | null;
  /** The movie's theme tags the guide searched for. */
  tags: ThemeDto[];
  /** Where it streams in Germany: the chosen services, or the best-known ones for "anywhere". */
  streamOn: WatchOfferDto[];
}

export interface GuideResultDto {
  /**
   * Movies matching every answer first, then TMDB's highest rated; the page orders each group by
   * the visitor's own score.
   */
  movies: GuideMovieDto[];
  page: number;
  totalPages: number;
  /** How many movies match; null when several kinds are mixed and only their best are listed. */
  totalResults: number | null;
  dropped: GuideDropped[];
}
