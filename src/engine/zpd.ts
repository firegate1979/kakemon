// Difficulty evidence is local and distinct from island unlocks, currency and legacy mastery.
import { isStageDan, STAGE_ORDER } from '../data/stages';
import { QUESTION_LEVELS, type Question, type QuestionLevel, type QuestionOp, type QuestionResult } from './types';
export interface Count { answered: number; independent: number }
interface Sample { fact: string; independent: boolean; occasion: number }
export interface Track extends Count {
  auto: QuestionLevel; fixed: QuestionLevel | null; cooldown: number; window: Sample[];
  byFact: Record<string,Count>;
  byLevel: Partial<Record<QuestionLevel, Count>>;
}
/** facts: that day's per-formula tally ("op:a:b" → n answered / i independent), for the parents' daily report. */
export interface Day extends Count { ops: Partial<Record<QuestionOp, Count>>; facts?: Record<string, {n: number; i: number}> }
const FACTS_PER_DAY = 96;
const factKey = /^(mul|div|add|sub):[1-9]\d{0,2}:[1-9]\d?$/;
export interface Zpd { tracks: Record<string, Track>; days: Record<string, Day>; occasion: number }
const ops = ['add', 'sub', 'mul', 'div'] as const;
export const levelsFor = (op: QuestionOp) => op === 'mul' || op === 'div' ? QUESTION_LEVELS.slice(0,4) : QUESTION_LEVELS;
const key = (op: QuestionOp, dan?: number) => op === 'mul' ? 'mul:' + dan : op;
const zero = (): Count => ({answered: 0, independent: 0});
const fresh = (auto: QuestionLevel = 0, fixed: QuestionLevel | null = null): Track => ({ auto, fixed, cooldown: 0, window: [], ...zero(), byFact:{}, byLevel: {} });
export const freshZpd = (legacy: QuestionLevel = 0, fixed: QuestionLevel | null = null): Zpd =>
  ({ tracks: {add: fresh(legacy, fixed), sub: fresh(legacy, fixed)}, days: {}, occasion: 0 });
export const getTrack = (zpd: Zpd, op: QuestionOp, dan?: number): Track => zpd.tracks[key(op,dan)] ?? fresh();
export const getOpLevel = (zpd: Zpd, op: QuestionOp, dan?: number): QuestionLevel => {
  const t = getTrack(zpd, op, dan); return t.fixed ?? t.auto;
};
export function setZpdFixed(zpd: Zpd, op: QuestionOp, level: QuestionLevel|null, dan?: number): Zpd {
  if (!ops.includes(op) || op === 'mul' && !isStageDan(dan) || level !== null && !levelsFor(op).includes(level)) return zpd;
  return {...zpd,tracks:{...zpd.tracks,[key(op,dan)]:{...getTrack(zpd,op,dan),fixed:level}}};
}
const obj = (v: unknown): Record<string,unknown> => typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string,unknown> : {};
const nat = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0;
const count = (v: unknown): Count => ({ answered:nat(obj(v).answered), independent: Math.min(nat(obj(v).answered),nat(obj(v).independent)) });
const increment = (v: Count|undefined, independent: boolean): Count => ({ answered:(v?.answered ?? 0)+1, independent:(v?.independent ?? 0)+Number(independent) });
function validFact(op:QuestionOp,fact:string,dan?:number):boolean {
  if (!/^[1-9]\d{0,2}:[1-9]\d?$/.test(fact)) return false;
  const [a,b]=fact.split(':').map(Number);
  if (op==='mul') return a===dan && isStageDan(a) && b<=9;
  if (op==='div') return b<=10 && a%b===0 && a/b<=9;
  return a<=199 && (op==='add' ? a+b<=199 : a>b);
}
const validDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day);
export function cleanZpd(v: unknown, legacy: QuestionLevel, oldFixed: QuestionLevel|null): Zpd {
  const out = freshZpd(legacy,oldFixed), raw = obj(v);
  out.occasion = nat(raw.occasion);
  for (const [k,op] of [...(['add','sub','div'] as const).map(op => [op,op] as const), ...STAGE_ORDER.map(d => [key('mul',d),'mul'] as const)]) {
    const source = obj(raw.tracks)[k]; if (!source) continue;
    const t = obj(source), levels = levelsFor(op);
    const band = (val:unknown): QuestionLevel|null => levels.find(l => val === l) ?? null;
    const byLevel: Track['byLevel'] = {};
    for (const l of levels) if (obj(t.byLevel)[l]) byLevel[l]=count(obj(t.byLevel)[l]);
    const byFact=Object.fromEntries(Object.entries(obj(t.byFact)).filter(([f])=>validFact(op,f,Number(k.split(':')[1]))).slice(-128).map(([f,v])=>[f,count(v)]));
    const window = (Array.isArray(t.window) ? t.window.slice(-8) : []).flatMap(v => {
      const s = obj(v);
      return typeof s.fact === 'string' && /^\d{1,3}:\d{1,3}$/.test(s.fact) && typeof s.independent === 'boolean' && nat(s.occasion)>0 && nat(s.occasion)<=out.occasion
        ? [{fact:s.fact,independent:s.independent,occasion:nat(s.occasion)}] : [];
    });
    out.tracks[k]={auto:band(t.auto) ?? 0, fixed:band(t.fixed), cooldown:Math.min(3,nat(t.cooldown)),window,...count(t),byLevel,byFact};
  }
  const kept=Object.keys(obj(raw.days)).filter(validDay).sort().slice(-28);
  for (const day of kept) {
    const d=obj(obj(raw.days)[day]), sums:Day['ops']={};
    for (const op of ops) if (obj(d.ops)[op]) sums[op]=count(obj(d.ops)[op]);
    out.days[day]={...count(d),ops:sums};
    // the per-formula tally is only kept for the last 7 played days (small, report-only)
    if (kept.indexOf(day)>=kept.length-7 && d.facts) {
      const facts=Object.entries(obj(d.facts)).filter(([k])=>factKey.test(k)).slice(-FACTS_PER_DAY)
        .map(([k,v])=>{const n=nat(obj(v).n);return [k,{n,i:Math.min(n,nat(obj(v).i))}] as const;}).filter(([,v])=>v.n>0);
      if (facts.length) out.days[day].facts=Object.fromEntries(facts);
    }
  }
  return out;
}

