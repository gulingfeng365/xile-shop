// Actual packed legacy host plus native map/owner source fixture, no production account or POST.
// XILE_LEGACY_PARK_HOST=exact captured current public host; XILE_LEGACY_PARK_FIXTURE_ROOT=disposable directory
// with native site/ original dependencies and development/society/ the two exact Git owner blobs.
// Optional XILE_CHROMIUM_PATH and XILE_PLAYWRIGHT_PACKAGE for an installed Playwright browser.
import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{createServer}from'node:http';import{createRequire}from'node:module';import{join,resolve}from'node:path';import{pathToFileURL}from'node:url';
process.env.CITY_NATIONAL='1';
assert.ok(process.env.XILE_LEGACY_PARK_HOST&&process.env.XILE_LEGACY_PARK_FIXTURE_ROOT,'actual public host and native fixture required');
const base=resolve(process.env.XILE_LEGACY_PARK_FIXTURE_ROOT),root=resolve(process.env.XILE_LEGACY_PARK_HOST);
const manifest=JSON.parse(readFileSync(new URL('../development/world63-legacy-registered-park-foot-receipt-packed-patch.json',import.meta.url)));
const sha=b=>createHash('sha256').update(b).digest('hex'),blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
for(const[n,h]of Object.entries(manifest.ownerBlobs))assert.equal(blob(readFileSync(join(base,n))),h,n);
for(const[n,h]of Object.entries(manifest.fixtureNativeInputs))assert.equal(sha(readFileSync(join(base,'site',n))),h,n);
const load=n=>import(pathToFileURL(join(base,n)).href),{coreX,coreY}=await load('site/city2d-grid.js'),{region,simulate}=await load('site/city2d-region.js'),{expand}=await load('site/city2d-roam.js'),{fleet,fleetPlate}=await load('site/city2d-fleet.js'),{legalRegisteredPark,registeredParkingMotion,vehicleParkingAction}=await load('development/society/world63-vehicle-parking.mjs');
const {chromium}=createRequire(process.env.XILE_PLAYWRIGHT_PACKAGE||import.meta.url)('playwright'),old=readFileSync(root,'utf8'),pairs=manifest.edits;
assert.equal(sha(old),manifest.before);let next=old;for(const[p,q]of pairs){assert.equal(next.split(p).length,2);next=next.replace(p,()=>q)}assert.equal(sha(next),manifest.after);
let back=next;for(const[p,q]of [...pairs].reverse()){assert.equal(back.split(q).length,2);back=back.replace(q,()=>p)}assert.equal(back,old);assert.equal(sha(back),manifest.reverse);
const map=expand(region(simulate(0)),0,()=>{}),body={x:50343+coreX,y:3246+coreY,angle:0},scope='a'.repeat(64),context={epochId:'isolated-legacy-owner',epochAt:1,topologyHash:'b'.repeat(64)};
const count=new Map(),roles=new Map();
function makeOwner(id){
 const car={model:1,city:0,plate:fleetPlate(0,1),purchased:1,condition:100,insuredUntil:100000,vehicleInstanceId:'fixture-'+id,vehicleParking:{status:'driving',pose:{...body},at:1,revision:7}};
 const me={cid:'isolated-civil-owner',generation:1,caravan:car,wallet:432};const spot=seen=>({...body,parkingContext:context,room:'street',vehicle:true,driving:true,seen,serverNow:seen,style:fleet[car.model][4],worldMs:100});
 const first=registeredParkingMotion(car,me,null,spot(100),map),motion=registeredParkingMotion(car,me,first,spot(450),map),check=(ok,m)=>{if(!ok)throw Error(m)},bay=legalRegisteredPark(map,car,body);assert.equal(bay.kind,'marked-street');
 return {me,scope,car,park:()=>vehicleParkingAction({now:100,people:{owner:me},firms:{}},'owner',me,{op:'park',request:'receipt-'+id,plate:car.plate,purchased:1},{...spot(450),registeredMotion:motion},[],check,map),calls:0,reads:0};
}
function project(q){const {vehicleInstanceId,...car}=q.car,parking=car.vehicleParking,{pickup,lastPickupProof,footHead,arrivalUsed,...rest}=parking;const publicCar={...car,vehicleParking:{...rest,...(footHead?{footHead:{position:footHead.position.slice(),seq:footHead.seq}}:{})}};return{visualReturnScope:q.scope,life:{generation:q.me.generation},me:{cid:q.me.cid,generation:q.me.generation,caravan:publicCar,wallet:q.me.wallet}}}
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
function fragments(s){
 const mid=extract(s,' const normalExit=',' if(on&&world63OwnerPlay&&wet)');
 const tail=extract(s,'  if(!on){\n    if(wetExit)','  saveBook();destinations();');
 const signature=extract(s,'function setCar(on,direction=0,revoked=false,confirmed=false', '\n const wet=currentWetVehicle();');
 const save=extract(s,s.includes('function sameRegisteredParkOwner(')?'// The ordinary parking owner already returns its real side-door foot head.':'async function saveRegisteredParking(){','function projectRegisteredParking(record){');
 const remember=extract(s,'function rememberStreetView(force=false){','function metroWalkReady(');
 const pose=extract(s,'function currentPose(){','function railArrivalPoseAt(');
 const guard=s.split('\n').find(l=>/^\s*if\(registeredParkingPending/.test(l)&&l.includes('throttle=0;return'));
 assert.ok(guard,'actual ordinary motion guard missing');return {save,setcar:signature+'\nconst wetExit=null;\n'+mid+'\nif(!on&&car){parked={x,y,heading};drivingRegistered=null}\n'+tail+'\ncar=on;if(!on){registeredParkingReady=null;registeredPickupPermit=null;void online.refresh();}}',remember,pose,guard};
}
const fixtures={old:fragments(old),next:fragments(next)};
const browserCode="\n(async()=>{\n const params=new URLSearchParams(location.search),id=params.get('id'),variant=params.get('variant'),fault=params.get('fault'),cold=params.get('cold')==='1';\n const get=async (p,method='GET')=>await(await fetch(p,{method})).json(),parts=await get('/fixture?variant='+variant);\n const [grid,rg,roam,ground,geometry,flt,vehicle,visual]=await Promise.all(['city2d-grid','city2d-region','city2d-roam','city2d-drive-ground','city2d-geometry','city2d-fleet','city2d-vehicles','city2d-visual-return'].map(f=>import('/site/'+f+'.js')));\n const {coreX,coreY}=grid,{fleet:cars}=flt,{models}=vehicle,{originPose,visualReturnMemory}=visual,{pickupDoorPoint,clearDriveHull}=ground;\n const world=roam.expand(rg.region(rg.simulate(0)),0,()=>{}),state=await get('/api/state?id='+id);\n let data=state.owner;const scope=data.visualReturnScope,key='isolated-car';\n const factory=new Function('i','parts','return (function(){'+\n 'const {scope,key,world,coreX,coreY,cars,models,pickupDoorPoint,clearDriveHull,originPose,visualReturnMemory,initial,fault,cold,get,id}=i;'+\n 'let data=initial, x=initial.me.caravan.vehicleParking.pose.x,y=initial.me.caravan.vehicleParking.pose.y,heading=0,bodyYaw=0,car=!cold,throttle=0,parked=null,registeredParkingReady=key,drivingRegistered=key,registeredParkingPending=false,registeredParkReceipt=null,registeredPickupPermit=null,autoTrip=null,waypoint=null,visualScope=scope,lastSafeStreet=null,visualChanged=true;'+\n 'const mapEntryPainted=true,world63OwnerPlay=true,coastService=false,ruralInterior=null,room=null,indoor=()=>false,inCustody=()=>false,motionModalActive=()=>false,coastSea=()=>false,walkable=(u,v)=>!i.blocker(\"street\",u,v,world,true),clearInput=()=>{},stop=()=>{},setWaypoint=v=>{waypoint=v},cancelAutoTrip=()=>{autoTrip=null},tell=m=>{lastMessage=m},currentWetVehicle=()=>null;let lastMessage=\"\";'+\n 'const visualReturn=visualReturnMemory({storage:()=>localStorage,walkable});const parkingTitle=()=>car?data.me.caravan:null;const online={refresh:async()=>true};const pickupGuard=()=>({halfWidth:models[cars[data.me.caravan.model][4]][1],walkable,clear:(x,y,h)=>clearDriveHull(world,models[cars[data.me.caravan.model][4]],x,y,h)});'+\n 'const society={visualReturnScope:()=>scope,tradeSnapshot:()=>data,compete:async()=>{const result=await get(\"/api/park?id=\"+id+\"&fault=\"+fault,\"POST\");if(result.me&&result.visualReturnScope===scope&&result.me.cid===data.me.cid&&result.me.caravan.plate===data.me.caravan.plate)data=result;return result},refreshResidents:async()=>{const v=await get(\"/api/read?id=\"+id);data=v;return v}};'+\n parts.save+'\\n'+parts.setcar+'\\n'+parts.remember+'\\n'+parts.pose+'\\n'+\n 'function tryDrive(){'+parts.guard+';x+=15;}'+\n 'visualReturn.observe(scope);if(cold){const saved=visualReturn.pose();if(saved){[x,y]=[saved.x,saved.y];car=false}}'+\n 'return {park:()=>saveRegisteredParking(),tryDrive,walk:()=>{if(car||!walkable(x+3,y))throw Error(\"not ordinary legal foot\");x+=3;rememberStreetView(true)},owner:()=>get(\"/api/state?id=\"+id),snapshot:()=>({point:[x,y],car,pending:registeredParkingPending,receipt:!!registeredParkReceipt,local:visualReturn.pose()?[visualReturn.pose().x,visualReturn.pose().y]:null,parked,lastMessage})}})()');\n i:\n window.game=factory({scope,key,world,coreX,coreY,cars,models,pickupDoorPoint,clearDriveHull,originPose,visualReturnMemory,initial:data,fault,cold,get,id,blocker:geometry.blocker},parts);\n document.getElementById('park').onclick=()=>void game.park();document.getElementById('walk').onclick=()=>game.walk();\n})().catch(e=>{console.error(e);window.fail=String(e.stack||e)});\n";
const app=id=>roles.get(id)??(roles.set(id,makeOwner(id)),roles.get(id));
const server=createServer(async(req,res)=>{
 const p=new URL(req.url,'http://localhost'),id=p.searchParams.get('id')||'none';
 function json(o){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(o))}
 if(p.pathname==='/api/state'){const q=app(id);return json({owner:project(q),calls:q.calls,reads:q.reads})}
 if(p.pathname==='/api/read'){const q=app(id);q.reads++;return json(project(q))}
 if(p.pathname==='/api/park'&&req.method==='POST'){
  const q=app(id);q.calls++;const fault=p.searchParams.get('fault');
  if(fault==='reject')return json({error:'请停入标线车位'});
  q.park();const packet=project(q);
  if(fault==='lost')return json({error:'操作结果未确认'});
  if(fault==='wrong-role')packet.me.cid='foreign-life';
  if(fault==='wrong-title')packet.me.caravan.plate='喜·999999';
  if(fault==='missing-foot')delete packet.me.caravan.vehicleParking.footHead;
  if(fault==='stale-foot')packet.me.caravan.vehicleParking.footHead.seq=1;
  if(fault==='wrong-revision')packet.me.caravan.vehicleParking.revision++;
  if(fault==='bad-foot')packet.me.caravan.vehicleParking.footHead.position=[body.x+10000,body.y];
  if(fault==='wrong-scope')packet.visualReturnScope='c'.repeat(64);
  return json(packet);
 }
 if(p.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><html data-nation="63"><meta charset=utf-8><button id=park>停车下车</button><button id=walk>步行</button><script type=module>'+browserCode+'</script>');return}
 if(p.pathname==='/fixture'){return json(fixtures[p.searchParams.get('variant')])}
 if(p.pathname.startsWith('/site/')){try{return res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(readFileSync(join(base,p.pathname)))}catch{return res.writeHead(404).end()}}
 res.writeHead(404).end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.XILE_CHROMIUM_PATH||undefined,timeout:20000,args:['--no-sandbox','--disable-dev-shm-usage']}),url='http://127.0.0.1:'+server.address().port;
try{
 const fixtures=[];
 for(const mode of ['old','next']){const frame=new Function('car','registeredParkingPending','registeredParkReceipt','drivingRegistered','society','let throttle=100;'+fixtures_unused(mode)+';return throttle;');assert.equal(frame(true,false,null,undefined,{visualReturnScope:()=>scope}),100,'unrelated ordinary car with no receipt must not block');}
 function fixtures_unused(mode){return (mode==='old'?fragments(old):fragments(next)).guard}
 async function boot(id,variant,fault='ok',cold=false,ctx=null){const context=ctx??await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();page.on('pageerror',e=>console.log('PAGE ERROR',e.message));page.on('console',m=>{if(m.type()==='error')console.log('BROWSER ERROR',m.text())});page.on('response',r=>{if(r.status()>=400)console.log('HTTP ERROR',r.status(),r.url())});console.log('boot',id);await page.goto(url+'/?id='+id+'&variant='+variant+'&fault='+fault+'&cold='+Number(cold));await page.waitForFunction(()=>window.game||window.fail,null,{timeout:15000});const fail=await page.evaluate(()=>window.fail);assert.ok(!fail,fail);return{page,context}}
 async function click(p){await p.getByRole('button',{name:'停车下车'}).click();await p.waitForFunction(()=>!window.game.snapshot().pending);return p.evaluate(()=>window.game.snapshot())}
 async function state(p){return p.evaluate(()=>window.game.owner())}
 const red=await boot('red','old');const wrong=await click(red.page);assert.equal(wrong.car,false);assert.deepEqual(wrong.point,[body.x,body.y-35]);assert.deepEqual((await state(red.page)).owner.me.caravan.vehicleParking.footHead.position,[body.x,body.y+35]);fixtures.push({case:'old real opposite road side',point:wrong.point,expected:[body.x,body.y+35]});await red.context.close();
 const green=await boot('green','next');const parked=await click(green.page);assert.equal(parked.car,false);assert.deepEqual(parked.point,[body.x,body.y+35]);assert.deepEqual(parked.local,parked.point);assert.deepEqual(parked.parked,{x:body.x,y:body.y,heading:body.angle});let owner=await state(green.page);assert.equal(owner.calls,1);assert.equal(owner.owner.me.wallet,432);assert.deepEqual(owner.owner.me.caravan.vehicleParking.pose,body);
 await green.page.getByRole('button',{name:'步行'}).click();await green.page.getByRole('button',{name:'步行'}).click();const walked=await green.page.evaluate(()=>window.game.snapshot());assert.deepEqual(walked.point,[body.x+6,body.y+35]);assert.deepEqual(walked.local,walked.point);await green.page.close();
 const cold=await boot('green','next','ok',true,green.context);const reopened=await cold.page.evaluate(()=>window.game.snapshot());assert.deepEqual(reopened.point,walked.point);assert.equal(reopened.car,false);owner=await state(cold.page);assert.equal(owner.calls,1);assert.equal(owner.owner.me.wallet,432);assert.deepEqual(owner.owner.me.caravan.vehicleParking.pose,body);fixtures.push({case:'verified park foot, two walks, cold reopen',point:parked.point,walked:walked.point,reopened:reopened.point,parkCalls:owner.calls,wallet:owner.owner.me.wallet});await cold.context.close();
 for(const fault of ['lost','wrong-role','wrong-title','missing-foot','stale-foot','wrong-revision','bad-foot','wrong-scope']){
  const f=await boot(fault,'next',fault);const hold=await click(f.page);assert.equal(hold.car,true,fault);assert.deepEqual(hold.point,[body.x,body.y],fault);assert.equal(hold.receipt,true,fault);
  await f.page.evaluate(()=>window.game.tryDrive());const still=await f.page.evaluate(()=>window.game.snapshot());assert.deepEqual(still.point,[body.x,body.y],fault);
  const recovered=await click(f.page);assert.equal(recovered.car,false,fault);assert.deepEqual(recovered.point,[body.x,body.y+35],fault);
  const q=await state(f.page);assert.equal(q.calls,1,fault);assert.equal(q.reads,1,fault);assert.equal(q.owner.me.wallet,432);fixtures.push({case:fault+' guarded then original receipt read',hold:hold.point,restored:recovered.point,parkCalls:q.calls,ownerReads:q.reads});await f.context.close();
 }
 const rejected=await boot('reject','next','reject');const rj=await click(rejected.page);assert.equal(rj.car,true);assert.equal(rj.receipt,false);assert.deepEqual(rj.point,[body.x,body.y]);assert.equal((await state(rejected.page)).owner.me.caravan.vehicleParking.status,'driving');fixtures.push({case:'explicit refused parking retains original driving pose',point:rj.point});await rejected.context.close();
 console.log(JSON.stringify(fixtures,null,2));
}finally{await browser.close();server.close()}

