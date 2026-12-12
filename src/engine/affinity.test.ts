import { describe, expect, it } from 'vitest';
import { PARTNERS, rarityOf, typeOf, WILD_5, type MonType } from '../data/monsters';
import {
  BEATS,
  coverage,
  enemyAttackWith,
  matchup,
  MATCHUP_MARK,
  PARTNER_PURSUIT,
  pursuitWith,
  strongAgainst,
  teamMatchup,
  TRIANGLE,
  weakAgainst,
} from './affinity';
import { answer, createBattle, currentMatchup, currentQuestion, DEFEAT_BONUS, type BattleState, type HitEvent } from './battle';
import type { Collection } from './gacha';
import { initialMastery } from './mastery';
import { damageTaken, PARTY_POOL, recommendParty, rolePower, teamStats, type TeamStats } from './party';
import { seededRng } from './rng';
import { buildAdventure, buildBoss, type BattlePlan } from './session';
import { MULTIPLIERS, type MasteryMap } from './types';

const ALL_TYPES: MonType[] = ['ほのお', 'みず', 'くさ', 'ひかり', 'やみ'];

function masteryAt(level: 0 | 1 | 2): MasteryMap {
  const m = initialMastery();
  for (const b of MULTIPLIERS) m[b] = { level, levelSession: 1, seen: 1, correct: 1, wrong: 0 };
  return m;
}

/** てきが ぜんぶ 同じ子の よてい（ドロップは さいごの 1ぴき保証だけ）。 */
function planOf(seed: number, enemyId: string): BattlePlan {
  const info = Array.from({ length: 12 }, () => ({ id: enemyId, type: typeOf(enemyId), rarity: rarityOf(enemyId) }));
  const p = buildAdventure(masteryAt(1), seededRng(seed), { enemyInfo: info });
  return { ...p, enemies: p.enemies.map((e) => ({ ...e, dropRoll: 1 })) };
}

function play(start: BattleState, wrongAt: (n: number) => boolean = () => false) {
  let s = start;
  const hits: HitEvent[] = [];
  const answers: number[] = [];
  let n = 0;
  while (!s.finished) {
    if (wrongAt(n)) s = answer(s, -1).state;
    if (s.finished) break;
    answers.push(currentQuestion(s).answer);
    const r = answer(s, currentQuestion(s).answer);
    hits.push(r.event as HitEvent);
    s = r.state;
    n++;
  }
  return { state: s, hits, answers };
}

describe('3すくみ: ほのお ＞ くさ ＞ みず ＞ ほのお', () => {
  it('とくい・にがて・ふつう', () => {
    expect(BEATS).toEqual({ ほのお: 'くさ', くさ: 'みず', みず: 'ほのお' });
    expect(TRIANGLE).toEqual(['ほのお', 'くさ', 'みず']);
    expect(matchup('ほのお', 'くさ')).toBe('good');
    expect(matchup('くさ', 'みず')).toBe('good');
    expect(matchup('みず', 'ほのお')).toBe('good');
    expect(matchup('くさ', 'ほのお')).toBe('bad');
    expect(matchup('みず', 'くさ')).toBe('bad');
    expect(matchup('ほのお', 'みず')).toBe('bad');
    for (const t of TRIANGLE) expect(matchup(t, t)).toBe('even');
  });

  it('ひかり・やみ は どの あいてにも ふつう（されるのも ふつう）', () => {
    for (const t of ALL_TYPES) {
      for (const neutral of ['ひかり', 'やみ'] as MonType[]) {
        expect(matchup(neutral, t)).toBe('even');
        expect(matchup(t, neutral)).toBe('even');
      }
    }
    expect(matchup(undefined, 'くさ')).toBe('even');
    expect(matchup('ほのお', undefined)).toBe('even');
  });

  it('とくいと にがては うらおもて（A が B に とくい ⇔ B が A に にがて）', () => {
    for (const a of ALL_TYPES) {
      for (const b of ALL_TYPES) {
        const m = matchup(a, b);
        expect(matchup(b, a)).toBe(m === 'good' ? 'bad' : m === 'bad' ? 'good' : 'even');
      }
    }
    // 3すくみの どの子も、とくいな あいてと にがてな あいてが 1つずつ
    for (const t of TRIANGLE) {
      expect(strongAgainst(t)).not.toBeNull();
      expect(weakAgainst(t)).not.toBeNull();
      expect(matchup(t, strongAgainst(t)!)).toBe('good');
      expect(matchup(t, weakAgainst(t)!)).toBe('bad');
    }
    expect(strongAgainst('ひかり')).toBeNull();
    expect(weakAgainst('やみ')).toBeNull();
    expect(MATCHUP_MARK).toEqual({ good: '◎', bad: '△', even: '' });
  });
});

