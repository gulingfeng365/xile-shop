// Pure source-extraction checks only. Supply independently retrieved official R1260 source bytes.
import{readFileSync}from'node:fs';import{spawnSync}from'node:child_process';import assert from'node:assert/strict';
import{stageR1260SignedSamePoint,applyRegisteredSamePointSpans,signedSamePointEvidence}from './stage-r1260-registered-same-point-signed-geometry.mjs';
if(process.argv.length!==6)throw Error('supply exact official main, handoff, water shared and map runtime modules');
const actual={main:readFileSync(process.argv[2],'utf8'),handoff:readFileSync(process.argv[3],'utf8'),water:readFileSync(process.argv[4],'utf8'),runtime:readFileSync(process.argv[5],'utf8')},next={};
for(const[k,v] of Object.entries(actual)){
 const t=stageR1260SignedSamePoint(k,v);assert.equal(t,applyRegisteredSamePointSpans(k,v));
 assert.equal(t,stageR1260SignedSamePoint(k,v));assert.throws(()=>stageR1260SignedSamePoint(k,v+' '));
 assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:t}).status,0);next[k]=t;
}
const h=next.handoff,part=h.slice(h.indexOf('function exactRegisteredSamePoint'),h.indexOf('// Exact same approved formal parking scope')).replace('export async function','async function'),cf=h.slice(h.indexOf('function checkpointFence'),h.indexOf('// Registered heartbeat only:'));
const get=new Function('owners','ok','digest','nativeParse','same','mapPoint','reviewedMapFootSource','readVehicleWaterPreparedSource',cf+part+';return {exactRegisteredSamePoint,readRegisteredSamePointMapFence}');const owners=new WeakMap(),hex='a'.repeat(64),scope='b'.repeat(64),pin={revision:'r',manifestDigest:hex},stamp=Date.now()-10,car={vehicleInstanceId:'id',plate:'p',purchased:2,model:2,city:1,vehicleParking:{status:'driving',revision:5,lastPickupProof:{source:'server-owned-reviewed-map-foot',epochId:'national-initial-world.formal.v2',epochAt:1,mapDeparture:{v:1,signedOrdinaryDriver:true,vehicleId:'id',carRevision:5,epochId:'national-initial-world.formal.v2',epochAt:1,scope,pin,nativeTopology:hex,origin:[12,23],groundSeq:3,groundMotion:5,clockRevision:9,motionMs:6,departure:'d'}}}};
const old={key:JSON.stringify(['cid',1,'id','p',2,2,1,5]),seen:stamp-100,stationarySince:stamp-500,pose:{x:100,y:200,angle:Math.atan2(Math.sin(.34),Math.cos(.34))}};
const own={caravan:JSON.stringify(car),cid:'cid',generation:1,registeredPriorRoom:'street',registeredPriorVehicle:1,registeredPriorX:100,registeredPriorY:200,seen:old.seen,registeredMotion:JSON.stringify(old),registeredPriorOutfit:JSON.stringify({angle:.34,style:'sedan',registeredMotion:old}),deskEpoch:JSON.stringify({id:'national-initial-world.formal.v2',worldMs:1})},
input={room:'street',x:100,y:200,angle:.34,style:'sedan',vehicle:true,driving:true,seen:stamp};
let reader,readSourceCount=0;const world={},releaseDigest='c'.repeat(64),source=Object.freeze({pin,releaseDigest});
const {exactRegisteredSamePoint,readRegisteredSamePointMapFence}=get(owners,x=>Number.isSafeInteger(x)&&x>=0,x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),s=>{try{return JSON.parse(s??'null')}catch{return null}},(a,b)=>JSON.stringify(a)===JSON.stringify(b),p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),'server-owned-reviewed-map-foot',(db,w)=>{readSourceCount++;return reader?.(db,w)});
assert.ok(exactRegisteredSamePoint(own,input));let cases=1;for(const k of ['room','x','y','angle','style','vehicle','driving','seen']){assert.equal(exactRegisteredSamePoint(own,{...input,[k]:0}),null);cases++}for(const k of ['cid','generation','registeredPriorRoom','registeredPriorVehicle','registeredPriorX','registeredPriorY','seen','registeredMotion','registeredPriorOutfit','deskEpoch']){assert.equal(exactRegisteredSamePoint({...own,[k]:null},input),null);cases++}
let ctx={key:hex,version:5,scope,pin,registeredGeometrySource:source,subject:{cid:'cid',generation:1,epochId:'national-initial-world.formal.v2',epochAt:1},record:{ground:{pose:{pin,scene:'street',seq:3,motionMs:5,point:[12,23]},revision:9}}},receipt=true,reads=0;
const db={prepare(sql){assert.ok(sql.startsWith('SELECT 1 AS verified WHERE EXISTS'));return {bind(...b){assert.deepEqual(b,['u','d',scope,'p',2]);return {first(){reads++;return Promise.resolve(receipt?{verified:1}:null)}}}}}};owners.set(db,async()=>ctx);const env={XILE_DB:db};reader=(b,w)=>b===db&&w===world?source:null;let f=await readRegisteredSamePointMapFence(env,'u',own,input,world);assert.ok(f.sql.includes('world63_map_journeys_v1'));assert.ok(f.sql.includes('society_receipts'));assert.equal(f.bind.length,15);assert.ok(Object.isFrozen(f)&&Object.isFrozen(f.bind));cases++;
const valid=ctx;for(const c of [{...ctx,key:'bad'},{...ctx,scope:'bad'},{...ctx,pin:{revision:'other',manifestDigest:hex}},{...ctx,subject:{...ctx.subject,cid:'other'}},{...ctx,record:{...ctx.record,transit:{saved:{}}}},{...ctx,record:{...ctx.record,ground:{...ctx.record.ground,pose:{...ctx.record.ground.pose,point:[14,23]}}}}]){ctx=c;assert.equal(await readRegisteredSamePointMapFence(env,'u',own,input,world),null);cases++}ctx=valid;
for(const s of [null,{...source,pin:{...pin,revision:'other'}},{...source,releaseDigest:'d'.repeat(64)}]){reader=()=>s;assert.equal(await readRegisteredSamePointMapFence(env,'u',own,input,world),null);cases++}
reader=(b,w)=>b===db&&w===world?source:null;assert.equal(await readRegisteredSamePointMapFence(env,'u',own,input,Object.freeze({})),null);cases++;
ctx={...valid,registeredGeometrySource:{...source,releaseDigest:'d'.repeat(64)}};assert.equal(await readRegisteredSamePointMapFence(env,'u',own,input,world),null);cases++;ctx=valid;
let n=0;reader=()=>++n===1?source:null;assert.equal(await readRegisteredSamePointMapFence(env,'u',own,input,world),null);cases++;reader=()=>source;
receipt=false;assert.equal(await readRegisteredSamePointMapFence(env,'u',own,input,world),null);receipt=true;owners.delete(db);assert.equal(await readRegisteredSamePointMapFence(env,'u',own,input,world),null);cases+=2;
// Extract only the actual private WeakMap evidence reader, not map/game geometry.
const water=next.water,partBrand=water.slice(water.indexOf('var registeredPreparedWaterSources='),water.indexOf('var g0=new WeakMap,b0='));
const brand=new Function('z2',partBrand+';var g0=new WeakMap;return {readVehicleWaterPreparedSource,registeredPreparedWaterSources,g0}')((a,b)=>JSON.stringify(a)===JSON.stringify(b));
const binding={},foreign={},prepared=Object.freeze({}),fake=Object.freeze({pin,releaseDigest}),record={pin,releaseDigest,active:()=>true};
brand.g0.set(binding,record);brand.registeredPreparedWaterSources.set(prepared,{binding,record,source});
assert.equal(brand.readVehicleWaterPreparedSource(binding,prepared),source);cases++;
assert.equal(brand.readVehicleWaterPreparedSource(binding,fake),null);cases++;
assert.equal(brand.readVehicleWaterPreparedSource(foreign,prepared),null);cases++;
record.active=()=>false;assert.equal(brand.readVehicleWaterPreparedSource(binding,prepared),null);cases++;record.active=()=>true;
record.releaseDigest='d'.repeat(64);assert.equal(brand.readVehicleWaterPreparedSource(binding,prepared),null);cases++;record.releaseDigest=releaseDigest;
record.pin={...pin,revision:'other'};assert.equal(brand.readVehicleWaterPreparedSource(binding,prepared),null);cases++;record.pin=pin;
brand.g0.set(binding,{...record});assert.equal(brand.readVehicleWaterPreparedSource(binding,prepared),null);cases++;
console.log(JSON.stringify({proof:signedSamePointEvidence,staticOwnerCases:cases,sql:f.sql,bindCount:f.bind.length,reads}));