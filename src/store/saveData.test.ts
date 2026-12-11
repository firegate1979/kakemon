import { describe, expect, it } from 'vitest';
import { initialMastery } from '../engine/mastery';
import { freshSave, hasSaveData, mergeSave, type SaveData } from './saveData';

const entry = (kizuna = 0) => ({ count: 1, kizuna, shiny: false });

/** Phase 0 のころの セーブ（party・天井カウンターが まだない）。 */
function phase0Save(collection: SaveData['collection']): Partial<SaveData> {
  const { party: _party, sinceRare: _r, sinceSuper: _s, ...old } = freshSave();
  return { ...old, partner: 'fire', introDone: true, sessionCount: 4, medals: 35, totalMedals: 120, collection, dupStreak: 1, gachaCount: 3 };
}

describe('セーブデータの後方互換', () => {
  it('はじめての時は まっさらな データ（なかまなし・天井カウンター0）', () => {
    expect(mergeSave(null)).toEqual(freshSave());
    expect(mergeSave(undefined)).toEqual(freshSave());
    expect(freshSave()).toMatchObject({ party: [], sinceRare: 0, sinceSuper: 0, medals: 0, collection: {} });
  });

  it('むかしのセーブ: すすみ具合は そのまま、もっている子から おすすめの なかまが ならぶ', () => {
    const save = mergeSave(phase0Save({ hitoden: entry(), hanago: entry(2), tebukuron: entry() }));
    expect(save).toMatchObject({ partner: 'fire', introDone: true, sessionCount: 4, medals: 35, totalMedals: 120, dupStreak: 1, gachaCount: 3 });
    expect(save.collection).toEqual({ hitoden: entry(), hanago: entry(2), tebukuron: entry() });
    // キズナが高い ハナゴ（メダル）→ ちがう わざの子
    expect(save.party).toEqual(['hanago', 'hitoden']);
    expect(save.sinceRare).toBe(0);
    expect(save.sinceSuper).toBe(0);
  });

  it('むかしのセーブで だれも いなければ なかまは 空', () => {
    expect(mergeSave(phase0Save({})).party).toEqual([]);
    expect(mergeSave(phase0Save({ chikutan: entry() })).party).toEqual(['chikutan']);
  });

  it('いまのセーブ: えらんだ なかまは そのまま（空に したのも そのまま）', () => {
    const collection = { hitoden: entry(), hanago: entry(), ryusei: entry() };
    expect(mergeSave({ ...freshSave(), collection, party: ['hitoden', 'hanago'] }).party).toEqual(['hitoden', 'hanago']);
    expect(mergeSave({ ...freshSave(), collection, party: [] }).party).toEqual([]);
    expect(mergeSave({ ...freshSave(), collection, party: ['ryusei'] }).party).toEqual(['ryusei']);
  });

  it('こわれた なかまデータは きれいにする（もっていない子・知らない id・重複・3体目）', () => {
    const collection = { hitoden: entry(), hanago: entry() };
    const broken = (party: unknown) => mergeSave({ ...freshSave(), collection, party: party as SaveData['party'] }).party;
    expect(broken(['ryusei', 'hitoden'])).toEqual(['hitoden']);
    expect(broken(['gotchi', 'homuri', 'hanago'])).toEqual(['hanago']);
    expect(broken(['hitoden', 'hitoden', 'hanago', 'hanago'])).toEqual(['hitoden', 'hanago']);
    expect(broken('hitoden')).toEqual([]);
    expect(broken(null)).toEqual([]);
  });

  it('天井カウンターは 0以上の整数に そろえる', () => {
    expect(mergeSave({ ...freshSave(), sinceRare: 3, sinceSuper: 8 })).toMatchObject({ sinceRare: 3, sinceSuper: 8 });
    const odd = mergeSave({ ...freshSave(), sinceRare: -2, sinceSuper: Number.NaN });
    expect(odd).toMatchObject({ sinceRare: 0, sinceSuper: 0 });
    expect(mergeSave({ ...freshSave(), sinceRare: 2.7 }).sinceRare).toBe(2);
    expect(mergeSave({ ...freshSave(), sinceRare: '4' as unknown as number }).sinceRare).toBe(0);
  });

  it('おぼえ度は 足りない だんを うめる', () => {
    const mastery = initialMastery();
    mastery[3] = { level: 2, levelSession: 2, seen: 3, correct: 3, wrong: 0 };
    const partial = { 3: mastery[3] } as SaveData['mastery'];
    const save = mergeSave({ ...freshSave(), mastery: partial });
    expect(save.mastery[3].level).toBe(2);
    expect(Object.keys(save.mastery)).toHaveLength(9);
    expect(save.mastery[7]).toEqual(initialMastery()[7]);
  });

  it('個人情報の項目は ふえていない（端末の外に出すものは ない）', () => {
    expect(Object.keys(freshSave()).sort()).toEqual(
      [
        'bossDefeated',
        'bossUnlocked',
        'collection',
        'dupStreak',
        'gachaCount',
        'introDone',
        'log',
        'mastery',
        'medals',
        'partner',
        'partnerStage',
        'party',
        'reducedFx',
        'sessionCount',
        'sinceRare',
        'sinceSuper',
        'totalMedals',
      ].sort(),
    );
  });

  it('hasSaveData は あいぼう選択済みかどうかで セーブの有無を判定する', () => {
    expect(hasSaveData(freshSave())).toBe(false);
    expect(hasSaveData({ ...freshSave(), reducedFx: true })).toBe(false);
    expect(hasSaveData({ ...freshSave(), partner: 'fire', introDone: false })).toBe(true);
    expect(hasSaveData({ ...freshSave(), partner: 'fire', introDone: true })).toBe(true);
  });
});
