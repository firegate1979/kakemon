import { describe, expect, it } from 'vitest';
import {
  answer,
  createBattle,
  currentEnemy,
  currentQuestion,
  FEVER_LENGTH,
  markHint,
  totalQuestions,
  type BattleState,
  type HitEvent,
} from './battle';
import { canDraw, draw, MAX_KIZUNA, type GachaState } from './gacha';
import { allMastered, applyResults, initialFact, initialMastery, masteredCount, needsAutoHint, updateFact } from './mastery';
import { ANSWER_LOCK_MS, isAnswerLocked, makeChoices, makeQuestion, reshuffleChoices } from './questions';
import { seededRng, shuffle, type Rng } from './rng';
import { BOSS_STATS, buildAdventure, buildBoss, buildOrder, ENEMY_STATS, FIRST_ADVENTURE_HP, scaleEnemy, SESSION_LENGTH } from './session';
import { MULTIPLIERS, type MasteryMap } from './types';

const POOL = ['a', 'b', 'c', 'd', 'e'];

/** 決まった値を順番に返す乱数（最後の値をくり返す）。 */
function scripted(values: number[]): Rng {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

function masteryAt(level: 0 | 1 | 2, session = 1): MasteryMap {
  const m = initialMastery();
  for (const b of MULTIPLIERS) m[b] = { level, levelSession: session, seen: 1, correct: 1, wrong: 0 };
  return m;
}

/** ぜんぶ正解で最後まで進める。 */
function playPerfect(s: BattleState): { state: BattleState; events: HitEvent[] } {
  const events: HitEvent[] = [];
  let state = s;
  while (!state.finished) {
    const r = answer(state, currentQuestion(state).answer);
    state = r.state;
    events.push(r.event as HitEvent);
  }
  return { state, events };
}

describe('rng', () => {
  it('同じ種なら同じ列になる', () => {
    const a = seededRng(42);
    const b = seededRng(42);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it('0以上1未満を返す', () => {
    const r = seededRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('shuffle は中身を変えずにならべかえる', () => {
    const out = shuffle(seededRng(3), MULTIPLIERS);
    expect(out.slice().sort((x, y) => x - y)).toEqual([...MULTIPLIERS]);
  });
});

describe('おぼえ度（0〜2）', () => {
  it('はじめは全部0', () => {
    const m = initialMastery();
    expect(Object.keys(m)).toHaveLength(9);
    expect(MULTIPLIERS.every((b) => m[b].level === 0)).toBe(true);
    expect(allMastered(m)).toBe(false);
  });

  it('最初の1回で正解すると 0→1', () => {
    const f = updateFact(initialFact(), { firstTryCorrect: true, usedHint: false, sessionId: 1 });
    expect(f.level).toBe(1);
    expect(f.levelSession).toBe(1);
    expect(f.correct).toBe(1);
  });

  it('ヒントを見て正解しても 0→1 になる（であい）', () => {
    const f = updateFact(initialFact(), { firstTryCorrect: true, usedHint: true, sessionId: 1 });
    expect(f.level).toBe(1);
  });

  it('同じセッションでは 1→2 に上がらない', () => {
    let f = updateFact(initialFact(), { firstTryCorrect: true, usedHint: false, sessionId: 1 });
    f = updateFact(f, { firstTryCorrect: true, usedHint: false, sessionId: 1 });
    expect(f.level).toBe(1);
  });

  it('次のセッションでヒントなし正解すると 1→2', () => {
    let f = updateFact(initialFact(), { firstTryCorrect: true, usedHint: false, sessionId: 1 });
    f = updateFact(f, { firstTryCorrect: true, usedHint: false, sessionId: 2 });
    expect(f.level).toBe(2);
  });

  it('ヒントを見た正解では 1→2 に上がらない', () => {
    let f = updateFact(initialFact(), { firstTryCorrect: true, usedHint: false, sessionId: 1 });
    f = updateFact(f, { firstTryCorrect: true, usedHint: true, sessionId: 2 });
    expect(f.level).toBe(1);
  });

  it('まちがえると 2→1 にもどり、次のセッションでまた2にできる', () => {
    const two = { level: 2 as const, levelSession: 2, seen: 2, correct: 2, wrong: 0 };
    const down = updateFact(two, { firstTryCorrect: false, usedHint: false, sessionId: 3 });
    expect(down.level).toBe(1);
    expect(down.wrong).toBe(1);
    const same = updateFact(down, { firstTryCorrect: true, usedHint: false, sessionId: 3 });
    expect(same.level).toBe(1);
    const up = updateFact(same, { firstTryCorrect: true, usedHint: false, sessionId: 4 });
    expect(up.level).toBe(2);
  });

  it('まちがえても 0と1は下がらない', () => {
    const zero = updateFact(initialFact(), { firstTryCorrect: false, usedHint: false, sessionId: 1 });
    expect(zero.level).toBe(0);
    const one = updateFact({ ...initialFact(), level: 1, levelSession: 1 }, { firstTryCorrect: false, usedHint: false, sessionId: 2 });
    expect(one.level).toBe(1);
  });

  it('もとの状態を書きかえない', () => {
    const f = initialFact();
    updateFact(f, { firstTryCorrect: true, usedHint: false, sessionId: 1 });
    expect(f).toEqual(initialFact());
  });

  it('2セッション全問正解で9問すべて おぼえ度2（ぬし解放）', () => {
    const all = MULTIPLIERS.map((b) => ({ b, firstTryCorrect: true, usedHint: false }));
    const s1 = applyResults(initialMastery(), all, 1);
    expect(masteredCount(s1)).toBe(0);
    expect(allMastered(s1)).toBe(false);
    const s2 = applyResults(s1, all, 2);
    expect(masteredCount(s2)).toBe(9);
    expect(allMastered(s2)).toBe(true);
  });

  it('おぼえ度0の問題だけ 自動ヒント', () => {
    expect(needsAutoHint(initialFact())).toBe(true);
    expect(needsAutoHint(undefined)).toBe(true);
    expect(needsAutoHint({ ...initialFact(), level: 1 })).toBe(false);
  });
});

describe('選択肢', () => {
  it('正解がちょうど1つ・重複なし・正の5の倍数', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rng = seededRng(seed);
      for (const b of MULTIPLIERS) {
        for (const count of [3, 4]) {
          const c = makeChoices(b, count, rng);
          expect(c).toHaveLength(count);
          expect(new Set(c).size).toBe(count);
          expect(c.filter((v) => v === 5 * b)).toHaveLength(1);
          expect(c.every((v) => v > 0 && v % 5 === 0)).toBe(true);
        }
      }
    }
  });

  it('まちがいの候補は 答えから15以内、かつ 5〜50 の中', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed);
      for (const b of MULTIPLIERS) {
        for (const count of [3, 4]) {
          const c = makeChoices(b, count, rng);
          expect(c.every((v) => Math.abs(v - 5 * b) <= 15)).toBe(true);
          expect(c.every((v) => v >= 5 && v <= 50)).toBe(true);
        }
      }
    }
  });

  it('makeQuestion は式と答えがそろっている', () => {
    const q = makeQuestion(7, 3, seededRng(1));
    expect(q).toMatchObject({ a: 5, b: 7, answer: 35 });
    expect(q.choices).toContain(35);
  });

  it('やり直しでは同じ選択肢をならべかえるだけ', () => {
    const q = makeQuestion(4, 3, seededRng(1));
    const r = reshuffleChoices(q, seededRng(2));
    expect(r.choices.slice().sort()).toEqual(q.choices.slice().sort());
    expect(r.answer).toBe(q.answer);
  });

  it('出題直後0.4秒はロック', () => {
    expect(ANSWER_LOCK_MS).toBe(400);
    expect(isAnswerLocked(1000, 1000)).toBe(true);
    expect(isAnswerLocked(1000, 1399)).toBe(true);
    expect(isAnswerLocked(1000, 1400)).toBe(false);
  });
});

