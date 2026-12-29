import {
  GENRES,
  type GuideOption,
  type GuideQuestionId,
  roleForDepartment,
  type AwardsDto,
} from '@ratemix/shared';
import { language } from './i18n';

/**
 * German names for lists that come from TMDB, IMDb or @ratemix/shared in English. In English every
 * function returns what it was given.
 */
const german = language === 'de';
const translate = (names: Record<string, string>, name: string) =>
  german ? (names[name] ?? name) : name;

const GENRE_NAMES: Record<string, string> = {
  Action: 'Action',
  Adventure: 'Abenteuer',
  Animation: 'Animation',
  Comedy: 'Komödie',
  Crime: 'Krimi',
  Documentary: 'Dokumentarfilm',
  Drama: 'Drama',
  Family: 'Familie',
  Fantasy: 'Fantasy',
  History: 'Historie',
  Horror: 'Horror',
  Music: 'Musik',
  Mystery: 'Mystery',
  Romance: 'Liebesfilm',
  'Science Fiction': 'Science-Fiction',
  Thriller: 'Thriller',
  'TV Movie': 'TV-Film',
  War: 'Kriegsfilm',
  Western: 'Western',
};
export const genreName = (name: string) => translate(GENRE_NAMES, name);

/** Genres for the header row, in alphabetical order of the names shown. */
export const genreList = () =>
  GENRES.map((genre) => ({ slug: genre.slug, name: genreName(genre.name) })).sort((a, b) =>
    german ? a.name.localeCompare(b.name, 'de') : 0,
  );

const ROLE_NAMES: Record<string, string> = {
  acting: 'Schauspiel',
  directing: 'Regie',
  writing: 'Drehbuch',
  production: 'Produktion',
  sound: 'Musik & Ton',
  camera: 'Kamera',
  editing: 'Schnitt',
  'visual-effects': 'Visuelle Effekte',
  art: 'Ausstattung',
  'costume-make-up': 'Kostüm & Maske',
  lighting: 'Licht',
  crew: 'Weiterer Stab',
};
export const roleName = (role: { slug: string; label: string }) =>
  german ? (ROLE_NAMES[role.slug] ?? role.label) : role.label;

/** "Directing" → "Regie" */
export function departmentName(department: string): string {
  const role = roleForDepartment(department);
  return german && role ? roleName(role) : department;
}

const WRITING_JOB_NAMES: Record<string, string> = {
  Story: 'Story',
  'Original Story': 'Originalstory',
  Novel: 'Roman',
  Book: 'Buch',
  Characters: 'Figuren',
  'Comic Book': 'Comic',
  'Graphic Novel': 'Graphic Novel',
  'Short Story': 'Kurzgeschichte',
  Theatre: 'Theaterstück',
  Play: 'Theaterstück',
  Musical: 'Musical',
  Author: 'Autor',
};
/** What a writer did, or undefined when the row's label already says it. */
export function writingJob(job: string): string | undefined {
  if (job === 'Writer' || (german && job === 'Screenplay')) return undefined;
  return translate(WRITING_JOB_NAMES, job);
}

/** "Won 4 Oscars" → "4 Oscars gewonnen", "Nominated for 1 Oscar" → "Für 1 Oscar nominiert" */
export function awardHeadline(awards: AwardsDto): string | null {
  const parts = /^(won|nominated for)\s+(\d+\s+.+)$/i.exec(awards.headline ?? '');
  if (!german || !parts) return awards.headline;
  return awards.headlineWon ? `${parts[2]} gewonnen` : `Für ${parts[2]} nominiert`;
}

