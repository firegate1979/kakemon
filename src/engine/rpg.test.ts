import { describe, expect, it } from 'vitest';
import { BOSS_ID, WILD_5 } from '../data/monsters';
import {
  answer,
  armSpecial,
  canArm,
  createBattle,
  currentEnemy,
  currentQuestion,
  DEFEAT_BONUS,
  genkiBonus,
  isLastQuestion,
  orbsLit,
  SPECIAL_GAUGE_MAX,
  type BattleState,
  type HitEvent,
  type MissEvent,
} from './battle';
import { initialMastery } from './mastery';
import { SOLO_TEAM, teamStats, type TeamStats } from './party';
import { seededRng } from './rng';
import { buildAdventure, buildBoss, type BattlePlan, type EnemyPlan } from './session';
import { MULTIPLIERS, type MasteryMap } from './types';

function masteryAt(level: 0 | 1 | 2): MasteryMap {
  const m = initialMastery();
  for (const b of MULTIPLIERS) m[b] = { level, levelSession: 1, seen: 1, correct: 1, wrong: 0 };
  return m;
}

const plan = (seed: number) => buildAdventure(masteryAt(1), seededRng(seed));
/** てきを ぜんぶ 同じ つよさに そろえた よてい。 */
const withEnemies = (p: BattlePlan, enemy: EnemyPlan): BattlePlan => ({ ...p, enemies: p.questions.map(() => ({ ...enemy })) });
/** モヤが はれない 大きな てき（こうげきなし）。 */
const WALL: EnemyPlan = { hp: 99999, attack: 0 };
const team = (over: Partial<TeamStats>): TeamStats => ({ ...SOLO_TEAM, ...over });

interface PlayOptions {
  /** この問題（0 はじまり）だけ 1回 まちがえる */
  wrongAt?: (n: number) => boolean;
  /** ゲージが たまったら すぐ かまえる */
  arm?: boolean;
}

/** きまった あそび方で 最後まで すすめる。 */
function play(start: BattleState, opts: PlayOptions = {}) {
  let s = start;
  const hits: HitEvent[] = [];
  const misses: MissEvent[] = [];
  let n = 0;
  while (!s.finished) {
    if (opts.arm) s = armSpecial(s);
    if (opts.wrongAt?.(n)) {
      const r = answer(s, -1);
      misses.push(r.event as MissEvent);
      s = r.state;
    }
    const r = answer(s, currentQuestion(s).answer);
    hits.push(r.event as HitEvent);
    s = r.state;
    n++;
  }
  return { state: s, hits, misses };
}

const STRONG = teamStats(['koinobon', 'ryusei'], true);
const TANK = teamStats(['mikazukin', 'nijipega'], true);