describe('3すくみ: 小さな数字だけ かわる', () => {
  it('なかまの ついげき: とくい 2ばい / にがて はんぶん（さいてい 1）/ ふつう そのまま', () => {
    expect(pursuitWith(5, 'good')).toBe(10);
    expect(pursuitWith(10, 'good')).toBe(20);
    expect(pursuitWith(20, 'good')).toBe(40);
    expect(pursuitWith(10, 'bad')).toBe(5);
    expect(pursuitWith(20, 'bad')).toBe(10);
    expect(pursuitWith(5, 'bad')).toBe(3);
    expect(pursuitWith(1, 'bad')).toBe(1);
    expect(pursuitWith(15, 'even')).toBe(15);
    for (const m of ['good', 'bad', 'even'] as const) expect(pursuitWith(0, m)).toBe(0);
    expect(PARTNER_PURSUIT).toBe(5);
  });

  it('てきの こうげき: ガードで はんぶん / ガードなし＋あいぼうが にがてで 1.5ばい（5きざみ・さいてい 5）', () => {
    expect(enemyAttackWith(10, true, false)).toBe(5);
    expect(enemyAttackWith(20, true, false)).toBe(10);
    expect(enemyAttackWith(30, true, false)).toBe(15);
    expect(enemyAttackWith(5, true, false)).toBe(5);
    expect(enemyAttackWith(10, false, true)).toBe(15);
    expect(enemyAttackWith(20, false, true)).toBe(30);
    expect(enemyAttackWith(10, false, false)).toBe(10);
    // ガードが いれば、あいぼうが にがてでも はんぶん
    expect(enemyAttackWith(20, true, true)).toBe(10);
    expect(enemyAttackWith(0, true, true)).toBe(0);
    for (const raw of [5, 10, 15, 20, 25, 30, 40]) {
      expect(enemyAttackWith(raw, true, false) % 5).toBe(0);
      expect(enemyAttackWith(raw, false, true) % 5).toBe(0);
      expect(enemyAttackWith(raw, true, false)).toBeLessThanOrEqual(raw);
      expect(enemyAttackWith(raw, false, true)).toBeGreaterThanOrEqual(raw);
    }
  });

  it('パーティの あいしょう: とくいな子が 1ぴきでも いれば ガード。ガードなしで あいぼうが にがてな時だけ ピンチ', () => {
    // あいぼう ほのお ＋ なかま みず・やみ vs くさ → あいぼうが とくい
    expect(teamMatchup('ほのお', ['みず', 'やみ'], 'くさ')).toEqual({ partner: 'good', allies: ['bad', 'even'], guard: true, exposed: false, guardSlot: -1 });
    // あいぼう みず（にがて）でも、なかまの ほのおが まもる（なかまが 前に出る）
    expect(teamMatchup('みず', ['やみ', 'ほのお'], 'くさ')).toEqual({ partner: 'bad', allies: ['even', 'good'], guard: true, exposed: false, guardSlot: 1 });
    // あいぼうも なかまも とくい → なかまが 前に出る
    expect(teamMatchup('ほのお', ['ほのお'], 'くさ').guardSlot).toBe(0);
    // ガードなし ＋ あいぼうが にがて → ピンチ（1.5ばい）
    expect(teamMatchup('みず', ['やみ', 'ひかり'], 'くさ')).toMatchObject({ guard: false, exposed: true, guardSlot: null });
    // なかまだけ にがて（あいぼうは ふつう）→ こうげきは ふつう
    expect(teamMatchup('ほのお', ['くさ'], 'ほのお')).toMatchObject({ partner: 'even', allies: ['bad'], guard: false, exposed: false });
    expect(teamMatchup('くさ', ['みず'], 'くさ')).toMatchObject({ partner: 'even', allies: ['bad'], guard: false, exposed: false });
    // ひかり・やみ の てき、ぞくせいの ない てきは いつも ふつう
    for (const enemy of ['ひかり', 'やみ', undefined] as const) {
      expect(teamMatchup('ほのお', ['みず', 'くさ'], enemy)).toEqual({ partner: 'even', allies: ['even', 'even'], guard: false, exposed: false, guardSlot: null });
    }
  });

  it('なかま画面の ◎／△: あいての ぞくせい 3つに たいする パーティの あいしょう', () => {
    expect(coverage('ほのお', [])).toEqual([
      { enemy: 'ほのお', mark: 'even' },
      { enemy: 'くさ', mark: 'good' },
      { enemy: 'みず', mark: 'bad' },
    ]);
    // 3しょく そろえば ぜんぶ ◎
    expect(coverage('ほのお', ['みず', 'くさ']).map((c) => c.mark)).toEqual(['good', 'good', 'good']);
    // にがてな あいてを なかまが カバー
    expect(coverage('ほのお', ['くさ']).map((c) => c.mark)).toEqual(['even', 'good', 'good']);
    expect(coverage('ほのお', ['やみ', 'ひかり']).map((c) => c.mark)).toEqual(['even', 'good', 'bad']);
  });
});

