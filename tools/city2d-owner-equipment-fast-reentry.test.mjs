import assert from 'node:assert/strict';
import test from 'node:test';
import {create} from '../development/society/model.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';
import {world63AuthEntry} from '../development/society/world63-auth-entry.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {world63CutoverRouter} from '../development/society/world63-cutover-router.mjs';
import {hash} from '../development/society/worker.mjs';
import {dualPhaseV1} from '../development/society/world-clock-contract.mjs';
import {createOwnerEquipmentForeground,createOwnerEquipmentLease} from '../site/city2d-owner-equipment-refresh.js';
import {superWalkPaces} from '../site/city2d-super-walk.js';
import {streetReentryStatus} from '../site/city2d-visual-return.js';

const api='/api/world/world63/society',gearApi=api+'?feed=owner-equipment',origin='https://gear-fixture.invalid';
const at=1760000000000,owner='fixture-owner',member='fixture-member',unborn='fixture-unborn';
const tokens={owner:'fixture-owner-before',renewed:'fixture-owner-new-session',member:'fixture-member-session',unborn:'fixture-unborn-session'};
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return {resolve,reject,promise}};

async function fixture({startEpoch=2}={}){
 const baseline=create(at);
 const initial={...newBlankPlayer(),cid:'fixture-owner-person'};delete initial.generation;
 const identities=new Map(await Promise.all(Object.entries(tokens).map(async([key,token])=>[
  await hash(token),key==='member'?member:key==='unborn'?unborn:owner
 ])));
 let player=initial, paused=false,version=6,clockRevision=3,ledgerReads=0,epoch=startEpoch;
 const calls=[],reads=[];
 const view=()=>JSON.stringify({...baseline,people:{...baseline.people,[owner]:player,[member]:{...newBlankPlayer(),generation:2}}});
 const single=fn=>({bind(...args){return {first:async()=>fn(...args),all:async()=>({results:fn(...args)})}}});
 const env={
  SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',XILE_OWNER_UID:owner,
  WORLD_CLOCK:{fetch:async()=>Response.json({worldMs:at,motionMs:5432,paused,rate:paused?0:1.5,protocol:dualPhaseV1,revision:clockRevision})},
  XILE_DB:{
   batch(){assert.fail('A read-only equipment renewal cannot write')},
   prepare(sql){
    assert.match(sql,/^\s*SELECT\b/);reads.push(sql);
    if(sql.includes('FROM sessions s JOIN users'))return single(digest=>{
     const who=identities.get(digest);return who?{user_id:who}:null
    });
    if(sql.includes('u.id AS uid, b.deposit, b.frozen, w.version'))return single(uid=>({
     uid,deposit:uid===owner?233:null,frozen:uid===owner?0:null, version,processed_ms:at,law_revision:0
    }));
    if(sql.includes('FROM society_world UNION ALL SELECT revision'))return {
     all:async()=>({results:[{version,body:view()}]})
    };
    if(sql.includes('SELECT delta,world_ms FROM society_receipts'))return single((uid,v)=>{
     assert.ok([owner,member].includes(uid));assert.equal(v,version);ledgerReads++;return []
    });
    if(sql.includes("command,world_ms FROM society_receipts"))return {first:async()=>({
     request_id:'national-initial-world.formal.v'+epoch,command:'initial-national-world',world_ms:at-1000
    })};
    assert.fail('Unexpected read-only query: '+sql);
   }
  }
 };
 const app=world63CutoverRouter(world63OwnerEntry({}));
 const request=(who,path)=>{
  assert.ok([api,gearApi].includes(path));calls.push([who,path]);
  const headers={'X-Xile-Map-Mode':'national-63'};
  if(tokens[who])headers.Cookie='__Host-xile_session='+tokens[who];
  return new Request(origin+path,{headers})
 };
 return {env,reads,calls,ledgerReads:()=>ledgerReads, request,
  get:(who='owner',path=gearApi)=>app.fetch(request(who,path),env),
  player(patch){player={...initial,...patch};version++},
  pause(on){paused=on;clockRevision++},
  selectRebuiltSnapshot(){epoch=2;version++;clockRevision++}
 };
}

