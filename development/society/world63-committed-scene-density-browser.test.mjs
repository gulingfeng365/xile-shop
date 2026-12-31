import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,sep} from 'node:path';
const root=fileURLToPath(new URL('../../site/',import.meta.url));
test('actual Chromium, existing model sampler and game character painter: graduated desktop/mobile crowd budget',{timeout:240000},async t=>{
 const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href),{default:binary}=await import(pathToFileURL(process.env.CHROMIUM_MODULE).href);
 const DAY=86400000,worldMs=20000*DAY-28800000+12*3600000,scope={epochId:'browser-fixture',epochAt:worldMs-DAY,worldVersion:2,worldMs,sceneRevision:1,topologyRevision:1};
 // Synthetic distinct performance fixture routes, not production NPCs or
 // official map attendance. Uses the actual renderer, sampler and figure.
 const plans=Array.from({length:48},(_,i)=>{const ordinal=2000+i,x=(i%8)*38-140,y=Math.floor(i/8)*55-150;return {source:'admitted-npc-model-scene-v1',ordinal,registeredCid:'fixture-cid-'+ordinal,registeredGeneration:1,admissionRange:'append',originDistrict:'fixture-district',originCity:0,...scope,calendarDay:20000,formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,departureLocalMs:12*3600000,returnLocalMs:12*3600000+360000,travelMs:10000,publicWaitMs:120000,routeUnits:280,pace:28,phase:'公共步行',pathPoints:[[x,y],[x+280,y]],originAnchor:{type:'街区公共步行点',confirmedHome:false},destination:{type:'public-visit',name:'公共入口',confirmedAssignment:false,confirmedEnrollment:false,confirmedPurchase:false},cosmetic:{color:'#617e72',hair:i%6},committedRoutine:{source:'formal-committed-routine-visual-v1',activity:'social',label:'模拟社会活动（非实际到访）',asOfWorldMs:worldMs,tickHash:'e'.repeat(64),simulationOnly:true,actualLocation:false,rightsAuthority:false}}});
 const packet={ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,actualAttendanceAdded:0,scope,viewerScope:'fixture-viewer',viewerCid:'viewer-cid',viewerGeneration:1,viewport:{x:0,y:0},sceneDensityMode:'verified-activity-balanced-v1',modelPlans:plans};
 const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end('<!doctype html><html data-nation="63"><meta name="viewport" content="width=device-width,initial-scale=1"><canvas id="scene"></canvas></html>');return}
 if(u.pathname==='/api/world/world63/society'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(packet));return}
 const f=resolve(root,u.pathname.replace(/^\/world63-assets\//,''));if(!f.startsWith(resolve(root)+sep)||!(/\.(?:m?js)$/.test(f)))throw Error('invalid fixture path');res.writeHead(200,{'Content-Type':'application/javascript'});res.end(await readFile(f));
 }catch{res.writeHead(404);res.end('not found')}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>{server.closeAllConnections();server.close()});
 const browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args.filter(x=>!['--disable-web-security','--allow-running-insecure-content','--disable-frame-rate-limit','--disable-gpu-vsync'].includes(x))});t.after(()=>browser.close());
 const viewports=process.env.DENSITY_VIEWPORT==='mobile'?[{width:390,height:844}]:[{width:1280,height:800}];
 const results=[];for(const viewport of viewports){const page=await browser.newPage({viewport,isMobile:viewport.width<500,hasTouch:viewport.width<500}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)console.log('fixture HTTP',r.status(),r.url())});page.on('requestfailed',r=>console.log('fixture failed',r.url(),r.failure()?.errorText));
  page.on('console',m=>console.log(m.text()));await page.goto('http://127.0.0.1:'+server.address().port);await page.bringToFront();
  const result=await page.evaluate(async({worldMs,viewerScope,viewerCid,viewport})=>{
   console.log('density fixture begin imports');const {createFormalLocalSceneOverlay}=await import('/world63-assets/city2d-formal-local-scene-overlay.js');console.log('density overlay loaded');const {figure}=await import('/world63-assets/city2d-art.js');console.log('density figure loaded');
   const canvas=document.querySelector('#scene');canvas.width=viewport.width;canvas.height=viewport.height;const ctx=canvas.getContext('2d');
   async function run(dense){const overlay=createFormalLocalSceneOverlay({fetcher:async(...args)=>{const r=await fetch(...args);if(dense)return r;const p=await r.json();delete p.sceneDensityMode;p.modelPlans=p.modelPlans.slice(0,12);return Response.json(p)}});let max=0,draws=[],intervals=[],last=null,start=performance.now(),frames=0,duplicates=0;
   await new Promise(resolve=>{function frame(t){if(last!==null)intervals.push(t-last);last=t;
    const at=performance.now(),actors=overlay.update({active:true,actorScope:viewerScope,readScope:viewerScope,cid:viewerCid,generation:1,worldVersion:2,worldMs:worldMs+1000+Math.max(0,t-start),x:0,y:0,topology:1,viewportWidth:viewport.width,viewportHeight:viewport.height});
    ctx.clearRect(0,0,canvas.width,canvas.height);for(const q of actors){const began=performance.now();figure(ctx,canvas.width/2+q.x*.5,canvas.height/2+q.y*.5,q.color,q.step,false,q.dir,q);overlay.observeRenderCost(performance.now()-began)}
    if(new Set(actors.map(q=>q.registeredCid)).size!==actors.length)duplicates++;
    max=Math.max(max,actors.length);draws.push(performance.now()-at);frames++;if(frames%25===0)console.log('density frames '+frames+' max '+max);if(frames>=105)resolve();else requestAnimationFrame(frame)}requestAnimationFrame(frame)});
   const pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)],status=overlay.status();return {viewport,max,frames,p50RenderMs:pct(draws,.5),p95RenderMs:pct(draws,.95),p50FrameMs:pct(intervals,.5),p95FrameMs:pct(intervals,.95),budget:status.budget,sceneWorkMs:status.sceneWorkMs,plans:status.plans,committedPlans:status.committedPlans,duplicates}}const baseline=await run(false),dense=await run(true);return {baseline,dense,renderMedianDeltaMs:dense.p50RenderMs-baseline.p50RenderMs,renderP95DeltaMs:dense.p95RenderMs-baseline.p95RenderMs};
  },{worldMs,viewerScope:packet.viewerScope,viewerCid:packet.viewerCid,viewport});
  assert.deepEqual(errors,[]);assert.equal(result.baseline.plans,12);assert.equal(result.dense.plans,48);assert.equal(result.dense.committedPlans,48);assert.equal(result.dense.duplicates,0);assert.ok(result.dense.max>=12);assert.ok(result.dense.max<=(viewport.width<500?24:48));results.push(result);console.log(JSON.stringify(result));await page.close();
 }
 assert.equal(results.length,1);t.diagnostic(JSON.stringify({actualChromium:true,actualSamplerAndFigure:true,syntheticPerformanceFixture:true,results,productionWrites:0}));
});
