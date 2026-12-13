import { describe, expect, it } from 'vitest';
import { BOSS_ID, BOSS_IDS, WILD_5, WILD_IDS } from './monsters';
import { CONTINENT_ORDER, FIRST_ISLAND_ORDER, homeDanOf, isStageDan, LEGACY_DAN, nextDan, nextPlayableDan, PLAYABLE_DANS, prevDan, STAGE_ORDER, STAGES, START_DAN, stageOf } from './stages';

describe('しま（ステージ）の定義', () => {
  it('ちずの 2ページに 19しまが じゅんばんに ならぶ', () => {
    expect(FIRST_ISLAND_ORDER).toEqual([1, 10, 5, 2, 3, 4, 6, 7, 8, 9]);
    expect(CONTINENT_ORDER).toEqual([11, 12, 15, 13, 14, 16, 18, 17, 19]);
    expect(STAGES.map((s) => s.dan)).toEqual([...FIRST_ISLAND_ORDER, ...CONTINENT_ORDER]);
    expect(new Set(STAGE_ORDER).size).toBe(19);
    expect(STAGES.map((s) => s.name)).toEqual(STAGE_ORDER.map((dan) => `${dan}のしま`));
  });

  it('19しまが あそべる（1のしまから はじまる）', () => {
    expect(PLAYABLE_DANS).toEqual(STAGE_ORDER);
    expect(START_DAN).toBe(1);
    expect(LEGACY_DAN).toBe(5);
    expect(stageOf(5)).toMatchObject({ dan: 5, name: '5のしま', playable: true, bossId: BOSS_ID, type: 'ひかり', theme: 'hoshi' });
    expect(stageOf(5).wildIds).toEqual(WILD_5);
    expect(stageOf(1)).toMatchObject({ place: 'いっぽんすぎの おか', type: 'くさ', theme: 'oka', bossId: 'icchi' });
    expect(stageOf(2)).toMatchObject({ place: 'ふたごの はま', type: 'みず', theme: 'hama', bossId: 'nicchi' });
    expect(stageOf(10)).toMatchObject({ place: 'じゅうじゅう かざん', type: 'ほのお', theme: 'kazan', bossId: 'jucchi' });
    expect(stageOf(3)).toMatchObject({ place: 'みつばの もり', type: 'くさ', theme: 'mori', bossId: 'sacchi' });
    expect(stageOf(4)).toMatchObject({ place: 'しずかな みずうみ', type: 'みず', theme: 'mizuumi', bossId: 'yocchi' });
    expect(stageOf(6)).toMatchObject({ place: 'ろっかく どうくつ', type: 'ほのお', theme: 'doukutsu', bossId: 'rocchi' });
    expect(stageOf(7)).toMatchObject({ place: 'なないろ はなぞの', type: 'くさ', theme: 'hanazono', bossId: 'nanacchi' });
    expect(stageOf(8)).toMatchObject({ place: 'はっぽんあしの うみ', type: 'みず', theme: 'umi', bossId: 'hacchi' });
    expect(stageOf(9)).toMatchObject({ place: 'きゅうびの とうげ', type: 'ほのお', theme: 'touge', bossId: 'kyucchi' });
    for (const s of STAGES) {
      if (PLAYABLE_DANS.includes(s.dan)) {
        expect(s.bossId).not.toBeNull();
        expect(s.theme).not.toBe('moya');
      } else {
        expect(s).toMatchObject({ playable: false, bossId: null, theme: 'moya', wildIds: [] });
      }
    }
  });

  it('ビルダーの 9しまは やせい 7ひき ＋ ぬし 1ぴき。どの子も 1つの しまに だけ いる', () => {
    for (const dan of [1, 2, 10, 3, 4, 6, 7, 8, 9]) {
      expect(stageOf(dan).wildIds, `${dan}のしま`).toHaveLength(7);
      expect(stageOf(dan).bossId).not.toBeNull();
    }
    const all = STAGES.flatMap((s) => [...s.wildIds, ...(s.bossId ? [s.bossId] : [])]);
    expect(new Set(all).size).toBe(all.length);
    expect(STAGES.flatMap((s) => s.wildIds).sort()).toEqual([...WILD_IDS].sort());
    expect(STAGES.flatMap((s) => (s.bossId ? [s.bossId] : [])).sort()).toEqual([...BOSS_IDS].sort());
    expect(homeDanOf('hitoden')).toBe(5);
    expect(homeDanOf('suginoo')).toBe(1);
    expect(homeDanOf('nicchi')).toBe(2);
    expect(homeDanOf('yocchi')).toBe(4);
    expect(homeDanOf('kyucchi')).toBe(9);
    expect(homeDanOf('hibaby')).toBeNull();
  });

  it('順番で 次の しま・前の しま（11のしまから たいりく）', () => {
    expect(nextDan(1)).toBe(10);
    expect(nextDan(5)).toBe(2);
    expect(nextDan(2)).toBe(3);
    expect(nextDan(10)).toBe(5);
    expect(nextDan(3)).toBe(4);
    expect(nextDan(4)).toBe(6);
    expect(nextDan(6)).toBe(7);
    expect(nextDan(7)).toBe(8);
    expect(nextDan(8)).toBe(9);
    expect(nextDan(9)).toBe(11);
    expect(nextDan(19)).toBeNull();
    // おさらいは 前の しまから（さいしょの しまには ない）
    expect(prevDan(1)).toBeNull();
    expect(prevDan(5)).toBe(10);
    expect(prevDan(2)).toBe(5);
    expect(prevDan(10)).toBe(1);
    expect(prevDan(3)).toBe(2);
    expect(prevDan(4)).toBe(3);
    expect(prevDan(6)).toBe(4);
    expect(prevDan(7)).toBe(6);
    expect(prevDan(8)).toBe(7);
    expect(prevDan(9)).toBe(8);
    // ぬしを たおすと ひらく 次の「あそべる」しま（19のしままで）
    expect(nextPlayableDan(1)).toBe(10);
    expect(nextPlayableDan(5)).toBe(2);
    expect(nextPlayableDan(2)).toBe(3);
    expect(nextPlayableDan(10)).toBe(5);
    expect(nextPlayableDan(3)).toBe(4);
    expect(nextPlayableDan(4)).toBe(6);
    expect(nextPlayableDan(6)).toBe(7);
    expect(nextPlayableDan(7)).toBe(8);
    expect(nextPlayableDan(8)).toBe(9);
    expect(prevDan(11)).toBe(9);
    expect(nextPlayableDan(9)).toBe(11);
    expect(nextPlayableDan(11)).toBe(12);
    expect(nextPlayableDan(12)).toBe(15);
    expect(nextPlayableDan(15)).toBe(13);
    expect(nextPlayableDan(13)).toBe(14);
    expect(nextPlayableDan(14)).toBe(16);
    expect(nextPlayableDan(16)).toBe(18);
    expect(nextPlayableDan(18)).toBe(17);
    expect(nextPlayableDan(17)).toBe(19);
    expect(nextPlayableDan(19)).toBeNull();
  });

  it('知らない だんは しまでは ない', () => {
    expect(isStageDan(5)).toBe(true);
    expect(isStageDan(10)).toBe(true);
    expect(isStageDan(0)).toBe(false);
    expect(isStageDan(11)).toBe(true);
    expect(isStageDan(20)).toBe(false);
    expect(isStageDan('5')).toBe(false);
    expect(() => stageOf(20)).toThrow();
  });
});