/** One call per committed learning occasion. Retries contribute only the original result.
 * Pre-built plans may carry the old band after a change; those results are counted but cannot change the new band. */
export function recordZpd(zpd:Zpd, questions:readonly Question[], results:readonly QuestionResult[], day:string): Zpd {
  if (!validDay(day)) return zpd;
  let changed = false;
  const tracks = {...zpd.tracks}, occasion = zpd.occasion+1;
  let d:Day = zpd.days[day] ?? {...zero(),ops:{}};
  results.forEach((r,i) => {
    const q = questions[i]; if (!q || q.guest || q.zpdLevel === undefined) return;
    const op=q.op ?? 'mul', level=q.zpdLevel;
    if (!validFact(op,q.a+':'+q.b,q.a) || (r.op ?? 'mul')!==op || r.b!==q.b || !levelsFor(op).includes(level) || op==='mul' && !isStageDan(q.a)) return;
    changed = true;
    const k=key(op,q.a), prev=tracks[k] ?? fresh(), independent=r.firstTryCorrect === true && !r.usedHint;
    const fact=q.a+':'+q.b, byFact={...prev.byFact};
    delete byFact[fact]; byFact[fact]=increment(prev.byFact[fact],independent);
    if (Object.keys(byFact).length>128) delete byFact[Object.keys(byFact)[0]];
    const t={...prev,byFact,...increment(prev,independent),byLevel:{...prev.byLevel,[level]:increment(prev.byLevel[level],independent)}};
    const fk=op+':'+fact, tally={...d.facts}, was=tally[fk];
    delete tally[fk]; tally[fk]={n:(was?.n??0)+1,i:(was?.i??0)+Number(independent)};
    if (Object.keys(tally).length>FACTS_PER_DAY) delete tally[Object.keys(tally)[0]];
    d={...increment(d,independent),ops:{...d.ops,[op]:increment(d.ops[op],independent)},facts:tally};
    if (prev.fixed===null && !q.zpdFixed && prev.auto===level) {
      t.window=[...prev.window,{fact:q.a+':'+q.b,independent,occasion}].slice(-8);
      if (t.cooldown>0) t.cooldown--;
      else {
        const recent=t.window.slice(-4);
        const down=recent.length===4 && recent.filter(s=>!s.independent).length>=3;
        const successes=t.window.filter(s=>s.independent);
        const up=t.window.length===8 && successes.length>=7 && new Set(successes.map(s=>s.fact)).size>=3 && new Set(successes.map(s=>s.occasion)).size>=2;
        const newLevel=Math.min(levelsFor(op).at(-1)!,Math.max(0,level + (down ? -1 : up ? 1 : 0))) as QuestionLevel;
        if (newLevel!==level) { t.auto=newLevel; t.window=[]; t.cooldown=3; }
      }
    }
    tracks[k]=t;
  });
  if (!changed) return zpd;
  const days={...zpd.days,[day]:d};
  Object.keys(days).sort().slice(0,-28).forEach(k=>delete days[k]);
  return {tracks,days,occasion};
}

/** Presentation only: engine choice/answer and island damage remain the original fact. */
export function tagZpd(q:Question,zpd:Zpd): Question {
  const op=q.op ?? 'mul';
  if (q.bridge || q.guest || q.remainder !== undefined || op==='mul' && (q.b>9 || !isStageDan(q.a))) return q;
  const t=getTrack(zpd,op,q.a);
  const level=op==='add'||op==='sub' ? q.level : (t.fixed ?? t.auto);
  if (level===undefined || op==='mul' && level===3 && !factorChoices(q)) return q;
  return {...q,zpdLevel:level,zpdFixed:t.fixed!==null};
}
function factorChoices(q:Question):boolean {
  return q.a>0 && q.b>=1 && q.b<=9 && q.answer===q.a*q.b &&
    q.choices.includes(q.answer) && new Set(q.choices).size===q.choices.length &&
    q.choices.every(c=>Number.isSafeInteger(c) && c>0 && c%q.a===0);
}
export const inverseMul = (q:Question) => (!q.op || q.op==='mul') && q.zpdLevel===3 && factorChoices(q);
export const shownChoice = (q:Question,n:number) => inverseMul(q) ? n/q.a : n;
/** Compact clues for the introductory bands, not an extra answer attempt. */
export function promptCue(q:Question): string|undefined {
  if (q.zpdLevel===undefined || q.guest || q.remainder!==undefined) return;
  const mul=!q.op||q.op==='mul';
  if (mul && q.zpdLevel===0) return q.a>10 ? '10のまとまり と のこり に わけよう' : q.a+'こずつ '+q.b+'くみ';
  if (mul && q.zpdLevel===1) return q.a>10 ? '10×'+q.b+' と '+(q.a-10)+'×'+q.b : q.a+'ずつ とびかぞえ';
  if (q.op==='div' && q.zpdLevel===0) return q.b+'人で おなじかずに わけよう';
  if (q.op==='div' && q.zpdLevel===1) return q.b+'こずつ なんくみ？';
}
export const inverseDiv = (q:Question) => q.op==='div' && q.zpdLevel===3;
