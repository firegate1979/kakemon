import { describe, expect, it } from 'vitest';
import { rarityOf, typeOf, WILD_5 } from '../data/monsters';
import { answer, createBattle, currentQuestion, type BattleState, type HitEvent } from './battle';
import { applyDrops, DROP_RATE, dropChance, FEVER_DROP_MULT, isSeen, markSeen, MAX_DROPS, rollsDrop } from './drops';
import type { Collection } from './gacha';
import { initialMastery } from './mastery';
import { adventureLineup, teamStats } from './party';
import { seededRng } from './rng';
import { buildAdventure, buildBoss, type BattlePlan, type EnemyInfo } from './session';
import { MULTIPLIERS, type MasteryMap } from './types';

function masteryAt(level: 0 | 1 | 2): MasteryMap {
  const m = initialMastery();
  for (const b of MULTIPLIERS) m[b] = { level, levelSession: 1, seen: 1, correct: 1, wrong: 0 };
  return m;
}

const info = (ids: readonly string[]): EnemyInfo[] => ids.map((id) => ({ id, type: typeOf(id), rarity: rarityOf(id) }));
const LINEUP = ['hitoden', 'koinobon', 'ryusei', 'hanago', 'tebukuron', 'chikutan', 'tentogo', 'sakukon', 'gokakun', 'goennya', 'nijipega', 'mikazukin'];

/** ドロップの 乱数を きめうちに した よてい。 */
function planWithRolls(seed: number, roll: number | ((i: number) => number), ids: readonly string[] = LINEUP): BattlePlan {
  const p = buildAdventure(masteryAt(1), seededRng(seed), { enemyInfo: info(ids) });
  return { ...p, enemies: p.enemies.map((e, i) => ({ ...e, dropRoll: typeof roll === 'number' ? roll : roll(i) })) };
}

function play(start: BattleState, wrongAt: (n: number) => boolean = () => false) {
  let s = start;
  const hits: HitEvent[] = [];
  let n = 0;
  while (!s.finished) {
    if (wrongAt(n)) s = answer(s, -1).state;
    if (s.finished) break;
    const r = answer(s, currentQuestion(s).answer);
    hits.push(r.event as HitEvent);
    s = r.state;
    n++;
  }
  return { state: s, hits };
}

describe('バトルドロップ: 確率', () => {
  it('★1 35% / ★2 20% / ★3 3%。フィーバー中は 2ばい', () => {
    expect(DROP_RATE).toEqual({ 1: 0.35, 2: 0.2, 3: 0.03 });
    expect(FEVER_DROP_MULT).toBe(2);
    expect(dropChance(1, false)).toBeCloseTo(0.35);
    expect(dropChance(2, false)).toBeCloseTo(0.2);
    expect(dropChance(3, false)).toBeCloseTo(0.03);
    expect(dropChance(1, true)).toBeCloseTo(0.7);
    expect(dropChance(2, true)).toBeCloseTo(0.4);
    expect(dropChance(3, true)).toBeCloseTo(0.06);
  });

  it('乱数が 確率より 小さい時だけ なかまに なる。3びき いたら もう ならない', () => {
    expect(rollsDrop(0.34, 1, false, 0)).toBe(true);
    expect(rollsDrop(0.35, 1, false, 0)).toBe(false);
    expect(rollsDrop(0.5, 1, true, 0)).toBe(true);
    expect(rollsDrop(0.19, 2, false, 2)).toBe(true);
    expect(rollsDrop(0.029, 3, false, 0)).toBe(true);
    expect(rollsDrop(0.03, 3, false, 0)).toBe(false);
    expect(MAX_DROPS).toBe(3);
    expect(rollsDrop(0, 1, true, MAX_DROPS)).toBe(false);
  });

  it('たくさん ためすと だいたい その 確率に なる', () => {
    const rng = seededRng(7);
    for (const rarity of [1, 2, 3] as const) {
      let n = 0;
      for (let i = 0; i < 20000; i++) if (rollsDrop(rng(), rarity, false, 0)) n++;
      expect(n / 20000).toBeGreaterThan(DROP_RATE[rarity] - 0.02);
      expect(n / 20000).toBeLessThan(DROP_RATE[rarity] + 0.02);
    }
  });
});

