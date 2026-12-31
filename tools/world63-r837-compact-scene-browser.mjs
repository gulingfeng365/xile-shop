// Exact R837 public overlay/renderer/shell test in a real isolated Chromium.
// No live map, account, real person or production endpoint. Synthetic packet only.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {transformOverlay} from './world63-r832-selected-compact-activity.mjs';
import {R837_COMPACT_SCENE_PINS} from './world63-r837-selected-compact-activity-repin.mjs';
const require=createRequire(import.meta.url);
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const data=s=>'data:text/javascript;base64,'+Buffer.from(s,'utf8').toString('base64');
const rendererPin='d754859447f53992930b96cb53c69117e6f69ecc9212b7de163b656b2e818a4f';
export async function runR837CompactSceneBrowser({overlay,renderer,shell,chromiumExecutable,playwright}={}){
 const pins=R837_COMPACT_SCENE_PINS.assets;
 assert.equal(sha(overlay),pins.find(a=>a.name==='/city2d-formal-local-scene-overlay.js').parent);
 assert.equal(sha(renderer),rendererPin);
 assert.equal(sha(shell),pins.find(a=>a.name==='/open-world.html').parent);
 const after=transformOverlay(overlay);assert.equal(sha(after),pins.find(a=>a.name==='/city2d-formal-local-scene-overlay.js').candidate);
 assert.equal(transformOverlay(after,true),overlay);
 const importRef='./city2d-formal-local-scene-render.js?v=formal-scene-v5',rendererURL=data(renderer);
 const replaceImport=s=>{assert.equal(s.split(importRef).length,2);return data(s.replace(importRef,rendererURL))};
 const oldURL=replaceImport(overlay),nextURL=replaceImport(after);
 const output=[...shell.matchAll(/<output\b[^>]*id="formalSceneStatus"[^>]*>\s*<\/output>/g)];assert.equal(output.length,1);
 const {chromium}=playwright??require('playwright'),browser=await chromium.launch({executablePath:chromiumExecutable||undefined,headless:true});
 const report=[];
 try{for(const [width,height]of [[1363,936],[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
  const page=await context.newPage();let blockedNetwork=0,errors=[];
  await context.route('**/*',r=>{blockedNetwork++;return r.abort()});page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.setContent('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="map" style="position:relative;width:100%;height:90vh;background:#d3d8cc">'+output[0][0]+'</div>');
   const result=await page.evaluate(async({oldURL,nextURL,rendererURL})=>{
    const old=await import(oldURL),next=await import(nextURL),{sampleFormalVisualPlan}=await import(rendererURL);
    const DAY=86400000,depart=12*3600000,wm=20000*DAY-28800000+depart+2500,scope={worldVersion:3,worldMs:wm,epochAt:wm-10000,epochId:'synthetic-fixture',sceneRevision:1,topologyRevision:2,scheduleOffsetMs:0};
    const evidence={source:'formal-compact-model-activity-evidence-v1',status:'committed-at-processed-cursor',modelIntent:'livelihood_planning',asOfWorldMs:wm-1000,simulationOnly:true,actualPresence:false,rightsAuthority:false};
    const plan={source:'admitted-npc-model-scene-v1',formalPresence:false,formalResidence:false,formalAssignment:false,formalPurchase:false,registeredCid:'npc-cid-'+ 'a'.repeat(64),registeredGeneration:1,ordinal:1,epochId:scope.epochId,epochAt:scope.epochAt,worldVersion:3,sceneRevision:1,topologyRevision:2,calendarDay:20000,scheduleOffsetMs:0,pathPoints:[[0,0],[100,0]],routeUnits:100,travelMs:5000,pace:20,publicWaitMs:120000,departureLocalMs:depart,returnLocalMs:depart+250000,originAnchor:{type:'街区公共步行点'},destination:{type:'public-visit',name:'公共入口'},phase:'场景计划',originCity:0,originDistrict:'fixture',admissionRange:'append',compactActivityEvidence:evidence};
    const forged={...plan,ordinal:2,registeredCid:'npc-cid-'+'b'.repeat(64),compactActivityEvidence:{...evidence,actualPresence:true}},packet={ok:true,available:true,source:'formal-npc-visual-viewport-v1',formalPresence:false,writes:0,actualAttendanceAdded:0,addedPopulation:0,viewerScope:'viewer',viewerCid:'player',viewerGeneration:1,scope,viewport:{x:0,y:0},modelPlans:[plan,forged]};
    const input={active:true,actorScope:'viewer',cid:'player',generation:1,readScope:'viewer',worldVersion:3,worldMs:wm,x:0,y:0,topology:'fixture'},calls={old:0,next:0};
    const make=(mod,k)=>mod.createFormalLocalSceneOverlay({fetcher:async()=>{calls[k]++;return Response.json(packet)},now:()=>0,schedule:()=>1,cancel:()=>{}});
    const a=make(old,'old'),b=make(next,'next');a.update(input);b.update(input);await new Promise((resolve,reject)=>{const deadline=performance.now()+2000;const settled=()=>{if(!a.status().pending&&!b.status().pending)return resolve();if(performance.now()>=deadline)return reject(Error('isolated response did not settle'));requestAnimationFrame(settled)};settled()});
    const oldOut=a.update(input),newOut=b.update(input),status=b.status(),readout=document.getElementById('formalSceneStatus');
    readout.hidden=false;readout.textContent=next.formatFormalLocalSceneStatus(status,newOut.length,newOut.filter(s=>s.admissionRange==='append').length);
    await new Promise(r=>requestAnimationFrame(r));const rect=readout.getBoundingClientRect(),render=sampleFormalVisualPlan(plan,scope);
    const result={browser:navigator.userAgent,oldLabel:old.formatFormalLocalSceneStatus(a.status(),oldOut.length),newLabel:readout.textContent,labelShown:rect.width>0&&rect.height>0&&getComputedStyle(readout).visibility==='visible',oldPose:oldOut.map(p=>[p.ordinal,p.x,p.y]),newPose:newOut.map(p=>[p.ordinal,p.x,p.y]),independentRendererPose:[render?.x,render?.y],activity:newOut[0]?.activity,forgedEvidence:!!newOut[1]?.compactActivityEvidence,evidenceCount:status.compactActivityPlans,unknownCount:status.compactActivityUnknown,noAuthority:newOut.every(p=>p.formalPresence===false&&p.interactable===false&&p.solid===false)};
    const moved=b.update({...input,worldVersion:4});result.historical=moved[0]?.compactActivityEvidence?.status;
    const cleared=b.update({...input,actorScope:'other',readScope:'other',cid:'other'});result.clearLength=cleared.length;result.clearCount=b.status().compactActivityPlans;result.syntheticReads=calls;
    return result;
   },{oldURL,nextURL,rendererURL});
   assert.equal(result.labelShown,true);assert.match(result.newLabel,/已提交模型活动 1 \/ 2（未知 1）/);assert.doesNotMatch(result.oldLabel,/已提交模型活动/);assert.match(result.newLabel,/非正式在场、住所或岗位/);assert.deepEqual(result.oldPose,result.newPose);assert.deepEqual(result.newPose,[[1,50,0],[2,50,0]]);assert.deepEqual(result.independentRendererPose,[50,0]);assert.match(result.activity,/已提交模型：生计筹划（非就业）/);assert.equal(result.forgedEvidence,false);assert.equal(result.evidenceCount,1);assert.equal(result.unknownCount,1);assert.equal(result.noAuthority,true);assert.equal(result.historical,'committed-historical');assert.equal(result.clearCount,0);assert.equal(result.clearLength,0);assert.deepEqual(errors,[]);assert.equal(blockedNetwork,0);
   report.push({width,height,...result,blockedNetwork,productionWrites:0});
  }finally{await context.close()}
 }}finally{await browser.close()}
 return report;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const dir=process.env.XILE_R837_FIXTURE_DIR;if(!dir)throw Error('XILE_R837_FIXTURE_DIR exact public raw R837 assets required');
 const read=n=>readFileSync(path.join(dir,n),'utf8');
 console.log(JSON.stringify(await runR837CompactSceneBrowser({overlay:read('city2d-formal-local-scene-overlay.js'),renderer:read('city2d-formal-local-scene-render.js'),shell:read('open-world.html'),chromiumExecutable:process.env.XILE_UI_BROWSER}),null,2));
}
