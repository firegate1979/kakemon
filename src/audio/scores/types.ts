export type Note = readonly [step: number, midi: number, length: number];
export type Bar = readonly [root: number, chord: readonly number[], melody: readonly Note[], split?: readonly [root: number, chord: readonly number[]]];
export interface Score {
  bpm: number;
  swing: number;
  introBars: number;
  bars: readonly Bar[];
}
