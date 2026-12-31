import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSocietyOverviewDeadline,createSocietyAutomaticRefreshTick,readSocietyResponse,societyOverviewRoleKey,societyOverviewReadTimeoutMs} from '../../site/city2d-society.js';
import {createOverviewScopeGuard,overviewScopeReadState} from '../../site/city2d-rebuild-scope-read.js';
const source=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const old=process.env.XILE_SOCIETY_OVERVIEW_OLD?readFileSync(process.env.XILE_SOCIETY_OVERVIEW_OLD,'utf8'):null;
const A='a'.repeat(64),B='b'.repeat(64),shop={type:'shop',firm:6,price:18};
const snapshot=(scope=A,cid='fixture-A',generation=1,worldVersion=1)=>({visualReturnScope:scope,me:{cid,generation,history:[],work:null,assignment:null,tram:null,incident:null,suspended:false},preview:false,paused:false,worldVersion,now:0,trafficClock:{worldMs:0,paused:false,rate:50},firms:[],projects:[],districts:[],weather:[],development:{},cases:[],communications:false});
const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const settle=async()=>{for(let i=0;i<120;i++)await Promise.resolve()};
function fixture(src=source,initial=snapshot(),owner=true,qa=false){
 let now=0,serial=0;const timers=new Map(),requests=[],accepted=[],errors=[],notices=[];
 const schedule=(fn,ms)=>{const id=++serial;timers.set(id,{at:now+ms,fn});return id},unschedule=id=>timers.delete(id);
 const fetch=(url,opts)=>{const head=defer(),body=defer(),r={url,opts,head,body,method:opts.method??'GET',openedAt:now};requests.push(r);return head.promise};
 const scopeGuard=createOverviewScopeGuard();if(initial)scopeGuard(200,true,initial.visualReturnScope,true);
 const body={querySelector:()=>null,contains:()=>false},dialog={open:false},status={},notice={},doc={hidden:false,body:{hasAttribute:n=>qa&&n==='data-world63-map-loading',dataset:{}},getElementById:n=>n==='nationalMapBinding'?{textContent:'{"mode":"approved"}'}:null,querySelector:()=>({textContent:''}),activeElement:null};
 const noop=()=>{},ctx={world63OwnerPlay:owner,world63ReadOnly:false,registeredVehicleReleaseReason:()=>false,data:initial,localReleaseBlocked:false,
  document:doc,location:{origin:qa?'https://qa5.xn--fjqs1p.shop':'https://xn--fjqs1p.shop'},dialog,body,status,notice,sessionRejected:false,mapScopeReadState:initial?'confirmed':'initial',busy:false,reading:false,overviewGrace:{clear:noop,flush:noop},
  ownerLease:{epoch:()=>1,observe:()=>true,identity:noop,suspend:noop,revoke:noop},sceneWakeEpoch:1,sceneAsleep:false,sceneWakePending:false,trafficFocusEpoch:1,visualReturnScope:initial?.visualReturnScope??null,visualReturnPending:false,
  startupOffline:false,startupWakeClosed:false,activeOverviewRead:null,overviewRecovery:false,overviewAuthRejected:false,updateIndustryControls:noop,city:0,tab:5,overviewCrew:()=> '0,0',localCity:()=>0,towns:['0','1','2','3'],endpoint:'/api/world/world63/society',performance:{now:()=>now},fetch,commandQueue:[],pending:null,syncAfterError:false,
  createSocietyOverviewDeadline:()=>createSocietyOverviewDeadline({schedule,unschedule}),societyOverviewRoleKey,readSocietyResponse,overviewScopeReadState,observeMapScopeRead:scopeGuard,
  readPublicClock:q=>q,roleGeneration:q=>q?.me?.generation??q?.life?.generation,clearCampusVocational:noop,workforceCapacityReadState:{clear:noop},departureIssue:code=>'HTTP '+code,
  ambientRoadClock:{observe:noop},sceneClock:{observe:()=>true,clear:noop,ready:()=>true},ownerEquipmentLastRead:0,ownerEquipSeen:false,officialNutritionAllowed:false,officialShelf:{state:'idle'},officialFarm:null,npcAgeOrigin:null,occupationPacket:null,
  strideSync:{reset:noop,pump:()=>false},effortDisplay:{reset:noop},effortShown:null,haltedEffort:null,journal:null,showCommunications:noop,window:{dispatchEvent:noop},resetPersonalView:noop,
  render:noop,renderWorldCalendar:noop,volunteerPending:{sent:noop},highwayBeginRequestId:()=>null,ordinaryCallDefiniteRejection:()=>false,highwayCommandDefiniteRejection:()=>false,
  sceneCompaniesFromCrew:()=>[],syncMap:()=>accepted.push(ctx.data?.worldVersion),last:0,lastVerifiedOverview:null,bakeryReadRecord:null,districtSupplyNote:()=>null,enterpriseClockAccepted:false,strideClockAnchor:()=>null,effortClock:null,endTimer:null,
  clearTimeout:unschedule,setTimeout:schedule,cab:{observe:noop,active:()=>false,error:noop},incident:{observe:noop,error:q=>errors.push(q)},tabs:{children:Array.from({length:12},()=>({}))},clearListing:noop,drafting:null,draftingScope:null,offer:null,
  pendingCommandWarning:'操作结果未确认，请先刷新记录核对，勿重复提交。',ownerEquipmentRead:{pump:noop},clinicFlight:null,
  readSceneOnWake:noop,flushPending:noop,rejectQueuedOverviewRoles:noop};
 const proxy=new Proxy(ctx,{has:(_o,key)=>key!==Symbol.unscopables,get:(o,key)=>key===Symbol.unscopables?undefined:key in o?o[key]:globalThis[key]});
 const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return src.slice(i,j).trim()};
 const compile=s=>new Function('ctx','with(ctx){return ('+s+')}')(proxy);
 ctx.societyCommandFailure=compile(cut('function societyCommandFailure(command,error,rejected=false){',src.includes('// Only ordinary read-only overview requests')?'// Only ordinary read-only overview requests':'// A malformed/redirected edge response'));
 if(src.includes('function qa5OverviewEnabled(')){
  ctx.qa5OverviewEnabled=compile(cut('function qa5OverviewEnabled(','function qa5OverviewFields('));
  ctx.qa5OverviewFields=compile(cut('function qa5OverviewFields(','function qa5OverviewEmit('));
  ctx.qa5OverviewEmit=compile(cut('function qa5OverviewEmit(','// Current city shop offers'));
 }
 ctx.sync=compile(cut(' async function sync(command){',' function open(c,k,index,section=1'));
 ctx.observePersonalScope=compile(cut(' function observePersonalScope(next){',' function renderOfficialShelf(){'));
 if(src.includes(' function rejectQueuedOverviewRoles('))ctx.rejectQueuedOverviewRoles=compile(cut(' function rejectQueuedOverviewRoles(',' function flushPending(){'));
 ctx.flushPending=compile(cut(' function flushPending(){',' sync();\n setInterval(createSocietyAutomaticRefreshTick'));
 const readWake=src.slice(src.indexOf(' const readSceneOnWake=')+' const readSceneOnWake='.length,src.indexOf(' document.addEventListener("visibilitychange"',src.indexOf(' const readSceneOnWake='))).trim().replace(/;$/,'');
 ctx.readSceneOnWake=compile(readWake);
 const armLine=src.split('\n').find(q=>q.startsWith(' const armSceneWake='));const arm=compile(armLine.slice(' const armSceneWake='.length).replace(/;$/,''));
 const tick=createSocietyAutomaticRefreshTick({readInputs:()=>({data:ctx.data,busy:ctx.busy,officialNational:owner,hidden:doc.hidden,dialogOpen:dialog.open,tab:ctx.tab,syncAfterError:ctx.syncAfterError,overviewAuthRejected:ctx.overviewAuthRejected,overviewRecovery:ctx.overviewRecovery}),sync:ctx.sync,clearSyncAfterError:()=>{ctx.syncAfterError=false}});
 async function advance(ms){const target=now+ms;for(;;){const next=[...timers].filter(([,v])=>v.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].fn();await settle()}now=target;await settle()}
 const head=(r,status=200)=>r.head.resolve({status,ok:status>=200&&status<300,headers:{get:()=> 'application/json'},json:()=>r.body.promise});
 const finish=(r,s,status=200)=>{head(r,status);r.body.resolve(s)};
 return {ctx,requests,accepted,errors,notices,advance,head,finish,tick,async hide(){doc.hidden=true;ctx.trafficFocusEpoch++;arm();await settle()},async show(){doc.hidden=false;ctx.trafficFocusEpoch++;ctx.sceneAsleep=false;ctx.readSceneOnWake();await settle()},sync:ctx.sync};
}
// A detached promise alone does not keep Node alive. We use the exact old
// function and simulated 6/30-second ticks to verify the real reported deadlock.
if(old)test('exact pre-change GET can keep its shared busy slot for 240 seconds and strand an already queued ordinary command',async()=>{
 const h=fixture(old);void h.sync();await settle();for(let i=0;i<40;i++){await h.advance(6000);h.tick();if((i+1)%5===0)void h.sync();await settle()}
 void h.sync(shop);assert.equal(h.requests.length,1);assert.equal(h.ctx.busy,true);assert.equal(h.ctx.commandQueue.length,1);assert.equal(h.requests[0].opts.signal,undefined);
});
test('a slow ordinary original read before the total deadline accepts its current body and releases busy without extra GET or abort',async()=>{
 const h=fixture(),read=h.sync();await settle();const r=h.requests[0];assert.ok(r.opts.signal);assert.equal(r.opts.headers['X-Xile-Map-Mode'],'national-63');
 await h.advance(65000);h.head(r);await settle();await h.advance(45000);r.body.resolve(snapshot(A,'fixture-A',1,2));await read;
 assert.equal(h.ctx.busy,false);assert.equal(h.ctx.mapScopeReadState,'confirmed');assert.equal(h.ctx.overviewRecovery,false);assert.equal(h.ctx.data.worldVersion,2);assert.equal(r.opts.signal.aborted,false);assert.deepEqual(h.accepted,[2]);assert.equal(h.requests.length,1);
});
test('header hang releases busy at 120 seconds, preserves exact pre-existing same-role queued POST and dispatches it once only after original GET confirms',async()=>{
 const h=fixture(),read=h.sync();await settle();const stale=h.requests[0],queued=h.sync(shop);assert.equal(h.ctx.commandQueue.length,1);
 await h.advance(societyOverviewReadTimeoutMs-1);assert.equal(h.ctx.busy,true);await h.advance(1);await read;assert.equal(h.ctx.busy,false);assert.equal(stale.opts.signal.aborted,true);assert.equal(h.ctx.commandQueue.length,1);assert.equal(h.requests.length,1);assert.equal(h.ctx.overviewRecovery,true);
 h.tick();await settle();assert.equal(h.requests.length,2);const good=h.requests[1];h.finish(good,snapshot(A,'fixture-A',1,2));await settle();assert.equal(h.requests.length,3);const sent=h.requests[2];assert.equal(sent.method,'POST');assert.equal(sent.opts.signal,undefined);assert.equal(JSON.parse(sent.opts.body).type,shop.type);assert.equal(JSON.parse(sent.opts.body).price,shop.price);assert.equal(JSON.parse(sent.opts.body).firm,shop.firm);
 h.finish(sent,snapshot(A,'fixture-A',1,3));await queued;assert.deepEqual(h.accepted,[2,3]);assert.equal(h.ctx.busy,false);assert.equal(h.ctx.commandQueue.length,0);
 h.finish(stale,snapshot(A,'fixture-A',1,1));await settle();assert.equal(h.ctx.data.worldVersion,3);assert.equal(h.requests.filter(q=>q.method==='POST').length,1);
});
test('a body that ignores abort shares the original total header deadline; late body can never overwrite fresh role or data',async()=>{
 const h=fixture(),read=h.sync();await settle();const first=h.requests[0];await h.advance(110000);h.head(first);await settle();await h.advance(9999);assert.equal(h.ctx.busy,true);await h.advance(1);await read;assert.equal(h.ctx.busy,false);assert.equal(first.opts.signal.aborted,true);
 h.tick();await settle();h.finish(h.requests[1],snapshot(A,'fixture-A',1,4));await settle();assert.equal(h.ctx.data.worldVersion,4);
 first.body.resolve(snapshot(A,'fixture-A',1,1));await settle();assert.equal(h.ctx.data.worldVersion,4);assert.deepEqual(h.accepted,[4]);assert.equal(h.requests.length,2);
});
test('background/foreground invalidates old GET plus scoped queued command if new role differs, with no cross-role POST',async()=>{
 const h=fixture(),read=h.sync();await settle();const first=h.requests[0],queued=h.sync(shop);h.head(first);await settle();await h.hide();await read;assert.equal(first.opts.signal.aborted,true);assert.equal(h.ctx.busy,false);assert.equal(h.ctx.data.me.cid,'fixture-A');assert.equal(h.ctx.commandQueue.length,1);
 await h.show();assert.equal(h.requests.length,2);h.finish(h.requests[1],snapshot(B,'fixture-B',2,8));const rejected=await queued;assert.match(rejected.error,/角色或授权已变化/);await settle();assert.equal(h.ctx.data.me.cid,'fixture-B');assert.deepEqual(h.accepted,[8]);
 first.body.resolve(snapshot(A,'fixture-A',1,7));await settle();assert.equal(h.ctx.data.me.cid,'fixture-B');assert.equal(h.requests.some(q=>q.method==='POST'),false);
});
test('external role/scope change can invalidate a still pending read without clearing the new read state when old async transport fails',async()=>{
 const h=fixture(),read=h.sync();await settle();const first=h.requests[0];h.ctx.observePersonalScope(B);h.ctx.data=snapshot(B,'fixture-B',2,8);await read;assert.equal(first.opts.signal.aborted,true);assert.equal(h.ctx.data.me.cid,'fixture-B');assert.equal(h.ctx.visualReturnScope,B);
 first.head.reject(new Error('late old network failure'));await settle();assert.equal(h.ctx.data.me.cid,'fixture-B');assert.equal(h.ctx.visualReturnScope,B);assert.equal(h.errors.length,0);
});
for(const status of [401,403])test('definitive original HTTP '+status+' header invalidates queued authority and never automatically re-reads even if its body hangs',async()=>{
 const h=fixture(),read=h.sync();await settle();const first=h.requests[0],queued=h.sync(shop);h.head(first,status);await settle();const rejected=await queued;assert.match(rejected.error,/角色或授权已变化/);assert.equal(h.ctx.overviewAuthRejected,true);await h.advance(societyOverviewReadTimeoutMs);await read;assert.equal(h.ctx.busy,false);assert.equal(h.ctx.commandQueue.length,0);
 for(let i=0;i<4;i++){await h.advance(6000);h.tick();await settle()}await h.hide();await h.show();assert.equal(h.requests.length,1);assert.equal(h.requests.some(q=>q.method==='POST'),false);
});
test('issued POST still has no read deadline or automatic replay; ordinary GET never changes its unknown request body or dispatches queued duplicate',async()=>{
 const h=fixture(),write=h.sync(shop);await settle();const first=h.requests[0];assert.equal(first.method,'POST');assert.equal(first.opts.signal,undefined);const pending=h.ctx.pending.body;h.head(first);await settle();await h.advance(240000);assert.equal(h.ctx.busy,true);assert.equal(h.requests.length,1);h.tick();assert.equal(h.requests.length,1);
 first.body.reject(Error('lost original POST body'));await write;assert.equal(h.ctx.pending.body,pending);assert.equal(h.ctx.busy,false);
 const read=h.sync();await settle();const queued=h.sync(shop);h.finish(h.requests[1],snapshot(A,'fixture-A',1,2));await read;const rejected=await queued;assert.match(rejected.error,/此前操作回执尚未核实/);assert.equal(h.ctx.pending.body,pending);assert.deepEqual(h.requests.map(q=>q.method),['POST','GET']);assert.equal(h.ctx.busy,false);
});

