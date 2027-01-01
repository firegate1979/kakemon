import { expect, it } from 'vitest';
import { correctChoice } from './advanced';
import { activeField, answer, armPartnerSkill, armSpecial, createBattle, currentQuestion, useAllySkill, waveRemainingHp } from './battle';
import { teamStats } from './party';
import { seededRng } from './rng';
import { buildWall, NUSHI_TILE } from './wall';

function playBatch(boost: boolean, elapsedMs: number, losses = 0, cheer?: 'limit') {
  let wins = 0, hpLosses = 0, remaining = 0;
  const team = teamStats(['rocchi', 'nijihanako'], 2, undefined, 'ほのお', 8);
  for (let seed = 0; seed < 1000; seed++) {
    const plan = buildWall(seededRng(seed), { dan: 8, tile: NUSHI_TILE, losses });
    plan.nushiCheer = cheer;
    if (!boost) {
      // Restore the pre-change 4,640 HP split for the same 18 questions.
      plan.enemies[0] = { ...plan.enemies[0], hp: 3480, minions: plan.enemies[0].minions?.map((e, i) => ({ ...e, hp: [650, 510][i] })) };
    }
    let battle = createBattle('boss', plan, team, 7);
    while (!battle.finished) {
      const q = currentQuestion(battle);
      const left = battle.questions.length - battle.results.length;
      if (q.b >= 7 || left <= 2) battle = armSpecial(battle);
      if (q.b >= 7) battle = armPartnerSkill(battle, 'burst');
      battle.allySkills?.forEach((_, slot) => { battle = useAllySkill(battle, slot)?.state ?? battle; });
      battle = answer(battle, correctChoice(q), {
        elapsedMs, quickThresholdMs: 4000, usedHint: !boost && elapsedMs >= 4000,
      }).state;
    }
    if (battle.won) wins++;
    else if (!battle.questionLimitReached) hpLosses++;
    remaining += waveRemainingHp(battle).remaining;
  }
  return { wins, hpLosses, avgRemaining: Math.round(remaining / 1000) };
}

it('measures the 8-times-table boss on the same 1,000 question seeds', () => {
  const before = playBatch(false, 7000);
  const after = playBatch(true, 7000);
  const retry = playBatch(true, 7000, 1, 'limit');
  console.info({ before, after, retry });
  expect(before.wins).toBe(0);
  expect(after.wins).toBeGreaterThanOrEqual(500);
  expect(retry.wins).toBeGreaterThanOrEqual(900);
});

it('boosts an unassisted slow first answer, preserving fast answers and retries', () => {
  const plan = buildWall(seededRng(42), { dan: 8, tile: NUSHI_TILE });
  const battle = createBattle('boss', plan);
  const q = currentQuestion(battle), correct = correctChoice(q);
  const slow = { elapsedMs: 7000, quickThresholdMs: 4000 };
  const slowHit = answer(battle, correct, slow);
  expect(slowHit.event).toMatchObject({ damage: q.answer * 1.25 });
  expect(slowHit.state.gauge).toBe(1);
  const quickHit = answer(battle, correct, { ...slow, elapsedMs: 3500 });
  expect(quickHit.event).toMatchObject({ quick: true, damage: q.answer * 1.5 });
  expect(quickHit.state.gauge).toBe(2);
  expect(answer(battle, correct, { ...slow, usedHint: true }).event).toMatchObject({ damage: q.answer });
  const retry = answer(battle, q.choices.find((c) => c !== correct)!, slow).state;
  expect(answer(retry, correct, slow).event).toMatchObject({ damage: q.answer });
});

it('starts the gauge at +2 or blocks half of the first boss attack only', () => {
  const plan = buildWall(seededRng(42), { dan: 8, tile: NUSHI_TILE });
  let shield = createBattle('boss', { ...plan, nushiCheer: 'hp' });
  let plain = createBattle('boss', plan);
  expect(createBattle('boss', { ...plan, nushiCheer: 'limit' }).gauge).toBe(2);
  const q = currentQuestion(shield);
  const miss = answer(shield, q.choices.find((c) => c !== correctChoice(q))!).state;
  expect(miss.cheerBarrier).toBe(true);
  let used = false;
  while (!plain.finished && !shield.finished) {
    const choice = correctChoice(currentQuestion(plain));
    const a = answer(plain, choice), b = answer(shield, choice);
    plain = a.state;
    shield = b.state;
    if (a.event.type !== 'hit' || b.event.type !== 'hit' || !a.event.attack || !b.event.attack) continue;
    if (b.event.attack.attackerIndex) {
      expect(b.event.attack.cheerBarrierUsed).toBeUndefined();
      continue;
    }
    expect(b.event.attack.damage).toBe(used ? a.event.attack.damage : Math.ceil(a.event.attack.damage / 2));
    expect(b.event.attack.cheerBarrierUsed).toBe(used ? undefined : true);
    expect(shield.cheerBarrier).toBe(false);
    used = true;
  }
  expect(used).toBe(true);
  expect(activeField(shield).length).toBe(3);
});
