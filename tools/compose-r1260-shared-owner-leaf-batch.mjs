// Actual R1260 source-only co-composition. All independent edits refer to
// original decoded leaves; never replace one feature's packed gzip with
// another's. These are code candidates, not a publisher or a new owner.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {composeR1260EnterpriseWageOwner,parentModulePins} from './stage-r1260-enterprise-retired-wage-reference.mjs';
import {composeR1260EmploymentWageLabel} from './stage-r1260-model-employment-old-wage-label.mjs';
import {composeR1260UnbackedWageGuard} from './stage-r1260-enterprise-unbacked-wage-guard.mjs';
import {composeR1260FormalOwnParkingRecord} from './compose-r1260-formal-household-own-parking-record.mjs';
import {composeR1260FormalOwnParkingLabelDelta} from './compose-r1260-formal-household-own-parking-label-delta.mjs';
import {composeR1260BlockActiveDrivingTransfer,edit as drivingEdit} from './compose-r1260-active-driving-transfer-guard.mjs';
import {composeR1260PickupHeartbeat,edits as pickupHeartbeat} from './compose-r1260-registered-pickup-same-pose-heartbeat.mjs';
import {composeR1260ExpiryPickup} from './compose-r1260-expired-pickup-same-foot.mjs';
import {workerEdit as expiryWorker,leafEdit as expiryLeaf,composeR1260PickupExpiryRead,composeR1260PickupExpiryClientLeaf} from './compose-r1260-expired-pickup-recovery-client.mjs';
import {edits as departureEdits,composeR1260DepartureAutomaticRead} from './compose-r1260-departure-automatic-read.mjs';
import {workerEdit as legacyTransferEdit,composeR1260NativeOccupiedTransferWorker,composeR1260NativeOccupiedTransferOwner} from './compose-r1260-native-occupied-transfer-fence.mjs';
import {city2dEdits as visualCityEdits,gameEdits as visualGameEdits,composeNativeWalkerScopeDrain,composeR1260NativeWalkerScopeDrainEntry,ownerPlan as visualOwner} from './compose-r1260-native-walker-scope-drain.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),enc=x=>Buffer.from(JSON.stringify(x)+'\n');
const ck=(v,m)=>{if(!v)throw Error(m)};
const rosterPin='6366e9d34854a1d8f5117d9c4b4c9c9de3d3fd91778de6d3a9986311ed230487';
const req=['worker.js','world63-map296-entry.mjs','formal-household-economy.mjs','vehicle-parking-runtime.mjs',
 'world63-reviewed-park-handoff.mjs','pop-service-pilot-runtime.mjs','pop-retail-pilot-runtime.mjs'];
const expectedRosters=Object.freeze({
 displayContinuity:'871a1b8e5cd7b3d5be6d07679740dc4f3ee9eddccb938413efc79d6eb4936e5f',
 vehicleRecovery:'4e141fd7eb6ed8b6f49719e0fbf44a0db2a346171e0ab0d3b23add183385cc5d',
 noUnbackedWage:'dfd4b354103f8729c6560e96ce71176a744a07b3901ec76300d424185ffe2504',
 combinedNoOrdinary:'1d6ff3676c7b8d74f84de1a0ef4853cb24c1fc0d5ad873e26ef65b7c3fc8966f',
 combinedDormant:'cefbf8106ea90a392704712464fda9ad8ba01a123e1fc350fef60bed00e2e09d'
});
const defs=[
 {id:'displayContinuity',features:['wage','employment','family','visual'],prs:[2592,2610,2542,2552,2616],ordinary:false,ledger:false},
 {id:'vehicleRecovery',features:['driving','expiry','expiryUI','departure','legacyTransfer'],prs:[2590,2594,2603,2611,2615],ordinary:false,ledger:false},
 {id:'noUnbackedWage',features:['unbacked'],prs:[2613],ordinary:false,ledger:true},
 {id:'combinedNoOrdinary',features:['wage','employment','family','visual','driving','expiry','expiryUI','departure','legacyTransfer','unbacked'],prs:[2592,2610,2542,2552,2616,2590,2594,2603,2611,2615,2613],ordinary:false,ledger:true},
 {id:'combinedDormant',features:['wage','employment','family','visual','driving','expiry','expiryUI','departure','legacyTransfer','unbacked','heartbeat'],prs:[2592,2610,2542,2552,2616,2590,2594,2603,2611,2615,2613,2586],ordinary:true,ledger:true}
];
function compose(source,edits,label){
 let out='',cursor=0,delta=0;const inverse=[];
 const sorted=[...edits].sort((a,b)=>a.start-b.start||a.end-b.end);
 let prior=null;
 for(const e of sorted){
  ck(Number.isSafeInteger(e.start)&&e.start>=cursor&&e.end>=e.start&&e.end<=source.length&&
   source.slice(e.start,e.end)===e.before&&(!prior||e.start!==prior.start),'original '+label+' overlap or anchor drift');
  if(e.before.length)ck(source.indexOf(e.before)===e.start&&source.lastIndexOf(e.before)===e.start,'nonunique '+label+' anchor');
  out+=source.slice(cursor,e.start)+e.after;inverse.push({at:e.start+delta,before:e.before,after:e.after});cursor=e.end;delta+=e.after.length-e.before.length;prior=e;
 }
 out+=source.slice(cursor);let restored=out;
 for(const e of inverse.reverse())restored=restored.slice(0,e.at)+e.before+restored.slice(e.at+e.after.length);
 ck(restored===source,'inverse '+label);return out;
}
function raw(slot,key='before'){return gunzipSync(Buffer.from(slot[key],'base64')).toString('utf8')}
function packed(source){const gz=gzipSync(source,{level:9,mtime:0});ck(gunzipSync(gz).toString('utf8')===source,'gzip inverse');return gz.toString('base64')}
function difference(before,after){let a=0,b=0;while(a<before.length&&a<after.length&&before[a]===after[a])a++;while(b<before.length-a&&b<after.length-a&&before[before.length-b-1]===after[after.length-b-1])b++;
 return {start:a,end:before.length-b,before:before.slice(a,before.length-b),after:after.slice(a,after.length-b)}}
