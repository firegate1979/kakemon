import { describe, expect, it } from 'vitest';
import { isLegendId, LEGEND_IDS, legendOfType, MONS, rarityOf, ROLE_VALUES, rolesOf, typeOf, WILD_5, WILD_IDS, wildRarityOf, type MonType } from '../data/monsters';
import { answer, armSpecial, canArm, createBattle, currentQuestion, DEFEAT_BONUS, SPECIAL_GAUGE_MAX, type BattleState, type HitEvent } from './battle';
import { dropChance, DROP_RATE, rollsDrop } from './drops';
import { DUNGEON_TIERS } from './dungeon';
import { initialMastery } from './mastery';
import { adventureLineup, ENEMY_WEIGHT, PARTY_POOL, POWER_MAX, powerMeters, RARE_ENEMY_WEIGHT, recommendParty, rolePower, SOLO_TEAM, teamStats, type TeamStats } from './party';
import { QUEST_STEPS, tileKind, TILE_TIERS, tileTier } from './quest';
import { seededRng } from './rng';
import {
  applyTier,
  BASE_TIER,
  BOSS_STATS,
  buildAdventure,
  buildMixOrder,
  buildOrder,
  ENEMY_STATS,
  MIX_MIN_PER_DAN,
  mixScaleDan,
  planScaleDan,
  scaleEnemy,
  scaleForDan,
  SESSION_LENGTH,
  type ReviewSource,
} from './session';
import { MULTIPLIERS, type MasteryMap } from './types';

function masteryAt(level: 0 | 1 | 2): MasteryMap {
  const m = initialMastery();
  for (const b of MULTIPLIERS) m[b] = { level, levelSession: 1, seen: 1, correct: 1, wrong: 0 };
  return m;
}

/** きまった あそび方で 最後まで すすめる（wrongAt: その問題で 1回 まちがえる）。 */
function play(start: BattleState, opts: { wrongAt?: (n: number) => boolean; arm?: boolean } = {}) {
  let s = start;
  const hits: HitEvent[] = [];
  let n = 0;
  while (!s.finished) {
    if (opts.arm) s = armSpecial(s);
    if (opts.wrongAt?.(n)) s = answer(s, -1).state;
    const r = answer(s, currentQuestion(s).answer);
    hits.push(r.event as HitEvent);
    s = r.state;
    n++;
    if (n > 40) throw new Error('おわらない バトル');
  }
  return { state: s, hits };
}

const tierPlan = (tile: number, seed = 5, over: Parameters<typeof buildAdventure>[2] = {}) => buildAdventure(masteryAt(1), seededRng(seed), { tier: tileTier(tile), ...over });

