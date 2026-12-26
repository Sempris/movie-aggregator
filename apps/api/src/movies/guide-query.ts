import {
  GUIDE_ANY,
  GUIDE_ERAS,
  GUIDE_LENGTHS,
  GUIDE_SERVICES,
  GUIDE_STORIES,
  type GuideDropped,
  type GuideInput,
  guideAudience,
  guideKinds,
  guideMoods,
} from '@ratemix/shared';
import type { TmdbDiscoverParams } from '../sources/tmdb/tmdb.client';

/** TMDB genre IDs. */
const G = {
  adventure: 12,
  fantasy: 14,
  animation: 16,
  drama: 18,
  horror: 27,
  action: 28,
  comedy: 35,
  thriller: 53,
  war: 10752,
  crime: 80,
  scienceFiction: 878,
  mystery: 9648,
  music: 10402,
  romance: 10749,
  family: 10751,
} as const;

const SUPERHERO = 9715;

/** What a kind of movie means on TMDB: genres, theme tags, or both. */
interface Recipe {
  all?: number[];
  any?: number[];
  without?: number[];
  /** Theme tags (TMDB keywords); a movie needs at least one. */
  tags?: number[];
  withoutTags?: number[];
}

/**
 * One recipe per kind, checked against TMDB so that each finds plenty of well-known movies.
 * Family films are kept out of the darker moods, and superheroes out of "Think": both carry tags
 * such as "time travel" without being what someone in that mood is after.
 */
const KINDS: Record<string, Recipe> = {
  // feel good, friendship, buddy comedy, uplifting, road trip, family relationships
  'feel-good': {
    all: [G.comedy],
    without: [G.horror, G.thriller, G.crime],
    tags: [383896, 6054, 167541, 334465, 7312, 10235],
  },
  // dark comedy, satire
  'dark-humor': { all: [G.comedy], without: [G.family], tags: [10123, 8201] },
  // parody, slapstick comedy
  silly: { all: [G.comedy], tags: [9755, 9253] },
  romantic: { all: [G.comedy, G.romance], without: [G.horror] },

  // heist, bank heist, art heist
  heist: { without: [G.family], tags: [10051, 191845, 250043] },
  // whodunit, detective, murder mystery
  whodunit: { all: [G.mystery], without: [G.family], tags: [12570, 703, 207046] },
  // psychological thriller, twist ending, plot twist, unreliable narrator
  'mind-games': {
    all: [G.thriller],
    without: [G.family],
    tags: [12565, 326438, 275311, 174089],
  },
  // spy, conspiracy, espionage, secret agent
  spies: { any: [G.thriller, G.action], without: [G.family], tags: [470, 10410, 5265, 4289] },

  // space, space travel, space opera, space war
  space: { all: [G.scienceFiction], tags: [9882, 3801, 161176, 3386] },
  // magic, wizard, witch, fairy tale, sword and sorcery
  magic: { all: [G.fantasy], tags: [2343, 177912, 616, 3205, 234213] },
  // superhero, superhero team
  superheroes: { tags: [SUPERHERO, 155030] },
  adventure: { all: [G.adventure], without: [G.fantasy, G.scienceFiction] },

  love: { all: [G.romance, G.drama], without: [G.comedy] },
  // coming of age
  'growing-up': { tags: [10683] },
  // based on true story
  'true-story': { all: [G.drama], tags: [9672] },
  // dysfunctional family, grief, loss of loved one
  'family-ties': { all: [G.drama], tags: [10041, 9872, 697] },

  // time travel, time loop, parallel world, parallel universe, simulated reality, mind-bending
  'time-twists': {
    without: [G.family],
    tags: [4379, 10854, 33465, 243230, 3972, 362567],
    withoutTags: [SUPERHERO],
  },
  // dystopia
  'dark-futures': { without: [G.family], tags: [4565], withoutTags: [SUPERHERO] },
  // artificial intelligence, android
  'ai-robots': { without: [G.family], tags: [310, 803], withoutTags: [SUPERHERO] },
  // philosophy, existentialism, existentialist, meaning of life, memory
  'big-questions': {
    any: [G.drama, G.scienceFiction, G.fantasy],
    without: [G.family],
    tags: [490, 181324, 281300, 177146, 10937],
    withoutTags: [SUPERHERO],
  },

  // ghost, haunted house, vengeful ghost
  ghosts: { all: [G.horror], without: [G.family], tags: [162846, 3358, 41411] },
  // slasher, serial killer
  slashers: { all: [G.horror], without: [G.family], tags: [12339, 10714] },
  // monster, giant monster, creature
  monsters: { all: [G.horror], without: [G.family], tags: [1299, 11100, 13031] },
  // zombie, zombie apocalypse, survival horror
  zombies: { without: [G.family], tags: [12377, 186565, 50009] },
};

/** Children's stories always are family films: FSK 0 alone only means "allowed", not "made for". */
const STORIES: Record<string, Recipe> = {
  funny: { all: [G.family, G.comedy] },
  magic: { all: [G.family, G.fantasy] },
  adventure: { all: [G.family, G.adventure] },
  // animals, animal, dog, cat, talking animal, anthropomorphism, horse, penguin, bear
  animals: {
    all: [G.family],
    tags: [18165, 361118, 15162, 977, 267848, 11477, 2673, 3028, 10468],
  },
  songs: { all: [G.family, G.music] },
};

const picked = (value: string | undefined) => (value === GUIDE_ANY ? undefined : value);