test('a failed GET read that has entered recovery cannot retry in background, and foreground recovery resumes through the ordinary wake owner',async()=>{
 const h=fixture(),read=h.sync();await settle();await h.advance(societyOverviewReadTimeoutMs);await read;assert.equal(h.ctx.syncAfterError,true);await h.hide();
 for(let i=0;i<4;i++){await h.advance(6000);h.tick();await settle()}assert.equal(h.requests.length,1);assert.equal(h.ctx.syncAfterError,true);
 await h.show();assert.equal(h.requests.length,2);h.finish(h.requests[1],snapshot(A,'fixture-A',1,3));await settle();assert.equal(h.ctx.mapScopeReadState,'confirmed');assert.equal(h.ctx.overviewRecovery,false);
});
test('an HTTP success without a confirmed role explicitly rejects the older queued click rather than using an unverified authority',async()=>{
 const h=fixture(),read=h.sync();await settle();const queued=h.sync(shop);
 h.finish(h.requests[0],{...snapshot(),visualReturnScope:null,me:null,admission:'new-player'});await read;
 const outcome=await queued;assert.match(outcome.error,/角色或授权已变化/);assert.equal(h.requests.length,1);assert.equal(h.ctx.commandQueue.length,0);assert.equal(h.ctx.overviewRecovery,true);
});

