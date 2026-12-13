import { PLAYABLE_DANS } from '../data/stages';
import { isGraduated } from './challenge';
import { isOmiyage } from './advanced';
import { MULTIPLIERS, isMultiplication, type MasteryMap, type Question } from './types';

export const STALE_AFTER = 7;
export const SOS_MEDAL_CAP = 10;

export interface ReviewCare {
  completed: number;
  lastPlayed: Partial<Record<number, number>>;
  setbacks: Partial<Record<number, number[]>>;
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
    const setbacks = value?.setbacks?.[dan];
    if (Array.isArray(setbacks)) {
      const clean = MULTIPLIERS.filter((b) => setbacks.includes(b));
      if (clean.length) care.setbacks[dan] = clean;
    }
  }
  return care;
}

export function isDue(save: StudyProgress, dan: number): boolean {
  const { completed, lastPlayed, setbacks } = save.reviewCare;
  return save.stages[dan]?.bossDefeated === true &&
    (completed - (lastPlayed[dan] ?? 0) >= STALE_AFTER || !!setbacks[dan]?.length);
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
  resultCount: number,
  completed: boolean,
  bossCleared: number | null,
  rescued: number | null,
): ReviewCare {
  const clock = save.reviewCare.completed + Number(completed);
  const lastPlayed = { ...save.reviewCare.lastPlayed };
  const setbacks = { ...save.reviewCare.setbacks };
  if (completed) {
    for (const q of questions.slice(0, resultCount)) {
      if (q.guest) continue;
      if (isMultiplication(q.op) && !isOmiyage(q)) lastPlayed[q.a] = clock;
      if (q.op === 'div') lastPlayed[q.b] = clock;
    }
  }
  if (bossCleared !== null) lastPlayed[bossCleared] = clock;
  if (rescued !== null) lastPlayed[rescued] = clock;
  for (const dan of PLAYABLE_DANS) {
    if (!save.stages[dan]?.bossDefeated) continue;
    const before = save.masteryByDan[dan];
    const after = masteryByDan[dan];
    const weak = MULTIPLIERS.filter((b) =>
      after?.[b]?.level === 1 && (before?.[b]?.level === 2 || setbacks[dan]?.includes(b)));
    if (dan !== rescued && weak.length) setbacks[dan] = weak;
    else delete setbacks[dan];
  }
  return { completed: clock, lastPlayed, setbacks };
}
