import { describe, expect, it } from 'vitest';
import { answer, armSpecial, createBattle, currentQuestion, damageOf, useAllySkill, type BattleState } from './battle';
import { DUNGEON_MULTI_FLOOR, DUNGEON_TIERS } from './dungeon';
import { initialFact, initialMastery, needsAutoHint } from './mastery';
import { SOLO_TEAM, teamStats } from './party';
import { tileTier } from './quest';
import { seededRng } from './rng';
import { buildAdventure, mixScaleDan, planScaleDan, resultsByDan, withAdventureRevenge, type BattlePlan, type Difficulty } from './session';
import { MULTIPLIERS, type Question } from './types';

const questions: Question[] = [{ a: 5, b: 3, answer: 15, choices: [15, 20, 25] }, { a: 5, b: 4, answer: 20, choices: [20, 25, 30] }];

const plan = (difficulty: Difficulty = 'normal'): BattlePlan => ({
  questions,
  enemies: [{ hp: 9999, attack: 0 }],
  attackEvery: 3,
  difficulty,
});

const miss = (state: BattleState, elapsedMs?: number, usedHint?: boolean) => {
  const q = currentQuestion(state);
  const result = answer(state, q.choices.find((choice) => choice !== q.answer)!, { elapsedMs, usedHint });
  if (result.event.type !== 'miss') throw new Error('expected miss');
  return { state: result.state, event: result.event };
};

describe('S1: 演算を広げるための土台', () => {
  it('たしひきは 段の おぼえ度・自動ヒント・つよさの平均から 除外する', () => {
    const addition: Question = { a: 23, b: 19, answer: 42, choices: [42, 32, 52], op: 'add', level: 2 };
    const subtraction: Question = { a: 52, b: 19, answer: 33, choices: [33, 43, 31], op: 'sub', level: 2 };
    const mixed = [questions[0], addition, subtraction];
    const battle = createBattle('adventure', { ...plan(), questions: mixed });
    const first = answer(battle, 15).state;
    const second = answer(first, 42, { elapsedMs: 2700, usedHint: true });
    const third = answer(second.state, 33);
    expect(second.event).toMatchObject({ damage: 30 });
    expect(second.state.results[1]).toMatchObject({ op: 'add', level: 2, elapsedMs: 2700, usedHint: true });
    expect([...resultsByDan(mixed, third.state.results, 5)]).toEqual([[5, first.results]]);
    expect(resultsByDan([], third.state.results, 5).get(5)).toEqual(first.results);
    expect(planScaleDan(mixed, 5, true)).toBe(5);
    expect(mixScaleDan([{ dan: 5, b: 3 }, { dan: 7, b: 3, op: 'mul' }, { dan: 23, b: 19, op: 'add' }])).toBe(6);
    expect(needsAutoHint(initialFact(), 'add')).toBe(false);
    expect(needsAutoHint(initialFact(), 'mul')).toBe(true);
    expect(damageOf(subtraction, 8)).toBe(48);
  });
});

