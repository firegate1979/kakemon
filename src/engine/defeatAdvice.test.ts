import { describe, expect, it } from 'vitest';
import { selectDefeatAdvice } from './defeatAdvice';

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
