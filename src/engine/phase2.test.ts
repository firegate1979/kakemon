import { describe, expect, it } from 'vitest';
import { roleShort, roleText, roleValue, rarityOf, typeOf } from '../data/monsters';
import { PLAYABLE_DANS, prevDan, stageOf } from '../data/stages';
import { enemyAttackWith } from './affinity';
import { answer, createBattle, currentQuestion, type HitEvent } from './battle';
import { applyResults, initialMastery } from './mastery';
import { adventureLineup, damageTaken, powerMeters, pursuitOf, teamStats } from './party';
import { seededRng } from './rng';
import { BASE_UNIT, MIN_UNIT, scaled, toUnit, unitOf } from './scale';
import {
  ADVENTURE_CHOICES,
  BOSS_STATS,
  buildAdventure,
  buildBoss,
  buildReviewOrder,
  ENEMY_STATS,
  FIRST_ADVENTURE_HP,
  hpUnitOf,
  REVIEW_COUNT,
  resultsByDan,
  scaleEnemy,
  scaleForDan,
  SESSION_LENGTH,
} from './session';
import { MULTIPLIERS, type MasteryMap, type QuestionResult } from './types';

function masteryAt(level: 0 | 1 | 2): MasteryMap {
  const m = initialMastery();
  for (const b of MULTIPLIERS) m[b] = { level, levelSession: 1, seen: 1, correct: 1, wrong: 0 };
  return m;
}

