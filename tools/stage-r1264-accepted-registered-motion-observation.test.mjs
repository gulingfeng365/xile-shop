import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{spawnSync}from'node:child_process';import{stageR1264AcceptedRegisteredMotionObservation}from'./stage-r1264-accepted-registered-motion-observation.mjs';
const raw=readFileSync(process.argv[2],'utf8'),q=stageR1264AcceptedRegisteredMotionObservation(raw);
const getCAS=s=>s.slice(s.indexOf('const _xlRegisteredParkingCAS='),s.indexOf('const _xlCareerPresenceV1=',s.indexOf('const _xlRegisteredParkingCAS=')));
const runtime=(s,now)=>new Function('performance',getCAS(s)+'\nreturn _xlRegisteredParkingCAS;')({now});
const owner={cid:'fixture-role',generation:2,caravan:JSON.stringify({vehicleInstanceId:'fixture-car',plate:'fixture-plate',purchased:10,model:1,city:0,vehicleParking:{status:'driving',revision:3}}),
 deskEpoch:JSON.stringify({id:'national-initial-world.formal.v1',worldMs:1}),seen:100,registeredPriorRoom:'street',registeredPriorX:1,registeredPriorY:2,registeredPriorVehicle:1,registeredPriorOutfit:'{}'};
const motionKey=JSON.stringify(['fixture-role',2,'fixture-car','fixture-plate',10,1,0,3]),motion={key:motionKey,seen:120,pose:{x:3,y:4,angle:0.2},stationarySince:120};
owner.registeredMotion=JSON.stringify({...motion,seen:100,pose:{x:1,y:2,angle:0.2}});
const next={room:'street',x:3,y:4,vehicle:1,seen:120},detail={angle:0.2,registeredMotion:motion};
function fakeDB(opts={}){
 const log=[],out={alias:'fixture-alias'},db={log,out,prepare(sql){const s={sql,args:[],bind(...args){s.args=args;return s}};return s;},
  async batch(stmts){log.push(stmts.map(({sql,args})=>({sql,args})));if(opts.throw)throw Error('unknown paired outcome');const r=stmts.map((_,i)=>({success:true,meta:{changes:1},...i===0?{results:[out]}:{}}));
   if(opts.fail)r[1].success=false;if(opts.partial)r.pop();if(opts.ambiguous)r[1].meta={};if(opts.unchanged)r[1].meta.changes=0;if(opts.late)opts.late();return r;}};
 return db;
}
let clock=1000;const old=runtime(raw,()=>clock),candidate=runtime(q.source,()=>clock),d0=fakeDB(),d1=fakeDB();
const originalOut=await old.write(d0,'fixture-actor',owner,next,detail,'fixture-alias');
const actualOut=await candidate.write(d1,'fixture-actor',owner,next,detail,'fixture-alias',17,motion,1000);
assert.equal(originalOut,d0.out);assert.equal(actualOut,d1.out);assert.deepEqual(d0.log,d1.log);assert.equal(d1.log.length,1);
const ack=await candidate.takeOriginalAcceptedRegisteredObservation(d1,'fixture-actor',actualOut);
assert.equal(ack.frameSeq,17);assert.equal(ack.seen,120);assert.deepEqual(ack.pose,motion.pose);assert.ok(/^[a-f0-9]{64}$/.test(ack.receiptDigest));
assert.equal(ack.historicalOnly,true);for(const k of ['currentVerified','mayConsumeAsCurrent','stationaryVerified','dynamicCoverageVerified','committable'])assert.equal(ack[k],false);
assert.equal(Object.keys(ack).sort().join(','),['format','frameSeq','seen','pose','receiptDigest','historicalOnly','currentVerified','mayConsumeAsCurrent','stationaryVerified','dynamicCoverageVerified','committable'].sort().join(','));
assert.ok(!JSON.stringify(ack).includes('fixture-'));assert.equal(await candidate.takeOriginalAcceptedRegisteredObservation(d1,'fixture-actor',actualOut),null);
let negatives=1;
async function attempt({db=fakeDB(),actor='fixture-actor',c=owner,n=next,d=detail,seq=17,receipt=d.registeredMotion,at=clock,takeActor=actor,takeDB=db,copy=false}={}){
 const out=await candidate.write(db,actor,c,n,d,'fixture-alias',seq,receipt,at);
 return candidate.takeOriginalAcceptedRegisteredObservation(takeDB,takeActor,copy?{...out}:out);
}
for(const arg of [
 {seq:null},{seq:0},{seq:-1},{seq:1.1},{seq:'17'},{receipt:null},{receipt:{...motion}},
 {c:{...owner,cid:'other'}},{c:{...owner,generation:3}},{c:{...owner,caravan:JSON.stringify({...JSON.parse(owner.caravan),vehicleInstanceId:'other'})}},
 {c:{...owner,caravan:JSON.stringify({...JSON.parse(owner.caravan),vehicleParking:{status:'driving',revision:4}})}},
 {d:{...detail,registeredMotion:{...motion,key:'wrong'}}},{d:{...detail,registeredMotion:{...motion,seen:119}}},{d:{...detail,registeredMotion:{...motion,pose:{...motion.pose,x:5}}}},{d:{...detail,angle:0.3}},
 {n:{...next,vehicle:0}},{n:{...next,room:'interior'}},{c:{...owner,registeredMotion:JSON.stringify(motion)}},
 {db:fakeDB({ambiguous:true})},{db:fakeDB({unchanged:true})},{takeActor:'other'},{takeDB:fakeDB()},{copy:true},{at:clock-2001},{at:clock+1}
]){assert.equal(await attempt(arg),null);negatives++}
for(const db of [fakeDB({throw:true}),fakeDB({fail:true}),fakeDB({partial:true})]){await assert.rejects(()=>attempt({db}));assert.equal(await candidate.takeOriginalAcceptedRegisteredObservation(db,'fixture-actor',db.out),null);negatives++}
const late=fakeDB();const oldAck=await candidate.write(late,'fixture-actor',owner,next,detail,'fixture-alias',17,motion,clock);clock+=2001;assert.equal(await candidate.takeOriginalAcceptedRegisteredObservation(late,'fixture-actor',oldAck),null);negatives++;
const delayed=fakeDB({late:()=>{clock+=2001}});assert.equal(await attempt({db:delayed,at:clock}),null);negatives++;
// An independently successful later original result remains a different
// historical observation; it cannot give an older result current status.
const historic=fakeDB(),superseding=fakeDB(),hr=await candidate.write(historic,'fixture-actor',owner,next,detail,'fixture-alias',17,motion,clock),nm={...motion,seen:121},nd={...detail,registeredMotion:nm},sr=await candidate.write(superseding,'fixture-actor',owner,{...next,seen:121},nd,'fixture-alias',17,nm,clock);
const later=await candidate.takeOriginalAcceptedRegisteredObservation(superseding,'fixture-actor',sr),earlier=await candidate.takeOriginalAcceptedRegisteredObservation(historic,'fixture-actor',hr);
assert.notEqual(later.receiptDigest,earlier.receiptDigest);assert.equal(earlier.currentVerified,false);assert.equal(later.currentVerified,false);assert.equal(earlier.frameSeq,later.frameSeq);
// Actual cc producer block, no copied/mutated original Fo result, no new
// authorization/body semantics: fixtures execute exact old/new source only.
function fooBlock(s){const start=s.indexOf('if(xileFormalParking){\n const title=JSON.parse(c?.caravan||"null");'),end=s.indexOf('\nlet p=m.drive',start);assert(start>=0&&end>start);return s.slice(start,end)}
const oldBlock=fooBlock(raw),newBlock=fooBlock(q.source);
function runBlock(block,kind,{seq=17,water=false,vehicle=true,driving=true}={}){
 const impl=new Function('performance','_xilePrepareParking','_xileVehicleWater','d0','Yd','JSON','c','n','m','d','r','o','s','a','A','xileFormalParking','acceptedRegisteredDriveFrameSeq','acceptedRegisteredDriveMotion','acceptedRegisteredDriveObservedAt',
 'return (async()=>{'+block+';return {acceptedRegisteredDriveFrameSeq,acceptedRegisteredDriveMotion,acceptedRegisteredDriveObservedAt,m}})()');
 const fo=(title,identity,prior,request)=>kind==='prior'?prior:kind==='null'?null:kind==='wrong'?{...motion,seen:119}:{...motion};
 return impl({now:()=>clock},async()=>({registeredParkingMotion:fo}),{permittedWaterPose:()=>water},Error,()=>({}),JSON,owner,{parkingDriving:driving,registeredDriveFrameSeq:seq},{angle:0.2,style:'fixture-civil'},vehicle,120,1,'street',3,4,true,null,null,null);
}
for(const [kind,opts]of [['new',{}],['new',{seq:0}],['new',{seq:'17'}],['new',{water:true}],['new',{vehicle:false}],['new',{driving:false}],['prior',{water:true}],['null',{water:true}]]){
 const a=await runBlock(oldBlock,kind,opts),b=await runBlock(newBlock,kind,opts);
 assert.deepEqual(a.m,b.m);const expected=kind==='new'&&Object.keys(opts).length===0?17:null;
 assert.equal(b.acceptedRegisteredDriveFrameSeq,expected);if(!expected)assert.equal(b.acceptedRegisteredDriveMotion,null);else assert.equal(b.acceptedRegisteredDriveMotion,b.m.registeredMotion);negatives++;
}
for(const kind of ['prior','null','wrong']){await assert.rejects(()=>runBlock(oldBlock,kind));await assert.rejects(()=>runBlock(newBlock,kind));negatives++}
// Same millisecond/pose prior object passes the unchanged original check
// but must never issue a new observation. Use an exact same-point fixture.
const sameRaw={...owner,registeredMotion:JSON.stringify(motion)};const sameBlock=new Function('performance','_xilePrepareParking','_xileVehicleWater','d0','Yd','c','n','m','d','r','o','s','a','A','xileFormalParking','acceptedRegisteredDriveFrameSeq','acceptedRegisteredDriveMotion','acceptedRegisteredDriveObservedAt','return (async()=>{'+newBlock+';return acceptedRegisteredDriveFrameSeq})()');
assert.equal(await sameBlock({now:()=>clock},async()=>({registeredParkingMotion:(title,id,p)=>p}),{permittedWaterPose:()=>false},Error,()=>({}),sameRaw,{parkingDriving:true,registeredDriveFrameSeq:17},{angle:.2,style:'fixture-civil'},true,120,1,'street',3,4,true,null,null,null),null);negatives++;
// Actual original auth dispatch and nearby redaction unchanged; the new
// field is direct own response metadata only, never stored in the outfit.
const route='let p=await cc(t.XILE_DB,s.user_id,a,Date.now(),c.now,',redact='registeredMotion:discardPrivateRegisteredParkingMotion';
assert.ok(raw.includes(route)&&q.source.includes(route)&&raw.includes(redact)&&q.source.includes(redact));
assert.equal(q.source.split('ownRegisteredMotionObservation').length-1,3);assert.ok(!q.source.includes('m.ownRegisteredMotionObservation'));
for(const code of [raw,q.source])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:code}).status,0);
assert.throws(()=>stageR1264AcceptedRegisteredMotionObservation(raw+' '));assert.throws(()=>stageR1264AcceptedRegisteredMotionObservation(q.source));
console.log(JSON.stringify({...q,source:undefined,negatives,syntax:2,exactOriginalSQL:true,sourceOnly:true,actualOfficialAcceptance:false}));
