import { describe, expect, it } from 'vitest';
import { answerSummary, answersFromQuery, answersToQuery, shortRuntime } from '@/lib/guide';

describe('movie guide address', () => {
  it('survives a round trip', () => {
    const answers = {
      who: 'adults',
      mood: 'think',
      kind: 'time-twists',
      length: 'medium',
      era: 'any',
      services: ['netflix', 'prime'],
    };
    const query = answersToQuery(answers);
    expect(query['services']).toBe('netflix.prime');
    expect(answersFromQuery(query as Record<string, string>)).toEqual(answers);
    expect(answersToQuery({ who: 'kids', services: [] })).toEqual({ who: 'kids', services: 'any' });
    expect(answersFromQuery({ services: 'any' })).toEqual({ services: [] });
  });

  it('ignores what it does not know', () => {
    expect(answersFromQuery({ who: 'aliens', mood: ['think', 'laugh'], x: '1' })).toEqual({});
  });

  it('names the answers, including skipped ones', () => {
    expect(
      answerSummary({ who: 'kids', story: 'any', style: 'real', services: [] }).map((a) => a.text),
    ).toEqual(['Kids 6 to 11', 'Any story', 'Real actors', 'Anywhere']);
  });

  it('formats lengths', () => {
    expect(shortRuntime(127)).toBe('2h07');
  });
});
