import { describe, expect, it } from 'vitest';
import { STAGE_ORDER } from '../data/stages';
import { initialMastery } from '../engine/mastery';
import type { MasteryMap } from '../engine/types';
import { questCleared } from '../engine/quest';
import { bossOpen, defeatedBossIds, freshSave, hasSaveData, introSeen, masteryOf, mergeSave, openDans, partyMine, questWalls, SAVE_VERSION, stageProgress, sugorokuNodeOf, wallLosses, type SavedData, type SaveData } from './saveData';

const entry = (kizuna = 0) => ({ count: 1, kizuna, shiny: false });
/** 読みこんだ あとの 1ぴきぶん（もっている子には「であった」しるしが つく）。 */
const loaded = (kizuna = 0, count = 1, shiny = false) => ({ count, kizuna, shiny, seen: true });

/**
 * しまごとに なる前（v1）の セーブ そのまま: おぼえ度は mastery ひとつ、ぬしは bossUnlocked / bossDefeated。
 * masteryByDan・stages・currentDan・evoPoints・lastFusion・seen は まだ ない。
 */
function v1Fresh() {
  return {
    partner: null as SaveData['partner'],
    partnerStage: 1 as const,
    introDone: false,
    mastery: initialMastery(),
    sessionCount: 0,
    medals: 0,
    totalMedals: 0,
    collection: {} as SaveData['collection'],
    dupStreak: 0,
    gachaCount: 0,
    bossUnlocked: false,
    bossDefeated: false,
    reducedFx: false,
    log: [] as SaveData['log'],
    party: [] as string[],
    difficulty: 'normal' as const,
    sinceRare: 0,
    sinceSuper: 0,
    dailyDay: '',
    dailyTickets: 0,
    stamps: 0,
    shinyBoost: false,
  };
}

/** Phase 0 のころの セーブ（party・天井カウンター・きょうの ガチャが まだない）。 */
function phase0Save(collection: SaveData['collection']): SavedData {
  const { party: _party, sinceRare: _r, sinceSuper: _s, dailyDay: _d, dailyTickets: _t, stamps: _st, shinyBoost: _b, difficulty: _df, ...old } = v1Fresh();
  return { ...old, partner: 'fire', introDone: true, sessionCount: 4, medals: 35, totalMedals: 120, collection, dupStreak: 1, gachaCount: 3 };
}