describe('ぼうけんマップ: おくの マスほど てきが つよい', () => {
  it('マス 1 は いままでと 同じ。モヤ（HP）は マスごとに ふえ、モヤモヤだまも だんだん つよく なる', () => {
    expect(TILE_TIERS).toHaveLength(QUEST_STEPS);
    expect(TILE_TIERS[0]).toEqual(BASE_TIER);
    expect(TILE_TIERS.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6]);
    for (let i = 1; i < TILE_TIERS.length; i++) {
      expect(TILE_TIERS[i].hpMul).toBeGreaterThan(TILE_TIERS[i - 1].hpMul);
      expect(TILE_TIERS[i].attackMul).toBeGreaterThanOrEqual(TILE_TIERS[i - 1].attackMul);
      expect(TILE_TIERS[i].defeatBonus).toBeGreaterThanOrEqual(TILE_TIERS[i - 1].defeatBonus);
    }
    // ★1 の てき（5のしまの 数字）
    expect(TILE_TIERS.map((t) => applyTier(ENEMY_STATS[1], t).hp)).toEqual([80, 100, 140, 160, 180, 240]);
    expect(TILE_TIERS.map((t) => applyTier(ENEMY_STATS[1], t).attack)).toEqual([10, 15, 15, 15, 20, 20]);
    expect(TILE_TIERS.map((t) => applyTier(ENEMY_STATS[2], t).attack)).toEqual([20, 25, 30, 30, 35, 40]);
    expect(TILE_TIERS.map((t) => applyTier(ENEMY_STATS[3], t).attack)).toEqual([30, 40, 45, 45, 55, 60]);
    // ★2・★3 も 同じ ばいりつ（5きざみ）
    for (const r of [1, 2, 3] as const) {
      const hp = TILE_TIERS.map((t) => applyTier(ENEMY_STATS[r], t).hp);
      const atk = TILE_TIERS.map((t) => applyTier(ENEMY_STATS[r], t).attack);
      expect(hp[0]).toBe(ENEMY_STATS[r].hp);
      expect(atk[0]).toBe(ENEMY_STATS[r].attack);
      for (let i = 1; i < hp.length; i++) {
        expect(hp[i]).toBeGreaterThan(hp[i - 1]);
        expect(atk[i]).toBeGreaterThanOrEqual(atk[i - 1]);
        expect(hp[i] % 5).toBe(0);
        expect(atk[i] % 5).toBe(0);
      }
      // いちばん おく（マス 6）: モヤは 3ばい・モヤモヤだまは 2ばい
      expect(atk[5]).toBe(ENEMY_STATS[r].attack * 2);
      expect(hp[5]).toBe(ENEMY_STATS[r].hp * 3);
    }
  });

  it('おおモヤの マス（3・6）は 中ボス: 前の マスより ぐっと つよく、はらした時の メダルも 多い。レアな子も 出やすい', () => {
    for (let i = 1; i <= QUEST_STEPS; i++) expect(tileTier(i).big, `マス ${i}`).toBe(tileKind(i) === 'moya');
    expect(TILE_TIERS.filter((t) => t.big).map((t) => t.level)).toEqual([3, 6]);
    expect(tileTier(3).hpMul - tileTier(2).hpMul).toBeGreaterThanOrEqual(0.5);
    expect(tileTier(6).hpMul - tileTier(5).hpMul).toBeGreaterThanOrEqual(0.5);
    expect(tileTier(3).defeatBonus).toBe(2);
    expect(tileTier(6).defeatBonus).toBe(3);
    // おおモヤの マスは ★2・★3 が 出やすい（★1 が へる）
    const share = (w: Record<1 | 2 | 3, number>, r: 1 | 2 | 3) => w[r] / (w[1] + w[2] + w[3]);
    expect(share(RARE_ENEMY_WEIGHT, 1)).toBeLessThan(share(ENEMY_WEIGHT, 1));
    expect(share(RARE_ENEMY_WEIGHT, 2)).toBeGreaterThan(share(ENEMY_WEIGHT, 2));
    expect(share(RARE_ENEMY_WEIGHT, 3)).toBeGreaterThan(share(ENEMY_WEIGHT, 3));
    const count = (weights: Record<1 | 2 | 3, number>) => {
      let rare = 0;
      for (let seed = 1; seed <= 200; seed++) rare += adventureLineup(seededRng(seed), WILD_5, false, 12, rarityOf, weights).slice(0, 4).filter((id) => rarityOf(id) >= 2).length;
      return rare;
    };
    expect(count(RARE_ENEMY_WEIGHT)).toBeGreaterThan(count(ENEMY_WEIGHT));
    // はんいの 外は ちかい マスに まるめる（とびいし = 0・ぬしの マス = 7）
    expect(tileTier(0)).toBe(TILE_TIERS[0]);
    expect(tileTier(7)).toBe(TILE_TIERS[5]);
    expect(tileTier(Number.NaN)).toBe(TILE_TIERS[0]);
  });

  it('バトルの よてい: どの マスでも 12問・同じ 出題。かわるのは てきの モヤ・モヤモヤだま・はらした時の メダルだけ', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const plain = buildAdventure(masteryAt(1), seededRng(seed));
      for (let tile = 1; tile <= QUEST_STEPS; tile++) {
        const p = tierPlan(tile, seed);
        const t = tileTier(tile);
        expect(p.questions).toEqual(plain.questions);
        expect(p.questions).toHaveLength(SESSION_LENGTH);
        expect(p.attackEvery).toBe(plain.attackEvery);
        expect(p.enemies).toHaveLength(plain.enemies.length);
        p.enemies.forEach((e, i) => {
          expect(e.hp).toBe(applyTier(plain.enemies[i], t).hp);
          expect(e.attack).toBe(applyTier(plain.enemies[i], t).attack);
          expect(e.defeatBonus).toBe(t.defeatBonus);
          expect(e.level).toBe(tile);
          expect(!!e.big).toBe(t.big);
        });
      }
      // マス 1 は いままでの 数字 そのまま
      expect(tierPlan(1, seed).enemies.map((e) => [e.hp, e.attack])).toEqual(plain.enemies.map((e) => [e.hp, e.attack]));
    }
  });

  it('保護者メニュー「てきの つよさ」と 連動: やさしい は どの マスでも モヤ 7わり・モヤモヤだま はんぶん（おくほど つよい のは 同じ）', () => {
    const stat = (tile: number, difficulty: 'easy' | 'normal') => tierPlan(tile, 3, { difficulty, rarities: Array(12).fill(1) }).enemies[0];
    const easyHp = [1, 2, 3, 4, 5, 6].map((t) => stat(t, 'easy').hp);
    const easyAtk = [1, 2, 3, 4, 5, 6].map((t) => stat(t, 'easy').attack);
    expect(easyHp).toEqual([55, 70, 100, 110, 125, 170]);
    expect(easyAtk).toEqual([5, 10, 10, 10, 10, 10]);
    for (let tile = 1; tile <= QUEST_STEPS; tile++) {
      const easy = stat(tile, 'easy');
      const normal = stat(tile, 'normal');
      expect(easy).toMatchObject(scaleEnemy(applyTier(ENEMY_STATS[1], tileTier(tile)), 'easy'));
      expect(easy.hp).toBeLessThan(normal.hp);
      expect(easy.attack).toBeLessThanOrEqual(normal.attack);
      expect(easy.attack).toBeLessThan(normal.attack + 1);
    }
  });

  it('どの しまでも きれいな 数字（しまの たんいに なおす）。ぬしの つよさは かえない', () => {
    for (const dan of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      for (let tile = 1; tile <= QUEST_STEPS; tile++) {
        const p = buildAdventure(masteryAt(1), seededRng(2), { dan, tier: tileTier(tile), rarities: Array(12).fill(2) });
        const want = scaleForDan(applyTier(ENEMY_STATS[2], tileTier(tile)), dan);
        expect(p.enemies[0].hp).toBe(want.hp);
        expect(p.enemies[0].attack).toBe(want.attack);
        expect(Number.isInteger(p.enemies[0].hp)).toBe(true);
        expect(Number.isInteger(p.enemies[0].attack)).toBe(true);
      }
    }
    expect(BOSS_STATS).toEqual({ hp: 300, attack: 20 });
  });

  it('学習の芯は マスが かわっても 同じ: 12問・おぼえ度の 記録・大きい数字＝答え・やり直しの 正解は メダル 0（はらした時の +1 だけ・いままでどおり）', () => {
    const patterns: ((n: number) => boolean)[] = [() => false, (n) => n % 3 === 1, () => true];
    for (let seed = 1; seed <= 12; seed++) {
      for (const wrongAt of patterns) {
        const base = play(createBattle('adventure', buildAdventure(masteryAt(1), seededRng(seed))), { wrongAt });
        for (let tile = 1; tile <= QUEST_STEPS; tile++) {
          for (const team of [SOLO_TEAM, teamStats(['gurenoh', 'sunraio'], true)]) {
            const p = tierPlan(tile, seed);
            const got = play(createBattle('adventure', p, team), { wrongAt });
            expect(got.hits).toHaveLength(12);
            expect(got.state.results).toEqual(base.state.results);
            expect(got.hits.map((e) => e.damage)).toEqual(p.questions.map((q) => q.answer));
            // やり直しの 正解: こたえの メダルは 0。モヤを はらした時だけ いままでと 同じ +1（おくの マスでも ふえない）
            for (const e of got.hits) if (e.retry) expect(e.medals).toBe(e.enemyDefeated ? DEFEAT_BONUS.adventure : 0);
          }
        }
      }
    }
  });

  it('負けは ない: いちばん おくの マスで ぜんぶ まちがえても、げんきが 0 に なったら はんぶん ふっかつして 12問 やりきる', () => {
    let downsSeen = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const p = tierPlan(6, seed, { rarities: Array(12).fill(3) });
      const got = play(createBattle('adventure', p), { wrongAt: () => true });
      expect(got.state.finished).toBe(true);
      expect(got.state.results).toHaveLength(12);
      expect(got.state.partyHp).toBeGreaterThan(0);
      downsSeen += got.state.downs;
      // やさしい なら ぐっと らく
      const easy = play(createBattle('adventure', tierPlan(6, seed, { rarities: Array(12).fill(3), difficulty: 'easy' })), { wrongAt: () => true });
      expect(easy.state.downs).toBeLessThanOrEqual(got.state.downs);
      expect(easy.state.partyHp).toBeGreaterThan(0);
    }
    // 手応え: なかまなしで ★3 の おおモヤに ぜんぶ まちがえると、さすがに ダウンする
    expect(downsSeen).toBeGreaterThan(0);
  });

  it('マス 1 は いままでどおり あんぜん（なかまなし・ぜんぶ まちがえても ダウンしない）。おくの マスほど モヤモヤだまで げんきが へる', () => {
    // うけた ダメージの 合計（20回ぶん）。マスが おくに なるほど ふえる
    const taken = [1, 2, 3, 4, 5, 6].map((tile) => {
      let sum = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const got = play(createBattle('adventure', tierPlan(tile, seed, { rarities: Array(12).fill(1) })), { wrongAt: () => true });
        sum += got.hits.reduce((n, e) => n + (e.attack?.damage ?? 0), 0);
        if (tile === 1) {
          expect(got.state.downs).toBe(0);
          expect(got.state.partyHp).toBeGreaterThanOrEqual(10);
        }
      }
      return sum;
    });
    // ★1 の モヤモヤだまは 10 → 15 → 15 → 15 → 20 → 20（はらした しゅんかんは とんでこないので、同じ つよさの マスどうしは 前後する）
    expect(taken[1]).toBeGreaterThan(taken[0]);
    expect(taken[2]).toBeGreaterThan(taken[0]);
    expect(taken[3]).toBeGreaterThan(taken[0]);
    expect(taken[4]).toBeGreaterThan(taken[3]);
    expect(taken[5]).toBeGreaterThan(taken[2]);
  });

  it('なかまの 育成が いきる: つよい パーティほど おくの マスで 多く はらせる・げんきも のこる', () => {
    // モヤを へらす ちからの 合計（12問ぶん）。ひっさつは たまったら すぐ つかう
    const cleared = (team: TeamStats, tile: number) => {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const { hits } = play(createBattle('adventure', tierPlan(tile, seed, { rarities: Array(12).fill(2) }), team), { arm: true });
        // 答え × ヒット数 ＋ なかまの ついげき（モヤの のこりで 切らない）
        n += hits.reduce((sum, e) => sum + e.damage * (e.special?.hits ?? 1) + e.pursuit.reduce((a, b) => a + b, 0) + e.partnerPursuit, 0);
      }
      return n;
    };
    const defeated = (team: TeamStats, tile: number) => {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) n += play(createBattle('adventure', tierPlan(tile, seed, { rarities: Array(12).fill(2) }), team), { arm: true }).state.cleared;
      return n;
    };
    const solo = SOLO_TEAM;
    const star1 = teamStats(['hitoden', 'tebukuron'], true);
    const star3 = teamStats(['ryusei', 'nijipega'], true);
    const legend = teamStats(['uzumaking', 'tsukikagerou'], true);
    for (const tile of [3, 6]) {
      expect(cleared(star1, tile)).toBeGreaterThanOrEqual(cleared(solo, tile));
      expect(cleared(star3, tile)).toBeGreaterThan(cleared(star1, tile));
      expect(cleared(legend, tile)).toBeGreaterThan(cleared(star3, tile));
    }
    // おくの マスほど 同じ パーティでは はらせる 数が へる（手応え）。でんせつなら おくでも たくさん はらせる
    expect(defeated(star1, 6)).toBeLessThan(defeated(star1, 1));
    expect(defeated(legend, 6)).toBeGreaterThan(defeated(star1, 6));
    // 🛡ぼうぎょ・❤たいりょくの なかまで、マス 6 の モヤモヤだまにも たえられる
    const tank = teamStats(['daijuoh', 'sunraio'], true);
    for (let seed = 1; seed <= 20; seed++) {
      const s = play(createBattle('adventure', tierPlan(6, seed, { rarities: Array(12).fill(3) }), tank), { wrongAt: () => true }).state;
      expect(s.downs).toBe(0);
    }
  });

  it('3すくみが いきる: とくいな ぞくせいの なかまが いると、おおモヤの モヤモヤだまが はんぶんに なる', () => {
    const grass: MonType = 'くさ';
    const info = Array.from({ length: 12 }, () => ({ id: 'hanago', type: grass, rarity: 1 as const }));
    const mk = (partnerType: MonType) => ({ ...SOLO_TEAM, partnerType, allyTypes: [] as MonType[] });
    const hpLeft = (team: TeamStats) => play(createBattle('adventure', tierPlan(6, 4, { enemyInfo: info }), team), { wrongAt: () => true }).state;
    const good = hpLeft(mk('ほのお')); // ほのお は くさに つよい → ガード
    const bad = hpLeft(mk('みず')); // みず は くさに にがて → 1.5ばい
    const even = hpLeft(mk('ひかり'));
    const score = (s: BattleState) => (s.downs > 0 ? -s.downs * 1000 + s.partyHp : s.partyHp);
    expect(score(good)).toBeGreaterThan(score(even));
    expect(score(even)).toBeGreaterThan(score(bad));
    expect(good.downs).toBe(0);
  });

  it('はらした時の メダル: おくの マスほど 多い（やり直しの 正解では ふえない）', () => {
    const one = (tile: number) => {
      // モヤ 5 の てき 1ぴき: さいしょの 正解で はれる
      const p = tierPlan(tile, 6);
      const tiny = { ...p, enemies: p.enemies.map((e) => ({ ...e, hp: 5, attack: 0 })) };
      const first = answer(createBattle('adventure', tiny), currentQuestion(createBattle('adventure', tiny)).answer).event as HitEvent;
      const missed = answer(createBattle('adventure', tiny), -1).state;
      const retry = answer(missed, currentQuestion(missed).answer).event as HitEvent;
      return { first: first.medals, retry: retry.medals };
    };
    const base = one(1);
    expect(one(3).first - base.first).toBe(1);
    expect(one(6).first - base.first).toBe(2);
    // やり直しの 正解で はらした時は、どの マスでも いままでと 同じ +1 だけ（こたえの メダルは 0）
    for (const tile of [1, 3, 6]) expect(one(tile).retry).toBe(DEFEAT_BONUS.adventure);
  });
});

