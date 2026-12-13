import { describe, expect, it } from 'vitest';
import { PARTNERS, typeOf, type PartnerKey } from '../data/monsters';
import {
  activeField,
  answer,
  armSpecial,
  canArm,
  canCharge,
  canUseAllySkill,
  CHARGE_MAX,
  CHARGE_SECONDS,
  chargeUp,
  createBattle,
  currentQuestion,
  isLastQuestion,
  orbsLit,
  rageLevel,
  selectTarget,
  useAllySkill,
  type BattleState,
  type HitEvent,
  type MissEvent,
} from './battle';
import { PARTY_POOL, SOLO_TEAM, teamStats, type TeamStats } from './party';
import { seededRng } from './rng';
import { unitOf } from './scale';
import { buildAdventure, type BattlePlan } from './session';
import { MULTIPLIERS } from './types';
import {
  BIG_MOYA_RATIO,
  buildWall,
  expectedAccuracy,
  FORECAST_LABEL,
  forecastReason,
  forecastWall,
  isWallTile,
  nextWallTile,
  NUSHI_LAPS,
  NUSHI_WALL,
  recommendForWall,
  revengeCut,
  WALL_BASE,
  WALL_REWARD,
  wallBase,
  wallEnemy,
  wallEnemyId,
  wallName,
  wallRage,
  wallWon,
  type WallTile,
} from './wall';
import { initialMastery } from './mastery';

const has = (counts: Record<string, number>) => Object.fromEntries(Object.entries(counts).map(([id, count]) => [id, { count, kizuna: 0, shiny: false, seen: true }]));

/** いまの 問題に いっぱつで こたえる。 */
const hit = (s: BattleState) => {
  const r = answer(s, currentQuestion(s).answer);
  return { state: r.state, event: r.event as HitEvent };
};
/** いまの 問題を 1回 まちがえる。 */
const miss = (s: BattleState) => {
  const r = answer(s, currentQuestion(s).answer + 1);
  return { state: r.state, event: r.event as MissEvent };
};
/** さいごまで ぜんぶ いっぱつで こたえる（ひっさつは たまったら すぐ）。 */
const playOut = (s0: BattleState, limit = 400) => {
  let s = s0;
  let n = 0;
  while (!s.finished && n++ < limit) {
    if (canArm(s)) s = armSpecial(s);
    s = hit(s).state;
  }
  return s;
};
/** かべの てきの 数字だけ さしかえた 単体の よてい。 */
const planWith = (plan: BattlePlan, enemy: { hp?: number; attack?: number }): BattlePlan => ({
  ...plan,
  enemies: [{ ...plan.enemies[0], minions: undefined, ...enemy }],
});
const aidBattle = (s0: BattleState): BattleState => {
  let s = s0;
  const field = activeField(s);
  const skills = s.allySkills ?? [];
  const hasAoe = skills.some((sk) => sk.kind === 'atk');
  const minionIdx = field.findIndex((e, i) => i > 0 && e.hp > 0);
  if (!hasAoe && minionIdx > 0 && !canArm(s) && !s.armed) s = selectTarget(s, minionIdx);
  else if (field[0]?.hp > 0) s = selectTarget(s, 0);
  for (let i = 0; i < skills.length; i++) {
    if (!canUseAllySkill(s, i) || skills[i].armed) continue;
    if (skills[i].kind === 'hp' && s.partyHp > s.team.maxHp * 0.72) continue;
    const res = useAllySkill(s, i);
    if (res && res.event.action !== 'noop') s = res.state;
  }
  if (canArm(s)) s = armSpecial(s);
  return s;
};
const wallPlan = (tile: WallTile, opts: { dan?: number; thrill?: boolean; seed?: number } = {}) => buildWall(seededRng(opts.seed ?? 7), { dan: opts.dan ?? 5, tile, thrill: opts.thrill });

