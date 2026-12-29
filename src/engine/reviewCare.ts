import { PLAYABLE_DANS } from '../data/stages';
import { isGraduated } from './challenge';
import { allMastered, isUnseenMastered } from './mastery';
import { isOmiyage } from './advanced';
import { MULTIPLIERS, isMultiplication, type MasteryMap, type Question, type QuestionResult } from './types';

const INTERVALS = [7, 16, 35] as const;
type ReviewStreak = 0 | 1 | 2;
export const SOS_MEDAL_CAP = 10;

export interface ReviewCare {
  completed: number;
  lastPlayed: Partial<Record<number, number>>;
  setbacks: Partial<Record<number, number[]>>;
  streaks?: Partial<Record<number, ReviewStreak>>;
}

type StudyProgress = Parameters<typeof isGraduated>[0] & {
  stages: Readonly<Record<number, { unlocked: boolean; bossDefeated: boolean; graduationCelebrated?: boolean }>>;
  reviewCare: ReviewCare;
};

export function freshReviewCare(): ReviewCare {
  return { completed: 0, lastPlayed: {}, setbacks: {} };
}

export function cleanReviewCare(value?: Partial<ReviewCare>): ReviewCare {
  const care = freshReviewCare();
  const completed = value?.completed;
  if (typeof completed === 'number' && Number.isSafeInteger(completed) && completed >= 0) care.completed = completed;
  for (const dan of PLAYABLE_DANS) {
    const last = value?.lastPlayed?.[dan];
    if (typeof last === 'number' && Number.isSafeInteger(last) && last >= 0 && last <= care.completed) care.lastPlayed[dan] = last;
    const streak = value?.streaks?.[dan];
    if (streak === 0 || streak === 1 || streak === 2) (care.streaks ??= {})[dan] = streak;
    const setbacks = value?.setbacks?.[dan];
    if (Array.isArray(setbacks)) {
      const clean = MULTIPLIERS.filter((b) => setbacks.includes(b));
      if (clean.length) care.setbacks[dan] = clean;
    }
  }
  return care;
}

export function reviewInterval(care: ReviewCare, mastery: MasteryMap, dan: number): number {
  const stable = allMastered(mastery) && !MULTIPLIERS.some((b) => isUnseenMastered(mastery[b]));
  return INTERVALS[stable ? care.streaks?.[dan] ?? 0 : 0];
}

export function isDue(save: StudyProgress, dan: number): boolean {
  const { completed, lastPlayed, setbacks } = save.reviewCare;
  return save.stages[dan]?.bossDefeated === true &&
    (completed - (lastPlayed[dan] ?? 0) >= reviewInterval(save.reviewCare, save.masteryByDan[dan] ?? {}, dan) || !!setbacks[dan]?.length);
}

export function dueDans(save: StudyProgress): number[] {
  return PLAYABLE_DANS.filter((dan) => isDue(save, dan)).sort((a, b) =>
    (save.reviewCare.lastPlayed[a] ?? 0) - (save.reviewCare.lastPlayed[b] ?? 0));
}

export function sosDans(save: StudyProgress): number[] {
  return dueDans(save).filter((dan) => isGraduated(save, dan)).slice(0, 2);
}

export function recordReviewCare(
  save: StudyProgress,
  masteryByDan: Readonly<Record<number, MasteryMap>>,
  questions: readonly Question[],
  results: readonly QuestionResult[],
  completed: boolean,
  bossCleared: number | null,
  rescued: number | null,
): ReviewCare {
  const clock = save.reviewCare.completed + Number(completed);
  const lastPlayed = { ...save.reviewCare.lastPlayed };
  const setbacks = { ...save.reviewCare.setbacks };
  const streaks = { ...save.reviewCare.streaks };
  const missed = new Set<number>();
  const supported = new Set<number>();
  const products = new Set<number>();
  results.forEach((result, i) => {
    const q = questions[i];
    if (!q || q.guest || q.bridge || q.remainder !== undefined || isOmiyage(q)) return;
    const product = isMultiplication(q.op);
    if (!product && q.op !== 'div') return;
    const dan = product ? q.a : q.b;
    if (completed) lastPlayed[dan] = clock;
    if (!result.firstTryCorrect) missed.add(dan);
    if (result.usedHint) supported.add(dan);
    if (product) products.add(dan);
  });
  if (bossCleared !== null) lastPlayed[bossCleared] = clock;
  if (rescued !== null) lastPlayed[rescued] = clock;
  for (const dan of PLAYABLE_DANS) {
    if (!save.stages[dan]?.bossDefeated) continue;
    if (missed.has(dan)) {
      streaks[dan] = 0;
      lastPlayed[dan] = clock;
    } else if (completed && products.has(dan) && !supported.has(dan) &&
      allMastered(masteryByDan[dan] ?? {}) && MULTIPLIERS.every((b) => masteryByDan[dan][b].seen > 0)) {
      streaks[dan] = streaks[dan] === 1 || streaks[dan] === 2 ? 2 : 1;
    }
    const before = save.masteryByDan[dan];
    const after = masteryByDan[dan];
    const weak = MULTIPLIERS.filter((b) =>
      after?.[b]?.level === 1 && (before?.[b]?.level === 2 || setbacks[dan]?.includes(b)));
    if (dan !== rescued && weak.length) setbacks[dan] = weak;
    else delete setbacks[dan];
  }
  return { completed: clock, lastPlayed, setbacks, ...(Object.keys(streaks).length ? { streaks } : {}) };
}