function tab(values=new Map()){
 let now=100, concealed=false;
 const storage=()=>({getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)});
 const lease=createOwnerEquipmentLease({now:()=>now,hidden:()=>concealed,storage});
 return {
  lease,values,hidden:()=>concealed,hide(){concealed=true;lease.suspend()},show(){concealed=false;lease.suspend()},advance(ms){now+=ms},
  pace:(extra={})=>superWalkPaces(36,29,{authorized:lease.valid(),equipped:lease.equipped(),focused:!concealed,land:true,freeFoot:true,sprint:false,...extra})
 };
}
const full=async(s,who='owner')=>(await s.get(who,api)).json();
const observe=(t,s)=>t.lease.observe(s,t.lease.epoch());
function equipped(t,want){
 assert.equal(t.lease.equipped(),want);
 assert.deepEqual(t.pace(),{active:want,manual:want?3636:36,navigation:want?2929:29});
}

test('the actual official route returns only the authenticated same-life equipment receipt',async()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const s=await fixture(),mapResponse=await s.get('owner',api),mapRaw=await mapResponse.text(),map=JSON.parse(mapRaw);
 assert.equal(mapResponse.status,200);
 assert.deepEqual(map.ownerEquipment,['super-walk']);assert.equal(map.me.generation,undefined);
 assert.equal(s.ledgerReads(),1);
 const response=await s.get(),raw=await response.text(),reply=JSON.parse(raw);
 assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.equal(response.headers.get('Vary'),'Cookie');
 assert.deepEqual(reply,{paused:false,visualReturnScope:map.visualReturnScope,me:{generation:1},ownerEquipment:['super-walk']});
 assert.ok(raw.length<256&&mapRaw.length>raw.length*20);
 assert.equal(s.ledgerReads(),1,'renewal skips the full view ledger query');
 const preview=world63AuthEntry({},{api});
 assert.equal((await preview.fetch(s.request('owner',gearApi),s.env)).status,404,'does not change preview authorization');
});

test('resume uses the first private acknowledgment, never the stored intent as proof or an older network failure',async()=>{
 const s=await fixture(),before=await full(s),t=tab();assert.ok(observe(t,before));assert.ok(t.lease.set(true));
 equipped(t,true);
 t.hide();t.advance(60000);equipped(t,false);
 t.show();const oldRead=t.lease.beginRead(),flight=deferred();
 const controller=createOwnerEquipmentForeground({lease:t.lease,hidden:t.hidden,read:()=>flight.promise});
 const confirm=controller.wake();assert.equal(controller.wake(),confirm);equipped(t,false);
 flight.resolve(await s.get('renewed'));assert.equal(await confirm,true);equipped(t,true);
 assert.equal(t.lease.suspendFailedRead(oldRead),false,'an older error cannot knock a freshly confirmed same tab back to ordinary pace');
 assert.equal(t.pace({sprint:true}).manual,36);assert.equal(t.pace({land:false}).manual,36);
 assert.equal(t.lease.suspendFailedRead(t.lease.beginRead()),true,'a current unconfirmed authorization fault remains fail-closed');
 equipped(t,false);
 assert.equal(t.values.size,1,'transient failures did not erase the choice');
});

test('a reload is locked until authenticated admission; storage is intent, not renewal permission',async()=>{
 const s=await fixture(),before=await full(s),first=tab();
 assert.ok(observe(first,before));assert.ok(first.lease.set(true));
 const same=tab(first.values),separate=tab();
 assert.equal(streetReentryStatus({painted:false,clockReady:true,pending:true,scope:null}),'waiting');
 assert.equal(same.lease.intended(),false);equipped(same,false);
 const renewed=await full(s,'renewed');assert.equal(renewed.visualReturnScope,before.visualReturnScope);
 assert.ok(observe(same,renewed));
 assert.equal(streetReentryStatus({painted:false,clockReady:true,pending:false,scope:renewed.visualReturnScope}),'ready');
 equipped(same,true);
 assert.ok(observe(separate,renewed));equipped(separate,false);
});

