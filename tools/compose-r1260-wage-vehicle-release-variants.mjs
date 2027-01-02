// Exact source preflight, NOT a deployment or the original publisher.
// Keep independent variants separate; no missing production scope is enabled.
import {createHash} from 'node:crypto';
import {composeR1260VehicleFamilyCandidateSet} from './compose-r1260-independent-vehicle-family-batch.mjs';
import {composeR1260EnterpriseWageOwner,parentModulePins} from './stage-r1260-enterprise-retired-wage-reference.mjs';
import {edit as drivingEdit} from './compose-r1260-active-driving-transfer-guard.mjs';
import {edits as pickupEdits} from './compose-r1260-registered-pickup-same-pose-heartbeat.mjs';
import {composeR1260ExpiryPickup} from './compose-r1260-expired-pickup-same-foot.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const ck=(v,m)=>{if(!v)throw Error(m)};
const pins=Object.freeze({
 modern:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',
 parking:'651649fe98336be5f6d1fb426c64adb7973b8f9d85644098711dce681a25bc1a',
 wageWorker:'f57e9d89ce610cd1096c20288a6305c3b62f883b21f2afa0c1d916cfbd14ab20',
 wageEntry:'2514235a2b8362e5cde3946f6b2df7ec8c75ac9dcd4ce9de67dcaf27d49c8c37',
 drivingWageWorker:'04b181bd4d0ff0c25d60170109505365d1668c494dd99b84dd358643f5ecd7df',
 dormantWageWorker:'8ec9121d09c233566157a7fb8367a154ee461326b6a0ae873e2131e1cba69052',
 expiry:'25e2763ab8d68c100d9c7769d7fc61f0d00ad0f5bd904bf8c3782ab6922e7a5b',
 wageOnly:'210b1a50d24cec940a9890bd2801c73238f36ecfe77faec84968d3f9dfcc3259',
 expiryOnly:'04b342b20fc619ccde5cb0a1da9966447f1e1035b6184f55bb5886ae3c162ac9',
 drivingWage:'f8479f4670c4f56092b5fbc1ef6af5ac8a0b8a8f198770087b66b7dd7941e084',
 activeBatch:'862a1fdfdd359bcb40e60e3faf378655ce7338d8f9a4363262beb7c3735e6167',
 dormantBatch:'5b36ba78c6e46419404778bda958e9b68bda37d6921120bbc5b3f6a53d8284ab',
});
function composeSharedWorker(source,edits,digest){
 let next='',cursor=0,delta=0;const placed=[];
 for(const e of [...edits].sort((a,b)=>a.start-b.start)){
  ck(Number.isSafeInteger(e.start)&&e.start>=cursor&&e.end>e.start&&source.slice(e.start,e.end)===e.before&&
    source.indexOf(e.before)===e.start&&source.lastIndexOf(e.before)===e.start,'original Worker intervals overlap or differ');
  next+=source.slice(cursor,e.start)+e.after;placed.push({at:e.start+delta,before:e.before,after:e.after});
  cursor=e.end;delta+=e.after.length-e.before.length;
 }
 next+=source.slice(cursor);
 let inverse=next;for(const p of placed.reverse())inverse=inverse.slice(0,p.at)+p.before+inverse.slice(p.at+p.after.length);
 ck(inverse===source&&sha(next)===digest,'shared candidate inverse or digest differs');
 return next;
}
export function composeR1260WageVehicleReleaseVariants({rosterBytes,worker,household,entry,parking}){
 ck(typeof entry==='string'&&sha(entry)===pins.modern&&typeof parking==='string'&&sha(parking)===pins.parking,'exact original entry and parking required');
 const old=composeR1260VehicleFamilyCandidateSet({rosterBytes,worker,household}),roster=JSON.parse(rosterBytes);
 ck(Object.keys(parentModulePins).length===72&&roster.every(r=>parentModulePins[r.name]===r.sha),'independent wage original module roster differs');
 const w=composeR1260EnterpriseWageOwner('worker.js',worker),e=composeR1260EnterpriseWageOwner('world63-map296-entry.mjs',entry),
  p=composeR1260ExpiryPickup(parking),h=old.variants.find(x=>x.id==='familyOnly').changes['formal-household-economy.mjs'];
 ck(sha(w.candidate)===pins.wageWorker&&sha(e.candidate)===pins.wageEntry&&sha(p)===pins.expiry,'standalone reviewed new module mismatch');
 const a=composeSharedWorker(worker,[...w.edits,drivingEdit],pins.drivingWageWorker),
  d=composeSharedWorker(worker,[...w.edits,drivingEdit,...pickupEdits],pins.dormantWageWorker);
 const variants=[
 {id:'wageOnly',prs:[2592],requiresOrdinaryScope:false,changes:{'worker.js':w.candidate,'world63-map296-entry.mjs':e.candidate}},
 {id:'expiryOnly',prs:[2594],requiresOrdinaryScope:false,requiresExistingPickupOwner:true,changes:{'vehicle-parking-runtime.mjs':p}},
 {id:'drivingWage',prs:[2590,2592],requiresOrdinaryScope:false,changes:{'worker.js':a,'world63-map296-entry.mjs':e.candidate}},
 {id:'activeBatch',prs:[2590,2592,2542,2552],requiresOrdinaryScope:false,changes:{'worker.js':a,'world63-map296-entry.mjs':e.candidate,'formal-household-economy.mjs':h}},
 {id:'dormantBatch',prs:[2590,2592,2542,2552,2586,2594],requiresOrdinaryScope:true,requiresExistingPickupOwner:true,changes:{'worker.js':d,'world63-map296-entry.mjs':e.candidate,'formal-household-economy.mjs':h,'vehicle-parking-runtime.mjs':p}}
 ];
 const summary=variants.map(v=>{
   const changed=[],rows=roster.map(r=>{
    if(!Object.hasOwn(v.changes,r.name))return r;
    const code=v.changes[r.name],next={name:r.name,bytes:Buffer.byteLength(code),sha:sha(code)};
    changed.push({name:r.name,old:r.sha,new:next.sha,oldBytes:r.bytes,newBytes:next.bytes});return next;
   });
   const candidateRosterDigest=sha(enc(rows));
   ck(candidateRosterDigest===pins[v.id]&&changed.length===Object.keys(v.changes).length,'variant source roster mismatch');
   return {id:v.id,prs:v.prs,requiresOrdinaryScope:v.requiresOrdinaryScope,requiresExistingPickupOwner:v.requiresExistingPickupOwner===true,
    candidateRosterDigest,changed,unchangedRosterEntries:72-changed.length,fullCandidateArtifactPrepared:false};
 });
 return {variants,evidence:{format:'r1260-independent-wage-vehicle-source-variants-v1',sourceOnly:true,mayDeploy:false,
  authorizesWrite:false,originalModuleRosterDigest:old.evidence.originalModuleRosterDigest,originalModuleCount:72,
  ordinaryScopeObserved:false,approvedWageQuoteCreated:false,actualOfficialAcceptance:null,formalTransaction:null,variants:summary}};
}
