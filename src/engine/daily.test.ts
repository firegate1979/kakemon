import { describe, expect, it } from 'vitest';
import { rarityOf, WILD_5 } from '../data/monsters';
import {
  canDrawNext,
  clearedToday,
  dailyPhase,
  dayKey,
  drawDailyGacha,
  drawWithTicket,
  freshDaily,
  grantDaily,
  MAX_DAILY_TICKETS,
  nextDrawCost,
  nextDrawShiny,
  STAMP_CARD_SIZE,
  STAMP_MEDAL_AT,
  STAMP_MEDAL_BONUS,
  stampsOnCard,
  type DailyState,
} from './daily';
import { DAILY_RARITY_RATE, draw, GACHA_COST, PITY_STREAK, RARE_PITY, SHINY_RATE, SUPER_PITY, type GachaState } from './gacha';
import { seededRng } from './rng';

const gacha = (medals = 0): GachaState => ({ medals, collection: {}, dupStreak: 0, sinceRare: 0, sinceSuper: 0 });
const daily = (over: Partial<DailyState> = {}): DailyState => ({ ...freshDaily(), ...over });

/** days の日に 1回ずつ クリアする（チケットは つかわない）。 */
function playDays(start: DailyState, days: string[]): DailyState {
  return days.reduce((s, d) => grantDaily(s, d).state, start);
}

