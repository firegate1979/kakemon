import { sosDans } from '../engine/reviewCare';
import { makeQuestion } from '../engine/questions';
import { dungeonDans, frontierDan } from '../engine/challenge';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answer, createBattle, currentQuestion, type BattleState } from '../engine/battle';
import { LEGEND_IDS, MYTH_IDS, WILD_IDS } from '../data/monsters';
import { dayKey } from '../engine/daily';
import { FIRST_ISLAND_ORDER, STAGE_ORDER, stageOf } from '../data/stages';
import { DUNGEON_RECORD_BONUS, dungeonThemeOf, type DungeonTheme } from '../engine/dungeon';
import { seededRng } from '../engine/rng';
import { GACHA_COST } from '../engine/gacha';
import { SOLO_TEAM } from '../engine/party';
import { SUGOROKU_GOAL, SUGOROKU_START } from '../engine/quest';
import { MULTIPLIERS } from '../engine/types';
import { buildWall, wallEnemy, type WallTile } from '../engine/wall';
import { DEFAULT_VENUE, gachaPool, NUSHI_VENUE, useGame, wallOutlook } from './gameStore';
import { freshSave, mergeSave, openDans, stageProgress, sugorokuNodeOf, type SaveData } from './saveData';

describe('ぼうけん・ダンジョンの てったい', () => {
  const dungeon = { kind: 'dungeon', theme: 'treasure', day: '2026-12-13', practice: false } as const;
  const strong = { kind: 'quest', tile: 6, strong: true } as const;

  afterEach(() => useGame.setState({ battleVenue: DEFAULT_VENUE, battleRevenge: false }));

  it.each([strong, dungeon])('$kind: 学習・メダル・最高レア1体を持ち帰る', (venue) => {
    const initial = { ...fresh5(), dice: 3 };
    useGame.setState({ save: initial });
    useGame.getState().startBattle('adventure', venue);
    useGame.getState().completeBattle(clearedBattle(7, 'adventure', {
      won: false, partyHp: 0, downs: 2, cleared: 6, drops: ['tebukuron', 'ryusei', 'nijipega'],
    }), 40);
    const { save, summary } = useGame.getState();
    expect(save).toMatchObject({
      adventureRevenge: true, medals: initial.medals + 3, dice: 3,
      stamps: 0, dailyTickets: 0, dungeonBest: 0, dungeonDay: '',
      mythShards: initial.mythShards,
    });
    expect(save.log.at(-1)).toMatchObject({ won: false, medals: 3 });
    const practiceDan = venue.kind === 'dungeon' ? 1 : 5;
    expect(save.masteryByDan[practiceDan]).not.toEqual(initial.masteryByDan[practiceDan]);
    expect(summary).toMatchObject({ retreated: true, drops: [{ id: 'ryusei' }], strongBonus: 0, diceEarned: 0 });
    expect(save.collection.ryusei.count).toBe(1);
    expect(save.collection.nijipega?.count ?? 0).toBe(0);
    expect(save.collection.tebukuron?.count ?? 0).toBe(0);
  });

  it('リベンジは かべでは消費せず、次の通常ぼうけん・ダンジョンで一度だけ使う', () => {
    useGame.setState({ save: { ...fresh5(), adventureRevenge: true } });
    useGame.getState().startBattle('boss');
    expect(useGame.getState().battleRevenge).toBe(false);
    expect(useGame.getState().save.adventureRevenge).toBe(true);
    useGame.getState().startBattle('adventure', dungeon);
    expect(useGame.getState().battleRevenge).toBe(true);
    expect(useGame.getState().save.adventureRevenge).toBe(false);
    useGame.getState().startBattle('adventure', strong);
    expect(useGame.getState().battleRevenge).toBe(false);
  });
});

/** 5のしまで あそんでいる セーブ（とびいしは おえている）。 */
const fresh5 = (): SaveData => {
  const s = freshSave();
  return { ...s, currentDan: 5, introDans: [5], stages: { ...s.stages, 5: { unlocked: true, landfallClaimed: true, bossUnlocked: false, bossDefeated: false } } };
};

/** ぬしバトルが ひらいた 5のしま。 */
const bossOpen = (s: SaveData, bossDefeated = false): SaveData => ({ ...s, stages: { ...s.stages, 5: { unlocked: true, bossUnlocked: true, bossDefeated } } });

