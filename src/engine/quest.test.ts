import { describe, expect, it } from 'vitest';
import { rarityOf, WILD_5 } from '../data/monsters';
import { initialMastery } from './mastery';
import {
  advanceSugoroku,
  adventureTierForNode,
  BOSS_TILE,
  diceForBattle,
  isBlockedAtWall,
  isSugorokuBranch,
  isSugorokuNodeId,
  MAX_POINTS,
  masteryPoints,
  migrateSugorokuNode,
  needsBranchChoice,
  pickSugorokuAlly,
  POINTS_PER_STEP,
  QUEST_STEPS,
  questCleared,
  questPosition,
  questTiles,
  rollDice,
  stepsToGoal,
  SUGOROKU_BOARD,
  SUGOROKU_EDGES,
  SUGOROKU_GOAL,
  SUGOROKU_MAP,
  SUGOROKU_START,
  sugorokuNodeState,
  tileKind,
} from './quest';
import { seededRng } from './rng';
import { MULTIPLIERS, type Mastery, type MasteryMap } from './types';

/** かける数 1〜9 の おぼえ度を ならべて 作る。 */
function mastery(levels: Mastery[]): MasteryMap {
  const m = initialMastery();
  levels.forEach((level, i) => {
    m[i + 1] = { ...m[i + 1], level, levelSession: level ? 1 : 0, seen: level ? 1 : 0, correct: level ? 1 : 0 };
  });
  return m;
}

/** おぼえ度の 合計が points に なる おぼえ度（前から 2, 2, … と うめる）。 */
function withPoints(points: number): MasteryMap {
  const levels: Mastery[] = [];
  let rest = points;
  for (let i = 0; i < MULTIPLIERS.length; i++) {
    const level = Math.min(2, rest) as Mastery;
    levels.push(level);
    rest -= level;
  }
  return mastery(levels);
}

describe('ぼうけんマップ: マスの ならび', () => {
  it('とびいし → ぼうけん 6マス（3つめ と 6つめ は おおモヤ）→ ぬし の 8マス', () => {
    expect(QUEST_STEPS).toBe(6);
    expect(BOSS_TILE).toBe(7);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(tileKind)).toEqual(['stones', 'adventure', 'adventure', 'moya', 'adventure', 'adventure', 'moya', 'boss']);
  });

  it('おぼえ度の 合計は 0〜18（ほうせき 9こ × 2）', () => {
    expect(MAX_POINTS).toBe(18);
    expect(masteryPoints(initialMastery())).toBe(0);
    expect(masteryPoints(mastery([2, 2, 1, 1, 0, 0, 0, 0, 0]))).toBe(6);
    expect(masteryPoints(withPoints(18))).toBe(18);
    // かけた 問題が あっても こわれない
    expect(masteryPoints({})).toBe(0);
  });
});

describe('ぼうけんマップ: コマの すすみかた', () => {
  it('おぼえ度が 3 ふえるごとに 1マス。ぬしの 前（6マスめ）は ほうせきが 9こ そろった時 だけ', () => {
    expect(POINTS_PER_STEP).toBe(3);
    const cleared = Array.from({ length: MAX_POINTS + 1 }, (_, p) => questCleared(withPoints(p), false));
    expect(cleared).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6]);
  });

  it('ぬしバトルが ひらいていれば、ほうせきが うすく なっても ぬしの 前の まま', () => {
    expect(questCleared(withPoints(18), true)).toBe(6);
    expect(questCleared(withPoints(11), true)).toBe(6);
    expect(questCleared(initialMastery(), true)).toBe(6);
  });

  it('いちど すすんだ マスからは もどらない（best を おぼえている）', () => {
    // 4マス クリアした あと、まちがえて 合計が 10 に さがった
    expect(questCleared(withPoints(10), false)).toBe(3);
    expect(questCleared(withPoints(10), false, 4)).toBe(4);
    // すすんだ時は 先へ
    expect(questCleared(withPoints(15), false, 4)).toBe(5);
    // best だけでは ぬしの 前には 行けない（ぬしは ほうせき 9こ で ひらく）
    expect(questCleared(withPoints(10), false, 6)).toBe(5);
    // おかしな 数は 0 あつかい
    expect(questCleared(initialMastery(), false, -3)).toBe(0);
    expect(questCleared(initialMastery(), false, 2.9)).toBe(2);
  });

  it('コマは「つぎに ちょうせんする マス」に 立つ。6マス クリアで ぬし', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(questPosition)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(questPosition(99)).toBe(BOSS_TILE);
    expect(questPosition(-1)).toBe(1);
  });

  it('はじめての ぼうけん（9問 ぜんぶ いっぱつ ＝ 合計 9）で 3マス、次の日 ぜんぶ ひかって ぬしの 前', () => {
    expect(questPosition(questCleared(mastery([1, 1, 1, 1, 1, 1, 1, 1, 1]), false))).toBe(4);
    expect(questPosition(questCleared(mastery([2, 2, 2, 2, 2, 2, 2, 2, 2]), false))).toBe(BOSS_TILE);
  });
});

