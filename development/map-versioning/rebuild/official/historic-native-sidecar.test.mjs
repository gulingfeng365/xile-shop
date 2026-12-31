import assert from 'node:assert/strict';import test from 'node:test';
import {readFileSync}from'node:fs';import{join}from'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {historicNativeGeometryContract as C,openHistoricNativeSidecar} from '../../../../site/city2d-historic-native-sidecar.js';
import {historicNativePreflightAuthority,nativeProjection,historicNativeDoor} from '../../../../site/city2d-rebuild-native.js';
import {expand} from '../../../../site/city2d-roam.js';
import {region,simulate} from '../../../../site/city2d-region.js';
import {districtWindow,combineRebuildDistricts} from '../../../../site/city2d-rebuild-world.js';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {streetRow} from '../../../../site/city2d-grid.js';
import {historicNativeReviewAuthority as A,reviewHistoricNativeAccess} from '../historic-native-access-review.mjs';
const root=process.env.XILE_SIGNED_MAP_ROOT??fileURLToPath(new URL('../rail-map/',import.meta.url)),read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
const sha=b=>createHash('sha256').update(b).digest('hex'),json=x=>Buffer.from(JSON.stringify(x)+'\n');
const tools=new URL('../../../../tools/fixtures/',import.meta.url),fixture=k=>readFileSync(new URL(k,tools));
const roster=fixture('world63-historic-520-original-doors.json'),original=fixture('world63-historic-native-doors-v1.json'),
 descriptor=JSON.parse(fixture('world63-historic-native-doors-descriptor-v1.json')),body=JSON.parse(original);