test('logged out, ordinary, unenrolled, suspended, injured or paused cannot inherit old equipped intent',async()=>{
 for(const [why,change,who] of [
  ['logout',()=>{},'unknown'],['another member',()=>{},'member'],['unenrolled',s=>{s.env.XILE_OWNER_UID=unborn},'unborn'],
  ['operator revocation',s=>{s.env.XILE_OWNER_UID=member},'owner'],['changed life',s=>s.player({generation:2}),'owner'],
  ['suspended',s=>s.player({suspended:true}),'owner'],['injured',s=>s.player({incident:{stage:'injured'}}),'owner'],
  ['paused',s=>s.pause(true),'owner']
 ]){
  const s=await fixture(),t=tab();assert.ok(observe(t,await full(s)));assert.ok(t.lease.set(true));
  t.hide();t.show();change(s);
  const old=t.lease.beginRead();
  const controller=createOwnerEquipmentForeground({lease:t.lease,hidden:t.hidden,read:()=>s.get(who)});
  assert.equal(await controller.wake(),false,why);
  assert.equal(t.lease.intended(),false,why);assert.equal(t.values.size,0,why);equipped(t,false);
  const current=await s.get(who);
  if(why==='logout')assert.equal(current.status,401);
  else if(why==='changed life')assert.equal((await current.json()).me.generation,2);
  else assert.deepEqual(await current.json(),{ownerEquipment:[]},why);
  assert.equal(t.lease.suspendFailedRead(old),false,why);
 }
});

const drain=()=>new Promise(resolve=>setImmediate(resolve));
async function mountMap(t,localFetch){
 const vis=new EventTarget(),win=new EventTarget(),storage=new Map(),elements=new Map();
 class Element extends EventTarget{
  constructor(){super();this.children=[];this.open=false;this.hidden=true}
  append(node){this.children.push(node)}
  querySelector(name){if(name.startsWith('[')||name.startsWith('.'))return null;if(!this[name])this[name]=new Element();return this[name]}
  getContext(){return {}}
 }
 const element=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
 const doc={
  hidden:false,body:{hasAttribute:key=>key==='data-world63-owner-play'},
  querySelector:element,getElementById:element,createElement:()=>new Element(),
  addEventListener:(...args)=>vis.addEventListener(...args)
 };
 const bindings={window:win,document:doc,fetch:localFetch,setInterval:()=>0,sessionStorage:{
  getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)
 }};
 const original=Object.fromEntries(Object.keys(bindings).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 t.after(()=>{for(const [key,d] of Object.entries(original)){if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key]}});
 for(const [key,value] of Object.entries(bindings))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 const {connect}=await import('../site/city2d-society.js');
 const applied=deferred(),nothing=()=>{};
 const map=connect(nothing,nothing,applied.resolve,nothing,nothing,{observe:nothing,active:()=>false},nothing,()=>0,nothing);
 await applied.promise;
 assert.ok(map.ownerSuperWalkAllowed());assert.ok(map.setOwnerSuperWalkIntent(true));
 assert.ok(map.ownerSuperWalkEquipped());
 return {map,storage,
  visibility:hidden=>{doc.hidden=hidden;vis.dispatchEvent(new Event('visibilitychange'))},
  pagehide(){doc.hidden=true;win.dispatchEvent(new Event('pagehide'))},
  pageshow(persisted=true){
   doc.hidden=false;const event=new Event('pageshow');Object.defineProperty(event,'persisted',{value:persisted});win.dispatchEvent(event)
  }
 }
}
const ownerRenewalKind=(url,options)=>{
 assert.ok(!options.method||options.method==='GET','map resume did not write anything');
 assert.ok(url.startsWith('/api/world/society'),'source path is remapped by the official build');
 if(options.cache!=='no-store')return 'map';
 assert.equal(options.credentials,'same-origin');
 assert.equal(options.headers['X-Xile-Map-Mode'],'national-63');assert.ok(options.signal);
 const search=new URL(url,origin).search;
 if(search==='?feed=owner-equipment')return 'short';
 assert.equal(search,'');return 'full';
};