describe('出題順（1セッション12問）', () => {
  it('はじめてのセッションは 5×1 から じゅんばん', () => {
    const order = buildOrder(initialMastery(), seededRng(1));
    expect(order).toHaveLength(SESSION_LENGTH);
    expect(order.slice(0, 9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('どのセッションでも 9問すべてが出て、同じ問題はつづかない', () => {
    const maps = [initialMastery(), masteryAt(1), masteryAt(2)];
    for (const m of maps) {
      for (let seed = 1; seed <= 200; seed++) {
        const order = buildOrder(m, seededRng(seed));
        expect(order).toHaveLength(12);
        for (const b of MULTIPLIERS) expect(order).toContain(b);
        for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1]);
      }
    }
  });

  it('おかわり3問は にがてな問題', () => {
    const m = masteryAt(2);
    for (const b of [3, 6, 8]) m[b] = { ...m[b], level: 1, wrong: 2 };
    for (let seed = 1; seed <= 30; seed++) {
      const order = buildOrder(m, seededRng(seed));
      for (const b of MULTIPLIERS) {
        expect(order.filter((x) => x === b)).toHaveLength([3, 6, 8].includes(b) ? 2 : 1);
      }
    }
  });

  it('最初と最後は とくいな問題', () => {
    const m = masteryAt(1);
    m[2] = { ...m[2], level: 2 };
    m[5] = { ...m[5], level: 2 };
    for (let seed = 1; seed <= 30; seed++) {
      const order = buildOrder(m, seededRng(seed));
      expect([order[0], order[11]].sort()).toEqual([2, 5]);
    }
  });

  it('同じ種なら同じ出題になる', () => {
    expect(buildOrder(masteryAt(1), seededRng(5))).toEqual(buildOrder(masteryAt(1), seededRng(5)));
  });

  it('ぼうけんは 12問 とおし・3択。てきは 問題数ぶん ならんでいる（たりなく ならない）', () => {
    const plan = buildAdventure(masteryAt(1), seededRng(11));
    expect(plan.questions).toHaveLength(SESSION_LENGTH);
    expect(plan.questions.every((q) => q.choices.length === 3)).toBe(true);
    expect(plan.enemies).toHaveLength(SESSION_LENGTH);
    expect(plan.attackEvery).toBe(3);
    // レア度を わたさなければ 全員 ★1（HP80・こうげき10）
    expect(plan.enemies.every((e) => e.hp === 80 && e.attack === 10)).toBe(true);
  });

  it('てきの つよさは レア度で きまる: ★1 80/10・★2 100/20・★3 120/30', () => {
    expect(ENEMY_STATS).toEqual({ 1: { hp: 80, attack: 10 }, 2: { hp: 100, attack: 20 }, 3: { hp: 120, attack: 30 } });
    const plan = buildAdventure(masteryAt(1), seededRng(4), { rarities: [3, 2, 1] });
    expect(plan.enemies.slice(0, 4)).toEqual([
      { hp: 120, attack: 30 },
      { hp: 100, attack: 20 },
      { hp: 80, attack: 10 },
      { hp: 80, attack: 10 },
    ]);
  });

  it('出る問題は てきの レア度や つよさの せっていに よらない（同じ種なら 同じ12問）', () => {
    const base = buildAdventure(masteryAt(1), seededRng(9)).questions;
    expect(buildAdventure(masteryAt(1), seededRng(9), { rarities: [3, 3, 3], difficulty: 'easy' }).questions).toEqual(base);
  });

  it('はじめての ぼうけん: モヤは 30 / 100 / 85（5とびの じゅんばんに 合わせてある）', () => {
    expect(FIRST_ADVENTURE_HP).toEqual([30, 100, 85]);
    for (const difficulty of ['normal', 'easy'] as const) {
      const plan = buildAdventure(initialMastery(), seededRng(3), { difficulty });
      expect(plan.questions.slice(0, 9).map((q) => q.b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(plan.enemies.slice(0, 3).map((e) => e.hp)).toEqual([30, 100, 85]);
    }
    // 2回目からは いつもの モヤ
    expect(buildAdventure(masteryAt(1), seededRng(3)).enemies[0].hp).toBe(80);
  });

  it('ぬしは 9問・4択・ゴッチ1体（HP300・こうげき20・2問ごと）', () => {
    const plan = buildBoss(seededRng(3));
    expect(plan.questions.map((q) => q.b).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(plan.questions.every((q) => q.choices.length === 4)).toBe(true);
    expect(plan.enemies).toEqual([{ hp: 300, attack: 20 }]);
    expect(plan.attackEvery).toBe(2);
    expect(BOSS_STATS).toEqual({ hp: 300, attack: 20 });
  });

  it('てきの つよさ「やさしい」: モヤは 7わり・モヤモヤだまは はんぶん（問題は 同じ）', () => {
    expect(scaleEnemy({ hp: 80, attack: 10 }, 'easy')).toEqual({ hp: 55, attack: 5 });
    expect(scaleEnemy({ hp: 100, attack: 20 }, 'easy')).toEqual({ hp: 70, attack: 10 });
    expect(scaleEnemy({ hp: 120, attack: 30 }, 'easy')).toEqual({ hp: 85, attack: 15 });
    expect(scaleEnemy({ hp: 300, attack: 20 }, 'easy')).toEqual({ hp: 210, attack: 10 });
    expect(scaleEnemy({ hp: 80, attack: 10 }, 'normal')).toEqual({ hp: 80, attack: 10 });
    expect(buildBoss(seededRng(3), { difficulty: 'easy' }).enemies).toEqual([{ hp: 210, attack: 10 }]);
    expect(buildBoss(seededRng(3), { difficulty: 'easy' }).questions).toEqual(buildBoss(seededRng(3)).questions);
  });
});

describe('バトル', () => {
  const adventure = () => createBattle('adventure', buildAdventure(masteryAt(1), seededRng(21)));

  it('正解すると 答えの数がそのままダメージ', () => {
    const s = adventure();
    const q = currentQuestion(s);
    const hp = currentEnemy(s).hp;
    const { state, event } = answer(s, q.answer);
    expect(event.type).toBe('hit');
    expect((event as HitEvent).damage).toBe(q.answer);
    expect(state.enemies[0].hp).toBe(Math.max(0, hp - q.answer));
    expect(state.combo).toBe(1);
  });

  it('全問正解で かならず 12問 出て、12問目で おわる', () => {
    const start = adventure();
    expect(totalQuestions(start)).toBe(12);
    const { state, events } = playPerfect(start);
    expect(events).toHaveLength(12);
    expect(state.finished).toBe(true);
    expect(events.slice(0, 11).every((e) => !e.finished)).toBe(true);
    expect(events[11]).toMatchObject({ finished: true, enemyDefeated: true, hpAfter: 0 });
    expect(state.results).toHaveLength(12);
    expect(state.results.every((r) => r.firstTryCorrect)).toBe(true);
    expect(state.results.map((r) => r.b)).toEqual(start.questions.map((q) => q.b));
  });

  it('ふつうの まちがい: HPがへり、メダルはそのままで 同じ問題をもう一度', () => {
    const s = adventure();
    const q = currentQuestion(s);
    const wrong = q.choices.find((c) => c !== q.answer)!;
    const { state, event } = answer(s, wrong);
    expect(event).toMatchObject({ type: 'miss', chosen: wrong, correctAnswer: q.answer, orbAdvanced: true, orbs: 1, counter: { damage: 10 } });
    expect(state.enemies[0].hp).toBe(s.enemies[0].hp);
    expect(state.medalsEarned).toBe(0);
    expect(state.partyHp).toBe(s.partyHp - 10);
    expect(currentQuestion(state)).toBe(q);
    expect(state.results).toHaveLength(0);
  });

  it('やり直しの正解: ダメージは入るがメダルなし、結果は「最初の1回ではない」', () => {
    const s = adventure();
    const q = currentQuestion(s);
    const wrong = q.choices.find((c) => c !== q.answer)!;
    const missed = answer(s, wrong).state;
    const { state, event } = answer(missed, q.answer);
    const hit = event as HitEvent;
    expect(hit.retry).toBe(true);
    expect(hit.damage).toBe(q.answer);
    expect(hit.medals).toBe(0);
    expect(hit.word).toBe('ドン！');
    expect(state.combo).toBe(0);
    expect(state.results[0]).toEqual({ b: q.b, firstTryCorrect: false, usedHint: false });
  });

  it('ヒントを見ると結果に記録されるが、コンボとメダルは減らない', () => {
    const s = markHint(adventure());
    const { state, event } = answer(s, currentQuestion(s).answer);
    expect(state.results[0].usedHint).toBe(true);
    expect((event as HitEvent).medals).toBe(0);
    expect(state.combo).toBe(1);
    expect(state.hintUsed).toBe(false);
  });

  it('2回のいっぱつ正解で1枚、コンボ3から擬音が強くなる', () => {
    // モヤが はれない 大きな てき（メダルの おまけが まざらないように）
    const plan = buildAdventure(masteryAt(1), seededRng(21));
    const { events } = playPerfect(createBattle('adventure', { ...plan, enemies: plan.enemies.map(() => ({ hp: 9999, attack: 0 })) }));
    expect(events[0]).toMatchObject({ combo: 1, medals: 0, word: 'ドン！' });
    expect(events[1]).toMatchObject({ combo: 2, medals: 1, word: 'ドン！' });
    expect(events[2]).toMatchObject({ combo: 3, medals: 0, word: 'ドドン！' });
  });

  it('コンボ5で初回のフィーバーメダル、フィーバーは次の3問', () => {
    const plan = buildAdventure(masteryAt(1), seededRng(21));
    const { events } = playPerfect(createBattle('adventure', { ...plan, enemies: plan.enemies.map(() => ({ hp: 9999, attack: 0 })) }));
    expect(events[4]).toMatchObject({ combo: 5, medals: 1, feverStarted: true, fever: false, word: 'キラーン！' });
    expect(events.slice(5, 8).map((e) => [e.fever, e.medals])).toEqual([[true, 1], [true, 0], [true, 1]]);
    expect(events[8].fever).toBe(false);
    // コンボ10で2回目のフィーバー（11・12問目）
    expect(events[9]).toMatchObject({ combo: 10, feverStarted: true, fever: false });
    expect(events.map((e, i) => (e.fever ? i : -1)).filter((i) => i >= 0)).toEqual([5, 6, 7, 10, 11]);
    expect(FEVER_LENGTH).toBe(3);
  });

  it('全問正解のメダルは 10〜16 におさまる', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { state } = playPerfect(createBattle('adventure', buildAdventure(masteryAt(1), seededRng(seed))));
      expect(state.medalsEarned).toBeGreaterThanOrEqual(10);
      expect(state.medalsEarned).toBeLessThanOrEqual(16);
      expect(state.maxCombo).toBe(12);
    }
  });

  it('まちがえるとコンボは0にもどる', () => {
    let s = adventure();
    s = answer(s, currentQuestion(s).answer).state;
    s = answer(s, currentQuestion(s).answer).state;
    expect(s.combo).toBe(2);
    s = answer(s, -1).state;
    expect(s.combo).toBe(0);
    expect(s.maxCombo).toBe(2);
  });

  it('ぬしバトル: かならず 9問。さいごの問題で モヤが はれて 努力ぶんの メダルは 3まいまで', () => {
    const start = createBattle('boss', buildBoss(seededRng(8)));
    expect(currentEnemy(start).hp).toBe(300);
    const { state, events } = playPerfect(start);
    expect(events).toHaveLength(9);
    expect(events.reduce((s, e) => s + e.damage, 0)).toBe(225);
    expect(state.enemies[0].hp).toBe(0);
    expect(events[8]).toMatchObject({ enemyDefeated: true, finished: true, word: 'ドッカーン！' });
    expect(events.slice(0, 8).every((e) => !e.enemyDefeated)).toBe(true);
    // やさしい なら 全問やり直しでも、努力ぶんの メダルは 1まい。
    let s = { ...start, difficulty: 'easy' as const } as BattleState;
    while (!s.finished) {
      s = answer(s, -1).state;
      s = answer(s, currentQuestion(s).answer).state;
    }
    expect(s.enemies[0].hp).toBe(0);
    expect(s.results).toHaveLength(9);
    expect(state.medalsEarned).toBe(3);
    expect(s.medalsEarned).toBe(1);
  });

  it('終わったバトルには答えられない', () => {
    const { state } = playPerfect(adventure());
    expect(() => answer(state, 5)).toThrow();
  });

  it('もとの状態を書きかえない', () => {
    const s = adventure();
    const snapshot = JSON.stringify(s);
    answer(s, currentQuestion(s).answer);
    answer(s, -1);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('メダルガチャ', () => {
  const fresh = (medals = 100): GachaState => ({ medals, collection: {}, dupStreak: 0 });

  it('20メダルないと引けない', () => {
    expect(canDraw({ medals: 19 })).toBe(false);
    expect(canDraw({ medals: 20 })).toBe(true);
    expect(() => draw(fresh(19), POOL, seededRng(1))).toThrow();
  });

  it('1回で20メダルへり、はじめての子は NEW（青い光）', () => {
    // 乱数: [色違い判定=0.9（はずれ）, 抽選=0.0（a）]
    const { state, result } = draw(fresh(50), POOL, scripted([0.9, 0.0]));
    expect(state.medals).toBe(30);
    expect(result).toMatchObject({ id: 'a', isNew: true, shiny: false, kizuna: 0, light: 'blue', pity: false });
    expect(state.collection.a).toEqual({ count: 1, kizuna: 0, shiny: false, seen: true });
    expect(state.dupStreak).toBe(0);
  });

  it('かぶると キズナ★が上がる（白い光）', () => {
    const first = draw(fresh(), POOL, scripted([0.9, 0.0])).state;
    const { state, result } = draw(first, POOL, scripted([0.9, 0.0]));
    expect(result).toMatchObject({ id: 'a', isNew: false, kizuna: 1, kizunaUp: true, light: 'white' });
    expect(state.dupStreak).toBe(1);
    expect(state.collection.a.count).toBe(2);
  });

  it('キズナ★は5まで', () => {
    let s = fresh(20 * 20);
    s.collection = { a: { count: 6, kizuna: MAX_KIZUNA, shiny: true }, b: { count: 1, kizuna: 0, shiny: true }, c: { count: 1, kizuna: 0, shiny: true }, d: { count: 1, kizuna: 0, shiny: true }, e: { count: 1, kizuna: 0, shiny: true } };
    const { result } = draw(s, POOL, scripted([0.9, 0.0]));
    expect(result.kizuna).toBe(MAX_KIZUNA);
    expect(result.kizunaUp).toBe(false);
  });

  it('色違いは 乱数が 1/8 未満のとき（★1の色違いは 金の光。虹は ★3 と ★2の色違いだけ）', () => {
    const first = draw(fresh(), POOL, scripted([0.1, 0.0]));
    expect(first.result).toMatchObject({ shiny: true, newShiny: true, isNew: true, light: 'gold' });
    const gold = draw(first.state, POOL, scripted([0.1249, 0.0]));
    expect(gold.result).toMatchObject({ shiny: true, newShiny: false, isNew: false, light: 'gold' });
    const none = draw(fresh(), POOL, scripted([0.125, 0.0]));
    expect(none.result.shiny).toBe(false);
  });

  it('色違いの出る割合は およそ 1/8', () => {
    const rng = seededRng(2026);
    let shiny = 0;
    const n = 8000;
    for (let i = 0; i < n; i++) {
      if (draw(fresh(20), POOL, rng).result.shiny) shiny++;
    }
    expect(shiny / n).toBeGreaterThan(0.1);
    expect(shiny / n).toBeLessThan(0.15);
  });

  it('天井: 2回つづけてかぶると 3回目はかならず NEW', () => {
    let s = fresh();
    s = draw(s, POOL, scripted([0.9, 0.0])).state; // a NEW
    s = draw(s, POOL, scripted([0.9, 0.0])).state; // a かぶり1
    s = draw(s, POOL, scripted([0.9, 0.0])).state; // a かぶり2
    expect(s.dupStreak).toBe(2);
    // 乱数が「a」を指していても、まだいない子（b）が出る
    const { state, result } = draw(s, POOL, scripted([0.9, 0.0]));
    expect(result).toMatchObject({ id: 'b', isNew: true, pity: true });
    expect(state.dupStreak).toBe(0);
  });

  it('どんな乱数でも かぶりは2回までしか つづかない（全員そろうまで）', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const rng = seededRng(seed);
      let s = fresh(20 * 15);
      let streak = 0;
      let draws = 0;
      while (Object.keys(s.collection).length < POOL.length) {
        const r = draw(s, POOL, rng);
        s = r.state;
        draws++;
        streak = r.result.isNew ? 0 : streak + 1;
        expect(streak).toBeLessThanOrEqual(2);
      }
      // 最悪でも 1 + 4×3 = 13回で全員そろう
      expect(draws).toBeLessThanOrEqual(13);
    }
  });

  it('全員そろったあとの天井は まだ持っていない色違い', () => {
    const s: GachaState = {
      medals: 100,
      dupStreak: 2,
      collection: Object.fromEntries(POOL.map((id) => [id, { count: 1, kizuna: 0, shiny: id !== 'd' }])),
    };
    const { state, result } = draw(s, POOL, scripted([0.9, 0.0]));
    expect(result).toMatchObject({ id: 'd', shiny: true, newShiny: true, isNew: false, pity: true, light: 'gold' });
    expect(state.dupStreak).toBe(0);
    expect(state.collection.d.shiny).toBe(true);
  });

  it('もとの状態を書きかえない', () => {
    const s = fresh();
    draw(s, POOL, seededRng(1));
    expect(s).toEqual(fresh());
  });
});
