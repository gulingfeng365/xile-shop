import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=readFileSync(new URL('../../../../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('let reviewedSurfaceOpening=null;'),end=source.indexOf('function enterSilverBus(){',start);
const helper=source.slice(start,end);
test('reviewed national street entry coalesces native gestures and resumes only confirmed street landing',async()=>{
 assert.ok(start>=0&&end>start);
 const body="let autoTrip=null,busWait=null,rebuilt=null,silverRide=null,streetTramRide=null,car=null,cab=null,cycleRide=null,coastRide=null,trainRide=null,passage=null,bridgeRide=null,roadTrip=null,x=20,y=30;\nconst document={hidden:false},canvas={dataset:{}},busHud={},busLastWalk={},notices=[],opened=[];\nconst society={visualReturnScope:()=>\"scope\",sessionRejected:()=>false};\nconst tell=t=>notices.push(t),indoor=()=>false,closeNavDialogs=()=>{},stop=()=>{},clearInput=()=>{},transitGuide={cancel(){}},closePerspective=()=>{};\nconst flush=async()=>{for(let k=0;k<8;k++)await Promise.resolve()};\nlet finish,available=true;\nconst game={session:{scene:()=>'street',locked:()=>false,scope:'scope'},active:()=>false,publicTransport:async(i,fn)=>{opened.push(i);finish=fn;return available}};\n"+helper+"\nconst fail=m=>{throw Error(m)},eq=(a,b,m)=>JSON.stringify(a)===JSON.stringify(b)||fail(m+': '+JSON.stringify(a));\nconst intent={mode:'bus',service:'route',from:'A',to:'B'};\neq(startReviewedSurfaceTransport(intent),false,'legacy without reviewed map unchanged');\nrebuilt=game;document.hidden=true;eq(startReviewedSurfaceTransport(intent),false,'hidden no launch');document.hidden=false;\nsilverRide={};eq(startReviewedSurfaceTransport(intent),true,'existing seat retained');await flush();eq(opened.length,0,'existing trip not reissued');silverRide=null;\nautoTrip={scope:'scope',leg:{from:'A',to:'B',line:{route:'route'}},legs:[{from:'A',to:'B',line:{route:'route'}},{from:'B',to:'C',line:{route:'other'}}],index:0};\nbusWait={route:'route',from:'A',to:'B'};\neq(startReviewedSurfaceTransport(intent),true,'formal routing');eq(startReviewedSurfaceTransport(intent),true,'deduplicate repeated gesture');await flush();eq(opened,[intent],'one formal intent');eq(autoTrip,null,'old queue inactive');eq(busWait,null,'old queue detached');\nfinish({mode:'bus',service:'route',from:'A',to:'B',point:[21,30],seq:3});eq(autoTrip,null,'unmatched actual foot not accepted');\nfinish({mode:'bus',service:'route',from:'A',to:'B',point:[20,30],seq:3});eq(autoTrip.index,1,'only verified matching receipt resumes');eq(autoTrip.actualAlight,{name:'B',x:20,y:30},'actual committed curb');\nreturn true;";
 const AsyncFn=Object.getPrototypeOf(async function(){}).constructor;
 assert.equal(await new AsyncFn(body)(),true);
 assert.match(source,/function enterSilverBus\(\)\{\s*if\(rebuilt\)/);
 assert.match(source,/if\(rebuilt\)\{startReviewedSurfaceTransport\(\{mode:'bus'/);
 assert.match(source,/startReviewedSurfaceTransport\(\{mode:'tram',siteId:'tram-'\+tile.key/);
 assert.match(source,/if\(rebuilt\)\{\s*const automatic=!!\(autoTrip&&!autoTrip.manual\);\s*return startReviewedSurfaceTransport/);
});

test('cold-restored native remainder opens a fresh explicit trip approval only at exact current street foot',()=>{
 const start=source.indexOf(' resumeNative:(destination,arrival)=>{'),end=source.indexOf(' readLegacyRide:()=>{',start);
 assert.ok(start>=0&&end>start);
 const callback=source.slice(start,end);
 const out=new Function(`let x=20,y=30,autoTrip=null,path=[],scope='scope',live=true,rejected=false;
 const document={hidden:false},rebuilt={session:{scope:'scope'}},tripApproval={open:false},calls=[];
 const society={live:()=>live,sessionRejected:()=>rejected,visualReturnScope:()=>scope};
 const canPlanAtFeet=()=>true,offerAutomaticTrip=(...args)=>calls.push(args);
 const ui={${callback}};const d={name:'原目的地',x:700,y:800},a={point:[20,30]};
 ui.resumeNative(d,{point:[19,30]});document.hidden=true;ui.resumeNative(d,a);document.hidden=false;
 scope='other';ui.resumeNative(d,a);scope='scope';path=[1];ui.resumeNative(d,a);path=[];
 live=false;ui.resumeNative(d,a);live=true;rejected=true;ui.resumeNative(d,a);rejected=false;
 tripApproval.open=true;ui.resumeNative(d,a);tripApproval.open=false;
 if(calls.length!==0)throw new Error('unexpected planner');ui.resumeNative(d,a);return calls;`)();
 assert.deepEqual(out,[['原目的地',700,800]]);
 const plan=source.slice(source.indexOf('function offerAutomaticTrip('),source.indexOf("tripApproval.addEventListener('close'"));
 assert.match(plan,/tripConfirm\.onclick=/);
 assert.match(plan,/tripApproval\.showModal\(\)/);
 assert.doesNotMatch(callback,/startAutoWalk|enterSilverBus|\.compete\(/);
});
