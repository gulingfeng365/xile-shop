// Isolated read-only bridge onto Mobility's existing owner-side observer.
// Never call an issuer from here. Even confirmed ineligibility is display
// context, not a complete event. Only the existing private issuer reads an
// independently sealed game completion.
const fields=['uid','cid','generation','sessionBinding','worldEpoch','epochWorldMs','topologyVersion','version','processedWorldMs'];
const key=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v.trim()===v;
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const equal=(a,b,keys=fields)=>keys.every(k=>a?.[k]===b?.[k]);
const clock=['protocol','paused','rate','revision','worldMs','motionMs'];
const pending=Object.freeze({mode:'pending',qualification:'unknown',maySettle:false});

function headShape(raw){
 if(!raw||!['uid','cid','sessionBinding','worldEpoch','topologyVersion'].every(k=>key(raw[k]))||
    !int(raw.generation,1)||!int(raw.version,1)||!int(raw.epochWorldMs)||!int(raw.processedWorldMs,raw.epochWorldMs)||
    raw.clock?.protocol!=='world63-dual-phase-v1'||raw.clock.paused!==false||raw.clock.rate!==1.5||
    !int(raw.clock.worldMs,raw.processedWorldMs)||!int(raw.clock.motionMs)||!int(raw.clock.revision))return null;
 return Object.freeze({...Object.fromEntries(fields.map(k=>[k,raw[k]])),
  clock:Object.freeze(Object.fromEntries(clock.map(k=>[k,raw.clock[k]])))});
}
export function createIsolatedLakeRiskGate({owner,env,readLifeHead,makeCommittedObserver,readQualification,...movement}={}){
 if(!owner||typeof owner!=='object'||env?.SOCIETY!=='sandbox'||env.WORLD63_DUAL_PHASE!=='isolated-v1'||
    typeof readLifeHead!=='function'||typeof makeCommittedObserver!=='function'||typeof readQualification!=='function')
  return async()=>pending;
 let current=null;
 async function pin(){
  const cut=current;
  if(!cut)return null;
  const pinned=headShape(await readLifeHead());
  if(current!==cut||!pinned||cut.head&&(!equal(cut.head,pinned)||!equal(cut.head.clock,pinned.clock,clock))){
   cut.invalid=true;return null;
  }
  cut.head??=pinned;
  return pinned;
 }
 const observe=makeCommittedObserver({...movement,owner,env,readLifeHead:pin});
 return async function inspect(caller,sourceCommit){
  if(caller!==owner||current||!key(sourceCommit))return pending;
  const cut={head:null,invalid:false};
  current=cut;
  try{
   const observed=await observe(caller,sourceCommit);
   if(cut.invalid||!cut.head||observed?.observed!==true||observed.maySettle!==false||
      observed.provenance?.source!=='isolated-world63-committed-foot-v1'||
      observed.provenance.commitId!==sourceCommit||!equal(observed.provenance.clock,cut.head.clock,clock))return pending;
   if(observed.region!=='deep'||observed.completeDeep!==true)
    return Object.freeze({mode:'non-continuous-deep',qualification:'unknown',maySettle:false});
   const evidence=await readQualification(cut.head);
   if(!await pin()||cut.invalid)return pending;
   let qualification='unknown';
   if(evidence?.source==='isolated-swim-qualification-read-v1'&&evidence.committed===true&&equal(evidence,cut.head)&&
      int(evidence.revision,1)&&int(evidence.completedAt,cut.head.epochWorldMs)&&evidence.completedAt<=cut.head.processedWorldMs){
    if(evidence.result==='passed')qualification='trained';
    if(evidence.result==='explicit-not-qualified')qualification='not-qualified';
   }
   return Object.freeze({mode:'verified-deep-observation',qualification,maySettle:false});
  }catch{return pending}
  finally{if(current===cut)current=null}
 };
}
