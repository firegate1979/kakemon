import { describe, expect, it } from 'vitest';
import { BOSS_ID, WILD_IDS } from './monsters';
import { isStageDan, nextDan, nextPlayableDan, PLAYABLE_DANS, STAGE_ORDER, STAGES, START_DAN, stageOf } from './stages';

describe('しま（ステージ）の定義', () => {
  it('しまは 10こ。順番は 1 → 5 → 2 → 10 → 3 → 4 → 6 → 7 → 8 → 9', () => {
    expect(STAGE_ORDER).toEqual([1, 5, 2, 10, 3, 4, 6, 7, 8, 9]);
    expect(STAGES.map((s) => s.dan)).toEqual([1, 5, 2, 10, 3, 4, 6, 7, 8, 9]);
    expect(new Set(STAGE_ORDER).size).toBe(10);
    expect(STAGES.map((s) => s.name)).toEqual(['1のしま', '5のしま', '2のしま', '10のしま', '3のしま', '4のしま', '6のしま', '7のしま', '8のしま', '9のしま']);
  });

  it('いま あそべるのは 5のしま だけ（ぬしは ゴッチ・やせいは 12ひき）', () => {
    expect(PLAYABLE_DANS).toEqual([5]);
    expect(START_DAN).toBe(5);
    expect(stageOf(5)).toMatchObject({ dan: 5, name: '5のしま', playable: true, bossId: BOSS_ID });
    expect(stageOf(5).wildIds).toEqual(WILD_IDS);
    for (const s of STAGES.filter((x) => x.dan !== 5)) {
      expect(s.playable).toBe(false);
      expect(s.bossId).toBeNull();
      expect(s.wildIds).toEqual([]);
    }
  });

  it('順番で 次の しま（9のしまが さいご）', () => {
    expect(nextDan(1)).toBe(5);
    expect(nextDan(5)).toBe(2);
    expect(nextDan(2)).toBe(10);
    expect(nextDan(10)).toBe(3);
    expect(nextDan(8)).toBe(9);
    expect(nextDan(9)).toBeNull();
    // 次の「あそべる」しまは まだ ない
    expect(nextPlayableDan(5)).toBeNull();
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
