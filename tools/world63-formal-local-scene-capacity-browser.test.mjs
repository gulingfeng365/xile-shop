import {test} from 'node:test';import {createServer} from 'node:https';const {default:chromiumBinary}=await import(process.env.FORMAL_SCENE_CHROMIUM_PACKAGE??'@sparticuz/chromium');const {chromium}=await import(process.env.FORMAL_SCENE_PLAYWRIGHT_PACKAGE??'playwright-core');import {sampleFormalVisualPlan} from '../site/city2d-formal-local-scene-render.js';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {guest,sandbox} from '../development/society/preview.mjs';
import {create,act} from '../development/society/model.mjs';
import {writeState} from '../development/society/storage.mjs';
import {generatedAdmissionAuthority as A,describeGeneratedAdmissionApproval,activateGeneratedAdmission} from '../development/society/world63-pop-formal-generated-admission.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';import {wards} from '../site/city2d-atlas.js';
import {blocker} from '../site/city2d-geometry.js';import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {playerProfile} from '../site/city2d-avatar.js';
const DAY=86400000,epochAt=1700000000000,epochId='national-initial-world.formal.v2',now=Math.ceil((epochAt+28800000)/DAY)*DAY-28800000,version=7;
test('compiled source owner worker signed HTTP real registered scene read, methods, authorization, assets',async t=>{
 const env=sandbox();t.after(()=>env.db.close());const {db}=env,{id,token}=await guest(db);const path='https://fixture.invalid/api/world/world63/society?feed=formal-local-scene';
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({now,format:2}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,2,epochAt);
 const state=create(now);state.labour={};state.seeking={};act(state,id,{type:'shop',firm:6,price:18});const cid='fixture-actual-player-cid';Object.assign(state.people[id],{cid,generation:1});
 env.XILE_DB.batch(writeState(env.XILE_DB,state,version));
 for(const f of ['world63-pop-formal-durable-candidate.sql','world63-pop-formal-generated-admission-candidate.sql'])db.exec(readFileSync(new URL('../development/society/'+f,import.meta.url),'utf8'));
 db.prepare('INSERT INTO society_pop_registry_meta(epoch_id,epoch_at,baseline_sha,baseline_population) VALUES(?,?,?,25000000)').run(epochId,epochAt,'44b6091f5789693b23c6cb6358d59ac4b2ae6cf23f225d2e548706f71130e7f6');
 const q={epochId,epochAt,worldVersion:version,operatorUid:id,approvalId:'fixture-world-600k'},p=await describeGeneratedAdmissionApproval(env.XILE_DB,q,A);assert.equal(p.generated,600000);
 db.prepare('INSERT INTO society_pop_generated_approvals(epoch_id,epoch_at,approval_id,operator_uid,world_version,plan_json,plan_hash,collision_sweep_sha) VALUES(?,?,?,?,?,?,?,?)').run(epochId,epochAt,q.approvalId,id,version,p.planJson,p.planHash,'a'.repeat(64));
 assert.equal((await activateGeneratedAdmission(env.XILE_DB,{...q,planHash:p.planHash},A)).ok,true);
 const motionOrigin=Date.now();let game=now+8*3600000,wall=motionOrigin,clockRevision=2,pendingClockAt=null;Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({worldMs:Math.floor(game+(Date.now()-wall)*1.5),paused:false,protocol:'world63-dual-phase-v1',motionMs:Date.now()-motionOrigin,rate:1.5,revision:clockRevision})}});
 const app=(await import(process.env.FORMAL_SCENE_OWNER_WORKER??'../formal-scene-owner-candidate.mjs')).default;
 const signed=(url=path,method='GET',auth=true,map=true,body)=>app.fetch(new Request(url,{method,headers:{...(auth?{Cookie:'__Host-xile_session='+token}:{}),...(map?{'X-Xile-Map-Mode':'national-63'}:{}),...(body?{'Origin':'https://fixture.invalid','Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),env,{waitUntil(){}});
 assert.equal((await signed(path,'POST')).status,405);assert.equal((await signed(path,'GET',false)).status,401);assert.equal((await signed(path,'GET',true,false)).status,403);assert.equal((await signed(path+'&x=0')).status,400);
 const w=expand(region(simulate(0)),0,()=>{});let result=null,visPosition;
 const write=db.prepare("INSERT INTO society_presence VALUES(?,?,?,?,?,?,?) ON CONFLICT(actor) DO UPDATE SET x=excluded.x,y=excluded.y,seen=excluded.seen");
 const outfit=db.prepare('INSERT INTO society_outfits VALUES(?,?)');outfit.run(id,JSON.stringify({avatar:playerProfile(id,state.people[id].avatar,1,now),onlineSince:now}));
 for(const ward of wards.filter(x=>x.city===0).slice(0,16)){
  const base=[ward.i*width+420,originY(ward.j)+220];let pt;for(const dx of [0,40,-40,80,-80,120,-120])for(const dy of [0,30,-30,60,-60,100,-100]){
   const c=[base[0]+dx,base[1]+dy];if(!pt&&!blocker('street',c[0],c[1],w,true)&&pedestrianRoadPlace(w.at(...c),...c)!=='road')pt=c}
  if(!pt)continue;write.run(id,'fixture-alias','street',...pt,0,Date.now());
  const before=db.prepare('SELECT total_changes() n').get().n,res=await signed(),j=await res.json();
  assert.equal(res.status,200,JSON.stringify(j));assert.equal(db.prepare('SELECT total_changes() n').get().n,before);
  if(j.available&&j.modelPlans.length){result=j;visPosition=pt;break}
 }
 assert.ok(result,'actual signed source worker returns a real mapped cohort');assert.equal(result.identityBudget,48);assert.ok(result.checkedIdentities<=result.identityBudget&&result.modelPlans.length>12);assert.equal(result.formalPresence,false);assert.equal(result.viewerCid,cid);assert.equal(result.writes,0);assert.equal(result.actualAttendanceAdded,0);
 assert.equal((await signed('https://fixture.invalid/world63-assets/city2d-formal-local-scene-overlay.js')).status,200);
 assert.equal((await signed('https://fixture.invalid/world63-assets/city2d-formal-local-scene-render.js')).status,200);
 const script=await(await signed('https://fixture.invalid/world63-assets/city2d.js')).text();assert.match(script,/formalLocalScene\.update/);
 const refreshPresence=async pt=>{const r=await signed('https://fixture.invalid/api/world/world63/society/presence','POST',true,true,{room:'street',x:pt[0],y:pt[1],vehicle:false});assert.equal(r.status,200,await r.text())};await refreshPresence(visPosition);
 const again=await(await signed()).json();assert.equal(again.available,true,again.reason);assert.deepEqual(again.modelPlans.map(x=>x.registeredCid),result.modelPlans.map(x=>x.registeredCid));
 console.log(JSON.stringify({compiledSourceOwner:true,signedHttp:true,actualViewport:visPosition,plans:result.modelPlans.length,checked:result.checkedIdentities,wrongMethod405:true,guest401:true,noMap403:true,forgedPoint400:true,refreshSame:true,actualAssets3:true,formalAttendance:0,writes:0}));
 // Choose a real planned route and synthetic authoritative game-clock
 // sample, not a forged production movement or real attendance.
 let selected,renderAt;
 const original=result;
 outer:for(const p of original.modelPlans.slice(0,8))for(const f of [-.6,1.6]){
  const local=f<0?p.departureLocalMs+Math.round(p.publicWaitMs*f):p.departureLocalMs+p.travelMs+Math.round(p.publicWaitMs*(f-1));
  const at=p.calendarDay*DAY-28800000+local,u=sampleFormalVisualPlan(p,{...original.scope,worldMs:at});
  if(!u)continue;
  for(const dx of [80,-80,120,-120,0])for(const dy of [0,60,-60,90,-90]){
   const pt=[Math.round(u.x+dx),Math.round(u.y+dy)];
   if(Math.hypot(u.x-pt[0],u.y-pt[1])<45||blocker('street',pt[0],pt[1],w,true)||pedestrianRoadPlace(w.at(...pt),...pt)==='road')continue;
   await refreshPresence(pt);const r=await(await signed()).json();
   const match=r.modelPlans?.find(x=>x.ordinal===p.ordinal);
   if(match){const local2=f<0?match.departureLocalMs+Math.round(match.publicWaitMs*f):match.departureLocalMs+match.travelMs+Math.round(match.publicWaitMs*(f-1));const at2=match.calendarDay*DAY-28800000+local2,u2=sampleFormalVisualPlan(match,{...r.scope,worldMs:at2});if(u2&&Math.hypot(u2.x-pt[0],u2.y-pt[1])>35&&Math.hypot(u2.x-pt[0],u2.y-pt[1])<200){result=r;visPosition=pt;selected=match;renderAt=at2;break outer}}
  }
 } assert.ok(selected,'select actual route within rendered walk viewport');console.log('fixture browser planned route',selected.ordinal,selected.travelMs,renderAt);
 const server=createServer({key:readFileSync('./fixture-local-private.key'),cert:readFileSync('./fixture-local-public.crt')},async(req,res)=>{
  try{if(req.url==='/fixture-login'){res.writeHead(200,{'Content-Type':'text/plain','Set-Cookie':'__Host-xile_session='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax'});res.end('isolated fixture session');return}const chunks=[];for await(const c of req)chunks.push(c);const body=chunks.length?Buffer.concat(chunks):undefined;
   if(pendingClockAt!==null&&req.method==='GET'&&req.url.startsWith('/api/world/world63/society')&&!req.url.includes('/presence')&&!req.url.includes('feed=')){game=pendingClockAt;wall=Date.now();clockRevision++;pendingClockAt=null;console.log('Actual ordinary clock sync fixture reanchor',game,clockRevision)}
   const response=await app.fetch(new Request('https://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,...(body?{body}:{})}),env,{waitUntil(){}});
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch(err){res.writeHead(500);res.end('fixture server error');console.error(err.message)}
 });
 await new Promise((ok,bad)=>server.listen(0,'127.0.0.1',ok).on('error',bad));t.after(()=>server.close());
 const site='https://127.0.0.1:'+server.address().port,executablePath=await chromiumBinary.executablePath(),browser=await chromium.launch({executablePath,args:[...chromiumBinary.args.filter(x=>!['--disable-web-security','--allow-running-insecure-content','--single-process'].includes(x)),'--no-sandbox','--disable-dev-shm-usage'],headless:true});t.after(()=>browser.close());
 const results=[];
 for(const viewport of [process.env.QA_MOBILE==='1'?{width:390,height:844}:{width:1280,height:800}]){
  const context=await browser.newContext({viewport,ignoreHTTPSErrors:true,isMobile:viewport.width<500,hasTouch:viewport.width<500});
  await context.addInitScript(({scope,xy})=>{if(location.origin.startsWith('https://127.0.0.1:'))localStorage.setItem('xile.world63.visual-return.v1:'+scope,JSON.stringify({version:1,mode:'national-63',scene:'street',x:xy[0],y:xy[1]}))},{scope:result.viewerScope,xy:visPosition});
  const page=await context.newPage(),errors=[],replies=[],presenceReplies=[];let browserPlanPacket=null;await page.route('**/*',route=>route.request().url().startsWith(site+'/')?route.continue():route.abort());page.on('pageerror',e=>errors.push(e.message));page.on('response',async r=>{if(r.url().includes('feed=formal-local-scene')){try{const j=await r.json();replies.push({status:r.status(),available:j.available,reason:j.reason,plans:j.modelPlans?.length,worldVersion:j.scope?.worldVersion});if(j.available&&j.modelPlans?.length)browserPlanPacket=j}catch{}}else if(r.url().includes('/society/presence')){try{const j=await r.json();presenceReplies.push({status:r.status(),error:j.error,alias:!!j.alias})}catch{}}});
  // Start 2 seconds before target; the real client clock is fractional.
  game=midnightStart()+6*3600000;wall=Date.now();clockRevision++;write.run(id,'fixture-alias','street',...visPosition,0,Date.now());
  await page.goto(site+'/fixture-login',{waitUntil:'domcontentloaded',timeout:90000});
  assert.ok((await context.cookies(site)).some(c=>c.name==='__Host-xile_session'),'real loopback HTTPS fixture session cookie');
  await page.goto(site+'/open-world',{waitUntil:'domcontentloaded',timeout:90000});
  // Real rendered page decides its actual viewport, then set only the isolated
  // fixture clock to a locally visible admitted-NPC passage. Re-anchor through
  // the game's ordinary 城市生活 button; no canvas/actor injection.
  try{await page.waitForFunction(()=>Number(document.querySelector('[data-formal-local-scene-count]')?.dataset.formalLocalScenePlans)>0,{},{timeout:90000})}catch(e){const last=await page.evaluate(()=>{const c=document.querySelector('canvas');return {title:document.title,dataset:c?Object.fromEntries(Object.entries(c.dataset).filter(([k])=>/formalLocalScene|^x$|^y$|^people$/.test(k))):{},mode:document.body.hasAttribute('data-world63-owner-play') }}).catch(()=>null);console.log(JSON.stringify({firstBrowserFailure:'wait scene plans',replies,presenceReplies:presenceReplies.slice(-10),errors,last}));throw e}
  assert.ok(browserPlanPacket);assert.equal(browserPlanPacket.identityBudget,48);assert.ok(browserPlanPacket.modelPlans.length>12);
  const pose=await page.evaluate(()=>{const c=document.querySelector('[data-formal-local-scene-count]');return {x:Number(c.dataset.x),y:Number(c.dataset.y),plans:Number(c.dataset.formalLocalScenePlans)}});
  if(!Number.isFinite(pose.x)||!Number.isFinite(pose.y)){const r=db.prepare('SELECT x,y FROM society_presence WHERE actor=?').get(id);Object.assign(pose,r)}
  let target;
  const future=Math.floor(game+(Date.now()-wall)*1.5)+5000;
  for(const p of browserPlanPacket.modelPlans)for(const local of [p.departureLocalMs-Math.floor(p.publicWaitMs*.65),p.departureLocalMs+p.travelMs+1000,p.returnLocalMs-Math.floor(p.publicWaitMs*.65),p.returnLocalMs+p.travelMs+1000]){
   const at=p.calendarDay*DAY-28800000+local;
   if(at<future)continue;
   const u=sampleFormalVisualPlan(p,{...browserPlanPacket.scope,worldMs:at}),distance=u?Math.hypot(u.x-pose.x,u.y-pose.y):Infinity;
   if(!u?.waiting||distance<=40||distance>=Math.min(260,viewport.width*.55))continue;
   const nearby=[];
   for(const q of browserPlanPacket.modelPlans){const e=sampleFormalVisualPlan(q,{...browserPlanPacket.scope,worldMs:at});if(!e)continue;const d=Math.hypot(e.x-pose.x,e.y-pose.y);if(d>40&&d<Math.min(260,viewport.width*.55)&&!nearby.some(v=>Math.hypot(e.x-v.x,e.y-v.y)<24))nearby.push(e)}
   if(!target||nearby.length>target.nearby||nearby.length===target.nearby&&p.publicWaitMs>target.waitMs)target={at,waitMs:p.publicWaitMs,distance,ordinal:p.ordinal,intent:u.intent,nearby:nearby.length}
  }
  console.log(JSON.stringify({actualBrowserPose:pose,chosenActualPlan:target,clockBefore:Math.floor(game+(Date.now()-wall)*1.5)}));
  assert.ok(target,'actual browser cohort has a visible local plan');
  // Synthetic fixture clock can be reset; normal game sync reanchors it.
  pendingClockAt=target.at;
  await page.locator('#civic').click({timeout:30000});await page.keyboard.press('Escape');
  const observations=[];for(let i=0;i<50;i++){
   await page.waitForTimeout(650);const o=await page.evaluate(()=>{const c=document.querySelector('[data-formal-local-scene-count]');return {plans:Number(c?.dataset.formalLocalScenePlans??0),budget:Number(c?.dataset.formalLocalSceneBudget??0),state:c?.dataset.formalLocalSceneState,candidates:Number(c?.dataset.formalLocalSceneCandidates??0),visible:Number(c?.dataset.formalLocalSceneCount??0),ordinary:Number(c?.dataset.people??0),title:document.title,canvas:!!c,mode:document.body.hasAttribute('data-world63-owner-play')}});
   observations.push(o);if(o.visible>0)break;
  }
  const frameTimes=await page.evaluate(async()=>{const times=[];let last=performance.now();for(let i=0;i<6;i++)await new Promise(resolve=>requestAnimationFrame(now=>{times.push(now-last);last=now;resolve()}));return times.map(x=>Math.round(x))});const own=db.prepare("SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.onlineSince') onlineSince,json_extract(o.detail,'$.avatar') avatar FROM society_presence p JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=?").get(id);console.log(JSON.stringify({viewport,frameTimes,replies,presenceReplies:presenceReplies.slice(-7),own:{room:own?.room,x:own?.x,y:own?.y,vehicle:own?.vehicle,age:Date.now()-own?.seen,worldClock:Math.floor(game+(Date.now()-wall)*1.5)},observations:lastObservations(observations),errors:errors.slice(0,5)}));
  if(observations.some(o=>o.visible>0))try{await page.screenshot({path:'formal-scene-capacity-browser-'+viewport.width+'x'+viewport.height+'.png',timeout:12000})}catch(e){console.log(JSON.stringify({optionalScreenshotUnavailable:String(e.message).slice(0,180)}))}
  results.push({viewport,frameTimes,visible:Math.max(...observations.map(x=>x.visible)),plans:Math.max(...observations.map(x=>x.plans)),budget:Math.max(...observations.map(x=>x.budget)),candidates:Math.max(...observations.map(x=>x.candidates)),ordinary:Math.max(...observations.map(x=>x.ordinary)),errors:errors.slice(0,5),replies});
  await context.close()
 }
 assert.ok(results.every(x=>x.visible>0&&x.plans>12&&x.budget===48&&x.ordinary>0&&x.errors.length===0),JSON.stringify(results));console.log(JSON.stringify({chromium:browser.version(),actualGameCanvas:true,browserResults:results,syntheticFastClock:true,formalAttendance:0}));
});
function lastObservations(a){return a.slice(-4)}
function midnightStart(){return Math.ceil((epochAt+28800000)/DAY)*DAY-28800000}
