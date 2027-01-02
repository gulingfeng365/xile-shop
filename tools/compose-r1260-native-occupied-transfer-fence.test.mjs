// Pure source guard and call-branch contract: no game, fake formal DB, actual asset or new record.
import assert from'node:assert/strict';import{workerEdit,ownerEdit}from'./compose-r1260-native-occupied-transfer-fence.mjs';
const helper=ownerEdit.after.slice(0,ownerEdit.after.indexOf(ownerEdit.before)).replace('export async function','async function');
const db={},owners=new WeakMap(),ok=n=>Number.isSafeInteger(n)&&n>=0,digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),nativePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const guard=new Function('owners','ok','digest','nativePoint','same',helper+';return nativeOccupiedTransferFence')(owners,ok,digest,nativePoint,same);
const h='a'.repeat(64),pin={revision:'source-current',manifestDigest:'b'.repeat(64)},user='source-check',person={cid:'source-role',generation:1,caravan:{plate:'source-native-plate',model:1,city:0,purchased:20,rentedUntil:200,condition:100}},subject={cid:person.cid,generation:person.generation,epochId:'national-initial-world.formal.v2',epochAt:10},g={scene:'street',point:[10,12],seq:0,pin},ctx={key:h,scope:'c'.repeat(64),version:1,pin,subject,record:{ground:{pose:g}}},now=100,cases=[];
async function run(label,owner=ctx,actor=person,when=now,want=false){if(owner===null)owners.delete(db);else owners.set(db,typeof owner==='function'?owner:async()=>owner);const fence=await guard({XILE_DB:db},user,actor,when);assert.equal(!!fence,want,label);cases.push({label,want});return fence}
const f=await run('existing active legacy title, real current map with original seq zero',ctx,person,now,true);
assert.equal(f.bind.length,17);assert.equal((f.sql.match(/\?/g)||[]).length,f.bind.length);
assert.equal(f.bind[3],JSON.stringify([null,person.caravan.plate,20,1,0,200]));assert.equal(Object.isFrozen(f),true);assert.equal(Object.isFrozen(f.bind),true);
for(const token of ["NOT EXISTS(SELECT 1 FROM society_presence p","p.actor=? AND p.room='street' AND p.vehicle=1","BETWEEN p.seen AND p.seen+5000","nativePositionDrive.title') IS ?","nativePositionDrive.seen') IS p.seen","nativePositionDrive.pose[0]') IS p.x","nativePositionDrive.pose[1]') IS p.y","nativePositionDrive.angle') IS json_extract(o.detail,'$.angle')","j.seq IS json_extract(o.detail,'$.nativePositionDrive.version')","ground.pose.pin.manifestDigest') IS ?","ground.pose.point[0]') IS json_extract(o.detail,'$.nativePositionDrive.origin[0]')","epoch.request_id=? AND epoch.world_ms=?"])assert.ok(f.sql.includes(token),token);
cases.push({label:'actual paired owner title/map/presence predicates and SQL original scope',want:true});
await run('missing real owner',null);await run('owner unavailable',async()=>{throw Error('unavailable')});await run('missing native owner current map',{...ctx,record:null});
await run('wrong current role',{...ctx,subject:{...subject,cid:'other'}});await run('wrong current generation',{...ctx,subject:{...subject,generation:2}});
await run('bad map owner key',{...ctx,key:'bad'});await run('bad current map scope',{...ctx,scope:'bad'});await run('different true map pin',{...ctx,record:{ground:{pose:{...g,pin:{...pin,manifestDigest:'d'.repeat(64)}}}}});
await run('current transit active',{...ctx,record:{...ctx.record,transit:{saved:{}}}});await run('wrong official epoch',{...ctx,subject:{...subject,epochId:'other'}});await run('future epoch',{...ctx,subject:{...subject,epochAt:101}});
await run('current body expired car',ctx,{...person,caravan:{...person.caravan,rentedUntil:99}});await run('current body damaged car',ctx,{...person,caravan:{...person.caravan,condition:0}});await run('current original wet recovery',ctx,{...person,caravan:{...person.caravan,waterIncident:{stage:'stalled'}}});await run('current original recovered but not departure',ctx,{...person,caravan:{...person.caravan,waterIncident:{recoveryDeparturePending:true}}});await run('current formal parked not legacy',ctx,{...person,caravan:{...person.caravan,vehicleParking:{status:'parked'}}});
await run('valid already existing instance remains original title',ctx,{...person,caravan:{...person.caravan,vehicleInstanceId:'existing-original'}},now,true);
const asyncFn=Object.getPrototypeOf(async function(){}).constructor,outer=workerEdit.after.slice(0,workerEdit.after.indexOf(workerEdit.before));
const checkOuter=asyncFn('e','u2','n','h','t','u','_xileVehicleWater','__xlMapPark','l','_xlRegisteredParkingCAS','d0','parkingFence',outer+';return parkingFence;');
async function worker(label,cmd,car,wet,provider,decision,want,overrides={}){let calls=0,queries=0,attached=false,rejected=false;try{const result=await checkOuter({formal:true},'formal',{type:cmd,plate:car.plate,...overrides.command},{people:{user:{...person,caravan:car,...overrides.person}}},'user',now,{wetVehicle:()=>wet},{nativeOccupiedTransferFence:async()=>{calls++;return provider}},()=>{queries++;return{first:async()=>{if(decision instanceof Error)throw decision;return decision}}},{combine:(a,b)=>{attached=true;return b}},Error,null);assert.equal(!!result,attached)}catch(err){rejected=true;assert.match(err.message,/实际驾驶或占用/)}
 assert.deepEqual([calls,queries,attached,rejected],want,label);cases.push({label,want});}
