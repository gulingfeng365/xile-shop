import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';import{createHash}from'node:crypto';import{spawnSync}from'node:child_process';import{originalEntry,cityEdits,onlineEdits,stageR1264RegisteredMotionHistory}from'./stage-r1264-registered-motion-history.mjs';
const entry=readFileSync(process.argv[2],'utf8');assert.equal(createHash('sha256').update(entry).digest('hex'),originalEntry);
function asset(name){const k=JSON.stringify('/'+name)+':"',i=entry.indexOf(k)+k.length;assert(i>=k.length);return gunzipSync(Buffer.from(entry.slice(i,entry.indexOf('"',i)),'base64')).toString()}
const rawOnline=asset('city2d-online.js'),rawCity=asset('city2d.js'),q=stageR1264RegisteredMotionHistory('city2d-online.js',rawOnline),city=stageR1264RegisteredMotionHistory('city2d.js',rawCity);
for(const s of [rawOnline,q.source,rawCity,city.source])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:s}).status,0);
const extract=s=>s.slice(s.indexOf('export function createRegisteredMotionHistory('),s.indexOf('export function neighborhood(')).replace(/^export /gm,'');
const factory=new Function(extract(q.source)+'\nreturn createRegisteredMotionHistory')(),scope='a'.repeat(64),session={},ctx={scope,session,stamp:'fixture-own-life-title-scene'},p={vehicle:true,parkingDriving:true,room:'street',x:20,y:30,angle:1.23456};
const ack=(seq=1,over={})=>({format:'original-accepted-registered-motion-historical-v1',frameSeq:seq,seen:100,pose:{x:20,y:30,angle:1.23},receiptDigest:'b'.repeat(64),historicalOnly:true,currentVerified:false,mayConsumeAsCurrent:false,stationaryVerified:false,dynamicCoverageVerified:false,committable:false,...over});
let clock=100,neg=0,j=factory(()=>clock),ref=j.begin(ctx,p,clock,1,1);assert.equal(ref.frameSeq,1);assert.equal(j.accept(ref,ack(),ctx,1,1),true);
const got=j.take(ctx,1,1);assert(Object.isFrozen(got)&&Object.isFrozen(got.pose));assert.deepEqual(got,ack());assert.equal(j.take(ctx,1,1),null);assert(!JSON.stringify(got).includes('fixture-'));neg++;
const next=j.begin(ctx,p,clock,1,1);assert.equal(next.frameSeq,2);assert.equal(j.accept(next,ack(2),ctx,1,1),false);neg++;
for(const [reply,which,ticket,epoch]of [
 [null,ctx,1,1],[ack(2),ctx,1,1],[ack(1,{receiptDigest:'x'}),ctx,1,1],[ack(1,{seen:0}),ctx,1,1],
 [ack(1,{pose:{x:21,y:30,angle:1.23}}),ctx,1,1],[ack(1,{pose:{x:20,y:30,angle:1.24}}),ctx,1,1],[ack(1,{pose:{x:20,y:30,angle:1.23+2*Math.PI}}),ctx,1,1],[ack(1,{pose:{x:20,y:30,angle:1.2300000000000002}}),ctx,1,1],
 [ack(1,{format:'other'}),ctx,1,1],[ack(1,{currentVerified:true}),ctx,1,1],
 [ack(1,{stationaryVerified:true}),ctx,1,1],[ack(1,{mayConsumeAsCurrent:true}),ctx,1,1],
 [ack(1,{dynamicCoverageVerified:true}),ctx,1,1],[ack(1,{committable:true}),ctx,1,1],
 [ack(1,{extra:'unknown'}),ctx,1,1],[ack(),{...ctx,scope:'c'.repeat(64)},1,1],
 [ack(),{...ctx,session:{}},1,1],[ack(),{...ctx,stamp:'changed-life-title-scene'},1,1],
 [ack(),ctx,2,1],[ack(),ctx,1,2],[ack(),null,1,1]
]){const f=factory(()=>clock),r=f.begin(ctx,p,clock,1,1);assert.equal(f.accept(r,reply,which,ticket,epoch),false);assert.equal(f.take(ctx,1,1),null);neg++}
for(const sample of [{...p,vehicle:false},{...p,parkingDriving:false},{...p,room:'room'},{...p,x:1.5},{...p,angle:NaN}]){const f=factory(()=>clock);assert.equal(f.begin(ctx,sample,clock,1,1),null);neg++}
let f=factory(()=>clock),r=f.begin(ctx,p,clock,1,1);assert.equal(f.accept({...r},ack(),ctx,1,1),false);f.cancel(r);assert.equal(f.accept(r,ack(),ctx,1,1),false);neg++;
f=factory(()=>clock);r=f.begin(ctx,p,clock,1,1);clock+=2001;assert.equal(f.accept(r,ack(),ctx,1,1),false);neg++;
f=factory(()=>clock);r=f.begin(ctx,p,clock,1,1);assert(f.accept(r,ack(),ctx,1,1));clock+=2001;assert.equal(f.take(ctx,1,1),null);neg++;
f=factory(()=>clock);r=f.begin(ctx,p,clock,1,1);assert(f.accept(r,ack(),ctx,1,1));f.retire();assert.equal(f.take(ctx,1,1),null);neg++;
f=factory(()=>clock);r=f.begin(ctx,p,clock,1,1);assert(f.accept(r,ack(),ctx,1,1));assert.equal(f.take({...ctx,stamp:'changed'},1,1),null);neg++;
f=factory(()=>clock);r=f.begin(ctx,p,clock,1,1);const r2=f.begin(ctx,p,clock,1,1);assert.equal(r2.frameSeq,2);assert.equal(f.accept(r,ack(),ctx,1,1),false);assert.equal(f.accept(r2,ack(2),ctx,1,1),true);assert(f.take(ctx,1,1));neg++;
// Execute exact actual neighborhood source with pure response fixtures, no
// game or web requests. All real network functions are replaced with stubs.
function fixture(s,{mode='good',context=ctx}={}){
 let c=context,sample={...p},now=100,scopeNow=scope,enabledNow=true,enabledCalls=0;const payloads=[],doc={hidden:false,getElementById:()=>null,addEventListener(){}};
 const net=async(_path,o)=>{const wire=JSON.parse(o.body);payloads.push(wire);let response={alias:'fixture',nearby:[],paused:false};
  if(mode==='good'||mode==='scope-change'||mode==='late'||mode==='moved'||mode==='title-change'||mode==='disable-after-response')response.ownRegisteredMotionObservation=ack(wire.registeredDriveFrameSeq,{receiptDigest:String(wire.registeredDriveFrameSeq).padStart(64,'0')});
  if(mode==='scope-change'){scopeNow='c'.repeat(64);c={...ctx,scope:scopeNow}}if(mode==='title-change')c={...ctx,stamp:'changed'};
  if(mode==='late')now+=2001;if(mode==='disable-after-response')enabledNow=false;if(mode==='moved'&&payloads.length===2)sample={...p,x:21};
  return {ok:true,json:async()=>response}};
 const neighborhood=new Function('document','performance','fetch','addEventListener','setInterval',s.replace(/^export /gm,'')+'\nreturn neighborhood')(doc,{now:()=>now},net,()=>{},()=>0);
 const api=neighborhood(()=>sample,()=>{enabledCalls++;return enabledNow&&!(mode==='disable-before-begin'&&enabledCalls===3)},()=>{},()=>{},()=>false,()=>scopeNow,()=>false,()=>null,()=>c);
 return {api,payloads,setEnabled:v=>enabledNow=v,setRoom:v=>sample={...sample,room:v},setHidden:v=>doc.hidden=v};
}
const old=fixture(rawOnline,{mode:'old'}),miss=fixture(q.source,{mode:'old'});assert(await old.api.refresh());assert(await miss.api.refresh());assert.equal(old.payloads[0].registeredDriveFrameSeq,undefined);assert.equal(miss.payloads[0].registeredDriveFrameSeq,1);
const {registeredDriveFrameSeq,...wire}=miss.payloads[0];assert.deepEqual(wire,old.payloads[0]);assert.equal(miss.api.takeOwnRegisteredMotionObservation(),null);assert.equal(old.api.registeredVehicleTransportInterrupted(),miss.api.registeredVehicleTransportInterrupted());neg++;
for(const mode of ['good','moved']){const v=fixture(q.source,{mode});assert(await v.api.refresh());assert.equal(v.api.takeOwnRegisteredMotionObservation(),null);assert(await v.api.refresh());const p=v.api.takeOwnRegisteredMotionObservation();assert.equal(p.frameSeq,2);assert.equal(p.pose.x,20);assert.equal(p.currentVerified,false);assert.equal(v.api.takeOwnRegisteredMotionObservation(),null)}
for(const mode of ['scope-change','title-change','late']){const v=fixture(q.source,{mode});await v.api.refresh();assert.equal(v.api.takeOwnRegisteredMotionObservation(),null);neg++}
const mixed=fixture(q.source,{context:null,mode:'old'});assert(await mixed.api.refresh());assert.equal(mixed.payloads[0].registeredDriveFrameSeq,undefined);assert.equal(mixed.api.takeOwnRegisteredMotionObservation(),null);neg++;
// Execute the exact inserted local callback with only original visible
// owner fields and scene/context stubs. Never invent vehicleInstanceId.
const callsite=cityEdits[1][1],start=callsite.indexOf('()=>{const session=rebuilt?.session'),stop=callsite.lastIndexOf(');');
assert(start>=0&&stop>start);
const callbackFactory=new Function('env','with(env){return '+callsite.slice(start,stop)+'}');
function cityFixture(){
 const pin={revision:'fixture-revision',manifestDigest:'d'.repeat(64)},ground={scene:'street',seq:7,pin},title={vehicleParking:{status:'driving',revision:8}},me={cid:'fixture-role',generation:3,caravan:title},snap={visualReturnScope:scope,life:{generation:3},me};
 const f={scope,snap,title,ground,pin,scopeEpoch:4,scene:'street',identityReady:true,pending:false,read:'confirmed',key:'projected-title',parkWait:false,departWait:false};
 const session={scope,pin,saved:()=>f.ground,scene:()=>f.scene};
 const env={rebuilt:{session,managed:false},society:{visualReturnScope:()=>f.scope,tradeSnapshot:()=>f.snap,mapScopeReadEpoch:()=>f.scopeEpoch,visualReturnPending:()=>f.pending,mapScopeReadState:()=>f.read},
  parkingTitle:()=>f.title,registeredTitle:()=>({key:f.key}),world63OwnerPlay:true,mapEntryPainted:true,document:{hidden:false},car:true,
  reviewedMapIdentityReady:()=>f.identityReady,registeredDriveGap:null,registeredExternalRelease:false,waterCommandPending:false,registeredParkAwaitingCurrent:()=>f.parkWait,
  registeredDepartureAwaitingCurrent:()=>f.departWait,registeredPickupPending:false,drivingRegistered:f.key,registeredParkingReady:f.key};
 return{f,env,session,read:callbackFactory(env)};
}
const valid=cityFixture(),binding=valid.read();assert(binding&&binding.scope===scope&&binding.session===valid.session);
assert(!Object.hasOwn(valid.f.title,'vehicleInstanceId'));assert.equal(JSON.parse(binding.stamp)[0],'fixture-role');
for(const set of [
 q=>q.env.world63OwnerPlay=false,q=>q.env.mapEntryPainted=false,q=>q.env.car=false,q=>q.env.document.hidden=true,q=>q.env.rebuilt.managed=true,
 q=>q.f.scope='e'.repeat(64),q=>q.f.snap.visualReturnScope='e'.repeat(64),q=>q.session.scope='e'.repeat(64),q=>q.f.identityReady=false,
 q=>q.f.pending=true,q=>q.f.read='transient',q=>q.env.registeredDriveGap={},q=>q.env.registeredExternalRelease=true,q=>q.env.waterCommandPending=true,q=>q.f.parkWait=true,q=>q.f.departWait=true,q=>q.env.registeredPickupPending=true,q=>q.f.title=null,
 q=>q.f.key='other',q=>q.env.registeredParkingReady='other',q=>q.f.title.vehicleParking.status='parked',q=>q.f.title.vehicleParking.revision=0,
 q=>q.f.snap.me.cid='',q=>q.f.snap.me.generation=0,q=>q.f.snap.life.generation=4,q=>q.f.scene='floor',q=>q.f.ground.scene='floor',q=>q.f.ground.seq=0,
 q=>q.f.ground.pin={...q.f.pin,manifestDigest:'e'.repeat(64)},q=>q.f.scopeEpoch=null
]){const x=cityFixture();set(x);assert.equal(x.read(),null);neg++}
for(const mutate of [q=>q.f.title.vehicleParking.revision++,q=>q.f.ground.seq++,q=>q.f.scopeEpoch++,q=>{q.f.snap.me.generation++;q.f.snap.life.generation++},q=>{q.f.key='other';q.env.drivingRegistered='other';q.env.registeredParkingReady='other'}]){
 const x=cityFixture(),old=x.read();mutate(x);const n=x.read();assert(n&&old.stamp!==n.stamp);const h=factory(()=>clock),r=h.begin(old,p,clock,1,1);assert.equal(h.accept(r,ack(),n,1,1),false);neg++;
}
// Canonical server angle equality, including JavaScript -0 equality.
const zero=factory(()=>clock),rz=zero.begin(ctx,{...p,angle:-0},clock,1,1);
assert.equal(zero.accept(rz,ack(1,{pose:{x:20,y:30,angle:0}}),ctx,1,1),true);
assert.equal(zero.take(ctx,1,1).pose.angle,0);
// No cached observation survives the real original enabled/visibility/room
// predicate becoming blocked before any subsequent normal peer observation.
for(const block of [v=>v.setEnabled(false),v=>v.setRoom('indoor'),v=>v.setHidden(true)]){
 const v=fixture(q.source,{mode:'good'});await v.api.refresh();await v.api.refresh();block(v);
 assert.equal(v.api.takeOwnRegisteredMotionObservation(),null);neg++;
}
const disabledBegin=fixture(q.source,{mode:'disable-before-begin'});await disabledBegin.api.refresh();assert.equal(disabledBegin.payloads[0].registeredDriveFrameSeq,undefined);assert.equal(disabledBegin.api.takeOwnRegisteredMotionObservation(),null);neg++;
const disabledAccept=fixture(q.source,{mode:'disable-after-response'});await disabledAccept.api.refresh();assert.equal(disabledAccept.api.takeOwnRegisteredMotionObservation(),null);neg++;
// Exact city callback exists only on current local ordinary owner; original
// private instance is redacted, so projected key/context cannot be current authority.
assert.ok(city.source.includes('not the\n // private vehicle-instance owner'));assert.ok(city.source.includes('own-motion-history-r1264-v1'));assert.ok(!q.source.includes('ownMotionHistory.take(motionContext(),sequence,peerEpoch)===true'));
assert.throws(()=>stageR1264RegisteredMotionHistory('city2d.js',rawCity+' '));assert.throws(()=>stageR1264RegisteredMotionHistory('city2d-online.js',q.source));
console.log(JSON.stringify({actualCity:city.candidateSHA,actualOnline:q.candidateSHA,negatives:neg,syntax:4,exactInverse:true,originalWireUnchangedExceptCorrelation:true,historicalOnly:true,sourceOnly:true,officialAcceptance:false}));
