import { describe, expect, it } from 'vitest';
import { EVOLVES_TO, evolvesTo, MONS, rarityOf, WILD_IDS } from '../data/monsters';
import {
  bestMaterials,
  canBeBase,
  canFuseAny,
  evolvableBases,
  EVO_NEED,
  fuse,
  fusionError,
  materialChoices,
  materialPoints,
  MATERIAL_POINTS,
  MAX_MATERIALS,
  pointsOf,
  previewFusion,
  SAME_TYPE_BONUS,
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
  it('★1 は ★2 へ、★2 は ★3 へ。★3 と ぬしは ベースに できない', () => {
    for (const id of WILD_IDS) {
      const to = evolvesTo(id);
      if (rarityOf(id) === 3) {
        expect(to).toBeNull();
        expect(canBeBase(id)).toBe(false);
      } else {
        expect(to).not.toBeNull();
        expect(rarityOf(to!)).toBe(rarityOf(id) + 1);
        expect(MONS[to!].kind).toBe('wild');
        expect(canBeBase(id)).toBe(true);
      }
    }
    expect(canBeBase('gotchi')).toBe(false);
    expect(canBeBase('homuri')).toBe(false);
    expect(canBeBase('nazo')).toBe(false);
    // ★2 の 4ひき・★3 の 3びき ぜんぶに しんかで あえる
    const targets = new Set(Object.values(EVOLVES_TO));
    for (const id of WILD_IDS.filter((x) => rarityOf(x) >= 2)) expect(targets.has(id)).toBe(true);
  });
});

