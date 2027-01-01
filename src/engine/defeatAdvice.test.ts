import { describe, expect, it } from 'vitest';
import { guardAdvice, missingGuardTypes, selectDefeatAdvice } from './defeatAdvice';

describe('あいぼうの作戦', () => {
  const recommendation = { party: ['hanago', 'koinobon'], improvement: 0.25 };
  const backup = { emptySlot: false, quickRate: 0.2, skillsUnused: true };
  it('selects one action in priority order and ignores a team that does not improve the forecast', () => {
    const all = { ...backup, recommendation, fusionId: 'hanago', shopItem: 'こおりのハンマー' };
    expect(selectDefeatAdvice({ ...all, emptySlot: true })).toEqual({ kind: 'party' });
    expect(selectDefeatAdvice(all)).toEqual({ kind: 'recommend', party: recommendation.party });
    expect(selectDefeatAdvice({ ...all, recommendation: { ...recommendation, improvement: 0 } })).toEqual({ kind: 'fusion', id: 'hanago' });
    expect(selectDefeatAdvice({ ...backup, shopItem: all.shopItem })).toEqual({ kind: 'shop', name: all.shopItem });
    expect(selectDefeatAdvice(backup)).toEqual({ kind: 'practice' });
    expect(selectDefeatAdvice({ ...backup, quickRate: 0.3 })).toEqual({ kind: 'skill' });
    expect(selectDefeatAdvice({ ...backup, quickRate: 0.3, skillsUnused: false })).toEqual({ kind: 'retry' });
  });
});

it('prioritizes guard coverage after HP loss, then points to an unlocked source island', () => {
  const missing = missingGuardTypes('ほのお', ['みず'], ['みず', 'みず', 'ひかり']);
  expect(missing).toEqual(['くさ']);
  expect(missingGuardTypes('くさ', [], ['みず', 'ひかり'])).toEqual([]);
  const guard = guardAdvice(missing, ['rocchi', 'nijihanako'], () => true);
  expect(selectDefeatAdvice({ emptySlot: true, quickRate: 0, skillsUnused: true, cause: 'hp', guardAdvice: guard }))
    .toEqual({ kind: 'guard', id: 'nijihanako', type: 'くさ' });
  expect(guardAdvice(missing, ['rocchi'], (dan) => dan <= 7)).toEqual({ kind: 'scout', dan: 7, type: 'くさ' });
});

it('prioritizes higher-answer specials and team power after an accurate 18-question loss', () => {
  const loss = { emptySlot: true, quickRate: 0, skillsUnused: false, cause: 'limit' as const, firstTryRate: 16 / 18 };
  expect(selectDefeatAdvice({ ...loss, burstAvailable: true, specialUsed: false })).toEqual({ kind: 'big-special', burst: true });
  expect(selectDefeatAdvice({ ...loss, specialUsed: true, fusionId: 'hanago' })).toEqual({ kind: 'fusion', id: 'hanago' });
  expect(selectDefeatAdvice({ ...loss, specialUsed: true })).toEqual({ kind: 'power' });
});
