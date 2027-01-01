import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright'),read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8');
/** Native physical touch intent for original asynchronous automatic route confirmation. */
const html=read('open-world.html').replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link[^>]*>/g,''),css=process.env.TRIP_CSS?readFileSync(process.env.TRIP_CSS,'utf8'):read('city2d.css'),rebuild=read('city2d-rebuild.css'),actual=process.env.TRIP_ACTUAL?JSON.parse(readFileSync(process.env.TRIP_ACTUAL,'utf8')):(()=>{const h=read('city2d.js'),part=(a,b)=>{const i=h.indexOf(a),j=h.indexOf(b,i+a.length);assert(i>=0&&j>i);return h.slice(i,j)};return{constructor:part("const tripApproval=document.createElement('dialog');",'\n// Verify a full static pedestrian'),describe:part(' function describe(plan,changed=false){','\n refreshTripPlanning='),confirm:part(' tripConfirm.onclick=()=>{','\n tripConfirm.hidden=true;')}})();
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
async function setup(w,h,kind,{style=css,touch=true,native=false}={}){const p=await b.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1});await p.route('**/*',r=>r.request().url()==='https://isolated.test/map'?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('https://isolated.test/map');await p.addStyleTag({content:style});await p.addStyleTag({content:rebuild});if(native){await p.evaluate(()=>{const f=document.querySelector('.frame'),q=document.createElement('button');q.textContent='全屏';q.id='testNative';f.prepend(q);q.onclick=async()=>{await f.requestFullscreen();f.dataset.mapPresentation='native';q.remove()}});await p.locator('#testNative').tap();await p.waitForFunction(()=>document.fullscreenElement===document.querySelector('.frame'))}await p.evaluate(({actual,kind})=>new Function('kind',`
const world63OwnerPlay=true,worldFrame=document.querySelector('.frame'),world={w:100000,busGroundRevision:()=>7},rebuilt=true;
function button(label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b}
const closeDialog=e=>e.close(),tell=()=>{},canPlanAtFeet=()=>true,modesCurrent=()=>true,discardStale=()=>false,busRequested=true,regionalBus={planningPending:()=>false},campusFederalValidation={planningPending:()=>false},silverRightSurvey={relevant:()=>false},apricotSix={},xuelinValidation={state:()=>''},civicValidation={compiled:()=>null,settled:()=>null},civicStopPending=()=>false,apricotLocal={pendingOrigin:()=>false},regionalPlanningAccess={},column=x=>x,row=y=>y;
const x=24,y=62,px=90,py=120,name='喜乐城公共服务中心',destination={name,x:px,y:py},society={visualReturnScope:()=> 'isolated-scope',live:()=>true,boardingIssue:()=>null,sessionRejected:()=>false},metro2Name='喜乐城通勤1号线';
let pendingSlices=0,survey=null,surveyDone=true,surveyAttempt=null,stablePreview=null,autoTrip={id:'old-route'},preview,openedSerial,started=[],oldCancels=0;
const kilometres=v=>v/24000,rideGroups=(_,legs)=>legs,scopedCityBusBook=()=>({}),partialTripCaption=()=>'',unboardedTripCaption=(n,k)=>k==='unavailable'?'暂无路线 · '+n:'步行到 '+n,routeStop=n=>({name:n}),transitPlatformPoint=()=>({x:25,y:63}),metroStreetGate=()=>({x:25,y:63}),startAutoWalk=info=>{started.push(info);return true},cancelAutoTrip=()=>{autoTrip=null;oldCancels++;return true},transitGuide={cancel(){}},guideWalkingDestination=(...args)=>started.push(args),openReviewedCoast=()=>{},coastScope=()=>null,sameAutoPlan=(a,b)=>JSON.stringify([a.kind,a.from,a.to,a.id,a.line?.route??a.line?.name,a.remaining,a.walkCandidate,a.longEgress,a.legs?.map(l=>[l.from,l.to,l.line.route])])===JSON.stringify([b.kind,b.from,b.to,b.id,b.line?.route??b.line?.name,b.remaining,b.walkCandidate,b.longEgress,b.legs?.map(l=>[l.from,l.to,l.line.route])]);
const plans={
 walk:{kind:'walk'},
 bus2:{kind:'bus',from:'大学路西',to:'棠湖街东',line:{label:'公交5路',route:'5',mode:'公交'},walkingDistance:24000},
 bus:{kind:'bus',from:'大学路东',to:'东园东',line:{label:'公交2路',route:'2',mode:'公交'},walkingDistance:24000},
 metro:{kind:'metro2',from:'喜乐北01站',to:'人民路站'},
 long:{kind:'bus',from:'大学路东·行政中心东',to:'东园东·宜居社区服务总站',line:{label:'公交2路',route:'2',mode:'公交'},walkingDistance:24000,longEgress:true,lastWalkDistance:6000,legs:[{from:'大学路东·行政中心东',to:'棠湖街公共服务中心站',line:{label:'公交2路',route:'2',mode:'公交'}},{from:'棠湖街公共服务中心站',to:'西沙街大学路西换乘站',line:{label:'公交3路',route:'3',mode:'公交'}},{from:'西沙街大学路西换乘站',to:'东园东·宜居社区服务总站',line:{label:'公交5路',route:'5',mode:'公交'}}]},
 unavailable:{kind:'unavailable'}
};plans.long2=structuredClone(plans.long);plans.long2.legs[1].line.route='4';plans.long2.legs[1].line.label='公交4路';let current=plans[kind];const planWithBudget=()=>({from:{x,y},plan:current});
`+actual.constructor+`\n`+actual.describe+`\n`+actual.confirm+`
openedSerial=tripApprovalSerial;preview=planWithBudget();
tripConfirm.hidden=true;tripWalkInstead.hidden=true;tripSummary.textContent='正在规划前往 '+name+' 的路线…';tripApproval.showModal();
window.ready=(next=kind)=>{current=plans[next];preview=planWithBudget();describe(current)};
window.same=()=>{current=structuredClone(current);preview=planWithBudget();describe(current)};
window.reopen=()=>{closeTripApproval();openedSerial=tripApprovalSerial;preview=planWithBudget();tripConfirm.hidden=true;tripWalkInstead.hidden=true;tripSummary.textContent='正在规划前往 '+name+' 的路线…';tripApproval.showModal();describe(current)};
window.state=()=>({open:tripApproval.open,serial:tripApprovalSerial,started:[...started],oldCancels,summary:tripSummary.textContent,confirm:!tripConfirm.hidden,walk:!tripWalkInstead.hidden});
for(const [id,e] of [['close',tripClose],['confirm',tripConfirm],['walk',tripWalkInstead],['cancel',tripCancel]]){e.dataset.test=id}
`)(kind),{actual,kind});await p.waitForTimeout(50);return p}
async function geo(p,id){return p.locator('[data-test='+id+']').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}})}