describe('学習の芯は パーティが だれでも 変わらない', () => {
  const patterns: ((n: number) => boolean)[] = [() => false, (n) => n % 3 === 1, (n) => n === 0 || n === 7, () => true];

  it('かならず 12問（ぬしは 9問）。出る問題・じゅんばん・おぼえ度の記録は まったく同じ', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const wrongAt of patterns) {
        for (const mode of ['adventure', 'boss'] as const) {
          const p = mode === 'boss' ? buildBoss(seededRng(seed)) : plan(seed);
          const solo = play(createBattle(mode, p), { wrongAt });
          for (const t of [STRONG, TANK]) {
            for (const arm of [false, true]) {
              const got = play(createBattle(mode, p, t), { wrongAt, arm });
              expect(got.hits).toHaveLength(mode === 'boss' ? 9 : 12);
              expect(got.state.results).toEqual(solo.state.results);
              expect(got.hits.map((e) => e.retry)).toEqual(solo.hits.map((e) => e.retry));
              // 大きく出る数字は いつも「答え」
              expect(got.hits.map((e) => e.damage)).toEqual(p.questions.map((q) => q.answer));
            }
          }
        }
      }
    }
  });

  it('大きく出る数字は 答えの数だけ（ついげき・ひっさつが あっても 5×b の ままで 変わらない）', () => {
    const { hits } = play(createBattle('adventure', plan(7), STRONG), { arm: true });
    for (const e of hits) {
      expect(e.damage % 5).toBe(0);
      expect(e.damage).toBeGreaterThanOrEqual(5);
      expect(e.damage).toBeLessThanOrEqual(45);
    }
    expect(hits.some((e) => e.special?.kind === 'special')).toBe(true);
  });

  it('やり直しの正解は なかまが いても メダル0・ついげきなし・ゲージも ふえない', () => {
    const s = createBattle('adventure', withEnemies(plan(9), WALL), STRONG);
    const missed = answer(s, -1).state;
    const { state, event } = answer(missed, currentQuestion(missed).answer);
    const hit = event as HitEvent;
    expect(hit).toMatchObject({ retry: true, medals: 0, pursuit: [], gauge: 0 });
    expect(hit.total).toBe(hit.damage);
    expect(state.gauge).toBe(0);
    expect(state.results[0].firstTryCorrect).toBe(false);
  });

  it('まちがえても げんき（HP）は へらない・ゲージも へらない（せめない）', () => {
    // てきが つよくても、まちがいだけでは げんきは 1 も へらない
    const p = withEnemies(plan(4), { hp: 99999, attack: 30 });
    let s = createBattle('adventure', p);
    for (let i = 0; i < 20; i++) {
      const before = s;
      const r = answer(s, -1);
      s = r.state;
      expect(r.event.type).toBe('miss');
      expect(s.partyHp).toBe(before.partyHp);
      expect(s.gauge).toBe(before.gauge);
      expect(s.downs).toBe(0);
    }
    // ぜんぶ いっぱつ と、まいかい 1回 まちがえる のとで、うける こうげきは 同じ
    const clean = play(createBattle('adventure', p));
    const messy = play(createBattle('adventure', p), { wrongAt: () => true });
    expect(messy.hits.map((e) => e.attack?.damage ?? 0)).toEqual(clean.hits.map((e) => e.attack?.damage ?? 0));
    expect(messy.state.partyHp).toBe(clean.state.partyHp);
    // ゲージは まちがえた問題で ふえないだけ
    let g = createBattle('adventure', withEnemies(plan(4), WALL));
    g = answer(g, currentQuestion(g).answer).state;
    g = answer(g, currentQuestion(g).answer).state;
    expect(g.gauge).toBe(2);
    g = answer(g, -1).state;
    expect(g.gauge).toBe(2);
    g = answer(g, currentQuestion(g).answer).state;
    expect(g.gauge).toBe(2);
  });

  it('負けは ない: どんなに つよい てきでも かならず さいごまで いける', () => {
    const p = withEnemies(plan(2), { hp: 99999, attack: 999 });
    const { state, hits } = play(createBattle('adventure', p), { wrongAt: () => true });
    expect(state.finished).toBe(true);
    expect(hits).toHaveLength(12);
    expect(state.partyHp).toBeGreaterThan(0);
  });
});

