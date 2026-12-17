import {localDay} from '../../site/city2d-leisure.js';
import {towns} from '../../site/city2d-jobs.js';

const timestamp=at=>Number.isSafeInteger(at)&&at>=0&&at<=8640000000000000;
const validText=text=>typeof text==='string'&&text.length>0;
const LIMIT=12;

// This screen is a projection of real commitments, not another time source
// or a job queue. It never accepts, cancels, completes or pays for an action.
export function personalAgenda(s,p,reunions){
 const entries=[];
 const append=(kind,label,at,state)=>{
  if(validText(label)&&timestamp(at))entries.push({kind,label,at,state});
 };
 for(const q of reunions.entries){
  append('reunion',q.name+'的约见',q.at,q.at<=s.now?'可以赴约':'未到约见时间');
 }
 const rail=p.railJourney;
 if(rail&&[rail.line,rail.to].every(validText))append('train',rail.line+' 到 '+rail.to,rail.until,rail.until<=s.now?'已到站，待确认':'行程进行中');
 const gig=p.daily?.gig;
 if(gig&&gig.day===localDay(s.now)&&Number.isInteger(gig.city)&&towns[gig.city])append('gig',towns[gig.city]+'的兼职委托',gig.ready,gig.ready<=s.now?'可交付，仍需到现场':'尚未到交付时间');
 const outing=p.outing;
 if(outing?.until>s.now&&validText(outing.name))append('outing','和'+outing.name+'同行',outing.until,'同行截止时间');
 entries.sort((a,b)=>a.at-b.at||a.kind.localeCompare(b.kind));
 return {entries:entries.slice(0,LIMIT),total:entries.length+Math.max(0,reunions.total-reunions.entries.length)};
}