describe('かべの 数字（しま・つよさ・リベンジ）', () => {
  it('しまの「かべの もと」: 全10しま 順番どおりに あがる。おおモヤの 比率は しまごと', () => {
    const ORDER = [1, 10, 5, 2, 3, 4, 6, 7, 8, 9];
    expect([1, 10, 5, 2, 3].map((d) => WALL_BASE[d].hp)).toEqual([520, 900, 1180, 1450, 1620]);
    expect([4, 6, 7, 8, 9].map((d) => WALL_BASE[d].hp)).toEqual([1880, 2120, 2670, 2900, 3170]);
    expect(ORDER.map((dan) => BIG_MOYA_RATIO[dan])).toEqual([[.58, .76], [.46, .56], [.44, .50], [.42, .52], [.38, .46], [.38, .46], [.34, .44], [.34, .44], [.34, .44], [.34, .44]]);
    expect(wallBase(5, 3)).toEqual({ hp: 519, attack: 10, rage: 0 });
    expect(wallBase(5, 6)).toEqual({ hp: 590, attack: 10, rage: 0 });
    expect(wallBase(3, 6)).toMatchObject({ hp: 745, attack: 20 });
    // ③ より ⑥、⑥ より ぬしの モヤが あつい
    for (const d of ORDER) {
      expect(wallBase(d, 3).hp).toBeLessThan(wallBase(d, 6).hp);
      expect(wallBase(d, 6).hp).toBeLessThanOrEqual(wallBase(d, 7).hp);
    }
  });

  it('ぬし: しまごとの モヤ と、1しゅうごとに ふえる こうげき（いかり）', () => {
    expect(wallBase(5, 7)).toEqual(NUSHI_WALL[5]);
    expect(NUSHI_WALL[1].hp).toBe(520);
    expect(NUSHI_WALL[3].hp).toBe(1620);
    expect(NUSHI_WALL[9].hp).toBe(3170);
    expect(wallRage(5, 7)).toBe(10);
    expect(wallRage(5, 3)).toBe(0);
    expect(wallRage(5, 7, 'easy')).toBeLessThan(wallRage(5, 7));
    expect(wallRage(5, 7, 'hard')).toBeGreaterThan(wallRage(5, 7));
    // まだ 数字の ない しまは いちばん おくの しまと 同じ
    expect(wallBase(11, 7)).toEqual({ hp: 3450, attack: 70, rage: 30 });
    expect(wallBase(19, 6).hp).toBe(Math.round(2950 * 0.46));
  });

  it('5のしまの かべ: リーダーと おともが モヤの 予算を わける', () => {
    expect(wallEnemy(5, 3)).toMatchObject({ hp: 426, attack: 10, big: true, id: 'koinobon', type: 'みず' });
    expect(wallEnemy(5, 6)).toMatchObject({ hp: 484, attack: 10, big: true, id: 'ryusei', type: 'ほのお' });
    expect(wallEnemy(5, 7)).toMatchObject({ hp: 968, attack: 20, big: false, id: 'gotchi' });
    expect(wallEnemy(5, 7).defeatBonus).toBeUndefined();
  });

  it('かべに いる子: ③は しまの ★2、⑥は ★3（ほのお・みず・くさ の子）、ぬしの マスは しまの ぬし', () => {
    for (const d of [1, 5, 2, 10, 3, 4, 6, 7, 8, 9]) {
      expect(['ほのお', 'みず', 'くさ']).toContain(typeOf(wallEnemyId(d, 3)));
      expect(['ほのお', 'みず', 'くさ']).toContain(typeOf(wallEnemyId(d, 6)));
      expect(wallEnemyId(d, 3)).not.toBe(wallEnemyId(d, 6));
    }
    expect(wallEnemyId(1, 7)).toBe('icchi');
    expect(wallEnemyId(5, 7)).toBe('gotchi');
    expect(wallEnemyId(4, 7)).toBe('yocchi');
    expect(wallEnemyId(6, 7)).toBe('rocchi');
    expect(wallEnemyId(7, 7)).toBe('nanacchi');
    expect(wallEnemyId(8, 7)).toBe('hacchi');
    expect(wallEnemyId(9, 7)).toBe('kyucchi');
  });

  it('てきの つよさ 3だんかい: やさしい（モヤ×0.8・こうげき×0.5）／ふつう／やりごたえ（モヤ×1.15・こうげき×1.25）', () => {
    expect((['easy', 'normal', 'hard'] as const).map((difficulty) =>
      buildWall(seededRng(1), { dan: 5, tile: 3, difficulty }).wall?.regen,
    )).toEqual([0.08, 0.10, 0.15]);
    expect(wallEnemy(5, 7, 'easy')).toMatchObject({ hp: 774, attack: 10 });
    expect(wallEnemy(5, 7, 'normal')).toMatchObject({ hp: 968, attack: 20 });
    expect(wallEnemy(5, 7, 'hard')).toMatchObject({ hp: 1113, attack: 25 });
    for (const tile of [3, 6, 7] as const) {
      for (const d of [1, 5, 2, 10, 3, 4, 6, 7, 8, 9]) {
        expect(wallEnemy(d, tile, 'easy').hp).toBeLessThan(wallEnemy(d, tile).hp);
        expect(wallEnemy(d, tile, 'hard').hp).toBeGreaterThan(wallEnemy(d, tile).hp);
        expect(wallEnemy(d, tile, 'easy').attack).toBeLessThanOrEqual(wallEnemy(d, tile).attack);
        expect(wallEnemy(d, tile, 'hard').attack).toBeGreaterThanOrEqual(wallEnemy(d, tile).attack);
      }
    }
  });

  it('リベンジ: 負けるたびに モヤが うすく なる（ふつう −8%/回・さいだい −24%。やさしい −12%・やりごたえ −5%）', () => {
    expect([0, 1, 2, 3, 4, 9].map((n) => revengeCut(n))).toEqual([0, 0.08, 0.16, 0.24, 0.24, 0.24]);
    expect([1, 2, 3, 5].map((n) => revengeCut(n, 'easy'))).toEqual([0.12, 0.24, 0.36, 0.36]);
    expect([1, 2, 3, 5].map((n) => revengeCut(n, 'hard'))).toEqual([0.05, 0.1, 0.15, 0.15]);
    expect(revengeCut(-3)).toBe(0);
    expect(revengeCut(Number.NaN)).toBe(0);
    // モヤだけ うすく なる（こうげきは そのまま）
    expect(wallEnemy(5, 7, 'normal', 1)).toMatchObject({ hp: 891, attack: 20 });
    expect(wallEnemy(5, 7, 'normal', 3)).toMatchObject({ hp: 736, attack: 20 });
    expect(wallEnemy(5, 7, 'normal', 8).hp).toBe(wallEnemy(5, 7, 'normal', 3).hp);
  });

  it('はじめて かった ごほうび: ③で ★2 の子が なかまに なる', () => {
    expect(WALL_REWARD[3]).toEqual({ mon: true });
    expect(WALL_REWARD[6]).toEqual({ mon: false });
    expect(WALL_REWARD[7]).toEqual({ mon: false });
    expect([3, 6, 7].map((t) => wallName(t as WallTile))).toEqual(['おおモヤ③', 'おおモヤ⑥', 'ぬし']);
    expect([0, 3, 6, 7, 8, '3'].map(isWallTile)).toEqual([false, true, true, true, false, false]);
  });

  it('かべの すすみ: ③ → ⑥ → ぬし の順。ぬしを たおした しまは ぜんぶ かっている', () => {
    expect(nextWallTile({ bossDefeated: false })).toBe(3);
    expect(nextWallTile({ bossDefeated: false, wall3: true })).toBe(6);
    expect(nextWallTile({ bossDefeated: false, wall3: true, wall6: true })).toBe(7);
    expect(nextWallTile({ bossDefeated: true })).toBeNull();
    expect(wallWon({ bossDefeated: false }, 3)).toBe(false);
    expect(wallWon({ bossDefeated: false, wall3: true }, 3)).toBe(true);
    expect(wallWon({ bossDefeated: false, wall3: true }, 6)).toBe(false);
    expect(wallWon({ bossDefeated: false, wall6: true }, 3)).toBe(true);
    expect(wallWon({ bossDefeated: false, wall3: true, wall6: true }, 7)).toBe(false);
    expect([3, 6, 7].map((t) => wallWon({ bossDefeated: true }, t as WallTile))).toEqual([true, true, true]);
  });
});

