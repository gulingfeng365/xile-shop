// Ephemeral compare-and-swap fixture. The integration must supply the
// original single-owner store, never this fixture.
import {regionKey,sameActor} from '../src/access.mjs';
import {testMap} from './connection.mjs';

export function temporaryFence(actor){
 let row={phase:'active',actor,area:regionKey(actor,testMap),revision:1,mark:{event:11,revision:31}};
 const changes=[];
 function replace(next){
  row=structuredClone({...next,revision:row.revision+1});
  changes.push(row.phase);return structuredClone(row);
 }
 return {
  changes,replace,peek:()=>structuredClone(row),
  read:async()=>structuredClone(row),
  current:p=>sameActor(p,row.actor)&&p.owner===row.actor.owner&&p.version===row.actor.version,
  writable:p=>row.phase==='active'&&sameActor(p,row.actor)&&p.owner===row.actor.owner&&p.version===row.actor.version,
  cas:async(before,after)=>{
   if(before.revision!==row.revision||before.phase!==row.phase||before.intent?.token!==row.intent?.token||
     !sameActor(before.actor,row.actor)||row.actor.owner!==before.actor.owner)return null;
   return replace(after);
  }
 };
}
