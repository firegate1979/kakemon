import { describe, expect, it } from 'vitest';
import { EVOLVES_TO, evolvesTo, isLegendId, LEGEND_IDS, MONS, PARTNERS, rarityOf, ROLE_VALUES, rolesOf, typeOf, WILD_5, WILD_IDS } from '../data/monsters';
import {
  bestMaterials,
  canBeBase,
  canFuseAny,
  evolvableBases,
  EVO_COST,
  evoCostOf,
  fuse,
  fusionError,
  initialFusionBase,
  materialChoices,
  materialPoints,
  MATERIAL_POINTS,
  MAX_MATERIALS,
  pointsOf,
  previewFusion,
  SAME_TYPE_BONUS,
  sameTypeBonus,
  spareCount,
  undoFusion,
  type EvoPoints,
  type FusionState,
} from './fusion';
import type { Collection } from './gacha';
import { seededRng } from './rng';

const own = (counts: Record<string, number>): Collection =>
  Object.fromEntries(Object.entries(counts).map(([id, count]) => [id, { count, kizuna: 0, shiny: false, seen: true }]));
const state = (counts: Record<string, number>, evoPoints: EvoPoints = {}): FusionState => ({ collection: own(counts), evoPoints });
const total = (c: Collection) => Object.values(c).reduce((n, e) => n + e.count, 0);

describe('がったい しんか: しんかの 行き先', () => {
  it('★1 は ★2 へ、★2 は ★3 へ、★3 は ★4 でんせつへ。ぬし・あいぼう・でんせつは ベースに できない', () => {
    for (const id of WILD_5) {
      const to = evolvesTo(id);
      expect(to).not.toBeNull();
      expect(rarityOf(to!)).toBe(rarityOf(id) + 1);
      expect(MONS[to!].kind).toBe(rarityOf(id) === 3 ? 'legend' : 'wild');
      expect(canBeBase(id)).toBe(true);
    }
    for (const id of LEGEND_IDS) {
      expect(evolvesTo(id)).toBeNull();
      expect(canBeBase(id)).toBe(false);
    }
    expect(canBeBase('gotchi')).toBe(false);
    expect(canBeBase('homuri')).toBe(false);
    expect(canBeBase('nazo')).toBe(false);
    // ★2 の 4ひき・★3 の 3びき ぜんぶに しんかで あえる
    const targets = new Set(Object.values(EVOLVES_TO));
    for (const id of WILD_5.filter((x) => rarityOf(x) >= 2)) expect(targets.has(id)).toBe(true);
  });
});