describe('かべバトルの 出題（いつも ぜんぶ 出る）', () => {
  it('おおモヤ③⑥: だん×1〜×9 を 1回ずつ（9問・3たく）。さいごの 問題は ×6〜×9。てきは 1体', () => {
    for (const tile of [3, 6] as const) {
      for (let seed = 1; seed <= 40; seed++) {
        const plan = buildWall(seededRng(seed), { dan: 5, tile });
        expect(plan.questions).toHaveLength(9);
        expect(plan.questions.map((q) => q.b).sort((a, b) => a - b)).toEqual([...MULTIPLIERS]);
        expect(plan.questions.every((q) => q.a === 5 && q.answer === 5 * q.b && q.choices.length === 3 && q.choices.includes(q.answer))).toBe(true);
        expect(plan.questions[8].b).toBeGreaterThanOrEqual(6);
        expect(plan.enemies).toHaveLength(1);
        expect(plan.attackEvery).toBe(2);
        expect(plan.wall).toEqual({ regen: 0.10, thrill: false });
      }
    }
  });

  it('出題は つよさの せっていにも リベンジにも スリルにも よらない', () => {
    const base = buildWall(seededRng(3), { dan: 2, tile: 6 });
    for (const opts of [{ difficulty: 'easy' as const }, { difficulty: 'hard' as const }, { losses: 3 }, { thrill: true }]) {
      expect(buildWall(seededRng(3), { dan: 2, tile: 6, ...opts }).questions).toEqual(base.questions);
    }
    expect(buildWall(seededRng(3), { dan: 2, tile: 6, thrill: true }).wall).toEqual({ regen: 0.10, thrill: true });
  });

  it('ぬし: 1しゅうめは ×1〜×9 を 1回ずつ（4たく）。そのあとも 1しゅうごとに ぜんぶ 出て、同じ 問題は つづかない', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const plan = buildWall(seededRng(seed), { dan: 3, tile: 7 });
      expect(plan.wall).toEqual({ regen: 0.10, thrill: false, nushi: true, rage: wallRage(3, 7) });
      expect(plan.questions).toHaveLength(9 * NUSHI_LAPS);
      expect(plan.questions.every((q) => q.choices.length === 4 && q.choices.includes(q.answer))).toBe(true);
      const bs = plan.questions.map((q) => q.b);
      expect(bs.slice(0, 9).sort((a, b) => a - b)).toEqual([...MULTIPLIERS]);
      expect(bs[8]).toBeGreaterThanOrEqual(6);
      // どの だんも 同じ 回数だけ 出る
      for (const b of MULTIPLIERS) expect(bs.filter((x) => x === b)).toHaveLength(NUSHI_LAPS);
      // となりどうしで 同じ 問題は 出ない
      bs.slice(1).forEach((b, i) => expect(b).not.toBe(bs[i]));
    }
  });
});