describe('3すくみ バトル: 学習の芯は かわらない', () => {
  const GRASS = 'hanago'; // くさ
  const fire = teamStats(['tentogo', 'hitoden'], false, undefined, 'ほのお'); // あいぼう◎ / テントゴ◎ / ヒトデン△
  const weak = teamStats(['tebukuron', 'chikutan'], false, undefined, 'みず'); // あいぼう△ / なかまは ふつう → ピンチ
  const guarded = teamStats(['tebukuron', 'tentogo'], false, undefined, 'みず'); // あいぼう△ でも テントゴが ガード
  const plain = teamStats(['tentogo', 'hitoden']); // ぞくせいを わたさない（まえの バージョンと 同じ）
  const teams: [string, TeamStats][] = [['fire', fire], ['weak', weak], ['guarded', guarded], ['plain', plain]];

  it('ぞくせいを わたさない パーティは ぜんぶ ふつう（まえと 同じ）', () => {
    const s = createBattle('adventure', planOf(1, GRASS), plain);
    expect(currentMatchup(s)).toEqual({ partner: 'even', allies: [], guard: false, exposed: false, guardSlot: null });
    const { hits } = play(s);
    for (const h of hits) {
      expect(h.pursuit).toEqual(h.finished ? h.pursuit : plain.pursuits);
      expect(h.pursuitMatchups.every((m) => m === 'even')).toBe(true);
      expect(h.partnerPursuit).toBe(0);
      if (h.attack) expect(h.attack).toMatchObject({ scaled: h.attack.raw, guard: false, exposed: false, guardSlot: null });
    }
  });

  it('大きく出る数字は いつも 答えの数。出る問題・問題数・おぼえ度の きろくは パーティに よらない', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const wrongAt = (n: number) => (n + seed) % 4 === 0;
      const runs = teams.map(([, team]) => play(createBattle('adventure', planOf(seed, GRASS), team), wrongAt));
      for (const run of runs) {
        expect(run.hits).toHaveLength(12);
        run.hits.forEach((h, i) => expect(h.damage).toBe(run.answers[i]));
        expect(run.answers).toEqual(runs[0].answers);
        expect(run.state.results).toEqual(runs[0].state.results);
        expect(run.state.maxCombo).toBe(runs[0].state.maxCombo);
        // 正解で もらう メダル（はらした ごほうびを のぞく）・コンボ・フィーバー・ひっさつゲージも 同じ
        const core = (r: typeof run) => r.hits.map((h) => [h.medals - (h.enemyDefeated ? DEFEAT_BONUS.adventure : 0), h.combo, h.fever, h.feverStarted, h.retry]);
        expect(core(run)).toEqual(core(runs[0]));
      }
    }
  });

  it('やり直しの正解は メダル 0・ついげきなし（とくいでも 同じ）', () => {
    const { hits } = play(createBattle('adventure', planOf(7, GRASS), fire), (n) => n === 2);
    const retry = hits[2];
    expect(retry.retry).toBe(true);
    expect(retry.medals - (retry.enemyDefeated ? DEFEAT_BONUS.adventure : 0)).toBe(0);
    expect(retry.pursuit).toEqual([]);
    expect(retry.pursuitMatchups).toEqual([]);
    expect(retry.partnerPursuit).toBe(0);
  });

  it('とくい: なかまの ついげきが 2ばい「ばつぐん！」＋ あいぼうの 小ついげき。にがては はんぶん', () => {
    const s = createBattle('adventure', planOf(3, GRASS), fire);
    expect(currentMatchup(s)).toMatchObject({ partner: 'good', allies: ['good', 'bad'], guard: true, exposed: false, guardSlot: 0 });
    const { hits, state } = play(s);
    const [tentogo, hitoden] = fire.pursuits;
    for (const h of hits) {
      expect(h.pursuitMatchups).toEqual(['good', 'bad']);
      expect(h.pursuit).toEqual([tentogo * 2, Math.max(1, Math.round(hitoden / 2))]);
      expect(h.partnerPursuit).toBe(PARTNER_PURSUIT);
    }
    expect(state.pursuitDamage).toBe(12 * (tentogo * 2 + Math.round(hitoden / 2) + PARTNER_PURSUIT));
    // ひかり・やみ の てきには ふつう
    const even = play(createBattle('adventure', planOf(3, 'tebukuron'), fire)).hits;
    for (const h of even) {
      expect(h.pursuit).toEqual(fire.pursuits);
      expect(h.partnerPursuit).toBe(0);
    }
  });

  it('てきの こうげき: ガードで はんぶん / ガードなし＋あいぼうが にがてで 1.5ばい / ふつうは そのまま', () => {
    // 1問目で まちがえて ついげきなし → モヤが のこって こうげきが とんでくる
    const attacksOf = (team: TeamStats, enemyId = GRASS) =>
      play(createBattle('adventure', { ...planOf(11, enemyId), difficulty: 'easy' }, team), () => true)
        .hits.map((h) => h.attack)
        .filter((a) => a !== null);
    const g = attacksOf(guarded);
    const w = attacksOf(weak);
    const p = attacksOf(plain);
    expect(g.length).toBeGreaterThan(0);
    expect(w.length).toBeGreaterThan(0);
    expect(p.length).toBeGreaterThan(0);
    for (const a of g) {
      expect(a).toMatchObject({ guard: true, exposed: false, guardSlot: 1 });
      expect(a.scaled).toBe(enemyAttackWith(a.raw, true, false));
      expect(a.scaled).toBeLessThanOrEqual(a.raw);
      expect(a.damage).toBe(damageTaken(a.scaled, guarded.defense));
      expect(a.blocked).toBe(a.scaled - a.damage);
    }
    for (const a of w) {
      expect(a).toMatchObject({ guard: false, exposed: true, guardSlot: null });
      expect(a.scaled).toBe(enemyAttackWith(a.raw, false, true));
      expect(a.scaled).toBeGreaterThan(a.raw);
      expect(a.damage).toBe(damageTaken(a.scaled, weak.defense));
    }
    for (const a of p) expect(a).toMatchObject({ scaled: a.raw, guard: false, exposed: false });
    // にがてな あいぼうでも、ひかり・やみ の てきなら ふつう
    for (const a of attacksOf(weak, 'chikutan')) expect(a).toMatchObject({ scaled: a.raw, guard: false, exposed: false });
  });

  it('やさしい なら にがてでも 負けない: げんきが 0 に なっても その場で ふっかつし、12問 さいごまで できる', () => {
    for (const seed of [1, 2, 3]) {
      const { state, hits } = play(createBattle('adventure', { ...planOf(seed, GRASS), difficulty: 'easy' }, weak), () => true);
      expect(state.finished).toBe(true);
      expect(state.results).toHaveLength(12);
      expect(state.partyHp).toBeGreaterThan(0);
      expect(hits[hits.length - 1].enemyDefeated).toBe(true);
    }
  });

  it('ぬし（ひかり）は どの あいぼうでも ふつう。9問 固定', () => {
    for (const partner of Object.values(PARTNERS)) {
      const team = teamStats(['tentogo', 'hitoden'], false, undefined, partner.type);
      const plan = buildBoss(seededRng(5), { difficulty: 'easy', enemyInfo: [{ id: 'gotchi', type: typeOf('gotchi') }] });
      const { hits, state } = play(createBattle('boss', plan, team), (n) => n % 2 === 0);
      expect(hits).toHaveLength(9);
      expect(state.drops).toEqual([]);
      for (const h of hits) {
        expect(h.partnerPursuit).toBe(0);
        expect(h.pursuitMatchups.every((m) => m === 'even')).toBe(true);
        if (h.attack) expect(h.attack).toMatchObject({ scaled: h.attack.raw, guard: false, exposed: false });
      }
    }
  });
});