describe('きょうの ダンジョン: バトルの よてい', () => {
  it('ちか 1かいから 1かいずつ つよく なる（ちか 7かい からの ふかい かいも さらに つよい）。出題は いつもの 12問', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const plain = buildAdventure(masteryAt(1), seededRng(seed));
      const p = buildAdventure(masteryAt(1), seededRng(seed), { tier: DUNGEON_TIERS });
      expect(p.questions).toEqual(plain.questions);
      expect(p.enemies.map((e) => e.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      expect(p.enemies.every((e) => !e.big)).toBe(true);
      p.enemies.forEach((e, i) => expect(e.hp).toBe(applyTier(plain.enemies[i], DUNGEON_TIERS[i]).hp));
    }
  });

  it('なかまデー: なかまに なる 確率が 2ばい（100% は こえない）。ふだんは かわらない', () => {
    for (const r of [1, 2, 3] as const) {
      expect(dropChance(r, false, 1)).toBe(DROP_RATE[r]);
      expect(dropChance(r, false, 2)).toBeCloseTo(DROP_RATE[r] * 2);
      expect(dropChance(r, true, 2)).toBeLessThanOrEqual(1);
      expect(dropChance(r, false)).toBe(DROP_RATE[r]);
    }
    expect(rollsDrop(0.5, 1, false, 0, 1)).toBe(false);
    expect(rollsDrop(0.5, 1, false, 0, 2)).toBe(true);
    const plain = buildAdventure(masteryAt(1), seededRng(1));
    expect(plain.dropMul).toBeUndefined();
    const friends = buildAdventure(masteryAt(1), seededRng(1), { dropMul: 2 });
    expect(friends.dropMul).toBe(2);
    expect(createBattle('adventure', friends).dropMul).toBe(2);
    // バッグは いつも 3びきまで
    const info = Array.from({ length: 12 }, () => ({ id: 'hitoden', rarity: 1 as const }));
    for (let seed = 1; seed <= 30; seed++) {
      const p = buildAdventure(masteryAt(1), seededRng(seed), { enemyInfo: info, dropMul: 2 });
      const tiny = { ...p, enemies: p.enemies.map((e) => ({ ...e, hp: 5 })) };
      expect(play(createBattle('adventure', tiny)).state.drops.length).toBeLessThanOrEqual(3);
    }
  });

  it('ひっさつデー: ゲージが はじめから まんたん・たまるのも 2ばい（ひっさつも 答えの 連続ヒット。問題数は かわらない）', () => {
    const p = buildAdventure(masteryAt(1), seededRng(2), { gaugeGain: 2, gaugeStart: SPECIAL_GAUGE_MAX });
    let s = createBattle('adventure', p);
    expect(s.gauge).toBe(SPECIAL_GAUGE_MAX);
    expect(canArm(s)).toBe(true);
    s = armSpecial(s);
    const first = answer(s, currentQuestion(s).answer);
    const hit = first.event as HitEvent;
    expect(hit.special?.kind).toBe('special');
    expect(hit.damage).toBe(p.questions[0].answer);
    // つかった あとは 0 から。いっぱつ せいかい 1回で ★2つ
    s = first.state;
    expect(s.gauge).toBe(0);
    s = answer(s, currentQuestion(s).answer).state;
    expect(s.gauge).toBe(2);
    // やり直しの 正解では たまらない
    s = answer(s, -1).state;
    s = answer(s, currentQuestion(s).answer).state;
    expect(s.gauge).toBe(2);
    const all = play(createBattle('adventure', p), { arm: true });
    expect(all.hits).toHaveLength(12);
    expect(all.state.gauge).toBeLessThanOrEqual(SPECIAL_GAUGE_MAX);
    // ふだんの ぼうけんは 0 から・1つずつ
    const plain = createBattle('adventure', buildAdventure(masteryAt(1), seededRng(2)));
    expect(plain.gauge).toBe(0);
    expect(answer(plain, currentQuestion(plain).answer).state.gauge).toBe(1);
    // まんたんを こえて わたしても まんたんまで
    expect(createBattle('adventure', buildAdventure(masteryAt(1), seededRng(2), { gaugeStart: 99 })).gauge).toBe(SPECIAL_GAUGE_MAX);
  });
});