describe('S2: カウンター・てったい・リベンジ', () => {
  it.each([['normal', [10, 15, 20, 20]], ['hard', [10, 15, 20, 25]]] as const)(
    '%s のれんぞくミス倍率と正解によるリセット',
    (difficulty, expected) => {
      let state = createBattle('adventure', plan(difficulty));
      for (let i = 0; i < expected.length; i++) {
        const result = miss(state, 1501);
        expect(result.event.counter?.damage).toBe(expected[i]);
        expect(result.event.orbAdvanced).toBe(i === 0);
        state = result.state;
      }
      state = answer(state, currentQuestion(state).answer).state;
      expect(miss(state).event.counter?.damage).toBe(10);
    },
  );

  it('あわてうち・ぼうぎょの最低保証・ヒント・バリア・であい', () => {
    const base = createBattle('adventure', plan());
    expect(miss(base, 1500).event).toMatchObject({ rushed: true, counter: { damage: 15 } });
    expect(miss(base, 1501).event).toMatchObject({ rushed: false, counter: { damage: 10 } });
    expect(miss(base, 1500, true).event.counter?.damage).toBe(8);
    expect(miss({ ...base, team: { ...SOLO_TEAM, defense: 100 } }).event.counter?.damage).toBe(5);
    const blocked = miss({ ...base, barrier: 1 });
    expect(blocked.event.counter).toMatchObject({ damage: 0, barrierBlocked: true });
    expect(blocked.state.barrier).toBe(0);
    expect(miss({ ...base, barrierHalf: 1 }).event.counter).toMatchObject({ damage: 5, barrierHalved: true });
    expect(answer(base, 20, { encounter: true, elapsedMs: 600 }).state.partyHp).toBe(100);
    const easy = miss({ ...base, difficulty: 'easy' }, 600);
    expect(easy.event.counter).toBeUndefined();
    expect(easy.event.orbAdvanced).toBe(true);
  });

  it('カウンターでの復活と負けで終わった問題の記録', () => {
    const base = { ...createBattle('adventure', plan()), partyHp: 5 };
    const first = miss(base);
    expect(first.event.counter).toMatchObject({ down: true, retreat: false, hpRevived: 50 });
    expect(first.state).toMatchObject({ partyHp: 50, downs: 1, finished: false });
    const second = miss({ ...first.state, partyHp: 5 }, 1200, true);
    expect(second.event.counter).toMatchObject({ down: true, retreat: true });
    expect(second.state).toMatchObject({
      partyHp: 0, downs: 2, finished: true, won: false,
      results: [{ b: 3, firstTryCorrect: false, usedHint: true, elapsedMs: 1200 }],
    });
    expect(miss({ ...base, difficulty: 'hard' }).state).toMatchObject({ downs: 1, won: false });
  });

  it('リベンジは リーダーとおとも両方のHPだけ減らす', () => {
    const base = { ...plan(), enemies: [{ hp: 100, attack: 5, minions: [{ hp: 21, attack: 3 }] }] };
    expect(withAdventureRevenge(base).enemies).toEqual([{ hp: 90, attack: 5, minions: [{ hp: 19, attack: 3 }] }]);
    expect(base.enemies[0].hp).toBe(100);
    const wall = { ...base, wall: { regen: 0.1, thrill: false } };
    expect(withAdventureRevenge(wall)).toBe(wall);
  });
});

const practiced = initialMastery();
for (const b of MULTIPLIERS) practiced[b] = { ...initialFact(), level: 1, seen: 1, correct: 1 };

function run(seed: number, dungeon: boolean, accuracy?: number): boolean {
  const lineup = ['hitoden', 'hanago', 'koinobon'] as const;
  const battlePlan = buildAdventure(practiced, seededRng(seed), {
    tier: dungeon ? DUNGEON_TIERS : tileTier(2),
    ...(dungeon ? { multiFloorFrom: DUNGEON_MULTI_FLOOR } : {}),
    rarities: Array.from({ length: 12 }, (_, i) => i % 4 === 0 ? 2 : 1),
    enemyInfo: Array.from({ length: 12 }, (_, i) => ({ id: lineup[i % lineup.length], type: 'ひかり', rarity: i % 4 === 0 ? 2 : 1 })),
  });
  const rng = seededRng(seed + 12513);
  // 両方とも 同じ編成。考えるプレイはヒントを使い、使えるスキルを使う。
  let s = createBattle('adventure', battlePlan, teamStats(['hitoden', 'gokakun'], false, undefined, 'ほのお'));
  while (!s.finished) {
    const q = currentQuestion(s);
    if (accuracy === undefined) {
      // 出題ロック後すぐ、ヒント表示後も答えを見ずに3択から選ぶ。
      const choice = q.choices[Math.floor(rng() * q.choices.length)];
      s = answer(s, choice, { elapsedMs: 550, usedHint: s.misses > 0 }).state;
    } else {
      if (s.partyHp <= s.team.maxHp * 0.45) s = useAllySkill(s, 0)?.state ?? s;
      s = useAllySkill(s, 1)?.state ?? s;
      s = armSpecial(s);
      if (s.misses > 0 || rng() < accuracy) s = answer(s, q.answer, { elapsedMs: 3600, usedHint: s.misses > 0 }).state;
      else s = miss(s, 2800, true).state;
    }
  }
  return s.won !== false;
}

describe('ふつうのバランス: 3択ランダム連打と 考えて解くプレイ', () => {
  it.each([['通常ぼうけん', false], ['ダンジョン', true]] as const)('%s で各300回シミュレーションする', (_venue, dungeon) => {
    const seeds = Array.from({ length: 300 }, (_, i) => i + 1);
    const wins = (accuracy?: number) => seeds.filter((seed) => run(seed, dungeon, accuracy)).length / seeds.length;
    const observed = [wins(), wins(0.75), wins(0.9)];
    expect(observed[0], JSON.stringify(observed)).toBeLessThanOrEqual(0.3);
    expect(observed[1], JSON.stringify(observed)).toBeGreaterThan(0.85);
    expect(observed[2], JSON.stringify(observed)).toBeGreaterThan(0.9);
  });
});