describe('おおモヤの かべ（9問しょうぶ）', () => {
  it('9問目までに モヤを 0 に できたら かち。問題は 9問 ぜんぶ 出る', () => {
    const s = playOut(createBattle('boss', planWith(wallPlan(3), { hp: 100, attack: 5 }), SOLO_TEAM));
    expect(s).toMatchObject({ finished: true, won: true, cleared: 1 });
    expect(s.results).toHaveLength(9);
    expect(s.results.map((r) => r.b).sort((a, b) => a - b)).toEqual([...MULTIPLIERS]);
  });

  it('とちゅうで モヤが 0 に なったら「ふらふら」（こうげきは もう こない）。さいごの 問題で みんなで フィニッシュ', () => {
    let s = createBattle('boss', planWith(wallPlan(3), { hp: 5, attack: 5 }), SOLO_TEAM);
    const first = hit(s);
    expect(first.event).toMatchObject({ dizzied: true, enemyDefeated: false, lost: false });
    expect(first.state).toMatchObject({ finished: false, dizzy: true });
    s = first.state;
    while (!isLastQuestion(s)) {
      const r = hit(s);
      expect(r.event.attack).toBeNull();
      s = r.state;
    }
    expect(s.partyHp).toBe(SOLO_TEAM.maxHp);
    const last = hit(s);
    expect(last.event).toMatchObject({ enemyDefeated: true, lost: false });
    expect(last.event.special).toMatchObject({ kind: 'finish' });
    expect(last.state).toMatchObject({ finished: true, won: true });
  });

  it('さいごの 問題で かってに はれない: モヤが のこったら「おしい！」で てったい。それでも メダル・きろくは ぜんぶ のこる', () => {
    const start = createBattle('boss', planWith(wallPlan(3), { hp: 99999, attack: 5 }), SOLO_TEAM);
    let s = start;
    let lastEvent: HitEvent | null = null;
    while (!s.finished) {
      const r = hit(s);
      lastEvent = r.event;
      s = r.state;
    }
    expect(lastEvent).toMatchObject({ enemyDefeated: false, lost: true });
    expect(lastEvent!.special).toMatchObject({ kind: 'finish' });
    expect(s).toMatchObject({ finished: true, won: false, cleared: 0 });
    expect(s.results).toHaveLength(9);
    expect(s.results.every((r) => r.firstTryCorrect)).toBe(true);
    // いっぱつ せいかいの メダルは そのまま（負けても へらない）
    expect(s.medalsEarned).toBe(3);
    // のこった モヤは じぶんの こうげきの ぶんだけ へっている（「あと ○○」）
    expect(s.enemies[0].hp).toBeLessThan(99999);
    expect(s.enemies[0].hp).toBeGreaterThan(0);
  });

  it('げんきが 0: はんぶん ふっかつ ＋ てきの モヤが 10% もどる（バトルは さいごまで つづく）', () => {
    let s = createBattle('boss', planWith(wallPlan(6), { hp: 200, attack: 5 }), SOLO_TEAM);
    for (let i = 0; i < 3; i++) s = hit(s).state;
    // 4問目の あとの モヤモヤだまで ダウンさせる
    s = { ...s, enemies: s.enemies.map((e) => ({ ...e, attack: 500 })) };
    const r = hit(s);
    const a = r.event.attack!;
    // もどるのは さいだいの モヤ（200）の 10% ＝ 20
    expect(a).toMatchObject({ down: true, retreat: false, hpAfter: 0, hpRevived: SOLO_TEAM.maxHp / 2, regen: 20 });
    expect(r.event.hpAfter).toBeGreaterThan(0);
    expect(a.enemyHpAfter).toBe(r.event.hpAfter + 20);
    expect(r.state.enemies[0].hp).toBe(r.event.hpAfter + 20);
    expect(r.state).toMatchObject({ finished: false, partyHp: SOLO_TEAM.maxHp / 2, downs: 1, regens: 1 });
    // さいごまで あそべる（9問 ぜんぶ 出る）
    const end = playOut({ ...r.state, enemies: r.state.enemies.map((e) => ({ ...e, attack: 5 })) });
    expect(end.results).toHaveLength(9);
    expect(end.finished).toBe(true);
  });

  it('もどる モヤは さいだいの モヤを こえない', () => {
    let s = createBattle('boss', planWith(wallPlan(6), { hp: 100000, attack: 500 }), SOLO_TEAM);
    s = hit(s).state;
    const r = hit(s);
    expect(r.event.attack!.regen).toBe(100000 - r.event.hpAfter);
    expect(r.state.enemies[0].hp).toBe(100000);
  });

  it('モヤモヤだまは 2問ごと。さいごの 問題の あとは とんでこない', () => {
    let s = createBattle('boss', planWith(wallPlan(3), { hp: 99999, attack: 5 }), SOLO_TEAM);
    const fired: number[] = [];
    while (!s.finished) {
      expect(orbsLit(s)).toBe(s.results.length % 2);
      const r = hit(s);
      if (r.event.attack) fired.push(r.state.results.length);
      s = r.state;
    }
    expect(fired).toEqual([2, 4, 6, 8]);
  });
});

