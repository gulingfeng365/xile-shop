import {sceneCondition} from './player-scene-condition.mjs';
import {isWorld63PracticeFixture} from './world63-swim-practice.mjs';
import {openWorld63SwimPracticeSqlite} from './world63-swim-practice-sqlite.mjs';

// Own adapter only. The caller supplies the pinned 226868a committed
// observation factory. No mobility source is modified, forked or spliced.
export const isolatedLakeSwimEvidencePolicy=Object.freeze({mode:'isolated-lake-swim-evidence'});
const keys=['uid','cid','generation','sessionBinding','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs'];
const key=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const integer=(v,min)=>Number.isSafeInteger(v)&&v>=min;
const disposition=Object.freeze({canAsk:false,temporarilyDown:false,recoveryConfirmed:false,maySettle:false});
const state=(mode,visible,text,qualification='unknown')=>Object.freeze({...disposition,mode,visible,text,qualification});
const pending=state('pending-proof',false,'');
const shore=state('observed-shallows',true,'当前观测：湖边浅水。');
const dry=state('observed-dry',false,'');
const unknown=state('observed-deep',true,'游戏内深水 · 游泳资格未核实。');
const trained=state('observed-deep',true,'游戏内深水 · 游泳资格已核实。','trained');

function bind(raw){
 if(!raw||!['uid','cid','sessionBinding','worldEpoch','topologyVersion'].every(k=>key(raw[k]))||
    !integer(raw.generation,1)||!integer(raw.version,1)||!integer(raw.epochWorldMs,0)||
    !integer(raw.processedWorldMs,raw.epochWorldMs))return null;
 const actor=Object.freeze({key:raw.uid,cid:raw.cid,generation:raw.generation});
 const epoch=Object.freeze({id:raw.worldEpoch,at:raw.epochWorldMs});
 if(!isWorld63PracticeFixture(actor,epoch))return null;
 return Object.freeze({...Object.fromEntries(keys.map(k=>[k,raw[k]])),actor,epoch});
}
const same=(a,b)=>!!a&&!!b&&keys.every(k=>a[k]===b[k]);

export function isolatedLakeSwimEvidence({policy,owner,committedObserver,readLifeHead,ledgerInput,render,
 environment,...motion}={}){
 if(policy!==isolatedLakeSwimEvidencePolicy||!owner||typeof owner!=='object'||
    environment?.SOCIETY!=='sandbox'||environment.WORLD63_DUAL_PHASE!=='isolated-v1'||
    typeof committedObserver!=='function'||typeof readLifeHead!=='function')
  throw Error('isolated practice and committed lake sources required');
 const ledger=openWorld63SwimPracticeSqlite(ledgerInput);
 let newest=0,closed=false;
 function show(serial,result){
  if(closed||serial!==newest)return pending;
  if(typeof render==='function')render(result);
  return result;
 }
 async function observe(caller,commitId){
  if(closed||caller!==owner||!key(commitId))return pending;
  const serial=++newest;
  let observedHead=null,invalid=false;
  async function pinnedRead(){
   const raw=await readLifeHead(),next=bind(raw);
   if(!next||observedHead&&!same(next,observedHead)){invalid=true;return null}
   observedHead??=next;
   return Object.freeze({...raw,...Object.fromEntries(keys.map(k=>[k,next[k]]))});
  }
  try{
   // The binding is captured by the exact calls the upstream reader uses,
   // not by an outer pair of snapshots that could bracket another role (ABA).
   const read=committedObserver({...motion,env:environment,owner,readLifeHead:pinnedRead});
   const result=await read(owner,commitId);
   if(invalid||!observedHead||result?.maySettle!==false||result.mode==='pending-proof')return show(serial,pending);
   if(!await pinnedRead()||invalid||serial!==newest||closed)return show(serial,pending);
   if(result.mode==='observed-dry')return show(serial,dry);
   if(result.mode==='observed-shallows')return show(serial,shore);
   if(result.mode!=='observed-deep')return show(serial,pending);
   const {actor,epoch,processedWorldMs}=observedHead;
   const {proof}=ledger.read(actor,epoch);
   // Use the current lake world's processed time, not a synthetic training
   // clock or motion-time value to advance a not-yet-valid certificate.
   const projected=sceneCondition({cid:actor.cid,generation:actor.generation,swimming:proof},processedWorldMs);
   return show(serial,projected.swimTrained?trained:unknown);
  }catch{return show(serial,pending)}
 }
 return Object.freeze({observe,close(){if(!closed){closed=true;ledger.close()}}});
}
