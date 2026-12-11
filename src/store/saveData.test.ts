import { describe, expect, it } from 'vitest';
import { initialMastery } from '../engine/mastery';
import { freshSave, hasSaveData, mergeSave, type SaveData } from './saveData';

const entry = (kizuna = 0) => ({ count: 1, kizuna, shiny: false });

/** Phase 0 のころの セーブ（party・天井カウンターが まだない）。 */
function phase0Save(collection: SaveData['collection']): Partial<SaveData> {
  const { party: _party, sinceRare: _r, sinceSuper: _s, dailyDay: _d, dailyTickets: _t, stamps: _st, shinyBoost: _b, ...old } = freshSave();
  return { ...old, partner: 'fire', introDone: true, sessionCount: 4, medals: 35, totalMedals: 120, collection, dupStreak: 1, gachaCount: 3 };
}

/** きょうの ガチャが 入る前（Phase 0.5）の セーブ。 */
function phase05Save(): Partial<SaveData> {
  const { dailyDay: _d, dailyTickets: _t, stamps: _s, shinyBoost: _b, ...old } = freshSave();
  return {
    ...old,
    partner: 'water',
    partnerStage: 2,
    introDone: true,
    sessionCount: 12,
    medals: 45,
    totalMedals: 300,
    collection: { hitoden: entry(1), hanago: { count: 2, kizuna: 1, shiny: true } },
    party: ['hanago'],
    dupStreak: 1,
    gachaCount: 9,
    sinceRare: 3,
    sinceSuper: 8,
    bossUnlocked: true,
    bossDefeated: true,
  };
}

describe('きょうの ガチャ: むかしのセーブとの 互換', () => {
  it('まっさらな データ: チケット0・スタンプ0・いろちがい かくてい なし', () => {
    expect(freshSave()).toMatchObject({ dailyDay: '', dailyTickets: 0, stamps: 0, shinyBoost: false });
  });

  it('きょうの ガチャが ない むかしのセーブ: すすみ具合は そのまま、4つの項目は はじめの値', () => {
    const old = phase05Save();
    expect('stamps' in old).toBe(false);
    const save = mergeSave(old);
    expect(save).toMatchObject({
      partner: 'water',
      partnerStage: 2,
      sessionCount: 12,
      medals: 45,
      totalMedals: 300,
      party: ['hanago'],
      dupStreak: 1,
      gachaCount: 9,
      sinceRare: 3,
      sinceSuper: 8,
      bossDefeated: true,
    });
    expect(save.collection).toEqual(old.collection);
    expect(save).toMatchObject({ dailyDay: '', dailyTickets: 0, stamps: 0, shinyBoost: false });
  });

  it('Phase 0 の セーブ（なかま・天井も ない）でも そのまま つづきから', () => {
    const save = mergeSave(phase0Save({ hitoden: entry() }));
    expect(save).toMatchObject({ medals: 35, party: ['hitoden'], dailyDay: '', dailyTickets: 0, stamps: 0, shinyBoost: false });
  });

  it('いまのセーブ: チケット・スタンプ・日付・いろちがい かくていは そのまま', () => {
    const save = mergeSave({ ...freshSave(), dailyDay: '2026-12-12', dailyTickets: 2, stamps: 9, shinyBoost: true });
    expect(save).toMatchObject({ dailyDay: '2026-12-12', dailyTickets: 2, stamps: 9, shinyBoost: true });
  });

  it('こわれた 値は きれいにする（チケットは 0〜3・スタンプは 0以上の整数）', () => {
    const fix = (over: Record<string, unknown>) => mergeSave({ ...freshSave(), ...(over as Partial<SaveData>) });
    expect(fix({ dailyTickets: 99 }).dailyTickets).toBe(3);
    expect(fix({ dailyTickets: -1 }).dailyTickets).toBe(0);
    expect(fix({ dailyTickets: 1.9 }).dailyTickets).toBe(1);
    expect(fix({ dailyTickets: '2' }).dailyTickets).toBe(0);
    expect(fix({ stamps: Number.NaN }).stamps).toBe(0);
    expect(fix({ stamps: -5 }).stamps).toBe(0);
    expect(fix({ stamps: 12.6 }).stamps).toBe(12);
    expect(fix({ dailyDay: 20261212 }).dailyDay).toBe('');
    expect(fix({ dailyDay: 'きのう' }).dailyDay).toBe('');
    expect(fix({ dailyDay: null }).dailyDay).toBe('');
    expect(fix({ shinyBoost: 'yes' }).shinyBoost).toBe(false);
    expect(fix({ shinyBoost: 1 }).shinyBoost).toBe(false);
  });
});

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
    // キズナが高い ハナゴ（❤）→ ちがう ロールの子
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

  it('ぬしは たおした あとだけ なかまに できる（たおす前の セーブに いたら 外す）', () => {
    const collection = { hitoden: entry(), hanago: entry() };
    const load = (bossDefeated: boolean) => mergeSave({ ...freshSave(), collection, bossDefeated, party: ['gotchi', 'hanago'] }).party;
    expect(load(true)).toEqual(['gotchi', 'hanago']);
    expect(load(false)).toEqual(['hanago']);
    // ガチャの コレクションには ぬしを 足さない
    expect(mergeSave({ ...freshSave(), collection, bossDefeated: true }).collection).toEqual(collection);
  });

  it('てきの つよさ: むかしのセーブ・こわれた 値は「ふつう」', () => {
    expect(freshSave().difficulty).toBe('normal');
    const { difficulty: _d, ...old } = freshSave();
    expect(mergeSave(old).difficulty).toBe('normal');
    expect(mergeSave({ ...freshSave(), difficulty: 'easy' }).difficulty).toBe('easy');
    expect(mergeSave({ ...freshSave(), difficulty: 'hard' as SaveData['difficulty'] }).difficulty).toBe('normal');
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
        'dailyDay',
        'dailyTickets',
        'difficulty',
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
        'shinyBoost',
        'sinceRare',
        'sinceSuper',
        'stamps',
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