describe('ぬしの かべ（18問）', () => {
  const nushi = (enemy: { hp?: number; attack?: number }, team: TeamStats = SOLO_TEAM, thrill = false) => createBattle('boss', planWith(wallPlan(7, { thrill }), enemy), team);

  it('9問で おわらない: モヤが のこっていれば 10問目からも つづき、モヤが 0 に なった その場で かち', () => {
    // 5のだん 1しゅう（こたえの 合計 225 ＋ ひっさつ）では はれない モヤ
    const s = playOut(nushi({ hp: 400, attack: 0 }));
    expect(s).toMatchObject({ finished: true, won: true, cleared: 1 });
    expect(s.results.length).toBeGreaterThan(9);
    expect(s.enemies[0].hp).toBe(0);
    // さいしょの 9問は ×1〜×9 が 1回ずつ
    expect(s.results.slice(0, 9).map((r) => r.b).sort((a, b) => a - b)).toEqual([...MULTIPLIERS]);
  });

  it('1しゅうめの とちゅうで モヤが 0: ふらふらに なって、9問目の「みんなで フィニッシュ」で かち（9問は ぜんぶ 出る）', () => {
    let s = nushi({ hp: 10, attack: 5 });
    const first = hit(s);
    expect(first.event).toMatchObject({ dizzied: true, enemyDefeated: false });
    s = first.state;
    expect(isLastQuestion(s)).toBe(false);
    while (!isLastQuestion(s)) s = hit(s).state;
    expect(s.results).toHaveLength(8);
    const last = hit(s);
    expect(last.event.special).toMatchObject({ kind: 'finish' });
    expect(last.state).toMatchObject({ finished: true, won: true });
    expect(last.state.results).toHaveLength(9);
  });

  it('ふつうの ぬしでも 1回目で ふっかつ、2回目で てったい。メダル・きろくは のこる', () => {
    let s = nushi({ hp: 99999, attack: 500 });
    s = hit(s).state;
    const first = hit(s);
    expect(first.event.attack).toMatchObject({ down: true, retreat: false, hpRevived: 50 });
    s = hit(first.state).state;
    const r = hit(s);
    expect(r.event.attack).toMatchObject({ down: true, retreat: true, hpAfter: 0, hpRevived: 0, regen: 0 });
    expect(r.event).toMatchObject({ enemyDefeated: false, lost: false });
    expect(r.state).toMatchObject({ finished: true, won: false, partyHp: 0, downs: 2 });
    expect(r.state.results).toHaveLength(4);
    expect(r.state.medalsEarned).toBeGreaterThanOrEqual(2);
    expect(() => answer(r.state, 1)).toThrow();
  });

  it('いかり: 1しゅう（9問）ごとに こうげきが つよく なる（まもる だけでは かてない）', () => {
    const tank: TeamStats = { ...SOLO_TEAM, maxHp: 100000 };
    let s = nushi({ hp: 999999, attack: 20 }, tank);
    expect(s.wall).toMatchObject({ nushi: true, rage: 10 });
    const raws: number[] = [];
    for (let i = 0; i < 18; i++) {
      expect(rageLevel(s)).toBe(Math.floor(i / 9));
      const r = hit(s);
      if (r.event.attack) raws.push(r.event.attack.raw);
      s = r.state;
    }
    expect(raws).toEqual([20, 20, 20, 20, 30, 30, 30, 30]);
    expect(s).toMatchObject({ finished: true, won: false, questionLimitReached: true });
  });

  it('18問目でモヤが残ると、問題を繰り返さず撤退してメダルを持ち帰る', () => {
    const tank: TeamStats = { ...SOLO_TEAM, maxHp: 10_000_000 };
    const s = playOut(nushi({ hp: 10_000_000, attack: 0 }, tank));
    expect(s).toMatchObject({ finished: true, won: false, questionLimitReached: true, questionIndex: 17 });
    expect(s.results).toHaveLength(18);
    expect(s.medalsEarned).toBeGreaterThan(0);
  });

  it('壁では相性と防御を重ねても素攻撃の35%が通る', () => {
    const guard = { ...SOLO_TEAM, maxHp: 1000, defense: 100 };
    const state = nushi({ hp: 99999, attack: 80 }, guard);
    expect(hit(hit(state).state).event.attack).toMatchObject({ raw: 80, damage: 28 });
  });

  it('そだてていないと げんきが つきる・そだてて ぞくせいを 合わせると たおしきれる（5のしま・ふつう）', () => {
    const run = (party: string[], partner: PartnerKey, evolved: boolean, seed: number) => {
      const rng = seededRng(seed);
      const plan = buildWall(rng, { dan: 5, tile: 7 });
      let s = createBattle('boss', plan, teamStats(party, evolved, undefined, PARTNERS[partner].type, unitOf(5),
        party.length ? { weapon: 'stick', shield: 'shell-shield', charm: 'life' } : {}, Object.fromEntries(party.map((id) => [id, 2]))));
      let guard = 0;
      while (!s.finished && guard++ < 500) {
        s = aidBattle(s);
        // 85% いっぱつ せいかい（まちがえたら 1回 やりなおす）
        if (s.misses === 0 && rng() > 0.85) s = miss(s).state;
        else s = answer(s, currentQuestion(s).answer, { elapsedMs: rng() < 0.4 ? 2000 : 8000, quickThresholdMs: 4000 }).state;
      }
      return s;
    };
    const wins = (party: string[], evolved: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 60; seed++) if (run(party, 'fire', evolved, seed).won) n++;
      return n / 60;
    };
    // なかまなし: ほぼ かてない（げんきが つきる）
    expect(wins([], false)).toBeLessThan(0.1);
    // ★3 ＋ ★2 を そだてた パーティ: たいてい たおしきれる
    expect(wins(['ryusei', 'koinobon'], true)).toBeGreaterThan(0.6);
    // どの バトルも かならず おわる（ながびかない）
    for (let seed = 1; seed <= 30; seed++) {
      const s = run(['tebukuron', 'chikutan'], 'water', true, seed);
      expect(s.finished).toBe(true);
      expect(s.results.length).toBeLessThanOrEqual(9 * NUSHI_LAPS);
    }
  });

  it('9のしま ぬし キュッチ: なかまなしは 0%、★4 でんせつ＋◎みず パーティで しっかり たおせる', () => {
    const run9 = (party: string[], partner: PartnerKey, evolved: boolean, seed: number) => {
      const rng = seededRng(seed);
      const plan = buildWall(rng, { dan: 9, tile: 7 });
      let s = createBattle('boss', plan, teamStats(party, evolved, undefined, PARTNERS[partner].type, unitOf(9),
        party.length ? { weapon: 'ice-hammer', shield: 'dragon-shield', charm: 'life' } : {}, Object.fromEntries(party.map((id) => [id, 5]))));
      let guard = 0;
      while (!s.finished && guard++ < 500) {
        s = aidBattle(s);
        if (s.misses === 0 && rng() > 0.85) s = miss(s).state;
        else s = answer(s, currentQuestion(s).answer, { elapsedMs: rng() < 0.4 ? 2000 : 8000, quickThresholdMs: 4000 }).state;
      }
      return s;
    };
    const wins9 = (party: string[], partner: PartnerKey, evolved: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 60; seed++) if (run9(party, partner, evolved, seed).won) n++;
      return n / 60;
    };
    expect(wins9([], 'fire', false)).toBe(0);
    expect(wins9(['uzumaking', 'suishou'], 'water', true)).toBeGreaterThan(0.8);
  });
});

