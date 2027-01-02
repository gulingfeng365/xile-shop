// Source-only 72-module roster and exact independent patch composition.
// No game, auth, request execution, Worker upload, binding change, or release.
import {createHash} from 'node:crypto';
import {composeR1260PickupHeartbeat,edits as pickupEdits} from './compose-r1260-registered-pickup-same-pose-heartbeat.mjs';
import {composeR1260BlockActiveDrivingTransfer,edit as driveEdit} from './compose-r1260-active-driving-transfer-guard.mjs';
import {composeR1260FormalOwnParkingRecord} from './compose-r1260-formal-household-own-parking-record.mjs';
import {composeR1260FormalOwnParkingLabelDelta} from './compose-r1260-formal-household-own-parking-label-delta.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex'),enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const check=(v,m)=>{if(!v)throw Error(m)};
const pins=Object.freeze({
 roster:'6366e9d34854a1d8f5117d9c4b4c9c9de3d3fd91778de6d3a9986311ed230487',
 worker:'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b',
 household:'a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244',
 combinedWorker:'9d1cf266e0a1e63cbb36f5f88915c26f5e6b1e1adccc89dd32d9b4c0b971fd5c',
 drivingOnly:'ca805084a52038f5c27344e19a82099edc81045135b3bbea2447e8436fb1a1af',
 pickupOnly:'4ac327cb2ee98d3a6ff4e3ea6f5e2ff7eab66bf08644598c6f75a87f0e599afa',
 familyOnly:'e4364783e15b46031ba43f99ace2575665008f74a6918de583819e09c1726ba3',
 combined:'990fa790427ba62e7ac4459c2227cd1063a44ce8d4236a22f169520e7d3e922d'
});
const names=['worker.js','formal-household-economy.mjs'];
const hex=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
function composeSharedWorker(original){
 // All edits refer to the immutable original Worker, not each preceding output.
 const edits=[driveEdit,...pickupEdits].sort((a,b)=>a.start-b.start);
 let code='',cursor=0,delta=0;const applied=[];
 for(const e of edits){
  check(e.start>=cursor&&e.end>e.start&&original.slice(e.start,e.end)===e.before&&
    original.indexOf(e.before)===e.start&&original.lastIndexOf(e.before)===e.start,'shared Worker overlap or wrong anchor');
  code+=original.slice(cursor,e.start)+e.after;
  applied.push({at:e.start+delta,old:e.before,new:e.after});
  delta+=e.after.length-e.before.length;cursor=e.end;
 }
 code+=original.slice(cursor);
 let inverse=code;
 for(const e of applied.reverse())inverse=inverse.slice(0,e.at)+e.old+inverse.slice(e.at+e.new.length);
 check(inverse===original&&hash(code)===pins.combinedWorker,'combined Worker inverse or digest drift');
 return code;
}
export function composeR1260VehicleFamilyCandidateSet({rosterBytes,worker,household}){
 check(rosterBytes instanceof Uint8Array&&hash(rosterBytes)===pins.roster&&
   typeof worker==='string'&&hash(worker)===pins.worker&&typeof household==='string'&&hash(household)===pins.household,
   'exact official source and observed roster required');
 const original=JSON.parse(rosterBytes);
 check(original.length===72&&new Set(original.map(x=>x.name)).size===72&&
   original.every(r=>typeof r.name==='string'&&r.name.length&&hex(r.sha)&&Number.isSafeInteger(r.bytes)&&r.bytes>0),
   'invalid actual roster');
 for(const [name,source]of [[names[0],worker],[names[1],household]]){
   const r=original.find(x=>x.name===name);check(r?.bytes===Buffer.byteLength(source)&&r.sha===hash(source),'source not in actual roster');
 }
 const driving=composeR1260BlockActiveDrivingTransfer(worker),pickup=composeR1260PickupHeartbeat(worker),
  family=composeR1260FormalOwnParkingLabelDelta(composeR1260FormalOwnParkingRecord(household).source).source,
  both=composeSharedWorker(worker);
 const variants=[
  {id:'drivingOnly',changes:{[names[0]]:driving},prs:[2590],requiresOrdinaryScope:false},
  {id:'familyOnly',changes:{[names[1]]:family},prs:[2542,2552],requiresOrdinaryScope:false},
  {id:'pickupOnly',changes:{[names[0]]:pickup},prs:[2586],requiresOrdinaryScope:true},
  {id:'combined',changes:{[names[0]]:both,[names[1]]:family},prs:[2590,2586,2542,2552],requiresOrdinaryScope:true}
 ];
 const evidence=[];
 for(const x of variants){
  const changed=[];const roster=original.map(r=>{
    if(!Object.hasOwn(x.changes,r.name))return r;
    const source=x.changes[r.name],next={name:r.name,bytes:Buffer.byteLength(source),sha:hash(source)};
    changed.push({name:r.name,originalSHA:r.sha,candidateSHA:next.sha,originalBytes:r.bytes,candidateBytes:next.bytes});
    return next;
  });
  const rosterDigest=hash(enc(roster));
  check(rosterDigest===pins[x.id]&&changed.length===Object.keys(x.changes).length,'candidate roster drift');
  evidence.push({id:x.id,prs:x.prs,requiresOrdinaryScope:x.requiresOrdinaryScope,unchangedRosterEntries:72-changed.length,
    candidateRosterDigest:rosterDigest,changed,fullCandidateArtifactPrepared:false});
 }
 return {variants,evidence:{format:'r1260-source-only-independent-batch-v1',sourceOnly:true,mayDeploy:false,authorizesWrite:false,
   originalModuleRosterDigest:pins.roster,originalModuleCount:72,ordinaryScopeObserved:false,
   actualOfficialAcceptance:null,formalTransaction:null,variants:evidence}};
}
