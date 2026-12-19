// Isolated game training result contract, not an HTTP route or a live writer.
// The test harness alone configures the stage and its private result lookup.
// Neither a player's declaration nor a position/presence report is evidence.
export const isolatedSwimTrainingPolicy=Object.freeze({mode:'isolated-swim-training'});
const op='swim-training-result';
const key=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(v);
const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const no=reason=>Object.freeze({proposed:false,reason});
const indexed=(map,k)=>map&&Object.hasOwn(map,k)?map[k]:null;
const receiptIdFor=(stage,eventId)=>'swim-training:'+JSON.stringify([stage.issuerId,stage.stageId,eventId]);
const sameActor=(a,b)=>a?.key===b.key&&a.cid===b.cid&&a.generation===b.generation;
const sameEpoch=(a,b)=>a?.id===b.id&&a.at===b.at;

function headContext(head){
 const {state,actorKey,version,epoch,clock}=head??{},person=indexed(state?.people,actorKey);
 const receipts=state?.isolatedSwimTrainingReceipts;
 if(!key(actorKey)||!key(person?.cid)||!int(person?.generation,1)||!int(version,1)||
    !key(epoch?.id)||!int(epoch.at)||!int(clock?.worldMs,epoch.at)||
    !int(clock.revision)||state?.now!==clock.worldMs||person.deceased===true||person.lifeStatus==='deceased'||
    receipts!==undefined&&(!receipts||typeof receipts!=='object'||Array.isArray(receipts)))return null;
 return {
  actor:Object.freeze({key:actorKey,cid:person.cid,generation:person.generation}),
  epoch:Object.freeze({id:epoch.id,at:epoch.at}),
  version,worldMs:clock.worldMs,clockRevision:clock.revision,person,state,receipts:receipts??{}
 };
}
const sameContext=(a,b)=>!!a&&!!b&&a.version===b.version&&a.worldMs===b.worldMs&&
 a.clockRevision===b.clockRevision&&sameActor(a.actor,b.actor)&&sameEpoch(a.epoch,b.epoch);
const properOutcome=r=>r==='passed'||r==='incomplete';
const bound=(value,head,stage,eventId)=>
 value?.op===op&&value.eventId===eventId&&value.stageId===stage.stageId&&value.issuerId===stage.issuerId&&
 sameActor(value.actor,head.actor)&&sameEpoch(value.epoch,head.epoch)&&properOutcome(value.outcome)&&
 int(value.completedAt,head.epoch.at,head.worldMs);
const issuedReceipt=(value,head,stage,eventId)=>
 value?.receiptId===receiptIdFor(stage,eventId)&&bound(value,head,stage,eventId);

function qualification(head,stage){
 const p=head.person.swimming;
 if(p?.trained!==true||p.actorCid!==head.actor.cid||p.generation!==head.actor.generation||
    p.epochId!==head.epoch.id||p.issuerId!==stage.issuerId||p.stageId!==stage.stageId||
    !key(p.resultEventId))return 'unknown';
 const r=indexed(head.receipts,receiptIdFor(stage,p.resultEventId));
 return issuedReceipt(r,head,stage,p.resultEventId)&&r.outcome==='passed'&&
  p.certifiedAt===r.completedAt?'trained':'unknown';
}

export function createWorld63SwimTrainingCandidate({policy,stage,readHead,lookup}={}){
 if(policy!==isolatedSwimTrainingPolicy||!key(stage?.stageId)||!key(stage.issuerId)||
    typeof readHead!=='function'||typeof lookup!=='function')throw Error('private isolated training source required');
 const configured=Object.freeze({stageId:stage.stageId,issuerId:stage.issuerId});
 return async function proposeResult(eventId){
  if(!key(eventId))return no('invalid-result-reference');
  let before;
  try{before=headContext(await readHead())}catch{return no('training-head-unavailable')}
  if(!before)return no('current-character-unverified');
  const id=receiptIdFor(configured,eventId),saved=indexed(before.receipts,id);
  if(Object.hasOwn(before.receipts,id)){
   if(!issuedReceipt(saved,before,configured,eventId))return no('unverified-result');
   return Object.freeze({proposed:false,replay:true,receipt:saved,qualification:qualification(before,configured)});
  }

  let result,current;
  try{
   result=await lookup(Object.freeze({eventId,op,...configured,actor:before.actor,epoch:before.epoch,
    expectedVersion:before.version}));
   current=headContext(await readHead());
  }catch{return no('training-source-unavailable')}
  if(!sameContext(before,current))return no('training-scope-changed');
  if(result?.verification!=='verified'||!bound(result,current,configured,eventId))return no('unverified-result');

  const {outcome,completedAt}=result;
  const receipt=Object.freeze({receiptId:id,eventId,op,...configured,actor:current.actor,
   epoch:current.epoch,outcome,completedAt});
  const previous=qualification(current,configured);
  const qualificationGranted=outcome==='passed'&&previous!=='trained';
  const people=qualificationGranted?{...current.state.people,[current.actor.key]:{...current.person,
   swimming:Object.freeze({actorCid:current.actor.cid,generation:current.actor.generation,
    certifiedAt:completedAt,trained:true,issuerId:configured.issuerId,stageId:configured.stageId,
    epochId:current.epoch.id,resultEventId:eventId})}}:current.state.people;

  // A verified incomplete result is an immutable historical event, not
  // negative swim evidence. A later completed result has its own event ID.
  // Any future host must commit state+receipt together under this version
  // and life/epoch fence. This module does not provide a commit operation.
  return Object.freeze({proposed:true,expectedVersion:current.version,receipt,qualificationGranted,
   qualification:outcome==='passed'||previous==='trained'?'trained':'unknown',
   fence:Object.freeze({actor:current.actor,epoch:current.epoch,clockRevision:current.clockRevision}),
   state:{...current.state,people,isolatedSwimTrainingReceipts:{...current.receipts,[id]:receipt}}});
 };
}
