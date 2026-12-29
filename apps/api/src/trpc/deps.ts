/**
 * Contracts the tRPC routers depend on. This file (and everything the routers import)
 * must stay free of NestJS decorators and Prisma types: the web app imports
 * `AppRouter` as a type, which pulls these files into its type-check.
 */
import type {
  AuthSessionDto,
  DiscoverMoviesInput,
  GuideInput,
  GuideResultDto,
  Language,
  LoginInput,
  MovieByTmdbIdInput,
  MovieDetailDto,
  MovieDiscoverDto,
  MovieListDto,
  MovieSearchDto,
  OAuthProviderId,
  PreferencesDto,
  RatingSourceDto,
  RegisterInput,
  SearchMoviesInput,
  SetAllPreferencesInput,
  SystemStatusDto,
  UpdatePreferenceInput,
  UserDto,
} from '@ratemix/shared';

export interface Viewer {
  userId: string | null;
  /** The language titles, descriptions, posters and tags come back in. */
  language: Language;
}

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
}

export interface IssuedSession {
  session: AuthSessionDto;
  /** Null when the refresh cookie should be left as-is (e.g. concurrent refresh from another tab). */
  refreshToken: { value: string; expiresAt: Date } | null;
}

export interface MoviesApi {
  search(input: SearchMoviesInput, viewer: Viewer): Promise<MovieSearchDto>;
  /** TMDB's catalog filtered by genre and/or decade, top rated or most popular first. */
  discover(input: DiscoverMoviesInput, viewer: Viewer): Promise<MovieDiscoverDto>;
  /** Movies that fit the visitor's answers in the movie guide. */
  guide(input: GuideInput, viewer: Viewer): Promise<GuideResultDto>;
  getById(input: MovieByTmdbIdInput, viewer: Viewer): Promise<MovieDetailDto>;
  trending(viewer: Viewer): Promise<MovieListDto>;
  popular(viewer: Viewer): Promise<MovieListDto>;
}

export interface PreferencesApi {
  get(userId: string): Promise<PreferencesDto>;
  update(userId: string, input: UpdatePreferenceInput): Promise<PreferencesDto>;
  setAll(userId: string, input: SetAllPreferencesInput): Promise<PreferencesDto>;
  reset(userId: string): Promise<PreferencesDto>;
}

export interface SourcesApi {
  list(): Promise<RatingSourceDto[]>;
}

export interface AuthApi {
  register(input: RegisterInput, meta: RequestMeta): Promise<IssuedSession>;
  login(input: LoginInput, meta: RequestMeta): Promise<IssuedSession>;
  refresh(refreshToken: string | undefined, meta: RequestMeta): Promise<IssuedSession | null>;
  logout(refreshToken: string | undefined): Promise<void>;
  getUser(userId: string): Promise<UserDto | null>;
}

export interface SystemApi {
  status(): Promise<SystemStatusDto>;
  oauthProviders(): OAuthProviderId[];
}

export interface RouterDeps {
  movies: MoviesApi;
  preferences: PreferencesApi;
  sources: SourcesApi;
  auth: AuthApi;
  system: SystemApi;
}
