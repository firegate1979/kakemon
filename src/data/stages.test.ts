import { describe, expect, it } from 'vitest';
import { BOSS_ID, BOSS_IDS, WILD_5, WILD_IDS } from './monsters';
import { homeDanOf, isStageDan, LEGACY_DAN, nextDan, nextPlayableDan, PLAYABLE_DANS, prevDan, STAGE_ORDER, STAGES, START_DAN, stageOf } from './stages';

describe('しま（ステージ）の定義', () => {
  it('しまは 10こ。順番は 1 → 5 → 2 → 10 → 3 → 4 → 6 → 7 → 8 → 9', () => {
    expect(STAGE_ORDER).toEqual([1, 5, 2, 10, 3, 4, 6, 7, 8, 9]);
    expect(STAGES.map((s) => s.dan)).toEqual([1, 5, 2, 10, 3, 4, 6, 7, 8, 9]);
    expect(new Set(STAGE_ORDER).size).toBe(10);
    expect(STAGES.map((s) => s.name)).toEqual(['1のしま', '5のしま', '2のしま', '10のしま', '3のしま', '4のしま', '6のしま', '7のしま', '8のしま', '9のしま']);
  });

  it('いま あそべるのは 1・5・2・10・3 の 5しま（1のしまから はじまる。のこりは まだ モヤの 中）', () => {
    expect(PLAYABLE_DANS).toEqual([1, 5, 2, 10, 3]);
    expect(START_DAN).toBe(1);
    expect(LEGACY_DAN).toBe(5);
    expect(stageOf(5)).toMatchObject({ dan: 5, name: '5のしま', playable: true, bossId: BOSS_ID, type: 'ひかり', theme: 'hoshi' });
    expect(stageOf(5).wildIds).toEqual(WILD_5);
    expect(stageOf(1)).toMatchObject({ place: 'いっぽんすぎの おか', type: 'くさ', theme: 'oka', bossId: 'icchi' });
    expect(stageOf(2)).toMatchObject({ place: 'ふたごの はま', type: 'みず', theme: 'hama', bossId: 'nicchi' });
    expect(stageOf(10)).toMatchObject({ place: 'じゅうじゅう かざん', type: 'ほのお', theme: 'kazan', bossId: 'jucchi' });
    expect(stageOf(3)).toMatchObject({ place: 'みつばの もり', type: 'くさ', theme: 'mori', bossId: 'sacchi' });
    for (const s of STAGES.filter((x) => ![1, 5, 2, 10, 3].includes(x.dan))) {
      expect(s.playable).toBe(false);
      expect(s.bossId).toBeNull();
      expect(s.wildIds).toEqual([]);
      expect(s.theme).toBe('moya');
    }
  });

  it('あたらしい 4しまは やせい 7ひき ＋ ぬし 1ぴき。どの子も 1つの しまに だけ いる', () => {
    for (const dan of [1, 2, 10, 3]) {
      expect(stageOf(dan).wildIds, `${dan}のしま`).toHaveLength(7);
      expect(stageOf(dan).bossId).not.toBeNull();
    }
    const all = STAGES.flatMap((s) => [...s.wildIds, ...(s.bossId ? [s.bossId] : [])]);
    expect(new Set(all).size).toBe(all.length);
    expect(STAGES.flatMap((s) => s.wildIds).sort()).toEqual([...WILD_IDS].sort());
    expect(STAGES.flatMap((s) => (s.bossId ? [s.bossId] : []))).toEqual(BOSS_IDS);
    expect(homeDanOf('hitoden')).toBe(5);
    expect(homeDanOf('suginoo')).toBe(1);
    expect(homeDanOf('nicchi')).toBe(2);
    expect(homeDanOf('hibaby')).toBeNull();
  });

  it('順番で 次の しま・前の しま（9のしまが さいご）', () => {
    expect(nextDan(1)).toBe(5);
    expect(nextDan(5)).toBe(2);
    expect(nextDan(2)).toBe(10);
    expect(nextDan(10)).toBe(3);
    expect(nextDan(8)).toBe(9);
    expect(nextDan(9)).toBeNull();
    // おさらいは 前の しまから（さいしょの しまには ない）
    expect(prevDan(1)).toBeNull();
    expect(prevDan(5)).toBe(1);
    expect(prevDan(2)).toBe(5);
    expect(prevDan(10)).toBe(2);
    expect(prevDan(3)).toBe(10);
    // ぬしを たおすと ひらく 次の「あそべる」しま（3のしまの 先は まだ ない）
    expect(nextPlayableDan(1)).toBe(5);
    expect(nextPlayableDan(5)).toBe(2);
    expect(nextPlayableDan(2)).toBe(10);
    expect(nextPlayableDan(10)).toBe(3);
    expect(nextPlayableDan(3)).toBeNull();
  });

  it('知らない だんは しまでは ない', () => {
    expect(isStageDan(5)).toBe(true);
    expect(isStageDan(10)).toBe(true);
    expect(isStageDan(0)).toBe(false);
    expect(isStageDan(11)).toBe(false);
    expect(isStageDan('5')).toBe(false);
    expect(() => stageOf(11)).toThrow();
  });
});