const GUIDE_OPTIONS: Record<GuideQuestionId, Record<string, [label: string, hint?: string]>> = {
  who: {
    adults: ['Nur Erwachsene', 'Ohne Altersgrenze'],
    teens: ['Kinder von 12 bis 15', 'Bis FSK 12'],
    kids: ['Kinder von 6 bis 11', 'Bis FSK 6'],
    'little-kids': ['Kinder unter 6', 'Nur FSK 0'],
  },
  mood: {
    laugh: ['Lachen', 'Etwas Leichtes oder Lustiges'],
    edge: ['Mitfiebern', 'Spannung und Nervenkitzel'],
    escape: ['Abtauchen', 'Eine Weile in einer anderen Welt'],
    feel: ['Mitfühlen', 'Geschichten, die nachwirken'],
    think: ['Nachdenken', 'Gesprächsstoff für danach'],
    scared: ['Gruseln', 'Licht aus'],
  },
  kind: {
    'feel-good': ['Wohlfühlfilm', 'Warmherzig und aufbauend'],
    'dark-humor': ['Schwarzer Humor', 'Satire mit Biss'],
    silly: ['Albern', 'Parodie und Slapstick'],
    romantic: ['Romantisch', 'Romantische Komödien'],
    heist: ['Raubzug', 'Ein Plan, ein Team, eine Beute'],
    whodunit: ['Wer war’s?', 'Mord und Ermittler'],
    'mind-games': ['Psychospiele', 'Wendungen und Unbehagen'],
    spies: ['Spionage', 'Agenten und Verschwörungen'],
    space: ['Weltraum', 'Raumschiffe und ferne Sterne'],
    magic: ['Magie', 'Zauberer und Märchen'],
    superheroes: ['Superhelden', 'Umhänge und Superkräfte'],
    adventure: ['Abenteuer', 'Große Reisen auf der Erde'],
    love: ['Liebesgeschichte', 'Romantik, keine Komödie'],
    'growing-up': ['Erwachsenwerden', 'Vom Kind zum Erwachsenen'],
    'true-story': ['Wahre Geschichte', 'Wirklich passiert'],
    'family-ties': ['Familienbande', 'Familie, Liebe und Verlust'],
    'time-twists': ['Zeitsprünge', 'Zeitreisen, andere Realitäten'],
    'dark-futures': ['Düstere Zukunft', 'Dystopien'],
    'ai-robots': ['KI und Roboter', 'Menschen und Maschinen'],
    'big-questions': ['Große Fragen', 'Leben, Erinnerung, Sinn'],
    ghosts: ['Geister', 'Spukhäuser'],
    slashers: ['Slasher', 'Ein Mörder geht um'],
    monsters: ['Monster', 'Kreaturen, groß und klein'],
    zombies: ['Zombies', 'Untote und Überlebende'],
  },
  story: {
    funny: ['Lustig', 'Viel zu lachen'],
    magic: ['Magie', 'Zauber und Märchen'],
    adventure: ['Abenteuer', 'Auf große Reise'],
    animals: ['Tiere', 'Mit Fell, mit Federn, mit Stimme'],
    songs: ['Lieder', 'Musik zum Mitsingen'],
  },
  style: { animated: ['Animiert'], real: ['Echte Schauspieler'] },
  length: { short: ['Bis 1h45'], medium: ['Bis 2h15'] },
  era: { new: ['2020 bis heute'], modern: ['2000 bis 2019'], classic: ['Vor 2000'] },
  services: {},
};

/** A guide answer with its label and hint in the site's language. */
export function guideOptionText(question: GuideQuestionId, option: GuideOption): GuideOption {
  const text = german ? GUIDE_OPTIONS[question][option.slug] : undefined;
  return text ? { slug: option.slug, label: text[0], hint: text[1] } : option;
}

const SERVER_MESSAGES: Record<string, string> = {
  'Too many attempts. Wait a few minutes and try again.':
    'Zu viele Versuche. Warte ein paar Minuten und versuche es erneut.',
  'An account with this email already exists': 'Zu dieser E-Mail-Adresse gibt es schon ein Konto.',
  'Email or password is incorrect': 'E-Mail oder Passwort ist falsch.',
  'This title is not in the catalog': 'Dieser Film ist nicht im Katalog.',
  'The movie catalog is temporarily unavailable. Try again shortly.':
    'Der Filmkatalog ist vorübergehend nicht erreichbar. Versuche es gleich noch einmal.',
  "The movie catalog can't be reached right now. Try again in a moment.":
    'Der Filmkatalog ist gerade nicht erreichbar. Versuche es gleich noch einmal.',
  'TMDB has no such entry': 'TMDB kennt diesen Eintrag nicht.',
  'TMDB has no such person': 'TMDB kennt diese Person nicht.',
  'Sign in to do this': 'Melde dich dafür an.',
  'Enter a valid email address': 'Gib eine gültige E-Mail-Adresse ein.',
  'Use at most 128 characters': 'Verwende höchstens 128 Zeichen.',
};

/** Messages from the server and the form checks; null when German has no text for one. */
export function serverMessage(message: string): string | null {
  if (!german) return message;
  const minimum = /^Use at least (\d+) characters$/.exec(message);
  if (minimum) return `Verwende mindestens ${minimum[1]} Zeichen.`;
  return SERVER_MESSAGES[message] ?? null;
}
