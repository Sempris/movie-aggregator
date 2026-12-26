import { describe, expect, it } from 'vitest';
import {
  GUIDE_AUDIENCES,
  cleanGuideAnswers,
  guideInput,
  guideKinds,
  guideMoods,
  guideQuestions,
  nextGuideQuestion,
} from '../guide';

describe('movie guide questions', () => {
  it('asks adults and teens six questions, children four', () => {
    expect(guideQuestions({ who: 'adults' })).toHaveLength(6);
    expect(guideQuestions({ who: 'teens' })).toHaveLength(6);
    expect(guideQuestions({ who: 'kids' })).toEqual(['who', 'story', 'style', 'services']);
    expect(guideQuestions({ who: 'little-kids' })).toHaveLength(4);
  });

  it('skips the question about kinds when the mood was skipped', () => {
    expect(guideQuestions({ who: 'adults', mood: 'any' })).not.toContain('kind');
  });

  it('hides the scary mood and mind games from teens', () => {
    expect(guideMoods('adults').map((mood) => mood.slug)).toContain('scared');
    expect(guideMoods('teens').map((mood) => mood.slug)).not.toContain('scared');
    expect(guideKinds('adults', 'edge')).toHaveLength(4);
    expect(guideKinds('teens', 'edge').map((kind) => kind.slug)).not.toContain('mind-games');
    expect(guideKinds('teens', 'scared')).toEqual([]);
  });

  it('walks through the questions in order until the results', () => {
    expect(nextGuideQuestion({})).toBe('who');
    expect(nextGuideQuestion({ who: 'adults', mood: 'think' })).toBe('kind');
    expect(nextGuideQuestion({ who: 'kids', story: 'magic', style: 'any' })).toBe('services');
    expect(nextGuideQuestion({ who: 'kids', story: 'any', style: 'any', services: [] })).toBe(null);
  });

  it('forgets answers that no longer fit', () => {
    const answers = { who: 'adults', mood: 'scared', kind: 'ghosts', length: 'short' };
    expect(cleanGuideAnswers(answers)).toEqual(answers);
    expect(cleanGuideAnswers({ ...answers, who: 'teens' })).toEqual({
      who: 'teens',
      length: 'short',
    });
    expect(cleanGuideAnswers({ ...answers, who: 'kids' })).toEqual({ who: 'kids' });
    expect(cleanGuideAnswers({ who: 'adults', mood: 'think', kind: 'ghosts' })).toEqual({
      who: 'adults',
      mood: 'think',
    });
    expect(cleanGuideAnswers({ services: ['nope'] })).toEqual({});
    expect(cleanGuideAnswers({ services: ['prime', 'netflix', 'nope'] })).toEqual({
      services: ['netflix', 'prime'],
    });
  });

  it('rejects answers that would quietly change the search, above all the age limit', () => {
    expect(guideInput.safeParse({ who: 'teens', mood: 'think' }).success).toBe(true);
    expect(guideInput.safeParse({}).success).toBe(true);
    expect(guideInput.safeParse({ who: 'kidz' }).success).toBe(false);
    expect(guideInput.safeParse({ who: 'teens', mood: 'scared' }).success).toBe(false);
    expect(guideInput.safeParse({ who: 'kids', mood: 'laugh' }).success).toBe(false);
    expect(guideInput.safeParse({ services: ['netflix', 'nope'] }).success).toBe(false);
  });

  it('gives every audience under 16 an age limit', () => {
    expect(GUIDE_AUDIENCES.map((audience) => audience.maxFsk)).toEqual([null, '12', '6', '0']);
  });
});
