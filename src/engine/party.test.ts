import { describe, expect, it } from 'vitest';
import { MONS, RARITY_LABEL, rarityOf, skillsOf, skillShort, skillText, WILD_IDS, ZUKAN_TOTAL, type Rarity, type SkillKind } from '../data/monsters';
import { answer, createBattle, currentQuestion, feverLength, FEVER_LENGTH, type BattleState, type HitEvent, type MissEvent } from './battle';
import type { Collection } from './gacha';
import { initialMastery } from './mastery';
import {
  allyMove,
  assistSlot,
  CHEERS,
  enemyPool,
  ENEMY_WEIGHT,
  hasRoom,
  isInParty,
  joinParty,
  leaveParty,
  NO_PERKS,
  normalizeParty,
  PARTY_SIZE,
  partyPerks,
  pickEnemies,
  recommendParty,
  skillOwners,
  skillPower,
  swapIn,
  type PartyPerks,
} from './party';
import { seededRng } from './rng';
import { buildAdventure, buildBoss } from './session';
import { MULTIPLIERS, type MasteryMap } from './types';

const own = (...ids: string[]): Collection => Object.fromEntries(ids.map((id) => [id, { count: 1, kizuna: 0, shiny: false }]));
const byRarity = (r: Rarity) => WILD_IDS.filter((id) => rarityOf(id) === r);

function masteryAt(level: 0 | 1 | 2): MasteryMap {
  const m = initialMastery();
  for (const b of MULTIPLIERS) m[b] = { level, levelSession: 1, seen: 1, correct: 1, wrong: 0 };
  return m;
}