let total=0,passed=0;const fail=[];
async function check(name,fn){total++;try{await fn();passed++;console.log('PASS',name)}catch(e){fail.push(name+': '+String(e));console.log('FAIL',name,String(e))}}
async function state(p){return p.evaluate(()=>state())}
async function hit(p,q){return p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e?.closest('[data-test]')?.dataset.test??null},[q.x+q.w/2,q.y+q.h/2])}
async function down(p,id){const q=await geo(p,id),c=await p.context().newCDPSession(p),x=Math.round(q.x+q.w/2),y=Math.round(q.y+q.h/2);assert(q.w>=43.9&&q.h>=43.9&&await hit(p,q)===id,id+' not natively reachable '+JSON.stringify(q));await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});return{c,q}}
async function up(p,c){await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(80)}
async function tap(p,id){const q=await geo(p,id);assert(await hit(p,q)===id&&q.w>=43.9&&q.h>=43.9,id+' natively inaccessible '+JSON.stringify(q));await p.touchscreen.tap(q.x+q.w/2,q.y+q.h/2);await p.waitForTimeout(80)}
for(const [w,h] of [[320,480],[350,500],[360,568],[390,844]])for(const kind of ['bus','metro','unavailable'])await check(w+'x'+h+' old pending cancel held while legitimate '+kind+' plan arrives',async()=>{
 const p=await setup(w,h,kind);try{const held=await down(p,'cancel');await p.evaluate(()=>ready());await p.waitForTimeout(80);assert.deepEqual(await geo(p,'cancel'),held.q,'original cancel physically moved');assert.equal(await hit(p,held.q),'cancel');await up(p,held.c);const q=await state(p);assert.equal(q.open,false);assert.equal(q.serial,1);assert.deepEqual(q.started,[]);assert.equal(q.oldCancels,0,'original route wrongly canceled')}finally{await p.close()}
});
for(const [w,h] of [[320,480],[350,500]])await check(w+'x'+h+' actual long three-leg description scrolls while all original actions remain fixed',async()=>{
 const p=await setup(w,h,'long');try{await p.evaluate(()=>ready());const cancel=await geo(p,'cancel'),confirm=await geo(p,'confirm'),close=await geo(p,'close');for(const [id,q] of [['cancel',cancel],['confirm',confirm],['close',close]])assert.equal(await hit(p,q),id);
 const r=await p.locator('#autoTripApproval > p').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,full:e.scrollHeight,client:e.clientHeight,text:e.textContent}});assert(r.full>r.client&&r.text.includes('公交2路')&&r.text.includes('公交3路')&&r.text.includes('公交5路'));
 const c=await p.context().newCDPSession(p),x=Math.round(r.x+r.w/2),y=Math.round(r.y+r.h*.65);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});for(let i=1;i<=6;i++){await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-i*18,id:1}]});await p.waitForTimeout(30)}await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();await p.waitForTimeout(500);const scroll=await p.locator('#autoTripApproval > p').evaluate(e=>e.scrollTop);assert(scroll>0);await p.evaluate(()=>same());assert.equal(await p.locator('#autoTripApproval > p').evaluate(e=>e.scrollTop),scroll,'equivalent preview must not reset the actual reading position');await p.evaluate(()=>ready('long2'));assert.equal(await p.locator('#autoTripApproval > p').evaluate(e=>e.scrollTop),0,'different visible itinerary must restart reading');assert.deepEqual(await geo(p,'confirm'),confirm);assert.deepEqual(await geo(p,'cancel'),cancel);assert.deepEqual(await geo(p,'close'),close);await tap(p,'cancel');assert.equal((await state(p)).oldCancels,0)
 }finally{await p.close()}
});
await check('old confirm held across changed visible exact route cannot start or cancel the original route',async()=>{
 const p=await setup(320,480,'bus');try{await p.evaluate(()=>ready());const held=await down(p,'confirm');await p.evaluate(()=>ready('bus2'));await p.waitForTimeout(80);await up(p,held.c);let q=await state(p);assert.equal(q.open,true);assert.equal(q.oldCancels,0);assert.deepEqual(q.started,[]);await tap(p,'confirm');q=await state(p);assert.equal(q.oldCancels,1);assert.equal(q.started[0].name,'大学路西');assert.equal(q.started.length,1)}finally{await p.close()}
});
await check('same displayed route through equivalent preview refresh retains one deliberate native confirmation',async()=>{
 const p=await setup(320,480,'bus');try{await p.evaluate(()=>ready());const held=await down(p,'confirm');await p.evaluate(()=>same());await p.waitForTimeout(80);await up(p,held.c);const q=await state(p);assert.equal(q.open,false);assert.equal(q.oldCancels,1);assert.equal(q.started.length,1);assert.equal(q.started[0].name,'大学路东')}finally{await p.close()}
});
await check('old confirm held across close/reopen serial cannot authorize new modal',async()=>{
 const p=await setup(320,480,'bus');try{await p.evaluate(()=>ready());const held=await down(p,'confirm');await p.evaluate(()=>reopen());await p.waitForTimeout(80);await up(p,held.c);const q=await state(p);assert.equal(q.open,true);assert.equal(q.oldCancels,0);assert.deepEqual(q.started,[]);await tap(p,'cancel');assert.equal((await state(p)).oldCancels,0)}finally{await p.close()}
});
await check('original no-route alternative and keyboard confirmation/cancellation remain usable',async()=>{
 const p=await setup(320,480,'unavailable');try{await p.evaluate(()=>ready());await tap(p,'walk');const q=await state(p);assert.equal(q.oldCancels,1);assert.equal(q.started.length,1)}finally{await p.close()}
 const k=await setup(320,480,'bus');try{await k.evaluate(()=>ready());await k.locator('[data-test=confirm]').focus();await k.keyboard.press('Enter');await k.waitForTimeout(80);assert.equal((await state(k)).started.length,1);assert.equal((await state(k)).oldCancels,1)}finally{await k.close()}
 const c=await setup(320,480,'metro');try{await c.evaluate(()=>ready());await c.locator('[data-test=cancel]').focus();await c.keyboard.press('Enter');await c.waitForTimeout(80);assert.equal((await state(c)).open,false);assert.equal((await state(c)).oldCancels,0)}finally{await c.close()}
});
await check('native fullscreen ordinary phone keeps deliberate cancel stable and original route untouched',async()=>{
 const p=await setup(390,844,'bus',{native:true});try{const held=await down(p,'cancel');await p.evaluate(()=>ready());await p.waitForTimeout(65);assert.deepEqual(await geo(p,'cancel'),held.q);await up(p,held.c);const q=await state(p);assert.equal(q.open,false);assert.equal(q.oldCancels,0);assert.deepEqual(q.started,[]);assert(await p.evaluate(()=>document.fullscreenElement===document.querySelector('.frame')))}finally{await p.close()}
});
if(process.env.TRIP_COMPARE_CSS){const style=readFileSync(process.env.TRIP_COMPARE_CSS,'utf8');for(const [label,w,h,touch] of [['desktop',1280,800,false],['touch landscape',844,390,true]])await check(label+' original modal geometry outside portrait layout unchanged',async()=>{
 const a=await setup(w,h,'bus',{style,touch}),c=await setup(w,h,'bus',{touch});try{for(const id of ['cancel','close','confirm'])assert.deepEqual(await geo(a,id),await geo(c,id));for(const p of [a,c])await p.evaluate(()=>ready());for(const id of ['cancel','close','confirm'])assert.deepEqual(await geo(a,id),await geo(c,id));}finally{await a.close();await c.close()}
 })}
console.log('Chromium',b.version(),passed+'/'+total);await b.close();assert.equal(fail.length,0,fail.join('\n'));
