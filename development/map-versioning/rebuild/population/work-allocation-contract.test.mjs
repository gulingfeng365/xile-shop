import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {openDistrict} from '../../../../site/city2d-rebuild-district.js';
import {housingSlots} from '../../../../site/city2d-rebuild-housing.js';
import {ANON_STREET_PIN as P} from '../../../society/world63-current-anonymous-street-reader.mjs';
import {inspectSealedTravelWindow} from '../../../society/world63-current-anonymous-phase-window.mjs';
import {openAnonymousWorkAllocation,anonymousWorkAllocationAuthority as A} from './work-allocation-contract.mjs';

const FIX=process.env.XILE_ANON_STREET_RETURN_FULL_FIXTURE,ROSTER=process.env.XILE_ANON_ROSTER_MODULE,MAP=process.env.REBUILD_DISTRICT,PIN=process.env.REBUILD_PIN;
const enabled=!!(FIX&&ROSTER&&MAP&&PIN);
const sha=b=>createHash('sha256').update(b).digest('hex'),proof='7886e8d430698faf044cdc585b290bc12165195c5b8801a811662c7376bd8500';
const district='YD-XL-XLC-YX',homeId='xlb-yd-xl-xlc-main-0001-z28',siteId='xlb-yd-xl-xlc-main-0001-10x5';
function parse(b){const n=b.readUInt32LE(0);return {m:JSON.parse(b.subarray(4,4+n)),body:b.subarray(Math.ceil((4+n)/8)*8)}}
let pending;
function fixture(){return pending??=(async()=>{
 // The test only uses already verified anonymous original bytes and the
 // original roster executable. Neither is copied into the repository.
 assert.equal(sha(readFileSync(ROSTER)),'83b7469eb3ee29f28e691fd5dc943347358d5a17500670a51d00b9a73beaff04');
 const roster=await import(pathToFileURL(ROSTER)),index=JSON.parse(readFileSync(join(FIX,'index.json')));
 function load(k){const v=readFileSync(join(FIX,k+'.bin'));assert.equal(sha(v),index[k].sha);assert.equal(v.length,index[k].len);return v[0]===31&&v[1]===139?gunzipSync(v):v}
 const d=JSON.parse(load('district-source')).d;d.ordinalFirst=18287331;const book=roster.openingRoster(d);Object.assign(book,roster.planWorksites(d,book));
 assert.equal(sha(Buffer.from(JSON.stringify([book.flags,book.assignment,book.families,book.sites].map(v=>sha(Buffer.from(v.buffer,v.byteOffset,v.byteLength)))))),proof);
 const raw=readFileSync(MAP);assert.equal(sha(raw),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const pin=JSON.parse(readFileSync(PIN)),map=openDistrict(JSON.parse(raw));assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');
 const wanted=new Map([[6,[]],[7,[]]]),families=book.families,seen=new Set(),enterprises=new Set();
 function family(offset){let lo=0,hi=families.length-1;while(lo+1<hi){const mid=(lo+hi)>>1;if(families[mid]<=offset)lo=mid;else hi=mid}return [families[lo],families[lo+1]]}
 for(const k of Object.keys(index).filter(x=>/^frame\d+$/.test(x))){
  const {m,body:phase}=parse(load(k)),{m:meta,body:desc}=parse(load(k.replace('frame','descriptor')));assert.equal(meta.staticProof,proof);
  for(let i=0;i<m.count;i++)if([1,3].includes(phase[i])){
   const p=i*14,offset=m.first+i,ordinal=d.ordinalFirst+offset,sector=desc[p+1],flag=desc[p],picked=wanted.get(sector);
   if(!picked||picked.length>=4||seen.has(ordinal))continue;
   const [first,end]=family(offset);if(end-first!==1)continue;
   const unsign=j=>{let v=desc.readInt16LE(p+4+j*2);return v===-32768?null:v};
   const w=inspectSealedTravelWindow({ordinal,flag,sector,route:{reachable:desc[p+3]===1,depart:unsign(0),start:unsign(1),end:unsign(2),arrive:unsign(3),walkMinutes:unsign(4)},phase:phase[i],target:m.through,epoch:P.epochAt,openingWorldMs:P.openingWorldMs});
   if(w?.intent!=='work')continue;
   const rank=book.assignment[offset],unit=book.unit[rank]-book.firstUnit[sector],enterpriseKey=district+'-'+sector+'-'+unit;
   assert.equal(book.sector[rank],sector);assert.equal(book.flags[offset],flag);
   if(enterprises.has(enterpriseKey))continue;enterprises.add(enterpriseKey);seen.add(ordinal);
   // The true currently activated sector6/7 model work interval
   // is 480 minutes; derive its start from the exact sealed travel flank.
   assert.ok(sector===6||sector===7);assert.ok(m.through>P.openingWorldMs+120*60000);
   const startMs=w.direction==='outbound'?w.endWorldMs:w.startWorldMs-480*60000;
   const shiftStartMinute=((startMs-P.epochAt)/60000)%1440,shiftEndMinute=shiftStartMinute+480;
   assert.ok(Number.isInteger(shiftStartMinute));
   picked.push({ordinal,sector,enterpriseKey,householdKey:'model-household-'+sha(Buffer.from(proof+':'+(d.ordinalFirst+first))),shiftStartMinute,shiftEndMinute});
  }
 }
 assert.equal(wanted.get(6).length,4);assert.ok(wanted.get(7).length>=1);
 const scope={manifestHash:P.manifestHash,sourceRoot:P.sourceRoot,sourceStaticProof:proof,district,epochId:P.epochId,epochAt:P.epochAt,pin,allocationVersion:1};
 return {map,pin,scope,wanted};
})()}
const capProof=sha(Buffer.from('isolated capacity proposal -- not production owner approval'));
function batchFor(f,people,homes,workLot){
 const households=people.map((q,i)=>({householdKey:q.householdKey,lotId:homes[i].lotId,floor:homes[i].floor,room:homes[i].room,members:[q.ordinal],capacityProof:capProof}));
 const worksites=people.map(q=>({enterpriseKey:q.enterpriseKey,sector:q.sector,lotId:workLot,shiftStartMinute:q.shiftStartMinute,shiftEndMinute:q.shiftEndMinute,capacity:1,workers:[q.ordinal],capacityProof:capProof}));
 return {kind:'new-anonymous-work-allocation-v1',scope:structuredClone(f.scope),sourceClaims:structuredClone(people),households,worksites,modelOnly:true,formalWrites:0};
}
function testOwner(f,batch){
 // Deliberately isolated proposed model allocation: no actual production
 // group has approved these mappings. This test models its owner response
 // only, with source claims taken from the verified immutable original.
 let allowed=true,pin=f.pin,calls=0;
 const verifyOwner=async(scope,digest,q)=>{calls++;return {verified:allowed,kind:'anonymous-model-allocation-owner-v1',
 allocationDigest:digest,completeTouchedUnits:true,completeTouchedWorksiteShifts:true,originalSourceClaimsVerified:true,
 capacityProofsVerified:true,modelOnly:true,formalWrites:0}};
 return {input:{expected:f.scope,batch,map:f.map,readPin:()=>pin,verifyOwner,recheckOwner:(scope,digest)=>verifyOwner(scope,digest)},deny:()=>allowed=false,pin:v=>pin=v,calls:()=>calls};
}
test('only an owner can prepare new anonymous model allocation; untrusted input never creates authority',async()=>{
 assert.equal((await openAnonymousWorkAllocation({},A)).reason,'owner-required');
 assert.equal((await openAnonymousWorkAllocation({},Symbol())).ok,false);
});
test('actual old sealed worker, exact verified new proposal, real signed housing and factory doors; only geometry and no actual duty',{skip:!enabled,timeout:30000},async()=>{
 const f=await fixture(),q=f.wanted.get(7)[0],batch=batchFor(f,[q],[{lotId:homeId,floor:1,room:'101'}],siteId),o=testOwner(f,batch);
 const accepted=await openAnonymousWorkAllocation(o.input,A);assert.ok(accepted.ok,accepted.reason);
 assert.equal(accepted.people,1);assert.equal(accepted.workers,1);assert.equal(accepted.formalPresence,false);assert.equal(accepted.actualAttendance,null);assert.equal(accepted.formalWrites,0);
 assert.equal((await accepted.geometryRequest(q.ordinal,Symbol())).ok,false);
 const r=await accepted.geometryRequest(q.ordinal,A);assert.ok(r.ok,r.reason);assert.equal(r.kind,'new-model-work-route-geometry-v1');
 assert.equal(r.newModelAssignment,true);assert.equal(r.modelOnly,true);assert.equal(r.actualAttendance,null);assert.equal(r.formalPresence,false);assert.equal(r.formalWrites,0);
 const h=f.map.locate(homeId),s=f.map.locate(siteId);
 assert.deepEqual(r.pathPoints[0],h.point);assert.deepEqual(r.pathPoints[1],h.sidewalk);assert.deepEqual(r.pathPoints.at(-2),s.sidewalk);assert.deepEqual(r.pathPoints.at(-1),s.point);assert.equal(r.pathPoints.length,15);
 assert.ok(!('ordinal'in r)&&!('uid'in r)&&!('cid'in r)&&!('actualPosition'in r));
 // Changed proof and changed signed map both revoke the exact previously
 // prepared allocation. No external mutation may substitute another door.
 batch.worksites[0].lotId='wrong';assert.deepEqual((await accepted.geometryRequest(q.ordinal,A)).pathPoints,r.pathPoints);
 o.deny();assert.equal((await accepted.geometryRequest(q.ordinal,A)).reason,'allocation-changed');
 const o2=testOwner(f,batchFor(f,[q],[{lotId:homeId,floor:1,room:'101'}],siteId)),second=await openAnonymousWorkAllocation(o2.input,A);assert.ok(second.ok);
 o2.pin({...f.pin,manifestDigest:'1'.repeat(64)});assert.equal((await second.geometryRequest(q.ordinal,A)).reason,'allocation-changed');
 console.log(JSON.stringify({originalVerifiedSource:true,newProposalOnly:true,realHouseDoor:h.point,realWorkDoor:s.point,routePoints:r.pathPoints.length,designWorkstations:s.spec.workstations,formalWrites:0,formalPresence:false}));
});
test('reject incorrect pin, missing proof, duplicate household/member/enterprise, wrong unit, sector and overbooked capacity',{skip:!enabled,timeout:30000},async()=>{
 const f=await fixture(),q=f.wanted.get(7)[0],make=()=>batchFor(f,[q],[{lotId:homeId,floor:1,room:'101'}],siteId);
 const rejected=async change=>{const b=make(),o=testOwner(f,b);change(b,o);const r=await openAnonymousWorkAllocation(o.input,A);assert.equal(r.ok,false,JSON.stringify(r));return r.reason};
 assert.equal(await rejected((b,o)=>o.deny()),'allocation-proof');
 assert.equal(await rejected(b=>b.scope.pin.manifestDigest='1'.repeat(64)),'scope-or-batch');
 assert.equal(await rejected(b=>b.sourceClaims.push({...b.sourceClaims[0]})),'source-claim');
 assert.equal(await rejected(b=>b.households.push(structuredClone(b.households[0]))),'household');
 assert.equal(await rejected(b=>b.households[0].room='104'),'home-overbook');
 assert.equal(await rejected(b=>b.households[0].members.push(q.ordinal,q.ordinal,q.ordinal)),'home-overbook');
 assert.equal(await rejected(b=>b.worksites[0].capacity=111),'worksite-capacity');
 assert.equal(await rejected(b=>b.worksites.push(structuredClone(b.worksites[0]))),'duplicate-enterprise-binding');
 assert.equal(await rejected(b=>b.worksites[0].lotId='xlb-yd-xl-xlc-main-0001-12bh'),'worksite-capacity');
 assert.equal(await rejected(b=>{b.worksites[0].sector=6;b.worksites[0].enterpriseKey=b.worksites[0].enterpriseKey.replace('-7-','-6-')}),'worksite-member');
 assert.equal(await rejected(b=>b.worksites[0].workers=[q.ordinal,q.ordinal]),'worksite');
});
test('actual three-workstation measured shop rejects overlapping four proposed workers across distinct original model enterprises',{skip:!enabled,timeout:30000},async()=>{
 const f=await fixture(),people=f.wanted.get(6),base=f.map.locate(homeId),other=f.map.around([base.point[0]-1500,base.point[1]-1500,3000,3000]).flatMap(b=>b.lots).filter(l=>l.spec.kind==='housing').slice(0,4);
 assert.equal(other.length,4);
 const homes=other.map(l=>({lotId:l.id,floor:1,room:housingSlots(l.spec,1)[0].room}));
 const shop=f.map.locate('plot-ginkgo-013');assert.equal(shop.spec.workstations,3);
 const batch=batchFor(f,people,homes,shop.id),o=testOwner(f,batch),r=await openAnonymousWorkAllocation(o.input,A);
 assert.equal(r.ok,false);assert.equal(r.reason,'worksite-overbook');
 // The same original work shift cannot be moved just to make the
 // capacity fit. Keeping only three verified workers in this isolated
 // proposal is valid; no formal duty is authorized.
 batch.worksites[3].shiftStartMinute=(batch.worksites[3].shiftStartMinute+1)%1440;
 batch.worksites[3].shiftEndMinute=batch.worksites[3].shiftStartMinute+480;
 assert.equal((await openAnonymousWorkAllocation(testOwner(f,batch).input,A)).reason,'worksite-member');
 batch.sourceClaims.pop();batch.households.pop();batch.worksites.pop();
 const p=await openAnonymousWorkAllocation(testOwner(f,batch).input,A);assert.ok(p.ok,p.reason);assert.equal(p.formalWrites,0);
});
