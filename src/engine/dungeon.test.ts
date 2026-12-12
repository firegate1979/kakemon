import { describe, expect, it } from 'vitest';
import { SPECIAL_GAUGE_MAX } from './battle';
import { dayKey } from './daily';
import {
  completeDungeon,
  dayNumber,
  DUNGEON_CHEST,
  DUNGEON_CHEST_BIG,
  DUNGEON_THEME_DEFS,
  DUNGEON_THEMES,
  DEEP_FLOOR,
  DEEP_TIERS,
  DUNGEON_RECORD_BONUS,
  DUNGEON_TIERS,
  dungeonRecordBonus,
  dungeonCleared,
  dungeonFloor,
  dungeonPhase,
  dungeonReward,
  dungeonThemeDef,
  dungeonThemeOf,
  freshDungeon,
  nextDayKey,
  NO_DUNGEON_REWARD,
  tomorrowTheme,
  type DungeonState,
} from './dungeon';
import { TILE_TIERS } from './quest';

describe('きょうの ダンジョン: 日がわりの テーマ（端末の ローカル日付）', () => {
  it('テーマは 5つ。それぞれ ちがう とくちょうを もつ', () => {
    expect(DUNGEON_THEMES).toEqual(['treasure', 'friends', 'review', 'special', 'calculation']);
    expect(DUNGEON_THEME_DEFS.treasure).toMatchObject({ name: 'おたからデー', medalMul: 2, dropMul: 1, rareUp: false, mix: false, gaugeGain: 1, gaugeStart: 0, chest: DUNGEON_CHEST });
    expect(DUNGEON_THEME_DEFS.friends).toMatchObject({ name: 'なかまデー', medalMul: 1, dropMul: 2, rareUp: true, mix: false, chest: DUNGEON_CHEST });
    expect(DUNGEON_THEME_DEFS.review).toMatchObject({ name: 'おさらいデー', medalMul: 1, dropMul: 1, mix: true, chest: DUNGEON_CHEST_BIG });
    expect(DUNGEON_THEME_DEFS.special).toMatchObject({ name: 'ひっさつデー', gaugeGain: 2, gaugeStart: SPECIAL_GAUGE_MAX, chest: DUNGEON_CHEST });
    for (const id of DUNGEON_THEMES) {
      const def = DUNGEON_THEME_DEFS[id];
      expect(def.id).toBe(id);
      expect(def.name.length).toBeGreaterThan(0);
      expect(def.perk.length).toBeGreaterThan(0);
      expect(def.desc.length).toBeGreaterThan(0);
    }
    // たからばこは ガチャ 1回ぶん（20メダル）より 小さくない
    expect(DUNGEON_CHEST).toBe(20);
    expect(DUNGEON_CHEST_BIG).toBe(30);
  });

  it('同じ日は いつも 同じ テーマ（なんど よんでも・時刻に よらない）', () => {
    expect(dungeonThemeOf('2026-12-12')).toBe(dungeonThemeOf('2026-12-12'));
    expect(dungeonThemeOf('1970-01-01')).toBe('treasure');
    expect(dungeonThemeOf('1970-01-02')).toBe('friends');
    expect(dungeonThemeOf('1970-01-03')).toBe('review');
    expect(dungeonThemeOf('1970-01-04')).toBe('special');
    expect(dungeonThemeOf('1970-01-05')).toBe('calculation');
    expect(dungeonThemeOf('1970-01-05', false)).toBe('review');
    expect(dungeonThemeOf('1970-01-06')).toBe('treasure');
    expect(dungeonThemeOf('2026-12-12')).toBe('calculation');
    expect(dungeonThemeOf('2026-12-13')).toBe('treasure');
    // 朝でも 夜の 23:59 でも、その日の キーは 同じ → テーマも 同じ
    const morning = dayKey(new Date(2026, 11, 12, 6, 0));
    const night = dayKey(new Date(2026, 11, 12, 23, 59));
    expect(morning).toBe('2026-12-12');
    expect(dungeonThemeOf(morning)).toBe(dungeonThemeOf(night));
    // 0時を こえると つぎの テーマ
    expect(dungeonThemeOf(dayKey(new Date(2026, 11, 13, 0, 0)))).not.toBe(dungeonThemeOf(night));
    expect(dungeonThemeDef('2026-12-12')).toBe(DUNGEON_THEME_DEFS.calculation);
  });

  it('つぎの日は かならず ちがう テーマ。5日で ひとめぐり（月末・年末・うるう年も とぎれない）', () => {
    let day = '2026-12-01';
    for (let i = 0; i < 900; i++) {
      const next = nextDayKey(day);
      expect(dayNumber(next)).toBe(dayNumber(day)! + 1);
      expect(dungeonThemeOf(next), `${day} → ${next}`).not.toBe(dungeonThemeOf(day));
      const five = [day];
      for (let j = 1; j < 5; j++) five.push(nextDayKey(five[j - 1]));
      expect(new Set(five.map((key) => dungeonThemeOf(key))).size).toBe(5);
      expect(tomorrowTheme(day)).toBe(dungeonThemeDef(next));
      day = next;
    }
    expect(nextDayKey('2026-12-31')).toBe('2027-01-01');
    expect(nextDayKey('2027-02-28')).toBe('2027-03-01');
    expect(nextDayKey('2028-02-28')).toBe('2028-02-29');
    expect(nextDayKey('2028-02-29')).toBe('2028-03-01');
    expect(nextDayKey('2026-04-30')).toBe('2026-05-01');
  });

  it('読めない 日付は こわれない（さいしょの テーマ・日付は すすまない）', () => {
    for (const bad of ['', 'abc', '2026-2-3', '2026-13-01', '2026-02-30', '2026-00-10', '20261212', '2026-12-12T00:00']) {
      expect(dayNumber(bad), bad).toBeNull();
      expect(dungeonThemeOf(bad), bad).toBe('treasure');
      expect(nextDayKey(bad), bad).toBe(bad);
    }
    expect(dayNumber('1970-01-01')).toBe(0);
    expect(dayNumber('1970-01-31')).toBe(30);
    expect(dayNumber('1969-12-31')).toBe(-1);
    expect(dungeonThemeOf('1969-12-31')).toBe('calculation');
  });
});

