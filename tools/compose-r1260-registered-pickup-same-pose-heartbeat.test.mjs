// Pure source-contract check, not game, DB, transport or official acceptance.
import assert from'node:assert/strict';
import{before,after,edits}from'./compose-r1260-registered-pickup-same-pose-heartbeat.mjs';
const load=text=>new Function(`const N=n=>Number.isSafeInteger(n)&&n>=0,txt=s=>typeof s==='string'&&s.length>0;
const epoch=v=>v&&v.id==='national-initial-world.formal.v2'&&N(v.worldMs)?v:null;
const bound=(a,b)=>[a,b],regionFence=()=>({sql:'original region fence',bind:[]}),currentEpoch='original epoch fence';
const combine=(a,b)=>({sql:a.sql+' AND '+b.sql,bind:[...a.bind,...b.bind]});${text};return parkingCommit`)();
const old=load(before),next=load(after),h='a'.repeat(64),cid='source-check-role',actor='source-check-actor',ep='national-initial-world.formal.v2';
const p={cid,generation:1,caravan:{vehicleInstanceId:'source-check-own-title',vehicleParking:{status:'parked',revision:2,pose:{x:100,y:110,angle:0}}}};
const sp={__r1260SamePoseOrdinaryPickup:true,room:'street',x:120,y:130,vehicle:0,seen:100000,style:null,angle:null,footAuthority:{source:'server-owned-reviewed-map-foot',uid:actor,actorCid:cid,actorGeneration:1,receiptId:'map-ground:'+h,receiptRevision:3,room:'street',position:[120,130],epochId:ep,epochAt:1000,topologyHash:h},parkingContext:{uid:actor,actorCid:cid,actorGeneration:1,worldVersion:5,epochId:ep,epochAt:1000,topologyHash:h,clockRunning:true}};
const cmd={op:'preparePickup'},cases=[];
function run(label,s=sp,person=p,command=cmd,raw=null,want=false){
 const original=old(actor,s,person,command,raw),candidate=next(actor,s,person,command,raw);
 assert.equal(!!candidate?.fence.sql.includes('p.seen>=?'),want,label);
 if(!want)assert.deepEqual(candidate,original,label+' original exact branch');
 cases.push([label,want]);return candidate;
}
const positive=run('current same-role parked foot',sp,p,cmd,null,true);
run('current same-role stopped foot',sp,{...p,caravan:{...p.caravan,vehicleParking:{...p.caravan.vehicleParking,status:'stopped'}}},cmd,null,true);
for(const [label,s]of [
 ['no original ordinary marker',{...sp,__r1260SamePoseOrdinaryPickup:false}],['different position',{...sp,x:140}],['other room',{...sp,room:'indoors'}],['different vehicle occupant',{...sp,vehicle:1}],['seat resume',{...sp,allowSeatedAnchor:true}],['invalid original seen',{...sp,seen:Number.MAX_SAFE_INTEGER}],
 ['other actor',{...sp,footAuthority:{...sp.footAuthority,uid:'other'}}],['other generation',{...sp,footAuthority:{...sp.footAuthority,actorGeneration:2}}],['legacy formal head',{...sp,footAuthority:{...sp.footAuthority,source:'server-owned-motion-receipt'}}],['different epoch',{...sp,footAuthority:{...sp.footAuthority,epochAt:2000}}],['different topology',{...sp,footAuthority:{...sp.footAuthority,topologyHash:'b'.repeat(64)}}],
 ['paused clock',{...sp,parkingContext:{...sp.parkingContext,clockRunning:false}}],['wrong native scope',{...sp,parkingContext:{...sp.parkingContext,actorCid:'other'}}],['invalid map receipt',{...sp,footAuthority:{...sp.footAuthority,receiptId:'old'}}],['unknown native world version',{...sp,parkingContext:{...sp.parkingContext,worldVersion:null}}]
])run(label,s);
run('raw registered motion non-null',sp,p,cmd,'{}');for(const op of ['depart','park','startArrivalFoot'])run(op+' unchanged',sp,p,{op});
run('missing vehicle title',sp,{...p,caravan:{...p.caravan,vehicleInstanceId:null}});run('not persisted stationary',sp,{...p,caravan:{...p.caravan,vehicleParking:{...p.caravan.vehicleParking,status:'driving'}}});
assert.equal(positive.plan,null);assert.equal(positive.fence.bind[11],105000);assert.match(positive.fence.sql,/p\.room=\? AND p\.x=\? AND p\.y=\? AND p\.vehicle=\? AND p\.seen>=\?/);
assert.match(positive.fence.sql,/json_extract\(e\.body,'\$\.cid'\) IS \? AND json_extract\(e\.body,'\$\.generation'\) IS \?/);
assert.match(positive.fence.sql,/json_extract\(o\.detail,'\$\.style'\) IS \? AND json_extract\(o\.detail,'\$\.angle'\) IS \? AND json_extract\(o\.detail,'\$\.registeredMotion'\) IS \?/);
assert.match(positive.fence.sql,/BETWEEN p\.seen AND p\.seen\+5000 AND typeof\(p\.seen\)='integer' AND CAST\(unixepoch\('subsec'\)\*1000 AS INTEGER\)<=\?\)/);
assert.equal(positive.fence.sql.includes('original epoch fence'),true);
const marker=(approved,op,mapped)=>{let S={},n={op},me={},native={},e={},t='',parkingFence;const __xlMapPark={ordinarySeatRecoveryAvailable:()=>approved};new Function('S','n','me','native','e','t','mapped','__xlMapPark','parkingFence',edits[1].after)(S,n,me,native,e,t,mapped,__xlMapPark,parkingFence);return S.__r1260SamePoseOrdinaryPickup===true};
assert.equal(marker(true,'preparePickup',{proof:{},fence:{}}),true);assert.equal(marker(false,'preparePickup',{proof:{},fence:{}}),false);assert.equal(marker(true,'depart',{proof:{},fence:{}}),false);assert.equal(marker(true,'preparePickup',null),false);cases.push(['actual original ordinary marker from mapped true only',true]);
console.log(JSON.stringify({count:cases.length,cases,allOtherOriginalBranchesByteIdentical:true,pureStaticSourceOnly:true}));