describe('タイトルからの画面遷移と はじめから リセット', () => {
  beforeEach(() => {
    useGame.setState({
      save: freshSave(),
      screen: 'title',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  it('セーブがない時は startFromTitle で あいぼう選択へ すすむ', () => {
    useGame.getState().startFromTitle();
    expect(useGame.getState().screen).toBe('choose');
  });

  it('あいぼう選択済み・とびいし未完了の時は startFromTitle で とびいしへ すすむ', () => {
    useGame.setState({ save: { ...freshSave(), partner: 'fire', introDone: false } });
    useGame.getState().startFromTitle();
    expect(useGame.getState().screen).toBe('intro');
  });

  it('セーブがあり とびいし完了済みの時は startFromTitle で ホームへ すすむ', () => {
    useGame.setState({ save: { ...fresh5(), partner: 'fire', introDone: true } });
    useGame.getState().startFromTitle();
    expect(useGame.getState().screen).toBe('home');
  });

  it('startNewGame は セーブを まっさらに リセットして あいぼう選択へ すすむ', () => {
    useGame.setState({
      save: {
        ...freshSave(),
        partner: 'water',
        introDone: true,
        medals: 50,
        sessionCount: 3,
        collection: { hitoden: { count: 1, kizuna: 2, shiny: false } },
        party: ['hitoden'],
      },
      pendingJoin: 'hitoden',
    });

    useGame.getState().startNewGame();

    const state = useGame.getState();
    expect(state.screen).toBe('choose');
    expect(state.save).toEqual({...freshSave(),familyResetEpoch:1});
    expect(state.summary).toBeNull();
    expect(state.pendingJoin).toBeNull();
  });

  it('resetAll は セーブを リセットして タイトルへ もどす', () => {
    useGame.setState({
      save: { ...freshSave(), partner: 'grass', introDone: true, medals: 20 },
      screen: 'home',
    });

    useGame.getState().resetAll();

    const state = useGame.getState();
    expect(state.screen).toBe('title');
    expect(state.save).toEqual({...freshSave(),familyResetEpoch:1});
  });
});

/** 12もん ぜんぶ いっぱつ せいかいの ぼうけん（medals: バトルで あつめた メダル）。 */
function clearedBattle(medals = 14, mode: BattleState['mode'] = 'adventure', over: Partial<BattleState> = {}): BattleState {
  return {
    mode,
    difficulty: 'normal',
    questions: [],
    questionIndex: 11,
    enemies: [],
    enemyIndex: 0,
    attackEvery: 3,
    misses: 0,
    hintUsed: false,
    combo: 0,
    maxCombo: 12,
    feverLeft: 0,
    medalsEarned: medals,
    results: Array.from({ length: 12 }, (_, i) => ({ b: (i % 9) + 1, firstTryCorrect: true, usedHint: false })),
    finished: true,
    team: SOLO_TEAM,
    partyHp: 70,
    partnerClears: 0,
    partnerGauge: 0,
    partnerArmed: null,
    downs: 0,
    gauge: 5,
    armed: false,
    specials: 1,
    cleared: 4,
    dizzy: false,
    pursuitDamage: 0,
    genkiBonus: 2,
    drops: [],
    ...over,
  };
}

describe('きょうの ガチャ と スタンプカード（ストア）', () => {
  const at = (y: number, m: number, d: number, h = 12, min = 0) => vi.setSystemTime(new Date(y, m - 1, d, h, min, 0));
  const clear = (medals = 14, mode: BattleState['mode'] = 'adventure') => useGame.getState().completeBattle(clearedBattle(medals, mode), 60);
  const save = () => useGame.getState().save;

  beforeEach(() => {
    vi.useFakeTimers();
    at(2026, 12, 12);
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    useGame.setState({
      save: { ...fresh5(), partner: 'fire', introDone: true },
      screen: 'home',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('その日の さいしょの ぼうけんクリアで チケット1まい ＋ スタンプ1こ', () => {
    clear(14);
    expect(save()).toMatchObject({ dailyDay: '2026-12-12', dailyTickets: 1, stamps: 1, shinyBoost: false, medals: 8 });
    const summary = useGame.getState().summary!;
    expect(summary.daily).toMatchObject({ granted: true, ticketAdded: true, stampNo: 1 });
    expect(summary.stamps).toBe(1);
    expect(useGame.getState().screen).toBe('result');
  });

  it('同じ日の 2回目の クリアでは ふえない（メダルは いつもどおり）', () => {
    clear(14);
    at(2026, 12, 12, 23, 59);
    clear(10);
    expect(save()).toMatchObject({ dailyTickets: 1, stamps: 1, medals: 15, sessionCount: 2 });
    expect(useGame.getState().summary!.daily.granted).toBe(false);
  });

  it('0時を すぎると つぎの日: また チケット＋スタンプ（23:59 → 0:00）', () => {
    at(2026, 12, 12, 23, 59);
    clear();
    expect(save().dailyDay).toBe('2026-12-12');
    at(2026, 12, 13, 0, 0);
    clear();
    expect(save()).toMatchObject({ dailyDay: '2026-12-13', dailyTickets: 2, stamps: 2 });
    expect(useGame.getState().summary!.daily).toMatchObject({ granted: true, stampNo: 2 });
  });

  it('ぬしバトルの クリアでも もらえる', () => {
    useGame.setState({ save: bossOpen(save(), true) });
    clear(20, 'boss');
    expect(save()).toMatchObject({ dailyTickets: 1, stamps: 1 });
  });

  it('チケットは 3まいまで。休んだ日が あっても スタンプは 減らない', () => {
    for (const day of [12, 13, 14, 15]) {
      at(2026, 12, day);
      clear(0);
    }
    expect(save()).toMatchObject({ dailyTickets: 3, stamps: 4 });
    // 2しゅうかん 休む
    at(2026, 12, 29);
    expect(save().stamps).toBe(4);
    clear(0);
    expect(save()).toMatchObject({ dailyTickets: 3, stamps: 5, dailyDay: '2026-12-29' });
  });

  it('4こめの スタンプで メダル+5（所持・累計の どちらにも 入る）', () => {
    useGame.setState({ save: { ...save(), stamps: 3, dailyDay: '2026-12-11', medals: 5, totalMedals: 50 } });
    clear(14);
    expect(save()).toMatchObject({ stamps: 4, medals: 5 + 8 + 5, totalMedals: 50 + 8 + 5 });
    const summary = useGame.getState().summary!;
    expect(summary.medals).toBe(8);
    expect(summary.daily).toMatchObject({ stampNo: 4, medalBonus: 5 });
  });

  it('チケットが あれば メダル0でも ガチャを ひける。天井カウンターは 共通で すすむ', () => {
    clear(0);
    useGame.setState({ save: { ...save(), medals: 0 } });
    const r = useGame.getState().drawGacha();
    expect(r).not.toBeNull();
    expect(r!.free).toBe(true);
    const s = save();
    expect(s).toMatchObject({ medals: 0, dailyTickets: 0, gachaCount: 1, stamps: 1, dailyDay: '2026-12-12' });
    expect(s.collection[r!.id].count).toBe(1);
    expect(s.sinceSuper).toBe(r!.rarity === 3 ? 0 : 1);
    expect(s.sinceRare).toBe(r!.rarity >= 2 ? 0 : 1);
    // チケットも メダルも ない: もう ひけない
    expect(useGame.getState().drawGacha()).toBeNull();
  });

  it('チケットが 先。なくなったら 20メダル', () => {
    useGame.setState({ save: { ...save(), medals: 30, dailyTickets: 1 } });
    expect(useGame.getState().drawGacha()!).toMatchObject({ free: true, rateUp: true });
    expect(save()).toMatchObject({ medals: 30, dailyTickets: 0 });
    expect(useGame.getState().drawGacha()!).toMatchObject({ free: false, rateUp: false });
    expect(save()).toMatchObject({ medals: 10, dailyTickets: 0, gachaCount: 2 });
  });

  it('drawDailyGacha と drawGacha({ mode: "medal" }) を 使いわけられる', () => {
    useGame.setState({ save: { ...save(), medals: 40, dailyTickets: 1, shinyBoost: true } });
    // メダル指定: チケット・shinyBoost は温存して 20メダル消費
    const medalDraw = useGame.getState().drawGacha({ mode: 'medal' })!;
    expect(medalDraw).toMatchObject({ free: false, boosted: false, rateUp: false });
    expect(save()).toMatchObject({ medals: 20, dailyTickets: 1, shinyBoost: true, gachaCount: 1 });

    // デイリー専用: チケット1消費・0メダル・shinyBoost適用・rateUp=true
    const dailyDraw = useGame.getState().drawDailyGacha()!;
    expect(dailyDraw).toMatchObject({ free: true, boosted: true, rateUp: true, shiny: true });
    expect(save()).toMatchObject({ medals: 20, dailyTickets: 0, shinyBoost: false, gachaCount: 2 });

    // チケット0枚時は drawDailyGacha() は null（メダルがあっても引かない）
    expect(useGame.getState().drawDailyGacha()).toBeNull();
    expect(save().medals).toBe(20);
  });

  it('7こめの スタンプ → つぎの きょうの ガチャは かならず いろちがい（1回だけ）', () => {
    useGame.setState({ save: { ...save(), stamps: 6, dailyDay: '2026-12-11' } });
    clear(0);
    expect(save()).toMatchObject({ stamps: 7, shinyBoost: true, dailyTickets: 1 });
    expect(useGame.getState().summary!.daily).toMatchObject({ stampNo: 7, shinyBoost: true });
    const r = useGame.getState().drawGacha()!;
    expect(r).toMatchObject({ free: true, boosted: true, shiny: true });
    expect(save().collection[r.id].shiny).toBe(true);
    expect(save()).toMatchObject({ shinyBoost: false, dailyTickets: 0, stamps: 7 });
  });

  it('はじめから / リセットで チケット・スタンプも まっさらに', () => {
    clear();
    useGame.getState().startNewGame();
    expect(save()).toMatchObject({ dailyDay: '', dailyTickets: 0, stamps: 0, shinyBoost: false });
  });
});

describe('RPGバトルの まとめ と ぬしの なかま入り（ストア）', () => {
  const save = () => useGame.getState().save;

  beforeEach(() => {
    useGame.setState({
      save: { ...fresh5(), partner: 'fire', introDone: true, collection: { hitoden: { count: 1, kizuna: 0, shiny: false } } },
      screen: 'home',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  it('リザルトに はらした かず・ノーダウンおうかんが のる', () => {
    useGame.getState().completeBattle(clearedBattle(20, 'adventure', { cleared: 5, genkiBonus: 3, partyHp: 90, downs: 0, specials: 2 }), 60);
    expect(useGame.getState().summary).toMatchObject({ cleared: 5, crown: true, hp: 90, maxHp: 100, specials: 2, medals: 8 });
    expect(save().medals).toBe(8);
  });

  it('ダウンした ぼうけんは おうかんなし（クリアは クリア。メダルも スタンプも もらえる）', () => {
    useGame.getState().completeBattle(clearedBattle(12, 'adventure', { cleared: 3, genkiBonus: 0, partyHp: 50, downs: 1 }), 60);
    expect(useGame.getState().summary).toMatchObject({ crown: false, cleared: 3 });
    expect(useGame.getState().screen).toBe('result');
    expect(save().medals).toBe(7);
    expect(save().stamps).toBe(1);
  });

  it('ぬしは たおす前は なかまに できない。たおした あとは 編成できる', () => {
    expect(useGame.getState().joinParty('gotchi')).toBe(false);
    expect(save().party).toEqual([]);
    useGame.setState({ save: bossOpen(save()) });
    useGame.getState().completeBattle(clearedBattle(20, 'boss'), 60);
    expect(stageProgress(save(), 5).bossDefeated).toBe(true);
    expect(useGame.getState().joinParty('gotchi')).toBe(true);
    expect(save().party).toEqual(['gotchi']);
    expect(useGame.getState().joinParty('hitoden')).toBe(true);
    useGame.getState().swapParty(0, 'hitoden');
    expect(save().party).toEqual(['hitoden', 'gotchi']);
    // おすすめにも 入る
    useGame.getState().leaveParty('gotchi');
    useGame.getState().autoParty();
    expect(save().party).toEqual(['gotchi', 'hitoden']);
  });

  it('てきの つよさを かえられる（保護者メニュー）。リセットで「ふつう」に もどる', () => {
    expect(save().difficulty).toBe('normal');
    useGame.getState().setDifficulty('easy');
    expect(save().difficulty).toBe('easy');
    useGame.getState().resetAll();
    expect(save().difficulty).toBe('normal');
  });
});

describe('Phase 1: バトルドロップ・がったい しんか・バックアップ（ストア）', () => {
  const save = () => useGame.getState().save;
  const enemy = (id: string) => ({ maxHp: 50, hp: 0, attack: 10, id, rarity: 1 as const, dropRoll: 1 });
  const has = (counts: Record<string, number>) => Object.fromEntries(Object.entries(counts).map(([id, count]) => [id, { count, kizuna: 0, shiny: false, seen: true }]));

  beforeEach(() => {
    useGame.setState({
      save: { ...fresh5(), partner: 'fire', introDone: true },
      screen: 'home',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  it('バッグの子は リザルトで なかまに なる（はじめての子は NEW・いる子は 数が ふえる）。であった子には「みた」しるし', () => {
    useGame.setState({ save: { ...save(), collection: has({ hitoden: 1 }) } });
    const battle = clearedBattle(14, 'adventure', {
      enemies: [enemy('hitoden'), enemy('hanago'), enemy('tebukuron'), enemy('chikutan')],
      enemyIndex: 2,
      drops: ['hitoden', 'hanago'],
    });
    useGame.getState().completeBattle(battle, 60);
    expect(useGame.getState().summary?.drops).toEqual([
      { id: 'hitoden', isNew: false, count: 2 },
      { id: 'hanago', isNew: true, count: 1 },
    ]);
    expect(save().collection.hitoden).toMatchObject({ count: 2, seen: true });
    expect(save().collection.hanago).toMatchObject({ count: 1, seen: true });
    expect(save().party).toEqual(['hitoden', 'hanago']);
    // であったけど なかまに ならなかった子: みた しるしだけ（数は 0）
    expect(save().collection.tebukuron).toMatchObject({ count: 0, seen: true });
    // まだ 出てきていない子（enemyIndex より 先）は しるしなし
    expect(save().collection.chikutan).toBeUndefined();
    // メダル・おぼえ度の きろくは ドロップに よらない
    expect(save().medals).toBe(8);
    expect(useGame.getState().summary).toMatchObject({ dan: 5, total: 12, firstTry: 12 });
  });

  it('なかまの枠が埋まっていれば、ドロップで編成を変えない', () => {
    useGame.setState({ save: { ...save(), party: ['hitoden', 'hanago'], collection: has({ hitoden: 1, hanago: 1 }) } });
    useGame.getState().completeBattle(clearedBattle(10, 'adventure', { drops: ['tebukuron'] }), 60);
    expect(save().collection.tebukuron.count).toBe(1);
    expect(save().party).toEqual(['hitoden', 'hanago']);
  });

  it('ぬしバトルでは ドロップなし', () => {
    useGame.setState({ save: bossOpen(save()) });
    useGame.getState().completeBattle(clearedBattle(20, 'boss', { enemies: [{ maxHp: 300, hp: 0, attack: 20, id: 'gotchi' }], drops: ['gotchi'] }), 60);
    expect(useGame.getState().summary?.drops).toEqual([]);
    expect(save().collection.gotchi).toBeUndefined();
  });

  it('がったい: ポイントが たまり、そざいを まとめて しんか', () => {
    useGame.setState({ save: { ...save(), collection: has({ hitoden: 1, tebukuron: 6 }) } });
    const a = useGame.getState().fuseMons('hitoden', ['tebukuron']);
    expect(a).toMatchObject({ evolutions: 0, pointsAfter: 40 });
    expect(save().directEvoPoints).toEqual({ hitoden: 40 });
    expect(save().lastFusion).toEqual(a);
    const b = useGame.getState().fuseMons('hitoden', Array(4).fill('tebukuron'));
    expect(b).toMatchObject({ evolutions: 1, plusAfter: 0, pointsAfter: 120, targetId: 'koinobon' });
    expect(save().collection).toMatchObject({ hitoden: { count: 1 }, tebukuron: { count: 1 }, koinobon: { count: 1, seen: true } });
    // あまりが ない子は そざいに できない（なにも かわらない）
    const before = save();
    expect(useGame.getState().fuseMons('hitoden', ['tebukuron'])).toBeNull();
    expect(useGame.getState().fuseMons('koinobon', ['hitoden'])).toBeNull();
    expect(useGame.getState().fuseMons('gotchi', ['tebukuron'])).toBeNull();
    expect(save()).toBe(before);
    // メダル・おぼえ度には さわらない
    expect(save().medals).toBe(0);
    expect(save().masteryByDan).toEqual(freshSave().masteryByDan);
  });

  it('さいごの がったいを もどす（1回分）: そざい・ポイントが もどり、しんか後の子は パーティからも 外れる', () => {
    useGame.setState({ save: { ...save(), collection: has({ hitoden: 3, tebukuron: 1 }), plus: { hitoden: 2 }, party: ['tebukuron'] } });
    expect(useGame.getState().undoLastFusion()).toBe(false);
    useGame.getState().fuseMons('hitoden', ['hitoden', 'hitoden']);
    expect(useGame.getState().joinParty('koinobon')).toBe(true);
    expect(save().party).toEqual(['tebukuron', 'koinobon']);
    expect(useGame.getState().undoLastFusion()).toBe(true);
    expect(save().collection.hitoden.count).toBe(3);
    expect(save().collection.koinobon.count).toBe(0);
    expect(save().evoPoints.hitoden ?? 0).toBe(0);
    expect(save().party).toEqual(['tebukuron']);
    expect(save().lastFusion).toBeNull();
    // もどせるのは 1回だけ
    expect(useGame.getState().undoLastFusion()).toBe(false);
  });

  it('たおした ぬしの 限界突破を 保存し、保護者メニューで +値と そざいを もどす', () => {
    useGame.setState({ save: { ...save(), collection: has({ ryusei: 3 }) } });
    expect(useGame.getState().fuseMons('gotchi', ['ryusei'])).toBeNull();
    useGame.setState({ save: bossOpen(save(), true) });
    expect(useGame.getState().fuseMons('gotchi', ['ryusei', 'ryusei'])).toMatchObject({ plusBefore: 0, plusAfter: 1 });
    expect(save().collection.gotchi).toBeUndefined();
    useGame.getState().importSave(save());
    expect(save().plus.gotchi).toBe(1);
    expect(useGame.getState().undoLastFusion()).toBe(true);
    expect(save().plus.gotchi).toBe(0);
    expect(save().collection.ryusei.count).toBe(3);
    expect(save().stages[5].bossDefeated).toBe(true);
  });

  it('おすすめ へんせい: かべが のこっている しまでは かべに ◎ とくいな子を えらぶ。ぜんぶ こえたら つよい順（あいぼうの ぞくせいも 見る）', () => {
    // 5のしまの おおモヤ③は みず（コイノボン）→ ◎ とくいな くさ（ハナゴ）が 入る
    useGame.setState({ save: { ...save(), collection: has({ tebukuron: 1, chikutan: 1, tentogo: 1, hitoden: 1, hanago: 1 }) } });
    useGame.getState().autoParty();
    expect(save().party).toHaveLength(2);
    expect(wallOutlook(save(), 3).forecast.ratio).toBeGreaterThan(0.8);
    // ぬしを たおした しま: かべは もう ない → いままでどおり（ぬしの子も 入る）
    useGame.setState({ save: { ...bossOpen(save(), true), party: [] } });
    useGame.getState().autoParty();
    expect(save().party.slice().sort()).toEqual(['gotchi', 'hanago']);
  });

  it('バックアップの 読みこみ: いまの セーブと 入れかえて タイトルへ（こわれた ところは 直して 読む）', () => {
    const backup = { ...freshSave(), partner: 'water' as const, introDone: true, medals: 77, collection: has({ ryusei: 2 }), evoPoints: { hitoden: 250 } };
    useGame.setState({ save: { ...save(), medals: 5 }, screen: 'home' });
    useGame.getState().importSave(backup);
    expect(useGame.getState().screen).toBe('title');
    expect(save()).toMatchObject({ partner: 'water', medals: 77 });
    expect(save().collection.ryusei.count).toBe(2);
    expect(save().evoPoints.hitoden).toBe(250);
  });
});

describe('Phase 2: しまえらび・しまの 解放・おさらい（ストア）', () => {
  const save = () => useGame.getState().save;
  const screen = () => useGame.getState().screen;
  /** その だんの 問題（b = 1〜9）。 */
  const q = (a: number, b: number) => ({ a, b, answer: a * b, choices: [a * b] });
  const result = (b: number, firstTryCorrect = true) => ({ b, firstTryCorrect, usedHint: false });

  beforeEach(() => {
    useGame.setState({
      save: { ...freshSave(), partner: 'fire', introDone: true, introDans: [1] },
      screen: 'home',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  it('はじめは 1のしま だけ。ガチャに 出るのも 1のしまの 7ひき', () => {
    expect(save().currentDan).toBe(1);
    expect(openDans(save())).toEqual([1]);
    expect(gachaPool(save())).toEqual(stageOf(1).wildIds);
    useGame.setState({ save: { ...save(), medals: GACHA_COST * 12 } });
    for (let i = 0; i < 12; i++) {
      const r = useGame.getState().drawGacha();
      expect(r).not.toBeNull();
      expect(stageOf(1).wildIds).toContain(r!.id);
    }
  });

  it('モヤの しまには 行けない。ひらいた しまを えらぶと すごろくマップへ すすむ（はじめての しまは とびいしから）', () => {
    useGame.getState().selectIsland(5);
    expect(save().currentDan).toBe(1);
    useGame.getState().selectIsland(4);
    useGame.getState().selectIsland(99);
    expect(save().currentDan).toBe(1);
    expect(screen()).toBe('home');
    // 保護者メニュー: しまを ひらく（あそべる しまだけ。知らないだんや すでにひらいたしまは false）
    expect(useGame.getState().unlockIsland(99)).toBe(false);
    expect(useGame.getState().unlockIsland(1)).toBe(false);
    expect(useGame.getState().unlockIsland(5)).toBe(true);
    expect(useGame.getState().unlockIsland(4)).toBe(true);
    expect(openDans(save())).toEqual([1, 5, 4]);
    expect(gachaPool(save())).toEqual([...stageOf(1).wildIds, ...stageOf(5).wildIds, ...stageOf(4).wildIds]);
    // はじめての しま → とびいし → すごろくマップ
    useGame.getState().selectIsland(5);
    expect(save().currentDan).toBe(5);
    expect(screen()).toBe('intro');
    expect(useGame.getState().introReturnTo).toBe('quest');
    useGame.getState().finishIntro();
    expect(screen()).toBe('quest');
    expect(save().introDans).toEqual([1, 5]);
    // 2回目からは すぐ すごろくマップへ（とびいしは おえている）
    useGame.getState().selectIsland(1);
    expect(save().currentDan).toBe(1);
    expect(screen()).toBe('quest');
    useGame.getState().selectIsland(5);
    expect(screen()).toBe('quest');
    // 手で ひらいても、ほかの 記録は かわらない
    expect(stageProgress(save(), 5)).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
  });

  it('とびいしの もどりさき（introReturnTo）: 初回プレイ・ホームから は ホームへ、すごろくマップから は マップへ もどる', () => {
    // はじめて あそぶ 時: タイトル → あいぼう → とびいし → ホーム
    useGame.getState().startNewGame();
    expect(screen()).toBe('choose');
    useGame.getState().choosePartner('fire');
    expect(screen()).toBe('intro');
    expect(useGame.getState().introReturnTo).toBe('home');
    useGame.getState().finishIntro();
    expect(screen()).toBe('home');

    // タイトルから「つづきから」で とびいし未完了の時も ホームへ
    useGame.setState({ save: { ...freshSave(), partner: 'water', introDone: false }, screen: 'title' });
    useGame.getState().startFromTitle();
    expect(screen()).toBe('intro');
    expect(useGame.getState().introReturnTo).toBe('home');
    useGame.getState().finishIntro();
    expect(screen()).toBe('home');

    // ホームから とびいしへ → 完了で ホームへ
    useGame.getState().go('intro');
    expect(useGame.getState().introReturnTo).toBe('home');
    useGame.getState().finishIntro();
    expect(screen()).toBe('home');

    // すごろくマップから とびいしへ → 完了で すごろくマップへ
    useGame.getState().go('quest');
    useGame.getState().go('intro');
    expect(useGame.getState().introReturnTo).toBe('quest');
    useGame.getState().finishIntro();
    expect(screen()).toBe('quest');

    // startNewGame / resetAll で home に リセット
    useGame.getState().go('intro');
    expect(useGame.getState().introReturnTo).toBe('quest');
    useGame.getState().resetAll();
    expect(useGame.getState().introReturnTo).toBe('home');
  });

  it('旧順で解放した島と攻略状況を維持し、新しい次の島を解放する', () => {
    const old = freshSave();
    old.currentDan = 2;
    old.stages[1] = { unlocked: true, bossUnlocked: true, bossDefeated: true };
    old.stages[5] = { unlocked: true, bossUnlocked: true, bossDefeated: true };
    old.stages[2] = { unlocked: true, bossUnlocked: true, bossDefeated: false, wall3: true };
    const restored = mergeSave(old);
    expect(restored.currentDan).toBe(2);
    expect(openDans(restored)).toEqual([1, 10, 5, 2]);
    expect(stageProgress(restored, 2)).toMatchObject({ wall3: true, bossUnlocked: true });
    expect(stageProgress(restored, 5).bossDefeated).toBe(true);
  });

  it('ぬしを たおすと 次の しまの モヤが はれる（1 → 10 → 5 → 2 → 3 → 4 → 6 → 7 → 8 → 9）。あいぼうは はじまりと たいりくで しんかする', () => {
    const beat = (dan: number) => {
      useGame.setState({ save: { ...save(), currentDan: dan, stages: { ...save().stages, [dan]: { ...stageProgress(save(), dan), unlocked: true, bossUnlocked: true } } } });
      useGame.getState().completeBattle(clearedBattle(20, 'boss', { questions: MULTIPLIERS.map((b) => q(dan, b)), results: MULTIPLIERS.map((b) => result(b)) }), 60);
      return useGame.getState().summary!;
    };
    const first = beat(1);
    expect(first).toMatchObject({ bossFirstDefeat: true, unlockedDan: 10, partnerEvolved: true, dan: 1 });
    expect(screen()).toBe('evolve');
    expect(save().partnerStage).toBe(2);
    expect(openDans(save())).toEqual([1, 10]);
    expect(stageProgress(save(), 10)).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
    expect(useGame.getState().joinParty('icchi')).toBe(true);

    const second = beat(10);
    expect(second).toMatchObject({ bossFirstDefeat: true, unlockedDan: 5, partnerEvolved: false });
    // 2ひきめの ぬしも「なかまに なった！」の 画面へ（しんかは もう しない）
    expect(screen()).toBe('evolve');
    expect(save().partnerStage).toBe(2);
    expect(useGame.getState().joinParty('jucchi')).toBe(true);
    expect(save().party).toEqual(['icchi', 'jucchi']);

    expect(beat(5).unlockedDan).toBe(2);
    expect(beat(2).unlockedDan).toBe(3);
    expect(beat(3).unlockedDan).toBe(4);
    expect(beat(4).unlockedDan).toBe(6);
    expect(beat(6).unlockedDan).toBe(7);
    expect(beat(7).unlockedDan).toBe(8);
    expect(beat(8).unlockedDan).toBe(9);
    expect(beat(9).unlockedDan).toBe(11);
    expect(beat(11)).toMatchObject({ unlockedDan: 12, bossMarksEarned: 1, partnerEvolved: true, partnerStageBefore: 2 });
    expect(save().partnerStage).toBe(3);
    expect(beat(12)).toMatchObject({ unlockedDan: 15, bossMarksEarned: 1 });
    expect(beat(15)).toMatchObject({ unlockedDan: 13, bossMarksEarned: 1 });
    expect(beat(13)).toMatchObject({ unlockedDan: 14, bossMarksEarned: 1 });
    expect(beat(14)).toMatchObject({ unlockedDan: 16, bossMarksEarned: 1 });
    expect(beat(16)).toMatchObject({ unlockedDan: 18, bossMarksEarned: 1 });
    expect(beat(18)).toMatchObject({ unlockedDan: 17, bossMarksEarned: 1 });
    expect(beat(17)).toMatchObject({ unlockedDan: 19, bossMarksEarned: 1 });
    expect(beat(19)).toMatchObject({ bossFirstDefeat: true, unlockedDan: null, partnerEvolved: false });
    expect(screen()).toBe('evolve');
    expect(beat(19)).toMatchObject({ bossFirstDefeat: false, unlockedDan: null });
    expect(screen()).toBe('result');
    expect(openDans(save())).toEqual(STAGE_ORDER);
    expect(gachaPool(save())).toHaveLength(147);
    // もういちど たおしても なにも ひらかない・しんかも しない
    const again = beat(1);
    expect(again).toMatchObject({ bossFirstDefeat: false, unlockedDan: null, partnerEvolved: false });
    expect(screen()).toBe('result');
  });

  it('おさらいの 3問は まえの しまの おぼえ度に 入る（この しまの 9問は この しまへ）', () => {
    const s0 = save();
    const full = Object.fromEntries(MULTIPLIERS.map((b) => [b, { level: 2 as const, levelSession: 1, seen: 3, correct: 3, wrong: 0 }]));
    useGame.setState({
      save: {
        ...s0,
        currentDan: 5,
        introDans: [1, 5],
        masteryByDan: { ...s0.masteryByDan, 1: full },
        stages: { ...s0.stages, 1: { unlocked: true, bossUnlocked: true, bossDefeated: true }, 5: { unlocked: true, bossUnlocked: false, bossDefeated: false } },
      },
    });
    // 5のしまの 9問（ぜんぶ いっぱつ）＋ 1のだんの おさらい 3問（1×4 だけ まちがい）
    const questions = [...MULTIPLIERS.map((b) => q(5, b)), q(1, 4), q(1, 7), q(1, 9)];
    const results = [...MULTIPLIERS.map((b) => result(b)), result(4, false), result(7), result(9)];
    useGame.getState().completeBattle(clearedBattle(14, 'adventure', { questions, results }), 90);
    const summary = useGame.getState().summary!;
    expect(summary).toMatchObject({ dan: 5, total: 12, firstTry: 11, review: { dan: 1, total: 3, firstTry: 2 } });
    // この しまの ほうせきは この しまの 9問だけで きまる
    expect(MULTIPLIERS.every((b) => summary.after[b].level === 1)).toBe(true);
    expect(MULTIPLIERS.every((b) => save().masteryByDan[5][b].seen === 1)).toBe(true);
    // まえの しま: まちがえた 1問だけ 2 → 1（責めない: ほかは そのまま）
    expect(save().masteryByDan[1][4]).toMatchObject({ level: 1, seen: 4, wrong: 1 });
    expect(save().masteryByDan[1][7]).toMatchObject({ level: 2, seen: 4, correct: 4 });
    expect(save().masteryByDan[1][1]).toEqual(full[1]);
    // たおした ぬし・ひらいた ぬしバトルは そのまま（おさらいで とじない）
    expect(stageProgress(save(), 1)).toEqual({ unlocked: true, bossUnlocked: true, bossDefeated: true });
    expect(useGame.getState().summary!.bossJustUnlocked).toBe(false);
    // プレイ記録は 1セッション 1行（いまの しま）
    expect(save().log.at(-1)).toMatchObject({ dan: 5, total: 12, firstTry: 11 });
  });

  it('しまごとの ぬしバトル: 9この ほうせきが ぜんぶ ひかった しまだけ ひらく', () => {
    useGame.getState().unlockIsland(5);
    const lv1 = Object.fromEntries(MULTIPLIERS.map((b) => [b, { level: 1 as const, levelSession: 1, seen: 1, correct: 1, wrong: 0 }]));
    // おおモヤ③・⑥の かべは もう こえている
    useGame.setState({ save: { ...save(), sessionCount: 1, masteryByDan: { ...save().masteryByDan, 1: lv1 }, stages: { ...save().stages, 1: { ...stageProgress(save(), 1), wall3: true, wall6: true } } } });
    useGame.getState().completeBattle(clearedBattle(14, 'adventure', { questions: [...MULTIPLIERS.map((b) => q(1, b)), q(1, 1), q(1, 2), q(1, 3)] }), 60);
    expect(useGame.getState().summary!.bossJustUnlocked).toBe(true);
    expect(stageProgress(save(), 1).bossUnlocked).toBe(true);
    expect(stageProgress(save(), 5).bossUnlocked).toBe(false);
  });
});

describe('ぼうけんマップ（すごろく）の コマ（ストア）', () => {
  const save = () => useGame.getState().save;
  const q = (a: number, b: number) => ({ a, b, answer: a * b, choices: [a * b] });
  const level = (lv: 0 | 1 | 2) => ({ level: lv, levelSession: lv ? 1 : 0, seen: lv ? 2 : 0, correct: lv ? 2 : 0, wrong: 0 });
  /** 1のしまの おぼえ度（かける数 1〜9 の じゅん）。 */
  const mastery1 = (levels: (0 | 1 | 2)[]) => Object.fromEntries(MULTIPLIERS.map((b, i) => [b, level(levels[i])]));

  beforeEach(() => {
    useGame.setState({
      save: { ...freshSave(), partner: 'fire', introDone: true, introDans: [1] },
      screen: 'home',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  it('ホームの「ぼうけん」は しまえらび地図へ。しまを えらぶと すごろくマップへ すすみ、マスから いつもの ぼうけん（12問）が はじまる', () => {
    useGame.getState().go('map');
    expect(useGame.getState().screen).toBe('map');
    useGame.getState().selectIsland(1);
    expect(useGame.getState().screen).toBe('quest');
    useGame.getState().startBattle('adventure');
    expect(useGame.getState()).toMatchObject({ screen: 'battle', battleMode: 'adventure', battleKey: 1 });
  });

  it('はじめての ぼうけん（9問 いっぱつ）で おおモヤ③の 前まで すすむ（かべは かつまで こえない）。すすんだ マスは セーブに のこる', () => {
    expect(stageProgress(save(), 1).questBest).toBeUndefined();
    useGame.getState().completeBattle(clearedBattle(14, 'adventure', { questions: [...MULTIPLIERS.map((b) => q(1, b)), q(1, 1), q(1, 2), q(1, 3)] }), 60);
    // おぼえ度だけ なら 3マス ぶん。でも ③は「かべバトル」に かつまで こえられない
    expect(stageProgress(save(), 1)).toMatchObject({ bossUnlocked: false, questBest: 2 });
    expect(stageProgress(save(), 1).wall3).toBeUndefined();
  });

  it('まちがえて ほうせきが うすく なっても、コマは もどらない', () => {
    // 4マス クリア ずみ（合計 12）。こんどは 2に なっていた 3問を まちがえる（合計 9 に さがる）
    const s0 = save();
    useGame.setState({
      save: {
        ...s0,
        sessionCount: 3,
        masteryByDan: { ...s0.masteryByDan, 1: mastery1([2, 2, 2, 1, 1, 1, 1, 1, 1]) },
        stages: { ...s0.stages, 1: { unlocked: true, bossUnlocked: false, bossDefeated: false, questBest: 4, wall3: true } },
      },
    });
    const results = [1, 2, 3].map((b) => ({ b, firstTryCorrect: false, usedHint: true }));
    useGame.getState().completeBattle(clearedBattle(0, 'adventure', { questions: [1, 2, 3].map((b) => q(1, b)), results }), 60);
    expect([1, 2, 3].map((b) => save().masteryByDan[1][b].level)).toEqual([1, 1, 1]);
    expect(stageProgress(save(), 1).questBest).toBe(4);
  });

  it('ほうせきが 9こ そろい、おおモヤ⑥の かべも こえていると ぬしの 前（6マス）。ぬしバトルが ひらく', () => {
    const s0 = save();
    useGame.setState({
      save: {
        ...s0,
        sessionCount: 1,
        masteryByDan: { ...s0.masteryByDan, 1: mastery1([1, 1, 1, 1, 1, 1, 1, 1, 1]) },
        stages: { ...s0.stages, 1: { unlocked: true, bossUnlocked: false, bossDefeated: false, wall3: true, wall6: true } },
      },
    });
    useGame.getState().completeBattle(clearedBattle(14, 'adventure', { questions: [...MULTIPLIERS.map((b) => q(1, b)), q(1, 1), q(1, 2), q(1, 3)] }), 60);
    expect(useGame.getState().summary!.bossJustUnlocked).toBe(true);
    expect(stageProgress(save(), 1)).toMatchObject({ bossUnlocked: true, bossDefeated: false, questBest: 6 });
  });

  it('ほうせきが 9こ そろっても、おおモヤの かべが のこっていれば ぬしバトルは まだ（コマは かべの 前）', () => {
    const s0 = save();
    useGame.setState({ save: { ...s0, sessionCount: 1, masteryByDan: { ...s0.masteryByDan, 1: mastery1([1, 1, 1, 1, 1, 1, 1, 1, 1]) } } });
    useGame.getState().completeBattle(clearedBattle(14, 'adventure', { questions: [...MULTIPLIERS.map((b) => q(1, b)), q(1, 1), q(1, 2), q(1, 3)] }), 60);
    // ほうせきの しるし（bossUnlocked）は のこる。でも ぬしは ⑥の かべの むこう
    expect(useGame.getState().summary!.bossJustUnlocked).toBe(false);
    expect(stageProgress(save(), 1)).toMatchObject({ bossUnlocked: true, bossDefeated: false, questBest: 2 });
    // ③に かつ → ⑥の 前まで いっきに すすむ
    useGame.getState().startBattle('boss', { kind: 'wall', tile: 3 });
    useGame.getState().completeBattle(clearedBattle(10, 'boss', { won: true }), 60);
    expect(stageProgress(save(), 1)).toMatchObject({ wall3: true, questBest: 5 });
    expect(useGame.getState().summary!.bossJustUnlocked).toBe(false);
    // ⑥に かつ → ぬしバトルが ひらく
    useGame.getState().startBattle('boss', { kind: 'wall', tile: 6 });
    useGame.getState().completeBattle(clearedBattle(10, 'boss', { won: true }), 60);
    expect(stageProgress(save(), 1)).toMatchObject({ wall3: true, wall6: true, questBest: 6, bossDefeated: false });
    expect(useGame.getState().summary!.bossJustUnlocked).toBe(true);
  });

  it('コマの 記録は その しまだけ（ほかの しまは かわらない）', () => {
    useGame.getState().unlockIsland(5);
    useGame.getState().completeBattle(clearedBattle(14, 'adventure', { questions: [...MULTIPLIERS.map((b) => q(1, b)), q(1, 1), q(1, 2), q(1, 3)] }), 60);
    expect(stageProgress(save(), 5)).toEqual({ unlocked: true, bossUnlocked: false, bossDefeated: false });
  });
});

describe('きょうの ダンジョン（ストア）', () => {
  const at = (y: number, m: number, d: number, h = 12, min = 0) => vi.setSystemTime(new Date(y, m - 1, d, h, min, 0));
  const save = () => useGame.getState().save;
  const summary = () => useGame.getState().summary!;
  const q = (a: number, b: number) => ({ a, b, answer: a * b, choices: [a * b] });
  const enter = (theme: DungeonTheme, day: string, practice = false) => useGame.getState().startBattle('adventure', { kind: 'dungeon', theme, day, practice });
  const clear = (medals = 14, over: Partial<BattleState> = {}) => useGame.getState().completeBattle(clearedBattle(medals, 'adventure', over), 60);

  beforeEach(() => {
    vi.useFakeTimers();
    at(2026, 12, 13);
    useGame.setState({
      save: { ...fresh5(), partner: 'fire', introDone: true },
      screen: 'home',
      battleMode: 'adventure',
      battleVenue: DEFAULT_VENUE,
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ダンジョンに 入ると バトルの ばしょが ダンジョンに なる。ふつうの マスに 入ると もどる', () => {
    enter('treasure', '2026-12-13');
    expect(useGame.getState()).toMatchObject({ screen: 'battle', battleMode: 'adventure', battleKey: 1, battleVenue: { kind: 'dungeon', theme: 'treasure', day: '2026-12-13', practice: false } });
    useGame.getState().startBattle('adventure', { kind: 'quest', tile: 4 });
    expect(useGame.getState().battleVenue).toEqual({ kind: 'quest', tile: 4 });
    useGame.getState().startBattle('adventure');
    expect(useGame.getState().battleVenue).toEqual(DEFAULT_VENUE);
  });

  it('ぬしバトルは ダンジョンに ならない（ぬしは いつも マップの おく）', () => {
    useGame.setState({ save: bossOpen(save()) });
    useGame.getState().startBattle('boss', { kind: 'dungeon', theme: 'treasure', day: '2026-12-13', practice: false });
    expect(useGame.getState().battleVenue).toEqual(NUSHI_VENUE);
    useGame.getState().completeBattle(clearedBattle(12, 'boss'), 60);
    expect(summary().dungeon).toBeNull();
    expect(save().dungeonDay).toBe('');
  });

  it('おたからデー: さいしょの クリアで メダル15まい。チケットと スタンプも もらえる', () => {
    expect(dungeonThemeOf('2026-12-13')).toBe('treasure');
    enter('treasure', '2026-12-13');
    clear(14, { cleared: 5 });
    expect(summary().dungeon).toEqual({ theme: 'treasure', first: true, practice: false, floors: 5, newBest: true, recordBonus: 0 });
    expect(summary().medals).toBe(15);
    expect(save()).toMatchObject({ medals: 15, totalMedals: 15, dungeonDay: '2026-12-13', dungeonBest: 5, sessionCount: 1 });
    // きょうの ガチャの チケット ＋ スタンプ（その日の さいしょの クリア）
    expect(save()).toMatchObject({ dailyDay: '2026-12-13', dailyTickets: 1, stamps: 1 });
    expect(summary().daily).toMatchObject({ granted: true, ticketAdded: true, stampNo: 1 });
    expect(save().log.at(-1)).toMatchObject({ mode: 'adventure', medals: 15, total: 12 });
    expect(useGame.getState().screen).toBe('result');
  });

  it('ほかの テーマの 初回は 14まいまで', () => {
    enter('friends', '2026-12-14');
    clear(10);
    expect(summary().dungeon).toMatchObject({ theme: 'friends', first: true });
    expect(save().medals).toBe(14);
    at(2026, 12, 15);
    enter('review', '2026-12-15');
    clear(10);
    expect(summary().dungeon).toMatchObject({ theme: 'review', first: true });
    at(2026, 12, 16);
    enter('special', '2026-12-16');
    clear(10);
    expect(summary().dungeon).toMatchObject({ theme: 'special', first: true });
    expect(save().medals).toBe(42);
  });

  it('1日1回: 同じ日の 2回目・れんしゅうは 6まいまで', () => {
    enter('treasure', '2026-12-13');
    clear(14, { cleared: 3 });
    const after1 = save().medals;
    // れんしゅう
    enter('treasure', '2026-12-13', true);
    clear(10, { cleared: 6 });
    // たからばこは ない。でも いちばん ふかい きろくを こうしん したら しんきろくの ボーナス
    expect(summary().dungeon).toEqual({ theme: 'treasure', first: false, practice: true, floors: 6, newBest: true, recordBonus: DUNGEON_RECORD_BONUS });
    expect(summary().medals).toBe(6);
    expect(save().medals).toBe(after1 + 6);
    // れんしゅうの しるしが なくても、同じ日は 1回だけ
    enter('treasure', '2026-12-13');
    clear(10, { cleared: 2 });
    expect(summary().dungeon).toMatchObject({ first: false, practice: true, newBest: false, recordBonus: 0 });
    expect(save()).toMatchObject({ medals: after1 + 11, dungeonDay: '2026-12-13', dungeonBest: 6, dailyTickets: 1, stamps: 1 });
  });

  it('つぎの日は また さいしょの 1回。いちばん ふかい きろくは へらない', () => {
    enter('treasure', '2026-12-13');
    clear(14, { cleared: 6 });
    at(2026, 12, 14);
    enter('friends', '2026-12-14');
    clear(14, { cleared: 4 });
    expect(summary().dungeon).toMatchObject({ theme: 'friends', first: true, newBest: false });
    expect(save()).toMatchObject({ dungeonDay: '2026-12-14', dungeonBest: 6, dailyTickets: 2, stamps: 2 });
  });

  it('0時を またいでも 入った日の ダンジョンとして 数える（つぎの日の ぶんは のこる）', () => {
    at(2026, 12, 13, 23, 58);
    enter('treasure', '2026-12-13');
    at(2026, 12, 14, 0, 2);
    clear(14);
    expect(summary().dungeon).toMatchObject({ theme: 'treasure', first: true });
    expect(save().dungeonDay).toBe('2026-12-13');
    // 14日の ダンジョンは まだ あそべる
    enter('friends', '2026-12-14');
    clear(14);
    expect(summary().dungeon).toMatchObject({ theme: 'friends', first: true });
    expect(save().dungeonDay).toBe('2026-12-14');
  });

  it('ふつうの マスの ぼうけんは ダンジョンに 数えない', () => {
    useGame.getState().startBattle('adventure', { kind: 'quest', tile: 6 });
    clear(14);
    expect(summary().dungeon).toBeNull();
    expect(save()).toMatchObject({ medals: 8, dungeonDay: '', dungeonBest: 0 });
  });

  it('学習の 芯は かわらない: おぼえ度は 答えの きろくだけで きまる（ダンジョンでも マスでも 同じ）', () => {
    const questions = MULTIPLIERS.map((b) => q(5, b));
    const results = MULTIPLIERS.map((b) => ({ b, firstTryCorrect: b !== 7, usedHint: false }));
    enter('treasure', '2026-12-13');
    clear(11, { questions, results });
    const inDungeon = save().masteryByDan[5];
    useGame.setState({ save: { ...fresh5(), partner: 'fire', introDone: true }, summary: null });
    useGame.getState().startBattle('adventure', { kind: 'quest', tile: 1 });
    clear(11, { questions, results });
    expect(save().masteryByDan[5]).toEqual(inDungeon);
  });

  it('おさらいデーの ミックス出題: ほかの だんの 答えは その だんの おぼえ度へ', () => {
    useGame.getState().unlockIsland(1);
    const questions = [...MULTIPLIERS.slice(0, 6).map((b) => q(5, b)), ...MULTIPLIERS.slice(0, 6).map((b) => q(1, b))];
    const results = questions.map((x) => ({ b: x.b, firstTryCorrect: true, usedHint: false }));
    const before1 = JSON.stringify(save().masteryByDan[1] ?? null);
    enter('review', '2026-12-15');
    clear(12, { questions, results });
    expect(JSON.stringify(save().masteryByDan[1] ?? null)).not.toBe(before1);
    expect(summary().dungeon).toMatchObject({ theme: 'review', first: true });
    expect(summary().total).toBe(12);
  });
});

describe('かべバトル（おおモヤ③⑥・ぬし）の ごほうび・リベンジ（ストア）', () => {
  const save = () => useGame.getState().save;
  const summary = () => useGame.getState().summary!;
  const stage5 = () => stageProgress(save(), 5);
  const at = (y: number, m: number, d: number) => vi.setSystemTime(new Date(y, m - 1, d, 10, 0, 0));
  const nine = MULTIPLIERS.map((b) => ({ b, firstTryCorrect: true, usedHint: false }));
  const questions = MULTIPLIERS.map((b) => ({ a: 5, b, answer: 5 * b, choices: [5 * b] }));
  /** かべバトルを おえる（won = モヤを 0 に できた / left = のこった モヤ）。 */
  const wallBattle = (tile: WallTile, won: boolean, medals = 10, left = 120) => {
    useGame.getState().startBattle('boss', { kind: 'wall', tile });
    const foe = wallEnemy(5, tile);
    useGame.getState().completeBattle(
      clearedBattle(medals, 'boss', { won, questions, results: nine, enemies: [{ maxHp: foe.hp, hp: won ? 0 : left, attack: foe.attack, id: foe.id }], cleared: won ? 1 : 0, partyHp: won ? 60 : 0 }),
      90,
    );
  };

  beforeEach(() => {
    vi.useFakeTimers();
    at(2026, 12, 12);
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    useGame.setState({
      save: { ...fresh5(), partner: 'fire', introDone: true },
      screen: 'quest',
      battleMode: 'adventure',
      battleVenue: DEFAULT_VENUE,
      battleKey: 0,
      summary: null,
      pendingJoin: null,
      pendingSwapBase: null,
      fusionBase: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('かべの マスから はじめると バトルの ばしょが かべに なる。ふつうの ぼうけんでは かべに ならない', () => {
    useGame.getState().startBattle('boss', { kind: 'wall', tile: 3 });
    expect(useGame.getState()).toMatchObject({ screen: 'battle', battleMode: 'boss', battleVenue: { kind: 'wall', tile: 3 } });
    useGame.getState().startBattle('boss');
    expect(useGame.getState().battleVenue).toEqual(NUSHI_VENUE);
    useGame.getState().startBattle('adventure', { kind: 'wall', tile: 6 });
    expect(useGame.getState()).toMatchObject({ battleMode: 'adventure', battleVenue: DEFAULT_VENUE });
  });

  it('おおモヤ③に はじめて かつ: つつまれていた ★2 の子 と メダル 12。コマが ④へ すすめる', () => {
    wallBattle(3, true, 10);
    expect(stage5()).toMatchObject({ wall3: true, bossDefeated: false, bossUnlocked: false });
    expect(stage5().wall6).toBeUndefined();
    expect(summary().wall).toEqual({ tile: 3, won: true, remaining: 0, maxHp: 426, firstWin: true, rewardMon: { id: 'koinobon', isNew: true, count: 1 }, revengeNext: 0, revengeMax: false });
    expect(summary()).toMatchObject({ medals: 12, mode: 'boss', total: 9, bossFirstDefeat: false, drops: [] });
    expect(save().medals).toBe(12);
    expect(save().collection.koinobon).toMatchObject({ count: 1, seen: true });
    expect(save().party).toEqual(['koinobon']);
    expect(useGame.getState().screen).toBe('result');
    expect(save().partnerStage).toBe(1);
    expect(save().log.at(-1)).toMatchObject({ mode: 'boss', wall: 3, won: true, medals: 12, total: 9, dan: 5 });
    // きょうの チケット・スタンプも もらえる
    expect(save()).toMatchObject({ dailyTickets: 1, stamps: 1 });
  });

  it('おおモヤ⑥に はじめて かつ: メダル 14（子は ふえない）', () => {
    useGame.setState({ save: { ...save(), stages: { ...save().stages, 5: { ...stage5(), wall3: true } } } });
    wallBattle(6, true, 10);
    expect(stage5()).toMatchObject({ wall3: true, wall6: true });
    expect(summary().wall).toMatchObject({ tile: 6, won: true, firstWin: true, rewardMon: null });
    expect(save().medals).toBe(14);
    expect(save().collection.ryusei?.count ?? 0).toBe(0);
    // であった しるしは つく
    expect(save().collection.ryusei).toMatchObject({ seen: true });
  });

  it('もう かった かべを もういちど: ごほうびは 1回だけ（バトルの メダルは もらえる）。負けても リベンジは たまらない', () => {
    wallBattle(3, true, 10);
    wallBattle(3, true, 8);
    expect(summary().wall).toMatchObject({ won: true, firstWin: false, rewardMon: null });
    expect(save().medals).toBe(17);
    expect(save().collection.koinobon.count).toBe(1);
    wallBattle(3, false, 5);
    expect(summary().wall).toMatchObject({ won: false, revengeNext: 0, revengeMax: false });
    expect(stage5().wallLosses).toBeUndefined();
    expect(stage5().wall3).toBe(true);
  });

  it('負けても メダル・おぼえ度は もちかえる。クリアごほうびは なし。「あと ○○」と リベンジが のこる', () => {
    const before = save().masteryByDan[5];
    wallBattle(3, false, 11, 120);
    expect(summary().wall).toEqual({ tile: 3, won: false, remaining: 120, maxHp: 426, firstWin: false, rewardMon: null, revengeNext: 8, revengeMax: false });
    expect(summary()).toMatchObject({ medals: 3, total: 9, firstTry: 9, bossFirstDefeat: false, bossJustUnlocked: false });
    expect(save()).toMatchObject({ medals: 3, totalMedals: 3, dailyTickets: 0, stamps: 0, sessionCount: 1 });
    expect(summary().daily).toMatchObject({ granted: false, ticketAdded: false, stampNo: 0 });
    // おぼえ度は いつもどおり（9問 いっぱつ → ぜんぶ 1）
    expect(save().masteryByDan[5]).not.toEqual(before);
    expect(MULTIPLIERS.every((b) => save().masteryByDan[5][b].level === 1)).toBe(true);
    // かべは まだ（コマは ③の まま）。であった しるしは つく
    expect(stage5()).toMatchObject({ wallLosses: { 3: 1 }, questBest: 2 });
    expect(stage5().wall3).toBeUndefined();
    expect(save().collection.koinobon).toMatchObject({ count: 0, seen: true });
    expect(save().log.at(-1)).toMatchObject({ wall: 3, won: false, medals: 3 });
    expect(useGame.getState().screen).toBe('result');
  });

  it('リベンジ: 負けるたびに −8%（さいだい −24%）。かつと もどる', () => {
    wallBattle(3, false);
    expect(summary().wall).toMatchObject({ revengeNext: 8, revengeMax: false });
    expect(wallOutlook(save(), 3).enemy.hp).toBe(wallEnemy(5, 3, 'normal', 1).hp);
    wallBattle(3, false);
    expect(summary().wall).toMatchObject({ revengeNext: 16, revengeMax: false });
    wallBattle(3, false);
    expect(summary().wall).toMatchObject({ revengeNext: 24, revengeMax: false });
    wallBattle(3, false);
    expect(summary().wall).toMatchObject({ revengeNext: 24, revengeMax: true });
    expect(stage5().wallLosses).toEqual({ 3: 4 });
    expect(wallOutlook(save(), 3)).toMatchObject({ losses: 4, revenge: 24, won: false });
    expect(wallOutlook(save(), 3).enemy.hp).toBe(wallEnemy(5, 3, 'normal', 3).hp);
    wallBattle(3, true);
    expect(stage5().wallLosses).toBeUndefined();
    expect(stage5().wall3).toBe(true);
    expect(wallOutlook(save(), 3)).toMatchObject({ losses: 0, revenge: 0, won: true });
  });

  it('ぬしから てったい（げんきが 0）: たおした ことに ならない。メダルは もちかえり、リベンジが たまる', () => {
    useGame.setState({ save: { ...save(), stages: { ...save().stages, 5: { unlocked: true, bossUnlocked: true, bossDefeated: false, wall3: true, wall6: true } } } });
    wallBattle(7, false, 15, 200);
    expect(stage5()).toMatchObject({ bossDefeated: false, wall3: true, wall6: true, wallLosses: { 7: 1 }, nushiLoss: "hp" });
    expect(wallOutlook(save(), 7).cheer).toBe("hp");
    expect(summary()).toMatchObject({ bossFirstDefeat: false, partnerEvolved: false, unlockedDan: null, medals: 3 });
    expect(summary().wall).toMatchObject({ tile: 7, won: false, remaining: 200, maxHp: 968, revengeNext: 8 });
    expect(useGame.getState().screen).toBe('result');
    expect(save().partnerStage).toBe(1);
    expect(openDans(save())).toEqual([1, 5]);
    expect(useGame.getState().joinParty('gotchi')).toBe(false);
    const limitPlan = buildWall(seededRng(7), { dan: 5, tile: 7, losses: 1 });
    let limitBattle = createBattle('boss', limitPlan, { ...SOLO_TEAM, maxHp: 9999 });
    while (!limitBattle.finished) limitBattle = answer(limitBattle, currentQuestion(limitBattle).answer, { usedHint: true }).state;
    useGame.getState().completeBattle(limitBattle, 75);
    expect(wallOutlook(save(), 7)).toMatchObject({ cheer: 'limit', losses: 2 });
    // リベンジで かつ → いつもの「ぬしを たおした」（なかま入り・しんか・次の しま）
    wallBattle(7, true, 20);
    expect(summary()).toMatchObject({ bossFirstDefeat: true, partnerEvolved: true, unlockedDan: 2 });
    expect(summary().wall).toMatchObject({ tile: 7, won: true, firstWin: true });
    expect(stage5()).toMatchObject({ unlocked: true, bossUnlocked: true, bossDefeated: true, questBest: 6, graduationCelebrated: true, wallEquipDays: { 7: dayKey(new Date()) } });
    expect(useGame.getState().screen).toBe('evolve');
    expect(useGame.getState().joinParty('gotchi')).toBe(true);
    expect(stage5().nushiLoss).toBeUndefined();
    expect(wallOutlook(save(), 7).cheer).toBeUndefined();
  });

  it('ふつうの ぼうけん・ダンジョンでは かべの しるしは かわらない（負けも ない）', () => {
    useGame.getState().startBattle('adventure', { kind: 'quest', tile: 2 });
    useGame.getState().completeBattle(clearedBattle(14, 'adventure', { questions, results: nine }), 60);
    expect(summary().wall).toBeNull();
    expect(stage5().wall3).toBeUndefined();
    expect(stage5().wallLosses).toBeUndefined();
    expect(save().log.at(-1)!.wall).toBeUndefined();
  });

  it('かべの 予報: いまの パーティで みこむ。なかまを そろえると よく なる', () => {
    const solo = wallOutlook(save(), 3);
    expect(solo).toMatchObject({ tile: 3, won: false, losses: 0, revenge: 0 });
    expect(solo.enemy).toMatchObject({ id: 'koinobon', hp: 426 });
    expect(solo.forecast.level).toBe('hard');
    expect(solo.reason.length).toBeGreaterThan(0);
    const has = (counts: Record<string, number>) => Object.fromEntries(Object.entries(counts).map(([id, count]) => [id, { count, kizuna: 0, shiny: false, seen: true }]));
    useGame.setState({ save: { ...save(), collection: has({ hanago: 1, hitoden: 1, tentogo: 1 }) } });
    // なかまが いるのに つれていない → まず なかまを さそう
    expect(wallOutlook(save(), 3).reason).toBe('なかまを 2ひき つれて いこう！');
    useGame.getState().autoParty();
    const two = wallOutlook(save(), 3);
    expect(two.forecast.ratio).toBeGreaterThan(solo.forecast.ratio);
    expect(two.forecast.goodAlly).toBe(true);
    // やさしい に すると 予報も よく なる
    useGame.getState().setDifficulty('easy');
    expect(wallOutlook(save(), 3).forecast.ratio).toBeGreaterThan(two.forecast.ratio);
  });

  it('保護者メニュー: てきの つよさ 3だんかい と かべの スリル（やりごたえ で ON、ふつう・やさしい で OFF。べつに きりかえも できる）', () => {
    expect(save()).toMatchObject({ difficulty: 'normal', wallThrill: false });
    useGame.getState().setWallThrill(false);
    expect(save()).toMatchObject({ difficulty: 'normal', wallThrill: false });
    useGame.getState().setDifficulty('hard');
    expect(save()).toMatchObject({ difficulty: 'hard', wallThrill: true });
    useGame.getState().setWallThrill(false);
    expect(save()).toMatchObject({ difficulty: 'hard', wallThrill: false });
    useGame.getState().setDifficulty('easy');
    expect(save()).toMatchObject({ difficulty: 'easy', wallThrill: false });
    useGame.getState().setWallThrill(true);
    expect(save()).toMatchObject({ difficulty: 'easy', wallThrill: true });
    useGame.getState().setDifficulty('normal');
    expect(save()).toMatchObject({ difficulty: 'normal', wallThrill: false });
  });

  it('がったい画面へ「この子を しんか させる」で とぶ（ベースを おぼえて うつる）', () => {
    expect(useGame.getState().fusionBase).toBeNull();
    useGame.getState().setFusionBase('hitoden');
    expect(useGame.getState().fusionBase).toBe('hitoden');
    useGame.getState().setFusionBase(null);
    expect(useGame.getState().fusionBase).toBeNull();
  });

  it('しんか後の「なかまに いれる」で pendingJoin と pendingSwapBase を おぼえ、こうたい・おすすめ・リセットで けす', () => {
    const has = (counts: Record<string, number>) => Object.fromEntries(Object.entries(counts).map(([id, count]) => [id, { count, kizuna: 0, shiny: false, seen: true }]));
    useGame.setState({ save: { ...save(), collection: has({ hitoden: 1, koinobon: 1, hanago: 1 }), party: ['hitoden', 'hanago'] } });
    useGame.getState().setPendingJoin('koinobon', 'hitoden');
    expect(useGame.getState()).toMatchObject({ pendingJoin: 'koinobon', pendingSwapBase: 'hitoden' });
    useGame.getState().setPendingJoin(null);
    expect(useGame.getState()).toMatchObject({ pendingJoin: null, pendingSwapBase: null });
    useGame.getState().setPendingJoin('koinobon', 'hitoden');
    useGame.getState().swapParty(0, 'koinobon');
    expect(useGame.getState()).toMatchObject({ pendingJoin: null, pendingSwapBase: null });
    expect(useGame.getState().save.party).toEqual(['koinobon', 'hanago']);
    useGame.getState().setPendingJoin('koinobon', 'hitoden');
    useGame.getState().autoParty();
    expect(useGame.getState()).toMatchObject({ pendingJoin: null, pendingSwapBase: null });
  });
});

describe('本格すごろく・サイコロ・分岐・良い/悪いマス（ストア）', () => {
  const save = () => useGame.getState().save;
  const stage1 = () => stageProgress(save(), 1);
  const rollWith = (value: 1 | 2 | 3, branch?: 'safe' | 'bold') => {
    let first = true;
    const rng = () => {
      if (first) {
        first = false;
        return (value - 1) / 3 + 0.05;
      }
      return 0.25;
    };
    return useGame.getState().rollSugorokuDice({ branch, rng });
  };

  beforeEach(() => {
    useGame.setState({
      save: { ...freshSave(), partner: 'fire', introDone: true, introDans: [1] },
      screen: 'quest',
      battleMode: 'adventure',
      battleVenue: DEFAULT_VENUE,
      battleKey: 0,
      battlePowerUp: false,
      summary: null,
      pendingJoin: null,
      pendingSwapBase: null,
      fusionBase: null,
    });
  });

  it('1ぼうけん（12問）で サイコロ+1、ノーミスで +2、かべ・ぬし戦では 0', () => {
    const missOnce = Array.from({ length: 12 }, (_, i) => ({ b: (i % 9) + 1, firstTryCorrect: i !== 0, usedHint: false }));
    useGame.getState().completeBattle(clearedBattle(10, 'adventure', { results: missOnce }), 60);
    expect(save().dice).toBe(1);
    expect(useGame.getState().summary).toMatchObject({ diceEarned: 1, noMissDice: false });

    useGame.getState().completeBattle(clearedBattle(12, 'adventure'), 60);
    expect(save().dice).toBe(3);
    expect(useGame.getState().summary).toMatchObject({ diceEarned: 2, noMissDice: true });

    // かべ戦では増えない
    useGame.getState().startBattle('boss', { kind: 'wall', tile: 3 });
    useGame.getState().completeBattle(clearedBattle(10, 'boss', { won: true }), 60);
    expect(save().dice).toBe(3);
    expect(useGame.getState().summary).toMatchObject({ diceEarned: 0, noMissDice: false });
  });

  it('サイコロ0回・壁ブロック中・分岐未選択では 消費されずに null', () => {
    expect(rollWith(1)).toBeNull();
    useGame.setState({ save: { ...save(), dice: 2, stages: { ...save().stages, 1: { unlocked: true, bossUnlocked: false, bossDefeated: false, sugorokuNode: 'n5' } } } });
    // wall3 未突破 → null（サイコロ減らない）
    expect(rollWith(2)).toBeNull();
    expect(save().dice).toBe(2);
    // wall3 突破済みでも branch 未選択 → null
    useGame.setState({ save: { ...save(), stages: { ...save().stages, 1: { unlocked: true, bossUnlocked: false, bossDefeated: false, wall3: true, sugorokuNode: 'n5' } } } });
    expect(rollWith(2)).toBeNull();
    expect(save().dice).toBe(2);
  });

  it('最初の島を3回の冒険と危険ルートで攻略し、タマゴ込み79枚を得る', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const adventure = () => {
      useGame.getState().startBattle('adventure');
      useGame.getState().completeBattle(clearedBattle(), 60);
      expect(useGame.getState().summary?.medals).toBe(10);
    };
    const wall = (tile: WallTile, firstTry: number, total: number) => {
      useGame.getState().startBattle('boss', { kind: 'wall', tile });
      const results = Array.from({ length: total }, (_, i) => ({
        b: (i % 9) + 1, firstTryCorrect: i < firstTry, usedHint: false,
      }));
      useGame.getState().completeBattle(clearedBattle(3, 'boss', { won: true, results }), 60);
      return useGame.getState().summary?.medals;
    };
    try {
      adventure();
      expect(useGame.getState().summary?.landfall).toBeDefined();
      expect(rollWith(2)?.move.final).toBe('n2');
      expect(rollWith(3)?.move.final).toBe('n5');
      expect(wall(3, 7, 9)).toBe(11);
      adventure();
      expect(useGame.getState().summary?.landfall).toBeUndefined();
      expect(rollWith(3, 'bold')?.event).toEqual({ kind: 'treasure', medals: 8, alreadyClaimed: false });
      expect(rollWith(2)?.move.final).toBe('n10');
      expect(wall(6, 7, 9)).toBe(13);
      adventure();
      expect(rollWith(3)?.event).toMatchObject({ kind: 'calculation', node: 'n13' });
      expect(useGame.getState().claimCalculationTile('n13', {
        b: 14, op: 'add', level: 0, firstTryCorrect: true, usedHint: false,
      })).toBe(2);
      expect(rollWith(1)?.move.final).toBe('n14');
      expect(wall(7, 12, 18)).toBe(15);
      expect(stage1().bossDefeated).toBe(true);
      expect(save().medals).toBe(79);
      expect(save().totalMedals).toBe(79);
    } finally {
      random.mockRestore();
    }
  });

  it('プラス・マイナス・たしひき宝箱の位置は同じで、正解のごほうびは一度だけ', () => {
    const stage = save().stages[1];
    useGame.setState({ save: { ...save(), dice: 2, stages: { ...save().stages, 1: { ...stage, sugorokuNode: 'n2' } } } });
    expect(rollWith(2)).toMatchObject({ move: { final: 'n4' }, event: { kind: 'calculation', tile: 'plus', node: 'n4' } });
    expect(save().medals).toBe(0);
    const correct = { b: 14, op: 'add' as const, level: 0 as const, firstTryCorrect: true, usedHint: false };
    const claim = useGame.getState().claimCalculationTile;
    expect(claim('n7a', correct)).toBe(0);
    expect(claim('n4', correct)).toBe(2);
    expect(claim('n4', correct)).toBe(0);
    expect(save()).toMatchObject({ medals: 2, sansu: { recent: [true] } });

    useGame.setState({ save: { ...save(), dice: 2, stages: { ...save().stages, 1: { ...save().stages[1], wall3: true, sugorokuNode: 'n5', sugorokuBranch: 'safe' } } } });
    expect(rollWith(1)).toMatchObject({ move: { final: 'n6a' }, event: { kind: 'calculation', tile: 'calculationChest' } });
    expect(claim('n6a', correct)).toBe(5);
    expect(rollWith(1)).toMatchObject({ move: { final: 'n7a' }, event: { kind: 'calculation', tile: 'minus' } });
  });

  it('２と５のぬしを倒すとわるマスが出て、クリア済みの段のおぼえ度を記録する', () => {
    const s = save();
    useGame.setState({ save: { ...s, currentDan: 5, stages: {
      ...s.stages, 2: { unlocked: true, bossUnlocked: true, bossDefeated: true },
    } } });
    useGame.getState().celebrateDivision();
    expect(save().divisionCelebrated).toBe(false);
    useGame.getState().startBattle('boss');
    useGame.getState().completeBattle(clearedBattle(9, 'boss', { won: true }), 55);
    expect(save().stages[5].bossDefeated).toBe(true);
    expect(save().divisionCelebrated).toBe(false);
    useGame.getState().celebrateDivision();
    expect(save().divisionCelebrated).toBe(true);
    useGame.setState({ save: { ...save(), currentDan: 1, dice: 1, stages: {
      ...save().stages, 1: { ...save().stages[1], wall3: true, sugorokuNode: 'n6a', sugorokuBranch: 'safe' },
    } } });
    expect(rollWith(1)).toMatchObject({ event: { kind: 'calculation', tile: 'division', node: 'n7a' } });
    const claim = useGame.getState().claimCalculationTile;
    const result = { b: 5, op: 'div' as const, firstTryCorrect: true, usedHint: true };
    const question = { a: 20, b: 5, op: 'div' as const, answer: 4, choices: [3, 4, 5] };
    expect(claim('n7a', result, { ...question, a: 12, b: 3 })).toBe(0);
    expect(claim('n7a', result, question)).toBe(2);
    expect(claim('n7a', result, question)).toBe(0);
    expect(save().divMasteryByDan[5]?.[4].level).toBe(1);
  });

  it('良いマス（たから・なかま・もう1かい・パワーアップ）と 悪いマス（1マスもどる・つよいモヤ）が 正しく動く', () => {
    useGame.setState({ save: { ...save(), dice: 5, sansuMode: 'off' } });

    // n0 + 1 -> n1 (たから +10)
    const r1 = rollWith(1)!;
    expect(r1.move.final).toBe('n1');
    expect(r1.event).toEqual({ kind: 'treasure', medals: 3, alreadyClaimed: false });
    expect(save().medals).toBe(3);
    expect(save().dice).toBe(4);

    // n1 + 1 -> n2 (なかまマス)
    const r2 = rollWith(1)!;
    expect(r2.move.final).toBe('n2');
    expect(r2.event.kind).toBe('ally');
    if (r2.event.kind === 'ally') {
      expect(r2.event.drop).not.toBeNull();
      expect(stageOf(1).wildIds).toContain(r2.event.drop!.id);
    }

    // n2 + 1 -> n3 (🌀 1マスもどる -> n2 に戻り、メダルや仲間は減らない)
    const medalsBeforeBack = save().medals;
    const colBeforeBack = JSON.stringify(save().collection);
    const r3 = rollWith(1)!;
    expect(r3.move).toMatchObject({ landed: 'n3', final: 'n2', bouncedBack: true });
    expect(r3.event).toEqual({ kind: 'back', from: 'n3', to: 'n2' });
    expect(save().medals).toBe(medalsBeforeBack);
    expect(JSON.stringify(save().collection)).toBe(colBeforeBack);

    // n2 + 2 -> n4 (🚀 もう1かい: dice -1 +1 で 増減なし)
    const diceBeforeRocket = save().dice;
    const r4 = rollWith(2)!;
    expect(r4.move.final).toBe('n4');
    expect(r4.event).toEqual({ kind: 'extraDice', added: 1, alreadyClaimed: false });
    expect(save().dice).toBe(diceBeforeRocket);

    // n4 + 3 -> n5 で 強制ストップ (wall3)
    const r5 = rollWith(3)!;
    expect(r5.move).toMatchObject({ final: 'n5', stoppedByWall: 3, stepsUnused: 2 });
    expect(r5.event).toEqual({ kind: 'wall', wall: 3, stoppedEarly: true });

    // バトルをしても すごろくの位置が もどらない
    useGame.getState().startBattle('boss', { kind: 'wall', tile: 3 });
    useGame.getState().completeBattle(clearedBattle(10, 'boss', { won: true }), 60);
    expect(sugorokuNodeOf(stage1())).toBe('n5');
    expect(stage1().wall3).toBe(true);

    // わかれみち: safe ルートで n5 + 2 -> n7a (✨ パワーUP)
    useGame.getState().chooseSugorokuBranch('safe');
    const r6 = rollWith(2)!;
    expect(r6.move.final).toBe('n7a');
    expect(r6.event).toEqual({ kind: 'powerup', alreadyActive: false });
    expect(save().powerUp).toBe(true);

    // バトル開始で battlePowerUp=true になり、途中離脱では消えず、完了で消費される
    useGame.getState().startBattle('adventure', { kind: 'quest', tile: 3 });
    expect(useGame.getState().battlePowerUp).toBe(true);
    expect(save().powerUp).toBe(true);
    useGame.getState().go('quest');
    expect(save().powerUp).toBe(true);
    useGame.getState().startBattle('adventure', { kind: 'quest', tile: 3 });
    useGame.getState().completeBattle(clearedBattle(10, 'adventure'), 60);
    expect(save().powerUp).toBe(false);
    expect(useGame.getState().battlePowerUp).toBe(false);
    expect(sugorokuNodeOf(stage1())).toBe('n7a');
  });

  it('つよい敵・レアなかまルート と つよいモヤ ボーナス(+2まで)・ぬしゴール', () => {
    useGame.setState({
      save: {
        ...save(),
        dice: 6,
        stages: { ...save().stages, 1: { unlocked: true, bossUnlocked: true, bossDefeated: false, wall3: true, sugorokuNode: 'n5' } },
      },
    });
    // bold ルートで n5 + 1 -> n6b (つよいモヤ)
    const r1 = rollWith(1, 'bold')!;
    expect(r1.move.final).toBe('n6b');
    expect(r1.event).toMatchObject({ kind: 'strongMoya', bonus: 2 });

    // つよいモヤのバトルをクリア → メダル さいだい +2
    useGame.getState().startBattle('adventure', { kind: 'quest', tile: 4, strong: true });
    useGame.getState().completeBattle(clearedBattle(12, 'adventure'), 60);
    expect(useGame.getState().summary).toMatchObject({ strongBonus: 1, medals: 10 });

    // n6b + 1 -> n7b (レアなかま ★2以上)
    const r2 = rollWith(1)!;
    expect(r2.move.final).toBe('n7b');
    expect(r2.event.kind).toBe('ally');
    if (r2.event.kind !== 'ally' || !r2.event.drop) throw new Error('expected an ally drop');
    expect(['pikaichi', 'ikkaku', 'suginoo', 'ichibanboshi']).toContain(r2.event.drop.id);
    expect(save().party).toContain(r2.event.drop.id);

    // ゴール到達後は サイコロを振っても null
    useGame.setState({ save: { ...save(), dice: 2, stages: { ...save().stages, 1: { ...stage1(), wall6: true, sugorokuNode: SUGOROKU_GOAL } } } });
    expect(useGame.getState().rollSugorokuDice()).toBeNull();
    expect(SUGOROKU_START).toBe('n0');
  });
});


describe('Phase 4A の ごほうび（ストア）', () => {
  it('地下6階到達・ぬし再戦・7マスだけ かけらが ふえる', () => {
    const day = dayKey(new Date());
    const run = (mode: BattleState['mode'], over: Partial<BattleState> = {}) =>
      useGame.getState().completeBattle(clearedBattle(14, mode, over), 60);
    const shards = () => useGame.getState().save.mythShards;
    useGame.setState({
      save: { ...bossOpen(fresh5()), stamps: 6 },
      battleVenue: { kind: 'dungeon', theme: dungeonThemeOf(day), day, practice: false },
    });
    run('adventure', { cleared: 4 });
    expect(shards()).toBe(2);
    run('adventure', { cleared: 5 });
    expect(shards()).toBe(3);
    run('adventure', { cleared: 6 });
    expect(shards()).toBe(3);
    useGame.setState({ battleVenue: NUSHI_VENUE });
    run('boss', { won: true });
    expect(shards()).toBe(3);
    run('boss', { won: false });
    expect(shards()).toBe(3);
    run('boss', { won: true });
    expect(shards()).toBe(4);
    run('boss', { won: true });
    expect(shards()).toBe(4);
  });

  it('しんわの 合体を セーブから 戻す時、減った分だけ 返る', () => {
    const owned = { count: 1, kizuna: 0, shiny: false, seen: true };
    useGame.setState({
      save: { ...fresh5(), mythShards: 10, collection: { sunraio: owned, tsukikagerou: owned, gurenoh: owned, ryusei: { ...owned, count: 2 } } },
    });
    expect(useGame.getState().fuseMythMons('gurenoh', 'honootori')).toBe(true);
    expect(useGame.getState().save.collection.ryusei.count).toBe(2);
    useGame.getState().importSave(useGame.getState().save);
    expect(useGame.getState().undoLastFusion()).toBe(true);
    expect(useGame.getState().save).toMatchObject({ mythShards: 10, collection: { ryusei: { count: 2 }, honootori: { count: 0 } } });
    expect(useGame.getState().fuseMythMons('sunraio', 'akebono')).toBe(true);
    useGame.getState().importSave(useGame.getState().save);
    expect(useGame.getState().undoLastFusion()).toBe(true);
    expect(useGame.getState().save).toMatchObject({ mythShards: 10, collection: { sunraio: { count: 1 }, tsukikagerou: { count: 1 }, akebono: { count: 0 } } });
    expect(useGame.getState().undoLastFusion()).toBe(false);
  });

  it('ずかん 200たいの ごほうびと しょうごうは セーブしても 1回だけ', () => {
    const initial = fresh5();
    const stages = Object.fromEntries(STAGE_ORDER.map((dan) => [dan, { unlocked: true, bossUnlocked: true, bossDefeated: true }]));
    const targets = [...WILD_IDS, ...LEGEND_IDS, ...MYTH_IDS];
    const last = targets.pop()!;
    const collection = Object.fromEntries(targets.map((id) => [id, { count: 1, kizuna: 0, shiny: false, seen: true }]));
    useGame.setState({ save: { ...initial, stages, collection } });
    const claim = useGame.getState().claimZukanComplete;
    expect(claim()).toBe(false);
    useGame.setState({ save: { ...initial, stages, collection: { ...collection, [last]: collection.hitoden } } });
    expect(claim()).toBe(true);
    expect(claim()).toBe(false);
    const restored = mergeSave(useGame.getState().save);
    expect(restored).toMatchObject({ zukanComplete: true, medals: initial.medals + 200, totalMedals: initial.totalMedals + 200 });
    useGame.setState({ save: restored });
    expect(claim()).toBe(false);
  });

  it('100たい きねんは 1回だけ。チケット・かけら・旧★4が 復元できる', () => {
    const save = fresh5();
    const ids = [...WILD_IDS.slice(0, 75), ...LEGEND_IDS.slice(0, 10), ...MYTH_IDS.slice(0, 3)];
    const found = Object.fromEntries(ids.map((id) => [id, { count: 1, kizuna: 0, shiny: false }]));
    const stages = Object.fromEntries(FIRST_ISLAND_ORDER.map((dan) => [dan, { unlocked: true, bossUnlocked: true, bossDefeated: true }]));
    useGame.setState({ save: { ...save, collection: found, stages, party: ['gurenoh', 'honootori'] } });
    const claim = useGame.getState().claimZukanAnniversary;
    expect(claim()).toBe(false);
    useGame.setState({ save: { ...useGame.getState().save, collection: { ...found, akebono: { count: 1, kizuna: 0, shiny: false } } } });
    expect(claim()).toBe(true);
    expect(claim()).toBe(false);
    const restored = mergeSave(useGame.getState().save);
    expect(restored).toMatchObject({ mythShards: 4, commemorativeTicket: true, zukanAnniversary: true, party: ['gurenoh', 'honootori'] });
    expect(restored.collection.gurenoh.count).toBe(1);
    expect(useGame.getState().drawDailyGacha()).toMatchObject({ shiny: true, free: true, rateUp: true });
    expect(useGame.getState().save.commemorativeTicket).toBe(false);
  });
});

describe('Phase 4B.5 の ごほうび', () => {
  const save = () => useGame.getState().save;

  afterEach(() => vi.restoreAllMocks());

  it('5れん・チケット・メダルでマイレージを共用し、10回ごとにかけらを1こ保存する', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    useGame.setState({ save: { ...fresh5(), medals: 110, dailyTickets: 1, gachaCount: 7, mythShards: 2 } });
    const results = useGame.getState().drawFiveGacha()!;
    expect(results).toHaveLength(5);
    expect(results[4].rarity).toBeGreaterThanOrEqual(2);
    expect(results.map((result) => result.shardsEarned)).toEqual([0, 0, 1, 0, 0]);
    expect(save()).toMatchObject({ medals: 20, gachaCount: 12, mythShards: 3, dailyTickets: 1 });
    expect(useGame.getState().drawFiveGacha()).toBeNull();
    expect(save()).toMatchObject({ medals: 20, gachaCount: 12, mythShards: 3, dailyTickets: 1 });
    useGame.setState({ save: { ...save(), gachaCount: 19 } });
    expect(useGame.getState().drawDailyGacha()?.shardsEarned).toBe(1);
    expect(useGame.getState().drawGacha({ mode: 'medal' })?.shardsEarned).toBe(0);
    expect(mergeSave(save())).toMatchObject({ medals: 0, gachaCount: 21, mythShards: 4 });
  });

  it('ぬし3体撃破のかけらは旧セーブも対象で、再読み込みしても1回だけ', () => {
    const current = fresh5();
    const old = { ...current, mythShards: 3, stages: {
      ...current.stages,
      1: { unlocked: true, bossUnlocked: true, bossDefeated: true },
      5: { unlocked: true, bossUnlocked: true, bossDefeated: true },
      2: { unlocked: true, bossUnlocked: true, bossDefeated: true },
    } };
    const migrated = mergeSave(old);
    expect(migrated).toMatchObject({ mythShards: 5, mythBossGift: true });
    expect(mergeSave(migrated)).toMatchObject({ mythShards: 5, mythBossGift: true });
  });
});

describe('装備のボーナス報酬', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useGame.setState({ battleVenue: DEFAULT_VENUE });
  });

  it('単発・デイリーの排出、重複還元、チケットを同時に保存する', () => {
    const rng = vi.spyOn(Math, 'random').mockReturnValue(0);
    useGame.setState({ save: { ...fresh5(), medals: 20, dailyTickets: 1 } });
    const first = useGame.getState().drawGacha({ mode: 'medal' });
    expect(first?.equipmentReward).toEqual({ id: 'stick', duplicateMedals: 0 });
    expect(useGame.getState().save).toMatchObject({ medals: 0, dailyTickets: 1, gachaCount: 1, shop: { owned: ['stick'] } });
    rng.mockReturnValue(0);
    expect(useGame.getState().drawDailyGacha()?.equipmentReward).toEqual({ id: 'stick', duplicateMedals: 2 });
    expect(useGame.getState().save).toMatchObject({ medals: 2, totalMedals: 2, dailyTickets: 0, gachaCount: 2 });
    expect(useGame.getState().drawDailyGacha()).toBeNull();
  });

  it('5連のモンスター5体と天井、同じ5連中の重複還元を維持する', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    useGame.setState({ save: { ...fresh5(), medals: 90 } });
    const results = useGame.getState().drawFiveGacha()!;
    expect(results).toHaveLength(5);
    expect(results[4].rarity).toBeGreaterThanOrEqual(2);
    expect(results.map((result) => result.equipmentReward)).toEqual(
      [0, 2, 2, 2, 2].map((duplicateMedals) => ({ id: 'stick', duplicateMedals })),
    );
    expect(useGame.getState().save).toMatchObject({ medals: 8, totalMedals: 8, gachaCount: 5, shop: { owned: ['stick'] } });
    expect(useGame.getState().buyEquipment('stick')).toBe(false);
  });

  it('applies the new rarity on the fifth boss win and limits each wall rematch to the first win per day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 13, 12));
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const initial = bossOpen(fresh5());
    for (const dan of [1, 10, 2, 3]) initial.stages[dan].bossDefeated = true;
    useGame.setState({ save: initial, battleVenue: NUSHI_VENUE });
    const play = (mode: BattleState['mode'], won: boolean) =>
      useGame.getState().completeBattle(clearedBattle(0, mode, { won }), 60);
    play('boss', true);
    expect(useGame.getState().summary?.equipmentReward).toEqual({ id: 'boss-crown', duplicateMedals: 0 });
    play('boss', true);
    expect(useGame.getState().summary?.equipmentReward).toBeNull();
    vi.setSystemTime(new Date(2026, 11, 14, 12));
    useGame.setState(({ save }) => ({ save: mergeSave(save) }));
    play('boss', true);
    expect(useGame.getState().summary?.equipmentReward).toEqual({ id: 'boss-crown', duplicateMedals: 5 });
    useGame.setState({ battleVenue: { kind: 'wall', tile: 3 } });
    play('boss', true);
    expect(useGame.getState().summary?.equipmentReward).toEqual({ id: 'mist-cloak', duplicateMedals: 0 });
    play('boss', true);
    expect(useGame.getState().summary?.equipmentReward).toBeNull();
    play('boss', false);
    expect(useGame.getState().summary?.equipmentReward).toBeNull();
    useGame.setState({ battleVenue: DEFAULT_VENUE });
    play('adventure', true);
    expect(useGame.getState().summary?.equipmentReward).toBeNull();
  });

  it.each([
    { kind: 'quest', tile: 6, strong: true },
    { kind: 'dungeon', day: '2026-12-13', theme: 'treasure', practice: true },
    { kind: 'temple' },
  ] as const)('uses the same rarity gate for $kind rewards', (venue) => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const enemies = [{ hp: 0, maxHp: 300, attack: 20, stars: 4 as const }];
    const play = () => {
      useGame.getState().startBattle('adventure', venue);
      useGame.getState().completeBattle(clearedBattle(0, 'adventure', { enemies, cleared: 1 }), 60);
      return useGame.getState().summary?.equipmentReward;
    };
    useGame.setState({ save: fresh5() });
    expect(play()).toBeNull();
    const unlocked = fresh5();
    for (const dan of FIRST_ISLAND_ORDER.slice(0, 5)) unlocked.stages[dan].bossDefeated = true;
    useGame.setState({ save: unlocked });
    expect(play()).toEqual({ id: 'comet-spear', duplicateMedals: 0 });
  });

  it('keeps medals, mastery, existing stamps and one challenger star after the 18th question', () => {
    const save = { ...bossOpen(fresh5()), stamps: 2, challengerStars: 2 };
    useGame.setState({ save, battleVenue: NUSHI_VENUE });
    const plan = buildWall(seededRng(7), { dan: 5, tile: 7 });
    let battle = createBattle('boss', plan, { ...SOLO_TEAM, maxHp: 9999 });
    for (let i = 0; i < 18; i++) battle = answer(battle, currentQuestion(battle).answer).state;
    expect(battle).toMatchObject({ won: false, questionLimitReached: true });
    useGame.getState().completeBattle(battle, 60);
    expect(useGame.getState().summary).toMatchObject({
      retreated: true, total: 18, challengerEarned: 1, defeat: { questionLimitReached: true, advice: { kind: 'big-special' } },
    });
    const after = useGame.getState().save;
    expect(after).toMatchObject({ stamps: 2, challengerStars: 3, medals: 3 });
    expect(after.stages[5].bossDefeated).toBe(false);
    expect(after.masteryByDan[5][1]).toMatchObject({ seen: 2 });
  });

});

it('チームの 強化値が かべバトルの 予報に 反映される', () => {
  const base = { ...freshSave(), partner: 'fire' as const, currentDan: 5, party: ['koinobon', 'ryusei'] };
  const before = wallOutlook(base, 3).forecast;
  const after = wallOutlook({ ...base, plus: { koinobon: 4, ryusei: 5 } }, 3).forecast;
  expect(after.ratio).toBeGreaterThan(before.ratio);
});


describe('さいぜんせんと チャレンジャーほし', () => {
  it('8問正解で 7〜8枚、タマゴは未所持優先で12問完走の1回だけ', () => {
    const initial = { ...freshSave(), partner: 'fire' as const };
    const results = clearedBattle().results.map((r, i) => ({ ...r, firstTryCorrect: i < 8 }));
    const wild = stageOf(1).wildIds.filter((id) => !['pikaichi'].includes(id));
    useGame.setState({ save: { ...initial, collection: { pikaichi: { count: 1, kizuna: 0, shiny: false } } } });
    const play = (won: boolean) => {
      useGame.getState().startBattle('adventure');
      useGame.getState().completeBattle(clearedBattle(10, 'adventure', { won, results }), 60);
      return useGame.getState();
    };
    expect(play(false).summary?.landfall).toBeUndefined();
    const first = play(true);
    expect(first.summary?.medals).toBe(8);
    expect(first.summary?.landfall).toMatchObject({ isNew: true, count: 1 });
    expect(wild).toContain(first.summary?.landfall?.id);
    expect(first.save.stages[1].landfallClaimed).toBe(true);
    expect(play(true).summary).toMatchObject({ medals: 8, challengerEarned: 1 });
    expect(useGame.getState().summary?.landfall).toBeUndefined();
  });

  it('卒業は一度、周回強敵の通常メダルは5枚まで', () => {
    const initial = freshSave();
    initial.stages[1] = { unlocked: true, bossDefeated: true, bossUnlocked: true, landfallClaimed: true };
    initial.stages[10].unlocked = true;
    const results = clearedBattle().results;
    for (const fact of Object.values(initial.masteryByDan[1])) Object.assign(fact, { level: 1, seen: 2, firstTry: 2, streak: 1 });
    // A near-graduate needs only one remaining fact.
    for (const b of MULTIPLIERS.slice(1)) initial.masteryByDan[1][b].level = 2;
    useGame.setState({ save: initial });
    const play = () => {
      useGame.getState().startBattle('adventure', { kind: 'quest', tile: 5, strong: true });
      useGame.getState().completeBattle(clearedBattle(25, 'adventure', { results }), 45);
      return useGame.getState();
    };
    expect(play().summary?.graduatedDans).toEqual([1]);
    expect(frontierDan(useGame.getState().save)).toBe(10);
    expect(play().summary).toMatchObject({ graduatedDans: [], medals: 5, strongBonus: 0 });
  });

  it('危険ルートの通過で一度だけ+2、強敵敗北で+1して装備をもらう', () => {
    const initial = { ...fresh5(), challengerStars: 7, dice: 2 };
    initial.stages[5] = { ...initial.stages[5], wall3: true, sugorokuNode: 'n5' };
    useGame.setState({ save: initial });
    useGame.getState().chooseSugorokuBranch('bold');
    expect(useGame.getState().rollSugorokuDice({ rng: () => 0 })?.move.path).toEqual(['n6b']);
    expect(useGame.getState().save.challengerStars).toBe(9);
    useGame.getState().startBattle('boss', { kind: 'wall', tile: 6 });
    useGame.getState().completeBattle(clearedBattle(0, 'boss', { won: false, results: [{ b: 2, firstTryCorrect: false, usedHint: false }] }), 45);
    expect(useGame.getState().summary).toMatchObject({ challengerEarned: 1, challengeEquipment: { duplicateMedals: 0 } });
    expect(useGame.getState().save.challengerStars).toBe(0);
  });

  it('地図の選択を変えてもダンジョンと日次ぬし再戦は最前線に連動', () => {
    const initial = freshSave();
    for (const dan of [1, 10]) {
      initial.stages[dan] = { unlocked: true, bossDefeated: true, bossUnlocked: true, graduationCelebrated: true };
      for (const fact of Object.values(initial.masteryByDan[dan])) fact.level = 2;
    }
    initial.stages[5].unlocked = true;
    const marked = { ...initial, currentDan: 1 };
    expect(dungeonDans(marked)).toEqual([5, 10]);
    useGame.setState({ save: marked });
    useGame.getState().startBattle('boss');
    useGame.getState().completeBattle(clearedBattle(0, 'boss'), 45);
    expect(useGame.getState().save.mythRematchDay).toBe('');
    useGame.setState(({ save }) => ({ save: { ...save, currentDan: 10 } }));
    useGame.getState().startBattle('boss');
    useGame.getState().completeBattle(clearedBattle(0, 'boss'), 45);
    expect(useGame.getState().save.mythRematchDay).toBe(dayKey(new Date()));
  });
});

describe('SOSと先取りゲストのごほうび', () => {
  function prepared() {
    const save = freshSave();
    save.sessionCount = 10;
    save.stages[1] = { unlocked: true, bossUnlocked: true, bossDefeated: true, landfallClaimed: true, adventureStarted: true };
    save.stages[10].unlocked = true;
    for (const b of MULTIPLIERS) save.masteryByDan[1][b].level = 2;
    return save;
  }

  function play(saveMedals: number, over: Partial<BattleState> = {}) {
    const questions = Array.from({ length: 12 }, (_, i) => makeQuestion(i % 9 + 1, 3, () => 0.4, 1));
    useGame.getState().startBattle('adventure');
    useGame.getState().completeBattle(clearedBattle(saveMedals, 'adventure', { questions, ...over }), 60);
    return useGame.getState();
  }

  it('SOSはてったいで消費せず、完走で一度だけ10枚、次は5枚に戻る', () => {
    const save = prepared();
    save.reviewCare.completed = 7;
    useGame.setState({ save });
    expect(sosDans(save)).toEqual([1]);
    const retreat = play(21, { won: false });
    expect(sosDans(retreat.save)).toEqual([1]);
    expect(retreat.summary).toMatchObject({ medals: 4 });
    const rescue = play(21);
    expect(rescue.summary).toMatchObject({ medals: 10, rescuedIsland: true });
    expect(rescue.save.reviewCare).toMatchObject({ completed: 8, lastPlayed: { 1: 8 } });
    expect(sosDans(rescue.save)).toEqual([]);
    expect(play(21).summary).toMatchObject({ medals: 5 });
  });

  it('Lv2→1 は卒業を維持したままSOSを点灯し、SOS中の誤答で連続発生しない', () => {
    const save = prepared();
    save.stages[1].graduationCelebrated = true;
    useGame.setState({ save });
    const questions = Array.from({ length: 12 }, (_, i) => makeQuestion(i % 9 + 1, 3, () => 0.4, 1));
    const wrong = clearedBattle().results.map((result) => ({ ...result, firstTryCorrect: result.b !== 1 }));
    const setback = play(21, { questions, results: wrong });
    expect(setback.save.masteryByDan[1][1].level).toBe(1);
    expect(frontierDan(setback.save)).toBe(10);
    expect(sosDans(setback.save)).toEqual([1]);
    const rescue = play(21, { questions, results: wrong.map((r) => ({ ...r, firstTryCorrect: r.b !== 2 })) });
    expect(rescue.summary?.rescuedIsland).toBe(true);
    expect(rescue.save.masteryByDan[1][2].level).toBe(1);
    expect(sosDans(rescue.save)).toEqual([]);
    expect(play(21).summary?.medals).toBe(5);
  });

  it('先取りゲストは完走で登録・加入し、所持済みボーナスは10枚以内', () => {
    const save = prepared();
    save.masteryByDan[1][8].level = 1;
    save.masteryByDan[1][9].level = 1;
    useGame.setState({ save });
    const id = stageOf(10).wildIds[0];
    const questions = Array.from({ length: 12 }, (_, i) => makeQuestion(i % 9 + 1, 3, () => 0.4, 1));
    questions[11] = { ...makeQuestion(1, 3, () => 0.4, 10), guest: id };
    const results = clearedBattle().results.map((r, i) => ({ ...r, b: questions[i].b, usedHint: i === 11 || i % 9 >= 7, quick: i < 4 }));
    const first = play(14, { questions, results });
    expect(first.summary).toMatchObject({ scoutDan: 10, guest: { id, joined: true, medals: 0 } });
    expect(first.save.collection[id]?.count).toBe(1);
    expect(first.save.masteryByDan[10][1].seen).toBe(0);
    const repeat = play(12, { questions, results });
    expect(repeat.summary).toMatchObject({ medals: 10, guest: { id, joined: false, medals: 1 } });
    expect(repeat.save.collection[id]?.count).toBe(1);
    useGame.getState().setUpwardInvites(false);
    const disabled = play(12, { questions, results });
    expect(disabled.summary?.scoutDan).toBeUndefined();
    expect(disabled.summary?.guest).toBeUndefined();
  });
});
