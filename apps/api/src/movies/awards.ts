import type { AwardsDto } from '@ratemix/shared';

const HEADLINE = /^(won|nominated for)\s+\d+\s+\S.*$/i;
const count = (text: string, noun: RegExp) => {
  const match = new RegExp(`(\\d+)\\s+${noun.source}`, 'i').exec(text);
  return match ? Number(match[1]) : null;
};

/**
 * Splits IMDb's awards summary, e.g. "Won 4 Oscars. 160 wins & 220 nominations total", into the
 * headline award and the totals. Summaries without totals ("Won 1 Oscar.") keep only the headline.
 */
export function toAwardsDto(text: string | null | undefined): AwardsDto | null {
  const summary = text?.trim();
  if (!summary || summary === 'N/A') return null;
  const sentences = summary
    .split(/\.\s*/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const headline = sentences.find((sentence) => HEADLINE.test(sentence)) ?? null;
  const totals = sentences.find(
    (sentence) => sentence !== headline && /\bwins?\b|\bnominations?\b/i.test(sentence),
  );
  const wins = totals ? count(totals, /wins?\b/) : null;
  const nominations = totals ? count(totals, /nominations?\b/) : null;
  return {
    headline,
    headlineWon: headline ? /^won\b/i.test(headline) : false,
    wins,
    nominations,
    text: summary,
  };
}
