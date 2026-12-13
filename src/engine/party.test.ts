import { describe, expect, it } from 'vitest';
import { BOSS_ID, BOSS_IDS, MONS, RARITY_LABEL, rarityOf, ROLE_KINDS, rolesOf, roleShort, roleText, roleValue, WILD_5, WILD_IDS, ZUKAN_TOTAL, type Rarity, type RoleKind, LEGEND_IDS, MYTH_IDS } from '../data/monsters';
import type { Collection } from './gacha';
import {
  BASE_PURSUIT,
  CHEERS,
  damageTaken,
  enemyPool,
  ENEMY_WEIGHT,
  hasRoom,
  isInParty,
  joinParty,
  leaveParty,
  normalizeParty,
  PARTY_POOL,
  PARTY_SIZE,
  partyCollection,
  pickEnemies,
  pickLineup,
  POWER_MAX,
  powerMeters,
  pursuitOf,
  recommendParty,
  roleOf,
  roleOwners,
  rolePower,
  SOLO_TEAM,
  swapIn,
  teamStats,
} from './party';
import { seededRng } from './rng';

const own = (...ids: string[]): Collection => Object.fromEntries(ids.map((id) => [id, { count: 1, kizuna: 0, shiny: false }]));
const byRarity = (r: Rarity) => WILD_5.filter((id) => rarityOf(id) === r);
const mainRole = (id: string) => rolesOf(id)[0];

describe('レア度と ロール（★が高いほど 強い）', () => {
  it('5のしまの やせい12ひき: ★1 が5・★2 が4・★3 が3。ずかんは ぜんぶで 200（やせい147＋ぬし19＋でんせつ19＋★5が14＋あいぼう）', () => {
    expect(WILD_5).toHaveLength(12);
    expect(new Set(WILD_5).size).toBe(12);
    expect(byRarity(1)).toHaveLength(5);
    expect(byRarity(2)).toHaveLength(4);
    expect(byRarity(3)).toHaveLength(3);
    expect(WILD_IDS).toHaveLength(147);
    expect(BOSS_IDS).toHaveLength(19);
    expect(LEGEND_IDS).toHaveLength(19);
    expect(MYTH_IDS).toHaveLength(14);
    expect(ZUKAN_TOTAL).toBe(200);
    expect(RARITY_LABEL).toEqual({ 1: 'ノーマル', 2: 'レア', 3: 'スーパーレア', 4: 'でんせつ', 5: 'しんわ' });
  });

  it('全員に なまえ・せつめい・ロールが ある', () => {
    for (const id of WILD_5) {
      const def = MONS[id];
      expect(def, id).toBeDefined();
      expect(def.name.length).toBeGreaterThan(0);
      expect(rolesOf(id).length).toBeGreaterThanOrEqual(1);
      for (const r of rolesOf(id)) {
        expect(roleText(r).length).toBeGreaterThan(0);
        expect(roleShort(r).length).toBeGreaterThan(0);
      }
    }
  });

  it('ロールの数字: ⚔ +10/+15/+20・❤ +20/+40/+60・🛡 −5/−10/−15・✨ +1/+2/+3', () => {
    const values = (kind: RoleKind) => ([1, 2, 3] as const).map((level) => roleValue({ kind, level }));
    expect(values('atk')).toEqual([10, 15, 20]);
    expect(values('hp')).toEqual([20, 40, 60]);
    expect(values('def')).toEqual([5, 10, 15]);
    expect(values('sp')).toEqual([1, 2, 3]);
    expect(roleShort({ kind: 'atk', level: 2 })).toBe('+15');
    expect(roleShort({ kind: 'def', level: 3 })).toBe('−15');
    expect(ROLE_KINDS).toEqual(['atk', 'hp', 'def', 'sp']);
  });

  it('12体の わりふり（設計どおり）', () => {
    const roles = (id: string) => rolesOf(id).map((r) => `${r.kind}${r.level}`);
    // ★1
    expect(roles('hitoden')).toEqual(['atk1']);
    expect(roles('tentogo')).toEqual(['atk1']);
    expect(roles('hanago')).toEqual(['hp1']);
    expect(roles('tebukuron')).toEqual(['def1']);
    expect(roles('chikutan')).toEqual(['sp1']);
    // ★2
    expect(roles('koinobon')).toEqual(['atk2']);
    expect(roles('sakukon')).toEqual(['hp2']);
    expect(roles('gokakun')).toEqual(['def2']);
    expect(roles('goennya')).toEqual(['sp2']);
    // ★3（2つめは レベル1）
    expect(roles('ryusei')).toEqual(['sp3', 'atk1']);
    expect(roles('nijipega')).toEqual(['hp3', 'sp1']);
    expect(roles('mikazukin')).toEqual(['def3', 'hp1']);
  });

  it('メインの ロールの強さ ＝ ★の数。★3 だけが 2つめの ロール（★1ぶん）を もつ', () => {
    for (const id of WILD_5) {
      const roles = rolesOf(id);
      expect(mainRole(id).level, id).toBe(rarityOf(id));
      expect(roles.length, id).toBe(rarityOf(id) === 3 ? 2 : 1);
      if (roles[1]) expect(roles[1].level).toBe(1);
      expect(new Set(roles.map((r) => r.kind)).size).toBe(roles.length);
    }
  });

  it('つよさ（ロールレベルの合計）は ★1=1 < ★2=2 < ★3=4', () => {
    for (const id of byRarity(1)) expect(rolePower(id)).toBe(1);
    for (const id of byRarity(2)) expect(rolePower(id)).toBe(2);
    for (const id of byRarity(3)) expect(rolePower(id)).toBe(4);
  });

  it('どの ロール（⚔ ❤ 🛡 ✨）にも つかい手が いる', () => {
    for (const kind of ROLE_KINDS) {
      expect(WILD_5.filter((id) => mainRole(id).kind === kind).length, kind).toBeGreaterThanOrEqual(2);
      expect(byRarity(1).some((id) => mainRole(id).kind === kind), `${kind} ★1`).toBe(true);
      expect(byRarity(2).some((id) => mainRole(id).kind === kind), `${kind} ★2`).toBe(true);
    }
  });

  it('ぬし ゴッチは ばんのうがた（⚔+10・❤+20・🛡−5・✨+1）', () => {
    expect(rolesOf(BOSS_ID).map((r) => `${r.kind}${r.level}`)).toEqual(['atk1', 'hp1', 'def1', 'sp1']);
    expect(roleOf(BOSS_ID, 'atk')).toBe(10);
    expect(roleOf(BOSS_ID, 'hp')).toBe(20);
    expect(roleOf(BOSS_ID, 'def')).toBe(5);
    expect(roleOf(BOSS_ID, 'sp')).toBe(1);
    expect(rolePower(BOSS_ID)).toBe(4);
  });

  it('知らない id は ★1・ロールなし', () => {
    expect(rarityOf('nobody')).toBe(1);
    expect(rolesOf('nobody')).toEqual([]);
    expect(roleOf('nobody', 'atk')).toBe(0);
  });
});

