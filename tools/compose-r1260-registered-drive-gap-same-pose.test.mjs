import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';
import{composeR1260RegisteredDriveGap,applyRegisteredDriveGapToReviewedLeaf,edits,pins}from'./compose-r1260-registered-drive-gap-same-pose.mjs';
const path=process.env.R1260_ORIGINAL_CITY2D,helperPath=process.env.R1260_ORIGINAL_VEHICLE_RESUME,composedPath=process.env.R1260_V3_VEHICLE_LEAF;
const sha=x=>createHash('sha256').update(x).digest('hex');
const raw=path&&readFileSync(path,'utf8'),helper=helperPath&&readFileSync(helperPath,'utf8');
const gap=edits.find(e=>e.label.startsWith('automatic exact-stationary')).after;
const ownerSeam=helper&&helper.slice(helper.indexOf('export function atOrdinaryDrive'),helper.indexOf('// Load signed local geometry')).replaceAll('export function','function');
function harness({snapshot,poses=[snapshot,snapshot,snapshot],local=[10.22,19.79,.1234],refresh=true,ready=true,initialScope='a'.repeat(64),duringRead}={}){
 let q=snapshot,reads=0,hearted=0,cleared=0,t=10,notices=[],queued=0,paints=0;
 const get=()=>q;
 const run=Function('env',`let {scope,cid,title,key,local,ready,read,now,changed,get,notes,mark,anchor,clear}=env;
 let x=local[0],y=local[1],bodyYaw=local[2],registeredDriveGap=null,
  car=true,registeredParkingReady=key,drivingRegistered=key,mapEntryPainted=true,waterCommandPending=false,registeredExternalRelease=null,
  throttle=9,wheelTurn=2,yawRate=3,last=0;
 const document={hidden:false},performance={now},models={sedan:[1,2]},cars={sedan:['',0,0,0,'sedan']},world={};
 const validPose=p=>!!p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&Number.isFinite(p.angle);
 ${ownerSeam}
 const rebuilt={managed:false,session:{scope,scene:()=> 'street',locked:()=>false,world:{ensure:async()=>ready,ready:()=>ready}}};
 const society={tradeSnapshot:()=>get(),refreshResidents:read,visualReturnScope:()=>changed()?null:scope,sessionRejected:()=>false,canDrive:()=>true};
 const parkingTitle=()=>title,registeredTitle=()=>title,reviewedMapIdentityReady=()=>!changed(),highwayStartHeld=()=>false,registeredParkAwaitingCurrent=()=>false;
 const online={registeredVehicleTransportInterrupted:()=>true,clearRegisteredVehicleTransportGap:clear,refresh:anchor};
 const verifiedOrdinaryDrive=(s,sc)=>s?.scope===sc?s:null,clearDriveHull=()=>ready,tell=notes;
 const syncOfficialVehicleAction=()=>{},paintReviewedLawHud=()=>mark('paint'),queueMainFrame=()=>mark('queue');
 ${gap}
 return {begin:reviewedRegisteredDriveGap,review:()=>reviewRegisteredDriveGap(registeredDriveGap),frame:registeredDriveGapFrame,localCar:value=>{car=value},state:()=>({hold:registeredDriveGap,point:[x,y,bodyYaw],throttle,wheelTurn,yawRate})};`);
 const r=run({scope:initialScope,cid:snapshot.cid,title:snapshot.title,key:snapshot.title.key,local,ready,read:async()=>{q=poses[reads]??poses.at(-1);reads++;duringRead?.(reads);return q},now:()=>t,get,changed:()=>false,notes:x=>notices.push(x),mark:x=>x==='paint'?paints++:queued++,anchor:async()=>{hearted++;return refresh},clear:()=>{cleared++;return true}});
 return {r,setSnapshot:value=>{q=value},counts:()=>({reads,hearted,cleared,queued,paints}),notices,clock:ms=>t+=ms};
}
const scope='a'.repeat(64),title={key:'owner title',model:'sedan'},snapshot={scope,visualReturnScope:scope,cid:'source test',generation:1,revision:4,title,pose:{x:10,y:20,angle:.12},me:{cid:'source test',generation:1,caravan:{vehicleParking:{status:'driving',revision:4}}}};
test('exact original and stacked source, strict original hashes, no old manual rollback',()=>{
 assert.ok(raw&&helper);assert.equal(sha(helper),'798699137d565acf6014ce37048ff662b935c2681624917ef574cab4ceedd3f9');
 const c=composeR1260RegisteredDriveGap(raw);assert.equal(sha(c),pins.candidate);assert.throws(()=>composeR1260RegisteredDriveGap(raw+' '));
 assert.ok(!gap.includes('x=u;y=v'));assert.ok(!gap.includes('clearInput()'));assert.ok(!gap.includes('location.reload'));assert.ok(!gap.includes('hold.offer'));
 if(composedPath){const v=applyRegisteredDriveGapToReviewedLeaf(readFileSync(composedPath,'utf8'));assert.ok(v.includes('departurePending=registeredDepartureAwaitingCurrent()'));assert.ok(!v.includes('恢复核实位置'));}
});
test('genuine same quantized owner pose automatically anchors without changing fractions',async()=>{
 const h=harness({snapshot});assert.equal(h.r.begin(),true);assert.equal(await h.r.review(),true);assert.deepEqual(h.r.state().point,[10.22,19.79,.1234]);assert.equal(h.r.state().hold,null);assert.deepEqual(h.counts(),{reads:3,hearted:1,cleared:1,queued:0,paints:0});
});
test('old owner at a different position is never posted or assigned; newer owner mismatch during reads also cannot anchor',async()=>{
 const old={...snapshot,pose:{x:1,y:2,angle:.12}};const h=harness({snapshot,poses:[old,old]});assert.equal(h.r.begin(),true);assert.equal(await h.r.review(),false);assert.equal(h.r.state().hold.stage,'held');assert.deepEqual(h.r.state().point,[10.22,19.79,.1234]);assert.equal(h.counts().hearted,0);assert.equal(h.counts().cleared,0);assert.ok(h.r.state().hold.next>10);
 const late=harness({snapshot,poses:[snapshot,old]});late.r.begin();assert.equal(await late.r.review(),false);assert.deepEqual(late.r.state().point,[10.22,19.79,.1234]);assert.equal(late.counts().hearted,0);
});
test('failed original heartbeat cannot clear the transport gap or mutate the pose',async()=>{
 const h=harness({snapshot,refresh:false});h.r.begin();assert.equal(await h.r.review(),false);assert.equal(h.counts().hearted,1);assert.equal(h.counts().cleared,0);assert.deepEqual(h.r.state().point,[10.22,19.79,.1234]);
});

test('a genuinely completed original park retires only the stale local hold, and an unverified later foot frame is not stranded',()=>{
 const h=harness({snapshot});h.r.begin();h.r.localCar(false);assert.equal(h.r.frame(20),false);assert.ok(h.r.state().hold);assert.equal(h.counts().cleared,0);
 h.setSnapshot({...snapshot,me:{...snapshot.me,caravan:{vehicleParking:{status:'parked',revision:5}}}});assert.equal(h.r.frame(21),false);assert.equal(h.r.state().hold,null);assert.equal(h.counts().cleared,0);assert.deepEqual(h.r.state().point,[10.22,19.79,.1234]);
});
