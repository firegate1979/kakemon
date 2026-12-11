import { describe, expect, it } from 'vitest';
import { rarityOf, WILD_IDS } from '../data/monsters';
import {
  draw,
  drawsToRare,
  drawsToSuper,
  GACHA_COST,
  LIGHT_ORDER,
  lightFor,
  lightSteps,
  RARE_PITY,
  RARITY_RATE,
  SUPER_PITY,
  type GachaLight,
  type GachaRarity,
  type GachaResult,
  type GachaState,
} from './gacha';
import { seededRng, type Rng } from './rng';

const fresh = (medals = GACHA_COST * 200): GachaState => ({ medals, collection: {}, dupStreak: 0 });

/** 決まった値を順番に返す乱数（最後の値をくり返す）。 */
function scripted(values: number[]): Rng {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

const supers = WILD_IDS.filter((id) => rarityOf(id) === 3);
const unowned = (s: GachaState, min: GachaRarity = 1) => WILD_IDS.filter((id) => rarityOf(id) >= min && !s.collection[id]);

describe('ガチャの レア度', () => {
  it('確率は ★1 70% / ★2 24% / ★3 6%（合計100%・★が高いほど 出にくい）', () => {
    expect(RARITY_RATE[1] + RARITY_RATE[2] + RARITY_RATE[3]).toBeCloseTo(1);
    expect(RARITY_RATE[1]).toBeGreaterThan(RARITY_RATE[2]);
    expect(RARITY_RATE[2]).toBeGreaterThan(RARITY_RATE[3]);
    expect(RARITY_RATE).toEqual({ 1: 0.7, 2: 0.24, 3: 0.06 });
  });

  it('天井なしの1回めを たくさん引くと、およそ その割合で出る', () => {
    const rng = seededRng(2026);
    const seen: Record<GachaRarity, number> = { 1: 0, 2: 0, 3: 0 };
    const n = 20000;
    for (let i = 0; i < n; i++) seen[draw(fresh(GACHA_COST), WILD_IDS, rng, rarityOf).result.rarity]++;
    expect(seen[1] / n).toBeGreaterThan(0.67);
    expect(seen[1] / n).toBeLessThan(0.73);
    expect(seen[2] / n).toBeGreaterThan(0.21);
    expect(seen[2] / n).toBeLessThan(0.27);
    expect(seen[3] / n).toBeGreaterThan(0.045);
    expect(seen[3] / n).toBeLessThan(0.075);
  });

  it('乱数が小さいほど レア: [色違い, レア度, だれ] の順に つかう', () => {
    const normal = draw(fresh(), WILD_IDS, scripted([0.9, 0.99, 0]), rarityOf);
    expect(normal.result).toMatchObject({ id: 'hitoden', rarity: 1, isNew: true, light: 'blue', pity: false });
    const rare = draw(fresh(), WILD_IDS, scripted([0.9, 0.1, 0]), rarityOf);
    expect(rare.result).toMatchObject({ id: 'koinobon', rarity: 2, isNew: true, light: 'gold', pity: false });
    const superRare = draw(fresh(), WILD_IDS, scripted([0.9, 0.01, 0]), rarityOf);
    expect(superRare.result).toMatchObject({ id: 'ryusei', rarity: 3, isNew: true, light: 'rainbow', pity: false });
    // さかい目: 0.06 未満が ★3、0.30 未満が ★2
    expect(draw(fresh(), WILD_IDS, scripted([0.9, 0.0599, 0]), rarityOf).result.rarity).toBe(3);
    expect(draw(fresh(), WILD_IDS, scripted([0.9, 0.06, 0]), rarityOf).result.rarity).toBe(2);
    expect(draw(fresh(), WILD_IDS, scripted([0.9, 0.2999, 0]), rarityOf).result.rarity).toBe(2);
    expect(draw(fresh(), WILD_IDS, scripted([0.9, 0.3, 0]), rarityOf).result.rarity).toBe(1);
  });

  it('レア度を わたさない時は 全員 ★1（レア度の抽選を しない）', () => {
    const { result } = draw(fresh(), ['a', 'b'], scripted([0.9, 0.0]));
    expect(result).toMatchObject({ id: 'a', rarity: 1, pityRare: false, pitySuper: false });
  });
});

describe('天井のカウンター', () => {
  it('★1 は 両方 +1、★2 は レア天井だけ リセット、★3 は 両方 リセット', () => {
    const start: GachaState = { ...fresh(), sinceRare: 2, sinceSuper: 6 };
    expect(draw(start, WILD_IDS, scripted([0.9, 0.99, 0]), rarityOf).state).toMatchObject({ sinceRare: 3, sinceSuper: 7 });
    expect(draw(start, WILD_IDS, scripted([0.9, 0.1, 0]), rarityOf).state).toMatchObject({ sinceRare: 0, sinceSuper: 7 });
    expect(draw(start, WILD_IDS, scripted([0.9, 0.01, 0]), rarityOf).state).toMatchObject({ sinceRare: 0, sinceSuper: 0 });
  });

  it('むかしのセーブ（カウンターなし）は 0 から', () => {
    const { state } = draw(fresh(), WILD_IDS, scripted([0.9, 0.99, 0]), rarityOf);
    expect(state.sinceRare).toBe(1);
    expect(state.sinceSuper).toBe(1);
  });

  it('「あと何回で かならず」の表示', () => {
    expect(RARE_PITY).toBe(5);
    expect(SUPER_PITY).toBe(10);
    expect(drawsToRare({})).toBe(5);
    expect(drawsToSuper({})).toBe(10);
    expect(drawsToRare({ sinceRare: 4 })).toBe(1);
    expect(drawsToSuper({ sinceSuper: 9 })).toBe(1);
    expect(drawsToSuper({ sinceSuper: 3 })).toBe(7);
    // こわれた値でも 1 より小さくならない
    expect(drawsToRare({ sinceRare: 99 })).toBe(1);
    expect(drawsToSuper({ sinceSuper: 99 })).toBe(1);
  });
});

describe('レア天井（5回に1回は かならず ★2以上）', () => {
  it('★1 が 4回つづいたら、5回目は どんな乱数でも ★2以上', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const start: GachaState = { ...fresh(), sinceRare: RARE_PITY - 1, sinceSuper: 0 };
      const { state, result } = draw(start, WILD_IDS, seededRng(seed), rarityOf);
      expect(result.rarity).toBeGreaterThanOrEqual(2);
      expect(result.pityRare).toBe(true);
      expect(result.pity).toBe(true);
      expect(state.sinceRare).toBe(0);
    }
  });

  it('いちばん運が悪い乱数でも ★2 が出る', () => {
    const { result } = draw({ ...fresh(), sinceRare: 4 }, WILD_IDS, scripted([0.99]), rarityOf);
    expect(result.rarity).toBe(2);
  });

  it('ずっと引きつづけても、★1 だけが 5回 つづくことは ない', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = seededRng(seed);
      let s = fresh();
      let run = 0;
      for (let i = 0; i < 80; i++) {
        const r = draw(s, WILD_IDS, rng, rarityOf);
        s = r.state;
        run = r.result.rarity >= 2 ? 0 : run + 1;
        expect(run).toBeLessThan(RARE_PITY);
      }
    }
  });

  it('かぶり天井と かさなっても ★1 には 落ちない', () => {
    // ★2・★3 は ぜんぶ もっていて、★1 だけ まだいない子が いる
    const collection = Object.fromEntries(
      WILD_IDS.filter((id) => rarityOf(id) >= 2 || id === 'hitoden').map((id) => [id, { count: 1, kizuna: 0, shiny: false }]),
    );
    for (let seed = 1; seed <= 100; seed++) {
      const start: GachaState = { medals: 100, collection, dupStreak: 2, sinceRare: 4, sinceSuper: 0 };
      const { state, result } = draw(start, WILD_IDS, seededRng(seed), rarityOf);
      expect(result.rarity).toBeGreaterThanOrEqual(2);
      // かぶり天井は 次の回に もちこし → 次は かならず NEW
      const next = draw(state, WILD_IDS, seededRng(seed + 1000), rarityOf);
      expect(next.result.isNew).toBe(true);
    }
  });
});