/** きょうの ガチャが 入る前（Phase 0.5）の セーブ。 */
function phase05Save(): SavedData {
  const { dailyDay: _d, dailyTickets: _t, stamps: _s, shinyBoost: _b, ...old } = v1Fresh();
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

/** がんばって すすめた v1 の セーブ（RPGバトル v1 まで あそんだ 子）。 */
function v1Played(): SavedData {
  const mastery: MasteryMap = initialMastery();
  for (let b = 1; b <= 9; b++) mastery[b] = { level: b <= 6 ? 2 : 1, levelSession: b, seen: 10 + b, correct: 8 + b, wrong: b % 3 };
  return {
    ...v1Fresh(),
    partner: 'grass',
    partnerStage: 2,
    introDone: true,
    mastery,
    sessionCount: 31,
    medals: 64,
    totalMedals: 512,
    collection: {
      hitoden: { count: 4, kizuna: 3, shiny: true },
      hanago: { count: 2, kizuna: 1, shiny: false },
      koinobon: { count: 1, kizuna: 0, shiny: false },
      ryusei: { count: 1, kizuna: 0, shiny: true },
    },
    dupStreak: 1,
    gachaCount: 22,
    bossUnlocked: true,
    bossDefeated: true,
    reducedFx: true,
    log: [{ at: 1765500000000, mode: 'adventure', total: 12, firstTry: 11, medals: 19, maxCombo: 9, seconds: 141 }],
    party: ['gotchi', 'ryusei'],
    difficulty: 'easy',
    sinceRare: 2,
    sinceSuper: 6,
    dailyDay: '2026-12-11',
    dailyTickets: 2,
    stamps: 13,
    shinyBoost: true,
  };
}

describe('しまごとの セーブ（1A）: むかしのセーブを なにも へらさずに うつす', () => {
  it('まっさらな データ: 10この しまが 順番どおり あり、1のしまだけ ひらいている', () => {
    const save = freshSave();
    expect(save.saveVersion).toBe(SAVE_VERSION);
    expect(save.saveVersion).toBe(SAVE_VERSION);
    expect(save.dice).toBe(0);
    expect(save.powerUp).toBe(false);
    expect(save.currentDan).toBe(1);
    expect(save.introDans).toEqual([]);
    expect(Object.keys(save.stages).map(Number).sort((a, b) => a - b)).toEqual([...STAGE_ORDER].sort((a, b) => a - b));
    for (const dan of STAGE_ORDER) {
      expect(save.stages[dan]).toEqual({ unlocked: dan === 1, bossUnlocked: false, bossDefeated: false });
      expect(save.masteryByDan[dan]).toEqual(initialMastery());
    }
    expect(save.evoPoints).toEqual({});
    expect(save.lastFusion).toBeNull();
  });

  it('v1 の セーブ: おぼえ度は 5のだんへ、ぬしの 記録は 5のしまへ（1つも かわらない）', () => {
    const old = v1Played();
    const save = mergeSave(old);
    // おぼえ度 9問ぶんが そのまま 5のだんに
    expect(save.masteryByDan[5]).toEqual(old.mastery);
    expect(masteryOf(save)).toEqual(old.mastery);
    // 5のしまは ひらいていて、ぬしは たおした まま
    expect(save.stages[5]).toEqual({ unlocked: true, bossUnlocked: true, bossDefeated: true, adventureStarted: true, landfallClaimed: true });
    expect(stageProgress(save)).toEqual({ unlocked: true, bossUnlocked: true, bossDefeated: true, adventureStarted: true, landfallClaimed: true });
    expect(save.currentDan).toBe(5);
    expect(defeatedBossIds(save)).toEqual(['gotchi']);
    // とびいしは 5のしまを おえている
    expect(save.introDans).toEqual([5]);
    expect(introSeen(save, 5)).toBe(true);
    expect(introSeen(save, 1)).toBe(false);
    // しまが ふえた: 1のしまも ひらいている。ゴッチを たおしているので 次の 2のしまも ひらく
    expect(save.stages[1]).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
    expect(save.stages[2]).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
    expect(openDans(save)).toEqual([1, 5, 2]);
    // ほかの しまは まっさら（まだ ひらいていない）
    for (const dan of STAGE_ORDER.filter((d) => ![1, 5, 2].includes(d))) {
      expect(save.stages[dan]).toEqual({ unlocked: false, bossUnlocked: false, bossDefeated: false });
    }
    for (const dan of STAGE_ORDER.filter((d) => d !== 5)) expect(save.masteryByDan[dan]).toEqual(initialMastery());
  });

  it('しまが ふえる まえの セーブ（v1・v2）: 1のしまと 5のしまが ひらいていて、5のしまから つづき', () => {
    // v1: ぬしを まだ たおしていない子
    const v1 = mergeSave({ ...v1Fresh(), partner: 'fire', introDone: true, sessionCount: 3 });
    expect(openDans(v1)).toEqual([1, 5]);
    expect(v1.currentDan).toBe(5);
    expect(v1.introDans).toEqual([5]);
    expect(v1.saveVersion).toBe(SAVE_VERSION);
    // v2: しまごとの かたち（5のしまだけ ひらいていた）
    const v2base = freshSave();
    const v2 = mergeSave({
      ...v2base,
      saveVersion: 2,
      partner: 'water',
      introDone: true,
      introDans: undefined,
      currentDan: 5,
      stages: { ...v2base.stages, 1: { unlocked: false, bossUnlocked: false, bossDefeated: false }, 5: { unlocked: true, bossUnlocked: true, bossDefeated: false } },
      masteryByDan: { ...v2base.masteryByDan, 5: { ...v2base.masteryByDan[5], 4: { level: 2, levelSession: 3, seen: 5, correct: 5, wrong: 0 } } },
    } as SavedData);
    expect(openDans(v2)).toEqual([1, 5]);
    expect(v2.currentDan).toBe(5);
    expect(v2.introDans).toEqual([5]);
    expect(v2.stages[5]).toEqual({ unlocked: true, adventureStarted: true, bossUnlocked: true, bossDefeated: false, wall3: true, wall6: true, sugorokuNode: 'n14' });
    expect(v2.masteryByDan[5][4].level).toBe(2);
    // とびいしが まだだった子は、5のしまの とびいしから
    const noIntro = mergeSave({ ...v1Fresh(), partner: 'grass', introDone: false });
    expect(noIntro.currentDan).toBe(5);
    expect(noIntro.introDans).toEqual([]);
    // あいぼうを えらぶ まえの セーブは まっさら（1のしまから）
    const empty = mergeSave(v1Fresh());
    expect(empty.currentDan).toBe(1);
    expect(openDans(empty)).toEqual([1]);
    // いまの かたち（v3）は いまいる しまの まま（もういちど 読んでも かわらない）
    const again = mergeSave({ ...v1, currentDan: 1 });
    expect(again.currentDan).toBe(1);
    expect(mergeSave(again)).toEqual(again);
  });

  it('v1 の セーブ: メダル・ガチャ・スタンプ・設定・記録・なかまは そのまま', () => {
    const old = v1Played();
    const save = mergeSave(old);
    expect(save).toMatchObject({
      partner: 'grass',
      partnerStage: 2,
      introDone: true,
      sessionCount: 31,
      medals: 64,
      totalMedals: 512,
      dupStreak: 1,
      gachaCount: 22,
      reducedFx: true,
      difficulty: 'easy',
      sinceRare: 2,
      sinceSuper: 6,
      dailyDay: '2026-12-11',
      dailyTickets: 2,
      stamps: 13,
      shinyBoost: true,
      party: ['gotchi', 'ryusei'],
    });
    expect(save.log).toEqual(old.log);
  });

  it('v1 の セーブ: かぶりの数（count）・キズナ・いろちがいは そのまま（かぶり分は がったいの そざいに なる）', () => {
    const save = mergeSave(v1Played());
    expect(save.collection).toEqual({
      hitoden: loaded(3, 4, true),
      hanago: loaded(1, 2),
      koinobon: loaded(),
      ryusei: loaded(0, 1, true),
    });
    // ぬしは コレクションには 足さない（たおした しるしで なかまに できる）
    expect(partyMine(save).gotchi?.count).toBe(1);
    expect(save.collection.gotchi).toBeUndefined();
  });

  it('v1 の 項目（mastery・bossUnlocked・bossDefeated）は 新しい セーブには のこさない', () => {
    const save = mergeSave(v1Played()) as unknown as Record<string, unknown>;
    expect('mastery' in save).toBe(false);
    expect('bossUnlocked' in save).toBe(false);
    expect('bossDefeated' in save).toBe(false);
  });

  it('うつした あと もういちど 読んでも かわらない（なんど ひらいても 同じ）', () => {
    const once = mergeSave(v1Played());
    expect(mergeSave(once)).toEqual(once);
    expect(mergeSave(JSON.parse(JSON.stringify(once)) as SavedData)).toEqual(once);
  });

  it('ぬしが まだの v1 セーブ: 5のしまは ひらいていて、ぬしは とじた まま', () => {
    const save = mergeSave({ ...v1Fresh(), partner: 'fire', introDone: true, sessionCount: 2 });
    expect(save.stages[5]).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
    const unlocked = mergeSave({ ...v1Fresh(), partner: 'fire', bossUnlocked: true });
    // ぬしバトルが ひらいていた セーブは、おおモヤ③・⑥を もう こえている ことに なる（コマは もどらない）
    expect(unlocked.stages[5]).toEqual({ unlocked: true, bossUnlocked: true, bossDefeated: false, wall3: true, wall6: true, sugorokuNode: 'n14' });
  });

  it('いまの セーブ: しまごとの おぼえ度・すすみぐあい・がったいポイントは そのまま', () => {
    const now = freshSave();
    now.partner = 'water';
    now.masteryByDan[5][3] = { level: 2, levelSession: 4, seen: 6, correct: 5, wrong: 1 };
    now.masteryByDan[2][7] = { level: 1, levelSession: 9, seen: 2, correct: 1, wrong: 1 };
    now.stages[5] = { unlocked: true, bossUnlocked: true, bossDefeated: true };
    now.stages[2] = { unlocked: true, bossUnlocked: false, bossDefeated: false };
    now.collection = { hitoden: { count: 3, kizuna: 1, shiny: false, seen: true }, tentogo: { count: 0, kizuna: 0, shiny: false, seen: true } };
    now.evoPoints = { hitoden: 60 };
    now.plus = { hitoden: 1 };
    now.lastFusion = { baseId: 'hitoden', materials: ['hitoden'], targetId: 'koinobon', pointsBefore: 0, pointsAfter: 60, plusBefore: 0, plusAfter: 1, evolutions: 0, targetWasNew: false };
    const save = mergeSave(now);
    expect(save.masteryByDan).toEqual(now.masteryByDan);
    expect(save.stages).toEqual(now.stages);
    expect(save.collection).toEqual(now.collection);
    expect(save.evoPoints).toEqual({ hitoden: 60 });
    expect(save.plus).toEqual(now.plus);
    expect(save.lastFusion).toEqual(now.lastFusion);
  });

  it.each(['evoPoints', 'fusionPts'])('旧セーブの %s は 1pt も へらさず +値と 端数へ うつす', (key) => {
    const migrated = mergeSave({ saveVersion: 8, [key]: { hitoden: 99, koinobon: 149, ryusei: 299 },
      lastFusion: { baseId: 'ryusei', targetId: 'gurenoh', materials: ['ryusei'], pointsBefore: 229,
        pointsAfter: 299, evolutions: 0, targetWasNew: false } });
    expect(migrated.plus).toEqual({ hitoden: 1, koinobon: 1, ryusei: 3 });
    expect(migrated.evoPoints).toEqual({ hitoden: 49, koinobon: 74, ryusei: 59 });
    expect(migrated.lastFusion).toMatchObject({ plusBefore: 2, plusAfter: 3, pointsBefore: 69, pointsAfter: 59 });
    expect(mergeSave(migrated)).toEqual(migrated);
  });

  it('こわれた 値は きれいにする（しま・だん・ポイント・であった しるし）', () => {
    const fix = (over: Record<string, unknown>) => mergeSave({ ...freshSave(), ...(over as SavedData) });
    // ひらいていない しま・知らない だんに いたら さいしょの しま（1のしま）へ
    expect(fix({ currentDan: 2 }).currentDan).toBe(1);
    expect(fix({ currentDan: 4 }).currentDan).toBe(1);
    expect(fix({ currentDan: 11 }).currentDan).toBe(1);
    expect(fix({ currentDan: '5' }).currentDan).toBe(1);
    // ひらいた しまには いられる
    expect(fix({ currentDan: 2, stages: { 2: { unlocked: true } } }).currentDan).toBe(2);
    expect(fix({ currentDan: 4, stages: { 4: { unlocked: true } } }).currentDan).toBe(4);
    // さいしょの しま（1のしま）は かならず ひらいている
    expect(fix({ stages: { 1: { unlocked: false } } }).stages[1].unlocked).toBe(true);
    // とびいしの 記録は 知っている しまだけ
    expect(fix({ introDans: [5, 5, 99, 'x', 1] }).introDans).toEqual([1, 5]);
    expect(fix({ introDans: 'x' }).introDans).toEqual([]);
    // たおした ぬしは ひらいている ことに なる
    expect(fix({ stages: { 5: { bossDefeated: true } } }).stages[5]).toEqual({ unlocked: true, bossUnlocked: true, bossDefeated: true });
    expect(Object.keys(fix({ stages: null }).stages)).toHaveLength(19);
    expect(Object.keys(fix({ masteryByDan: 'x' }).masteryByDan)).toHaveLength(19);
    // ポイントは 0以上の せいすう・ベースに できる子だけ
    expect(fix({ evoPoints: { hitoden: 250, koinobon: 40.7, ryusei: 50, gurenoh: 30, gotchi: 10, nazo: 5, hanago: -3 } }).evoPoints).toEqual({ hitoden: 250, koinobon: 40, ryusei: 50, gurenoh: 30, gotchi: 10 });
    expect(fix({ evoPoints: null }).evoPoints).toEqual({});
    expect(fix({ lastFusion: { baseId: 1 } }).lastFusion).toBeNull();
    expect(fix({ lastFusion: 'x' }).lastFusion).toBeNull();
    // 数が こわれていても とまらない
    expect(fix({ collection: { hitoden: { count: -2, kizuna: 'a', shiny: 1 }, hanago: 7 } }).collection).toEqual({ hitoden: { count: 0, kizuna: 0, shiny: false } });
    expect(fix({ log: null }).log).toEqual([]);
  });

  it('おぼえ度は 足りない 問題を うめる（v1 の mastery・いまの masteryByDan の どちらでも）', () => {
    const fact = { level: 2 as const, levelSession: 2, seen: 3, correct: 3, wrong: 0 };
    const old = mergeSave({ ...v1Fresh(), mastery: { 3: fact } as MasteryMap });
    expect(old.masteryByDan[5][3]).toEqual(fact);
    expect(Object.keys(old.masteryByDan[5])).toHaveLength(9);
    expect(old.masteryByDan[5][7]).toEqual(initialMastery()[7]);
    const now = mergeSave({ ...freshSave(), masteryByDan: { 5: { 3: fact } } as SaveData['masteryByDan'] });
    expect(now.masteryByDan[5][3]).toEqual(fact);
    expect(Object.keys(now.masteryByDan[5])).toHaveLength(9);
    expect(Object.keys(now.masteryByDan)).toHaveLength(19);
  });
});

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
    });
    expect(save.stages[5].bossDefeated).toBe(true);
    expect(save.collection).toEqual({ hitoden: loaded(1), hanago: loaded(1, 2, true) });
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
    expect(save.collection).toEqual({ hitoden: loaded(), hanago: loaded(2), tebukuron: loaded() });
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
    // v1 の かたち（bossDefeated）でも、いまの かたち（stages）でも 同じ
    const loadV1 = (bossDefeated: boolean) => mergeSave({ ...v1Fresh(), collection, bossDefeated, party: ['gotchi', 'hanago'] }).party;
    expect(loadV1(true)).toEqual(['gotchi', 'hanago']);
    expect(loadV1(false)).toEqual(['hanago']);
    const loadNow = (bossDefeated: boolean) => {
      const s = freshSave();
      return mergeSave({ ...s, collection, stages: { ...s.stages, 5: { unlocked: true, bossUnlocked: true, bossDefeated } }, party: ['gotchi', 'hanago'] }).party;
    };
    expect(loadNow(true)).toEqual(['gotchi', 'hanago']);
    expect(loadNow(false)).toEqual(['hanago']);
    // ガチャの コレクションには ぬしを 足さない
    expect(mergeSave({ ...v1Fresh(), collection, bossDefeated: true }).collection).toEqual({ hitoden: loaded(), hanago: loaded() });
  });

  it('てきの つよさ（3だんかい）: むかしのセーブ・こわれた 値は「ふつう」', () => {
    expect(freshSave().difficulty).toBe('normal');
    const { difficulty: _d, ...old } = freshSave();
    expect(mergeSave(old).difficulty).toBe('normal');
    expect(mergeSave({ ...freshSave(), difficulty: 'easy' }).difficulty).toBe('easy');
    expect(mergeSave({ ...freshSave(), difficulty: 'hard' }).difficulty).toBe('hard');
    expect(mergeSave({ ...freshSave(), difficulty: 'oni' as SaveData['difficulty'] }).difficulty).toBe('normal');
  });

  it('かべの スリル: はじめは OFF。「やりごたえ」だけ ON', () => {
    expect(freshSave().wallThrill).toBe(false);
    const { wallThrill: _t, ...old } = freshSave();
    expect(mergeSave(old).wallThrill).toBe(false);
    expect(mergeSave({ ...old, difficulty: 'hard' }).wallThrill).toBe(true);
    expect(mergeSave({ ...old, difficulty: 'easy' }).wallThrill).toBe(false);
    // べつに きりかえた ものは そのまま（ふつう／やりごたえ で OFF・やさしい で ON も できる）
    expect(mergeSave({ ...freshSave(), wallThrill: false }).wallThrill).toBe(false);
    expect(mergeSave({ ...freshSave(), difficulty: 'hard', wallThrill: false }).wallThrill).toBe(false);
    expect(mergeSave({ ...freshSave(), difficulty: 'easy', wallThrill: true }).wallThrill).toBe(true);
    expect(mergeSave({ ...freshSave(), wallThrill: 'yes' as unknown as boolean }).wallThrill).toBe(false);
    expect(mergeSave({ ...freshSave(), difficulty: 'easy', wallThrill: 'yes' as unknown as boolean }).wallThrill).toBe(false);
  });

  it('天井カウンターは 0以上の整数に そろえる', () => {
    expect(mergeSave({ ...freshSave(), sinceRare: 3, sinceSuper: 8 })).toMatchObject({ sinceRare: 3, sinceSuper: 8 });
    const odd = mergeSave({ ...freshSave(), sinceRare: -2, sinceSuper: Number.NaN });
    expect(odd).toMatchObject({ sinceRare: 0, sinceSuper: 0 });
    expect(mergeSave({ ...freshSave(), sinceRare: 2.7 }).sinceRare).toBe(2);
    expect(mergeSave({ ...freshSave(), sinceRare: '4' as unknown as number }).sinceRare).toBe(0);
  });

  it('既存セーブを維持し、たしひき・はやうち・えものの既定値を補う', () => {
    const old = mergeSave({ saveVersion: 5, medals: 42, sessionCount: 8 });
    expect(old).toMatchObject({ medals: 42, sessionCount: 8, sansuMode: 'normal', sansu: { level: 1, recent: [] }, quickPace: 'normal', missedFacts: [] });
    const imported = mergeSave({ ...old, sansuMode: 'off', quickPace: 'relaxed', missedFacts: [{ a: 12, b: 7, op: 'mul' }] });
    expect(imported).toMatchObject({ sansuMode: 'off', quickPace: 'relaxed', missedFacts: [{ a: 12, b: 7, op: 'mul' }] });
  });

  it('たしひきのセーブを一度だけ移行し、新しいS0と旧レベルの実績を保つ', () => {
    expect(mergeSave(freshSave()).sansu.level).toBe(0);
    for (const level of [0, 1, 2, 3] as const) {
      const old = { ...freshSave(), saveVersion: 6, sansu: { level, recent: [true, true, false, true, true], atLevel: [true] } };
      const migrated = mergeSave(old);
      expect(migrated.sansu).toEqual({ level: level === 0 ? 1 : level + 2, recent: old.sansu.recent, atLevel: [] });
      expect(mergeSave(migrated)).toEqual(migrated);
    }
    const migrated = mergeSave({
      saveVersion: 6, sansu: { level: 1, recent: [true], atLevel: [] },
      personalTimes: { kuku: 4400, lv0: 6200, lv3: 11500 } as SaveData['personalTimes'],
      missedFacts: [{ a: 40, b: 8, op: 'add', level: 0 }, { a: 112, b: 48, op: 'sub', level: 3 }],
    });
    expect(migrated.sansu.level).toBe(1);
    expect(migrated.personalTimes).toEqual({ kuku: 4400, s2: 6200, s5: 11500 });
    expect(migrated.missedFacts.map((fact) => fact.level)).toEqual([2, 5]);
    const current = mergeSave({ ...migrated, missedFacts: [{ a: 7, b: 3, op: 'add', level: 0 }, { a: 13, b: 5, op: 'sub', level: 1 }] });
    expect(current.missedFacts.map((fact) => fact.level)).toEqual([0, 1]);
  });

  it('ローカル保存は承認された学習・設定・再開メタデータだけ（連携資格情報なし）', () => {
    expect(Object.keys(freshSave()).sort()).toEqual(
      [
        'advanced', 'islandCommandReceipts', 'familyResetEpoch', 'zpd',
        'adventureRevenge',
        'bgmAsked',
        'bgmMusicOn',
        'bgmOn',
        'bgmVolume',
        'challengerStars',
        'collection',
        'commemorativeTicket',
        'mythBossGift',
        'mythDungeonDay',
        'mythRematchDay',
        'mythShards',
        'mythStarDay',
        'zukanAnniversary',
        'zukanComplete',
        'currentDan',
        'dailyDay',
        'dailyTickets',
        'dice',
        'difficulty',
        'divMasteryByDan',
        'divisionCelebrated',
        'dungeonBest',
        'dungeonDay',
        'dupStreak',
        'evoPoints',
        'plus',
        'fixedSansuLevel',
        'gachaCount',
        'introDans',
        'introDone',
        'lastFusion',
        'log',
        'masteryByDan',
        'mathMix',
        'medals',
        'missedFacts',
        'personalTimes',
        'quickPace',
        'reviewCare',
        'sansu',
        'sansuMode',
        'partner',
        'partnerStage',
        'party',
        'powerUp',
        'reducedFx',
        'saveVersion',
        'sessionCount',
        'sfxOn',
        'shinyBoost',
        'shop',
        'sinceRare',
        'sinceSuper',
        'stages',
        'stamps',
        'totalMedals',
        'upwardInvites',
        'wallThrill',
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

describe('ぼうけんマップの すすみ（questBest）の 読みこみ', () => {
  it('むかしの セーブ（questBest なし）は そのまま 読める（コマは おぼえ度から きまる）', () => {
    const old = freshSave();
    old.partner = 'fire';
    old.stages[1] = { unlocked: true, bossUnlocked: false, bossDefeated: false };
    const save = mergeSave(old);
    expect(save.stages[1]).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
    expect(stageProgress(save, 1).questBest).toBeUndefined();
  });

  it('すすんだ マスは そのまま。おかしな 数は 直す（0 より 下 → なし・6 より 上 → 6）', () => {
    const now = freshSave();
    now.partner = 'fire';
    now.stages[1] = { unlocked: true, bossUnlocked: false, bossDefeated: false, questBest: 4 };
    expect(mergeSave(now).stages[1]).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false, questBest: 4 });
    const fix = (questBest: unknown) => mergeSave({ ...now, stages: { ...now.stages, 1: { unlocked: true, bossUnlocked: false, bossDefeated: false, questBest } } } as SavedData).stages[1].questBest;
    expect(fix(99)).toBe(6);
    expect(fix(-2)).toBeUndefined();
    expect(fix('3')).toBeUndefined();
    expect(fix(2.7)).toBe(2);
  });

  it('きょうの ダンジョンの きろく: さいごに クリアした日・いちばん ふかい かいすう', () => {
    expect(freshSave()).toMatchObject({ dungeonDay: '', dungeonBest: 0 });
    const fix = (over: Record<string, unknown>) => mergeSave({ ...freshSave(), ...(over as Partial<SaveData>) });
    expect(fix({ dungeonDay: '2026-12-13', dungeonBest: 5 })).toMatchObject({ dungeonDay: '2026-12-13', dungeonBest: 5 });
    // こわれた 日付は「まだ」に もどす（きょうの ダンジョンが あそべなく ならない）
    for (const bad of ['きのう', '2026/12/13', '20261213', 13, null, undefined, {}]) expect(fix({ dungeonDay: bad }).dungeonDay).toBe('');
    // かいすうは 0〜12（1セッションの 問題数まで）の 整数
    expect(fix({ dungeonBest: 99 }).dungeonBest).toBe(12);
    expect(fix({ dungeonBest: -3 }).dungeonBest).toBe(0);
    expect(fix({ dungeonBest: 4.8 }).dungeonBest).toBe(4);
    expect(fix({ dungeonBest: '6' }).dungeonBest).toBe(0);
    // むかしの セーブ（ダンジョンが なかった ころ）は まっさらから
    const { dungeonDay: _d, dungeonBest: _b, ...old } = freshSave();
    expect(mergeSave(old as SavedData)).toMatchObject({ dungeonDay: '', dungeonBest: 0 });
  });

  it('でんせつ（★4）の なかま・いろちがいは そのまま のこる。さいごの がったいの いろちがいの しるしも', () => {
    const now = freshSave();
    now.collection = { ...now.collection, gurenoh: { count: 2, kizuna: 0, shiny: true, seen: true }, tsukikagerou: { count: 1, kizuna: 0, shiny: false, seen: true } };
    now.lastFusion = { baseId: 'ryusei', materials: ['ryusei', 'ryusei'], targetId: 'gurenoh', pointsBefore: 0, pointsAfter: 10, plusBefore: 5, plusAfter: 5, evolutions: 1, targetWasNew: true, shinyGained: true };
    const merged = mergeSave(now);
    expect(merged.collection.gurenoh).toMatchObject({ count: 2, shiny: true, seen: true });
    expect(merged.collection.tsukikagerou).toMatchObject({ count: 1, shiny: false });
    expect(merged.lastFusion).toEqual(now.lastFusion);
    // しるしが true でない時は つけない
    const odd = mergeSave({ ...now, lastFusion: { ...now.lastFusion, shinyGained: 'yes' } } as unknown as SavedData);
    expect(odd.lastFusion?.shinyGained).toBeUndefined();
  });
});

describe('かべバトルの セーブ（v4）: むかしのセーブは とおりすぎた かべを「かった」ことに する', () => {
  const lv = (levels: number[]): MasteryMap => {
    const m = initialMastery();
    levels.forEach((level, i) => {
      m[i + 1] = { ...m[i + 1], level: level as 0 | 1 | 2, levelSession: level ? 1 : 0, seen: level ? 1 : 0, correct: level ? 1 : 0 };
    });
    return m;
  };
  /** かべが できる前（v3）の セーブ。 */
  const v3 = (stage: Record<string, unknown>, mastery: MasteryMap = initialMastery()) => {
    const s = freshSave();
    return { ...s, saveVersion: 3, partner: 'fire', introDone: true, currentDan: 5, stages: { ...s.stages, 5: stage }, masteryByDan: { ...s.masteryByDan, 5: mastery } } as unknown as SavedData;
  };

  it('ぬしを たおした しま: ぜんぶ かっている（しるしは ふやさない）', () => {
    const s = mergeSave(v3({ unlocked: true, bossUnlocked: true, bossDefeated: true, questBest: 5 }));
    expect(s.saveVersion).toBe(SAVE_VERSION);
    expect(s.stages[5]).toEqual({ unlocked: true, bossUnlocked: true, bossDefeated: true, questBest: 5, adventureStarted: true, landfallClaimed: true });
    expect(questWalls(s.stages[5])).toEqual({ wall3: true, wall6: true });
    expect(bossOpen(s.stages[5])).toBe(true);
  });

  it('ぬしバトルが ひらいていた しま: ③も ⑥も かった ことに なる（ぬしに そのまま ちょうせん できる）', () => {
    const s = mergeSave(v3({ unlocked: true, bossUnlocked: true, bossDefeated: false }, lv([2, 2, 2, 2, 2, 2, 2, 2, 2])));
    expect(s.stages[5]).toMatchObject({ wall3: true, wall6: true, bossDefeated: false });
    expect(bossOpen(s.stages[5])).toBe(true);
  });

  it('コマが ④・⑤まで すすんでいた しま: ③だけ かった ことに なる（コマは もどらない）', () => {
    // おぼえ度 12 ＝ 4マス クリア
    const byPoints = mergeSave(v3({ unlocked: true, bossUnlocked: false, bossDefeated: false }, lv([2, 2, 2, 2, 2, 2, 0, 0, 0])));
    expect(byPoints.stages[5]).toMatchObject({ wall3: true });
    expect(byPoints.stages[5].wall6).toBeUndefined();
    expect(questCleared(masteryOf(byPoints, 5), false, byPoints.stages[5].questBest, questWalls(byPoints.stages[5]))).toBe(4);
    // ほうせきが うすく なっていても、すすんだ きろく（questBest）が あれば もどらない
    const byBest = mergeSave(v3({ unlocked: true, bossUnlocked: false, bossDefeated: false, questBest: 4 }, lv([1, 1, 1, 0, 0, 0, 0, 0, 0])));
    expect(byBest.stages[5]).toMatchObject({ wall3: true, questBest: 4 });
    expect(questCleared(masteryOf(byBest, 5), false, 4, questWalls(byBest.stages[5]))).toBe(4);
    expect(bossOpen(byBest.stages[5])).toBe(false);
  });

  it('まだ ③の 前の しま: かべは これから（コマは ③で とまる）', () => {
    const s = mergeSave(v3({ unlocked: true, bossUnlocked: false, bossDefeated: false }, lv([2, 2, 2, 0, 0, 0, 0, 0, 0])));
    expect(s.stages[5].wall3).toBeUndefined();
    expect(s.stages[5].wall6).toBeUndefined();
    expect(questWalls(s.stages[5])).toEqual({ wall3: false, wall6: false });
    expect(questCleared(masteryOf(s, 5), false, 0, questWalls(s.stages[5]))).toBe(2);
  });

  it('v4 の セーブは しるしを そのまま 読む（おぼえ度から かってに かった ことに しない）', () => {
    const now = freshSave();
    now.masteryByDan[5] = lv([2, 2, 2, 2, 2, 2, 2, 2, 2]);
    now.stages[5] = { unlocked: true, bossUnlocked: true, bossDefeated: false, questBest: 2 };
    const kept = mergeSave(now);
    expect(kept.stages[5].wall3).toBeUndefined();
    expect(bossOpen(kept.stages[5])).toBe(false);
    now.stages[5] = { unlocked: true, bossUnlocked: true, bossDefeated: false, wall3: true, wallLosses: { 6: 2 } };
    expect(mergeSave(now).stages[5]).toEqual({ unlocked: true, bossUnlocked: true, bossDefeated: false, wall3: true, wallLosses: { 6: 2 }, sugorokuNode: 'n5' });
    expect(wallLosses(mergeSave(now).stages[5], 6)).toBe(2);
    expect(wallLosses(mergeSave(now).stages[5], 3)).toBe(0);
  });

  it('こわれた リベンジの きろくは 直して 読む', () => {
    const now = freshSave();
    now.stages[5] = { unlocked: true, bossUnlocked: false, bossDefeated: false, wallLosses: { 3: -2, 6: 1.9, 7: 500, 9: 4 } as never };
    expect(mergeSave(now).stages[5].wallLosses).toEqual({ 6: 1, 7: 99 });
    now.stages[5] = { unlocked: true, bossUnlocked: false, bossDefeated: false, wall3: 'yes' as never, wallLosses: 'x' as never };
    expect(mergeSave(now).stages[5]).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
  });

  it('プレイ記録の かべの しるし（wall・won）は そのまま のこる', () => {
    const now = freshSave();
    now.log = [{ at: 1, mode: 'boss', total: 9, firstTry: 8, medals: 12, maxCombo: 5, seconds: 80, dan: 5, wall: 3, won: false }];
    expect(mergeSave(now).log[0]).toMatchObject({ wall: 3, won: false, mode: 'boss' });
  });
});

describe('すごろくマップの セーブ（v5）: 後方互換と こわれた値の 修正', () => {
  const lv = (levels: number[]): MasteryMap => {
    const m = initialMastery();
    levels.forEach((level, i) => {
      m[i + 1] = { ...m[i + 1], level: level as 0 | 1 | 2, levelSession: level ? 1 : 0, seen: level ? 1 : 0, correct: level ? 1 : 0 };
    });
    return m;
  };

  it('v4 からの 移行: ぬし撃破済み・wall6済み・wall3済み・questBest途中が もどらない（2回読んでも同じ）', () => {
    const v4 = {
      ...freshSave(),
      saveVersion: 4,
      partner: 'fire' as const,
      introDone: true,
      stages: {
        ...freshSave().stages,
        1: { unlocked: true, bossUnlocked: true, bossDefeated: true, questBest: 6 },
        5: { unlocked: true, bossUnlocked: false, bossDefeated: false, wall3: true, questBest: 4 },
        2: { unlocked: true, bossUnlocked: false, bossDefeated: false, questBest: 2 },
      },
      masteryByDan: { ...freshSave().masteryByDan, 5: lv([2, 2, 2, 2, 2, 2, 0, 0, 0]) },
    } as SavedData;

    const migrated = mergeSave(v4);
    expect(migrated.saveVersion).toBe(SAVE_VERSION);
    expect(sugorokuNodeOf(migrated.stages[1])).toBe('n14');
    expect(migrated.stages[1].sugorokuNode).toBeUndefined();
    expect(sugorokuNodeOf(migrated.stages[5])).toBe('n9');
    expect(sugorokuNodeOf(migrated.stages[2])).toBe('n5');
    // 冪等性
    expect(mergeSave(migrated)).toEqual(migrated);
  });

  it('3のしま ぬし撃破済みの 旧セーブを 読みこむと、4のしまが 自動で ひらく', () => {
    const prev = freshSave();
    prev.partner = 'fire';
    prev.stages[3] = { unlocked: true, bossUnlocked: true, bossDefeated: true };
    const loaded = mergeSave(prev);
    expect(loaded.stages[4].unlocked).toBe(true);
    expect(openDans(loaded)).toContain(4);
  });

  it('ぼうけんの リベンジを 保存し、旧セーブや こわれた値は 無効にする', () => {
    const { adventureRevenge: _missing, ...old } = freshSave();
    expect(mergeSave(old).adventureRevenge).toBe(false);
    expect(mergeSave({ ...old, adventureRevenge: true }).adventureRevenge).toBe(true);
    expect(mergeSave({ ...old, adventureRevenge: 1 as never }).adventureRevenge).toBe(false);
  });

  it('v5 の サイコロ・パワーアップ・わかれみち・受取済みマスの 保存と サニタイズ', () => {
    const s = freshSave();
    s.partner = 'water';
    s.dice = 4;
    s.powerUp = true;
    s.stages[1] = {
      unlocked: true,
      bossUnlocked: false,
      bossDefeated: false,
      wall3: true,
      sugorokuNode: 'n7b',
      sugorokuBranch: 'bold',
      sugorokuClaimed: ['n1', 'n7b'],
    };
    const merged = mergeSave(s);
    expect(merged.dice).toBe(4);
    expect(merged.powerUp).toBe(true);
    expect(merged.stages[1]).toMatchObject({ sugorokuNode: 'n7b', sugorokuBranch: 'bold', sugorokuClaimed: ['n1', 'n7b'] });

    // こわれた値・壁との矛盾を 直す
    const dirty = mergeSave({
      ...freshSave(),
      dice: 500,
      powerUp: 'yes' as never,
      stages: {
        ...freshSave().stages,
        1: {
          unlocked: true,
          bossUnlocked: false,
          bossDefeated: false,
          wall3: true,
          wall6: true,
          sugorokuNode: 'n2',
          sugorokuBranch: 'invalid' as never,
          sugorokuClaimed: ['n1', 'n1', 'bad' as never],
        },
      },
    });
    expect(dirty.dice).toBe(99);
    expect(dirty.powerUp).toBe(false);
    // wall6 済みなので n10 未満には もどらない
    expect(dirty.stages[1].sugorokuNode).toBe('n10');
    expect(dirty.stages[1].sugorokuBranch).toBeUndefined();
    expect(dirty.stages[1].sugorokuClaimed).toEqual(['n1']);
  });
});

it('v10 の四則設定と学習記録を保持し、復習時計とオーバーライドを安全に初期化する', () => {
  const save = mergeSave({
    saveVersion: 10, sansuMode: 'more', sessionCount: 80, medals: 42,
    sansu: { level: 3, recent: [true, false], atLevel: [] },
  });
  expect(save).toMatchObject({
    sansuMode: 'more', mathMix: 'generous', sessionCount: 80, medals: 42,
    fixedSansuLevel: null, upwardInvites: true, sansu: { level: 3, recent: [true, false] },
    reviewCare: { completed: 0, lastPlayed: {}, setbacks: {} },
  });
  const mixed = mergeSave({ ...save, fixedSansuLevel: 5, upwardInvites: false,
    reviewCare: { completed: 9, lastPlayed: { 1: 2, 10: 15 }, setbacks: { 1: [2, 2, 50] } } });
  expect(mixed).toMatchObject({ fixedSansuLevel: 5, upwardInvites: false,
    reviewCare: { completed: 9, lastPlayed: { 1: 2 }, setbacks: { 1: [2] } } });
  expect(mixed.reviewCare.lastPlayed[10]).toBeUndefined();
  expect(mergeSave(mixed)).toEqual(mixed);
});