test('the map connector starts the fast GET on visibility and keeps its new proof during older failed sharing',async t=>{
 const s=await fixture(),carriedFetch=deferred(),serial=deferred(),otherResponse=await s.get('member');
 let regular='ready',equippedRequests=0;
 const {map,storage,visibility}=await mountMap(t,(url,options)=>{
  const request=ownerRenewalKind(url,options);
  assert.notEqual(request,'full','no fallback after a fresh receipt or ordinary account rejection');
  if(request==='short')return ++equippedRequests===1?carriedFetch.promise:Promise.resolve(otherResponse);
  return regular==='ready'?s.get('owner',api):serial.promise;
 });
 visibility(true);assert.equal(map.ownerSuperWalkEquipped(),false);
 visibility(false);assert.equal(equippedRequests,1);assert.equal(map.ownerSuperWalkEquipped(),false);
 regular='pending';
 const older=map.refreshResidents();
 carriedFetch.resolve(await s.get('renewed'));
 await drain();assert.ok(map.ownerSuperWalkEquipped());
 serial.reject(Error('temporary connection failure'));await older;
 assert.ok(map.ownerSuperWalkEquipped(),'a stale network error from the social view did not make the avatar slow again');

 visibility(true);visibility(false);
 await drain();
 assert.equal(equippedRequests,2);assert.equal(map.ownerSuperWalkIntended(),false);
 assert.equal(map.ownerSuperWalkEquipped(),false);assert.equal(storage.size,0);
});

for(const order of ['pageshow only','pageshow first','visibility first']){
 test('BFCache '+order+' recovers with one formal fallback and no speed while waiting',async t=>{
  const s=await fixture(),slow=deferred(),returned=await s.get('renewed',api),reads=[];
  const {map,pagehide,pageshow,visibility}=await mountMap(t,(url,options)=>{
   const part=ownerRenewalKind(url,options);
   if(part==='map')return s.get('owner',api);
   reads.push(part);
   return part==='short'?Promise.resolve(new Response(null,{status:503})):slow.promise;
  });
  pagehide();assert.equal(map.ownerSuperWalkEquipped(),false);
  if(order==='pageshow only'){pageshow(false);assert.deepEqual(reads,[]);pageshow()}
  if(order==='pageshow first'){pageshow();visibility(false)}
  if(order==='visibility first'){visibility(false);pageshow()}
  await drain();
  assert.deepEqual(reads,['short','full']);assert.equal(map.ownerSuperWalkEquipped(),false);
  if(order!=='pageshow only'){pageshow();visibility(false);await drain();assert.deepEqual(reads,['short','full'])}
  slow.resolve(returned);await drain();assert.ok(map.ownerSuperWalkEquipped());
  assert.deepEqual(reads,['short','full']);
 });
}

test('BFCache discarded identity ignores a delayed fallback and cannot trigger a second full read',async t=>{
 const s=await fixture(),old=deferred(),ownerSnapshot=await s.get('owner',api),outsider=await s.get('member'),reads=[];
 let fast=0;
 const {map,storage,pagehide,pageshow,visibility}=await mountMap(t,(url,options)=>{
  const part=ownerRenewalKind(url,options);
  if(part==='map')return s.get('owner',api);
  reads.push(part);
  return part==='short'?Promise.resolve(++fast===1?new Response(null,{status:503}):outsider):old.promise;
 });
 pagehide();pageshow();await drain();
 assert.deepEqual(reads,['short','full']);assert.equal(map.ownerSuperWalkEquipped(),false);
 pagehide();pageshow();visibility(false);await drain();assert.deepEqual(reads,['short','full','short']);
 assert.equal(map.ownerSuperWalkIntended(),false);assert.equal(storage.size,0);
 old.resolve(ownerSnapshot);await drain();
 assert.equal(map.ownerSuperWalkIntended(),false);assert.equal(map.ownerSuperWalkEquipped(),false);
 assert.deepEqual(reads,['short','full','short']);
});