describe('バトルドロップ: ぼうけん1回', () => {
  const strong = teamStats(['koinobon', 'ryusei'], true);

  it('12問 やりきれば かならず 1ぴき（うんが わるくても さいごに はらした子が なかまに なる）', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { state, hits } = play(createBattle('adventure', planWithRolls(seed, 0.999), strong));
      expect(state.results).toHaveLength(12);
      expect(state.drops).toHaveLength(1);
      // さいごの問題で はらした子
      expect(hits[11].drop).toBe(state.drops[0]);
      expect(state.drops[0]).toBe(state.enemies[state.enemyIndex].id);
      expect(hits.slice(0, 11).every((h) => h.drop === null)).toBe(true);
    }
  });

  it('1ぴきも はらせない ゆっくりの ぼうけんでも、さいごの フィニッシュで 1ぴき', () => {
    const p = planWithRolls(3, 0.999);
    const wall = { ...p, enemies: p.enemies.map((e) => ({ ...e, hp: 99999 })) };
    const { state } = play(createBattle('adventure', wall));
    expect(state.cleared).toBe(1);
    expect(state.drops).toEqual([LINEUP[0]]);
  });

  it('うんが よくても 3びきまで', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { state, hits } = play(createBattle('adventure', planWithRolls(seed, 0), strong));
      expect(state.cleared).toBeGreaterThan(3);
      expect(state.drops).toHaveLength(3);
      expect(hits.filter((h) => h.drop !== null)).toHaveLength(3);
      // はらした順に、さいしょの 3びき
      expect(state.drops).toEqual(state.enemies.slice(0, 3).map((e) => e.id));
    }
  });

  it('レア度で 確率が ちがう: 乱数 0.25 なら ★1 だけ なかまに なる', () => {
    const { state, hits } = play(createBattle('adventure', planWithRolls(5, 0.25), strong));
    for (const h of hits.filter((x) => x.drop !== null)) expect(rarityOf(h.drop!)).toBe(1);
    expect(state.drops.every((id) => rarityOf(id) === 1)).toBe(true);
  });

  it('フィーバー中に はらすと 2ばい（乱数 0.5 は ★1 の フィーバー中だけ 当たる）', () => {
    const ones = WILD_5.filter((id) => rarityOf(id) === 1);
    const ids = Array.from({ length: 12 }, (_, i) => ones[i % ones.length]);
    for (let seed = 1; seed <= 20; seed++) {
      // さいごの 1ぴきは 保証で 入るので、12問目は 見ない
      const { hits } = play(createBattle('adventure', planWithRolls(seed, (i) => (i < 3 ? 0.5 : 0.999), ids), strong));
      for (const h of hits.slice(0, 11)) {
        if (!h.enemyDefeated) continue;
        if (h.drop !== null) expect(h.fever).toBe(true);
      }
      const feverClears = hits.slice(0, 11).filter((h) => h.enemyDefeated && h.fever);
      const dropped = hits.slice(0, 11).filter((h) => h.drop !== null);
      // フィーバー中に はらした子（乱数 0.5 の さいしょの 3びき）は ぜんぶ なかまに
      expect(dropped.length).toBeLessThanOrEqual(feverClears.length);
    }
    expect(rollsDrop(0.5, 1, false, 0)).toBe(false);
    expect(rollsDrop(0.5, 1, true, 0)).toBe(true);
  });

  it('まちがえても もらえる数は かわらない（やり直しの正解で はらしても なかまに なる）', () => {
    const p = { ...planWithRolls(4, 0), difficulty: 'easy' as const };
    const clean = play(createBattle('adventure', p, strong));
    const messy = play(createBattle('adventure', p, strong), () => true);
    expect(clean.state.drops).toHaveLength(3);
    expect(messy.state.drops).toHaveLength(3);
    // やり直しの正解は メダル0（モヤを はらした ごほうびの 1まいだけ）
    for (const h of messy.hits) expect(h.medals - (h.finished ? 4 : 0)).toBeLessThanOrEqual(h.enemyDefeated ? 1 : 0);
  });

  it('ぬしバトルでは 出ない', () => {
    const p = buildBoss(seededRng(2), { enemyInfo: info(['gotchi']) });
    const { state, hits } = play(createBattle('boss', { ...p, enemies: p.enemies.map((e) => ({ ...e, dropRoll: 0 })) }, strong));
    expect(state.results).toHaveLength(9);
    expect(state.drops).toEqual([]);
    expect(hits.every((h) => h.drop === null)).toBe(true);
  });

  it('てきの 正体を わたさない（むかしの）よていでは ドロップしない', () => {
    const { state } = play(createBattle('adventure', buildAdventure(masteryAt(1), seededRng(1)), strong));
    expect(state.drops).toEqual([]);
  });

  it('ドロップの 乱数は 0以上1未満で、1体ずつ ふってある', () => {
    const p = buildAdventure(masteryAt(1), seededRng(9), { enemyInfo: info(LINEUP) });
    expect(p.enemies).toHaveLength(12);
    for (const [i, e] of p.enemies.entries()) {
      expect(e.id).toBe(LINEUP[i]);
      expect(e.rarity).toBe(rarityOf(LINEUP[i]));
      expect(e.dropRoll).toBeGreaterThanOrEqual(0);
      expect(e.dropRoll).toBeLessThan(1);
    }
  });
});

