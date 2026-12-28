import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {address}=await import('../site/city2d-jobs.js');
const {nearestSeat}=await import('../site/city2d-nation.js');
const {cityNames}=await import('../site/city2d-cities.js');
const {byDoor,builds,developmentEntrance,develop,settleSites}=await import('../site/city2d-development.js');
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {blocker,streetStops}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {civicDestination}=await import('../site/city2d-destination-search.js');
const {workplaceDoorApproach}=await import('../development/society/world63-workplace-door.mjs');
const {newBlankPlayer}=await import('../development/society/player-shape.mjs');
const {create,view}=await import('../development/society/model.mjs');
const client=readFileSync(process.env.LOCAL_CLINIC_CLIENT||new URL('../site/city2d.js',import.meta.url),'utf8');
function cut(start,end){
 const i=client.indexOf(start),j=client.indexOf(end,i);
 assert.ok(i>=0&&j>i,start);assert.equal(client.lastIndexOf(start),i);return client.slice(i,j)
}
const guide=cut('function appendClinicGuide(','function openDestinationFinder(');
const deps=cut('function communityDirectory(','function communityContinuity(');
const script=deps+'\n'+guide+'\nappendClinicGuide(saved,finderWorldPoint(),inside)';
const world=region(simulate(0));world.at(coreX,coreY).stops={...streetStops};expand(world,0,()=>{});
const walkable=(x,y)=>!blocker('street',x,y,world,true),state=create(1700000000000);
state.people.reader=newBlankPlayer();
const receipt='d'.repeat(64),overview={...view(state,'reader'),worldVersion:7,readOnly:true,preview:false,paused:false,trafficClock:{paused:false},visualReturnScope:receipt};
const center=city=>{const q=address(city,4);return world.at(q.i*width,originY(q.j)).stops[q.id].slice(0,2)};
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.isConnected=true}
 append(...items){this.children.push(...items)}
 replaceChildren(){this.children=[]}
}
function render({city=0,inside=false,data=overview,point=center(city),before=()=>{}}={}){
 const history=[],finder={open:true},saved={before(x){this.panel=x}};
 const host={travelEpoch:0,world,cityNames,nearestSeat,address,width,originY,civicDestination,blocker,byDoor,builds,
  pedestrianRoadPlace,walkable,workplaceDoorApproach,world63OwnerPlay:true,national:true,mapEntryPainted:true,
  document:{hidden:false,createElement:t=>new Element(t)},saved,inside,point,development:data.development??{},
  $:id=>id==='travel'?finder:null,finderWorldPoint:()=>host.point,
  blockIndoorFinderRoute:()=>host.inside,openDestinationFinder:q=>history.push(q),
  button:(label,onclick)=>Object.assign(new Element('button'),{textContent:label,onclick}),
  society:{sessionRejected:()=>false,live:()=>true,visualReturnPending:()=>false,sceneClockReady:()=>true,
   enterpriseDeliveryClock:()=>({accepted:true}),tradeSnapshot:()=>data,visualReturnScope:()=>receipt}};
 before(host);runInNewContext(script,host);
 const panel=saved.panel;
 let opening;if(panel){panel.open=true;opening=panel.ontoggle()}
 const list=()=>panel?.children[1].children??[],buttons=()=>list().filter(q=>q.tag==='button');
 return {host,history,panel,list,buttons,opening}
}
test('public Finder uses 63 distinct, walkable hospital doors and no commands',()=>{
 assert.equal(client.split('appendClinicGuide(saved,worldPoint,lookupOnly);').length,2);
 assert.doesNotMatch(guide,/fetch\(|sync\(|setTimeout|setInterval|localStorage|innerHTML|\.account|\.cid|\.command|\.attempt|\.pay\(/);
 const before=JSON.stringify(overview),points=new Set();
 for(let city=0;city<63;city++){
  const {history,panel,buttons,list}=render({city});
  assert.equal(panel.dataset.clinicGuide,String(city));assert.equal(buttons().length,1);
  const id=address(city,4).id,b=buttons()[0];assert.equal(b.dataset.clinicDoor,id);assert.equal(history.length,0);
  assert.ok(list().some(x=>x.textContent.includes('不会挂号或扣费')));
  b.onclick();assert.equal(history.length,1);
  const q=history[0].resolve();assert.equal(q.id,id);assert.equal(q.city,city);assert.ok(!q.approximate);
  assert.ok(walkable(...q.point));assert.deepEqual(q.point,center(city));points.add(q.point.join(','))
 }
 assert.equal(points.size,63);assert.ok(JSON.stringify(overview)===before)
});
test('indoor lookup cannot start travel or charge and paused, stale or unknown reads fail closed',()=>{
 const inside=render({inside:true});assert.equal(inside.buttons().length,0);assert.ok(inside.list().some(x=>x.textContent.includes('室内仅查看')));
 for(const override of [{readOnly:false},{worldVersion:0},{preview:true},{visualReturnScope:'untrusted'},{paused:true},{trafficClock:null},{firms:[]},{me:null}]){
  assert.equal(render({data:{...overview,...override}}).panel,undefined)
 }
 for(const change of [h=>h.society.sessionRejected=()=>true,h=>h.society.live=()=>false,h=>h.society.sceneClockReady=()=>false,
   h=>h.document.hidden=true,h=>h.society.visualReturnPending=()=>true,h=>h.society.visualReturnScope=()=>null,
   h=>h.society.enterpriseDeliveryClock=()=>({accepted:false})]){
  assert.equal(render({before:change}).panel,undefined);
  const built=render();change(built.host);built.buttons()[0].onclick();assert.equal(built.history.length,0)
 }
 const fresh=render();fresh.buttons()[0].onclick();fresh.host.point=center(3);assert.equal(fresh.history[0].resolve(),undefined)
});
test('a clinic needs an actually completed mapped development and a fresh accessible door; adjacent construction is not a referral',()=>{
 const city=5,id='road-1041035586',model={now:Date.UTC(2026,11,24,21,30),firms:[{city,sector:9,open:true,stock:3,cash:0,name:'fixture'}]};
 const data={...overview,development:{}},opts={city,data};
 assert.equal(render(opts).buttons().length,1);
 const build=(id,kind)=>{develop(model,{id,kind},developmentEntrance(id),assert.ok);data.development=model.development;world.syncSites(data.development)};
 const finish=ms=>{model.now+=ms;assert.ok(settleSites(model,model.now));world.syncSites(data.development)};
 build(id,2);assert.equal(render(opts).buttons().length,1);finish(1800000);
 build('road-1041035587',-1);finish(600000);build('road-1041035587',3);finish(1800000);
 const door=workplaceDoorApproach(world,id);assert.ok(door);
 const panel=render({...opts,point:door.point}),items=panel.buttons();
 assert.deepEqual(items.map(b=>b.dataset.clinicDoor),['district-5-4',id]);
 items[0].onclick();items[1].onclick();
 assert.deepEqual(panel.history[0].resolve().point,center(city));
 assert.deepEqual(panel.history[1].resolve().point,door.point);
 assert.equal(render({city:0,data}).buttons().length,1);
 model.development[id].phase='building';assert.equal(panel.history[1].resolve(),undefined);assert.equal(render(opts).buttons().length,1)
});

const asPulse=({readOnly,worldVersion,visualReturnScope,...other})=>other;
function afterPulse({refresh,initial=asPulse(overview),inside=false}={}){
 let active=initial,reads=0;
 const rendered=render({inside,before:h=>{
  h.society.tradeSnapshot=()=>active;
  h.society.refreshResidents=async(...args)=>{
   assert.deepEqual(args,[]);reads++;
   const next=await refresh?.(reads);
   if(next&&!next.error)active=next;
   return next
  }
 }});
 return {...rendered,set:d=>active=d,reads:()=>reads}
}
const doors=q=>q.buttons().filter(x=>x.dataset.clinicDoor);
const retry=q=>q.buttons().find(x=>x.textContent==='刷新医院导诊');
test('a real on-shift pulse replaces the authorized snapshot; expanding the guide obtains exactly one existing owner GET',async t=>{
 const {sandbox,guest}=await import('../development/society/preview.mjs');
 const {world63OwnerEntry}=await import('../development/society/world63-owner-entry.mjs');
 const {writeState}=await import('../development/society/storage.mjs');
 const now=1700000000000,env=sandbox(),user=await guest(env.db,100),s=create(now);
 t.after(()=>env.db.close());
 assert.equal(env.db.prepare('PRAGMA database_list').get().file,'');
 s.people[user.id]={...newBlankPlayer(),firm:0,role:1,work:{done:false,offSite:false,last:now,elapsed:100}};
 s.firms[0].staff=[user.id];
 env.XILE_DB.batch([env.XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(now),...writeState(env.XILE_DB,s,7)]);
 const clock={worldMs:now,rate:1.5,paused:false,revision:3,offsetMinutes:480,protocol:'world63-dual-phase-v1',motionMs:0};
 Object.assign(env,{WORLD63_DUAL_PHASE:'cutover-v1',SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const origin='https://clinic-reader.invalid',url=origin+'/api/world/world63/society?crew=0,0',app=world63OwnerEntry({});
 const send=async(method='GET')=>{
  const res=await app.fetch(new Request(url,{method,headers:{origin,'content-type':'application/json','x-xile-map-mode':'national-63',cookie:'__Host-xile_session='+user.token},...(method==='POST'?{body:JSON.stringify({type:'pulse',request:'clinic-query-pulse-1'})}:{})}),env);
  assert.equal(res.status,200);return res.json()
 };
 const initial=await send(),pulse=await send('POST');
 assert.match(initial.visualReturnScope,/^[a-f0-9]{64}$/);
 assert.deepEqual([pulse.readOnly,pulse.worldVersion,pulse.visualReturnScope],[undefined,undefined,undefined]);
 const count=()=>env.db.prepare('SELECT total_changes() AS n').get().n;
 const before=count();let active=initial,requests=0;
 const renderLive=()=>render({data:initial,before:h=>{
  h.society.tradeSnapshot=()=>active;
  h.society.visualReturnScope=()=>initial.visualReturnScope;
  h.society.refreshResidents=async(...args)=>{assert.deepEqual(args,[]);requests++;return active=await send()}
 }});
 const q=renderLive();assert.equal(doors(q).length,1);assert.equal(requests,0);
 q.panel.open=false;await q.panel.ontoggle();
 active=pulse;q.panel.open=true;await q.panel.ontoggle();
 assert.equal(requests,1);assert.equal(doors(q).length,1);
 assert.equal(active.visualReturnScope,initial.visualReturnScope);assert.equal(active.readOnly,true);
 assert.ok(active.worldVersion>=initial.worldVersion);
 active=pulse;const fresh=renderLive();await fresh.opening;
 assert.equal(requests,2);assert.equal(doors(fresh).length,1);
 doors(fresh)[0].onclick();assert.equal(fresh.history.length,1);
 assert.equal(count(),before);assert.equal(active.account.deposit,100);
 t.diagnostic('ordinary GET, authorized pulse, two guide GETs, zero new SQLite changes from guide reads');
});
test('busy or unsuccessful reads expose only a retry button. Clicking an outdated entry cannot auto-navigate after refresh',async()=>{
 const q=afterPulse({refresh:i=>i>1?overview:undefined});
 await q.opening;
 assert.equal(q.reads(),1);assert.equal(doors(q).length,0);assert.ok(retry(q));
 await retry(q).onclick();assert.equal(q.reads(),2);assert.equal(doors(q).length,1);
 q.set(asPulse(overview));doors(q)[0].onclick();assert.equal(q.history.length,0);
 await retry(q).onclick();assert.equal(q.reads(),3);assert.equal(doors(q).length,1);assert.equal(q.history.length,0);
 const indoor=afterPulse({inside:true,refresh:()=>overview});await indoor.opening;
 assert.equal(indoor.reads(),1);assert.equal(doors(indoor).length,0);assert.ok(indoor.list().some(x=>x.textContent.includes('室内仅查看')));
 const offline=afterPulse({refresh:()=>{throw Error('offline')}});await offline.opening;
 assert.equal(doors(offline).length,0);assert.ok(retry(offline));
});
test('scope, city, generation, foreground and panel must survive the owner read, and late results cannot reopen the guide',async()=>{
 for(const change of [
  q=>q.host.society.visualReturnScope=()=> 'a'.repeat(64),q=>q.host.society.sessionRejected=()=>true,
  q=>q.host.society.visualReturnPending=()=>true,q=>q.host.society.live=()=>false,
  q=>q.host.society.enterpriseDeliveryClock=()=>({accepted:false}),q=>q.host.point=center(3),
  q=>q.host.document.hidden=true,q=>q.host.travelEpoch++,q=>q.panel.open=false,
  q=>q.panel.isConnected=false,q=>q.host.$('travel').open=false
 ]){
  const late=Promise.withResolvers(),q=afterPulse({refresh:()=>late.promise});
  assert.equal(q.reads(),1);assert.equal(doors(q).length,0);
  change(q);late.resolve(overview);await q.opening;
  assert.equal(doors(q).length,0);assert.equal(q.history.length,0)
 }
 const late=Promise.withResolvers(),q=afterPulse({refresh:()=>late.promise});
 q.panel.open=false;await q.panel.ontoggle();q.panel.open=true;await q.panel.ontoggle();
 assert.equal(q.reads(),1);late.resolve(overview);await q.opening;
 assert.equal(doors(q).length,0);assert.equal(q.history.length,0)
});
test('a command response never authorizes hospital information and a rejected or malformed GET cannot replace it',async()=>{
 for(const value of [{readOnly:false},{worldVersion:0},{preview:true},{paused:true},{trafficClock:null},{firms:[]},
  {visualReturnScope:'a'.repeat(64)},{me:null},{me:{...overview.me,deceased:true}},{me:{...overview.me,generation:2}}]){
  const q=afterPulse({refresh:()=>({...overview,...value})});await q.opening;
  assert.equal(doors(q).length,0);assert.equal(q.history.length,0)
 }
 for(const value of [{paused:true},{preview:true},{trafficClock:null},{visualReturnScope:'a'.repeat(64)},{me:null},{readOnly:false},{worldVersion:0}]){
  const q=afterPulse({initial:{...asPulse(overview),...value},refresh:()=>overview});await q.opening;
  assert.equal(q.reads(),0);assert.equal(q.panel,undefined)
 }
 const q=afterPulse({refresh:()=>asPulse(overview)});await q.opening;
 assert.equal(doors(q).length,0);assert.ok(retry(q));
});

// Drive the source synchronizer and owner gate together, with no network.
// Only the fixture may initiate one pre-existing shift pulse. The guide is GET-only.
const syncSource=readFileSync(process.env.LOCAL_CLINIC_SOCIETY||new URL('../site/city2d-society.js',import.meta.url),'utf8');
function section(a,b){
 const i=syncSource.indexOf(a),j=syncSource.indexOf(b,i);
 assert.ok(i>=0&&j>i,a);return syncSource.slice(i,j)
}
function inFlight({type='pulse',change,first=Promise.withResolvers(),next=overview,inside=false}={}){
 const calls=[],errors=[],empty=()=>{},defer=first;
 let start;
 const mock={
  world63OwnerPlay:true,world63ReadOnly:false,document:{hidden:false,body:{hasAttribute:()=>false},querySelector:()=>({})},
  pending:null,busy:false,commandQueue:[],dialog:{open:false},body:{querySelector:()=>null},
  ownerLease:{epoch:()=>0,observe:empty,identity:empty,suspend:empty},volunteerPending:{sent:empty},
  ambientRoadClock:{observe:empty},sceneClock:{ready:()=>true,observe:()=>true},sceneWakeEpoch:0,trafficFocusEpoch:0,
  sceneAsleep:false,sceneWakePending:false,sessionRejected:false,visualReturnPending:false,visualReturnScope:receipt,
  syncAfterError:false,data:asPulse(overview),performance:{now:()=>10},crypto:{randomUUID:()=>'fixture-pulse'},
  overviewGrace:{clear:empty,flush:empty},updateIndustryControls:empty,flushPending:empty,readSceneOnWake:empty,
  city:0,localCity:()=>0,overviewCrew:()=>mock.city+',0',towns:Array(63),endpoint:'https://clinic.invalid/overview',
  fetch:async(url,options)=>{
   assert.equal(url,'https://clinic.invalid/overview?crew=0,0');
   const method=options.method||'GET';
   if(method==='POST')assert.deepEqual(JSON.parse(options.body),{type:'pulse',request:'fixture-pulse'});
   else assert.equal(options.body,undefined);
   calls.push(method);
   const packet=calls.length===1?await defer.promise:await next;
   return {ok:true,status:200,packet};
  },
  readSocietyResponse:async r=>r.packet,departureIssue:empty,occupationPacket:null,communications:false,showCommunications:empty,
  observePersonalScope:v=>mock.visualReturnScope=v,syncMap:empty,sceneCompaniesFromCrew:x=>x,
  districtSupplyNote:empty,strideClockAnchor:empty,endTimer:null,clearTimeout:empty,readPublicClock:empty,
  cab:{observe:empty,active:()=>false},incident:{observe:empty,error:e=>errors.push(e)},tabs:{children:[{},{},{},{},{}]},
  notice:{},status:{},renderWorldCalendar:empty,tab:0
 };
 const before=section(' const roleGeneration=result=>',' const overviewGrace=createWorld63OverviewGrace');
 const sync=section(' async function sync(command){',' function open(c,k,index,section=');
 const hasGate=syncSource.includes('exert,clinicReadGate,refreshResidents:()=>sync()');
 const api=runInNewContext('(()=>{'+before+sync+'return {sync,'+(hasGate?'clinicReadGate':'')+'}})()',mock);
 if(type!=='blocked')start=api.sync(type==='pulse'?{type}:undefined);
 else mock.busy=true;
 change?.(mock);
 const q=render({inside,before:h=>{
  if(api.clinicReadGate)h.society.clinicReadGate=api.clinicReadGate;
  h.society.tradeSnapshot=()=>mock.data;
  h.society.visualReturnScope=()=>mock.visualReturnScope;
  h.society.refreshResidents=(...args)=>{assert.equal(args.length,0);return api.sync()};
 }});
 const finish=async(value=type==='pulse'?asPulse(overview):overview)=>{
  defer.resolve(value);await start;await q.opening;return q
 };
 return Object.assign(q,{finish,calls,errors,mock,defer,start,api})
}
test('open during a foreground pulse waits for completion then uses one ordinary GET, no departure or automatic retry',async()=>{
 const q=inFlight();assert.deepEqual(q.calls,['POST']);assert.equal(doors(q).length,0);
 assert.match(q.list()[0].textContent,/正在等待城市生活同步/);
 await q.finish();
 assert.deepEqual(q.errors,[]);assert.deepEqual(q.calls,['POST','GET']);assert.equal(doors(q).length,1);
 assert.equal(q.history.length,0);
 const old=doors(q)[0];
 q.mock.data={...overview,worldVersion:8};
 old.onclick();assert.equal(q.history.length,0);assert.ok(retry(q));
 assert.deepEqual(q.calls,['POST','GET']);
});
test('an ordinary GET in progress is joined, never sent twice, and an indoor guide has no navigation',async()=>{
 for(const inside of [false,true]){
  const q=inFlight({type:'get',inside});assert.deepEqual(q.calls,['GET']);
  await q.finish();
  assert.deepEqual(q.errors,[]);assert.equal(q.history.length,0);assert.deepEqual(q.calls,['GET']);
  assert.equal(doors(q).length,inside?0:1);
  if(inside)assert.ok(q.list().some(el=>/室内仅查看/.test(el.textContent)))
 }
 const unverified=inFlight({type:'get'});await unverified.finish(asPulse(overview));
 assert.equal(doors(unverified).length,0);assert.deepEqual(unverified.calls,['GET']);
});
test('blocked command and ambiguous or queued work only show a manual retry',async()=>{
 for(const change of [()=>{},m=>m.pending={},m=>m.commandQueue.push({}),m=>m.syncAfterError=true]){
  const q=inFlight({type:'blocked',change});await q.opening;
  assert.equal(q.history.length,0);assert.equal(doors(q).length,0);assert.deepEqual(q.calls,[]);
  assert.ok(retry(q));assert.match(q.list()[0].textContent,/正在同步/);
  q.mock.busy=false;assert.deepEqual(q.calls,[]);
 }
});
test('a completed pulse cannot trigger a read after any invalidation or failed pulse',async()=>{
 for(const block of [
  q=>q.mock.trafficFocusEpoch++,q=>q.mock.sceneWakeEpoch++,q=>q.mock.sceneWakePending=true,q=>q.mock.pending={},
  q=>q.mock.commandQueue.push({}),q=>q.mock.city++,q=>q.mock.sessionRejected=true,q=>q.mock.visualReturnScope='a'.repeat(64),
  q=>q.host.document.hidden=true,q=>q.host.travelEpoch++,q=>q.host.point=center(3),q=>q.panel.open=false,
  q=>q.panel.isConnected=false,q=>q.host.$('travel').open=false
 ]){
  const q=inFlight();block(q);await q.finish();
  assert.equal(doors(q).length,0);assert.equal(q.history.length,0);assert.deepEqual(q.calls,['POST']);
 }
 const failed=inFlight();failed.defer.reject(Error('fixture failure'));await failed.start;await failed.opening;
 assert.equal(doors(failed).length,0);assert.equal(failed.history.length,0);assert.deepEqual(failed.calls,['POST']);
 assert.ok(retry(failed));assert.deepEqual(failed.errors,['fixture failure']);
 const late=inFlight();late.panel.open=false;await late.panel.ontoggle();late.panel.open=true;await late.panel.ontoggle();
 await late.finish();assert.deepEqual(late.calls,['POST']);assert.equal(doors(late).length,0)
});
test('a stale or mismatched GET after the pulse is suppressed and never repeated',async()=>{
 for(const change of [{worldVersion:0},{readOnly:false},{visualReturnScope:'a'.repeat(64)},{paused:true},{trafficClock:null},
  {me:{...overview.me,generation:5}},{me:{...overview.me,deceased:true}}]){
  const q=inFlight({next:{...overview,...change}});await q.finish();
  assert.deepEqual(q.calls,['POST','GET']);assert.equal(q.history.length,0);assert.equal(doors(q).length,0)
 }
});
test('explicit retry during an existing shift pulse is served once as long as the same foreground session survives',async()=>{
 const q=inFlight({type:'blocked'});await q.opening;
 const press=retry(q);assert.ok(press);
 q.mock.busy=false;
 const active=q.api.sync({type:'pulse'}),opening=press.onclick();
 assert.match(q.list()[0].textContent,/正在等待城市生活同步/);
 assert.deepEqual(q.calls,['POST']);assert.equal(doors(q).length,0);
 if(process.env.CLINIC_HOLD_MS)await new Promise(done=>setTimeout(done,Number(process.env.CLINIC_HOLD_MS)));
 assert.deepEqual(q.calls,['POST']);assert.equal(doors(q).length,0);
 q.defer.resolve(asPulse(overview));await active;await opening;
 assert.deepEqual(q.errors,[]);assert.deepEqual(q.calls,['POST','GET']);assert.equal(doors(q).length,1);
 assert.equal(q.history.length,0);assert.equal(q.mock.commandQueue.length,0);
});
test('an intermediate background hop invalidates even a later same-account GET on the same city',async()=>{
 const returned=Promise.withResolvers(),q=inFlight({next:returned.promise});
 q.defer.resolve(asPulse(overview));await q.start;
 await new Promise(done=>setImmediate(done));
 assert.deepEqual(q.calls,['POST','GET']);
 q.mock.trafficFocusEpoch+=2;
 returned.resolve(overview);await q.opening;
 assert.equal(q.history.length,0);assert.equal(doors(q).length,0);assert.ok(retry(q));
 assert.deepEqual(q.calls,['POST','GET']);
});
