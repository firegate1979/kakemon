// Fixed wire IDs and provisional anchors shared with the family WOFF validator.
export const forms = ['A', 'B', 'C'] as const;
export type Form = typeof forms[number];

export const anchors = {
  inverseAdd: ['Gf-RQ', 76, 0.33],
  inverseMul: ['Gf-RQ', 100, 0.33],
  inverseDiv: ['Gf-RQ', 104, 0.33],
  mentalStep: ['Gwm-num', 83, 0.33],
  mentalCarry: ['Gwm-num', 95, 0.33],
  mentalChange: ['Gwm-num', 105, 0.33],
  mentalGift: ['Gwm-num', 112, 0.33],
  recallAdd: ['Gq', 74, 0.33],
  recallSmall: ['Gr/Gs-N', 90, 0.33],
  recallLarge: ['Gr/Gs-N', 98, 0.33],
  recallDiv: ['Gr/Gs-N', 104, 0.33],
  matrix1: ['Gf', 78, 0.25],
  matrix2: ['Gf', 108, 0.25],
  fold1: ['Gv', 80, 0.25],
  fold2: ['Gv', 110, 0.25],
  reverse3: ['Gwm', 78, 0.08],
  reverse4: ['Gwm', 94, 0.08],
  reverse5: ['Gwm', 112, 0.08],
} as const;

export type ProbeKey = keyof typeof anchors;
export type ProbeItem = {
  id: string;
  domain: typeof anchors[ProbeKey][0];
  anchorMonths: number;
  guess: number;
  ind: 0 | 1;
  firstMs?: number;
  solveMs?: number;
};
export type Probe = {sessionId: string; day: string; form: Form; motorMs: number | null; items: ProbeItem[]};
export const errorKeys = ['regroupCarry10','offByOne','tableNeighbor','partialStepDrop','opOrRemainderErr'] as const;
export const rtKeys = ['kukuSmall','kukuLarge','kukuBase','continent','division','s0','s1','s2','s3','s4','s5'] as const;
export type ErrorKey = typeof errorKeys[number];
export type RtKey = typeof rtKeys[number];
export type Telemetry = {seq: number; rt: Partial<Record<RtKey, {n:number; logSum:number; logSqSum:number}>>;
  errors: Partial<Record<ErrorKey, {n:number; opp:number}>>};
export type CogReport = {slot: 'kake'; resetEpoch: number; probe?: Probe; telemetry?: Telemetry};

export function probeItem(form:Form, key:ProbeKey, right:boolean, firstMs?:number, solveMs?:number):ProbeItem {
  const [domain,anchorMonths,guess]=anchors[key];
  return {id:form+'.'+key,domain,anchorMonths,guess,ind:right ? 1 : 0,firstMs,solveMs};
}