describe('がったい しんか: ポイント', () => {
  it('レア度ごとに しんかに ひつような ポイントが かわる。そざいは 2ひきまで', () => {
    expect(EVO_COST).toEqual({ 1: 100, 2: 150, 3: 300 });
    expect(evoCostOf('hitoden')).toBe(100);
    expect(evoCostOf('koinobon')).toBe(150);
    expect(evoCostOf('ryusei')).toBe(300);
    expect(MAX_MATERIALS).toBe(2);
    expect(SAME_TYPE_BONUS).toBe(10);
  });

  it('ベース★1: そざい ★1 = 40pt / ★2・★3 = 100pt。ベース★2: ★1 = 15pt / ★2 = 50pt / ★3 = 100pt。ベース★3: ★1 = 5pt / ★2 = 20pt / ★3 = 60pt', () => {
    expect(MATERIAL_POINTS).toEqual({ 1: { 1: 40, 2: 100, 3: 100 }, 2: { 1: 15, 2: 50, 3: 100 }, 3: { 1: 5, 2: 20, 3: 60 } });
    // ヒトデン（みず★1）に: テブクロン（やみ★1）40 / ゴカクン（やみ★2）100 / ミカヅキン（やみ★3）100
    expect(materialPoints('hitoden', 'tebukuron')).toBe(40);
    expect(materialPoints('hitoden', 'gokakun')).toBe(100);
    expect(materialPoints('hitoden', 'mikazukin')).toBe(100);
    // コイノボン（みず★2）に: テブクロン 15 / ゴカクン 50 / ミカヅキン 100
    expect(materialPoints('koinobon', 'tebukuron')).toBe(15);
    expect(materialPoints('koinobon', 'gokakun')).toBe(50);
    expect(materialPoints('koinobon', 'mikazukin')).toBe(100);
    // リュウセイ（ほのお★3）に: ヒトデン（みず★1）5 / コイノボン（みず★2）20 / ニジペガ（ひかり★3）60
    expect(materialPoints('ryusei', 'hitoden')).toBe(5);
    expect(materialPoints('ryusei', 'koinobon')).toBe(20);
    expect(materialPoints('ryusei', 'nijipega')).toBe(60);
    // ★4 でんせつは ベースにも そざいにも ならない
    expect(materialPoints('gurenoh', 'ryusei')).toBe(0);
    expect(materialPoints('ryusei', 'gurenoh')).toBe(0);
  });

  it('ベースと おなじ ぞくせいの そざいは +10pt（おなじ子も おなじ ぞくせい）', () => {
    expect(materialPoints('hitoden', 'hitoden')).toBe(50);
    expect(materialPoints('hitoden', 'koinobon')).toBe(110);
    expect(materialPoints('koinobon', 'hitoden')).toBe(25);
    expect(materialPoints('koinobon', 'koinobon')).toBe(60);
    expect(materialPoints('tebukuron', 'mikazukin')).toBe(110);
    expect(materialPoints('hanago', 'hitoden')).toBe(40);
  });

  it('★1 だけを あつめても ★3 には なりにくい（★1 そざいで 10ぴき・おなじ ぞくせいでも 6ぴき）', () => {
    const need = (base: string, pt: number) => Math.ceil(evoCostOf(base) / pt);
    expect(need('koinobon', materialPoints('koinobon', 'tebukuron'))).toBe(10);
    expect(need('koinobon', materialPoints('koinobon', 'hitoden'))).toBe(6);
    // ★2 そざいなら 3びき、★1 → ★2 は ★1 そざい 3びき（おなじ ぞくせいなら 2ひき）
    expect(need('koinobon', materialPoints('koinobon', 'gokakun'))).toBe(3);
    expect(need('hitoden', materialPoints('hitoden', 'tebukuron'))).toBe(3);
    expect(need('hitoden', materialPoints('hitoden', 'hitoden'))).toBe(2);
    // 1かいの がったい（そざい 2ひき）では、★1 そざいだけで ★3 には ぜったい とどかない
    for (const a of WILD_5.filter((x) => rarityOf(x) === 1)) {
      for (const b of WILD_5.filter((x) => rarityOf(x) === 1)) {
        for (const base of WILD_5.filter((x) => rarityOf(x) === 2)) {
          expect(previewFusion({}, base, [a, b]).evolutions).toBe(0);
        }
      }
    }
  });

  it('みこみ（ゲージ）: いま ○○ / 100 pt。こえた ぶんは つぎに もちこす', () => {
    expect(previewFusion({}, 'hitoden', ['tebukuron'])).toEqual({ targetId: 'koinobon', before: 0, gains: [40], gain: 40, total: 40, evolutions: 0, after: 40 });
    expect(previewFusion({ hitoden: 60 }, 'hitoden', ['tebukuron'])).toMatchObject({ before: 60, total: 100, evolutions: 1, after: 0 });
    expect(previewFusion({ hitoden: 40 }, 'hitoden', ['hitoden', 'hitoden'])).toMatchObject({ gains: [50, 50], total: 140, evolutions: 1, after: 40 });
    expect(previewFusion({ hitoden: 90 }, 'hitoden', ['koinobon'])).toMatchObject({ total: 200, evolutions: 2, after: 0 });
    expect(previewFusion({}, 'hitoden', [])).toMatchObject({ gain: 0, total: 0, evolutions: 0 });
  });
});