describe('きょうの ダンジョン: 1日 1回の ごほうび', () => {
  const today = '2026-12-13';

  it('ホームの ボタン: まだ（locked）→ きょうは まだ（open）→ きょうは クリア！（cleared）→ つぎの日は また open', () => {
    const s = freshDungeon();
    expect(s).toEqual({ dungeonDay: '', dungeonBest: 0 });
    expect(dungeonPhase(s, today, false)).toBe('locked');
    expect(dungeonPhase(s, today, true)).toBe('open');
    const done = completeDungeon(s, today, 3, false).state;
    expect(dungeonCleared(done, today)).toBe(true);
    expect(dungeonPhase(done, today, true)).toBe('cleared');
    expect(dungeonPhase(done, nextDayKey(today), true)).toBe('open');
    // 何日 あいても「open」に もどるだけ（責めない・連続日数は ない）
    expect(dungeonPhase(done, '2027-03-01', true)).toBe('open');
    expect(dungeonCleared(freshDungeon(), '')).toBe(false);
  });

  it('その日の さいしょの クリアだけ first。2回目・れんしゅうは ごほうびなし。もとの 状態は 書きかえない', () => {
    const s0: DungeonState = { dungeonDay: '2026-12-12', dungeonBest: 2 };
    const frozen = JSON.stringify(s0);
    const a = completeDungeon(s0, today, 4, false);
    expect(a).toEqual({ state: { dungeonDay: today, dungeonBest: 4 }, first: true, newBest: true });
    const b = completeDungeon(a.state, today, 3, false);
    expect(b).toEqual({ state: { dungeonDay: today, dungeonBest: 4 }, first: false, newBest: false });
    const c = completeDungeon(a.state, today, 6, true);
    expect(c).toEqual({ state: { dungeonDay: today, dungeonBest: 6 }, first: false, newBest: true });
    // れんしゅうは きょうの ぶんを つかわない（まだの 日に れんしゅうしても、あとで ごほうびを もらえる）
    const p = completeDungeon(s0, today, 1, true);
    expect(p.state.dungeonDay).toBe('2026-12-12');
    expect(completeDungeon(p.state, today, 1, false).first).toBe(true);
    // 読めない 日付では ごほうびを 出さない
    expect(completeDungeon(s0, 'nazo', 5, false)).toMatchObject({ first: false, state: { dungeonDay: '2026-12-12', dungeonBest: 5 } });
    expect(JSON.stringify(s0)).toBe(frozen);
  });

  it('ごほうび: たからばこ ＋ テーマの ボーナス（おたからデーは バトルの メダルが 2ばい）', () => {
    expect(dungeonReward('treasure', 18, true)).toEqual({ themeBonus: 18, chest: 20, total: 38 });
    expect(dungeonReward('friends', 18, true)).toEqual({ themeBonus: 0, chest: 20, total: 20 });
    expect(dungeonReward('review', 18, true)).toEqual({ themeBonus: 0, chest: 30, total: 30 });
    expect(dungeonReward('special', 18, true)).toEqual({ themeBonus: 0, chest: 20, total: 20 });
    // バトルの メダルが 0 でも（ぜんぶ やり直しでも）たからばこは もらえる。まちがいを 責めない
    expect(dungeonReward('treasure', 0, true)).toEqual({ themeBonus: 0, chest: 20, total: 20 });
    expect(dungeonReward('treasure', -5, true).themeBonus).toBe(0);
    for (const t of DUNGEON_THEMES) expect(dungeonReward(t, 30, false)).toBe(NO_DUNGEON_REWARD);
    expect(NO_DUNGEON_REWARD).toEqual({ themeBonus: 0, chest: 0, total: 0 });
  });

  it('いちばん ふかい きろくは へらない', () => {
    let s = freshDungeon();
    for (const [day, floors, best] of [['2026-12-13', 3, 3], ['2026-12-14', 2, 3], ['2026-12-15', 5, 5], ['2026-12-16', 0, 5]] as const) {
      s = completeDungeon(s, day, floors, false).state;
      expect(s.dungeonBest).toBe(best);
    }
  });

  it('ちか 1かいから。モヤを はらすたびに 1かい おりて つよく なる（ちか 6かい までは マップの マスと 同じ・7かい からは さらに つよい）', () => {
    expect(dungeonFloor(0)).toBe(1);
    expect(dungeonFloor(3)).toBe(4);
    expect(dungeonFloor(-2)).toBe(1);
    expect(DUNGEON_TIERS).toHaveLength(TILE_TIERS.length + DEEP_TIERS.length);
    TILE_TIERS.forEach((t, i) => expect(DUNGEON_TIERS[i]).toEqual({ ...t, big: false }));
    expect(DEEP_FLOOR).toBe(7);
    DUNGEON_TIERS.forEach((t, i) => {
      expect(t.level).toBe(i + 1);
      expect(t.big).toBe(false);
      // ふかい かいほど モヤも こうげきも メダルも へらない（だんだん つよく なる）
      if (i > 0) {
        expect(t.hpMul).toBeGreaterThan(DUNGEON_TIERS[i - 1].hpMul);
        expect(t.attackMul).toBeGreaterThanOrEqual(DUNGEON_TIERS[i - 1].attackMul);
        expect(t.defeatBonus).toBeGreaterThanOrEqual(DUNGEON_TIERS[i - 1].defeatBonus);
      }
    });
    expect(DUNGEON_TIERS[11]).toMatchObject({ level: 12, hpMul: 6, attackMul: 3 });
  });

  it('しんきろくの ボーナス: まえの きろくより ふかく おりた時だけ（はじめての 1回は つかない）', () => {
    expect(dungeonRecordBonus(0, 5)).toBe(0);
    expect(dungeonRecordBonus(5, 5)).toBe(0);
    expect(dungeonRecordBonus(5, 4)).toBe(0);
    expect(dungeonRecordBonus(5, 6)).toBe(DUNGEON_RECORD_BONUS);
    expect(dungeonRecordBonus(6, 9)).toBe(DUNGEON_RECORD_BONUS);
    expect(DUNGEON_RECORD_BONUS).toBe(10);
  });
});
