// A disposable course over the real island graph. Never receives or returns SaveData.
import { advanceSugoroku, isBlockedAtWall, rollDice, SUGOROKU_FORK_NODE, SUGOROKU_START, type SugorokuBranch, type SugorokuNodeId } from './quest';
import { makeQuestion } from './questions';
import { type Rng } from './rng';
import type { Question, QuestionOp } from './types';
import { makeSansu } from './sansu';
import { makeDivisionQuestions } from './division';
import { getOpLevel, tagZpd, type Zpd } from './zpd';
export interface IslandReplay {
  blend:boolean; divisors:readonly number[]; dan:number; node:SugorokuNodeId; branch?:SugorokuBranch; wall3:boolean; wall6:boolean; done:boolean;
  question:Question; turn:number; missed:boolean; steps:number; trail:SugorokuNodeId[];
}
const question=(dan:number,zpd:Zpd,rng:Rng,turn:number,blend:boolean,divisors:readonly number[])=>{
  const cycle:QuestionOp[]=blend ? ['mul','add','mul','sub',...(divisors.length ? ['div'] as const : [])] : ['mul'];
  const op=cycle[turn%cycle.length];
  const q=op==='add'||op==='sub' ? makeSansu(rng,getOpLevel(zpd,op),dan,op)
    : op==='div' ? makeDivisionQuestions({dans:divisors,mastery:{}},1,rng,getOpLevel(zpd,'div'))[0]
    : makeQuestion(1+Math.floor(rng()*9),3,rng,dan);
  return tagZpd(q,zpd);
};
export const newReplay=(dan:number,zpd:Zpd,rng:Rng,blend=true,divisors:readonly number[]=[]):IslandReplay=>({
  dan,blend,divisors,node:SUGOROKU_START,wall3:false,wall6:false,done:false,question:question(dan,zpd,rng,0,blend,divisors),turn:0,missed:false,steps:0,trail:[SUGOROKU_START]
});
export function replayAnswer(p:IslandReplay,zpd:Zpd,turn:number,choice:number,rng:Rng,branch?:SugorokuBranch):IslandReplay {
  if (p.done || turn!==p.turn || !p.question.choices.includes(choice)) return p;
  if (choice!==p.question.answer) return p.missed ? p : {...p,missed:true};
  const wall=isBlockedAtWall(p.node,p,false);
  if (wall===7) return {...p,done:true,turn:p.turn+1};
  const walls={wall3:p.wall3||wall===3,wall6:p.wall6||wall===6};
  const route=p.node===SUGOROKU_FORK_NODE ? branch ?? p.branch : p.branch;
  if (p.node===SUGOROKU_FORK_NODE && route!=='safe' && route!=='bold') return p;
  const steps=rollDice(rng), move=advanceSugoroku(p.node,steps,route,walls,false);
  return {...p,...walls,node:move.final,branch:route,steps,trail:move.path,turn:p.turn+1,missed:false,question:question(p.dan,zpd,rng,p.turn+1,p.blend,p.divisors)};
}
