import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function registeredDepartureAwaitingCurrent(){'),end=source.indexOf('async function saveRegisteredParking(){',start);
const block=source.slice(start,end);
function harness({lost=true,delay=false,denied=false,missingClaim=false,refused=false,wrongGround=false,wrongPark=false}={}){
 const scope='verified-role',key='registered-car',claim={revision:3,priorStatus:'parked',ground:{point:[2,3],seq:7}},permit={id:'actual-permit',scope,key,claim:missingClaim?null:claim};
 let registeredPickupPermit=permit,registeredParkingPending=false,registeredParkingReady=null,registeredDepartureAwaiting=null;
 let car=true,drivingRegistered=key,x=10,y=20,bodyYaw=0,throttle=0,posts=0,reads=0,presence=0,readable=!delay,exits=0;
 const rebuilt={session:{scope,locked:()=>false,scene:()=> 'street',saved:()=>({scene:'street',point:[2,3],seq:wrongGround?8:7}),street:()=>[2,3],ready:()=>true},world:{ground:()=>({clear:()=>true})}},title={plate:'isolated',purchased:1};
 const q={scope,cid:'cid',generation:1,title:{key},revision:4,pose:{x,y,angle:bodyYaw}},output=[];
 const parkingTitle=()=>title,reviewedMapIdentityReady=()=>!denied,clearInput=()=>{},setCar=(on,_a,_b,_c,exit)=>{if(!on&&exit){x=exit.x;y=exit.y;car=false;exits++}},tell=v=>output.push(v),walkable=()=>true,roadBodies=[],pedestrianVehicleBlocked=()=>false;
 const society={visualReturnScope:()=>scope,canDrive:()=>true,sessionRejected:()=>denied,
  compete:async c=>{assert.equal(c.op,'depart');posts++;if(refused)return {error:'请先取得实际车门的正式一次性提车许可'};return lost?{error:'操作结果未确认，请先刷新记录核对，勿重复提交。'}:{me:{caravan:{vehicleParking:{status:'driving'}}}}},
  refreshResidents:async()=>{reads++;return readable?q:null},tradeSnapshot:()=>q};
 const online={refresh:async()=>{presence++;return true}};
 const verifiedRegisteredDeparture=(fresh,c,p)=>fresh===q&&c===claim&&p.x===10&&p.y===20?q:null;
 const verifiedOrdinaryDrive=s=>s,sameOrdinaryDrive=(a,b)=>a===b,atOrdinaryDrive=(a,p)=>a.pose.x===p.x&&a.pose.y===p.y&&a.pose.angle===p.angle;
 const knownRegisteredDepartureRefusal=m=>typeof m==='string'&&m.includes('请先取得实际车门'),verifiedUnstartedRegisteredDeparture=(s,c,p)=>!wrongPark&&s===q&&c===claim&&p.x===10&&p.y===20?q:null;
 const api=eval(block+';({begin:beginRegisteredParkingMotion,retry:retryRegisteredDepartureRead,held:registeredDepartureAwaitingCurrent})');
 return {...api,output,count:()=>({posts,reads,presence}),ready:()=>registeredParkingReady,makeReadable:()=>readable=true,pose:()=>[x,y],exits:()=>exits};
}
test('lost committed departure response uses same existing owner read and one POST',async()=>{
 const h=harness();await h.begin();assert.equal(h.ready(),'registered-car');assert.equal(h.held(),false);
 assert.deepEqual(h.count(),{posts:1,reads:1,presence:2});await h.retry();assert.equal(h.count().posts,1);
});
test('unavailable later owner read holds car; explicit read after recovery does not repeat depart',async()=>{
 const h=harness({delay:true});await h.begin();assert.equal(h.held(),true);assert.equal(h.ready(),null);
 assert.deepEqual(h.count(),{posts:1,reads:1,presence:1});h.makeReadable();await h.retry();
 assert.equal(h.held(),false);assert.equal(h.ready(),'registered-car');assert.deepEqual(h.count(),{posts:1,reads:2,presence:2});
});
test('ordinary successful departure retains original flow without gratuitous recovery reads',async()=>{
 const h=harness({lost:false});await h.begin();assert.equal(h.ready(),'registered-car');assert.equal(h.held(),false);
 assert.deepEqual(h.count(),{posts:1,reads:0,presence:2});
});
test('held departure blocks ordinary drive and maps the vehicle action to a read-only recovery',()=>{
 assert.match(source,/if\(registeredParkAwaitingCurrent\(\)\|\|registeredDepartureAwaitingCurrent\(\)\|\|car&&registeredParkingPending\)\{throttle=0;return\}/);
 assert.match(source,/if\(!on&&!revoked&&registeredDepartureAwaitingCurrent\(\)\)\{void retryRegisteredDepartureRead\(\);return\}/);
 assert.match(source,/label=registeredDriveGap\?[^\n]+:registeredDepartureAwaitingCurrent\(\)\?'核对出发'/);
 assert.match(source,/board.textContent=registeredDepartureAwaitingCurrent\(\)\?'核对出发':'下车'/);
 assert.equal((block.match(/op:'depart'/g)||[]).length,1);
});

test('a reviewed prepared permit without scoped original claim cannot submit depart or provisional drive',async()=>{
 const h=harness({missingClaim:true});await h.begin();
 assert.equal(h.held(),true);assert.equal(h.ready(),null);assert.deepEqual(h.count(),{posts:0,reads:0,presence:0});
 h.makeReadable();await h.retry();assert.equal(h.held(),true);assert.equal(h.count().posts,0);
 assert.equal(h.count().reads,0,'unknown claim cannot certify a current vehicle');
});
for(const thrown of [false,true])test('prepare succeeds but scope GET '+(thrown?'throws':'fails')+': original walking position and no mount/depart preserved',async()=>{
 const {sourceCode}= {sourceCode:source.slice(source.indexOf('async function prepareRegisteredPickup('),start)};
 let x=10,y=20,car=false,registeredPickupPending=false,registeredPickupPermit=null,registeredPickupFallback=false,registeredPickupAwaiting=null;
 const key='title',scope='verified-role',title={plate:'original',purchased:1},depot={key,model:3};
 let mounts=0,posts=0,reads=0;
 const society={visualReturnScope:()=>scope,tradeSnapshot:()=>({me:{caravan:title}}),canDrive:()=>true,
  compete:async c=>{assert.equal(c.op,'preparePickup');posts++;return {me:{caravan:{vehicleParking:{pickup:{id:'real-permit'}}}}}},
  refreshResidents:async()=>{reads++;if(thrown)throw Error('isolated read outage');return null}};
 const rebuilt={session:{scope,flush:async()=>true,scene:()=> 'street',
  holdStreetFoot:async()=>({point:[x,y],seq:14,current:()=>true,release:()=>{}}),
  saved:()=>({scene:'street',point:[x,y],seq:14})}},online={refresh:async()=>true},
  reviewedMapIdentityReady=()=>true,canPlanAtFeet=()=>true,document={hidden:false},
  registeredTitle=()=>({key}),clearInput=()=>{},stop=()=>{},tell=()=>{},
  registeredDepartureClaim=()=>null,setCar=()=>{mounts++};
 const prepare=eval(sourceCode+';prepareRegisteredPickup');
 await prepare(depot,0,false,false);
 assert.deepEqual([x,y],[10,20]);assert.equal(registeredPickupPermit,null);assert.equal(mounts,0);
 assert.equal(posts,1,'only real original prepare, no depart');assert.equal(reads,1);
});

test('actual ordinary movement entry freezes car in pending departure before either road or street motion',()=>{
 const begin=source.indexOf('function update(dt){'),end=source.indexOf('  const [inputX,inputY]=streetMovementInput(stick,down);',begin);
 const prefix=source.slice(begin,end);
 function probe(car,registeredParkingPending){
  let throttle=5,streetControlBrake=true,moved=0,bridgeRide=false,world63OwnerPlay=true,pedestrianRoadFramePending=false,
   cycleRide=false,cab=false,passage=false,trainRide=false,streetTramRide=false,roadTrip=false,silverRide=false,coastRide=false;
  const canvas={dataset:{}},highwayStartHeld=()=>false,reviewedRegisteredDriveGap=()=>false,reviewedGroundAwaiting=()=>false,reviewedGroundWalk=()=>false,tell=()=>{},
   registeredParkAwaitingCurrent=()=>false,registeredDepartureAwaitingCurrent=()=>false,motionModalActive=()=>false,
   footRoutePaused=()=>false,indoor=()=>false;
  const run=eval(prefix+'moved++;};update');run(.04);return {moved,throttle};
 }
 assert.deepEqual(probe(true,true),{moved:0,throttle:0});
 assert.deepEqual(probe(true,false),{moved:1,throttle:5});
 assert.deepEqual(probe(false,true),{moved:1,throttle:5});
});

test('definite reviewed refusal restores only original parked and unchanged signed ground, without departure reissue',async()=>{
 const h=harness({refused:true});await h.begin();assert.equal(h.exits(),1);assert.deepEqual(h.pose(),[2,3]);
 assert.equal(h.held(),false);assert.equal(h.ready(),null);assert.deepEqual(h.count(),{posts:1,reads:1,presence:1});
});
test('definite refusal without matching original parked or map ground receipt holds instead of teleporting or driving',async()=>{
 for(const options of [{wrongGround:true},{wrongPark:true}]){
  const h=harness({refused:true,...options});await h.begin();assert.equal(h.held(),true);assert.equal(h.exits(),0);
  assert.deepEqual(h.pose(),[10,20]);await h.retry();assert.equal(h.exits(),0);assert.equal(h.count().posts,1);
 }
});