await worker('real paired actual occupied legacy return rejects', 'returnCar',person.caravan,false,f,{noActiveNativeDriver:0},[1,1,false,true]);
const ownCar={...person.caravan,rentedUntil:undefined,insuredUntil:200};
await worker('clear original own legacy sale retains dynamic commit fence','sellCar',ownCar,false,f,{noActiveNativeDriver:1},[1,1,true,false]);
await worker('missing original proof keeps old flow','returnCar',person.caravan,false,null,null,[1,0,false,false]);
await worker('known actual owner fence retained even if precheck result unknown','returnCar',person.caravan,false,f,null,[1,1,true,false]);
await worker('known actual owner fence retained on precheck error','returnCar',person.caravan,false,f,new Error('transport'),[1,1,true,false]);
await worker('already normally formal parked unchanged','returnCar',{...person.caravan,vehicleParking:{status:'parked'}},false,f,{noActiveNativeDriver:0},[0,0,false,false]);
await worker('expired rental original return preserved','returnCar',{...person.caravan,rentedUntil:99},false,f,{noActiveNativeDriver:0},[0,0,false,false]);
await worker('damaged original recovery preserved','returnCar',{...person.caravan,condition:0},false,f,{noActiveNativeDriver:0},[0,0,false,false]);
await worker('wet original recovery preserved','returnCar',person.caravan,true,f,{noActiveNativeDriver:0},[0,0,false,false]);
await worker('wrong original plate still old refusal','returnCar',person.caravan,false,f,{noActiveNativeDriver:0},[0,0,false,false],{command:{plate:'wrong'}});
await worker('existing ride still old refusal','returnCar',person.caravan,false,f,{noActiveNativeDriver:0},[0,0,false,false],{person:{ride:{}}});
await worker('rental sale still old refusal','sellCar',person.caravan,false,f,{noActiveNativeDriver:0},[0,0,false,false]);
await worker('own car return still old refusal','returnCar',ownCar,false,f,{noActiveNativeDriver:0},[0,0,false,false]);
await worker('service does not touch transfer fence','serviceCar',person.caravan,false,f,{noActiveNativeDriver:0},[0,0,false,false]);
console.log(JSON.stringify({count:cases.length,cases,pureSourceOnly:true}));