assert.equal(sha(original),descriptor.digest);assert.equal(sha(roster),C.rosterDigest);
const base=await openMapSnapshot({pin,read,acceptCandidate:true,limit:24});
const native=nativeProjection(base,{historicNativePreflight:historicNativePreflightAuthority}).streets(expand(region(simulate(0)),0,()=>{}));
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function verifier(){
 let window=null;return async(row,v)=>{
  const ds=districtWindow(...row.point),key=ds.join('|');
  if(window?.key!==key){const area=combineRebuildDistricts(await Promise.all(ds.map(id=>v.district(id,v.pin))));
   window={key,ground:streetGround(area,native)};}
  const {ground}=window,[x,y]=row.point,cell=ground.lookup(Math.floor(x/840),streetRow(y)),q=historicNativeDoor(cell.tile,row.id);
  return !cell.changed&&!!q&&exact(q.point,row.point)&&exact(q.collisionHull,row.collisionHull)&&
    ground.anchors(row.point).some(a=>exact(a.path,row.approach)&&[...ground.neighbours(a.node)].length&&
      a.path.every((p,i)=>!i||ground.clear(a.path[i-1],p,8)));
 };
}
async function child(data=body,{corrupt=false,refChange={},files={}}={}){
 // Actual local map reader verifies a candidate CHILD manifest hash and the
 // same 296 immutable signed district references. The old authoritative
 // geometry pin is named without a self-referential new digest. No
 // production signature, upload or activation.
 const content=data===body?original:json(data);
 const ref={...descriptor,bytes:content.length,digest:sha(content),...refChange};
 const manifest=JSON.parse(read('manifest.json'));manifest.revision=ref.targetRevision;manifest.status='candidate';manifest.historicNativeDoors=ref;
 const manifestBytes=json(manifest),next={...pin,revision:manifest.revision,manifestDigest:sha(manifestBytes)};
 const get=k=>k==='manifest.json'?manifestBytes:k===C.path?(corrupt?Buffer.from('wrong'):content):
   k===C.rosterPath?roster:files[k]??read(k);
 const view=await openMapSnapshot({pin:next,read:get,acceptCandidate:true,limit:24});
 return {view,read:get,verifyNativeGeometry:verifier()};
}
const geometric=body.rows.find(r=>r.state==='preserved-native'),overlap=body.rows.find(r=>r.state==='measured-replaced');
const scope={scope:'f'.repeat(64),uid:'isolated-history-ui',cid:'isolated-history-role',generation:3};
const request={action:'enter',door:geometric.id,floor:1,room:geometric.id+':1'};
test('real current signed parent has no sidecar; actual child candidate proves 240 exact thresholds, 280 retained unresolved original ids, zero original access',async()=>{
 let reads=0;
 assert.equal(await openHistoricNativeSidecar({view:base,read(){reads++}}),null);assert.equal(reads,0);
 const c=await child(),index=await openHistoricNativeSidecar(c);assert.equal(index.count,520);assert.equal(index.authorizesWrite,false);
 assert.deepEqual(index.read(geometric.id).point,geometric.point);assert.equal(index.read(overlap.id).state,'measured-replaced');
 assert.equal(await c.view.locate(geometric.id),null);assert.equal(await c.view.locate(overlap.id),null);
 const bypass=await reviewHistoricNativeAccess({index,scope,request},Symbol());assert.equal(bypass.reason,'historic-owner-required');
 const result=await reviewHistoricNativeAccess({index,scope,request,readPin:()=>c.view.pin,readActor(){reads++;throw Error('must not read player')},
  readOriginalRight(){reads++;throw Error('must not read property')}},A);
 assert.equal(result.reason,'original-indoor-plan-proof-missing');assert.equal(result.preserveOriginalPose,true);assert.equal(result.writes,0);assert.equal(reads,0);
 const exit=await reviewHistoricNativeAccess({index,scope,request:{...request,action:'exit'},readPin:()=>c.view.pin},A);
 assert.equal(exit.reason,'original-indoor-plan-proof-missing');assert.equal(exit.authorizesWrite,false);
});
test('corrupt bytes, original coordinate alias, and modified parent binding must never activate historic geometry',async()=>{
 await assert.rejects(openHistoricNativeSidecar(await child(body,{corrupt:true})),/historic bytes mismatch/);
 const tampered=structuredClone(body);tampered.rows.find(r=>r.id===geometric.id).point[0]++;
 await assert.rejects(openHistoricNativeSidecar(await child(tampered)),/historic row\/identity conflict/);
 await assert.rejects(openHistoricNativeSidecar(await child(body,{refChange:{basePin:{...pin,manifestDigest:'0'.repeat(64)}}})),/historic descriptor/);
});
test('synthetic independent archived plan/Rights only exercise read-only interface; no actual service entry, title, payment or location write',async()=>{
 // This fixture is NOT a recovered original plan. It proves the interface
 // rejects missing/mismatched role/rights and only evaluates exact source
 // bytes/marker when a future legitimate archived artifact actually exists.
 const plan={format:'historic-native-interior-v1',door:geometric.id,floor:1,room:request.room,
   originalSourceDigest:'c'.repeat(64),frontage:188,depth:180,entry:[94,153],exit:[94,153],
   walls:[[0,0,188,8],[0,8,8,164],[180,8,8,164]],fixtures:[{rect:[24,24,30,30]}]};
 const raw=json(plan),ref={floor:1,room:request.room,path:'historic-native-plans/'+encodeURIComponent(request.room)+'.json',
   bytes:raw.length,digest:sha(raw),originalSourceDigest:plan.originalSourceDigest};
 const data=structuredClone(body);data.rows.find(r=>r.id===geometric.id).originalPlans=[ref];
 const c=await child(data,{files:{[ref.path]:raw}}),index=await openHistoricNativeSidecar(c);
 const actor={...scope,seq:7,revision:9,scene:'street',point:geometric.point};
 const right={...scope,door:request.door,floor:1,room:request.room,revision:12,status:'active',
   originalAuthorization:true,originalEntryVerified:true,entrySeq:3,planSourceDigest:plan.originalSourceDigest};
 const inputs={index,scope,request,readPin:()=>c.view.pin,readActor:async()=>structuredClone(actor),
  readOriginalRight:async()=>structuredClone(right),readOriginalPlan:c.read};
 const entry=await reviewHistoricNativeAccess(inputs,A);
 assert.equal(entry.ok,true);assert.equal(entry.authorizesWrite,false);assert.deepEqual(entry.oldPoint,geometric.point);assert.equal(entry.expectedSeq,7);
 const wrongRole=await reviewHistoricNativeAccess({...inputs,readOriginalRight:()=>({...right,cid:'wrong'})},A);assert.equal(wrongRole.reason,'original-right-unavailable');
 const badPlan=await reviewHistoricNativeAccess({...inputs,readOriginalPlan:()=>Buffer.from('bad')},A);assert.equal(badPlan.reason,'original-indoor-plan-digest-mismatch');
 let n=0;const race=await reviewHistoricNativeAccess({...inputs,readActor:()=>({...actor,seq:++n===1?7:8})},A);assert.equal(race.reason,'original-role-or-right-changed');
 for(const field of ['oldPoint','originalThreshold','originalInteriorMarker']){
  assert.ok(Object.isFrozen(entry[field]));
 }
 const reusedActor=structuredClone(actor);
 let reads=0,rights=0;
 const changed=await reviewHistoricNativeAccess({...inputs,
  readActor(){if(++reads===2)reusedActor.point[0]++;return reusedActor},
  readOriginalRight(){rights++;return right}},A);
 assert.equal(changed.reason,'original-role-or-right-changed');
 assert.equal(changed.writes,0);assert.equal(rights,1);
 let orderedReads=0;
 const reordered=await reviewHistoricNativeAccess({...inputs,readOriginalRight:()=>
  ++orderedReads===1?right:Object.fromEntries(Object.entries(right).reverse())},A);
 assert.equal(reordered.ok,true);assert.equal(reordered.writes,0);
 const reusedRight=structuredClone(right);
 const changedRight=await reviewHistoricNativeAccess({...inputs,
  readOriginalRight:()=>reusedRight,
  readOriginalPlan(){reusedRight.revision++;return raw}},A);
 assert.equal(changedRight.reason,'original-role-or-right-changed');
 const offsetBytes=Buffer.concat([Buffer.from('a'),raw,Buffer.from('b')]).subarray(1,raw.length+1);
 const partial=await reviewHistoricNativeAccess({...inputs,readOriginalPlan:()=>offsetBytes},A);
 assert.equal(partial.ok,true);assert.equal(partial.authorizesWrite,false);
 const inside={...actor,scene:'indoor',door:request.door,floor:1,room:request.room,point:[94,120]};
 const params={...inputs,request:{...request,action:'exit'},readActor:()=>inside,readOriginalExitPath:()=>[inside.point,plan.exit],
  readOriginalRight:()=>({...right,originalAuthorization:false,status:'revoked'})};
 const notThere=await reviewHistoricNativeAccess(params,A);assert.equal(notThere.reason,'complete-original-indoor-walk-first');assert.equal(notThere.preserveOriginalPose,true);
 const ready=await reviewHistoricNativeAccess({...params,readActor:()=>({...inside,point:plan.exit}),readOriginalExitPath:()=>[plan.exit]},A);
 assert.equal(ready.ok,true);assert.deepEqual(ready.originalThreshold,geometric.point);assert.equal(ready.authorizesWrite,false);assert.equal(ready.writes,0);
 const gap=await reviewHistoricNativeAccess({...params,readActor:()=>({...inside,point:plan.exit}),
  readOriginalExitPath:()=>[plan.exit,,plan.exit]},A);
 assert.equal(gap.reason,'original-indoor-exit-not-reached');
 const noReceipt=await reviewHistoricNativeAccess({...params,readActor:()=>({...inside,point:plan.exit}),readOriginalRight:()=>({...right,originalEntryVerified:false})},A);
 assert.equal(noReceipt.reason,'original-right-unavailable');
});