describe('パーティの ちから（ロールは たし算）', () => {
  it('なかまなし: HP100・ついげきなし・ぼうぎょ0・ひっさつ3ヒット。しんか後は HP120・4ヒット', () => {
    expect(teamStats([])).toEqual({ maxHp: 100, pursuits: [], defense: 0, specialHits: 3 });
    expect(teamStats([])).toEqual(SOLO_TEAM);
    expect(teamStats([], 3)).toMatchObject({ maxHp: 150, specialHits: 5 });
    expect(teamStats([], true)).toEqual({ maxHp: 120, pursuits: [], defense: 0, specialHits: 4 });
  });

  it('ついげき: なかま全員 +5。⚔ロールは +10 / +15（★3 の 2つめ ⚔ は +10）', () => {
    expect(BASE_PURSUIT).toBe(5);
    expect(pursuitOf('hanago')).toBe(5);
    expect(pursuitOf('hitoden')).toBe(10);
    expect(pursuitOf('koinobon')).toBe(15);
    expect(pursuitOf('ryusei')).toBe(10);
    expect(pursuitOf(BOSS_ID)).toBe(10);
    expect(teamStats(['hanago', 'tebukuron']).pursuits).toEqual([5, 5]);
    expect(teamStats(['koinobon', 'hitoden']).pursuits).toEqual([15, 10]);
    expect(teamStats(['chikutan']).pursuits).toEqual([5]);
  });

  it('❤ は さいだいHP、🛡 は ぼうぎょ、✨ は ひっさつの ヒット数に たされる', () => {
    expect(teamStats(['hanago', 'sakukon'])).toMatchObject({ maxHp: 160, defense: 0, specialHits: 3 });
    expect(teamStats(['nijipega', 'sakukon'], true)).toMatchObject({ maxHp: 220, specialHits: 5 });
    expect(teamStats(['tebukuron', 'gokakun'])).toMatchObject({ maxHp: 100, defense: 15 });
    expect(teamStats(['mikazukin', 'gokakun'])).toMatchObject({ maxHp: 120, defense: 25 });
    expect(teamStats(['chikutan', 'goennya'])).toMatchObject({ specialHits: 6 });
    expect(teamStats(['ryusei', 'goennya'], true)).toMatchObject({ specialHits: 9, pursuits: [10, 5] });
    // ゴッチ: ぜんぶ すこしずつ
    expect(teamStats([BOSS_ID])).toEqual({ maxHp: 120, pursuits: [10], defense: 5, specialHits: 4 });
  });

  it('3体目は 数えない', () => {
    expect(teamStats(['hanago', 'tebukuron', 'ryusei'])).toEqual(teamStats(['hanago', 'tebukuron']));
  });

  it('同じ ロールなら ★が高い なかまのほうが 強い', () => {
    expect(teamStats(['koinobon']).pursuits[0]).toBeGreaterThan(teamStats(['hitoden']).pursuits[0]);
    expect(teamStats(['nijipega']).maxHp).toBeGreaterThan(teamStats(['sakukon']).maxHp);
    expect(teamStats(['sakukon']).maxHp).toBeGreaterThan(teamStats(['hanago']).maxHp);
    expect(teamStats(['mikazukin']).defense).toBeGreaterThan(teamStats(['gokakun']).defense);
    expect(teamStats(['gokakun']).defense).toBeGreaterThan(teamStats(['tebukuron']).defense);
    expect(teamStats(['ryusei']).specialHits).toBeGreaterThan(teamStats(['goennya']).specialHits);
    expect(teamStats(['goennya']).specialHits).toBeGreaterThan(teamStats(['chikutan']).specialHits);
  });

  it('うける ダメージ ＝ てきの こうげき − ぼうぎょ（さいてい 5）', () => {
    expect(damageTaken(10, 0)).toBe(10);
    expect(damageTaken(20, 5)).toBe(15);
    expect(damageTaken(30, 15)).toBe(15);
    expect(damageTaken(10, 15)).toBe(5);
    expect(damageTaken(20, 25)).toBe(5);
    // 「やさしい」の こうげき5 は そのまま 5
    expect(damageTaken(5, 10)).toBe(5);
    expect(damageTaken(0, 10)).toBe(0);
  });

  it('ロールの もちぬしは 強い順（🛡の「カキン！」で だれが 前に出るか）', () => {
    expect(roleOwners(['tebukuron', 'mikazukin'], 'def')).toEqual(['mikazukin', 'tebukuron']);
    expect(roleOwners(['hanago', 'tebukuron'], 'def')).toEqual(['tebukuron']);
    expect(roleOwners(['hanago', 'tebukuron'], 'sp')).toEqual([]);
  });

  it('「パーティの ちから」メーターは ⚔ ❤ 🛡 ✨ の 4本。強い編成でも はみ出さない', () => {
    const solo = powerMeters(teamStats([]));
    expect(solo.map((m) => m.kind)).toEqual(['atk', 'hp', 'def', 'sp']);
    expect(solo.map((m) => m.text)).toEqual(['+0', '100', '−0', '×3']);
    expect(powerMeters(teamStats(['koinobon', 'mikazukin'], true)).map((m) => m.text)).toEqual(['+20', '140', '−15', '×4']);
    const ids = [...WILD_5, BOSS_ID];
    for (const a of ids) {
      for (const b of ids) {
        if (a === b) continue;
        for (const m of powerMeters(teamStats([a, b], true))) {
          expect(m.ratio, `${a}+${b} ${m.kind}`).toBeGreaterThanOrEqual(0);
          expect(m.ratio).toBeLessThanOrEqual(1);
        }
      }
    }
    // なかまを ふやすと メーターは のびる
    expect(powerMeters(teamStats(['koinobon']))[0].ratio).toBeGreaterThan(solo[0].ratio);
    expect(powerMeters(teamStats(['sakukon']))[1].ratio).toBeGreaterThan(solo[1].ratio);
    expect(POWER_MAX.atk).toBeGreaterThanOrEqual(25);
  });
});