describe('ステップ1: てきの HP と なかまの ついげき', () => {
  it('モヤを はらしたら 次の てきが 出る（12問 とおし）', () => {
    const p = withEnemies(plan(6), { hp: 50, attack: 0 });
    let s = createBattle('adventure', p);
    let cleared = 0;
    while (!s.finished) {
      const index = s.enemyIndex;
      const hp = currentEnemy(s).hp;
      const q = currentQuestion(s);
      const r = answer(s, q.answer);
      const e = r.event as HitEvent;
      expect(e.hpBefore).toBe(hp);
      if (!e.finished) {
        expect(e.hpAfter).toBe(Math.max(0, hp - q.answer));
        expect(e.enemyDefeated).toBe(e.hpAfter === 0);
        // はれたら 次の子（まんたん）。のこったら 同じ子
        expect(r.state.enemyIndex).toBe(e.enemyDefeated ? index + 1 : index);
        if (e.enemyDefeated) expect(currentEnemy(r.state).hp).toBe(50);
      }
      if (e.enemyDefeated) cleared++;
      expect(e.cleared).toBe(cleared);
      s = r.state;
    }
    expect(s.cleared).toBe(cleared);
    expect(cleared).toBeGreaterThanOrEqual(4);
  });

  it('ダメージは 次の てきに もちこさない', () => {
    const p = withEnemies(plan(6), { hp: 5, attack: 0 });
    const { state, hits } = play(createBattle('adventure', p));
    // 1問で 1体。12問で 12体（てきは 足りる）
    expect(hits.every((e) => e.enemyDefeated && e.total === 5)).toBe(true);
    expect(state.cleared).toBe(12);
  });

  it('ついげきは いっぱつ せいかいの 時だけ。なかま全員が 小さな数字で つづく', () => {
    const t = teamStats(['koinobon', 'hanago']);
    expect(t.pursuits).toEqual([15, 5]);
    const s = createBattle('adventure', withEnemies(plan(3), WALL), t);
    const q = currentQuestion(s);
    const hit = answer(s, q.answer).event as HitEvent;
    expect(hit.damage).toBe(q.answer);
    expect(hit.pursuit).toEqual([15, 5]);
    expect(hit.total).toBe(q.answer + 20);
    // ゲージは 2色: 答えの ぶん（白）→ なかまの ぶん（色）
    expect(hit.hpAfterAnswer).toBe(99999 - q.answer);
    expect(hit.hpAfter).toBe(99999 - q.answer - 20);
    // なかまなしは 答えだけ
    const solo = answer(createBattle('adventure', withEnemies(plan(3), WALL)), q.answer).event as HitEvent;
    expect(solo.pursuit).toEqual([]);
    expect(solo.hpAfterAnswer).toBe(solo.hpAfter);
  });

  it('モヤは 0 より 下に ならない（のこりより 多くは へらない）', () => {
    const s = createBattle('adventure', withEnemies(plan(3), { hp: 7, attack: 0 }), teamStats(['koinobon', 'hitoden']));
    const hit = answer(s, currentQuestion(s).answer).event as HitEvent;
    expect(hit.hpAfter).toBe(0);
    expect(hit.hpAfterAnswer).toBeGreaterThanOrEqual(0);
    expect(hit.total).toBe(7);
  });

  it('強い パーティほど 同じ 12問で 多くの モヤを はらせる（メダルも ふえる）', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const solo = play(createBattle('adventure', plan(seed)));
      const two = play(createBattle('adventure', plan(seed), teamStats(['hanago', 'tebukuron'])));
      const attackers = play(createBattle('adventure', plan(seed), teamStats(['koinobon', 'hitoden'])));
      expect(two.state.cleared).toBeGreaterThanOrEqual(solo.state.cleared);
      expect(attackers.state.cleared).toBeGreaterThanOrEqual(two.state.cleared);
      expect(attackers.state.cleared).toBeGreaterThan(solo.state.cleared);
      expect(attackers.state.medalsEarned).toBeGreaterThan(solo.state.medalsEarned);
      // 問題数は へらない
      expect(attackers.hits).toHaveLength(12);
    }
  });

  it('モヤを はらすたびに メダル +1（やり直しの正解で はらしても もらえる）', () => {
    expect(DEFEAT_BONUS).toEqual({ adventure: 1, boss: 5 });
    const p = withEnemies(plan(8), { hp: 5, attack: 0 });
    const first = answer(createBattle('adventure', p), currentQuestion(createBattle('adventure', p)).answer).event as HitEvent;
    expect(first.medals).toBe(2); // いっぱつ 1 ＋ はらした 1
    const missed = answer(createBattle('adventure', p), -1).state;
    const retry = answer(missed, currentQuestion(missed).answer).event as HitEvent;
    expect(retry).toMatchObject({ retry: true, enemyDefeated: true, medals: 1 });
  });

  it('さいごの問題は かならず モヤが はれる（のこりが あっても「みんなで フィニッシュ」）', () => {
    for (const t of [SOLO_TEAM, STRONG]) {
      const { hits, state } = play(createBattle('adventure', withEnemies(plan(5), WALL), t));
      expect(hits.slice(0, 11).every((e) => !e.enemyDefeated && e.special === null)).toBe(true);
      expect(hits[11]).toMatchObject({ enemyDefeated: true, finished: true, hpAfter: 0 });
      expect(hits[11].special).toEqual({ kind: 'finish', hits: t.specialHits });
      expect(state.cleared).toBe(1);
    }
  });

  it('はじめての ぼうけん（30 / 100 / 85）: 3問目・7問目・9問目で はれて、こうげきは 6問目の 1回だけ', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { hits, state } = play(createBattle('adventure', buildAdventure(initialMastery(), seededRng(seed))));
      const clearedAt = hits.map((e, i) => (e.enemyDefeated ? i + 1 : 0)).filter((n) => n > 0);
      expect(clearedAt.slice(0, 3)).toEqual([3, 7, 9]);
      expect(clearedAt[clearedAt.length - 1]).toBe(12);
      expect(hits[2]).toMatchObject({ hpAfter: 0, attackPrevented: true, attack: null });
      expect(hits[5].attack).toMatchObject({ damage: 10, hpAfter: 90, down: false });
      expect(hits[8]).toMatchObject({ hpAfter: 0, attackPrevented: true, attack: null });
      expect(hits.filter((e) => e.attack).length).toBe(1);
      expect(state.partyHp).toBe(90);
      expect(state.cleared).toBeGreaterThanOrEqual(4);
      // ぜんぶ やり直しでも（ダメージは 答えの数だけ 入るので）同じ ところで はれる
      const retry = play(createBattle('adventure', buildAdventure(initialMastery(), seededRng(seed))), { wrongAt: () => true });
      expect(retry.hits.map((e, i) => (e.enemyDefeated ? i + 1 : 0)).filter((n) => n > 0).slice(0, 3)).toEqual([3, 7, 9]);
    }
  });

  it('いちばん 強い編成でも てきが 足りなくならず、メダルは ふえすぎない（全問正解で 20〜60）', () => {
    const ids = [...WILD_5, BOSS_ID];
    for (const a of ids) {
      for (const b of ids) {
        if (a >= b) continue;
        for (const seed of [1, 2, 3]) {
          for (const arm of [false, true]) {
            const { state } = play(createBattle('adventure', plan(seed), teamStats([a, b], true)), { arm });
            expect(state.finished).toBe(true);
            expect(state.cleared).toBeLessThanOrEqual(12);
            expect(state.medalsEarned, `${a}+${b}`).toBeGreaterThanOrEqual(20);
            expect(state.medalsEarned, `${a}+${b}`).toBeLessThanOrEqual(60);
          }
        }
      }
    }
  });
});

