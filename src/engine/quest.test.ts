import { describe, expect, it } from 'vitest';
import { initialMastery } from './mastery';
import { BOSS_TILE, MAX_POINTS, masteryPoints, POINTS_PER_STEP, QUEST_STEPS, questCleared, questPosition, questTiles, tileKind } from './quest';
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