const leaf=(plan,path)=>plan.edits.find(x=>x.path===path);
const proof=(plan,path)=>plan.proof.leafProof.find(x=>x.path===path);
function unique(source,before,after){
 const start=source.indexOf(before);
 ck(typeof before==='string'&&before.length&&start>=0&&source.lastIndexOf(before)===start,'original cache edge not unique');
 return {start,end:start+before.length,before,after};
}
function parentPlan(name,source){
 return {source,wage:composeR1260EnterpriseWageOwner(name,source),employment:composeR1260EmploymentWageLabel(name,source),unbacked:composeR1260UnbackedWageGuard(name,source)};
}
function compileParent(name,p,features){
 const has=k=>features.has(k),modern=name==='world63-map296-entry.mjs',source=p.source;
 const changes=[],leafChanges=[];
 const swap=(slot,next,path)=>{ck(slot&&source.slice(slot.start,slot.end)===slot.before,'original packed '+path);
  const after=packed(next);changes.push({start:slot.start,end:slot.end,before:slot.before,after});
  leafChanges.push({path,oldRawSHA:sha(raw(slot)),newRawSHA:sha(next),oldEncodedSHA:sha(slot.before),newEncodedSHA:sha(after)});};
 let citySlot=leaf(p.wage,'/city2d.js'),city=raw(citySlot),cityEdits=[];
 if(has('wage')||has('unbacked')){
  const slot=leaf(p.wage,'/city2d-enterprise.js'),old=raw(slot),edits=[];
  if(has('wage'))edits.push(difference(old,raw(slot,'after')));
  if(has('unbacked'))edits.push(proof(p.unbacked,'/city2d-enterprise.js').rawEdit);
  const next=compose(old,edits,name+' enterprise');swap(slot,next,'/city2d-enterprise.js');
  // Both features formerly touched this SAME import version. One exact
  // original edge is now derived from the final combined enterprise bytes.
  const edge=proof(p.wage,'/city2d.js').cacheEdge;
  cityEdits.push(unique(city,edge,edge+'-r1260-wage-'+sha(next).slice(0,12)));
 }
 if(has('employment')){
  const emp=leaf(p.employment,'/city2d-employment.js'),empNext=raw(emp,'after');swap(emp,empNext,'/city2d-employment.js');
  const society=leaf(p.employment,'/city2d-society.js'),socNext=raw(society,'after');swap(society,socNext,'/city2d-society.js');
  cityEdits.push(proof(p.employment,'/city2d.js').rawEdit);
 }
 if(modern){
  if(has('expiryUI'))cityEdits.push(expiryLeaf);
  if(has('departure'))cityEdits.push(...departureEdits);
  if(has('visual')){
   const s=visualOwner.slots.find(x=>x.kind==='game'),before=source.slice(s.start,s.end);
   const old=gunzipSync(Buffer.from(before,'base64')).toString('utf8'),next=composeNativeWalkerScopeDrain(old,'game');
   swap({...s,before},next,'/city2d-rebuild-game.js');
   cityEdits.push(...visualCityEdits);
  }
 }
 if(cityEdits.length){
  const next=compose(city,cityEdits,name+' city2d');swap(citySlot,next,'/city2d.js');
  if(!modern){
   const html=leaf(p.wage,'/open-world.html'),old=raw(html),edge=proof(p.wage,'/open-world.html').cacheEdge;
   const h=compose(old,[unique(old,edge,edge+'-r1260-native-batch-'+sha(next).slice(0,12))],name+' html');
   swap(html,h,'/open-world.html');
  }
 }
 if(!modern){
  if(has('wage'))changes.push(...p.wage.edits.filter(e=>!e.path.startsWith('/')));
  if(has('unbacked'))changes.push(...p.unbacked.edits.filter(e=>!e.path.startsWith('/')));
  if(has('driving'))changes.push(drivingEdit);
  if(has('heartbeat'))changes.push(...pickupHeartbeat);
  if(has('expiryUI'))changes.push(expiryWorker);
  if(has('legacyTransfer'))changes.push(legacyTransferEdit);
 }
 return {code:compose(source,changes,name+' original packed owner'),leafChanges,spanCount:changes.length};
}
export function prepareR1260SharedOwnerLeafVariants({rosterBytes,sources}){
 ck(rosterBytes instanceof Uint8Array&&sha(rosterBytes)===rosterPin,'exact observed roster');
 const roster=JSON.parse(rosterBytes);ck(roster.length===72&&Object.keys(parentModulePins).length===72&&roster.every(r=>parentModulePins[r.name]===r.sha),'all original module pins');
 for(const n of req){const r=roster.find(x=>x.name===n);ck(typeof sources?.[n]==='string'&&sha(sources[n])===r?.sha&&Buffer.byteLength(sources[n])===r.bytes,'exact original '+n)}
 const w=sources[req[0]],e=sources[req[1]],pW=parentPlan(req[0],w),pE=parentPlan(req[1],e);
 // Prove all independent original composers once, then share only exact
 // raw patches. No alternative game or formal receipt is created.
 const city=raw(leaf(pE.wage,'/city2d.js'));
 composeR1260BlockActiveDrivingTransfer(w);composeR1260PickupHeartbeat(w);
 composeR1260PickupExpiryRead(w);composeR1260PickupExpiryClientLeaf(city);
 composeR1260DepartureAutomaticRead(city);composeR1260NativeOccupiedTransferWorker(w);
 composeR1260NativeWalkerScopeDrainEntry(e);
 const independent={
  family:composeR1260FormalOwnParkingLabelDelta(composeR1260FormalOwnParkingRecord(sources[req[2]]).source).source,
  expiry:composeR1260ExpiryPickup(sources[req[3]]),
  legacyTransfer:composeR1260NativeOccupiedTransferOwner(sources[req[4]]),
  service:composeR1260UnbackedWageGuard(req[5],sources[req[5]]).candidate,
  retail:composeR1260UnbackedWageGuard(req[6],sources[req[6]]).candidate};
 const variants=[];
 for(const d of defs){
  const f=new Set(d.features),changes={},leafs=[];
  for(const [name,p]of [[req[0],pW],[req[1],pE]]){const x=compileParent(name,p,f);if(x.code!==p.source)changes[name]=x.code;
   leafs.push(...x.leafChanges.map(r=>({owner:name,...r})));}
  for(const [feature,idx,code]of [['family',2,independent.family],['expiry',3,independent.expiry],['legacyTransfer',4,independent.legacyTransfer],['unbacked',5,independent.service],['unbacked',6,independent.retail]])
   if(f.has(feature))changes[req[idx]]=code;
  const changed=[],rows=roster.map(r=>{
   if(!Object.hasOwn(changes,r.name))return r;
   const code=changes[r.name],next={name:r.name,bytes:Buffer.byteLength(code),sha:sha(code)};changed.push({name:r.name,old:r.sha,new:next.sha,oldBytes:r.bytes,newBytes:next.bytes});return next});
  const candidateRosterDigest=sha(enc(rows));
  ck(candidateRosterDigest===expectedRosters[d.id],'exact independently materialized candidate roster');
  variants.push({...d,changes,evidence:{id:d.id,prs:d.prs,requiresOrdinaryScope:d.ordinary,requiresLedgerSpecialApproval:d.ledger,
   requiresExistingVehicleOwner:f.has('expiry')||f.has('legacyTransfer'),changed,leafs,unchangedRosterEntries:72-changed.length,candidateRosterDigest,fullCandidateArtifactPrepared:false}});
 }
 return {variants,evidence:{format:'r1260-shared-leaf-owner-variants-v1',sourceOnly:true,mayDeploy:false,authorizesWrite:false,
  originalModuleRosterDigest:rosterPin,originalModuleCount:72,ordinaryScopeObserved:false,actualOfficialAcceptance:null,
  trueWageQuoteCreated:false,actualNewEmploymentQuoteGateMounted:false,formalTransaction:null,variants:variants.map(x=>x.evidence)}};
}