function recipes(input: GuideInput): Recipe[] {
  if (guideAudience(input.who).path === 'story') {
    const story = GUIDE_STORIES.find((entry) => entry.slug === picked(input.story));
    const base = story ? STORIES[story.slug]! : { all: [G.family] };
    const style = picked(input.style);
    if (style === 'animated') return [{ ...base, all: [...(base.all ?? []), G.animation] }];
    if (style === 'real') return [{ ...base, without: [...(base.without ?? []), G.animation] }];
    return [base];
  }
  const kind = picked(input.kind);
  if (kind) return [KINDS[kind]!];
  const mood = guideMoods(input.who).find((entry) => entry.slug === picked(input.mood));
  // No kind chosen: the best of every kind this mood offers them.
  if (mood) return guideKinds(input.who, mood.slug).map((entry) => KINDS[entry.slug]!);
  return [{}];
}

/** Fewer matches than this and the guide leaves out the least important answers. */
export const GUIDE_MIN_MATCHES = 6;

/**
 * Votes a movie needs. Well-known movies are enough if they fill a page; otherwise lesser-known
 * ones join in, rather than leaving out an answer.
 */
export const GUIDE_VOTE_TIERS = [
  { minVotes: 1000, enough: 20 },
  { minVotes: 300, enough: GUIDE_MIN_MATCHES },
  { minVotes: 100, enough: 0 },
] as const;

/** Anything shorter is a short film or an episode, not a movie night. */
const GUIDE_MIN_MINUTES = 60;

/** One TMDB search per kind of movie the answers ask for. */
export function guideDiscoverParams(
  input: GuideInput,
  now: Date,
  minVotes: number,
): TmdbDiscoverParams[] {
  const era = GUIDE_ERAS.find((entry) => entry.slug === picked(input.era));
  const length = GUIDE_LENGTHS.find((entry) => entry.slug === picked(input.length));
  const today = now.toISOString().slice(0, 10);
  const services = guideProviderIds(input);
  return recipes(input).map((recipe) => ({
    ...(recipe.all ? { genres: { match: 'all' as const, ids: recipe.all } } : {}),
    ...(recipe.any ? { genres: { match: 'any' as const, ids: recipe.any } } : {}),
    withoutGenreIds: recipe.without,
    anyKeywordIds: recipe.tags,
    withoutKeywordIds: recipe.withoutTags,
    minRuntimeMinutes: GUIDE_MIN_MINUTES,
    maxRuntimeMinutes: length?.maxMinutes,
    maxFsk: guideAudience(input.who).maxFsk ?? undefined,
    streamingInGermanyOn: services.length > 0 ? services : undefined,
    releasedAfter: era?.from ? `${era.from}-01-01` : undefined,
    releasedBefore: era?.to ? `${era.to}-12-31` : today,
    sort: 'top',
    minVotes,
    page: input.page,
  }));
}

/** TMDB provider IDs of the chosen services; empty for "anywhere". */
export function guideProviderIds(input: Pick<GuideInput, 'services'>): number[] {
  return GUIDE_SERVICES.filter((service) => input.services?.includes(service.slug)).flatMap(
    (service) => [...service.providerIds],
  );
}

/** Theme tags the answers search for, to show why a movie is in the list. */
export function guideTagIds(input: GuideInput): Set<number> {
  return new Set(recipes(input).flatMap((recipe) => recipe.tags ?? []));
}

/**
 * The answers as given, then with less and less of what matters least: the release years, then the
 * length, then the kind within the mood; for children, animated or real, then the kind of story.
 * The age limit, the mood and the services always stay.
 */
export function guideAttempts(
  input: GuideInput,
): Array<{ input: GuideInput; dropped: GuideDropped[] }> {
  const order: GuideDropped[] =
    guideAudience(input.who).path === 'story' ? ['style', 'story'] : ['era', 'length', 'kind'];
  const attempts = [{ input, dropped: [] as GuideDropped[] }];
  for (const question of order) {
    if (!picked(input[question])) continue;
    const last = attempts[attempts.length - 1]!;
    attempts.push({
      input: { ...last.input, [question]: undefined },
      dropped: [...last.dropped, question],
    });
  }
  return attempts;
}

/** Takes turns between lists (best of each first), each movie once. */
export function interleave<T extends { id: number }>(lists: readonly (readonly T[])[]): T[] {
  const byId = new Map<number, T>();
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let index = 0; index < longest; index += 1) {
    for (const list of lists) {
      const entry = list[index];
      if (entry && !byId.has(entry.id)) byId.set(entry.id, entry);
    }
  }
  return [...byId.values()];
}

/**
 * Checks a movie's stored details against the age limit and length. TMDB's search matches any
 * German release (say, a cut rated 12 of a film rated 16), so this has the last word. With an age
 * limit, a movie whose rating isn't known is left out.
 */
export function fitsGuide(
  movie: { runtimeMinutes: number | null; germany?: { fsk: string | null } | null },
  input: GuideInput,
): boolean {
  const { maxFsk } = guideAudience(input.who);
  if (maxFsk !== null) {
    const fsk = movie.germany?.fsk;
    if (!fsk || Number(fsk) > Number(maxFsk)) return false;
  }
  const minutes = movie.runtimeMinutes;
  if (minutes === null) return true;
  const length = GUIDE_LENGTHS.find((entry) => entry.slug === picked(input.length));
  return minutes >= GUIDE_MIN_MINUTES && minutes <= (length?.maxMinutes ?? Infinity);
}