describe('スーパーレア天井（10回目は かならず ★3・まだいない子から）', () => {
  it('★3 が 9回 出なかったら、10回目は どんな乱数でも まだいない ★3', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const start: GachaState = { ...fresh(), sinceRare: 1, sinceSuper: SUPER_PITY - 1 };
      const { state, result } = draw(start, WILD_IDS, seededRng(seed), rarityOf);
      expect(result).toMatchObject({ rarity: 3, isNew: true, pitySuper: true, pityRare: false, pity: true, light: 'rainbow' });
      expect(supers).toContain(result.id);
      expect(state.sinceSuper).toBe(0);
      expect(state.sinceRare).toBe(0);
    }
  });

  it('もっている ★3 は とばして、まだいない ★3 が出る', () => {
    for (const missing of supers) {
      const collection = Object.fromEntries(supers.filter((id) => id !== missing).map((id) => [id, { count: 1, kizuna: 0, shiny: false }]));
      for (let seed = 1; seed <= 40; seed++) {
        const { result } = draw({ medals: 100, collection, dupStreak: 0, sinceSuper: 9 }, WILD_IDS, seededRng(seed), rarityOf);
        expect(result).toMatchObject({ id: missing, isNew: true, rarity: 3 });
      }
    }
  });

  it('★3 が そろった後の天井は、まだ持っていない ★3 の色違い', () => {
    const collection = Object.fromEntries(supers.map((id) => [id, { count: 1, kizuna: 0, shiny: id === 'ryusei' }]));
    for (let seed = 1; seed <= 40; seed++) {
      const { result } = draw({ medals: 100, collection, dupStreak: 0, sinceSuper: 9 }, WILD_IDS, seededRng(seed), rarityOf);
      expect(result).toMatchObject({ rarity: 3, shiny: true, newShiny: true, isNew: false, light: 'rainbow' });
      expect(result.id).not.toBe('ryusei');
    }
  });

  it('いちばん運が悪くても: 5回目に ★2、10回目に ★3、30回で ★3 が 3びき そろう', () => {
    const unlucky: Rng = () => 0.99; // 色違いなし・レア度の抽選は いつも ★1 になる乱数
    let s = fresh();
    const log: GachaResult[] = [];
    for (let i = 1; i <= 30; i++) {
      const r = draw(s, WILD_IDS, unlucky, rarityOf);
      s = r.state;
      log.push(r.result);
    }
    const at = (n: number) => log[n - 1];
    expect(log.slice(0, 4).every((r) => r.rarity === 1)).toBe(true);
    expect(at(5)).toMatchObject({ pityRare: true, rarity: 2, isNew: true });
    expect(log.slice(5, 9).every((r) => r.rarity === 1)).toBe(true);
    expect(at(10)).toMatchObject({ pitySuper: true, rarity: 3, isNew: true, light: 'rainbow' });
    // ★2以上は ぜんぶ 天井の おかげ（この乱数では ぐうぜんには 出ない）
    for (const r of log) if (r.rarity >= 2) expect(r.pity).toBe(true);
    // ★3 は 出るたびに NEW（かぶらない）で、30回のうちに 3びき そろう
    const superDraws = log.filter((r) => r.rarity === 3);
    expect(superDraws).toHaveLength(3);
    expect(superDraws.every((r) => r.isNew)).toBe(true);
    expect(supers.every((id) => s.collection[id]?.count === 1)).toBe(true);
    expect(s.medals).toBe(GACHA_COST * 200 - GACHA_COST * 30);
  });

  it('ずっと引きつづけても、★3 が出ないまま 10回 つづくことは ない', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = seededRng(seed);
      let s = fresh();
      let run = 0;
      for (let i = 0; i < 80; i++) {
        const r = draw(s, WILD_IDS, rng, rarityOf);
        s = r.state;
        run = r.result.rarity === 3 ? 0 : run + 1;
        expect(run).toBeLessThan(SUPER_PITY);
      }
    }
  });
});