describe('バトルドロップ: 学習の芯は 変わらない', () => {
  it('てきの 正体・ドロップが あっても、出る問題・じゅんばん・選択肢・モヤの量は まったく同じ（12問）', () => {
    for (let seed = 1; seed <= 25; seed++) {
      for (const level of [0, 1, 2] as const) {
        const plain = buildAdventure(masteryAt(level), seededRng(seed), { rarities: LINEUP.map((id) => rarityOf(id)) });
        const named = buildAdventure(masteryAt(level), seededRng(seed), { enemyInfo: info(LINEUP) });
        expect(named.questions).toEqual(plain.questions);
        expect(named.questions).toHaveLength(12);
        expect(named.enemies.map((e) => [e.hp, e.attack])).toEqual(plain.enemies.map((e) => [e.hp, e.attack]));
        expect(named.attackEvery).toBe(plain.attackEvery);
      }
    }
  });

  it('ドロップしても しなくても、おぼえ度の記録・メダル・コンボは 同じ', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const lucky = play(createBattle('adventure', planWithRolls(seed, 0)), (n) => n % 4 === 1);
      const unlucky = play(createBattle('adventure', planWithRolls(seed, 0.999)), (n) => n % 4 === 1);
      expect(lucky.state.results).toEqual(unlucky.state.results);
      expect(lucky.state.medalsEarned).toBe(unlucky.state.medalsEarned);
      expect(lucky.state.maxCombo).toBe(unlucky.state.maxCombo);
      expect(lucky.hits.map((h) => h.damage)).toEqual(unlucky.hits.map((h) => h.damage));
    }
  });

  it('ぬしは 9問・4たく（だんを わたしても 問題数は 同じ）', () => {
    for (const dan of [5, 2, 9]) {
      const p = buildBoss(seededRng(3), { dan });
      expect(p.questions).toHaveLength(9);
      expect(p.questions.map((q) => q.b).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      for (const q of p.questions) {
        expect(q.a).toBe(dan);
        expect(q.answer).toBe(dan * q.b);
        expect(q.choices).toHaveLength(4);
        expect(q.choices.filter((c) => c === q.answer)).toHaveLength(1);
      }
      const a = buildAdventure(masteryAt(1), seededRng(3), { dan });
      expect(a.questions).toHaveLength(12);
      for (const q of a.questions) expect(q.answer).toBe(dan * q.b);
    }
  });
});

describe('パーティにいる子も てきに 出る（そざい あつめ）', () => {
  it('なかまに している子も ならびに 入る', () => {
    const party = ['hitoden', 'hanago'];
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const lineup = adventureLineup(seededRng(seed), WILD_5, false, 12);
      expect(lineup).toHaveLength(12);
      expect(new Set(lineup).size).toBe(12);
      if (party.every((id) => lineup.includes(id))) seen++;
    }
    // 12ひき ぜんいんが ひとまわり するので、かならず 入る
    expect(seen).toBe(40);
  });

  it('はじめての ぼうけんは ★1 の子だけ（同じ子が つづけては 出ない）', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const lineup = adventureLineup(seededRng(seed), WILD_5, true, 12);
      expect(lineup).toHaveLength(12);
      expect(lineup.every((id) => rarityOf(id) === 1)).toBe(true);
      for (let i = 1; i < lineup.length; i++) expect(lineup[i]).not.toBe(lineup[i - 1]);
    }
  });
});

describe('なかまに なる・であった しるし', () => {
  const have = (n: number, kizuna = 0): Collection[string] => ({ count: n, kizuna, shiny: false });

  it('はじめての子は NEW で 1ぴき、かぶった子は いま いる数が 1 ふえる（キズナ・いろちがいは そのまま）', () => {
    const before: Collection = { hitoden: { count: 2, kizuna: 3, shiny: true } };
    const { collection, results } = applyDrops(before, ['hitoden', 'hanago', 'hitoden']);
    expect(results).toEqual([
      { id: 'hitoden', isNew: false, count: 3 },
      { id: 'hanago', isNew: true, count: 1 },
      { id: 'hitoden', isNew: false, count: 4 },
    ]);
    expect(collection.hitoden).toEqual({ count: 4, kizuna: 3, shiny: true, seen: true });
    expect(collection.hanago).toEqual({ count: 1, kizuna: 0, shiny: false, seen: true });
    // もとの データは 書きかえない
    expect(before).toEqual({ hitoden: { count: 2, kizuna: 3, shiny: true } });
    expect(applyDrops(before, []).results).toEqual([]);
  });

  it('であった だけの子は 数が ふえない（ずかんに かげが のる）', () => {
    const c = markSeen({ hitoden: have(1) }, ['hitoden', 'ryusei']);
    expect(c.ryusei).toEqual({ count: 0, kizuna: 0, shiny: false, seen: true });
    expect(c.hitoden).toEqual({ count: 1, kizuna: 0, shiny: false, seen: true });
    expect(isSeen(c, 'ryusei')).toBe(true);
    expect(isSeen(c, 'hanago')).toBe(false);
    // もっている子は しるしが なくても「であった」
    expect(isSeen({ hanago: have(1) }, 'hanago')).toBe(true);
    // かわらない時は 同じ ものを 返す
    expect(markSeen(c, ['ryusei'])).toBe(c);
  });
});