test('the historical non-national endpoint is unchanged rather than inventing a scoped identity for its legacy command queue',async()=>{
 const h=fixture(source,snapshot(),false),read=h.sync();await settle();const request=h.requests[0];assert.equal(request.opts.signal,undefined);
 await h.advance(240000);assert.equal(h.ctx.busy,true);assert.equal(h.requests.length,1);h.finish(request,snapshot(A,'fixture-A',1,2));await read;
 assert.equal(h.ctx.busy,false);assert.equal(h.ctx.data.worldVersion,2);
});

test('current R1054 QA5 natural-read diagnostics remain boolean/status-only and an abandoned background read cannot mark itself the first completed diagnosis',async()=>{
 const h=fixture(source,snapshot(),true,true),read=h.sync();await settle();const first=h.requests[0];
 assert.equal(JSON.parse(h.ctx.document.body.dataset.qa5StartupOverview).stage,'waiting');h.head(first);await settle();assert.equal(JSON.parse(h.ctx.document.body.dataset.qa5StartupOverview).stage,'headers');
 await h.hide();await read;assert.equal(h.ctx.document.body.dataset.qa5StartupFirst,undefined);
 await h.show();assert.equal(h.requests.length,2);const current=h.requests[1];
 h.finish(current,{...snapshot(A,'fixture-A',1,3),trafficClock:{worldMs:0,paused:false,rate:50,protocol:'world63-dual-phase-v1'},calendar:{fakeFixture:true}});await settle();
 const report=JSON.parse(h.ctx.document.body.dataset.qa5StartupFirst);assert.equal(report.stage,'decoded');assert.equal(report.hasMe,true);assert.equal(report.hasClock,true);assert.equal(report.hasScope,true);assert.equal(report.hasCalendar,true);assert.equal(report.dualPhase,true);
 assert.equal(JSON.stringify(report).includes('fixture-A'),false);assert.equal(JSON.stringify(report).includes(A),false);
 const firstReport=h.ctx.document.body.dataset.qa5StartupFirst;first.body.resolve(snapshot(A,'fixture-A',1,9));await settle();assert.equal(h.ctx.document.body.dataset.qa5StartupFirst,firstReport);assert.equal(h.ctx.data.worldVersion,3);
});