describe('だん × ○ の つよさ（しまの たんい）', () => {
  it('たんいは だん（1のしまだけ 2: 小さすぎる 数字に しない）', () => {
    expect(BASE_UNIT).toBe(5);
    expect(MIN_UNIT).toBe(2);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(unitOf)).toEqual([2, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(scaled(100)).toBe(100);
    expect(scaled(100, 2)).toBe(40);
    expect(scaled(5, 3)).toBe(3);
    expect(toUnit(7, 2)).toBe(8);
    expect(toUnit(0.4, 2)).toBe(2);
    expect(toUnit(12, 5)).toBe(10);
  });

  it('5のしまの 数字は いままでと 1つも かわらない', () => {
    const party = ['hitoden', 'tebukuron'];
    expect(teamStats(party, false, undefined, 'ほのお', 5)).toEqual(teamStats(party, false, undefined, 'ほのお'));
    expect(teamStats(party, true, undefined, undefined, unitOf(5)).unit).toBeUndefined();
    for (const r of [1, 2, 3] as const) expect(scaleForDan(ENEMY_STATS[r], 5)).toEqual(ENEMY_STATS[r]);
    expect(scaleForDan(BOSS_STATS, 5)).toEqual(BOSS_STATS);
    expect(roleText({ kind: 'atk', level: 1 })).toBe(roleText({ kind: 'atk', level: 1 }, 5));
    expect(enemyAttackWith(20, true, false)).toBe(10);
    expect(damageTaken(10, 20)).toBe(5);
  });

  it('ロールの 数字は「たんい × ○」（ひっさつの ヒット数は どの しまでも 同じ）', () => {
    for (const unit of [2, 3, 5, 10]) {
      expect([1, 2, 3].map((level) => roleValue({ kind: 'atk', level: level as 1 | 2 | 3 }, unit))).toEqual([2, 3, 4].map((n) => n * unit));
      expect([1, 2, 3].map((level) => roleValue({ kind: 'hp', level: level as 1 | 2 | 3 }, unit))).toEqual([4, 8, 12].map((n) => n * unit));
      expect([1, 2, 3].map((level) => roleValue({ kind: 'def', level: level as 1 | 2 | 3 }, unit))).toEqual([1, 2, 3].map((n) => n * unit));
      expect(roleValue({ kind: 'sp', level: 2 }, unit)).toBe(roleValue({ kind: 'sp', level: 2 }));
    }
    expect(roleShort({ kind: 'atk', level: 1 }, 2)).toContain('4');
    expect(roleShort({ kind: 'hp', level: 3 }, 10)).toContain('120');
  });

  it('パーティの げんき・ついげき・まもりも たんいに そろう（しまが かわっても 同じ わりあい）', () => {
    for (const dan of PLAYABLE_DANS) {
      const unit = unitOf(dan);
      const wild = stageOf(dan).wildIds;
      const party = [wild[0], wild[1]];
      const t = teamStats(party, false, undefined, undefined, unit);
      const base = teamStats(party, false);
      expect(Math.abs(t.maxHp - (base.maxHp / 5) * unit)).toBeLessThanOrEqual(2);
      // それぞれの たんいで 四捨五入するため、元の誤差も たんいに 比例する。
      t.pursuits.forEach((v, i) => expect(Math.abs(v - (base.pursuits[i] / 5) * unit)).toBeLessThanOrEqual(0.5 + 0.5 * unit / 5));
      expect(Math.abs(t.defense - (base.defense / 5) * unit)).toBeLessThanOrEqual(2);
      expect(t.specialHits).toBe(base.specialHits);
      for (const v of [t.maxHp, ...t.pursuits, t.defense]) expect(Number.isInteger(v)).toBe(true);
      // ⚔が ない子も「たんい 1つぶん」は ついげきする
      expect(pursuitOf('nazo', undefined, unit)).toBe(unit);
      // メーターの のびは しまが かわっても 同じ
      powerMeters(t).forEach((meter, i) => expect(Math.abs(meter.ratio - powerMeters(base)[i].ratio)).toBeLessThan(0.05));
    }
    // あいぼうだけ: 5のしま 100 / 2のしま 40 / 10のしま 200 / 1のしま 40（しんかで 1.2ばい）
    expect([5, 2, 10, 1, 3].map((dan) => teamStats([], false, undefined, undefined, unitOf(dan)).maxHp)).toEqual([100, 40, 200, 40, 60]);
    expect(teamStats([], true, undefined, undefined, 2).maxHp).toBe(48);
  });

  it('てきの モヤは だん（1のしまは 1.4）・モヤモヤだまは たんい に 合わせる', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(hpUnitOf)).toEqual([1.4, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const hp = (dan: number) => ([1, 2, 3] as const).map((r) => scaleForDan(ENEMY_STATS[r], dan).hp);
    const atk = (dan: number) => ([1, 2, 3] as const).map((r) => scaleForDan(ENEMY_STATS[r], dan).attack);
    expect(hp(1)).toEqual([22, 28, 34]);
    expect(atk(1)).toEqual([4, 8, 12]);
    expect(hp(2)).toEqual([32, 40, 48]);
    expect(atk(2)).toEqual([4, 8, 12]);
    expect(hp(3)).toEqual([48, 60, 72]);
    expect(atk(3)).toEqual([6, 12, 18]);
    expect(hp(10)).toEqual([160, 200, 240]);
    expect(atk(10)).toEqual([20, 40, 60]);
    expect([1, 2, 3, 10].map((dan) => scaleForDan(BOSS_STATS, dan))).toEqual([
      { hp: 84, attack: 8 },
      { hp: 120, attack: 8 },
      { hp: 180, attack: 12 },
      { hp: 600, attack: 40 },
    ]);
  });

  it('「やさしい」も どの しまでも きれいな 数字（モヤ 7わり・こうげき はんぶん）', () => {
    for (const dan of PLAYABLE_DANS) {
      for (const r of [1, 2, 3] as const) {
        const normal = scaleForDan(ENEMY_STATS[r], dan);
        const easy = scaleForDan(scaleEnemy(ENEMY_STATS[r], 'easy'), dan);
        expect(Number.isInteger(easy.hp) && Number.isInteger(easy.attack), `${dan} ★${r}`).toBe(true);
        expect(easy.hp).toBeLessThan(normal.hp);
        expect(easy.hp).toBeGreaterThanOrEqual(normal.hp * 0.6);
        expect(easy.attack).toBeLessThanOrEqual(normal.attack);
        expect(easy.attack).toBeGreaterThanOrEqual(unitOf(dan));
      }
      const plan = buildAdventure(masteryAt(1), seededRng(3), { dan, difficulty: 'easy', rarities: [1, 2, 3] });
      expect(plan.enemies.slice(0, 3)).toEqual(([1, 2, 3] as const).map((r) => scaleForDan(scaleEnemy(ENEMY_STATS[r], 'easy'), dan)));
    }
  });

  it('モヤモヤだまと 🛡: ガードは はんぶん・にがては 1.5ばい・さいていは たんい 1つぶん', () => {
    // 2のしま（たんい 2）の ★1（こうげき 4）
    expect(enemyAttackWith(4, true, false, 2)).toBe(2);
    expect(enemyAttackWith(4, false, true, 2)).toBe(6);
    expect(enemyAttackWith(4, false, false, 2)).toBe(4);
    expect(damageTaken(4, 2, 2)).toBe(2);
    expect(damageTaken(4, 6, 2)).toBe(2);
    expect(damageTaken(0, 6, 2)).toBe(0);
    // 10のしま（たんい 10）の ★3（こうげき 60）
    expect(enemyAttackWith(60, true, false, 10)).toBe(30);
    expect(enemyAttackWith(60, false, true, 10)).toBe(90);
    expect(damageTaken(60, 30, 10)).toBe(30);
    expect(damageTaken(20, 30, 10)).toBe(10);
  });

  it('バトル: あいぼうの ついげき・うける ダメージも しまの たんい（大きい数字は いつも 答え）', () => {
    for (const dan of PLAYABLE_DANS) {
      const unit = unitOf(dan);
      const s = stageOf(dan);
      const ids = adventureLineup(seededRng(5), s.wildIds, false, 12);
      const plan = buildAdventure(masteryAt(1), seededRng(5), { dan, enemyInfo: ids.map((id) => ({ id, type: typeOf(id), rarity: rarityOf(id) })) });
      const team = teamStats([s.wildIds[0], s.wildIds[1]], false, undefined, 'ほのお', unit);
      let st = createBattle('adventure', plan, team);
      while (!st.finished) {
        const q = currentQuestion(st);
        const r = answer(st, q.answer);
        const e = r.event as HitEvent;
        // 大きく 出る 数字は 答え そのもの
        expect(e.damage).toBe(q.answer);
        expect([0, unit]).toContain(e.partnerPursuit);
        for (const p of e.pursuit) expect(p % 1).toBe(0);
        if (e.attack) {
          expect(e.attack.damage).toBeGreaterThanOrEqual(Math.min(unit, e.attack.scaled));
          expect(e.attack.scaled % unit).toBe(0);
        }
        st = r.state;
      }
      // おぼえ度に つかう 記録は 12問ぶん（パーティや しまの つよさに よらない）
      expect(st.results).toHaveLength(SESSION_LENGTH);
    }
  });

  it('どの しまも: 2ひき つれて いっぱつ せいかいなら、ぬしは さいごの 手前で ふらふらに なる', () => {
    for (const dan of PLAYABLE_DANS) {
      const s = stageOf(dan);
      const team = teamStats([s.wildIds[0], s.wildIds[1]], false, undefined, undefined, unitOf(dan));
      for (let seed = 1; seed <= 10; seed++) {
        let st = createBattle('boss', buildBoss(seededRng(seed), { dan, enemyInfo: [{ id: s.bossId!, type: typeOf(s.bossId!) }] }), team);
        let dizzyAt = 0;
        let n = 0;
        while (!st.finished) {
          n++;
          const r = answer(st, currentQuestion(st).answer);
          if ((r.event as HitEvent).dizzied) dizzyAt = n;
          st = r.state;
        }
        expect(st.results).toHaveLength(9);
        expect(dizzyAt, `${dan}のしま seed ${seed}`).toBeGreaterThanOrEqual(5);
        expect(dizzyAt, `${dan}のしま seed ${seed}`).toBeLessThanOrEqual(8);
        expect(st.downs).toBe(0);
      }
    }
  });
});

describe('おさらい 3問（2B）: 2つめの しまからは 12問 ＝ その だん 9問 ＋ まえの しま 3問', () => {
  const review = (dan: number, level: 0 | 1 | 2 = 1) => ({ dan, mastery: masteryAt(level) });

  it('おさらいの 数は 3問', () => {
    expect(REVIEW_COUNT).toBe(3);
    expect(SESSION_LENGTH).toBe(12);
  });

  it('12問 ＝ この だんの 9問（1回ずつ）＋ まえの しまの 3問（ちがう 問題）', () => {
    for (const dan of PLAYABLE_DANS) {
      const before = prevDan(dan);
      if (before === null) continue;
      for (let seed = 1; seed <= 40; seed++) {
        const plan = buildAdventure(masteryAt(seed % 3 === 0 ? 2 : 1), seededRng(seed), { dan, review: review(before) });
        expect(plan.questions).toHaveLength(12);
        expect(plan.enemies).toHaveLength(12);
        const own = plan.questions.filter((q) => q.a === dan);
        const extra = plan.questions.filter((q) => q.a === before);
        expect(own.map((q) => q.b).sort((x, y) => x - y)).toEqual([...MULTIPLIERS]);
        expect(extra).toHaveLength(3);
        expect(new Set(extra.map((q) => q.b)).size).toBe(3);
        for (const q of plan.questions) expect(q.answer).toBe(q.a * q.b);
      }
    }
  });

  it('おさらいの 選択肢は その問題の だんの「となりの 答え」から（いまの しまの 数字は まざらない）', () => {
    for (const [dan, before] of [
      [5, 1],
      [2, 5],
      [10, 2],
      [3, 10],
      [4, 3],
      [6, 4],
      [7, 6],
      [8, 7],
      [9, 8],
    ]) {
      for (let seed = 1; seed <= 30; seed++) {
        const plan = buildAdventure(masteryAt(1), seededRng(seed), { dan, review: review(before) });
        for (const q of plan.questions) {
          expect(q.choices).toHaveLength(ADVENTURE_CHOICES);
          expect(q.choices.filter((c) => c === q.answer)).toHaveLength(1);
          expect(new Set(q.choices).size).toBe(ADVENTURE_CHOICES);
          for (const c of q.choices) {
            expect(c % q.a, `${q.a}×${q.b}: ${c}`).toBe(0);
            expect(c).toBeGreaterThanOrEqual(q.a);
            expect(c).toBeLessThanOrEqual(q.a * 10);
            // となり（3つ先まで）の 答え
            expect(Math.abs(c - q.answer) / q.a).toBeLessThanOrEqual(3);
          }
        }
      }
    }
  });

  it('2回目から: さいしょと さいごは この だんの 問題。おさらいは あいだに はなれて 入る', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const slots = buildReviewOrder(masteryAt(1), review(5), 2, seededRng(seed));
      expect(slots).toHaveLength(12);
      expect(slots[0].dan).toBe(2);
      expect(slots[11].dan).toBe(2);
      for (let i = 1; i < slots.length; i++) {
        // おさらいが 2問 つづかない・同じ 問題が つづかない
        expect(slots[i].dan === 5 && slots[i - 1].dan === 5).toBe(false);
        expect(slots[i].dan === slots[i - 1].dan && slots[i].b === slots[i - 1].b).toBe(false);
      }
    }
  });

  it('はじめての しま: だん×1 から じゅんばん → さいごに おさらい 3問', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = buildAdventure(initialMastery(), seededRng(seed), { dan: 2, review: review(5) });
      expect(plan.questions.slice(0, 9).map((q) => [q.a, q.b])).toEqual(MULTIPLIERS.map((b) => [2, b]));
      expect(plan.questions.slice(9).every((q) => q.a === 5)).toBe(true);
      // はじめての ぼうけんの モヤ（とびかぞえに 合わせた 3体）は この だんの 大きさ
      expect(plan.enemies.slice(0, 3).map((e) => e.hp)).toEqual(FIRST_ADVENTURE_HP.map((v) => (v / 5) * 2));
    }
  });

  it('おさらいは まえの しまの にがてな 問題から', () => {
    const weak = masteryAt(2);
    for (const b of [3, 7, 8]) weak[b] = { level: 1, levelSession: 1, seen: 4, correct: 2, wrong: 2 };
    for (let seed = 1; seed <= 30; seed++) {
      const plan = buildAdventure(masteryAt(2), seededRng(seed), { dan: 10, review: { dan: 2, mastery: weak } });
      expect(
        plan.questions
          .filter((q) => q.a === 2)
          .map((q) => q.b)
          .sort((x, y) => x - y),
      ).toEqual([3, 7, 8]);
    }
  });

  it('おさらいなし（さいしょの しま）と ぬしバトルは いままでと 同じ（9問は その だん だけ）', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const a = buildAdventure(masteryAt(1), seededRng(seed), { dan: 1 });
      expect(a.questions).toHaveLength(12);
      expect(a.questions.every((q) => q.a === 1)).toBe(true);
      expect(new Set(a.questions.map((q) => q.b)).size).toBe(9);
      // ぬしは review を わたしても まざらない
      const boss = buildBoss(seededRng(seed), { dan: 2, review: review(5) });
      expect(boss.questions).toHaveLength(9);
      expect(boss.questions.every((q) => q.a === 2)).toBe(true);
      // 5のしまは review なしなら これまでと まったく 同じ 出題
      expect(buildAdventure(masteryAt(1), seededRng(seed), { dan: 5 })).toEqual(buildAdventure(masteryAt(1), seededRng(seed)));
    }
  });

  it('結果は だんごとに わけて おぼえ度に 入る（判定の ルールは 同じ）', () => {
    const plan = buildAdventure(masteryAt(1), seededRng(4), { dan: 2, review: { dan: 5, mastery: masteryAt(2) } });
    const results: QuestionResult[] = plan.questions.map((q) => ({ b: q.b, firstTryCorrect: !(q.a === 5 && q.b === plan.questions.find((x) => x.a === 5)!.b), usedHint: false }));
    const byDan = resultsByDan(plan.questions, results, 2);
    expect([...byDan.keys()].sort((x, y) => x - y)).toEqual([2, 5]);
    expect(byDan.get(2)).toHaveLength(9);
    expect(byDan.get(5)).toHaveLength(3);
    // この だんは いっぱつ せいかい → おぼえ度2 へ
    const own = applyResults(masteryAt(1), byDan.get(2)!, 2);
    expect(MULTIPLIERS.every((b) => own[b].level === 2)).toBe(true);
    // おさらいで まちがえた 1問だけ 2 → 1（のこりは そのまま）
    const missed = plan.questions.find((q) => q.a === 5)!.b;
    const prev = applyResults(masteryAt(2), byDan.get(5)!, 2);
    expect(prev[missed].level).toBe(1);
    expect(MULTIPLIERS.filter((b) => b !== missed).every((b) => prev[b].level === 2)).toBe(true);
    // 問題が わからない 結果は いまの しまの もの（すてない）
    expect(resultsByDan([], results, 2).get(2)).toHaveLength(12);
  });
});
