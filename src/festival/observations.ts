import {correctChoice,isOmiyage,omiyageSteps,remainderChoice} from '../engine/advanced';
import type {Question} from '../engine/types';
import type {ErrorKey,RtKey} from './anchors';

export function errorFor(q:Question,chosen:number):ErrorKey|undefined {
  if (chosen===correctChoice(q)) return;
  const op=q.op??'mul';
  if (q.remainder!==undefined) {
    const {quotient,remainder}=remainderChoice(chosen);
    if ((quotient===q.answer&&remainder!==q.remainder)||
        (quotient===q.remainder&&remainder===q.answer)||
        (quotient===q.a-q.b&&remainder===0)) return 'opOrRemainderErr';
    return;
  }
  const delta=Math.abs(chosen-q.answer);
  if (op==='add'||op==='sub') {
    const regroup=op==='add'?q.a%10+q.b%10>=10:q.a%10<q.b%10;
    if (regroup&&delta===10) return 'regroupCarry10';
    if (delta===1) return 'offByOne';
    const opposite=op==='add'?Math.abs(q.a-q.b):q.a+q.b;
    if (chosen===opposite||chosen===q.a*q.b) return 'opOrRemainderErr';
  } else if(op==='mul') {
    if(q.a>=11&&q.a<=19){
      const partial=isOmiyage(q)?omiyageSteps(q.a,q.b):{bundles:10*q.b,onesProduct:(q.a-10)*q.b};
      if(chosen===partial.bundles||chosen===partial.onesProduct)return 'partialStepDrop';
    }
    if ([q.a*(q.b-1),q.a*(q.b+1),(q.a-1)*q.b,(q.a+1)*q.b].includes(chosen))return 'tableNeighbor';
    if (chosen===q.a+q.b||chosen===Math.abs(q.a-q.b))return 'opOrRemainderErr';
  } else if (chosen===q.a-q.b||chosen===q.a+q.b||chosen===q.a*q.b) return 'opOrRemainderErr';
}

export function rtGroup(q:Question):RtKey|undefined {
  switch (q.op??'mul'){
    case 'div': return 'division';
    case 'add':case 'sub': return q.level===undefined?undefined:`s${q.level}`;
    case 'mul':
      if(q.a===1||q.a===10)return 'kukuBase';
      if(q.a>=2&&q.a<=5)return 'kukuSmall';
      if(q.a>=6&&q.a<=9)return 'kukuLarge';
      if(q.a>=11&&q.a<=19)return 'continent';
  }
}
export function firstObservation(q:Question,chosen:number,elapsedMs:number|undefined) {
  const right=chosen===correctChoice(q);
  const opportunities=new Set(q.choices.map(n=>errorFor(q,n)).filter((key):key is ErrorKey=>key!==undefined));
  const error=errorFor(q,chosen);
  const group=rtGroup(q);
  const logTime=right&&group&&elapsedMs!==undefined&&elapsedMs>=250&&elapsedMs<=30000 ? Math.log(elapsedMs) : undefined;
  return {opportunities,error,group,logTime};
}