describe('がったい しんか: さいごの 1ぴきは ぜったいに へらない', () => {
  it('そざいに できるのは「あまり」（いま いる数 − 1）だけ', () => {
    const c = own({ hitoden: 3, hanago: 1, tebukuron: 2 });
    expect(spareCount(c, 'hitoden')).toBe(2);
    expect(spareCount(c, 'hanago')).toBe(0);
    expect(spareCount(c, 'tebukuron')).toBe(1);
    expect(spareCount(c, 'chikutan')).toBe(0);
    // ぬし・あいぼうは そざいに ならない
    expect(spareCount({ ...c, gotchi: { count: 5, kizuna: 0, shiny: false } }, 'gotchi')).toBe(0);
  });

  it('1ぴきしか いない子は そざいに できない（えらべない・むりに やっても ことわる）', () => {
    const c = own({ hitoden: 1, hanago: 1 });
    expect(fusionError(c, 'hitoden', ['hanago'])).toBe('not-spare');
    expect(fusionError(c, 'hitoden', ['hitoden'])).toBe('not-spare');
    expect(() => fuse({ collection: c, evoPoints: {} }, 'hitoden', ['hanago'])).toThrow();
    expect(materialChoices(c, 'hitoden')).toEqual([]);
    expect(canFuseAny(c)).toBe(false);
  });

  it('2ひき いる子は 1ぴきだけ そざいに できる（同じ子を 2回は えらべない）', () => {
    const c = own({ hitoden: 1, hanago: 2 });
    expect(fusionError(c, 'hitoden', ['hanago'])).toBeNull();
    expect(fusionError(c, 'hitoden', ['hanago', 'hanago'])).toBe('not-spare');
    expect(fusionError(own({ hitoden: 1, hanago: 3 }), 'hitoden', ['hanago', 'hanago'])).toBeNull();
  });

  it('3びき そろうと 2ひき つかって しんか。ベースは 1ぴき のこる（ずかんも うまったまま）', () => {
    const before = state({ hitoden: 3 });
    const after = fuse(before, 'hitoden', ['hitoden', 'hitoden']);
    expect(after.collection.hitoden.count).toBe(1);
    expect(after.collection.koinobon).toMatchObject({ count: 1, seen: true });
    expect(after.record).toEqual({
      baseId: 'hitoden',
      materials: ['hitoden', 'hitoden'],
      targetId: 'koinobon',
      pointsBefore: 0,
      pointsAfter: 0,
      evolutions: 1,
      targetWasNew: true,
    });
    expect(after.evoPoints).toEqual({ hitoden: 0 });
    // もとの データは 書きかえない
    expect(before.collection.hitoden.count).toBe(3);
    expect(before.evoPoints).toEqual({});
  });

  it('できない がったいは ことわる（ベースが いない・しんか先が ない・そざいなし・3びき以上）', () => {
    const c = own({ hitoden: 3, ryusei: 2, tebukuron: 4 });
    expect(fusionError(c, 'hanago', ['hitoden'])).toBe('no-base');
    expect(fusionError(c, 'ryusei', ['hitoden'])).toBeNull();
    expect(fusionError({ ...c, gurenoh: { count: 2, kizuna: 0, shiny: false } }, 'gurenoh', ['hitoden'])).toBe('bad-base');
    expect(fusionError({ ...c, gurenoh: { count: 2, kizuna: 0, shiny: false } }, 'hitoden', ['gurenoh'])).toBe('not-spare');
    expect(fusionError({ ...c, gotchi: { count: 1, kizuna: 0, shiny: false } }, 'gotchi', ['hitoden'])).toBe('bad-base');
    expect(fusionError(c, 'hitoden', [])).toBe('no-material');
    expect(fusionError(c, 'hitoden', ['tebukuron', 'tebukuron', 'tebukuron'])).toBe('too-many');
    expect(fusionError(c, 'hitoden', ['gotchi'])).toBe('not-spare');
    expect(fusionError(c, 'hitoden', ['nazo'])).toBe('not-spare');
    for (const bad of [['hanago', ['hitoden']], ['gotchi', ['hitoden']], ['hitoden', []]] as const) {
      expect(() => fuse({ collection: c, evoPoints: {} }, bad[0], bad[1])).toThrow();
    }
  });

  it('なんかい がったいしても、もっていた子は 1ぴきも いなくならない（ランダム 3000回）', () => {
    const rng = seededRng(20261212);
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
    for (let round = 0; round < 60; round++) {
      let s: FusionState = { collection: own(Object.fromEntries(WILD_5.map((id) => [id, Math.floor(rng() * 5)]))), evoPoints: {} };
      const ownedAtStart = WILD_5.filter((id) => s.collection[id].count > 0);
      for (let step = 0; step < 50; step++) {
        const base = pick(WILD_5);
        const materials = Array.from({ length: 1 + Math.floor(rng() * 2) }, () => pick(WILD_5));
        const before = s;
        if (fusionError(s.collection, base, materials) !== null) {
          expect(() => fuse(s, base, materials)).toThrow();
          continue;
        }
        const next = fuse(s, base, materials);
        // どの子も さいごの 1ぴきは のこる
        for (const id of WILD_5) {
          if (before.collection[id].count > 0) expect(next.collection[id].count, `${id} step=${step}`).toBeGreaterThanOrEqual(1);
          expect(next.collection[id].count).toBeGreaterThanOrEqual(0);
        }
        // ベースは へらない（ベースを そざいにも した時だけ、あまりが へる）
        expect(next.collection[base].count).toBe(before.collection[base].count - materials.filter((m) => m === base).length + (next.record.targetId === base ? next.record.evolutions : 0));
        // そざいの ぶんだけ へって、しんかした ぶんだけ ふえる
        expect(total(next.collection)).toBe(total(before.collection) - materials.length + next.record.evolutions);
        // ポイントは 0〜(need-1) に おさまり、むだに ならない（入った ぶん ＝ しんか×need ＋ のこり − まえ）
        const need = evoCostOf(base);
        const p = previewFusion(before.evoPoints, base, materials);
        expect(next.evoPoints[base]).toBe(p.after);
        expect(next.evoPoints[base]).toBeGreaterThanOrEqual(0);
        expect(next.evoPoints[base]).toBeLessThan(need);
        expect(next.record.evolutions * need + next.evoPoints[base]).toBe(pointsOf(before.evoPoints, base) + p.gain);
        s = { collection: next.collection, evoPoints: next.evoPoints };
      }
      for (const id of ownedAtStart) expect(s.collection[id].count).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('がったい しんか: むだに ならない・もどせる', () => {
  it('100pt に とどかなくても ポイントが ベースに たまる（しっぱいなし）。つぎの がったいで しんか', () => {
    const a = fuse(state({ hitoden: 1, tebukuron: 4 }), 'hitoden', ['tebukuron']);
    expect(a.record).toMatchObject({ evolutions: 0, pointsBefore: 0, pointsAfter: 40, targetWasNew: false });
    expect(a.evoPoints.hitoden).toBe(40);
    expect(a.collection.koinobon).toBeUndefined();
    expect(a.collection.tebukuron.count).toBe(3);
    const b = fuse(a, 'hitoden', ['tebukuron', 'tebukuron']);
    expect(b.record).toMatchObject({ evolutions: 1, pointsBefore: 40, pointsAfter: 20, targetWasNew: true });
    expect(b.collection).toMatchObject({ hitoden: { count: 1 }, tebukuron: { count: 1 }, koinobon: { count: 1 } });
  });

  it('★2 → ★3: 150pt で しんか（50pt + ★2 そざい 2ひき）。もう いる子なら 数が ふえる', () => {
    const a = fuse(state({ koinobon: 1, gokakun: 3, ryusei: 1 }, { koinobon: 50 }), 'koinobon', ['gokakun', 'gokakun']);
    expect(a.record).toMatchObject({ targetId: 'ryusei', evolutions: 1, targetWasNew: false });
    expect(a.collection.ryusei.count).toBe(2);
    expect(a.collection.gokakun.count).toBe(1);
    expect(a.collection.koinobon.count).toBe(1);
  });

  it('ポイントは ベースごとに べつべつ', () => {
    const a = fuse(state({ hitoden: 1, hanago: 1, tebukuron: 3 }), 'hitoden', ['tebukuron']);
    const b = fuse(a, 'hanago', ['tebukuron']);
    expect(b.evoPoints).toEqual({ hitoden: 40, hanago: 40 });
  });

  it('さいごの がったいを もどす: そざい・ポイント・しんか後の子が もとに もどる', () => {
    const before = state({ hitoden: 3, tebukuron: 2, koinobon: 0 }, { hitoden: 30 });
    const after = fuse(before, 'hitoden', ['hitoden', 'tebukuron']);
    expect(after.record.evolutions).toBe(1);
    const undone = undoFusion(after, after.record);
    expect(undone.collection.hitoden.count).toBe(3);
    expect(undone.collection.tebukuron.count).toBe(2);
    expect(undone.collection.koinobon.count).toBe(0);
    expect(undone.evoPoints.hitoden).toBe(30);
    // であった しるしは のこる（ずかんから きえない）
    expect(undone.collection.koinobon.seen).toBe(true);
    // ポイントが たまった だけの がったいも もどせる
    const small = fuse(state({ hitoden: 1, tebukuron: 2 }), 'hitoden', ['tebukuron']);
    const back = undoFusion(small, small.record);
    expect(back.collection.tebukuron.count).toBe(2);
    expect(back.evoPoints.hitoden).toBe(0);
  });

  it('こわれた ポイントは 0〜99 に そろえて 読む', () => {
    expect(pointsOf({ a: 250 }, 'a')).toBe(99);
    expect(pointsOf({ a: -5 }, 'a')).toBe(0);
    expect(pointsOf({ a: Number.NaN }, 'a')).toBe(0);
    expect(pointsOf({ a: 40.9 }, 'a')).toBe(40);
    expect(pointsOf({}, 'a')).toBe(0);
  });
});

describe('がったい画面の てつだい（そざい候補・おすすめ・おしらせ）', () => {
  it('そざい候補: あまりが いる子だけ・ポイントが 高い順。えらんだ ぶんは あまりから ひく', () => {
    const c = own({ hitoden: 3, tebukuron: 2, koinobon: 2, hanago: 1 });
    expect(materialChoices(c, 'hitoden')).toEqual([
      { id: 'koinobon', spare: 1, points: 110, sameType: true },
      { id: 'hitoden', spare: 2, points: 50, sameType: true },
      { id: 'tebukuron', spare: 1, points: 40, sameType: false },
    ]);
    const chosen = materialChoices(c, 'hitoden', ['hitoden', 'tebukuron']);
    expect(chosen.find((x) => x.id === 'hitoden')!.spare).toBe(1);
    expect(chosen.find((x) => x.id === 'tebukuron')!.spare).toBe(0);
  });

  it('おすすめ: 必要pt に とどく中で ★が ひくい そざいから つかう（★3 を むだに しない）', () => {
    // ★1 2ひきで とどくなら ★2 は つかわない
    expect(bestMaterials(own({ hitoden: 3, gokakun: 2 }), {}, 'hitoden')).toEqual(['hitoden', 'hitoden']);
    // あと 40pt なら ★1 を 1ぴきだけ
    expect(bestMaterials(own({ hitoden: 1, tebukuron: 3 }), { hitoden: 60 }, 'hitoden')).toEqual(['tebukuron']);
    // とどかない時は いちばん ポイントが 入る 組み合わせ
    expect(bestMaterials(own({ koinobon: 1, tebukuron: 3 }), {}, 'koinobon')).toEqual(['tebukuron', 'tebukuron']);
    // ★2 → ★3 も、★3 1ぴきより ★2 2ひきを さきに つかう
    expect(bestMaterials(own({ koinobon: 1, gokakun: 3, mikazukin: 2 }), { koinobon: 50 }, 'koinobon')).toEqual(['gokakun', 'gokakun']);
    // そざいが ない・ベースに できない
    expect(bestMaterials(own({ hitoden: 1 }), {}, 'hitoden')).toEqual([]);
    expect(bestMaterials(own({ gurenoh: 3 }), {}, 'gurenoh')).toEqual([]);
    expect(bestMaterials(own({ tebukuron: 3 }), {}, 'hitoden')).toEqual([]);
    // ★3 → ★4: 160pt たまっていれば あまりの ★3 2ひきで でんせつに とどく（さいごの 1ぴきは のこる）
    expect(bestMaterials(own({ ryusei: 3 }), { ryusei: 160 }, 'ryusei')).toEqual(['ryusei', 'ryusei']);
    // おすすめは いつも できる がったい
    const c = own({ hitoden: 2, hanago: 2, koinobon: 2, ryusei: 2 });
    for (const base of WILD_5) {
      const best = bestMaterials(c, {}, base);
      if (best.length > 0) expect(fusionError(c, base, best)).toBeNull();
    }
  });

  it('おしらせ: いますぐ しんか できる ベース', () => {
    expect(evolvableBases(own({ hitoden: 3 }), {})).toEqual(['hitoden']);
    expect(evolvableBases(own({ hitoden: 2 }), {})).toEqual([]);
    expect(evolvableBases(own({ hitoden: 2 }), { hitoden: 50 })).toEqual(['hitoden']);
    expect(evolvableBases(own({ hitoden: 1, hanago: 1 }), { hitoden: 90 })).toEqual([]);
    // ★1 の あまりだけでは ★2 → ★3 は まだ（ポイントは ためられる）
    const c = own({ koinobon: 1, tebukuron: 2 });
    expect(evolvableBases(c, {})).toEqual([]);
    expect(canFuseAny(c)).toBe(true);
    // ★3 の あまりは ★4 でんせつへの そざいに なる。でんせつは そざいに ならない
    expect(canFuseAny(own({ ryusei: 3 }))).toBe(true);
    expect(evolvableBases(own({ ryusei: 3 }), {})).toEqual([]);
    expect(evolvableBases(own({ ryusei: 3 }), { ryusei: 160 })).toEqual(['ryusei']);
    expect(canFuseAny(own({ gurenoh: 3 }))).toBe(false);
    expect(canFuseAny({})).toBe(false);
  });

  it('さいしょの ベース: ふつうに ひらいた時は 未選択（null）。なかま画面から 指定した子だけ ベースに 入る', () => {
    const c = own({ hitoden: 3, ryusei: 2, gurenoh: 1, gotchi: 1, homuri: 1 });
    // ふつうに ひらいた時（requestedBase = null）は いますぐ しんか できる子が いても 未選択
    expect(initialFusionBase(c, null)).toBeNull();
    // なかま画面から 特定の子を 指定して ひらいた時だけ その子をベースにする
    expect(initialFusionBase(c, 'hitoden')).toBe('hitoden');
    expect(initialFusionBase(c, 'ryusei')).toBe('ryusei');
    // 未所持・存在しないID・ベース不可（★4でんせつ・ぬし・あいぼう）は null
    expect(initialFusionBase(c, 'hanago')).toBeNull();
    expect(initialFusionBase(own({ hitoden: 0 }), 'hitoden')).toBeNull();
    expect(initialFusionBase(c, 'unknown-mon')).toBeNull();
    expect(initialFusionBase(c, 'gurenoh')).toBeNull();
    expect(initialFusionBase(c, 'gotchi')).toBeNull();
    expect(initialFusionBase(c, 'homuri')).toBeNull();
  });
});

describe('★3 スーパーレア → ★4 でんせつ（300pt の がったい しんか）', () => {
  const wildOf = (rarity: number, type?: string) => WILD_IDS.find((id) => rarityOf(id) === rarity && (type === undefined || typeOf(id) === type))!;
  const otherType = (type: string) => (type === 'ほのお' ? 'みず' : 'ほのお');
  const star3 = WILD_IDS.filter((id) => rarityOf(id) === 3);

  it('どの ★3 も おなじ ぞくせいの でんせつへ（5ぞくせい ぜんぶに ★3 の 入口が ある）', () => {
    expect(star3.length).toBeGreaterThanOrEqual(5);
    for (const id of star3) {
      expect(isLegendId(evolvesTo(id)!)).toBe(true);
      expect(typeOf(evolvesTo(id)!)).toBe(typeOf(id));
    }
    expect(new Set(star3.map((id) => evolvesTo(id))).size).toBe(LEGEND_IDS.length);
    // あいぼうは でんせつに ならない
    for (const p of Object.values(PARTNERS)) for (const id of p.forms) expect(evolvesTo(id)).toBeNull();
  });

  it('おなじ ぞくせいボーナスは どのレア度でも +10', () => {
    for (const id of WILD_IDS) expect(sameTypeBonus(id)).toBe(SAME_TYPE_BONUS);
    for (const base of star3) {
      const type = typeOf(base);
      for (const r of [1, 2, 3] as const) {
        // ★3 は ぞくせいごとに 1しゅるいの ことも ある → おなじ子（あまり）で たしかめる
        expect(materialPoints(base, r === 3 ? base : wildOf(r, type))).toBe(MATERIAL_POINTS[3][r] + SAME_TYPE_BONUS);
        expect(materialPoints(base, wildOf(r, otherType(type)))).toBe(MATERIAL_POINTS[3][r]);
      }
    }
  });

  it('★1 だけでは とても とおい・★2 と ★3 の「あまり」が いきる', () => {
    const need = (base: string, points: number) => Math.ceil(evoCostOf(base) / points);
    // ぞくせいが ちがう そざい: ★1 は 60ぴき・★2 は 15ひき・★3 は 5ひき
    expect([1, 2, 3].map((r) => need('ryusei', MATERIAL_POINTS[3][r as 1 | 2 | 3]))).toEqual([60, 15, 5]);
    // おなじ ぞくせい: ★1 は 20ぴき・★2 は 10ぴき・★3 は 5ひき（70pt×4=280pt, 5ひきで 350pt）
    expect([1, 2, 3].map((r) => need('ryusei', MATERIAL_POINTS[3][r as 1 | 2 | 3] + SAME_TYPE_BONUS))).toEqual([20, 10, 5]);
    // ★1→★2 は ★1 そざい 3びきで しんか。でんせつは その 20ばい（★1 だけの時）
    expect(need('hitoden', MATERIAL_POINTS[1][1])).toBe(3);
    expect(need('ryusei', MATERIAL_POINTS[3][1]) / need('hitoden', MATERIAL_POINTS[1][1])).toBe(20);
    // 上の ★ほど たくさん 入る（★1 < ★2 < ★3）
    expect(MATERIAL_POINTS[3][1]).toBeLessThan(MATERIAL_POINTS[3][2]);
    expect(MATERIAL_POINTS[3][2]).toBeLessThan(MATERIAL_POINTS[3][3]);
    // 1かいの がったい（そざい 2ひき、0pt から）だけでは 300pt に とどかない
    for (const a of [1, 2, 3] as const)
      for (const b of [1, 2, 3] as const)
        expect(MATERIAL_POINTS[3][a] + MATERIAL_POINTS[3][b] + 2 * SAME_TYPE_BONUS >= evoCostOf('ryusei')).toBe(false);
  });

  it('★3 を 5ひき（60pt×5 = 300pt）で でんせつが 1ぴき ふえる。ベースは へらない', () => {
    const base = star3[0];
    const [m1, m2] = star3.filter((id) => id !== base && typeOf(id) !== typeOf(base));
    const legend = evolvesTo(base)!;
    const before = state({ [base]: 1, [m1]: 2, [m2]: 2 }, { [base]: 180 });
    const p = previewFusion(before.evoPoints, base, [m1, m2]);
    expect(p).toMatchObject({ targetId: legend, before: 180, gain: 120, total: 300, evolutions: 1, after: 0 });
    const after = fuse(before, base, [m1, m2]);
    expect(after.collection[legend]).toMatchObject({ count: 1, seen: true });
    expect(after.collection[base].count).toBe(1);
    expect(after.collection[m1].count).toBe(1);
    expect(after.collection[m2].count).toBe(1);
    expect(after.record).toMatchObject({ targetId: legend, evolutions: 1, targetWasNew: true });
    // もとの状態は 書きかえない
    expect(before.collection[legend]).toBeUndefined();
    expect(total(after.collection)).toBe(total(before.collection) - 2 + 1);
  });

  it('ポイントは ★3 に たまって もちこす（★2 を 15ひきで 300pt、16ひきで 320pt → 20pt もちこし）', () => {
    const base = star3[0];
    const mat = wildOf(2, otherType(typeOf(base)));
    let s: FusionState = state({ [base]: 1, [mat]: 17 });
    for (let i = 1; i <= 7; i++) {
      s = fuse(s, base, [mat, mat]);
      expect(pointsOf(s.evoPoints, base)).toBe(i * 40);
      expect(s.collection[evolvesTo(base)!]).toBeUndefined();
    }
    const done = fuse(s, base, [mat, mat]);
    expect(done.collection[evolvesTo(base)!].count).toBe(1);
    expect(pointsOf(done.evoPoints, base)).toBe(20);
    expect(done.collection[mat].count).toBe(1);
  });

  it('さいごの 1ぴきは ★3 でも ぜったいに へらない（ベース自身も そざいの さいごの 1ぴきも）', () => {
    const base = star3[0];
    const other = star3[1];
    // 1ぴきずつしか いない: そざいに できない
    expect(fusionError(own({ [base]: 1, [other]: 1 }), base, [other])).toBe('not-spare');
    expect(fusionError(own({ [base]: 1 }), base, [base])).toBe('not-spare');
    expect(() => fuse(state({ [base]: 1, [other]: 1 }), base, [other])).toThrow();
    expect(canFuseAny(own({ [base]: 1, [other]: 1 }))).toBe(false);
    // ベースと おなじ子を そざいに: 3びきなら 2ひきまで つかえて 1ぴき のこる
    expect(spareCount(own({ [base]: 3 }), base)).toBe(2);
    const after = fuse(state({ [base]: 3 }, { [base]: 160 }), base, [base, base]);
    expect(after.collection[base].count).toBe(1);
    expect(after.collection[evolvesTo(base)!].count).toBe(1);
    // らんすうで なんど がったいしても、もっている しゅるいは 1ぴきも いなくならない
    const rng = seededRng(404);
    let s: FusionState = state(Object.fromEntries(star3.map((id) => [id, 3])));
    for (let i = 0; i < 60; i++) {
      const b = star3[Math.floor(rng() * star3.length)];
      const mats = bestMaterials(s.collection, s.evoPoints, b);
      if (mats.length === 0) continue;
      s = fuse(s, b, mats);
      for (const id of star3) expect(s.collection[id].count).toBeGreaterThanOrEqual(1);
    }
  });

  it('でんせつは ベースにも そざいにも ならない（ふえても へらない・ポイント 0）', () => {
    const base = star3[0];
    for (const id of LEGEND_IDS) {
      expect(canBeBase(id)).toBe(false);
      expect(evolvesTo(id)).toBeNull();
      expect(materialPoints(base, id)).toBe(0);
      expect(fusionError(own({ [id]: 3, [base]: 3 }), id, [base])).toBe('bad-base');
      expect(materialChoices(own({ [id]: 3, [base]: 1 }), base).some((c) => c.id === id)).toBe(false);
      expect(evolvableBases(own({ [id]: 5 }), {})).toEqual([]);
    }
  });

  it('でんせつは ★3 より つよい（おなじ ロールの値が 上）。でも こたえ＝ダメージは かわらない', () => {
    for (const role of ['atk', 'hp', 'def', 'sp'] as const) {
      const v = ROLE_VALUES[role];
      expect(v[3]).toBeGreaterThan(v[2]);
    }
    for (const id of LEGEND_IDS) {
      const [main, sub] = rolesOf(id);
      expect(main.level).toBe(4);
      expect(sub.level).toBe(3);
      expect(ROLE_VALUES[main.kind][main.level - 1]).toBeGreaterThan(ROLE_VALUES[main.kind][2]);
    }
  });

  it('いろちがいの ★3 から しんかした でんせつは いろちがい。もどすと もとどおり', () => {
    const base = star3[0];
    const [m1, m2] = star3.filter((id) => id !== base);
    const legend = evolvesTo(base)!;
    const start = state({ [base]: 1, [m1]: 2, [m2]: 2 }, { [base]: 180 });
    start.collection[base] = { ...start.collection[base], shiny: true };
    const after = fuse(start, base, [m1, m2]);
    expect(after.collection[legend]).toMatchObject({ count: 1, shiny: true });
    expect(after.record.shinyGained).toBe(true);
    // ベースの いろちがいは そのまま
    expect(after.collection[base].shiny).toBe(true);
    const back = undoFusion(after, after.record);
    expect(back.collection[legend]).toMatchObject({ count: 0, shiny: false });
    expect(back.collection[m1].count).toBe(2);
    expect(back.collection[m2].count).toBe(2);
    expect(pointsOf(back.evoPoints, base)).toBe(180);
  });

  it('ふつうの ★3 からは ふつうの でんせつ。もう いろちがいの でんせつは もどしても いろちがいの まま', () => {
    const base = star3[0];
    const [m1, m2] = star3.filter((id) => id !== base);
    const legend = evolvesTo(base)!;
    const plain = fuse(state({ [base]: 1, [m1]: 2, [m2]: 2 }, { [base]: 180 }), base, [m1, m2]);
    expect(plain.collection[legend].shiny).toBe(false);
    expect(plain.record.shinyGained).toBeUndefined();
    // すでに いろちがいの でんせつを もっている: しるしは つかない → もどしても きえない
    const start = state({ [base]: 1, [m1]: 2, [m2]: 2, [legend]: 1 }, { [base]: 180 });
    start.collection[base] = { ...start.collection[base], shiny: true };
    start.collection[legend] = { ...start.collection[legend], shiny: true };
    const again = fuse(start, base, [m1, m2]);
    expect(again.collection[legend]).toMatchObject({ count: 2, shiny: true });
    expect(again.record).toMatchObject({ targetWasNew: false });
    expect(again.record.shinyGained).toBeUndefined();
    expect(undoFusion(again, again.record).collection[legend]).toMatchObject({ count: 1, shiny: true });
  });
});
