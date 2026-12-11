import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BattleState } from '../engine/battle';
import { SOLO_TEAM } from '../engine/party';
import { useGame } from './gameStore';
import { freshSave } from './saveData';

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
    useGame.setState({ save: { ...freshSave(), partner: 'fire', introDone: true } });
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
    expect(state.save).toEqual(freshSave());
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
    expect(state.save).toEqual(freshSave());
  });
});

/** 12もん ぜんぶ いっぱつ せいかいの ぼうけん（medals: バトルで あつめた メダル）。 */
function clearedBattle(medals = 14, mode: BattleState['mode'] = 'adventure', over: Partial<BattleState> = {}): BattleState {
  return {
    mode,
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
    downs: 0,
    gauge: 5,
    armed: false,
    specials: 1,
    cleared: 4,
    dizzy: false,
    pursuitDamage: 0,
    genkiBonus: 2,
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
    useGame.setState({
      save: { ...freshSave(), partner: 'fire', introDone: true },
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
    expect(save()).toMatchObject({ dailyDay: '2026-12-12', dailyTickets: 1, stamps: 1, shinyBoost: false, medals: 14 });
    const summary = useGame.getState().summary!;
    expect(summary.daily).toMatchObject({ granted: true, ticketAdded: true, stampNo: 1 });
    expect(summary.stamps).toBe(1);
    expect(useGame.getState().screen).toBe('result');
  });

  it('同じ日の 2回目の クリアでは ふえない（メダルは いつもどおり）', () => {
    clear(14);
    at(2026, 12, 12, 23, 59);
    clear(10);
    expect(save()).toMatchObject({ dailyTickets: 1, stamps: 1, medals: 24, sessionCount: 2 });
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
    useGame.setState({ save: { ...save(), bossUnlocked: true, bossDefeated: true } });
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

  it('4こめの スタンプで メダル+10（所持・累計の どちらにも 入る）', () => {
    useGame.setState({ save: { ...save(), stamps: 3, dailyDay: '2026-12-11', medals: 5, totalMedals: 50 } });
    clear(14);
    expect(save()).toMatchObject({ stamps: 4, medals: 5 + 14 + 10, totalMedals: 50 + 14 + 10 });
    const summary = useGame.getState().summary!;
    expect(summary.medals).toBe(14);
    expect(summary.daily).toMatchObject({ stampNo: 4, medalBonus: 10 });
  });

  it('チケットが あれば メダル0でも ガチャを ひける。天井カウンターは 共通で すすむ', () => {
    clear(0);
    expect(save().medals).toBe(0);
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
    expect(useGame.getState().drawGacha()!.free).toBe(true);
    expect(save()).toMatchObject({ medals: 30, dailyTickets: 0 });
    expect(useGame.getState().drawGacha()!.free).toBe(false);
    expect(save()).toMatchObject({ medals: 10, dailyTickets: 0, gachaCount: 2 });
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
      save: { ...freshSave(), partner: 'fire', introDone: true, collection: { hitoden: { count: 1, kizuna: 0, shiny: false } } },
      screen: 'home',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  it('リザルトに はらした かず・げんきボーナス・ノーダウンおうかんが のる', () => {
    useGame.getState().completeBattle(clearedBattle(20, 'adventure', { cleared: 5, genkiBonus: 3, partyHp: 90, downs: 0, specials: 2 }), 60);
    expect(useGame.getState().summary).toMatchObject({ cleared: 5, genkiBonus: 3, crown: true, hp: 90, maxHp: 100, specials: 2, medals: 20 });
    // げんきボーナスは バトルの メダルに ふくまれる（二重に 足さない）
    expect(save().medals).toBe(20);
  });

  it('ダウンした ぼうけんは おうかんなし（クリアは クリア。メダルも スタンプも もらえる）', () => {
    useGame.getState().completeBattle(clearedBattle(12, 'adventure', { cleared: 3, genkiBonus: 0, partyHp: 50, downs: 1 }), 60);
    expect(useGame.getState().summary).toMatchObject({ crown: false, genkiBonus: 0, cleared: 3 });
    expect(useGame.getState().screen).toBe('result');
    expect(save().medals).toBe(12);
    expect(save().stamps).toBe(1);
  });

  it('ぬしは たおす前は なかまに できない。たおした あとは 編成できる', () => {
    expect(useGame.getState().joinParty('gotchi')).toBe(false);
    expect(save().party).toEqual([]);
    useGame.setState({ save: { ...save(), bossUnlocked: true } });
    useGame.getState().completeBattle(clearedBattle(20, 'boss'), 60);
    expect(save().bossDefeated).toBe(true);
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
