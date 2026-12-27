// Internal only. No route or production binding. The server must supply a
// single trial life, authenticated UID, authoritative clock and motion source.
// Never expose the transaction or its compensating action to a client.
import {stageWorld63LakeExposure} from './world63-lake-exposure-candidate.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';

const reject=reason=>({applied:false,reason});
const sameLife=(a,b)=>a?.cid===b.cid&&(a?.generation??1)===b.generation;
const readActor=`SELECT w.version,json_extract(w.body,'$.now') AS at_ms,e.body
 FROM society_world w JOIN society_entities e ON e.kind='people' AND e.entity_id=?
 WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;

// society_guard checks the expected next version on receipt insertion.
// A changed actor, missing row or advanced clock also aborts the entire batch.
async function swap(db,actor,version,at,before,after,id){
 try{
  await db.batch([
   db.prepare(`INSERT INTO society_receipts VALUES('',?,'tick',0,
    CASE WHEN EXISTS(SELECT 1 FROM society_entities e JOIN society_world w ON w.singleton=1
     WHERE e.kind='people' AND e.entity_id=? AND e.body=? AND w.version=?
      AND json_extract(w.body,'$.now')=?) THEN ? ELSE -1 END,?)`)
    .bind(id,actor,before,version,at,version+1,at),
   db.prepare("UPDATE society_entities SET revision=?,body=? WHERE kind='people' AND entity_id=?")
    .bind(version+1,after,actor),
   db.prepare('UPDATE society_world SET version=? WHERE singleton=1').bind(version+1)
  ]);
  return {applied:true,version:version+1};
 }catch{
  // An interrupted response is ambiguous. Do not retry against a later life.
  return reject('commit-unconfirmed');
 }
}

export async function settleTrialLake(db,authenticatedUid,exposureId,server){
 const {trial,clock,authority}=server??{};
 if(!trial||typeof authenticatedUid!=='string'||!authenticatedUid||trial.uid!==authenticatedUid||
    typeof trial.cid!=='string'||!trial.cid||!Number.isSafeInteger(trial.generation)||trial.generation<1)
  return reject('trial-required');
 const scope={uid:trial.uid,cid:trial.cid,generation:trial.generation};
 let row,person;
 try{
  row=await db.prepare(readActor).bind(scope.uid).first();
  person=JSON.parse(row.body);
  if(server.expectedBody!==undefined&&server.expectedBody!==row.body)return reject('trial-snapshot-changed');
 }catch{return reject('trial-unavailable')}
 if(!person||!sameLife(person,scope)||!Number.isSafeInteger(row.version+2)||
    !Number.isInteger(person.health)||person.health<1||person.health>100||
    !Number.isInteger(person.vitals?.natural))return reject('trial-unavailable');
 const snapshot={version:row.version,state:{now:row.at_ms,people:{[scope.uid]:person}}};
 const result=await stageWorld63LakeExposure(snapshot,{exposureId,clock,policy:world63LifePolicy},authority);
 if(!result.applied)return reject(result.reason);
 const next=result.state.people[scope.uid];
 if(!sameLife(next,scope)||next.health<1||next.health>person.health||
    next.vitals.natural>person.vitals.natural)return reject('invalid-effect');
 // Reconstruct from persisted data; never copy an entire simulation result.
 const body=JSON.stringify({...person,health:next.health,
  vitals:{...person.vitals,natural:next.vitals.natural},
  sceneHazard:next.sceneHazard,lakeExposure:next.lakeExposure});
 const id=result.receipt.requestId;
 // The asynchronous geometry check may have yielded to cancellation or
 // a life change. Re-read synchronously immediately before the guarded batch.
 if(server.stillCurrent!==undefined&&server.stillCurrent()!==true)return reject('trial-snapshot-changed');
 const saved=await swap(db,scope.uid,row.version,row.at_ms,row.body,body,id);
 if(!saved.applied)return saved;
 const version=saved.version;
 return {...saved,rollback:()=>swap(db,scope.uid,version,row.at_ms,body,row.body,'undo:'+id)};
}