describe('かべの スリル（じかん＆まちがい）', () => {
  it('まちがえると モヤモヤだまが 1つ すすむ（1問に 1回まで）。こうげきが 1問 早まる', () => {
    let s = createBattle('boss', planWith(wallPlan(3, { thrill: true }), { hp: 99999, attack: 20 }), SOLO_TEAM);
    expect(orbsLit(s)).toBe(0);
    const m1 = miss(s);
    expect(m1.event).toMatchObject({ type: 'miss', orbAdvanced: true, orbs: 1 });
    expect(m1.state.partyHp).toBe(SOLO_TEAM.maxHp - 10);
    // 同じ 問題で もういちど まちがえても、それ以上は すすまない
    const m2 = miss(m1.state);
    expect(m2.event).toMatchObject({ orbAdvanced: false, orbs: 1 });
    // やりなおしの 正解で 2つめが ついて、1問目の あとに とんでくる
    const h = hit(m2.state);
    expect(h.event.attack).toMatchObject({ raw: 20, down: false });
    expect(h.state.results).toHaveLength(1);
    expect(orbsLit(h.state)).toBe(0);
    // 次は また 2問ぶん ためてから
    s = hit(h.state).state;
    expect(orbsLit(s)).toBe(1);
    const h3 = hit(s);
    expect(h3.event.attack).not.toBeNull();
  });

  it('ふつうでは スリル OFF でも まちがいで すすむが、ちからは ためない', () => {
    const off = createBattle('boss', planWith(wallPlan(3), { hp: 99999, attack: 20 }), SOLO_TEAM);
    const m = miss(off);
    expect(m.event).toMatchObject({ orbAdvanced: true, orbs: 1 });
    expect(hit(m.state).event.attack).not.toBeNull();
    const adventure = createBattle('adventure', buildAdventure(initialMastery(), seededRng(1)), SOLO_TEAM);
    expect(miss(adventure).event).toMatchObject({ orbAdvanced: true, orbs: 1 });
    expect(canCharge(adventure)).toBe(false);
    expect(chargeUp(adventure)).toBe(adventure);
    expect(canCharge(off)).toBe(false);
    expect(chargeUp(off)).toBe(off);
  });

  it('かんがえこむと「ちからを ためてる…！」: さいだい 2だんかい。次の こうげきが +5 / +10 されて、うったら もどる', () => {
    let s = createBattle('boss', planWith(wallPlan(6, { thrill: true }), { hp: 99999, attack: 20 }), SOLO_TEAM);
    expect(canCharge(s)).toBe(true);
    s = chargeUp(s);
    expect(s.charge).toBe(1);
    s = chargeUp(s);
    expect(s.charge).toBe(2);
    expect(canCharge(s)).toBe(false);
    expect(chargeUp(s)).toBe(s);
    expect(CHARGE_MAX).toBe(2);
    expect(CHARGE_SECONDS).toBe(18);
    s = hit(s).state;
    // ためた ちからは 次の こうげきまで のこる
    expect(s.charge).toBe(2);
    const r = hit(s);
    expect(r.event.attack).toMatchObject({ raw: 30, charge: 2, chargeBonus: 10 });
    expect(r.state.charge).toBe(0);
    // 1だんかい だけ なら +5
    s = chargeUp(r.state);
    s = hit(s).state;
    expect(hit(s).event.attack).toMatchObject({ raw: 25, charge: 1, chargeBonus: 5 });
  });

  it('ためた ちからは しまの たんいに そろう（2のしまは +5 / +10）', () => {
    const team = teamStats([], false, undefined, 'ほのお', unitOf(2));
    let s = createBattle('boss', planWith(wallPlan(3, { dan: 2, thrill: true }), { hp: 99999, attack: 8 }), team);
    s = chargeUp(chargeUp(s));
    s = hit(s).state;
    expect(hit(s).event.attack).toMatchObject({ raw: 18, chargeBonus: 10 });
  });

  it('さいごの 問題は ためない。ふらふらの 時は ためず 誤答でも すすまない', () => {
    let s = createBattle('boss', planWith(wallPlan(3, { thrill: true }), { hp: 99999, attack: 0 }), SOLO_TEAM);
    while (!isLastQuestion(s)) s = hit(s).state;
    expect(canCharge(s)).toBe(false);
    expect(miss(s).event.orbAdvanced).toBe(true);
    let d = createBattle('boss', planWith(wallPlan(3, { thrill: true }), { hp: 5, attack: 20 }), SOLO_TEAM);
    d = hit(d).state;
    expect(d.dizzy).toBe(true);
    expect(canCharge(d)).toBe(false);
    expect(miss(d).event.orbAdvanced).toBe(false);
  });

  it('やさしいは スリル ON でも カウンターなしで 9問こたえられる', () => {
    let s = createBattle('boss', { ...planWith(wallPlan(6, { thrill: true }), { hp: 99999, attack: 20 }), difficulty: 'easy' }, SOLO_TEAM);
    while (!s.finished) {
      // まちがい・ためる だけでは げんきは へらない（へるのは モヤモヤだまが とんできた時だけ）
      const m = miss(s).state;
      expect(m.partyHp).toBe(s.partyHp);
      const c = chargeUp(m);
      expect(c.partyHp).toBe(s.partyHp);
      s = hit(c).state;
    }
    expect(s.results).toHaveLength(9);
    expect(s.results.map((r) => r.b).sort((a, b) => a - b)).toEqual([...MULTIPLIERS]);
    expect(s.results.every((r) => !r.firstTryCorrect)).toBe(true);
  });

  it('スリル ON の「ふつう」でも、そだてた パーティなら 5のしま ぬしを たおしきれる（そだてていないと かてない）', () => {
    const run = (party: string[], evolved: boolean, seed: number) => {
      const rng = seededRng(seed);
      const plan = buildWall(rng, { dan: 5, tile: 7, difficulty: 'normal', thrill: true });
      let s = createBattle('boss', plan, teamStats(party, evolved, undefined, PARTNERS.fire.type, unitOf(5),
        party.length ? { weapon: 'stick', shield: 'shell-shield', charm: 'life' } : {}, Object.fromEntries(party.map((id) => [id, 2]))));
      let guard = 0;
      while (!s.finished && guard++ < 500) {
        s = aidBattle(s);
        if (s.misses === 0 && rng() > 0.85) s = miss(s).state;
        else s = answer(s, currentQuestion(s).answer, { elapsedMs: rng() < 0.4 ? 2000 : 8000, quickThresholdMs: 4000 }).state;
      }
      return s;
    };
    const wins = (party: string[], evolved: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 60; seed++) if (run(party, evolved, seed).won) n++;
      return n / 60;
    };
    expect(wins([], false)).toBeLessThan(0.1);
    expect(wins(['ryusei', 'gokakun'], true)).toBeGreaterThan(0.6);
  });
});

