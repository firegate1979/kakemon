import { describe, expect, it } from 'vitest';
import { answer, createBattle, damageOf } from './battle';
import { initialMastery } from './mastery';
import { seededRng } from './rng';
import { buildAdventure, resultsByDan } from './session';
import { BRIDGE_KINDS, bridgeChoice, makeStructureBridge } from './structureBridge';
import { freshZpd } from './zpd';
import { MULTIPLIERS } from './types';

describe('構造ブリッジ', () => {
  it.each(BRIDGE_KINDS)('%s の正解が一意で、既存の3択バトルで判定できる', (kind) => {
    for (let round = 0; round < 60; round++) {
      const q = makeStructureBridge(kind, seededRng(round + 1), [2, 3, 5], round);
      const bridge = q.bridge!;
      const labels = q.choices.map((c) => bridgeChoice(bridge, c));
      expect(labels).toHaveLength(3);
      expect(new Set(labels).size).toBe(3);
      expect(q.choices.filter((c) => c === q.answer)).toHaveLength(1);
      const label = bridgeChoice(bridge, q.answer);
      const operands = bridge.prompt.match(/\d+/g)!.map(Number);
      if (kind === 'operation') {
        const [a, b] = operands.filter((_, i) => bridge.prompt.startsWith('1さら') ? i > 0 : true);
        expect(label).toBe(`${a} ${round % 2 === 1 ? '÷' : '×'} ${b}`);
      } else if (kind === 'distribute') {
        const [a, b] = operands;
        expect(label).toBe(`${a} × ${b - 5}`);
      } else {
        const [a, b] = operands;
        const solution = round % 3 === 0 ? b / a : b - a;
        expect(Number(label)).toBe(round % 3 === 2 ? -solution : solution);
      }
      const state = createBattle('adventure', { questions: [q], enemies: [{ hp: 100, attack: 10 }], attackEvery: 3, dan: 7 });
      const wrong = answer(state, q.choices.find((c) => c !== q.answer)!);
      expect(wrong.event.type).toBe('miss');
      const hit = answer(wrong.state, q.answer, { elapsedMs: 500, quickThresholdMs: 5000 });
      expect(hit.event).toMatchObject({ type: 'hit', bridge: true, damage: damageOf(q, 7), retry: true });
      expect(resultsByDan([q], hit.state.results, 7).size).toBe(0);
    }
  });

  it('既習の九九を足場にし、12問・復習ペア・既存のおぼえ度を保つ', () => {
    const mastery = initialMastery();
    for (const b of MULTIPLIERS) Object.assign(mastery[b], { level: 2, seen: 2 });
    const opts = { dan: 7, firstAdventure: false, bridgeRound: 0, zpd: freshZpd(),
      care: { dan: 5, mastery: initialMastery(), setbacks: [4] }, division: { dans: [5], mastery: {} } };
    const { questions } = buildAdventure(mastery, seededRng(67), opts);
    expect(questions).toHaveLength(12);
    expect(questions.filter((q) => q.bridge)).toHaveLength(2);
    expect(questions.filter((q) => q.bridge).every((q) => q.zpdLevel === undefined)).toBe(true);
    expect(questions).toEqual(expect.arrayContaining([expect.objectContaining({ a: 5, b: 4, answer: 20 }),
      expect.objectContaining({ op: 'div', a: 20, b: 5, answer: 4 })]));
    for (const extra of [{ firstAdventure: true }, { care: { ...opts.care, sos: true } }, { arithmeticVenue: 'dungeon' as const }]) {
      expect(buildAdventure(mastery, seededRng(67), { ...opts, ...extra }).questions.some((q) => q.bridge)).toBe(false);
    }
  });
});