describe('レア度（★が高いほど 強い）', () => {
  it('やせい12ひき: ★1 が5・★2 が4・★3 が3、ずかんは あいぼう＋ぬしで 14', () => {
    expect(WILD_IDS).toHaveLength(12);
    expect(new Set(WILD_IDS).size).toBe(12);
    expect(byRarity(1)).toHaveLength(5);
    expect(byRarity(2)).toHaveLength(4);
    expect(byRarity(3)).toHaveLength(3);
    expect(ZUKAN_TOTAL).toBe(14);
    expect(RARITY_LABEL).toEqual({ 1: 'ノーマル', 2: 'レア', 3: 'スーパーレア' });
  });

  it('全員に なまえ・せつめい・とくいわざが ある', () => {
    for (const id of WILD_IDS) {
      const def = MONS[id];
      expect(def, id).toBeDefined();
      expect(def.name.length).toBeGreaterThan(0);
      expect(skillsOf(id).length).toBeGreaterThanOrEqual(1);
      for (const s of skillsOf(id)) {
        expect(skillText(s).length).toBeGreaterThan(0);
        expect(skillShort(s).length).toBeGreaterThan(0);
      }
    }
  });

  it('メインの とくいわざの強さ ＝ ★の数（★1: 1 / ★2: 2 / ★3: 3）', () => {
    for (const id of WILD_IDS) expect(skillsOf(id)[0].level, id).toBe(rarityOf(id));
  });

  it('★3 だけが 2つめの わざを もつ（複合効果）', () => {
    for (const id of WILD_IDS) {
      const skills = skillsOf(id);
      expect(skills.length, id).toBe(rarityOf(id) === 3 ? 2 : 1);
      // 同じ わざを 2つ もたない
      expect(new Set(skills.map((s) => s.kind)).size).toBe(skills.length);
    }
  });

  it('つよさ（わざレベルの合計）は ★1=1 < ★2=2 < ★3=4。上の★は かならず 下の★より強い', () => {
    for (const id of byRarity(1)) expect(skillPower(id)).toBe(1);
    for (const id of byRarity(2)) expect(skillPower(id)).toBe(2);
    for (const id of byRarity(3)) expect(skillPower(id)).toBe(4);
    const max = (r: Rarity) => Math.max(...byRarity(r).map((id) => skillPower(id)));
    const min = (r: Rarity) => Math.min(...byRarity(r).map((id) => skillPower(id)));
    expect(min(2)).toBeGreaterThan(max(1));
    expect(min(3)).toBeGreaterThan(max(2));
  });

  it('どの わざ（メダル・まもり・フィーバー）にも ★1・★2・★3 の つかい手が いる（集める理由）', () => {
    for (const kind of ['medal', 'guard', 'fever'] as SkillKind[]) {
      for (const r of [1, 2, 3] as Rarity[]) {
        const users = byRarity(r).filter((id) => skillsOf(id)[0].kind === kind);
        expect(users.length, `${kind} ★${r}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('知らない id は ★1・わざなし', () => {
    expect(rarityOf('nobody')).toBe(1);
    expect(skillsOf('nobody')).toEqual([]);
  });
});

describe('なかま（パーティ）', () => {
  const POOL = ['a', 'b', 'c', 'd'];

  it('なかまは 2体まで（あいぼうは べつ）', () => {
    expect(PARTY_SIZE).toBe(2);
    expect(hasRoom([])).toBe(true);
    expect(hasRoom(['a'])).toBe(true);
    expect(hasRoom(['a', 'b'])).toBe(false);
  });

  it('くわえる: あいていれば 後ろに ならぶ。いる子・まんいんの時は そのまま', () => {
    expect(joinParty([], 'a')).toEqual(['a']);
    expect(joinParty(['a'], 'b')).toEqual(['a', 'b']);
    expect(joinParty(['a'], 'a')).toEqual(['a']);
    expect(joinParty(['a', 'b'], 'c')).toEqual(['a', 'b']);
    expect(isInParty(['a', 'b'], 'b')).toBe(true);
    expect(isInParty(['a', 'b'], 'c')).toBe(false);
  });

  it('こうたい: えらんだ わくの子と 入れかわる', () => {
    expect(swapIn(['a', 'b'], 0, 'c')).toEqual(['c', 'b']);
    expect(swapIn(['a', 'b'], 1, 'c')).toEqual(['a', 'c']);
    // もう いる子なら 場所を 入れかえるだけ（2体に ふえない）
    expect(swapIn(['a', 'b'], 1, 'a')).toEqual(['b', 'a']);
    expect(swapIn(['a', 'b'], 0, 'a')).toEqual(['a', 'b']);
    // あいている わくなら くわわる
    expect(swapIn(['a'], 1, 'c')).toEqual(['a', 'c']);
    expect(swapIn([], 1, 'c')).toEqual(['c']);
    expect(swapIn(['a'], 1, 'a')).toEqual(['a']);
    // わくの外は なにもしない
    expect(swapIn(['a', 'b'], 2, 'c')).toEqual(['a', 'b']);
    expect(swapIn(['a', 'b'], -1, 'c')).toEqual(['a', 'b']);
  });

  it('おやすみ: ぬけると 後ろの子が つめる', () => {
    expect(leaveParty(['a', 'b'], 'a')).toEqual(['b']);
    expect(leaveParty(['a', 'b'], 'x')).toEqual(['a', 'b']);
  });

  it('もとの配列を 書きかえない', () => {
    const p = ['a', 'b'];
    joinParty(p, 'c');
    swapIn(p, 0, 'c');
    swapIn(p, 1, 'a');
    leaveParty(p, 'a');
    expect(p).toEqual(['a', 'b']);
  });

  it('セーブの読みこみ: もっていない子・知らない id・重複・3体目は 外す', () => {
    const c = own('a', 'b', 'c');
    expect(normalizeParty(['a', 'b'], c, POOL)).toEqual(['a', 'b']);
    expect(normalizeParty(['d', 'a'], c, POOL)).toEqual(['a']); // d は もっていない
    expect(normalizeParty(['zzz', 'a', 'a', 'b', 'c'], c, POOL)).toEqual(['a', 'b']);
    expect(normalizeParty([1, null, 'b'], c, POOL)).toEqual(['b']);
    expect(normalizeParty(undefined, c, POOL)).toEqual([]);
    expect(normalizeParty('a', c, POOL)).toEqual([]);
    expect(normalizeParty(['a'], { a: { count: 0, kizuna: 0, shiny: false } }, POOL)).toEqual([]);
  });

  it('とくいわざは たし算（★が高い子を ならべるほど 強い）', () => {
    expect(partyPerks([])).toEqual(NO_PERKS);
    expect(partyPerks(['hanago', 'tebukuron'])).toEqual({ medalBonus: 1, guards: 1, feverBonus: 0 });
    expect(partyPerks(['hanago', 'tentogo'])).toEqual({ medalBonus: 2, guards: 0, feverBonus: 0 });
    expect(partyPerks(['sakukon', 'gokakun'])).toEqual({ medalBonus: 2, guards: 2, feverBonus: 0 });
    expect(partyPerks(['ryusei', 'mikazukin'])).toEqual({ medalBonus: 4, guards: 3, feverBonus: 1 });
    expect(partyPerks(['nijipega', 'koinobon'])).toEqual({ medalBonus: 0, guards: 1, feverBonus: 5 });
    // 3体目は 数えない
    expect(partyPerks(['hanago', 'tebukuron', 'ryusei'])).toEqual({ medalBonus: 1, guards: 1, feverBonus: 0 });
    // NO_PERKS を 書きかえない
    expect(NO_PERKS).toEqual({ medalBonus: 0, guards: 0, feverBonus: 0 });
  });

  it('同じ わざなら ★が高い なかまのほうが 効果が大きい', () => {
    const total = (id: string) => {
      const p = partyPerks([id]);
      return p.medalBonus + p.guards + p.feverBonus;
    };
    for (const low of byRarity(1)) for (const mid of byRarity(2)) expect(total(mid)).toBeGreaterThan(total(low));
    for (const mid of byRarity(2)) for (const high of byRarity(3)) expect(total(high)).toBeGreaterThan(total(mid));
  });

  it('わざの もちぬしは 強い順', () => {
    expect(skillOwners(['mikazukin', 'ryusei'], 'medal')).toEqual(['ryusei', 'mikazukin']);
    expect(skillOwners(['hanago', 'tebukuron'], 'guard')).toEqual(['tebukuron']);
    expect(skillOwners(['hanago', 'tebukuron'], 'fever')).toEqual([]);
  });
});

describe('おすすめ編成', () => {
  it('だれも いなければ 空、1体なら その子だけ', () => {
    expect(recommendParty({}, WILD_IDS)).toEqual([]);
    expect(recommendParty(own('chikutan'), WILD_IDS)).toEqual(['chikutan']);
  });

  it('★が高い子から えらぶ', () => {
    expect(recommendParty(own(...WILD_IDS), WILD_IDS).every((id) => rarityOf(id) === 3)).toBe(true);
    expect(recommendParty(own('hitoden', 'hanago', 'gokakun'), WILD_IDS)[0]).toBe('gokakun');
    const mixed = recommendParty(own('hitoden', 'sakukon', 'mikazukin'), WILD_IDS);
    expect(mixed).toEqual(['mikazukin', 'sakukon']);
  });

  it('同じ★なら 1体目と ちがう わざの子を えらぶ', () => {
    // ヒトデン（フィーバー）・チクタン（フィーバー）・テントゴ（メダル）
    expect(recommendParty(own('hitoden', 'chikutan', 'tentogo'), WILD_IDS)).toEqual(['hitoden', 'tentogo']);
    // ちがう わざの子が いなければ そのまま 上から
    expect(recommendParty(own('hitoden', 'chikutan'), WILD_IDS)).toEqual(['hitoden', 'chikutan']);
  });

  it('同じ★なら キズナが高い子が 先', () => {
    const c = own('hitoden', 'tebukuron', 'hanago');
    c.hanago.kizuna = 3;
    expect(recommendParty(c, WILD_IDS)[0]).toBe('hanago');
  });

  it('おすすめは かならず もっている子・2体まで・かぶりなし', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seededRng(seed);
      const mine: string[] = WILD_IDS.filter(() => rng() < 0.5);
      const party = recommendParty(own(...mine), WILD_IDS);
      expect(party).toHaveLength(Math.min(PARTY_SIZE, mine.length));
      expect(new Set(party).size).toBe(party.length);
      expect(party.every((id) => mine.includes(id))).toBe(true);
      // えらばれなかった子に、えらばれた子より ★が高い子は いない
      const lowest = Math.min(...party.map((id) => rarityOf(id)));
      for (const id of mine) if (!party.includes(id)) expect(rarityOf(id)).toBeLessThanOrEqual(lowest);
    }
  });
});

describe('てきの抽選（パーティの子は てきに ならない）', () => {
  it('enemyPool は パーティの子を のぞく', () => {
    expect(enemyPool(['a', 'b', 'c'], ['b'])).toEqual(['a', 'c']);
    expect(enemyPool(['a', 'b', 'c'], [])).toEqual(['a', 'b', 'c']);
  });

  it('どんな乱数でも、3びき・かぶりなし・パーティの子は 出ない', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rng = seededRng(seed);
      const party = recommendParty(own(...WILD_IDS.filter(() => rng() < 0.6)), WILD_IDS);
      const enemies = pickEnemies(rng, WILD_IDS, party, 3);
      expect(enemies).toHaveLength(3);
      expect(new Set(enemies).size).toBe(3);
      for (const id of enemies) {
        expect(party).not.toContain(id);
        expect(WILD_IDS).toContain(id);
      }
    }
  });

  it('てきが たりない時は いるだけ', () => {
    expect(pickEnemies(seededRng(1), ['a', 'b', 'c'], ['a', 'b'], 3, () => 1)).toEqual(['c']);
    expect(pickEnemies(seededRng(1), ['a', 'b'], ['a', 'b'], 3, () => 1)).toEqual([]);
  });

  it('★が高い子ほど やせいでは めずらしい', () => {
    expect(ENEMY_WEIGHT[1]).toBeGreaterThan(ENEMY_WEIGHT[2]);
    expect(ENEMY_WEIGHT[2]).toBeGreaterThan(ENEMY_WEIGHT[3]);
    const seen: Record<Rarity, number> = { 1: 0, 2: 0, 3: 0 };
    const rng = seededRng(77);
    for (let i = 0; i < 3000; i++) seen[rarityOf(pickEnemies(rng, WILD_IDS, [], 1)[0])]++;
    // 1ぴきあたりの 出やすさで くらべる
    expect(seen[1] / 5).toBeGreaterThan(seen[2] / 4);
    expect(seen[2] / 4).toBeGreaterThan(seen[3] / 3);
    expect(seen[3]).toBeGreaterThan(0);
  });
});

describe('無音の連携（コンボ連動）', () => {
  it('コンボ1〜2: 小ジャンプ / 3〜4: 1体追撃 / 5以上・フィーバー: 全員集合', () => {
    expect(allyMove({ combo: 1, fever: false, retry: false })).toBe('hop');
    expect(allyMove({ combo: 2, fever: false, retry: false })).toBe('hop');
    expect(allyMove({ combo: 3, fever: false, retry: false })).toBe('assist');
    expect(allyMove({ combo: 4, fever: false, retry: false })).toBe('assist');
    expect(allyMove({ combo: 5, fever: false, retry: false })).toBe('allin');
    expect(allyMove({ combo: 12, fever: false, retry: false })).toBe('allin');
    expect(allyMove({ combo: 1, fever: true, retry: false })).toBe('allin');
  });

  it('やり直しの正解は 小ジャンプだけ（ごほうび演出を 強くしない）', () => {
    expect(allyMove({ combo: 0, fever: false, retry: true })).toBe('hop');
    expect(allyMove({ combo: 7, fever: true, retry: true })).toBe('hop');
  });

  it('追撃は 2体が かわりばんこ', () => {
    expect(assistSlot(3, 2)).toBe(1);
    expect(assistSlot(4, 2)).toBe(0);
    expect(assistSlot(3, 1)).toBe(0);
    expect(assistSlot(4, 1)).toBe(0);
    for (let c = 0; c < 20; c++) {
      expect(assistSlot(c, 2)).toBeGreaterThanOrEqual(0);
      expect(assistSlot(c, 2)).toBeLessThan(2);
    }
  });

  it('おうえんの ことばは 答えを 言わない（数字なし）', () => {
    expect(CHEERS.length).toBeGreaterThanOrEqual(3);
    for (const c of CHEERS) expect(c).not.toMatch(/[0-9０-９]/);
  });
});

describe('なかまが いても 学習の芯は 変わらない', () => {
  const STRONG: PartyPerks = { medalBonus: 4, guards: 3, feverBonus: 5 };
  const plan = (seed: number) => buildAdventure(masteryAt(1), seededRng(seed));

  /** きまった「まちがえ方」で 最後まで あそぶ（wrongAt の問題だけ 1回 まちがえる）。 */
  function play(start: BattleState, wrongAt: (n: number) => boolean) {
    let s = start;
    const hits: HitEvent[] = [];
    const misses: MissEvent[] = [];
    let n = 0;
    while (!s.finished) {
      if (wrongAt(n)) {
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

  it('ダメージ・HP・おぼえ度の記録は、なかまが だれでも まったく同じ', () => {
    const patterns: ((n: number) => boolean)[] = [() => false, (n) => n % 3 === 1, (n) => n === 0 || n === 7, () => true];
    for (let seed = 1; seed <= 25; seed++) {
      for (const wrongAt of patterns) {
        for (const mode of ['adventure', 'boss'] as const) {
          const enemies = mode === 'boss' ? buildBoss(seededRng(seed)) : plan(seed);
          const solo = play(createBattle(mode, enemies), wrongAt);
          const team = play(createBattle(mode, enemies, STRONG), wrongAt);
          expect(team.hits.map((e) => e.damage)).toEqual(solo.hits.map((e) => e.damage));
          expect(team.hits.map((e) => e.hpAfter)).toEqual(solo.hits.map((e) => e.hpAfter));
          expect(team.hits.map((e) => e.enemyDefeated)).toEqual(solo.hits.map((e) => e.enemyDefeated));
          expect(team.hits.map((e) => e.retry)).toEqual(solo.hits.map((e) => e.retry));
          expect(team.state.results).toEqual(solo.state.results);
          expect(team.state.enemies).toEqual(solo.state.enemies);
          // ダメージは いつも 答えの数 1つだけ
          expect(team.hits.every((e, i) => e.damage === solo.hits[i].damage && e.damage % 5 === 0)).toBe(true);
        }
      }
    }
  });

  it('なかまなし（むかしの よび方）は これまでと まったく同じ', () => {
    const a = play(createBattle('adventure', plan(3)), (n) => n === 4);
    const b = play(createBattle('adventure', plan(3), NO_PERKS), (n) => n === 4);
    expect(b.hits).toEqual(a.hits);
    expect(b.state).toEqual(a.state);
    expect(a.state.allyMedals).toBe(0);
    expect(a.state.guardsUsed).toBe(0);
    expect(a.hits.every((e) => e.allyMedals === 0 && e.guarded === false)).toBe(true);
  });

  it('メダルあつめ: モヤを はらした時だけ おまけ（★3 は +3）', () => {
    for (const bonus of [1, 2, 3]) {
      const solo = play(createBattle('adventure', plan(5)), () => false);
      const team = play(createBattle('adventure', plan(5), { ...NO_PERKS, medalBonus: bonus }), () => false);
      expect(team.state.medalsEarned).toBe(solo.state.medalsEarned + bonus * 3);
      expect(team.state.allyMedals).toBe(bonus * 3);
      team.hits.forEach((e, i) => {
        expect(e.allyMedals).toBe(e.enemyDefeated ? bonus : 0);
        expect(e.medals).toBe(solo.hits[i].medals + e.allyMedals);
      });
    }
    const boss = play(createBattle('boss', buildBoss(seededRng(2)), { ...NO_PERKS, medalBonus: 3 }), () => false);
    expect(boss.state.allyMedals).toBe(3);
  });

  it('やり直しの正解は なかまが いても メダル0（モヤを はらした時の おまけは べつ）', () => {
    const s = createBattle('adventure', plan(9), STRONG);
    const missed = answer(s, -1).state;
    const { event } = answer(missed, currentQuestion(missed).answer);
    expect((event as HitEvent).retry).toBe(true);
    expect((event as HitEvent).medals).toBe(0);
    expect((event as HitEvent).allyMedals).toBe(0);
  });

  it('コンボまもり: まちがえても コンボが きえない。でも その問題は「最初の1回ではない」・メダル0', () => {
    let s = createBattle('adventure', plan(4), { ...NO_PERKS, guards: 1 });
    expect(s.guardsLeft).toBe(1);
    s = answer(s, currentQuestion(s).answer).state;
    s = answer(s, currentQuestion(s).answer).state;
    expect(s.combo).toBe(2);
    const q = currentQuestion(s);

    const miss = answer(s, -1);
    expect(miss.event).toMatchObject({ type: 'miss', guarded: true, combo: 2, correctAnswer: q.answer });
    expect(miss.state.combo).toBe(2);
    expect(miss.state.guardsLeft).toBe(0);
    expect(miss.state.guardsUsed).toBe(1);
    expect(currentQuestion(miss.state)).toBe(q);

    // 同じ問題で もう一度 まちがえても、コンボは のこったまま（まもりは ふえも へりもしない）
    const again = answer(miss.state, -2);
    expect(again.state.combo).toBe(2);
    expect(again.state.guardsLeft).toBe(0);
    expect(again.state.guardsUsed).toBe(1);
    expect((again.event as MissEvent).guarded).toBeUndefined();

    const retry = answer(again.state, q.answer);
    const hit = retry.event as HitEvent;
    expect(hit).toMatchObject({ retry: true, guarded: true, medals: 0, damage: q.answer, combo: 2 });
    expect(retry.state.combo).toBe(2); // ふえない
    expect(retry.state.results[2]).toEqual({ b: q.b, firstTryCorrect: false, usedHint: false });

    // 次の正解で コンボが つづく
    const next = answer(retry.state, currentQuestion(retry.state).answer);
    expect(next.state.combo).toBe(3);

    // まもりを つかいきった後は いつもどおり 0 にもどる
    const lost = answer(next.state, -1);
    expect(lost.state.combo).toBe(0);
    expect((lost.event as MissEvent).guarded).toBeUndefined();
  });

  it('コンボまもりは、まもるコンボが ない時には つかわない', () => {
    const s = createBattle('adventure', plan(4), { ...NO_PERKS, guards: 2 });
    const miss = answer(s, -1);
    expect(miss.state.guardsLeft).toBe(2);
    expect(miss.state.guardsUsed).toBe(0);
    expect(miss.event).toEqual({ type: 'miss', chosen: -1, correctAnswer: currentQuestion(s).answer });
  });

  it('★が高い まもりほど たくさん まもれる（1回 / 2回 / 3回）', () => {
    for (const guards of [1, 2, 3]) {
      // 2問目から 毎回 1回ずつ まちがえる
      const { state } = play(createBattle('adventure', plan(6), { ...NO_PERKS, guards }), (n) => n >= 1 && n <= 4);
      expect(state.guardsUsed).toBe(Math.min(guards, 4));
    }
  });

  it('フィーバーのばし: ★1 +1問 / ★2 +2問 / ★3 +3問', () => {
    expect(feverLength({ perks: NO_PERKS })).toBe(FEVER_LENGTH);
    for (const bonus of [1, 2, 3]) expect(feverLength({ perks: { ...NO_PERKS, feverBonus: bonus } })).toBe(FEVER_LENGTH + bonus);
    const feverAt = (bonus: number) =>
      play(createBattle('adventure', plan(8), { ...NO_PERKS, feverBonus: bonus }), () => false)
        .hits.map((e, i) => (e.fever ? i : -1))
        .filter((i) => i >= 0);
    expect(feverAt(0)).toEqual([5, 6, 7, 10, 11]);
    expect(feverAt(1)).toEqual([5, 6, 7, 8, 10, 11]);
    expect(feverAt(2)).toEqual([5, 6, 7, 8, 9, 10, 11]);
  });

  it('いちばん強い編成でも メダルは ふえすぎない（全問正解で 20〜70）', () => {
    const parties = [
      ['ryusei', 'nijipega'],
      ['ryusei', 'mikazukin'],
      ['nijipega', 'mikazukin'],
      ['sakukon', 'goennya'],
    ];
    for (const party of parties) {
      for (let seed = 1; seed <= 10; seed++) {
        const { state } = play(createBattle('adventure', plan(seed), partyPerks(party)), () => false);
        expect(state.medalsEarned).toBeGreaterThanOrEqual(20);
        expect(state.medalsEarned).toBeLessThanOrEqual(70);
      }
    }
  });

  it('★が高い編成ほど、同じ全問正解でも メダルが 多い', () => {
    const earned = (party: string[]) => play(createBattle('adventure', plan(12), partyPerks(party)), () => false).state.medalsEarned;
    const none = earned([]);
    const normal = earned(['hanago', 'hitoden']);
    const rare = earned(['sakukon', 'koinobon']);
    const superRare = earned(['ryusei', 'nijipega']);
    expect(normal).toBeGreaterThan(none);
    expect(rare).toBeGreaterThan(normal);
    expect(superRare).toBeGreaterThan(rare);
  });
});