test('a deliberate same-page GET after a definitive auth rejection cannot revive a sticky-denied scope or restart automatic traffic',async()=>{
 const h=fixture(),read=h.sync();await settle();h.finish(h.requests[0],{error:'未授权'},401);await read;
 assert.equal(h.ctx.overviewAuthRejected,true);const manual=h.sync();await settle();h.finish(h.requests[1],snapshot(A,'fixture-A',1,3));await manual;
 assert.equal(h.ctx.mapScopeReadState,'rejected');assert.equal(h.ctx.overviewAuthRejected,true);
 for(let i=0;i<12;i++){await h.advance(6000);h.tick();await settle()}
 const reject=await h.sync(shop);assert.match(reject.error,/重新登录或刷新整个页面/);assert.equal(h.requests.length,2);assert.equal(h.requests.some(r=>r.method==='POST'),false);
});

test('the optional startup wake is a single guarded overview read before the first HTTP reply',()=>{
 const wake=source.slice(source.indexOf(' function resumeFirstOverview(){'),source.indexOf(' function showCommunications(visible){'));
 assert.match(wake,/!startupOffline\|\|startupWakeClosed\|\|navigator.onLine!==true/);
 assert.match(wake,/busy\|\|activeOverviewRead\|\|data\|\|visualReturnScope\|\|sessionRejected\|\|overviewAuthRejected/);
 assert.match(wake,/!overviewRecovery\|\|!syncAfterError\|\|mapScopeReadState!=='transient'/);
 assert.match(wake,/pending\|\|commandQueue.length\|\|dialog.open/);
 assert.match(wake,/startupWakeClosed=true;\s*void sync\(\);/);
 assert.doesNotMatch(wake,/fetch\(|sync\(\{|setInterval|setTimeout/);
 assert.match(source,/if\(!command\)startupWakeClosed=true;\s*requireCurrentRead\(\);/);
 assert.match(source,/overviewStatus===null&&e instanceof TypeError&&globalThis.navigator\?\.onLine===false/);
 assert.match(source,/window.removeEventListener\('online',resumeFirstOverview\);\s*startupOffline=false/);
});
