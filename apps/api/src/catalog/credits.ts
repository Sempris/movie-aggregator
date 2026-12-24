/**
 * The part of TMDB's credits a movie page shows, as stored in movies.credits (JSON). Full credits
 * run to ~200 crew members (~80 KB); this keeps the key roles and the top-billed cast.
 */
export interface StoredPerson {
  /** TMDB person ID. */
  id: number;
  name: string;
}

export interface StoredWriter extends StoredPerson {
  /** "Screenplay", "Writer", "Story", "Novel" … */
  job: string;
}

export interface StoredCastMember extends StoredPerson {
  character: string | null;
  profilePath: string | null;
}

export interface StoredCredits {
  directors: StoredPerson[];
  writers: StoredWriter[];
  music: StoredPerson[];
  cinematography: StoredPerson[];
  cast: StoredCastMember[];
}

/** A TMDB keyword shown as a theme tag; the ID opens the list of movies with that theme. */
export interface StoredTheme {
  id: number;
  name: string;
}

export const MAX_CAST = 10;
export const MAX_THEMES = 12;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function people<T extends StoredPerson>(
  value: unknown,
  extra: (entry: Record<string, unknown>) => Omit<T, 'id' | 'name'> | null,
): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!isRecord(entry) || typeof entry['id'] !== 'number' || typeof entry['name'] !== 'string')
      return [];
    const rest = extra(entry);
    return rest ? [{ id: entry['id'], name: entry['name'], ...rest } as T] : [];
  });
}

const str = (value: unknown) => (typeof value === 'string' && value ? value : null);

/** Reads movies.credits defensively; null means "not fetched yet". */
export function parseStoredCredits(value: unknown): StoredCredits | null {
  if (!isRecord(value)) return null;
  return {
    directors: people<StoredPerson>(value['directors'], () => ({})),
    writers: people<StoredWriter>(value['writers'], (entry) => ({
      job: str(entry['job']) ?? 'Writer',
    })),
    music: people<StoredPerson>(value['music'], () => ({})),
    cinematography: people<StoredPerson>(value['cinematography'], () => ({})),
    cast: people<StoredCastMember>(value['cast'], (entry) => ({
      character: str(entry['character']),
      profilePath: str(entry['profilePath']),
    })).slice(0, MAX_CAST),
  };
}

/** Reads movies.themes defensively; null means "not fetched yet". */
export function parseStoredThemes(value: unknown): StoredTheme[] | null {
  if (!Array.isArray(value)) return null;
  return people<StoredTheme>(value, () => ({})).slice(0, MAX_THEMES);
}