describe('きょうの 日付（端末の ローカル日付・0時で 切りかわる）', () => {
  it('YYYY-MM-DD の キーに なる（月・日は 2けた）', () => {
    expect(dayKey(new Date(2026, 11, 12, 15, 30))).toBe('2026-12-12');
    expect(dayKey(new Date(2027, 0, 5, 8, 0))).toBe('2027-01-05');
  });

  it('23:59 と つぎの 0:00 は ちがう日。同じ日の 朝と 夜は 同じ日', () => {
    const night = dayKey(new Date(2026, 11, 12, 23, 59, 59));
    const midnight = dayKey(new Date(2026, 11, 13, 0, 0, 0));
    expect(night).toBe('2026-12-12');
    expect(midnight).toBe('2026-12-13');
    expect(dayKey(new Date(2026, 11, 12, 0, 0, 1))).toBe(night);
  });

  it('月・年を またいでも 切りかわる', () => {
    expect(dayKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(dayKey(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
    expect(dayKey(new Date(2028, 1, 29, 12, 0))).toBe('2028-02-29');
  });
});

describe('その日の さいしょの クリアで チケット1まい ＋ スタンプ1こ', () => {
  it('はじめての クリア: チケット1・スタンプ1', () => {
    const { state, grant } = grantDaily(freshDaily(), '2026-12-12');
    expect(state).toEqual({ dailyDay: '2026-12-12', dailyTickets: 1, stamps: 1, shinyBoost: false });
    expect(grant).toEqual({ granted: true, ticketAdded: true, stampNo: 1, medalBonus: 0, shinyBoost: false });
  });

  it('同じ日の 2回目からは 何も ふえない', () => {
    const first = grantDaily(freshDaily(), '2026-12-12').state;
    const again = grantDaily(first, '2026-12-12');
    expect(again.state).toEqual(first);
    expect(again.grant.granted).toBe(false);
    expect(again.grant).toMatchObject({ ticketAdded: false, stampNo: 0, medalBonus: 0, shinyBoost: false });
  });

  it('日付が かわると（0時を すぎると）また もらえる', () => {
    const d1 = grantDaily(freshDaily(), dayKey(new Date(2026, 11, 12, 23, 58))).state;
    const sameNight = grantDaily(d1, dayKey(new Date(2026, 11, 12, 23, 59, 59)));
    expect(sameNight.grant.granted).toBe(false);
    const d2 = grantDaily(d1, dayKey(new Date(2026, 11, 13, 0, 0, 0)));
    expect(d2.grant.granted).toBe(true);
    expect(d2.state).toMatchObject({ dailyDay: '2026-12-13', dailyTickets: 2, stamps: 2 });
  });

  it('もとの状態は 書きかえない', () => {
    const before = freshDaily();
    grantDaily(before, '2026-12-12');
    expect(before).toEqual(freshDaily());
  });
});

describe('スタンプは 休んでも 減らない（空白の日を 出さない）', () => {
  it('何日 休んでも スタンプ・チケットは そのまま のこる', () => {
    const s = playDays(freshDaily(), ['2026-12-12', '2026-12-13']);
    expect(s.stamps).toBe(2);
    // 10日 休んで もどってきた: 減らないし、あいだの日は 数えない
    const back = grantDaily(s, '2026-12-23');
    expect(back.state.stamps).toBe(3);
    expect(back.grant.stampNo).toBe(3);
    expect(back.state.dailyTickets).toBe(3);
  });

  it('スタンプは クリアした日数と いつも 同じ（とびとびの日でも）', () => {
    const days = ['2026-12-12', '2026-12-15', '2026-12-16', '2027-01-03', '2027-02-20'];
    let s = freshDaily();
    days.forEach((d, i) => {
      s = grantDaily(s, d).state;
      expect(s.stamps).toBe(i + 1);
    });
  });

  it('スタンプは どの 操作でも 減らない（クリア・同じ日の クリア・ガチャ）', () => {
    let d = freshDaily();
    let g = gacha(0);
    let last = 0;
    const rng = seededRng(7);
    for (let day = 1; day <= 40; day++) {
      const key = `2027-03-${String(day).padStart(2, '0')}`;
      d = grantDaily(d, key).state;
      expect(d.stamps).toBeGreaterThan(last);
      d = grantDaily(d, key).state;
      if (day % 3 !== 0) {
        const r = drawWithTicket(g, d, WILD_5, rng, rarityOf);
        g = r.gacha;
        d = r.daily;
      }
      expect(d.stamps).toBeGreaterThanOrEqual(last);
      last = d.stamps;
    }
    expect(d.stamps).toBe(40);
  });

  it('時計が もどっても（旅行・時計あわせ）スタンプは 減らない', () => {
    const s = grantDaily(freshDaily(), '2026-12-13').state;
    const back = grantDaily(s, '2026-12-12');
    expect(back.state.stamps).toBe(2);
  });
});

describe('チケットは 3まいまで ためられる', () => {
  it('つかわずに 3日 クリア → 3まい。4日目は ふえない（スタンプは もらえる）', () => {
    const s = playDays(freshDaily(), ['2026-12-12', '2026-12-13', '2026-12-14']);
    expect(s.dailyTickets).toBe(MAX_DAILY_TICKETS);
    const day4 = grantDaily(s, '2026-12-15');
    expect(day4.state.dailyTickets).toBe(MAX_DAILY_TICKETS);
    expect(day4.grant).toMatchObject({ granted: true, ticketAdded: false, stampNo: 4 });
    expect(day4.state.stamps).toBe(4);
  });

  it('何日 クリアしても 3まいを こえない', () => {
    let s = freshDaily();
    for (let i = 1; i <= 28; i++) {
      s = grantDaily(s, `2027-02-${String(i).padStart(2, '0')}`).state;
      expect(s.dailyTickets).toBeLessThanOrEqual(MAX_DAILY_TICKETS);
    }
    expect(s.dailyTickets).toBe(3);
    expect(s.stamps).toBe(28);
  });

  it('チケットは 日が かわっても 消えない', () => {
    const s = grantDaily(freshDaily(), '2026-12-12').state;
    expect(dailyPhase(s, '2026-12-20')).toBe('ticket');
    expect(s.dailyTickets).toBe(1);
  });

  it('1まい つかうと、つぎの日に また 1まい ためられる', () => {
    let d = playDays(freshDaily(), ['2026-12-12', '2026-12-13', '2026-12-14']);
    d = drawWithTicket(gacha(), d, WILD_5, seededRng(1), rarityOf).daily;
    expect(d.dailyTickets).toBe(2);
    expect(grantDaily(d, '2026-12-15').state.dailyTickets).toBe(3);
  });
});

describe('7マスの スタンプカード', () => {
  it('カードの マス: 0 → 1…7、8こめは つぎの カードの 1こめ', () => {
    expect(stampsOnCard(0)).toBe(0);
    expect([1, 2, 3, 4, 5, 6, 7].map(stampsOnCard)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(stampsOnCard(8)).toBe(1);
    expect(stampsOnCard(14)).toBe(STAMP_CARD_SIZE);
    expect(stampsOnCard(15)).toBe(1);
  });

  it('4こめで メダル+10、7こめで いろちがい かくてい。ほかの マスは スタンプだけ', () => {
    let s = freshDaily();
    const grants = [];
    for (let i = 1; i <= 7; i++) {
      const r = grantDaily(s, `2026-12-${10 + i}`);
      s = r.state;
      grants.push(r.grant);
    }
    expect(grants.map((g) => g.stampNo)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(grants.map((g) => g.medalBonus)).toEqual([0, 0, 0, STAMP_MEDAL_BONUS, 0, 0, 0]);
    expect(STAMP_MEDAL_AT).toBe(4);
    expect(STAMP_MEDAL_BONUS).toBe(10);
    expect(grants.map((g) => g.shinyBoost)).toEqual([false, false, false, false, false, false, true]);
    expect(s.shinyBoost).toBe(true);
    expect(s.stamps).toBe(7);
  });

  it('2まいめの カードでも 同じ ごほうび（11こめ = 4マスめ、14こめ = 7マスめ）', () => {
    let s = daily({ stamps: 7, dailyDay: '2026-12-01' });
    const got: Record<number, { medal: number; shiny: boolean }> = {};
    for (let i = 8; i <= 14; i++) {
      const r = grantDaily(s, `2027-01-${String(i).padStart(2, '0')}`);
      s = r.state;
      got[i] = { medal: r.grant.medalBonus, shiny: r.grant.shinyBoost };
    }
    expect(got[11]).toEqual({ medal: 10, shiny: false });
    expect(got[14]).toEqual({ medal: 0, shiny: true });
    expect(got[8]).toEqual({ medal: 0, shiny: false });
  });

  it('休みながらでも 7こめに とどく（連続で なくて よい）', () => {
    const days = ['2026-12-01', '2026-12-04', '2026-12-05', '2026-12-11', '2026-12-20', '2026-12-21', '2027-01-09'];
    let s = freshDaily();
    const grants = days.map((d) => {
      const r = grantDaily(s, d);
      s = r.state;
      return r.grant;
    });
    expect(grants[6]).toMatchObject({ stampNo: 7, shinyBoost: true });
    expect(s.stamps).toBe(7);
  });
});

describe('ホームの 3つの じょうたい', () => {
  it('きょうは まだ → チケットあり → きょうは ひいた', () => {
    let d = freshDaily();
    expect(dailyPhase(d, '2026-12-12')).toBe('todo');
    expect(clearedToday(d, '2026-12-12')).toBe(false);
    d = grantDaily(d, '2026-12-12').state;
    expect(dailyPhase(d, '2026-12-12')).toBe('ticket');
    expect(clearedToday(d, '2026-12-12')).toBe(true);
    d = drawWithTicket(gacha(), d, WILD_5, seededRng(3), rarityOf).daily;
    expect(dailyPhase(d, '2026-12-12')).toBe('done');
    // 0時を すぎると「きょうは まだ」に もどる
    expect(dailyPhase(d, '2026-12-13')).toBe('todo');
  });
});

describe('ガチャは チケットから 先に つかう（タダ）', () => {
  it('チケットが あれば メダル0で ひける。メダルは 1まいも へらない', () => {
    const d = daily({ dailyTickets: 1, dailyDay: '2026-12-12', stamps: 1 });
    expect(nextDrawCost(d)).toBe(0);
    expect(canDrawNext({ ...d, medals: 0 })).toBe(true);
    const r = drawWithTicket(gacha(0), d, WILD_5, seededRng(11), rarityOf);
    expect(r.free).toBe(true);
    expect(r.gacha.medals).toBe(0);
    expect(r.daily.dailyTickets).toBe(0);
    expect(r.gacha.collection[r.result.id].count).toBe(1);
  });

  it('メダルを もっていても チケットが 先（メダルは そのまま）', () => {
    const d = daily({ dailyTickets: 2 });
    const r = drawWithTicket(gacha(100), d, WILD_5, seededRng(5), rarityOf);
    expect(r.free).toBe(true);
    expect(r.gacha.medals).toBe(100);
    expect(r.daily.dailyTickets).toBe(1);
  });

  it('チケットが ない時は いつもどおり 20メダル。足りなければ ひけない', () => {
    const d = daily();
    expect(nextDrawCost(d)).toBe(GACHA_COST);
    const r = drawWithTicket(gacha(50), d, WILD_5, seededRng(5), rarityOf);
    expect(r.free).toBe(false);
    expect(r.gacha.medals).toBe(30);
    expect(r.daily).toEqual(d);
    expect(canDrawNext({ ...d, medals: 19 })).toBe(false);
    expect(() => drawWithTicket(gacha(19), d, WILD_5, seededRng(5), rarityOf)).toThrow();
  });

  it('デイリーガチャは ★2・★3 確率2倍（★1 60% / ★2 34% / ★3 6%）、チケットなしは 20メダル通常確率', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const dailyExpected = draw(gacha(GACHA_COST), WILD_5, seededRng(seed), rarityOf, { cost: 0, rateUp: true });
      const free = drawWithTicket(gacha(GACHA_COST), daily({ dailyTickets: 1 }), WILD_5, seededRng(seed), rarityOf);
      expect(free.result).toEqual(dailyExpected.result);
      expect(free.gacha).toEqual(dailyExpected.state);
      expect(free.free).toBe(true);
      expect(free.rateUp).toBe(true);

      const paidExpected = draw(gacha(GACHA_COST), WILD_5, seededRng(seed), rarityOf);
      const paid = drawWithTicket(gacha(GACHA_COST), daily(), WILD_5, seededRng(seed), rarityOf);
      expect(paid.result).toEqual(paidExpected.result);
      expect(paid.gacha).toEqual(paidExpected.state);
      expect(paid.free).toBe(false);
      expect(paid.rateUp).toBe(false);
    }

    // drawDailyGacha はチケットなしならエラー、ありなら確率2倍で抽選
    expect(() => drawDailyGacha(gacha(100), daily(), WILD_5, seededRng(1), rarityOf)).toThrow();
    const rng = seededRng(2028);
    const seen: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
    const n = 10000;
    for (let i = 0; i < n; i++) {
      const r = drawDailyGacha(gacha(0), daily({ dailyTickets: 1 }), WILD_5, rng, rarityOf);
      seen[r.result.rarity]++;
      expect(r.free).toBe(true);
      expect(r.rateUp).toBe(true);
    }
    expect(seen[1] / n).toBeGreaterThan(DAILY_RARITY_RATE[1] - 0.03);
    expect(seen[1] / n).toBeLessThan(DAILY_RARITY_RATE[1] + 0.03);
    expect(seen[2] / n).toBeGreaterThan(DAILY_RARITY_RATE[2] - 0.03);
    expect(seen[2] / n).toBeLessThan(DAILY_RARITY_RATE[2] + 0.03);
    expect(seen[3] / n).toBeGreaterThan(DAILY_RARITY_RATE[3] - 0.015);
    expect(seen[3] / n).toBeLessThan(DAILY_RARITY_RATE[3] + 0.015);
  });

  it('天井カウンター（レア8回・★3 20回・かぶり2回）は タダの回でも すすむ', () => {
    // ★1 しか出ない乱数で、チケットだけで ひきつづける
    const low = () => 0.999;
    let g = gacha(0);
    let d = daily({ dailyTickets: 3 });
    const rarities: number[] = [];
    for (let i = 0; i < SUPER_PITY; i++) {
      if (d.dailyTickets === 0) d = { ...d, dailyTickets: 1 };
      const before = g;
      const r = drawWithTicket(g, d, WILD_5, low, rarityOf);
      g = r.gacha;
      d = r.daily;
      rarities.push(r.result.rarity);
      expect(r.free).toBe(true);
      if (r.result.rarity === 1) expect(g.sinceRare).toBe((before.sinceRare ?? 0) + 1);
    }
    // 8回目は レア天井（★2以上）、20回目は スーパーレア天井（★3）
    expect(rarities.slice(0, RARE_PITY - 1).every((r) => r === 1)).toBe(true);
    expect(rarities[RARE_PITY - 1]).toBeGreaterThanOrEqual(2);
    expect(rarities[SUPER_PITY - 1]).toBe(3);
    expect(g.medals).toBe(0);
  });

  it('かぶり天井も 共通: タダで 2回 かぶると つぎ（メダルの回でも）は かならず NEW', () => {
    const first = WILD_5.find((id) => rarityOf(id) === 1)!;
    const g0: GachaState = { medals: GACHA_COST, collection: { [first]: { count: 1, kizuna: 0, shiny: false } }, dupStreak: PITY_STREAK - 1, sinceRare: 0, sinceSuper: 0 };
    // ★1 の 先頭の子（もう もっている）が 出る乱数
    const sameAgain = (() => {
      const vals = [0.999, 0.999, 0];
      let i = 0;
      return () => vals[Math.min(i++, vals.length - 1)];
    })();
    const free = drawWithTicket(g0, daily({ dailyTickets: 1 }), WILD_5, sameAgain, rarityOf);
    expect(free.result.isNew).toBe(false);
    expect(free.gacha.dupStreak).toBe(PITY_STREAK);
    const paid = drawWithTicket(free.gacha, free.daily, WILD_5, seededRng(9), rarityOf);
    expect(paid.free).toBe(false);
    expect(paid.result.isNew).toBe(true);
    expect(paid.result.pity).toBe(true);
  });
});

describe('いろちがい かくてい（スタンプ 7こめの ごほうび）', () => {
  const boosted = () => daily({ dailyTickets: 1, shinyBoost: true, stamps: 7, dailyDay: '2026-12-18' });

  it('つぎの きょうの ガチャは かならず いろちがい（どの乱数でも）', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const r = drawWithTicket(gacha(0), boosted(), WILD_5, seededRng(seed), rarityOf);
      expect(r.result.shiny).toBe(true);
      expect(r.result.newShiny).toBe(true);
      expect(r.boosted).toBe(true);
      expect(r.gacha.collection[r.result.id].shiny).toBe(true);
      expect(['gold', 'rainbow']).toContain(r.result.light);
    }
  });

  it('1回 つかうと なくなる（つぎの チケットは いつもの確率）', () => {
    const r = drawWithTicket(gacha(0), boosted(), WILD_5, seededRng(4), rarityOf);
    expect(r.daily.shinyBoost).toBe(false);
    expect(nextDrawShiny(r.daily)).toBe(false);
    // かくていなしの時は 1/8 くらい
    let shiny = 0;
    const rng = seededRng(77);
    const n = 4000;
    for (let i = 0; i < n; i++) if (drawWithTicket(gacha(0), daily({ dailyTickets: 1 }), WILD_5, rng, rarityOf).result.shiny) shiny++;
    expect(shiny / n).toBeGreaterThan(SHINY_RATE - 0.03);
    expect(shiny / n).toBeLessThan(SHINY_RATE + 0.03);
  });

  it('だれが出るか・レア度は かえない（同じ乱数なら 同じ子。ちがうのは 色だけ）', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const normal = drawWithTicket(gacha(0), daily({ dailyTickets: 1 }), WILD_5, seededRng(seed), rarityOf);
      const gold = drawWithTicket(gacha(0), boosted(), WILD_5, seededRng(seed), rarityOf);
      expect(gold.result.id).toBe(normal.result.id);
      expect(gold.result.rarity).toBe(normal.result.rarity);
      expect(gold.gacha.sinceRare).toBe(normal.gacha.sinceRare);
      expect(gold.gacha.sinceSuper).toBe(normal.gacha.sinceSuper);
    }
  });

  it('メダルの回では つかわれない（チケットで ひく時まで とっておく）', () => {
    const d = daily({ dailyTickets: 0, shinyBoost: true });
    expect(nextDrawShiny(d)).toBe(false);
    const r = drawWithTicket(gacha(GACHA_COST), d, WILD_5, () => 0.5, rarityOf);
    expect(r.boosted).toBe(false);
    expect(r.result.shiny).toBe(false);
    expect(r.daily.shinyBoost).toBe(true);
  });

  it('7日目の クリア → その日の チケットが いろちがい かくてい', () => {
    let d = freshDaily();
    let g = gacha(0);
    const rng = seededRng(2026);
    for (let i = 1; i <= 6; i++) {
      d = grantDaily(d, `2026-12-${10 + i}`).state;
      const r = drawWithTicket(g, d, WILD_5, rng, rarityOf);
      g = r.gacha;
      d = r.daily;
      expect(r.boosted).toBe(false);
    }
    d = grantDaily(d, '2026-12-17').state;
    expect(nextDrawShiny(d)).toBe(true);
    const seventh = drawWithTicket(g, d, WILD_5, rng, rarityOf);
    expect(seventh.boosted).toBe(true);
    expect(seventh.result.shiny).toBe(true);
    expect(seventh.daily).toMatchObject({ dailyTickets: 0, shinyBoost: false, stamps: 7 });
  });
});
