import type {SaveData} from '../store/saveData';
import {forms} from './anchors';

const dayMs=86_400_000;
const jstOffset=9*3_600_000;
export const festivalDay=(now=Date.now())=>Math.floor((now+jstOffset)/dayMs);
export const dateOfFestival=(day:number)=>new Date(day*dayMs).toISOString().slice(0,10);
export const festivalReward=40;

export type FestivalReceipt={day:number;cycle:number};
export function readFestivalReceipt(raw:unknown):FestivalReceipt|undefined {
  if (!raw||typeof raw!=='object') return;
  const {day,cycle}=raw as Partial<FestivalReceipt>;
  if (typeof day==='number'&&Number.isSafeInteger(day)&&day>=10957&&day<47482&&
      typeof cycle==='number'&&Number.isSafeInteger(cycle)&&cycle>=1&&cycle<=10000) return {day,cycle};
}
export function festivalOffer(save:SaveData,skipped:number|undefined,now=Date.now()) {
  const day=festivalDay(now), minute=Math.floor(((now+jstOffset)%dayMs)/60000);
  if (!save.partner||minute<360||minute>=1170||skipped===day||
      (save.festivalReceipt&&day-save.festivalReceipt.day<14)) return;
  const zpd=Object.values(save.zpd.tracks).reduce((n,track)=>n+track.answered,0);
  if(zpd<10&&save.log.reduce((n,entry)=>n+(entry.temple?0:entry.total),0)<10) return;
  return forms[(save.festivalReceipt?.cycle??0)%forms.length];
}
