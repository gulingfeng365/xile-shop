// Isolated read-only presentation. The injected detector is the Sol team's map
// geometry helper; this does not run its game state machine or write effects.
import {isolatedLakeMotionReadWithProvenance} from './world63-lake-dual-motion-read.mjs';
const common={canAsk:false,temporarilyDown:false,recoveryConfirmed:false,maySettle:false};
const state=(mode,visible,text)=>Object.freeze({...common,mode,visible,text});
const pending=state('pending-proof',false,'');
const deep=state('observed-deep',true,'游戏内深水，请注意水域风险。');
const shallows=state('observed-shallows',true,'当前观测：湖边浅水。');
const dry=state('observed-dry',false,'');

export function isolatedCommittedLakeObservation({owner,producer,render,...sources}={}){
 const observe=isolatedLakeMotionReadWithProvenance({...sources,owner,
  readCommittedFoot:pin=>producer?.readCommittedFoot?.(owner,pin)});
 let latest=0;
 // Non-owners cannot invalidate a legitimate pending render.
 return async (caller,commitId)=>{
  if(!owner||caller!==owner)return pending;
  const serial=++latest,result=await observe(caller,commitId);
  if(serial!==latest)return pending;
  const out=!result.observed?pending:result.region==='deep'?deep:result.region==='shore'?shallows:dry;
  render?.(out);
  return out;
 };
}
