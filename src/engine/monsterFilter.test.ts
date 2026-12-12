import { describe, expect, it } from 'vitest';
import { BOSS_IDS, LEGEND_IDS, MYTH_IDS, MONS, PARTNERS, WILD_IDS, ZUKAN_TOTAL } from '../data/monsters';
import {
  FILTER_TYPES,
  filterAndSortMonsters,
  isFilterActive,
  matchesMonsterFilter,
  monsterCategory,
  nextSortMode,
  RARITY_FILTER_LABEL,
  raritySortRank,
  SORT_LABEL,
  ZUKAN_NO_MAP,
  zukanNoOf,
  type FilterableMonster,
} from './monsterFilter';

describe('モンスター フィルター・ソート（monsterFilter）', () => {
  it('ずかん番号（ZUKAN_NO_MAP / zukanNoOf）: あいぼう=1、やせい・ぬし・でんせつが 2〜ZUKAN_TOTAL で重複なし', () => {
    for (const line of Object.values(PARTNERS)) {
      for (const formId of line.forms) {
        expect(ZUKAN_NO_MAP[formId]).toBe(1);
        expect(zukanNoOf(formId)).toBe(1);
      }
    }
    const restIds = [...WILD_IDS, ...BOSS_IDS, ...LEGEND_IDS, ...MYTH_IDS];
    const nos = restIds.map((id) => zukanNoOf(id));
    expect(new Set(nos).size).toBe(restIds.length);
    const sorted = nos.slice().sort((a, b) => a - b);
    expect(sorted[0]).toBe(2);
    expect(sorted[sorted.length - 1]).toBe(ZUKAN_TOTAL);
    expect(restIds.length + 1).toBe(ZUKAN_TOTAL);
    expect(zukanNoOf('unknown-id')).toBe(9999);
  });

  it('monsterCategory: あいぼう・ぬし・★4 でんせつ・★1〜★3 やせいを 正しく分ける（ぬしや あいぼうを ★1 に しない）', () => {
    expect(monsterCategory('homuri')).toBe('partner');
    expect(monsterCategory('shizuryu')).toBe('partner');
    expect(monsterCategory('gotchi')).toBe('boss');
    expect(monsterCategory('icchi')).toBe('boss');
    expect(monsterCategory('gurenoh')).toBe(4);
    expect(monsterCategory('ryusei')).toBe(3);
    expect(monsterCategory('koinobon')).toBe(2);
    expect(monsterCategory('hitoden')).toBe(1);
  });

  it('matchesMonsterFilter: ★と ぞくせいの AND しぼりこみ（例: ★2 × みず、0件パターン）', () => {
    expect(matchesMonsterFilter('koinobon', { rarity: 'all', type: 'all' })).toBe(true);
    expect(matchesMonsterFilter('koinobon', { rarity: 2, type: 'all' })).toBe(true);
    expect(matchesMonsterFilter('koinobon', { rarity: 'all', type: 'みず' })).toBe(true);
    expect(matchesMonsterFilter('koinobon', { rarity: 2, type: 'みず' })).toBe(true);
    expect(matchesMonsterFilter('koinobon', { rarity: 1, type: 'みず' })).toBe(false);
    expect(matchesMonsterFilter('koinobon', { rarity: 2, type: 'ほのお' })).toBe(false);
    // ぬし は やみ が 0体（現状 icchi=くさ / gotchi=ひかり / nicchi=みず / jucchi=ほのお / sacchi=くさ）
    for (const bossId of BOSS_IDS) {
      expect(matchesMonsterFilter(bossId, { rarity: 'boss', type: 'やみ' })).toBe(false);
    }
    expect(matchesMonsterFilter('gotchi', { rarity: 'boss', type: 'ひかり' })).toBe(true);
    expect(matchesMonsterFilter('gotchi', { rarity: 1, type: 'ひかり' })).toBe(false);
    expect(matchesMonsterFilter('homuri', { rarity: 'partner', type: 'ほのお' })).toBe(true);
    expect(matchesMonsterFilter('homuri', { rarity: 1, type: 'ほのお' })).toBe(false);
  });

  it('filterAndSortMonsters: ★じゅん / かずじゅん / No.じゅん / priority / 元の配列を壊さない', () => {
    const items: FilterableMonster[] = [
      { id: 'hitoden', no: zukanNoOf('hitoden'), count: 5 }, // ★1 みず
      { id: 'koinobon', no: zukanNoOf('koinobon'), count: 2 }, // ★2 みず
      { id: 'uzumaking', no: zukanNoOf('uzumaking'), count: 1 }, // ★4 みず
      { id: 'gotchi', no: zukanNoOf('gotchi'), count: 1 }, // ぬし ひかり
      { id: 'ryusei', no: zukanNoOf('ryusei'), count: 3 }, // ★3 ほのお
    ];
    const snapshot = items.map((x) => ({ ...x }));

    const byRarity = filterAndSortMonsters(items, { rarity: 'all', type: 'all', sort: 'rarity' });
    expect(byRarity.map((x) => x.id)).toEqual(['uzumaking', 'ryusei', 'gotchi', 'koinobon', 'hitoden']);

    const byCount = filterAndSortMonsters(items, { rarity: 'all', type: 'all', sort: 'count' });
    expect(byCount.map((x) => x.id)).toEqual(['hitoden', 'ryusei', 'koinobon', 'uzumaking', 'gotchi']);

    const byNo = filterAndSortMonsters(items, { rarity: 'all', type: 'all', sort: 'no' });
    expect(byNo.map((x) => x.id)).toEqual(
      items
        .slice()
        .sort((a, b) => a.no - b.no)
        .map((x) => x.id),
    );

    // AND 絞り込み: ★2 × みず
    const rareWater = filterAndSortMonsters(items, { rarity: 2, type: 'みず', sort: 'rarity' });
    expect(rareWater.map((x) => x.id)).toEqual(['koinobon']);

    // priority: 高いグループを いつも 先頭に
    const withPri: FilterableMonster[] = [
      { id: 'uzumaking', no: zukanNoOf('uzumaking'), count: 1, priority: -1 },
      { id: 'hitoden', no: zukanNoOf('hitoden'), count: 1, priority: 0 },
    ];
    const priSorted = filterAndSortMonsters(withPri, { rarity: 'all', type: 'all', sort: 'rarity' });
    expect(priSorted.map((x) => x.id)).toEqual(['hitoden', 'uzumaking']);

    // もとの配列は 変わらない
    expect(items).toEqual(snapshot);
  });

  it('100体規模のダミーデータでも 正しく高速に 絞り込み・並びかえできる', () => {
    const baseIds = [...WILD_IDS, ...BOSS_IDS, ...LEGEND_IDS];
    const hundred: FilterableMonster[] = Array.from({ length: 120 }, (_, i) => {
      const monId = baseIds[i % baseIds.length];
      return { id: `m-${i}`, monId, no: i + 1, count: (i * 7) % 15 };
    });
    const out = filterAndSortMonsters(hundred, { rarity: 3, type: 'ほのお', sort: 'count' });
    expect(out.length).toBeGreaterThan(0);
    for (let i = 0; i < out.length; i++) {
      const monId = out[i].monId!;
      expect(monsterCategory(monId)).toBe(3);
      expect(MONS[monId].type).toBe('ほのお');
      if (i > 0) expect(out[i - 1].count).toBeGreaterThanOrEqual(out[i].count);
    }
  });

  it('isFilterActive / nextSortMode / ラベル定数', () => {
    expect(FILTER_TYPES).toEqual(['ほのお', 'みず', 'くさ', 'ひかり', 'やみ']);
    expect(RARITY_FILTER_LABEL[4]).toBe('★4');
    expect(SORT_LABEL.rarity).toBe('★じゅん');
    expect(SORT_LABEL.count).toBe('かずじゅん');
    expect(SORT_LABEL.no).toBe('No.じゅん');
    expect(raritySortRank('gurenoh')).toBeGreaterThan(raritySortRank('ryusei'));
    expect(raritySortRank('ryusei')).toBeGreaterThan(raritySortRank('gotchi'));
    expect(raritySortRank('gotchi')).toBeGreaterThan(raritySortRank('koinobon'));
    expect(raritySortRank('koinobon')).toBeGreaterThan(raritySortRank('hitoden'));
    expect(raritySortRank('hitoden')).toBeGreaterThan(raritySortRank('homuri'));

    expect(isFilterActive({ rarity: 'all', type: 'all' })).toBe(false);
    expect(isFilterActive({ rarity: 2, type: 'all' })).toBe(true);
    expect(isFilterActive({ rarity: 'all', type: 'みず' })).toBe(true);

    expect(nextSortMode('rarity', ['rarity', 'count'])).toBe('count');
    expect(nextSortMode('count', ['rarity', 'count'])).toBe('rarity');
    expect(nextSortMode('no', ['no', 'rarity', 'count'])).toBe('rarity');
    expect(nextSortMode('count', ['no', 'rarity', 'count'])).toBe('no');
  });
});