describe('おさらいデー: ひらいた しまから ミックス出題', () => {
  const src = (dan: number, level: 0 | 1 | 2 = 1): ReviewSource => ({ dan, mastery: masteryAt(level) });

  it('12問・同じ 問題は 2回 出ない・ひらいた しまの だんだけ。どの だんからも 2問いじょう', () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const dans of [[1, 5], [1, 5, 2], [1, 5, 2, 10], [1, 5, 2, 10, 3], [1, 5, 2, 10, 3, 4, 6, 7, 8, 9]]) {
        const slots = buildMixOrder(dans.map((d) => src(d)), seededRng(seed));
        expect(slots).toHaveLength(SESSION_LENGTH);
        expect(new Set(slots.map((s) => `${s.dan}x${s.b}`)).size).toBe(SESSION_LENGTH);
        for (const s of slots) {
          expect(dans).toContain(s.dan);
          expect(MULTIPLIERS).toContain(s.b);
        }
        const expectedMin = Math.min(MIX_MIN_PER_DAN, Math.floor(SESSION_LENGTH / dans.length));
        for (const d of dans) expect(slots.filter((s) => s.dan === d).length, `${d}のだん`).toBeGreaterThanOrEqual(expectedMin);
      }
    }
  });

  it('にがてな 問題が 先に えらばれる。さいしょと さいごは とくいな 問題', () => {
    for (let seed = 1; seed <= 40; seed++) {
      // 5のだんは ぜんぶ おぼえた・2のだんは まだ → 2のだんが 9問 ぜんぶ 出て、5のだんは 3問
      const slots = buildMixOrder([src(5, 2), src(2, 0)], seededRng(seed));
      expect(slots.filter((s) => s.dan === 2)).toHaveLength(9);
      expect(slots.filter((s) => s.dan === 5)).toHaveLength(3);
      expect(slots[0].dan).toBe(5);
      expect(slots[slots.length - 1].dan).toBe(5);
    }
  });

  it('ひらいた しまが 1つだけなら いつもの 12問と 同じ。0こは エラー', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const m = masteryAt(1);
      expect(buildMixOrder([{ dan: 5, mastery: m }], seededRng(seed))).toEqual(buildOrder(m, seededRng(seed)).map((b) => ({ dan: 5, b })));
      const single = buildAdventure(m, seededRng(seed), { mix: [{ dan: 5, mastery: m }] });
      expect(single.questions).toEqual(buildAdventure(m, seededRng(seed)).questions);
    }
    expect(() => buildMixOrder([], seededRng(1))).toThrow();
  });

  it('バトルの よてい: 問題は その だんの かけざん（選択肢も）。てきの つよさは 出る 問題の だんの 平均に 合わせる', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const mix = [src(1), src(5), src(2), src(10)];
      const p = buildAdventure(masteryAt(1), seededRng(seed), { dan: 5, mix });
      expect(p.questions).toHaveLength(SESSION_LENGTH);
      for (const q of p.questions) {
        expect([1, 5, 2, 10]).toContain(q.a);
        expect(q.answer).toBe(q.a * q.b);
        expect(q.choices).toContain(q.answer);
        expect(new Set(q.choices).size).toBe(q.choices.length);
      }
      const scaleDan = planScaleDan(p.questions, 5, true);
      expect(scaleDan).toBe(mixScaleDan(p.questions.map((q) => ({ dan: q.a, b: q.b }))));
      expect(scaleDan).toBeGreaterThanOrEqual(1);
      expect(scaleDan).toBeLessThanOrEqual(10);
      expect(p.enemies[0].hp).toBe(scaleForDan(ENEMY_STATS[1], scaleDan).hp);
      // 大きい数字は いつも 答え・12問 やりきる
      const got = play(createBattle('adventure', p));
      expect(got.hits.map((e) => e.damage)).toEqual(p.questions.map((q) => q.answer));
    }
    expect(planScaleDan([], 3, false)).toBe(3);
    expect(mixScaleDan([{ dan: 1, b: 1 }, { dan: 10, b: 2 }])).toBe(6);
  });
});