describe('かぶり天井（レア度が あっても はたらく）', () => {
  it('2回かぶった次は、レア天井・★3天井と かさならない限り かならず NEW', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = seededRng(seed);
      let s = fresh();
      for (let i = 0; i < 60 && unowned(s).length > 0; i++) {
        const before = s;
        const r = draw(s, WILD_IDS, rng, rarityOf);
        s = r.state;
        if (before.dupStreak >= 2 && !r.result.pityRare && !r.result.pitySuper) expect(r.result.isNew).toBe(true);
        if (r.result.pitySuper && unowned(before, 3).length > 0) expect(r.result.isNew).toBe(true);
        if (r.result.pityRare && before.dupStreak >= 2 && unowned(before, 2).length > 0) expect(r.result.isNew).toBe(true);
      }
    }
  });

  it('どんな乱数でも 40回までに 12ひき ぜんぶ そろう（集めきれる）', () => {
    let worst = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const rng = seededRng(seed);
      let s = fresh();
      let draws = 0;
      while (unowned(s).length > 0) {
        s = draw(s, WILD_IDS, rng, rarityOf).state;
        draws++;
        expect(draws).toBeLessThanOrEqual(40);
      }
      worst = Math.max(worst, draws);
    }
    // 12ひき いるので 12回より早くは そろわない
    expect(worst).toBeGreaterThanOrEqual(WILD_IDS.length);
  });

  it('もとの状態を 書きかえない', () => {
    const s: GachaState = { ...fresh(100), sinceRare: 4, sinceSuper: 9, dupStreak: 2 };
    const snapshot = JSON.stringify(s);
    draw(s, WILD_IDS, seededRng(1), rarityOf);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('光の色と 昇格演出', () => {
  it('★が高いほど すごい色（白 → 青 → 金 → 虹）', () => {
    expect(LIGHT_ORDER).toEqual(['white', 'blue', 'gold', 'rainbow']);
    expect(lightFor(1, false, false)).toBe('white');
    expect(lightFor(1, true, false)).toBe('blue');
    expect(lightFor(1, true, true)).toBe('gold');
    expect(lightFor(1, false, true)).toBe('gold');
    expect(lightFor(2, false, false)).toBe('gold');
    expect(lightFor(2, true, false)).toBe('gold');
    expect(lightFor(2, false, true)).toBe('rainbow');
    expect(lightFor(3, false, false)).toBe('rainbow');
    expect(lightFor(3, true, true)).toBe('rainbow');
  });

  it('同じ条件なら、★が高いほうが 光の色は 下がらない', () => {
    const rank = (l: GachaLight) => LIGHT_ORDER.indexOf(l);
    for (const isNew of [false, true]) {
      for (const shiny of [false, true]) {
        expect(rank(lightFor(2, isNew, shiny))).toBeGreaterThanOrEqual(rank(lightFor(1, isNew, shiny)));
        expect(rank(lightFor(3, isNew, shiny))).toBeGreaterThanOrEqual(rank(lightFor(2, isNew, shiny)));
      }
    }
  });

  it('昇格: 白から始まり、3回のゆれで 1段ずつ上がって、最後は その子の色', () => {
    for (const final of LIGHT_ORDER) {
      for (let seed = 1; seed <= 100; seed++) {
        const steps = lightSteps(final, seededRng(seed));
        expect(steps).toHaveLength(4);
        expect(steps[0]).toBe('white');
        expect(steps[3]).toBe(final);
        for (let i = 1; i < steps.length; i++) {
          const up = LIGHT_ORDER.indexOf(steps[i]) - LIGHT_ORDER.indexOf(steps[i - 1]);
          expect(up === 0 || up === 1).toBe(true);
        }
      }
    }
  });

  it('白は ずっと白、虹は 毎回 昇格', () => {
    expect(lightSteps('white', seededRng(1))).toEqual(['white', 'white', 'white', 'white']);
    expect(lightSteps('rainbow', seededRng(1))).toEqual(['white', 'blue', 'gold', 'rainbow']);
  });

  it('どの ゆれで 昇格するかは 毎回ちがう（さいごに ばける ことも ある）', () => {
    const patterns = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) patterns.add(lightSteps('blue', seededRng(seed)).join('>'));
    expect(patterns).toEqual(
      new Set(['white>blue>blue>blue', 'white>white>blue>blue', 'white>white>white>blue']),
    );
  });
});
