import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {browserBusCityChanges,browserBusHelperAddition} from './compose.mjs';
const baseline=await readFile(new URL('../../../site/city2d-visual-return.js',import.meta.url),'utf8');
assert.equal(createHash('sha256').update(baseline).digest('hex'),'1d45b321fa3994490fd66a7ac55f1565ce14b9f026b0a9b716d4aedc30f89a29');
const helper=baseline.replace('// Persist only the remaining itinerary.',browserBusHelperAddition+'\n// Persist only the remaining itinerary.').replace(/^import .*;\n/,"const metro2Link=()=>false,metro2Name='测试地铁';\n");
const m=await import('data:text/javascript;base64,'+Buffer.from(helper).toString('base64'));
const mem=()=>{const map=new Map();return{setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k),map}};
const scope='a'.repeat(64),other='b'.repeat(64),pose={scene:'auto',x:120,y:380,at:1000},leg={from:'A',to:'B',line:{name:'2路',route:'test-2',mode:'公交'}};
const trip={scope,state:'approach',index:0,leg,legs:[leg],destination:{x:900,y:400,name:'C'}};
const l=mem(),s=mem(),t=5000,cont=()=>false;
let n=0;
function prepare(){m.saveBusQueue(()=>s,scope,pose,trip,null,false,cont);assert.equal(m.checkpointBrowserBusQueue(()=>l,()=>s,scope,pose,cont,t),true)}
prepare();const same=m.takeBusQueue(()=>s,scope,pose,cont);assert.equal(same.state,'verify-approach');n++;
let fallback=m.takeBrowserBusOffer(()=>l,scope,pose,cont,t+1);assert.deepEqual(fallback.trip,same);assert(m.browserBusOfferMatches(fallback,scope,pose,120,380,t+1));n++;
assert.equal(m.takeBrowserBusOffer(()=>l,scope,pose,cont,t+1),null);n++;
prepare();assert.equal(m.takeBrowserBusOffer(()=>l,other,pose,cont,t+1),null);assert(m.takeBrowserBusOffer(()=>l,scope,pose,cont,t+1));n++;
prepare();assert.equal(m.takeBrowserBusOffer(()=>l,scope,{...pose,x:121},cont,t+1),null);n++;
prepare();assert.equal(m.takeBrowserBusOffer(()=>l,scope,{...pose,at:1001},cont,t+1),null);n++;
prepare();assert.equal(m.takeBrowserBusOffer(()=>l,scope,pose,cont,t+900001),null);n++;
prepare();assert.equal(m.takeBrowserBusOffer(()=>l,scope,pose,cont,t-1),null);n++;
assert.equal(m.browserBusOfferMatches(fallback,other,pose,120,380,t+1),false);assert.equal(m.browserBusOfferMatches(fallback,scope,pose,121,380,t+1),false);assert.equal(m.browserBusOfferMatches(fallback,scope,pose,120,380,t+900001),false);n++;
const fake={...trip,seat:'inadmissible',receipt:'fake',fare:5,boarded:true};
m.saveBusQueue(()=>s,scope,pose,fake,null,true,cont);assert(m.checkpointBrowserBusQueue(()=>l,()=>s,scope,pose,cont,t));fallback=m.takeBrowserBusOffer(()=>l,scope,pose,cont,t+1);assert(!('seat' in fallback.trip)&&!('receipt' in fallback.trip)&&!('fare' in fallback.trip)&&!('boarded' in fallback.trip));n++;
m.saveBusQueue(()=>s,scope,pose,{...trip,state:'ride'},null,false,cont);assert.equal(m.checkpointBrowserBusQueue(()=>l,()=>s,scope,pose,cont,t),false);assert.equal(m.takeBrowserBusOffer(()=>l,scope,pose,cont,t+1),null);n++;
m.saveBusQueue(()=>s,scope,pose,{...trip,state:'wait'}, {planned:leg,route:leg.line.route,from:leg.from,to:leg.to},false,cont);assert(m.checkpointBrowserBusQueue(()=>l,()=>s,scope,pose,cont,t));assert.equal(m.takeBrowserBusOffer(()=>l,scope,pose,cont,t+1).trip.state,'verify-wait');n++;
const manual={scope,manual:true,index:0,leg,legs:[leg],state:'wait'};
const streetPose={...pose,scene:'street'};
m.saveBusQueue(()=>s,scope,streetPose,manual,{planned:leg,route:'test-2',from:'A',to:'B'},false,cont);
assert.equal(m.checkpointBrowserBusQueue(()=>l,()=>s,scope,streetPose,cont,t),false);n++;
const invalidStorage=()=>{throw Error('storage disabled')};
assert.equal(m.takeBrowserBusOffer(invalidStorage,scope,pose,cont,t),null);n++;
const checkpointKey='xile.world63.browser-bus-offer.v1:'+scope;
l.setItem(checkpointKey,'{bad');
assert.equal(m.takeBrowserBusOffer(()=>l,scope,pose,cont,t),null);assert.equal(l.getItem(checkpointKey),null);n++;
console.log('PASS',n);
// Real candidate guard and click body evaluated with isolated UI/server-read
// stubs; this does not emulate physical boarding or prove a live fare.
const fakeButton=(caption,click)=>({caption,click,hidden:false});
const fakeData={visualReturnScope:scope,me:{cid:'synthetic-cid',generation:7},life:{generation:7}};
const uiHarness=new Function('m','fakeButton','fakeData','scope','other',`
 let x=120,y=380,visualScope=scope,autoTrip=null,waypoint=null,busWait=null,path=[],nav='',busHud={hidden:true},busBoard={},busLastWalk={},busCaption={},data=fakeData,live=true,rejected=false,paused=false,scopeNow=scope,boarded=null;
 let writes=0,run=false;
 const button=fakeButton,society={visualReturnScope:()=>scopeNow,tradeSnapshot:()=>data,live:()=>live,sessionRejected:()=>rejected,roadClockPaused:()=>paused};
 const readBoardedRide=()=>boarded,sessionStorage={},browserBusOfferMatches=m.browserBusOfferMatches;
 const stableStreetView=()=>true,canPlanAtFeet=()=>true,walkable=()=>true,tell=()=>{},setFootRunning=v=>{run=v},cancelAutoTrip=()=>false;
 ${browserBusCityChanges[1][1]}
 ${browserBusCityChanges[3][1].split('function rememberStreetView')[0]}
 return{offer:o=>{browserBusOffer=o;browserBusContinue.hidden=false;busHud.hidden=false},click:()=>browserBusContinue.click(),guard:o=>browserBusOfferReady(o,o.proofPose,data),move:()=>{x++},ride:()=>{data={...fakeData,me:{...fakeData.me,busRide:{active:true}}}},wrong:()=>{scopeNow=other},clock:()=>{paused=true},existing:()=>{boarded={}},get:()=>({autoTrip,writes,run,hidden:browserBusContinue.hidden})}`).bind(null,m,fakeButton,fakeData,scope,other);

const liveOffer={...same,trip:same,at:pose.at,x:pose.x,y:pose.y,expiresAt:Date.now()+5000,proofPose:pose};
let ui=uiHarness();ui.offer(liveOffer);assert.equal(ui.get().autoTrip,null);assert.equal(ui.get().writes,0);assert(ui.guard(liveOffer));ui.click();assert.equal(ui.get().autoTrip.state,'verify-approach');assert.equal(ui.get().writes,0);assert(ui.get().hidden);n++;
for(const fail of ['move','ride','wrong','clock','existing']){ui=uiHarness();ui.offer(liveOffer);ui[fail]();assert.equal(ui.guard(liveOffer),false);ui.click();assert.equal(ui.get().autoTrip,null);assert.equal(ui.get().writes,0);n++}
console.log('PASS combined',n);