describe('かべの 予報 と おすすめ', () => {
  const team = (party: string[], partner: PartnerKey = 'fire', evolved = true, dan = 5) => teamStats(party, evolved, undefined, PARTNERS[partner].type, unitOf(dan));

  it('予報は 3だんかい（いけそう！／いい しょうぶ！／まだ つよい…）。そだてるほど よく なる', () => {
    expect(FORECAST_LABEL).toEqual({ good: 'いけそう！', even: 'いい しょうぶ！', hard: 'まだ つよい…' });
    const enemy = wallBase(5, 6);
    const solo = forecastWall(team([], 'fire', false), enemy, 5);
    const two = forecastWall(team(['hitoden', 'hanago'], 'fire', false), enemy, 5);
    const strong = forecastWall(team(['ryusei', 'koinobon']), enemy, 5);
    expect(solo.level).toBe('hard');
    expect(strong.level).toBe('good');
    expect(solo.ratio).toBeLessThan(two.ratio);
    expect(two.ratio).toBeLessThan(strong.ratio);
    expect(strong.hp).toBe(enemy.hp);
  });

  it('リベンジ（うすい モヤ）・やさしい では 予報が よく なる', () => {
    const t = team(['hitoden', 'hanago'], 'fire', false);
    const r = [0, 1, 2, 3].map((n) => forecastWall(t, wallEnemy(5, 6, 'normal', n), 5).ratio);
    expect(r).toEqual(r.slice().sort((a, b) => a - b));
    expect(r[3]).toBeGreaterThan(r[0]);
    expect(forecastWall(t, wallEnemy(5, 6, 'easy'), 5).ratio).toBeGreaterThan(r[0]);
    expect(forecastWall(t, wallEnemy(5, 6, 'hard'), 5).ratio).toBeLessThan(r[0]);
  });

  it('いっぱつ せいかいの みこみは ほうせきが ひかるほど 高い', () => {
    const m = initialMastery();
    expect(expectedAccuracy(m)).toBeCloseTo(0.6);
    const lv = (level: 0 | 1 | 2) => Object.fromEntries(MULTIPLIERS.map((b) => [b, { ...m[b], level }]));
    expect(expectedAccuracy(lv(1))).toBeCloseTo(0.8);
    expect(expectedAccuracy(lv(2))).toBeCloseTo(0.95);
    const t = team(['hitoden', 'hanago']);
    expect(forecastWall(t, wallEnemy(5, 3), 5, 0.95).ratio).toBeGreaterThan(forecastWall(t, wallEnemy(5, 3), 5, 0.6).ratio);
  });

  it('ぬしの 予報: げんきが つきる までに へらせる モヤで みこむ（まもり・こうげきの どちらも きく）', () => {
    const enemy = wallEnemy(5, 7);
    const minions = buildWall(seededRng(1), { dan: 5, tile: 7 }).enemies[0].minions;
    const rage = { rage: wallRage(5, 7) };
    const solo = forecastWall(team([], 'fire', false), enemy, 5, 0.85, undefined, rage, minions);
    const strong = forecastWall(team(['ryusei', 'koinobon']), enemy, 5, 0.85, undefined, rage, minions);
    expect(solo.level).toBe('hard');
    expect(strong.level).not.toBe('hard');
    expect(strong.ratio).toBeGreaterThan(solo.ratio * 1.5);
    expect(forecastWall(team(['ryusei', 'koinobon']), wallEnemy(5, 7, 'easy'), 5, 0.85, undefined, { rage: wallRage(5, 7, 'easy') }).level).toBe('good');
    // いかりが つよいほど きびしい
    const calm = forecastWall(team(['hitoden', 'hanago']), enemy, 5, 0.85, undefined, { rage: 0 });
    const angry = forecastWall(team(['hitoden', 'hanago']), enemy, 5, 0.85, undefined, { rage: 30 });
    expect(angry.ratio).toBeLessThan(calm.ratio);
  });

  it('複数敵の予報では、リーダーを倒した攻撃の余りがおともに届く', () => {
    const forecast = forecastWall(
      SOLO_TEAM, { hp: 45, attack: 500 }, 5, 0,
      undefined, null, [{ hp: 90, attack: 5, attackEvery: 4 }],
    );
    expect(forecast).toMatchObject({ hp: 135, expected: 300, downs: 0 });
  });

  it('りゆうは 1ぎょう: いちばん ききそうな ことを いう', () => {
    const enemy = { ...wallEnemy(5, 3), hp: 600 }; // みず
    const hints = { emptySlot: false, canEvolve: false, revenge: 0 };
    const weak = forecastWall(team([], 'fire', false), enemy, 5);
    expect(forecastReason(weak, enemy.type, { ...hints, emptySlot: true })).toBe('なかまを 2ひき つれて いこう！');
    expect(forecastReason(weak, enemy.type, hints)).toBe('◎ くさの なかまが いると つよいよ');
    const good = forecastWall(team(['hanago', 'koinobon'], 'grass'), wallEnemy(5, 3, 'easy', 3), 5);
    expect(good.level).toBe('good');
    expect(forecastReason(good, enemy.type, hints)).toBe('◎ とくいな なかまの ついげきが 2ばい！');
    for (const f of [weak, good]) expect(forecastReason(f, enemy.type, hints)).not.toContain('\n');
  });

  it('おすすめ: かべに ◎ とくいな子を えらぶ（ついげき 2ばい・ガード）', () => {
    const collection = has({ hitoden: 1, tebukuron: 1, hanago: 1, chikutan: 1, tentogo: 1 });
    // 5のしま ⑥は ほのお → みず（ヒトデン）
    const p6 = recommendForWall(collection, PARTY_POOL, { dan: 5, enemy: wallEnemy(5, 6), evolved: false, partnerType: 'ほのお' });
    expect(p6).toContain('hitoden');
    // えらんだ ふたりは、もっている どの ふたりよりも 予報が いい
    const best = forecastWall(team(p6, 'fire', false), wallEnemy(5, 6), 5).ratio;
    const ids = Object.keys(collection);
    for (const a of ids) for (const b of ids) if (a < b) expect(forecastWall(team([a, b], 'fire', false), wallEnemy(5, 6), 5).ratio).toBeLessThanOrEqual(best + 1e-9);
  });

  it('おすすめ: 1ぴきしか いなければ その子。だれも いなければ から', () => {
    expect(recommendForWall(has({ hanago: 1 }), PARTY_POOL, { dan: 5, enemy: wallEnemy(5, 3), evolved: false })).toEqual(['hanago']);
    expect(recommendForWall({}, PARTY_POOL, { dan: 5, enemy: wallEnemy(5, 3), evolved: false })).toEqual([]);
  });
});