test('BFCache renewal never falls back on explicit denial or rate limit',async()=>{
 const s=await fixture(),data=await full(s);
 for(const status of [401,403,429]){
  const t=tab();assert.ok(observe(t,data));assert.ok(t.lease.set(true));t.hide();t.show();
  const controller=createOwnerEquipmentForeground({lease:t.lease,hidden:t.hidden,
   read:()=>new Response(null,{status}),readFallback:()=>assert.fail('no fallback after '+status)
  });
  assert.equal(await controller.wake(),false);equipped(t,false);
  assert.equal(t.lease.intended(),status===429);
 }
});

test('same-tab rebuilt world cannot adopt gear from the prior world even with the same clock origin and role life',async()=>{
 const s=await fixture({startEpoch:1}),before=await full(s),t=tab();
 assert.ok(observe(t,before));assert.ok(t.lease.set(true));
 t.hide();t.show();equipped(t,false);
 const holdPrevious=deferred(),previousController=createOwnerEquipmentForeground({
  lease:t.lease,hidden:t.hidden,read:()=>holdPrevious.promise
 });
 const previous=previousController.wake();
 const previouslySigned=await s.get();
 s.selectRebuiltSnapshot();
 const newWorld=await full(s,'renewed');
 assert.equal(newWorld.now,before.now,'v1 and v2 deliberately use the same game timestamp');
 assert.equal(newWorld.me.generation,before.me.generation);
 assert.notEqual(newWorld.visualReturnScope,before.visualReturnScope);
 assert.equal((await (await s.get('renewed')).json()).visualReturnScope,newWorld.visualReturnScope);
 assert.ok(observe(t,newWorld),'new world has a distinct fresh authorization');
 assert.equal(t.lease.intended(),false);assert.equal(t.values.size,0);equipped(t,false);
 holdPrevious.resolve(previouslySigned);assert.equal(await previous,false);
 assert.equal(t.lease.scope(),newWorld.visualReturnScope);equipped(t,false);
});

test('equipment 304 without a fresh body cannot renew; ordinary and new-account responses remain private',async()=>{
 const s=await fixture(),before=await full(s),t=tab();assert.ok(observe(t,before));assert.ok(t.lease.set(true));
 const ordinaryView=await full(s,'member');assert.equal(ordinaryView.ownerEquipment,undefined);
 assert.notEqual(ordinaryView.visualReturnScope,before.visualReturnScope);
 for(const [who,status] of [['member',200],['unborn',200],['unknown',401]]){
  const response=await s.get(who);
  assert.equal(response.status,status);
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
  assert.equal(response.headers.get('Vary'),'Cookie');
  const body=await response.json();
  assert.equal(body.visualReturnScope,undefined);assert.equal(body.me,undefined);
  if(status===200)assert.deepEqual(body,{ownerEquipment:[]});else assert.equal(body.ownerEquipment,undefined);
 }
 t.hide();t.show();
 const noBody=new Response(null,{status:304,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
 const controller=createOwnerEquipmentForeground({lease:t.lease,hidden:t.hidden,read:()=>noBody});
 assert.equal(await controller.wake(),false);equipped(t,false);
 assert.equal(t.lease.intended(),true,'the stored choice is not confirmation');
 const liveRead=createOwnerEquipmentForeground({lease:t.lease,hidden:t.hidden,read:()=>s.get('renewed')});
 assert.equal(await liveRead.wake(),true);equipped(t,true);
});