describe('★4 でんせつ: 5ひき（ぞくせいごとに 1ぴき）', () => {
  it('でんせつは ★4・ぞくせいが ぜんぶ ちがう・なまえと せつめいと いろちがいが ある', () => {
    expect(LEGEND_IDS).toEqual(['gurenoh', 'uzumaking', 'daijuoh', 'sunraio', 'tsukikagerou']);
    expect(LEGEND_IDS.map((id) => MONS[id].name)).toEqual(['グレンオー', 'ウズマキング', 'ダイジュオー', 'サンライオ', 'ツキカゲロウ']);
    expect(new Set(LEGEND_IDS.map((id) => typeOf(id))).size).toBe(5);
    for (const id of LEGEND_IDS) {
      const def = MONS[id];
      expect(def.kind).toBe('legend');
      expect(rarityOf(id)).toBe(4);
      expect(wildRarityOf(id)).toBe(3);
      expect(isLegendId(id)).toBe(true);
      expect(legendOfType(def.type)).toBe(id);
      expect(def.desc.length).toBeGreaterThan(10);
      expect(def.shiny).toBeDefined();
      expect(def.shiny).not.toEqual(def.palette);
    }
    expect(isLegendId('ryusei')).toBe(false);
  });

  it('でんせつは がったいで しか 会えない: やせい（ガチャ・ドロップ・てき）には 出ない', () => {
    for (const id of LEGEND_IDS) {
      expect(WILD_IDS).not.toContain(id);
      expect(PARTY_POOL).toContain(id);
    }
    for (let seed = 1; seed <= 50; seed++) {
      for (const id of adventureLineup(seededRng(seed), WILD_IDS, false, 12, rarityOf, RARE_ENEMY_WEIGHT)) expect(isLegendId(id)).toBe(false);
    }
  });

  it('ロール: 1つめは ★4 の 数字（⚔+30 / ❤+100 / 🛡−20 / ✨+4）、2つめは ★3 の 数字。どの ★3・ぬし よりも つよい', () => {
    expect(ROLE_VALUES).toEqual({ atk: [10, 15, 20, 30], hp: [20, 40, 60, 100], def: [5, 10, 15, 20], sp: [1, 2, 3, 4] });
    const strongest = Math.max(...PARTY_POOL.filter((id) => !isLegendId(id)).map((id) => rolePower(id)));
    for (const id of LEGEND_IDS) {
      const roles = rolesOf(id);
      expect(roles).toHaveLength(2);
      expect(roles[0].level).toBe(4);
      expect(roles[1].level).toBe(3);
      expect(roles[0].kind).not.toBe(roles[1].kind);
      expect(rolePower(id)).toBe(7);
      expect(rolePower(id)).toBeGreaterThan(strongest);
    }
    // 5ひきで 4つの ロールを ぜんぶ カバーする（1つめの ロール）
    expect(new Set(LEGEND_IDS.map((id) => rolesOf(id)[0].kind))).toEqual(new Set(['sp', 'atk', 'def', 'hp']));
    expect(teamStats(['gurenoh'])).toMatchObject({ specialHits: 3 + 4, pursuits: [20] });
    expect(teamStats(['uzumaking'])).toMatchObject({ pursuits: [30], defense: 15 });
    expect(teamStats(['daijuoh'])).toMatchObject({ defense: 20, maxHp: 100 + 60 });
    expect(teamStats(['sunraio'])).toMatchObject({ maxHp: 100 + 100, specialHits: 3 + 3 });
    expect(teamStats(['tsukikagerou'])).toMatchObject({ pursuits: [30], specialHits: 3 + 3 });
  });

  it('でんせつが いても「答え ＝ ダメージ」: 大きい数字は 答え、ついげきは 小さな べつの 数字', () => {
    const team = teamStats(['uzumaking', 'tsukikagerou'], true);
    for (let seed = 1; seed <= 15; seed++) {
      const p = buildAdventure(masteryAt(1), seededRng(seed), { tier: tileTier(6) });
      const got = play(createBattle('adventure', p, team), { arm: true });
      expect(got.hits.map((e) => e.damage)).toEqual(p.questions.map((q) => q.answer));
      for (const e of got.hits) {
        // ついげきは 小さな べつの 数字（大きい数字には まぜない）。やり直しでは 出ない
        if (e.retry) expect(e.pursuit).toEqual([]);
        else expect(e.pursuit.every((n) => n > 0)).toBe(true);
      }
    }
  });

  it('パーティの ちからメーターは でんせつ 2ひきでも ふりきれない。おすすめは でんせつを えらぶ', () => {
    for (const a of LEGEND_IDS) {
      for (const b of LEGEND_IDS) {
        if (a === b) continue;
        for (const m of powerMeters(teamStats([a, b], true))) {
          expect(m.ratio, `${a}+${b} ${m.kind}`).toBeLessThanOrEqual(1);
          expect(m.ratio).toBeGreaterThanOrEqual(0);
        }
      }
    }
    expect(POWER_MAX).toEqual({ atk: 60, hp: 300, def: 40, sp: 12 });
    const own = Object.fromEntries(['hitoden', 'koinobon', 'ryusei', 'gurenoh', 'sunraio'].map((id) => [id, { count: 1, kizuna: 0, shiny: false }]));
    const best = recommendParty(own, PARTY_POOL);
    expect(best.filter((id) => isLegendId(id)).length).toBe(2);
  });
});