describe('ぼうけんマップ: マスの ようす', () => {
  const states = (cleared: number, bossDefeated = false) => questTiles(cleared, bossDefeated).map((t) => t.state);

  it('とびいしは いつでも あそべる。いまの マスは 1つだけ ひかる', () => {
    expect(states(0)).toEqual(['done', 'now', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead', 'ahead']);
    expect(states(3)).toEqual(['done', 'done', 'done', 'done', 'now', 'ahead', 'ahead', 'ahead']);
    expect(states(5)).toEqual(['done', 'done', 'done', 'done', 'done', 'done', 'now', 'ahead']);
    for (let cleared = 0; cleared <= QUEST_STEPS; cleared++) {
      expect(states(cleared).filter((s) => s === 'now')).toHaveLength(1);
    }
  });

  it('6マス クリアで ぬしが ひかる。たおした あとは ぜんぶ クリア（どの マスも また あそべる）', () => {
    expect(states(6)).toEqual(['done', 'done', 'done', 'done', 'done', 'done', 'done', 'now']);
    expect(states(6, true)).toEqual(['done', 'done', 'done', 'done', 'done', 'done', 'done', 'done']);
  });

  it('マスの しゅるいと ばんごうは かわらない', () => {
    const tiles = questTiles(2, false);
    expect(tiles.map((t) => t.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(tiles.map((t) => t.kind)).toEqual(['stones', 'adventure', 'adventure', 'moya', 'adventure', 'adventure', 'moya', 'boss']);
  });

  it('見るだけ: おぼえ度を 書きかえない', () => {
    const m = mastery([2, 1, 1, 0, 0, 0, 0, 0, 0]);
    const copy = JSON.parse(JSON.stringify(m)) as MasteryMap;
    questCleared(m, false, 3);
    masteryPoints(m);
    expect(m).toEqual(copy);
  });
});

describe('ぼうけんマップ: かべ（おおモヤ③・⑥は かつまで こえられない）', () => {
  const none = { wall3: false, wall6: false };
  const w3 = { wall3: true, wall6: false };
  const w6 = { wall3: true, wall6: true };

  it('おおモヤ③に かつまで コマは ③で とまる（おぼえ度が どれだけ あっても）', () => {
    expect(Array.from({ length: MAX_POINTS + 1 }, (_, p) => questCleared(withPoints(p), false, 0, none))).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2]);
    expect(questCleared(withPoints(18), true, 0, none)).toBe(2);
    expect(questPosition(questCleared(withPoints(18), true, 0, none))).toBe(3);
  });

  it('③に かつと ④へ。おおモヤ⑥に かつまで ⑥で とまる', () => {
    // かった かべより 手前には もどらない（おぼえ度が 少なくても ④に 立つ）
    expect(questCleared(initialMastery(), false, 0, w3)).toBe(3);
    expect(questCleared(withPoints(12), false, 0, w3)).toBe(4);
    expect(questCleared(withPoints(15), false, 0, w3)).toBe(5);
    expect(questCleared(withPoints(18), true, 0, w3)).toBe(5);
    expect(questPosition(questCleared(withPoints(18), true, 0, w3))).toBe(6);
    // すすんだ マスは おぼえている
    expect(questCleared(withPoints(6), false, 5, w3)).toBe(5);
  });

  it('⑥に かつと ぬしの 前へ。ぬしが ひらくのは ほうせきが 9こ そろってから', () => {
    expect(questCleared(withPoints(12), false, 0, w6)).toBe(6);
    expect(questPosition(questCleared(withPoints(12), false, 0, w6))).toBe(BOSS_TILE);
    // ぬしバトルが まだ ひらいていない（bossOpen = false）: ぬしは まだ モヤの 中
    expect(questTiles(6, false, false).at(-1)).toMatchObject({ kind: 'boss', state: 'ahead' });
    expect(questTiles(6, false, true).at(-1)).toMatchObject({ kind: 'boss', state: 'now' });
    expect(questTiles(6, true, true).at(-1)).toMatchObject({ kind: 'boss', state: 'done' });
  });

  it('かべを わたさない時（いままでの よびかた）は いままでどおり', () => {
    expect(questCleared(withPoints(10), false)).toBe(3);
    expect(questCleared(withPoints(18), false)).toBe(6);
  });
});

describe('本格すごろくコース: 18マス・わかれみち・サイコロ・強制ストップ', () => {
  const none = { wall3: false, wall6: false };
  const w3 = { wall3: true, wall6: false };
  const w6 = { wall3: true, wall6: true };

  it('コースは 18ノード・18本の道・スタートから ぬし（14歩目）まで わかれみちが 1か所', () => {
    expect(SUGOROKU_BOARD).toHaveLength(18);
    expect(SUGOROKU_EDGES).toHaveLength(18);
    expect(SUGOROKU_BOARD.filter((n) => n.branch === 'safe').map((n) => n.id)).toEqual(['n6a', 'n7a', 'n8a']);
    expect(SUGOROKU_BOARD.filter((n) => n.branch === 'bold').map((n) => n.id)).toEqual(['n6b', 'n7b', 'n8b']);
    expect(SUGOROKU_MAP.n5.nextByBranch).toEqual({ safe: 'n6a', bold: 'n6b' });
    expect(stepsToGoal(SUGOROKU_START)).toBe(14);
    expect(stepsToGoal(SUGOROKU_GOAL)).toBe(0);
    expect(isSugorokuNodeId('n7b')).toBe(true);
    expect(isSugorokuNodeId('n99')).toBe(false);
    expect(isSugorokuBranch('safe')).toBe(true);
    expect(isSugorokuBranch('bold')).toBe(true);
    expect(isSugorokuBranch('other')).toBe(false);
  });

  it('サイコロ獲得: 1ぼうけん（12問）で +1、ノーミス（全問一発正解）で +2、かべ・ぬし戦では 0', () => {
    expect(diceForBattle('adventure', 12, 11)).toBe(1);
    expect(diceForBattle('adventure', 12, 0)).toBe(1);
    expect(diceForBattle('adventure', 12, 12)).toBe(2);
    expect(diceForBattle('boss', 9, 9)).toBe(0);
    expect(diceForBattle('adventure', 0, 0)).toBe(0);
  });

  it('サイコロの出目は 1〜3 が ぜんぶ 出る', () => {
    const rng = seededRng(42);
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const r = rollDice(rng);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(3);
      seen.add(r);
    }
    expect(seen).toEqual(new Set([1, 2, 3]));
  });

  it('おおモヤ①(n5)・おおモヤ②(n10)・ぬし(n14) は 出目が 余っても 強制ストップ', () => {
    const m1 = advanceSugoroku('n4', 3, 'safe', none, false);
    expect(m1).toMatchObject({ from: 'n4', stepsRolled: 3, path: ['n5'], landed: 'n5', final: 'n5', stoppedByWall: 3, stepsUnused: 2, bouncedBack: false });
    // かべの上では かつまで すすまない
    const stuck = advanceSugoroku('n5', 2, 'safe', none, false);
    expect(stuck).toMatchObject({ path: [], final: 'n5', stoppedByWall: 3, stepsUnused: 2 });
    expect(isBlockedAtWall('n5', none, false)).toBe(3);
    expect(isBlockedAtWall('n5', w3, false)).toBeNull();

    // おおモヤ②(n10) でも 強制ストップ
    const m2 = advanceSugoroku('n9', 3, 'safe', w3, false);
    expect(m2).toMatchObject({ path: ['n10'], landed: 'n10', final: 'n10', stoppedByWall: 6, stepsUnused: 2 });

    // ぬし(n14) でも 強制ストップ
    const m3 = advanceSugoroku('n13', 3, 'bold', w6, false);
    expect(m3).toMatchObject({ path: ['n14'], landed: 'n14', final: 'n14', stoppedByWall: 7, stepsUnused: 2 });
  });

  it('わかれみち: n5 クリア後に 分岐えらびが 必要。えらんだ ルートへ すすみ、合流する', () => {
    expect(needsBranchChoice('n5', undefined, none, false)).toBe(false);
    expect(needsBranchChoice('n5', undefined, w3, false)).toBe(true);
    expect(needsBranchChoice('n5', 'bold', w3, false)).toBe(false);

    // 未選択なら n5 から 先へ 進まない
    expect(advanceSugoroku('n5', 2, undefined, w3, false).path).toEqual([]);
    // あんしんルート
    expect(advanceSugoroku('n5', 3, 'safe', w3, false)).toMatchObject({ path: ['n6a', 'n7a', 'n8a'], final: 'n8a' });
    // つよい敵・レアなかまルート → n9 へ 合流
    expect(advanceSugoroku('n5', 2, 'bold', w3, false)).toMatchObject({ path: ['n6b', 'n7b'], final: 'n7b' });
    expect(advanceSugoroku('n7b', 2, 'bold', w3, false)).toMatchObject({ path: ['n8b', 'n9'], final: 'n9' });
  });

  it('🌀 1マスもどる(n3 / n12): 止まると 1マスまえに もどり、とおった時は スルーする', () => {
    const back1 = advanceSugoroku('n2', 1, undefined, none, false);
    expect(back1).toMatchObject({ path: ['n3'], landed: 'n3', final: 'n2', bouncedBack: true });
    // 2マスすすむと n3 を とおりすぎて n4 に 止まる
    const pass1 = advanceSugoroku('n2', 2, undefined, none, false);
    expect(pass1).toMatchObject({ path: ['n3', 'n4'], landed: 'n4', final: 'n4', bouncedBack: false });
    // n12 も 1マスもどる（n11 へ もどる。n11 の つよいモヤは bouncedBack で 判定できる）
    const back2 = advanceSugoroku('n10', 2, 'safe', w6, false);
    expect(back2).toMatchObject({ path: ['n11', 'n12'], landed: 'n12', final: 'n11', bouncedBack: true });
  });

  it('なかまマス・レアなかまマス: レアルートは ★2以上だけを えらぶ', () => {
    const rng = seededRng(9);
    for (let i = 0; i < 30; i++) {
      const id = pickSugorokuAlly(WILD_5, true, {}, rng);
      expect(rarityOf(id)).toBeGreaterThanOrEqual(2);
    }
    const normalId = pickSugorokuAlly(WILD_5, false, {}, rng);
    expect(WILD_5).toContain(normalId);
  });

  it('むかしのセーブからの 移行位置 と マスの状態', () => {
    expect(migrateSugorokuNode({ bossUnlocked: false, bossDefeated: false })).toBe('n0');
    expect(migrateSugorokuNode({ bossUnlocked: false, bossDefeated: false, questBest: 2 })).toBe('n5');
    expect(migrateSugorokuNode({ bossUnlocked: false, bossDefeated: false, wall3: true, questBest: 4 })).toBe('n9');
    expect(migrateSugorokuNode({ bossUnlocked: false, bossDefeated: false, wall3: true, questBest: 5 })).toBe('n10');
    expect(migrateSugorokuNode({ bossUnlocked: true, bossDefeated: false, wall3: true, wall6: true })).toBe('n14');
    expect(migrateSugorokuNode({ bossUnlocked: false, bossDefeated: true })).toBe('n14');

    expect(sugorokuNodeState(SUGOROKU_MAP.n6b, 'n7a', 'safe', w3, false, false)).toBe('offBranch');
    expect(sugorokuNodeState(SUGOROKU_MAP.n6a, 'n7a', 'safe', w3, false, false)).toBe('done');
    expect(sugorokuNodeState(SUGOROKU_MAP.n7a, 'n7a', 'safe', w3, false, false)).toBe('now');
    expect(sugorokuNodeState(SUGOROKU_MAP.n14, 'n14', 'safe', w6, false, false)).toBe('ahead');
    expect(sugorokuNodeState(SUGOROKU_MAP.n14, 'n14', 'safe', w6, false, true)).toBe('now');
    expect(sugorokuNodeState(SUGOROKU_MAP.n14, 'n14', 'safe', w6, true, true)).toBe('done');

    expect(adventureTierForNode('n0')).toBe(1);
    expect(adventureTierForNode('n6b')).toBe(3);
    expect(adventureTierForNode('n11')).toBe(5);
  });
});
