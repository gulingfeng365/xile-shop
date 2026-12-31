import {hobbies} from '../../site/city2d-leisure.js';
// The active street schedule is sent on both world reads and heartbeats.
// Never echo free text or a saved object from a roster member's pause.
const publicPauses=new Set(['托人带话','听家里捎来的话','赴约叙旧','交换联系方式','驻足交谈',
 '一起吃饭','停下交谈','驻足聊天',...hobbies.map(h=>'一起'+h.action)]);
export function publicCrewPause([id,v]){
 if(!id.startsWith('civic-'))return [id,v];
 const {until,delay,end,hobby}=v;
 return [id,{label:publicPauses.has(v.label)?v.label:'待命',
  ...(Number.isFinite(until)?{until}:{}),...(Number.isFinite(delay)?{delay}:{}),...(Number.isFinite(end)?{end}:{}),
  ...(Number.isSafeInteger(hobby)&&hobby>=0&&hobby<hobbies.length?{hobby}:{})}]
}