describe('ぬし ゴッチを なかまに（たおした あとだけ）', () => {
  it('なかまに できるのは やせいモン ぜんぶ ＋ しまの ぬし ＋ ★4 でんせつ', () => {
    expect(PARTY_POOL).toEqual([...WILD_IDS, ...BOSS_IDS, ...LEGEND_IDS, ...MYTH_IDS]);
    expect(PARTY_POOL.slice(0, 12)).toEqual(WILD_5);
    expect(new Set(PARTY_POOL).size).toBe(199);
  });

  it('たおした ぬしだけ なかまに できる（しまごと）', () => {
    const mine = partyCollection(own('hitoden', 'icchi', 'nicchi'), ['icchi']);
    expect(mine.icchi).toEqual({ count: 1, kizuna: 0, shiny: false });
    expect(mine.nicchi).toBeUndefined();
    expect(mine[BOSS_ID]).toBeUndefined();
    expect(normalizeParty(['nicchi', 'icchi'], mine, PARTY_POOL)).toEqual(['icchi']);
  });

  it('たおす前は いない。たおした あとは もっている ことに なる', () => {
    expect(partyCollection(own('hitoden'), false)[BOSS_ID]).toBeUndefined();
    expect(partyCollection(own('hitoden'), true)[BOSS_ID]).toEqual({ count: 1, kizuna: 0, shiny: false });
    expect(partyCollection(own('hitoden'), true).hitoden).toEqual({ count: 1, kizuna: 0, shiny: false });
    // こわれたセーブに ぬしが まぎれていても、たおす前は なかまに できない
    expect(partyCollection(own('hitoden', BOSS_ID), false)[BOSS_ID]).toBeUndefined();
    expect(normalizeParty([BOSS_ID, 'hitoden'], partyCollection(own('hitoden'), false), PARTY_POOL)).toEqual(['hitoden']);
    expect(normalizeParty([BOSS_ID, 'hitoden'], partyCollection(own('hitoden'), true), PARTY_POOL)).toEqual([BOSS_ID, 'hitoden']);
  });

  it('もとの コレクションを 書きかえない', () => {
    const c = own('hitoden');
    partyCollection(c, true);
    expect(Object.keys(c)).toEqual(['hitoden']);
  });

  it('おすすめ編成にも 入る（★2より 強く、★3と 同じ つよさ）', () => {
    expect(recommendParty(partyCollection(own('hitoden', 'sakukon'), true), PARTY_POOL)).toEqual([BOSS_ID, 'sakukon']);
    expect(recommendParty(partyCollection(own('hitoden', 'sakukon'), false), PARTY_POOL)).toEqual(['sakukon', 'hitoden']);
    // ★3 が 2体 いれば ★3 が 先（ずかん順）
    expect(recommendParty(partyCollection(own('ryusei', 'nijipega'), true), PARTY_POOL)).toEqual(['ryusei', 'nijipega']);
  });

  it('ぬしは やせいの てきには 出ない（てきの プールは やせいだけ）', () => {
    const rng = seededRng(5);
    for (let i = 0; i < 50; i++) expect(pickLineup(rng, WILD_5, [BOSS_ID, 'hitoden'], 12)).not.toContain(BOSS_ID);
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

});

describe('おすすめ編成', () => {
  it('だれも いなければ 空、1体なら その子だけ', () => {
    expect(recommendParty({}, WILD_5)).toEqual([]);
    expect(recommendParty(own('chikutan'), WILD_5)).toEqual(['chikutan']);
  });

  it('★が高い子から えらぶ', () => {
    expect(recommendParty(own(...WILD_5), WILD_5).every((id) => rarityOf(id) === 3)).toBe(true);
    expect(recommendParty(own('hitoden', 'hanago', 'gokakun'), WILD_5)[0]).toBe('gokakun');
    const mixed = recommendParty(own('hitoden', 'sakukon', 'mikazukin'), WILD_5);
    expect(mixed).toEqual(['mikazukin', 'sakukon']);
  });

  it('同じ★なら 1体目と ちがう ロールの子を えらぶ', () => {
    // ヒトデン（⚔）・テントゴ（⚔）・チクタン（✨）
    expect(recommendParty(own('hitoden', 'tentogo', 'chikutan'), WILD_5)).toEqual(['hitoden', 'chikutan']);
    // ちがう ロールの子が いなければ そのまま 上から
    expect(recommendParty(own('hitoden', 'tentogo'), WILD_5)).toEqual(['hitoden', 'tentogo']);
  });

  it('同じ★なら キズナが高い子が 先', () => {
    const c = own('hitoden', 'tebukuron', 'hanago');
    c.hanago.kizuna = 3;
    expect(recommendParty(c, WILD_5)[0]).toBe('hanago');
  });

  it('おすすめは かならず もっている子・2体まで・かぶりなし', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seededRng(seed);
      const mine: string[] = WILD_5.filter(() => rng() < 0.5);
      const party = recommendParty(own(...mine), WILD_5);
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
      const party = recommendParty(own(...WILD_5.filter(() => rng() < 0.6)), WILD_5);
      const enemies = pickEnemies(rng, WILD_5, party, 3);
      expect(enemies).toHaveLength(3);
      expect(new Set(enemies).size).toBe(3);
      for (const id of enemies) {
        expect(party).not.toContain(id);
        expect(WILD_5).toContain(id);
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
    const seen: Record<Rarity, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const rng = seededRng(77);
    for (let i = 0; i < 3000; i++) seen[rarityOf(pickEnemies(rng, WILD_5, [], 1)[0])]++;
    // 1ぴきあたりの 出やすさで くらべる
    expect(seen[1] / 5).toBeGreaterThan(seen[2] / 4);
    expect(seen[2] / 4).toBeGreaterThan(seen[3] / 3);
    expect(seen[3]).toBeGreaterThan(0);
  });
});

describe('ぼうけん1回ぶんの てきの ならび（モヤを はらすたびに 次の子）', () => {
  it('12ひき ならぶ。パーティの子は 出ず、同じ子が つづけては 出ない', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = seededRng(seed);
      const party = recommendParty(own(...WILD_5.filter(() => rng() < 0.6)), WILD_5);
      const lineup = pickLineup(rng, WILD_5, party, 12);
      expect(lineup).toHaveLength(12);
      for (let i = 0; i < lineup.length; i++) {
        expect(party).not.toContain(lineup[i]);
        expect(WILD_5).toContain(lineup[i]);
        if (i > 0) expect(lineup[i]).not.toBe(lineup[i - 1]);
      }
      // ひとまわり するまでは かぶらない
      const size = WILD_5.length - party.length;
      expect(new Set(lineup.slice(0, size)).size).toBe(Math.min(size, 12));
    }
  });

  it('てきが いない時は 空・1ぴきだけの時は その子が つづく', () => {
    expect(pickLineup(seededRng(1), ['a', 'b'], ['a', 'b'], 5, () => 1)).toEqual([]);
    expect(pickLineup(seededRng(1), ['a', 'b'], ['a'], 3, () => 1)).toEqual(['b', 'b', 'b']);
  });
});