describe('3すくみ: おすすめ へんせい', () => {
  const own = (ids: readonly string[]): Collection => Object.fromEntries(ids.map((id) => [id, { count: 1, kizuna: 0, shiny: false, seen: true }]));
  const opts = (partnerType: MonType) => [undefined, undefined, { partnerType }] as const;

  it('同じ つよさなら、まだ いない 3すくみの ぞくせいを もつ子を えらぶ（3しょく そろう）', () => {
    const c = own(['tebukuron', 'chikutan', 'tentogo', 'hitoden', 'hanago']);
    for (const partnerType of TRIANGLE) {
      const party = recommendParty(c, PARTY_POOL, ...opts(partnerType));
      expect(party).toHaveLength(2);
      const types = party.map((id) => typeOf(id));
      expect(new Set([partnerType, ...types]).size).toBe(3);
      expect(coverage(partnerType, types).map((x) => x.mark)).toEqual(['good', 'good', 'good']);
    }
  });

  it('つよさが 先（★が 高い子は ぞくせいより ゆうせん）', () => {
    const c = own(['tebukuron', 'hitoden', 'hanago', 'mikazukin', 'nijipega']);
    const party = recommendParty(c, PARTY_POOL, ...opts('ほのお'));
    expect(party.slice().sort()).toEqual(['mikazukin', 'nijipega']);
    expect(rolePower('mikazukin')).toBeGreaterThan(rolePower('hitoden'));
  });

  it('あいぼうの ぞくせいを わたさない時は、まえと 同じ えらびかた', () => {
    const rng = seededRng(99);
    for (let i = 0; i < 40; i++) {
      const c = own(WILD_5.filter(() => rng() < 0.5));
      const before = recommendParty(c, PARTY_POOL);
      expect(recommendParty(c, PARTY_POOL, undefined, undefined, {})).toEqual(before);
      // ぞくせいを 見ても、えらぶ子の つよさの 合計は さがらない
      for (const partnerType of TRIANGLE) {
        const withType = recommendParty(c, PARTY_POOL, ...opts(partnerType));
        const power = (p: readonly string[]) => p.reduce((n, id) => n + rolePower(id), 0);
        expect(withType).toHaveLength(before.length);
        expect(power(withType)).toBe(power(before));
      }
    }
  });
});