describe('がったい しんか: ポイント', () => {
  it('100pt で しんか。そざいは 2ひきまで', () => {
    expect(EVO_NEED).toBe(100);
    expect(MAX_MATERIALS).toBe(2);
    expect(SAME_TYPE_BONUS).toBe(10);
  });

  it('ベース★1: そざい ★1 = 50pt / ★2・★3 = 100pt。ベース★2: ★1 = 15pt / ★2 = 50pt / ★3 = 100pt', () => {
    expect(MATERIAL_POINTS).toEqual({ 1: { 1: 50, 2: 100, 3: 100 }, 2: { 1: 15, 2: 50, 3: 100 } });
    // ヒトデン（みず★1）に: テブクロン（やみ★1）50 / ゴカクン（やみ★2）100 / ミカヅキン（やみ★3）100
    expect(materialPoints('hitoden', 'tebukuron')).toBe(50);
    expect(materialPoints('hitoden', 'gokakun')).toBe(100);
    expect(materialPoints('hitoden', 'mikazukin')).toBe(100);
    // コイノボン（みず★2）に: テブクロン 15 / ゴカクン 50 / ミカヅキン 100
    expect(materialPoints('koinobon', 'tebukuron')).toBe(15);
    expect(materialPoints('koinobon', 'gokakun')).toBe(50);
    expect(materialPoints('koinobon', 'mikazukin')).toBe(100);
    // ★3 は ベースに ならない
    expect(materialPoints('ryusei', 'hitoden')).toBe(0);
  });

  it('ベースと おなじ ぞくせいの そざいは +10pt（おなじ子も おなじ ぞくせい）', () => {
    expect(materialPoints('hitoden', 'hitoden')).toBe(60);
    expect(materialPoints('hitoden', 'koinobon')).toBe(110);
    expect(materialPoints('koinobon', 'hitoden')).toBe(25);
    expect(materialPoints('koinobon', 'koinobon')).toBe(60);
    expect(materialPoints('tebukuron', 'mikazukin')).toBe(110);
    expect(materialPoints('hanago', 'hitoden')).toBe(50);
  });

  it('★1 だけを あつめても ★3 には なりにくい（★1 そざいで 7ひき・おなじ ぞくせいでも 4ひき）', () => {
    const need = (pt: number) => Math.ceil(EVO_NEED / pt);
    expect(need(materialPoints('koinobon', 'tebukuron'))).toBe(7);
    expect(need(materialPoints('koinobon', 'hitoden'))).toBe(4);
    // ★2 そざいなら 2ひき、★1 → ★2 は ★1 そざい 2ひき
    expect(need(materialPoints('koinobon', 'gokakun'))).toBe(2);
    expect(need(materialPoints('hitoden', 'tebukuron'))).toBe(2);
    // 1かいの がったい（そざい 2ひき）では、★1 そざいだけで ★3 には ぜったい とどかない
    for (const a of WILD_IDS.filter((x) => rarityOf(x) === 1)) {
      for (const b of WILD_IDS.filter((x) => rarityOf(x) === 1)) {
        for (const base of WILD_IDS.filter((x) => rarityOf(x) === 2)) {
          expect(previewFusion({}, base, [a, b]).evolutions).toBe(0);
        }
      }
    }
  });

  it('みこみ（ゲージ）: いま ○○ / 100 pt。こえた ぶんは つぎに もちこす', () => {
    expect(previewFusion({}, 'hitoden', ['tebukuron'])).toEqual({ targetId: 'koinobon', before: 0, gains: [50], gain: 50, total: 50, evolutions: 0, after: 50 });
    expect(previewFusion({ hitoden: 50 }, 'hitoden', ['tebukuron'])).toMatchObject({ before: 50, total: 100, evolutions: 1, after: 0 });
    expect(previewFusion({ hitoden: 40 }, 'hitoden', ['hitoden', 'hitoden'])).toMatchObject({ gains: [60, 60], total: 160, evolutions: 1, after: 60 });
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
      pointsAfter: 20,
      evolutions: 1,
      targetWasNew: true,
    });
    // おなじ ぞくせい ボーナスで こえた 20pt は つぎに もちこし
    expect(after.evoPoints).toEqual({ hitoden: 20 });
    // もとの データは 書きかえない
    expect(before.collection.hitoden.count).toBe(3);
    expect(before.evoPoints).toEqual({});
  });

  it('できない がったいは ことわる（ベースが いない・しんか先が ない・そざいなし・3びき以上）', () => {
    const c = own({ hitoden: 3, ryusei: 2, tebukuron: 4 });
    expect(fusionError(c, 'hanago', ['hitoden'])).toBe('no-base');
    expect(fusionError(c, 'ryusei', ['hitoden'])).toBe('bad-base');
    expect(fusionError({ ...c, gotchi: { count: 1, kizuna: 0, shiny: false } }, 'gotchi', ['hitoden'])).toBe('bad-base');
    expect(fusionError(c, 'hitoden', [])).toBe('no-material');
    expect(fusionError(c, 'hitoden', ['tebukuron', 'tebukuron', 'tebukuron'])).toBe('too-many');
    expect(fusionError(c, 'hitoden', ['gotchi'])).toBe('not-spare');
    expect(fusionError(c, 'hitoden', ['nazo'])).toBe('not-spare');
    for (const bad of [['hanago', ['hitoden']], ['ryusei', ['hitoden']], ['hitoden', []]] as const) {
      expect(() => fuse({ collection: c, evoPoints: {} }, bad[0], bad[1])).toThrow();
    }
  });

  it('なんかい がったいしても、もっていた子は 1ぴきも いなくならない（ランダム 3000回）', () => {
    const rng = seededRng(20261212);
    const pick = <T>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
    for (let round = 0; round < 60; round++) {
      let s: FusionState = { collection: own(Object.fromEntries(WILD_IDS.map((id) => [id, Math.floor(rng() * 5)]))), evoPoints: {} };
      const ownedAtStart = WILD_IDS.filter((id) => s.collection[id].count > 0);
      for (let step = 0; step < 50; step++) {
        const base = pick(WILD_IDS);
        const materials = Array.from({ length: 1 + Math.floor(rng() * 2) }, () => pick(WILD_IDS));
        const before = s;
        if (fusionError(s.collection, base, materials) !== null) {
          expect(() => fuse(s, base, materials)).toThrow();
          continue;
        }
        const next = fuse(s, base, materials);
        // どの子も さいごの 1ぴきは のこる
        for (const id of WILD_IDS) {
          if (before.collection[id].count > 0) expect(next.collection[id].count, `${id} step=${step}`).toBeGreaterThanOrEqual(1);
          expect(next.collection[id].count).toBeGreaterThanOrEqual(0);
        }
        // ベースは へらない（ベースを そざいにも した時だけ、あまりが へる）
        expect(next.collection[base].count).toBe(before.collection[base].count - materials.filter((m) => m === base).length + (next.record.targetId === base ? next.record.evolutions : 0));
        // そざいの ぶんだけ へって、しんかした ぶんだけ ふえる
        expect(total(next.collection)).toBe(total(before.collection) - materials.length + next.record.evolutions);
        // ポイントは 0〜99 に おさまり、むだに ならない（入った ぶん ＝ しんか×100 ＋ のこり − まえ）
        const p = previewFusion(before.evoPoints, base, materials);
        expect(next.evoPoints[base]).toBe(p.after);
        expect(next.evoPoints[base]).toBeGreaterThanOrEqual(0);
        expect(next.evoPoints[base]).toBeLessThan(EVO_NEED);
        expect(next.record.evolutions * EVO_NEED + next.evoPoints[base]).toBe(pointsOf(before.evoPoints, base) + p.gain);
        s = { collection: next.collection, evoPoints: next.evoPoints };
      }
      for (const id of ownedAtStart) expect(s.collection[id].count).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('がったい しんか: むだに ならない・もどせる', () => {
  it('100pt に とどかなくても ポイントが ベースに たまる（しっぱいなし）。つぎの がったいで しんか', () => {
    const a = fuse(state({ hitoden: 1, tebukuron: 3 }), 'hitoden', ['tebukuron']);
    expect(a.record).toMatchObject({ evolutions: 0, pointsBefore: 0, pointsAfter: 50, targetWasNew: false });
    expect(a.evoPoints.hitoden).toBe(50);
    expect(a.collection.koinobon).toBeUndefined();
    expect(a.collection.tebukuron.count).toBe(2);
    const b = fuse(a, 'hitoden', ['tebukuron']);
    expect(b.record).toMatchObject({ evolutions: 1, pointsBefore: 50, pointsAfter: 0, targetWasNew: true });
    expect(b.collection).toMatchObject({ hitoden: { count: 1 }, tebukuron: { count: 1 }, koinobon: { count: 1 } });
  });

  it('★2 → ★3: ★2 そざい 2ひきで しんか。もう いる子なら 数が ふえる', () => {
    const a = fuse(state({ koinobon: 1, gokakun: 3, ryusei: 1 }), 'koinobon', ['gokakun', 'gokakun']);
    expect(a.record).toMatchObject({ targetId: 'ryusei', evolutions: 1, targetWasNew: false });
    expect(a.collection.ryusei.count).toBe(2);
    expect(a.collection.gokakun.count).toBe(1);
    expect(a.collection.koinobon.count).toBe(1);
  });

  it('ポイントは ベースごとに べつべつ', () => {
    const a = fuse(state({ hitoden: 1, hanago: 1, tebukuron: 3 }), 'hitoden', ['tebukuron']);
    const b = fuse(a, 'hanago', ['tebukuron']);
    expect(b.evoPoints).toEqual({ hitoden: 50, hanago: 50 });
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
      { id: 'hitoden', spare: 2, points: 60, sameType: true },
      { id: 'tebukuron', spare: 1, points: 50, sameType: false },
    ]);
    const chosen = materialChoices(c, 'hitoden', ['hitoden', 'tebukuron']);
    expect(chosen.find((x) => x.id === 'hitoden')!.spare).toBe(1);
    expect(chosen.find((x) => x.id === 'tebukuron')!.spare).toBe(0);
  });

  it('おすすめ: 100pt に とどく中で ★が ひくい そざいから つかう（★3 を むだに しない）', () => {
    // ★1 2ひきで とどくなら ★2 は つかわない
    expect(bestMaterials(own({ hitoden: 1, tebukuron: 3, gokakun: 2 }), {}, 'hitoden').sort()).toEqual(['tebukuron', 'tebukuron']);
    // あと 50pt なら ★1 を 1ぴきだけ
    expect(bestMaterials(own({ hitoden: 1, tebukuron: 3 }), { hitoden: 50 }, 'hitoden')).toEqual(['tebukuron']);
    // とどかない時は いちばん ポイントが 入る 組み合わせ
    expect(bestMaterials(own({ koinobon: 1, tebukuron: 3 }), {}, 'koinobon')).toEqual(['tebukuron', 'tebukuron']);
    // ★2 → ★3 も、★3 1ぴきより ★2 2ひきを さきに つかう
    expect(bestMaterials(own({ koinobon: 1, gokakun: 3, mikazukin: 2 }), {}, 'koinobon')).toEqual(['gokakun', 'gokakun']);
    // そざいが ない・ベースに できない
    expect(bestMaterials(own({ hitoden: 1 }), {}, 'hitoden')).toEqual([]);
    expect(bestMaterials(own({ ryusei: 3 }), {}, 'ryusei')).toEqual([]);
    expect(bestMaterials(own({ tebukuron: 3 }), {}, 'hitoden')).toEqual([]);
    // おすすめは いつも できる がったい
    const c = own({ hitoden: 2, hanago: 2, koinobon: 2, ryusei: 2 });
    for (const base of WILD_IDS) {
      const best = bestMaterials(c, {}, base);
      if (best.length > 0) expect(fusionError(c, base, best)).toBeNull();
    }
  });

  it('おしらせ: いますぐ しんか できる ベース', () => {
    expect(evolvableBases(own({ hitoden: 3 }), {})).toEqual(['hitoden']);
    expect(evolvableBases(own({ hitoden: 2 }), {})).toEqual([]);
    expect(evolvableBases(own({ hitoden: 2 }), { hitoden: 40 })).toEqual(['hitoden']);
    expect(evolvableBases(own({ hitoden: 1, hanago: 1 }), { hitoden: 90 })).toEqual([]);
    // ★1 の あまりだけでは ★2 → ★3 は まだ（ポイントは ためられる）
    const c = own({ koinobon: 1, tebukuron: 2 });
    expect(evolvableBases(c, {})).toEqual([]);
    expect(canFuseAny(c)).toBe(true);
    expect(canFuseAny(own({ ryusei: 3 }))).toBe(false);
    expect(canFuseAny({})).toBe(false);
  });
});
