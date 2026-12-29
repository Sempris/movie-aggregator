import {
  type MovieDetailDto,
  type MovieSummaryDto,
  PROVIDERS,
  PROVIDER_IDS,
  type PreferenceMap,
  type ProviderId,
  type ProviderStateDto,
  type SourceDefinition,
  type CreditsDto,
  type Language,
  type TrailerDto,
  computeCompositeScore,
  formatRawScore,
} from '@ratemix/shared';
import type { CachedMovie, CachedSync } from '../catalog/cached-movie';
import type { StoredCredits } from '../catalog/credits';
import { STALE_QUEUED_MS } from '../catalog/refresh-policy';
import { isYoutubeKey, tmdbImageUrl } from '../sources/tmdb/tmdb.client';
import { toAwardsDto } from './awards';
import { toThemeDtos } from './theme-names';
import { toWatchProvidersDto } from './watch-platforms';

export function isRatingsPending(syncs: readonly CachedSync[], now: Date): boolean {
  return syncs.some(
    (sync) =>
      sync.status === 'queued' &&
      sync.queuedAt !== null &&
      now.getTime() - Date.parse(sync.queuedAt) < STALE_QUEUED_MS,
  );
}

export function toSummaryDto(
  movie: CachedMovie,
  sources: readonly SourceDefinition[],
  now: Date,
  language: Language,
): MovieSummaryDto {
  const formats = new Map(sources.map((source) => [source.id, source.rawFormat]));
  return {
    id: movie.id,
    tmdbId: movie.tmdbId,
    imdbId: movie.imdbId,
    title: (language === 'de' && movie.titleDe) || movie.title,
    releaseYear: movie.releaseYear,
    posterUrl: tmdbImageUrl((language === 'de' && movie.posterPathDe) || movie.posterPath, 'w342'),
    ratings: movie.ratings.flatMap((rating) => {
      const format = formats.get(rating.sourceId);
      return format ? [{ ...rating, rawDisplay: formatRawScore(rating.rawValue, format) }] : [];
    }),
    ratingsPending: isRatingsPending(movie.syncs, now),
  };
}

/** Why a provider has no score, in a few words. */
function providerMessage(
  provider: ProviderId,
  configured: boolean,
  sync: CachedSync | undefined,
  language: Language,
): string | null {
  const german = language === 'de';
  if (!configured) {
    return german ? 'Auf diesem Server nicht eingerichtet' : 'Not configured on this server';
  }
  const name = PROVIDERS[provider].displayName;
  switch (sync?.status) {
    case 'not_found':
      return german ? `Bei ${name} nicht gefunden` : `No match on ${name}`;
    case 'skipped':
      return german ? 'Film noch nicht zugeordnet' : sync.lastError;
    case 'deferred':
      return german ? 'Tageslimit erreicht, wird nachgeholt' : sync.lastError;
    case 'error':
      return german
        ? 'Zurzeit nicht erreichbar, wird wiederholt'
        : 'Temporarily unavailable; will retry';
    default:
      return null;
  }
}

export function toDetailDto(
  movie: CachedMovie,
  sources: readonly SourceDefinition[],
  configured: Record<ProviderId, boolean>,
  preferences: PreferenceMap,
  now: Date,
  language: Language,
): MovieDetailDto {
  const summary = toSummaryDto(movie, sources, now, language);
  const providers: ProviderStateDto[] = PROVIDER_IDS.map((provider) => {
    const sync = movie.syncs.find((entry) => entry.provider === provider);
    return {
      provider,
      configured: configured[provider],
      status: sync?.status ?? null,
      lastAttemptAt: sync?.lastAttemptAt ?? null,
      lastSuccessAt: sync?.lastSuccessAt ?? null,
      message: providerMessage(provider, configured[provider], sync, language),
    };
  });
  const composite = computeCompositeScore(summary.ratings, preferences);

  return {
    ...summary,
    originalTitle: movie.originalTitle,
    overview: (language === 'de' && movie.overviewDe) || movie.overview,
    backdropUrl: tmdbImageUrl(movie.backdropPath, 'w1280'),
    releaseDate: movie.releaseDate,
    runtimeMinutes: movie.runtimeMinutes,
    genres: movie.genres,
    providers,
    compositeScore: {
      score: composite.score,
      basedOn: composite.contributions.map((contribution) => contribution.sourceId),
    },
    links: {
      tmdb: `https://www.themoviedb.org/movie/${movie.tmdbId}`,
      imdb: movie.imdbId ? `https://www.imdb.com/title/${movie.imdbId}/` : null,
    },
    trailer:
      (language === 'de' ? toTrailerDto(movie.trailerKeyDe, movie.trailerNameDe) : null) ??
      toTrailerDto(movie.trailerKey, movie.trailerName),
    credits: toCreditsDto(movie.credits),
    themes: toThemeDtos(movie.themes ?? [], language),
    fsk: movie.germany?.fsk ?? null,
    watchDe: toWatchProvidersDto(movie.germany, movie.tmdbId),
    awards: toAwardsDto(movie.awards),
  };
}

const personUrl = (id: number) => `https://www.themoviedb.org/person/${id}`;

export function toCreditsDto(credits: StoredCredits | null | undefined): CreditsDto | null {
  if (!credits) return null;
  const person = ({ id, name }: { id: number; name: string }) => ({
    tmdbId: id,
    name,
    url: personUrl(id),
  });
  return {
    directors: credits.directors.map(person),
    writers: credits.writers.map((writer) => ({ ...person(writer), job: writer.job })),
    music: credits.music.map(person),
    cinematography: credits.cinematography.map(person),
    cast: credits.cast.map((member) => ({
      ...person(member),
      character: member.character,
      photoUrl: tmdbImageUrl(member.profilePath, 'w185'),
    })),
  };
}

export function toTrailerDto(
  key: string | null | undefined,
  name: string | null | undefined,
): TrailerDto | null {
  if (!key || !isYoutubeKey(key)) return null;
  return {
    name: name || 'Trailer',
    embedUrl: `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&rel=0`,
    watchUrl: `https://www.youtube.com/watch?v=${key}`,
  };
}