describe('おうえん', () => {
  it('おうえんの ことばは 答えを 言わない（数字なし）', () => {
    expect(CHEERS.length).toBeGreaterThanOrEqual(3);
    for (const c of CHEERS) expect(c).not.toMatch(/[0-9０-９]/);
  });
});

it('強化した ぬしの ついげき・げんき・ぼうぎょは 戦闘用の 数字に +8% ずつ のる', () => {
  const unit = 10;
  const baseline = teamStats(['gotchi'], false, undefined, undefined, unit);
  for (let plus = 1; plus <= 5; plus++) {
    const team = teamStats(['gotchi'], false, undefined, undefined, unit, undefined, { gotchi: plus });
    const grow = (value: number) => Math.round(value * (1 + 0.08 * plus));
    const partnerHp = teamStats([], false, undefined, undefined, unit).maxHp;
    expect(team.pursuits).toEqual([grow(baseline.pursuits[0])]);
    expect(team.maxHp).toBe(partnerHp + grow(baseline.maxHp - partnerHp));
    expect(team.defense).toBe(grow(baseline.defense));
    expect(team.specialHits).toBe(baseline.specialHits);
  }
});

it('ついげきが 丸めで 同じでも、+1 で なかまの げんきが 上がる', () => {
  const base = teamStats(['hitoden'], false, undefined, undefined, 2);
  const trained = teamStats(['hitoden'], false, undefined, undefined, 2, undefined, { hitoden: 1 });
  expect(trained.pursuits).toEqual(base.pursuits);
  expect(trained.maxHp).toBe(base.maxHp + 1);
});
