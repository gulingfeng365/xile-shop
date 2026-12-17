// Private in-memory prototype. The official Worker never opens this scope.
import {world63LifeSnapshot} from './world63-life-policy.mjs';
const active=new WeakMap();
export const producer='society.market.localBusiness.v1';
const idFor=(city,firm,slot)=>'fixture-market-v1:'+city+':'+firm+':'+slot;
const req=(ok,why)=>{if(!ok)throw new Error('market-provenance: '+why)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// Called only by localBusiness, not by the shared newBusiness/recruit helpers.
export function recordMarketFoundation(state,firmIndex,founderIndex){
 const batch=active.get(state);
 if(!batch)return false;
 const f=state.firms[firmIndex],expected=state.firms.length-1;
 req(Number.isSafeInteger(firmIndex)&&firmIndex===expected&&firmIndex>=batch.firmStart&&
  Number.isSafeInteger(founderIndex)&&founderIndex>=0&&founderIndex<batch.workStart&&
  state.npcs[founderIndex]===batch.oldWorkers[founderIndex]&&
  f?.founder===founderIndex&&f.owner==='npc:'+founderIndex&&
  Number.isSafeInteger(f.city)&&f.city>=0&&f.city<63&&!batch.cities.has(f.city)&&
  f.sector===[6,8,10][f.city%3]&&founderIndex===(f.city*12+f.sector)*5+4&&
  Number.isSafeInteger(state.tick)&&state.tick>batch.tick&&state.tick%6===1,'unverified producer context');
 batch.cities.add(f.city);
 batch.entries.push({producer,firmIndex,founderIndex,city:f.city,tick:state.tick,
  staff:Array.from({length:5},(_,slot)=>({slot,key:firmIndex*5+slot,id:idFor(f.city,firmIndex,slot)}))});
 return true;
}

export function withMarketFoundationTrial(state,runAdvance){
 req(!active.has(state),'nested trial');
 const started=world63LifeSnapshot(state);
 const batch={entries:[],cities:new Set(),firmStart:state.firms.length,workStart:state.npcs.length,
  oldWorkers:state.npcs.slice(),tick:state.tick};
 req(batch.workStart===batch.firmStart*5,'incomplete initial roster');
 active.set(state,batch);
 try{
  runAdvance();
  const after=world63LifeSnapshot(state);
  req(same([...started.people],[...after.people]),'existing human identity changed');
  req(same(started.npc,after.npc.slice(0,batch.workStart))&&
   batch.oldWorkers.every((q,i)=>q===state.npcs[i]),'existing worker identity changed');
  req(state.firms.length===batch.firmStart+batch.entries.length&&
   state.npcs.length===batch.workStart+5*batch.entries.length,'unexpected roster growth');
  const seen=new Set(batch.oldWorkers.flatMap(q=>[q?.id,q?.cid]).filter(Boolean));
  for(const [offset,e] of batch.entries.entries()){
   const f=state.firms[e.firmIndex];
   req(e.firmIndex===batch.firmStart+offset&&f?.marketNpcCreation==null,'invalid enterprise index');
   for(const w of e.staff){
    const q=state.npcs[w.key];
    req(q&&q.id==null&&q.cid==null&&q.generation==null&&q.lifeStatus!=='deceased'&&
     q.deceased!==true&&q.incident?.stage!=='dead'&&!seen.has(w.id),'invalid new worker');
    seen.add(w.id);
   }
  }
  // This is still a private trial object. SQLite can serialize these keys
  // without changing the existing entity_id namespace.
  for(const e of batch.entries){
   state.firms[e.firmIndex].marketNpcCreation=e;
   for(const w of e.staff)Object.assign(state.npcs[w.key],{id:w.id,generation:1,
    marketNpcOrigin:{producer,firmIndex:e.firmIndex,founderIndex:e.founderIndex,slot:w.slot,tick:e.tick}});
  }
  return structuredClone(batch.entries);
 }finally{active.delete(state)}
}