describe('ステップ2: みかたの げんき（HP）と てきの こうげき', () => {
  it('げんきは さいだいHP から はじまる（100 / しんか後 120 ＋ ❤）', () => {
    expect(createBattle('adventure', plan(1)).partyHp).toBe(100);
    expect(createBattle('adventure', plan(1), teamStats([], true)).partyHp).toBe(120);
    expect(createBattle('adventure', plan(1), teamStats(['nijipega', 'sakukon'], true)).partyHp).toBe(220);
  });

  it('ぼうけんは 3問ごと（3・6・9問目の あと）に モヤモヤだま。さいごの問題の あとは こない', () => {
    const { hits, state } = play(createBattle('adventure', withEnemies(plan(4), { hp: 99999, attack: 10 })));
    expect(hits.map((e, i) => (e.attack ? i + 1 : 0)).filter((n) => n > 0)).toEqual([3, 6, 9]);
    expect(hits.every((e) => !e.attackPrevented)).toBe(true);
    expect(state.partyHp).toBe(70);
    // よこくの たま: 1つ → 2つ → こうげき（0 に もどる）
    expect(hits.map((e) => e.orbs)).toEqual([1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0]);
  });

  it('ぬしは 2問ごと（2・4・6・8問目の あと）', () => {
    const p = buildBoss(seededRng(4));
    const { hits, state } = play(createBattle('boss', { ...p, enemies: [{ hp: 99999, attack: 20 }] }));
    expect(hits.map((e, i) => (e.attack ? i + 1 : 0)).filter((n) => n > 0)).toEqual([2, 4, 6, 8]);
    expect(hits.map((e) => e.orbs)).toEqual([1, 0, 1, 0, 1, 0, 1, 0, 0]);
    expect(state.partyHp).toBe(20);
    expect(state.downs).toBe(0);
  });

  it('よこくの たまは こたえた問題数で つく（orbsLit）', () => {
    let s = createBattle('adventure', withEnemies(plan(4), WALL));
    expect(orbsLit(s)).toBe(0);
    s = answer(s, -1).state;
    expect(orbsLit(s)).toBe(0); // まちがいでは すすまない
    s = answer(s, currentQuestion(s).answer).state;
    expect(orbsLit(s)).toBe(1);
    s = answer(s, currentQuestion(s).answer).state;
    expect(orbsLit(s)).toBe(2);
    s = answer(s, currentQuestion(s).answer).state;
    expect(orbsLit(s)).toBe(0);
  });

  it('こうげきの番に モヤを はらせば、たまは とんでこない', () => {
    // 3問目で ちょうど はれる てき
    const p = plan(11);
    const sum3 = p.questions.slice(0, 3).reduce((n, q) => n + q.answer, 0);
    const enemies = p.questions.map(() => ({ hp: 99999, attack: 30 }));
    enemies[0] = { hp: sum3, attack: 30 };
    const { hits } = play(createBattle('adventure', { ...p, enemies }));
    expect(hits[2]).toMatchObject({ enemyDefeated: true, attackPrevented: true, attack: null });
    expect(hits[5].attack).not.toBeNull();
  });

  it('🛡 が いると ダメージが へる（さいてい 5）', () => {
    const p = withEnemies(plan(4), { hp: 99999, attack: 20 });
    const hpAfter = (t: TeamStats) => play(createBattle('adventure', p, t)).state.partyHp;
    expect(hpAfter(SOLO_TEAM)).toBe(100 - 60);
    expect(hpAfter(teamStats(['tebukuron']))).toBe(100 - 45);
    expect(hpAfter(teamStats(['gokakun']))).toBe(100 - 30);
    expect(hpAfter(teamStats(['mikazukin']))).toBe(120 - 15);
    expect(hpAfter(teamStats(['mikazukin', 'gokakun']))).toBe(120 - 15);
    const hit = play(createBattle('adventure', p, teamStats(['gokakun']))).hits[2];
    expect(hit.attack).toEqual({ raw: 20, scaled: 20, guard: false, guardSlot: null, exposed: false, damage: 10, blocked: 10, hpAfter: 90, down: false, hpRevived: 90, retreat: false, rage: 0, charge: 0, chargeBonus: 0, regen: 0, enemyHpAfter: hit.hpAfter });
  });

  it('げんきが 0 に なっても 負けない: その場で はんぶん ふっかつ（ダウン +1）', () => {
    const p = withEnemies(plan(4), { hp: 99999, attack: 60 });
    const { hits, state } = play(createBattle('adventure', p));
    expect(hits[2].attack).toMatchObject({ damage: 60, hpAfter: 40, down: false, hpRevived: 40 });
    expect(hits[5].attack).toMatchObject({ damage: 60, hpAfter: 0, down: true, hpRevived: 50 });
    expect(hits[8].attack).toMatchObject({ hpAfter: 0, down: true, hpRevived: 50 });
    expect(state.downs).toBe(2);
    expect(state.partyHp).toBe(50);
    expect(state.finished).toBe(true);
    expect(state.results).toHaveLength(12);
    // しんか＋❤ で さいだいHP が 大きければ、はんぶんも 大きい
    const big = play(createBattle('adventure', withEnemies(plan(4), { hp: 99999, attack: 999 }), teamStats(['nijipega'], true)));
    expect(big.hits[2].attack).toMatchObject({ down: true, hpRevived: 90 });
  });

  it('げんきボーナス: HP 80%以上 +3 / 50%以上 +2 / ダウンなし +1 / ダウンあり 0', () => {
    expect(genkiBonus(100, 100, 0)).toBe(3);
    expect(genkiBonus(80, 100, 0)).toBe(3);
    expect(genkiBonus(79, 100, 0)).toBe(2);
    expect(genkiBonus(50, 100, 0)).toBe(2);
    expect(genkiBonus(49, 100, 0)).toBe(1);
    expect(genkiBonus(10, 100, 0)).toBe(1);
    expect(genkiBonus(100, 100, 1)).toBe(0);
    expect(genkiBonus(50, 100, 2)).toBe(0);
    expect(genkiBonus(96, 120, 0)).toBe(3);
  });

  it('げんきボーナスは おわった時に メダルへ 入る（とちゅうでは 入らない）', () => {
    for (const [attack, want] of [[0, 3], [10, 2], [20, 1], [60, 0]] as const) {
      const p = withEnemies(plan(4), { hp: 99999, attack });
      const { hits, state } = play(createBattle('adventure', p));
      expect(hits.slice(0, 11).every((e) => e.genkiBonus === 0)).toBe(true);
      expect(hits[11].genkiBonus).toBe(want);
      expect(state.genkiBonus).toBe(want);
      expect(state.medalsEarned).toBe(hits.reduce((n, e) => n + e.medals, 0) + want);
      // ノーダウンおうかん
      expect(state.downs === 0).toBe(attack < 60);
    }
  });

  it('🛡・❤ の パーティは げんきボーナスが とりやすい', () => {
    const p = withEnemies(plan(4), { hp: 99999, attack: 20 });
    expect(play(createBattle('adventure', p)).state.genkiBonus).toBe(1);
    expect(play(createBattle('adventure', p, teamStats(['gokakun']))).state.genkiBonus).toBe(2);
    expect(play(createBattle('adventure', p, teamStats(['mikazukin', 'gokakun']))).state.genkiBonus).toBe(3);
    expect(play(createBattle('adventure', p, teamStats(['nijipega', 'sakukon']))).state.genkiBonus).toBe(2);
  });

  it('安全設計: いまの てき（★1〜★3・ぬし）では、なかまなしでも げんきは 0 に ならない', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seededRng(seed);
      const rarities = Array.from({ length: 12 }, () => (1 + Math.floor(rng() * 3)) as 1 | 2 | 3);
      const adv = play(createBattle('adventure', buildAdventure(masteryAt(1), seededRng(seed), { rarities })), { wrongAt: () => true });
      expect(adv.state.downs).toBe(0);
      expect(adv.state.partyHp).toBeGreaterThanOrEqual(10);
      const boss = play(createBattle('boss', buildBoss(seededRng(seed))), { wrongAt: () => true });
      expect(boss.state.downs).toBe(0);
      expect(boss.state.partyHp).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('ステップ3: ひっさつわざ（答えの 連続ヒット）', () => {
  const wall = (seed: number, t: TeamStats = SOLO_TEAM) => createBattle('adventure', withEnemies(plan(seed), WALL), t);

  it('いっぱつ せいかいで ★1つ。5つで まんたん（それ以上は ふえない）', () => {
    expect(SPECIAL_GAUGE_MAX).toBe(5);
    const { hits } = play(wall(3));
    expect(hits.map((e) => e.gauge)).toEqual([1, 2, 3, 4, 5, 5, 5, 5, 5, 5, 5, 5]);
    expect(hits.map((e) => e.gaugeFilled)).toEqual([false, false, false, false, true, false, false, false, false, false, false, false]);
  });

  it('まんたんに なるまで かまえられない。かまえたら 次の正解で 出る', () => {
    let s = wall(3);
    expect(canArm(s)).toBe(false);
    expect(armSpecial(s)).toBe(s);
    for (let i = 0; i < 4; i++) s = answer(s, currentQuestion(s).answer).state;
    expect(canArm(s)).toBe(false);
    s = answer(s, currentQuestion(s).answer).state;
    expect(s.gauge).toBe(5);
    expect(canArm(s)).toBe(true);
    // かまえなければ ふつうの こうげき
    const plain = answer(s, currentQuestion(s).answer).event as HitEvent;
    expect(plain.special).toBeNull();

    const armed = armSpecial(s);
    expect(armed.armed).toBe(true);
    expect(s.armed).toBe(false); // もとの状態は そのまま
    expect(canArm(armed)).toBe(false);
    const q = currentQuestion(armed);
    const r = answer(armed, q.answer);
    const hit = r.event as HitEvent;
    expect(hit.special).toEqual({ kind: 'special', hits: 3 });
    // 大きな数字は 答えの まま。それが 3回 当たる
    expect(hit.damage).toBe(q.answer);
    expect(hit.total).toBe(q.answer * 3);
    expect(hit.hpAfter).toBe(99999 - plainTotal(s) - q.answer * 3);
    // 出したら ゲージは 0 から
    expect(r.state).toMatchObject({ gauge: 0, armed: false, specials: 1 });
    expect(hit.gauge).toBe(0);
  });

  /** ここまでに へった モヤ。 */
  function plainTotal(s: BattleState): number {
    return 99999 - currentEnemy(s).hp;
  }

  it('かまえた あとで まちがえても きえない。やり直しの正解でも 出る（ついげきは なし）', () => {
    let s = wall(5, teamStats(['koinobon', 'hitoden']));
    for (let i = 0; i < 5; i++) s = answer(s, currentQuestion(s).answer).state;
    s = armSpecial(s);
    s = answer(s, -1).state;
    expect(s.armed).toBe(true);
    expect(s.gauge).toBe(5);
    const q = currentQuestion(s);
    const hit = answer(s, q.answer).event as HitEvent;
    expect(hit).toMatchObject({ retry: true, medals: 0, pursuit: [] });
    expect(hit.special).toEqual({ kind: 'special', hits: 3 });
    expect(hit.total).toBe(q.answer * 3);
  });

  it('ヒット数: 3（しんか後 4）＋ ✨ロール', () => {
    const hitsOf = (t: TeamStats) => {
      let s = wall(5, t);
      for (let i = 0; i < 5; i++) s = answer(s, currentQuestion(s).answer).state;
      const q = currentQuestion(s);
      const hit = answer(armSpecial(s), q.answer).event as HitEvent;
      expect(hit.total).toBe(q.answer * hit.special!.hits + t.pursuits.reduce((n, v) => n + v, 0));
      return hit.special!.hits;
    };
    expect(hitsOf(SOLO_TEAM)).toBe(3);
    expect(hitsOf(teamStats([], true))).toBe(4);
    expect(hitsOf(teamStats(['chikutan']))).toBe(4);
    expect(hitsOf(teamStats(['goennya'], true))).toBe(6);
    expect(hitsOf(teamStats(['ryusei', 'goennya'], true))).toBe(9);
    expect(hitsOf(teamStats([BOSS_ID]))).toBe(4);
  });

  it('ひっさつの あとは また ★5つ ためれば つかえる', () => {
    const { hits, state } = play(wall(6), { arm: true });
    // 6問目で 1回目（★5つ → かまえ → 出る）
    expect(hits.map((e) => e.special?.kind ?? '')).toEqual(['', '', '', '', '', 'special', '', '', '', '', '', 'finish']);
    expect(hits.map((e) => e.gauge)).toEqual([1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5, 5]);
    expect(state.specials).toBe(1);
  });

  it('さいごの問題（12問目・ぬしは 9問目）は 自動で「みんなで フィニッシュ」。ボタンは いらない', () => {
    let s = wall(6);
    while (!isLastQuestion(s)) s = answer(s, currentQuestion(s).answer).state;
    expect(s.gauge).toBe(5);
    expect(canArm(s)).toBe(false); // さいごは かまえなくても 出る
    const hit = answer(s, currentQuestion(s).answer).event as HitEvent;
    expect(hit.special).toEqual({ kind: 'finish', hits: 3 });
    expect(hit).toMatchObject({ finished: true, enemyDefeated: true, hpAfter: 0 });

    // ゲージが 0 でも・やり直しでも フィニッシュ
    const messy = play(wall(6), { wrongAt: () => true });
    expect(messy.hits[11].special).toEqual({ kind: 'finish', hits: 3 });
    expect(messy.hits[11]).toMatchObject({ retry: true, medals: 1, finished: true });
    const boss = play(createBattle('boss', buildBoss(seededRng(6)), teamStats([], true)));
    expect(boss.hits.map((e) => e.special?.kind ?? '')).toEqual(['', '', '', '', '', '', '', '', 'finish']);
    expect(boss.hits[8].special).toEqual({ kind: 'finish', hits: 4 });
  });

  it('ひっさつで モヤを いっきに はらせる（ぼうけん）', () => {
    const p = withEnemies(plan(6), { hp: 100, attack: 0 });
    const noSpecial = play(createBattle('adventure', p));
    const withSpecial = play(createBattle('adventure', p), { arm: true });
    expect(withSpecial.state.cleared).toBeGreaterThanOrEqual(noSpecial.state.cleared);
    const fired = withSpecial.hits.find((e) => e.special?.kind === 'special')!;
    expect(fired.total).toBe(Math.min(fired.hpBefore, fired.damage * 3));
  });
});

describe('ステップ4: ぬし ゴッチ（HP300・ふらふら・フィニッシュ）', () => {
  it('ぬしの モヤが 0 に なっても たおれない:「ふらふら」になって こうげきを やめ、9問目で フィニッシュ', () => {
    const t = team({ pursuits: [40, 40] });
    const { hits, state } = play(createBattle('boss', buildBoss(seededRng(9)), t));
    const at = hits.findIndex((e) => e.dizzied);
    expect(at).toBeGreaterThanOrEqual(0);
    expect(at).toBeLessThan(8);
    expect(hits.filter((e) => e.dizzied)).toHaveLength(1);
    expect(hits[at]).toMatchObject({ hpAfter: 0, enemyDefeated: false, finished: false });
    // ふらふらの あとは こうげきなし・たまも つかない
    for (const e of hits.slice(at)) expect(e.attack).toBeNull();
    for (const e of hits.slice(at, 8)) expect(e.orbs).toBe(0);
    expect(hits.slice(0, 8).every((e) => !e.enemyDefeated)).toBe(true);
    expect(hits[8]).toMatchObject({ enemyDefeated: true, finished: true });
    expect(state.dizzy).toBe(true);
    expect(state.cleared).toBe(1);
    expect(state.results).toHaveLength(9);
  });

  it('ふらふらに した 番の こうげきは とんでこない', () => {
    const p = buildBoss(seededRng(9));
    const sum2 = p.questions[0].answer + p.questions[1].answer;
    const { hits } = play(createBattle('boss', { ...p, enemies: [{ hp: sum2, attack: 20 }] }));
    expect(hits[1]).toMatchObject({ dizzied: true, attackPrevented: true, attack: null });
    expect(hits.every((e) => e.attack === null)).toBe(true);
  });

  it('なかまなし・ひっさつなしでは HP300 は けずりきれない（それでも 9問目で かならず クリア）', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { hits, state } = play(createBattle('boss', buildBoss(seededRng(seed))));
      expect(hits.some((e) => e.dizzied)).toBe(false);
      expect(hits[7].hpAfter).toBeGreaterThan(0);
      expect(hits.filter((e) => e.attack).length).toBe(4);
      expect(state.partyHp).toBe(20);
      expect(state.finished).toBe(true);
      expect(state.medalsEarned).toBeGreaterThanOrEqual(DEFEAT_BONUS.boss);
    }
  });

  it('ぬしを なかまに した パーティ（ばんのうがた）で つよく なる', () => {
    const t = teamStats([BOSS_ID, 'koinobon'], true);
    expect(t).toEqual({ maxHp: 140, pursuits: [10, 15], defense: 5, specialHits: 5 });
    const { state } = play(createBattle('boss', buildBoss(seededRng(3)), t), { arm: true });
    expect(state.dizzy).toBe(true);
    expect(state.downs).toBe(0);
  });
});
