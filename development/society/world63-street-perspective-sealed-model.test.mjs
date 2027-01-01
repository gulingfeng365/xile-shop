import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';
const FIXTURE=process.env.XILE_ANON_STREET_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,target=1805046630409,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
function fixtures(dir=FIXTURE){
 const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')),byName={},objects=new Map();for(const [k,v] of Object.entries(meta)){const data=readFileSync(join(dir,k+'.bin'));assert.equal(data.length,v.len);assert.equal(sha(data),v.sha);byName[k]={...v,data};objects.set(v.key,data)}
 return {meta,byName,objects}
}
function storage(f,mutate){
 const reads=[];return {reads,archive:{async get(key){reads.push(key);const b=mutate?.(key)??f.objects.get(key);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}}}
}

import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../site/city2d-rebuild-services.js';
import {readStreetProjection} from '../map-versioning/rebuild/population/scene.mjs';
const qms=target+1000,scopeId='local-test';
function fixture(lotId='xlb-yd-xl-xlc-main-0001-10zz'){
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root)));
 // Both source bundles are immutable: never use the current-map geometry
 // with an unrelated revision just to make a replay pass.
 const districtSha=pin.manifestDigest==='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'
  ?'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'
  :'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4';
 assert.equal(sha(bytes),districtSha);
 const dm=openDistrict(JSON.parse(bytes)),lot=dm.locate(lotId),floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)};
 const subject={cid:'isolated-cid',generation:1,epochId,epochAt},actor={verified:true,scope:scopeId,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:qms,paused:false,rate:50},record:{scope:scopeId,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
 const view={pin,districtAt:()=>district,district:async()=>dm,locate:async id=>dm.locate(id)},archive=storage(fixtures()),checks=[];
 let materialized=false;
 const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive.archive,WORLD63_NATIONAL_LIFE_INPUTS:archive.archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:materialized?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
 const call=(o=actor,next=o,b={mode:'live-v1'})=>readStreetProjection({env,context:{ownerScope:scopeId},body:b,owner:o,view,recheck:async()=>next});
 return {pin,dm,lot,floor,actor,view,call,env,archive,checks,materialize:()=>materialized=true};
}

import {createStreetPopulation} from '../../site/city2d-rebuild-population.js';
import {createRebuildWorld,districtWindow} from '../../site/city2d-rebuild-world.js';
import {region,simulate} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {perspectiveView} from '../../site/city2d-perspective.js';
import {blocker} from '../../site/city2d-geometry.js';
import {figure as actualFigure} from '../../site/city2d-art.js';
const settle=()=>new Promise(r=>setImmediate(r));
async function scene(lotId){
 const f=fixture(lotId),bytes=readFileSync(process.env.REBUILD_DISTRICT),raw=JSON.parse(bytes),legacy=new Set(raw.legacy.map(r=>r[0]));
 const map={pin:()=>f.pin,view:()=>({manifest:{directory:{digest:f.pin.manifestDigest}},isLegacy:id=>legacy.has(id)}),district:async id=>{assert.equal(id,district);return f.dm},subscribe(){}};
 const w=createRebuildWorld(map),world=w.install(expand(region(simulate(0)),0,()=>{}),()=>{}),viewer=f.lot.sidewalk;
 assert.deepEqual(districtWindow(...viewer),[district]);await w.ensure(...viewer);const ground=w.ground();
 // Actual authenticated floor owner simulation switched to its existing
 // original measured pedestrian street pose, no cross-actor data.
 const street={...f.actor,record:{...f.actor.record,ground:{pose:{pin:f.pin,scene:'street',district,point:viewer}}}};
 const packet=await f.call(street,street);assert.ok(packet.ok&&packet.available&&packet.plans.length);
 const sight=(x,y,u,v)=>{const count=Math.ceil(Math.hypot(u-x,v-y)/9);for(let k=1;k<count;k++)if(blocker('street',x+(u-x)*k/count,y+(v-y)*k/count,world))return false;return true};
 let calls=0,stamp=0,activeScope=scopeId;
 const session={get scope(){return activeScope},pin:f.pin,map:{view:()=>({pin:f.pin,districtAt:()=>district})},scene:()=> 'street',world:{ground:()=>ground},population:async()=>{calls++;return packet}};
 const pop=createStreetPopulation(session,{now:()=>stamp}),sample=(x,y,t)=>pop.sample({active:true,x,y,worldMs:t});sample(...viewer,qms);await settle();
 let chosen=null;
 // Choose one genuinely visible original model, and a lawful nearby
 // viewpoint from its actual measured sidewalk route. Never alter the
 // original packet, actor ID, phase or route.
 for(let t=qms;t<=target+280000&&!chosen;t+=1000){
  const rows=sample(...viewer,t);
  for(const p of rows){
   if(!world.at(p.x,p.y)?.rebuild||!ground.clear([p.x,p.y],[p.x,p.y]))continue;
   const candidates=[viewer,...[96,144,192].flatMap(d=>[[p.x+d,p.y],[p.x-d,p.y],[p.x,p.y+d],[p.x,p.y-d]])];
   for(const q of candidates){
    const d=Math.hypot(p.x-q[0],p.y-q[1]);
    if(d<70||d>400||Math.hypot(q[0]-viewer[0],q[1]-viewer[1])>420||!world.at(...q)?.rebuild?.onFootway(...q)||!ground.clear(q,q)||!sight(...q,p.x,p.y))continue;
    if(!sample(...q,t).some(r=>r.id===p.id))continue;
    chosen={p,viewer:q,t};break;
   }
   if(chosen)break;
  }
 }
 assert.ok(chosen,'actual verified original model and a clear signed sidewalk within the approved owner viewport');assert.equal(calls,1);
 return {...f,w,world,ground,packet,pop,sample,sight,chosen,calls:()=>calls,setScope:x=>activeScope=x};
}
function harness(f,viewer,heading){
 const labels=[],figures=[];let ctx;
 const target={globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),measureText:()=>({width:60}),fillText(s,...args){labels.push([s,...args]);},strokeText(){}};
 ctx=new Proxy(target,{get(o,k){return k in o?o[k]:()=>{}},set(o,k,v){o[k]=v;return true}});
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:390,height:844}),dataset:{}};globalThis.devicePixelRatio=1;
 let pos=viewer,occluded=false,view=perspectiveView(canvas,{initial:heading,figure(...args){figures.push({style:args[7],dir:args[6]});actualFigure(...args)},canSee:(u,v)=>!occluded&&f.sight(...pos,u,v)});
 function frame(t,rows,history=false,people=[]){labels.length=0;figures.length=0;const result=view.frame({x:pos[0],y:pos[1],room:'street',world:f.world,people,props:[],streetModels:rows,streetModelsHistorical:history,night:false,t});return {result,labels:labels.slice(),figures:figures.slice(),count:Number(canvas.dataset.sealedStreetModelCount??0)}}
 return {frame,view,canvas,position:p=>pos=p,occluded:v=>occluded=v};
}
test('actual existing authenticated anonymous sealed model drawn in ordinary first-person street, same source sample and visibility, no added read',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=await scene(),{p,viewer,t}=f.chosen,heading=Math.atan2(p.y-viewer[1],p.x-viewer[0]),s=harness(f,viewer,heading),rows=f.sample(...viewer,t);
 const first=s.frame(100,rows);assert.ok(first.figures.some(q=>q.style?.id===p.id),'already authorized exact model must render in real first-person view, not only overhead');
 assert.ok(first.labels.some(q=>q[0]==='模型投影'));assert.ok(first.result?.sealedStreetCount>=1&&first.count===first.result.sealedStreetCount);
 s.view.turn(.2);const turned=s.frame(150,rows),actor=turned.figures.find(q=>q.style?.id===p.id);assert.ok(actor);
 const [dx,dy]=p.visualTravel,side=-Math.sin(heading+.2)*dx+Math.cos(heading+.2)*dy;
 assert.equal(actor.dir,Math.abs(side)<=Math.hypot(dx,dy)*.075?0:Math.sign(side),'actual ordinary figure faces the new projected path tangent');assert.equal(actor.style.step,p.step);
 assert.equal(f.calls(),1);console.log(JSON.stringify({trueModel:p.id,verifiedViewer:viewer,measuredFootpoint:[p.x,p.y],sourceSeal:f.packet.sealSequence,drawn:first.count,formalPresence:false,sourceOwnerReads:1}));
});


test('actual same model follows camera, does not paint through a measured building, and exact off/invalid identity remove it before next normal paint',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=await scene(),{p,viewer,t}=f.chosen,heading=Math.atan2(p.y-viewer[1],p.x-viewer[0]),s=harness(f,viewer,heading),rows=f.sample(...viewer,t);
 assert.ok(s.frame(100,[p]).figures.some(q=>q.style?.id===p.id));
 s.view.turn(Math.PI);const back=s.frame(150,[p]);assert.equal(back.count,0);assert.equal(back.figures.length,0);assert.ok(!back.labels.some(q=>q[0]==='模型投影'));
 s.view.turn(-Math.PI);assert.equal(s.frame(200,[p,p]).count,1,'same ID never rendered twice');
 // Find an actual other legal public sidewalk within the same authenticated
 // centre where a measured building interrupts the exact line of sight.
 function wallModel(g){
  const [cx,cy]=g.packet.viewport,blocks=g.dm.around([cx-500,cy-500,1000,1000]),candidates=[];
  for(const b of blocks){for(const l of b.lots)candidates.push(l.sidewalk,l.point);
   for(const r of b.walks){const horizontal=r[2]>r[3],n=Math.ceil(Math.max(r[2],r[3])/48);for(let i=0;i<=n;i++)candidates.push(horizontal?[r[0]+r[2]*i/n,r[1]+r[3]/2]:[r[0]+r[2]/2,r[1]+r[3]*i/n])}}
  const own=candidates.filter(q=>Math.hypot(q[0]-cx,q[1]-cy)<=420&&g.world.at(...q)?.rebuild&&g.ground.clear(q,q));
  for(let ms=qms;ms<target+300000;ms+=1000)for(const plan of g.packet.plans){
   const model=sampleAnonymousCurrentStreetPlan(plan,g.packet,ms);if(!model||!g.ground.clear([model.x,model.y],[model.x,model.y]))continue;
   const pos=own.find(q=>Math.hypot(q[0]-model.x,q[1]-model.y)>80&&Math.hypot(q[0]-model.x,q[1]-model.y)<470&&!g.sight(...q,model.x,model.y));
   if(pos)return {blocked:pos,blockedModel:model};
  }
  return null;
 }
 let wallFixture=f,wall=wallModel(f);
 if(!wall){wallFixture=await scene('xlb-yd-xl-xlc-main-0001-1197');wall=wallModel(wallFixture)}
 assert.ok(wall,'actual measured building interrupts one genuine authorized model route at the authenticated viewport');
 const {blocked,blockedModel}=wall,hidden=harness(wallFixture,blocked,Math.atan2(blockedModel.y-blocked[1],blockedModel.x-blocked[0]));
 const occluded=hidden.frame(100,[blockedModel]);assert.equal(occluded.count,0);assert.equal(occluded.figures.length,0);assert.ok(!occluded.labels.some(q=>q[0]==='模型投影'));
 let nearby,nearModel,nearTime;
 for(let ms=t;ms<target+300000&&!nearby;ms+=1000)for(const plan of f.packet.plans){
  const q=sampleAnonymousCurrentStreetPlan(plan,f.packet,ms);if(!q)continue;
  const v=[[q.x,q.y+20],[q.x,q.y-20],[q.x+20,q.y],[q.x-20,q.y]].find(v=>Math.hypot(v[0]-f.packet.viewport[0],v[1]-f.packet.viewport[1])<=420&&f.world.at(...v)?.rebuild?.onFootway(...v)&&f.ground.clear(v,[q.x,q.y])&&f.sight(...v,q.x,q.y));
  if(v){nearby=v;nearModel=q;nearTime=ms;break}
 }
 assert.ok(nearby&&nearModel&&f.sample(...nearby,nearTime).some(q=>q.id===nearModel.id));
 const near=harness(f,nearby,Math.atan2(nearModel.y-nearby[1],nearModel.x-nearby[0])).frame(100,[nearModel]);assert.equal(near.count,1);assert.equal(near.figures.length,0,'near model does not cover main camera');assert.ok(near.labels.some(q=>q[0]==='模型投影'));
 const bad=[{...p,formalPresence:true},{...p,interactable:true},{...p,solid:true},{...p,source:'other'},{...p,id:'registered-real-id'}];
 assert.equal(s.frame(230,bad).count,0);
 assert.equal(s.frame(260,[p]).count,1);
 f.pop.setMode('off');const empty=f.sample(...viewer,nearTime);assert.deepEqual(empty,[]);
 const off=s.frame(261,empty);assert.equal(off.count,0,'authoritative source removal repaints within old throttle');assert.equal(off.figures.length,0);assert.ok(!off.labels.some(q=>q[0]==='模型投影'));
 assert.ok(s.frame(262,empty).result===undefined,'stable empty view does not bypass ordinary renderer cadence');
 assert.equal(f.calls(),1);
 console.log(JSON.stringify({sameOriginalModel:p.id,actualOccludedViewer:blocked,actualOccludedFootpoint:[blockedModel.x,blockedModel.y],occludedCount:0,nearCount:1,duplicateCount:1,offCount:0,formalWrites:0,sourceOwnerReads:1}));
});

import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';import {npcSceneSample} from '../../site/city2d-routine.js';
test('separate actual local artwork and historical sealed models keep distinct nonformal labels and no interactive registration',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=await scene(),{p,viewer}=f.chosen;
 const street={...f.actor,record:{...f.actor.record,ground:{pose:{pin:f.pin,scene:'street',district,point:f.lot.sidewalk}}}};
 const historic=await f.call(street,street,{mode:'historical-v1'});assert.ok(historic.ok&&historic.available);
 const model=historic.plans.map(q=>sampleAnonymousCurrentStreetPlan(q,historic,historic.sealAsOfWorldMs)).filter(Boolean).find(q=>q.id===p.id);
 assert.ok(model&&model.step===0,'original historical model sealed instant, never a fabricated later position');
 const historyViewer=[model.x,model.y+144];assert.ok(f.ground.clear(historyViewer,[model.x,model.y]));assert.ok(f.sight(...historyViewer,model.x,model.y));
 const s=harness(f,historyViewer,-Math.PI/2);const history=s.frame(100,[model],true);assert.equal(history.count,1);assert.ok(history.labels.some(q=>q[0]==='历史快照'));assert.ok(!history.labels.some(q=>q[0]==='模型投影'));
 // Existing ordinary artwork uses its original deterministic measured-door
 // schedule and is not part of the sealed-model count.
 const ground=f.ground,local=createRebuildWalkers({ground,pin:f.pin}),clock=npcSceneSample(target),hour=ms=>Math.floor(((ms+576000)%1728000+1728000)%1728000/72000);
 const measuredTiles=new Map(),[vx,vy]=[7889016,8451248];for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const tile=f.world.at(vx+840*i,vy+720*j);if(tile?.rebuild)measuredTiles.set(tile.key,tile)}
 let localModel=null,localViewer=null;
 for(let k=0;k<3000&&!localModel;k++){
  const ms=clock.artMs+k*200;for(const tile of measuredTiles.values())for(const q of local.sample(tile,ms,hour(ms),1)){
   const qv=[[q.x,q.y+144],[q.x,q.y-144],[q.x+144,q.y],[q.x-144,q.y]].find(v=>f.world.at(...v)?.rebuild?.onFootway(...v)&&ground.clear(v,[q.x,q.y])&&f.sight(...v,q.x,q.y));
   if(qv){localModel=q;localViewer=qv;break}
  }
 }
 assert.ok(localModel&&localModel.modelOnly&&!localModel.formalPresence);
 const localFrame=harness(f,localViewer,Math.atan2(localModel.y-localViewer[1],localModel.x-localViewer[0])).frame(100,[],false,[localModel]);assert.equal(localFrame.count,0);assert.equal(localFrame.result.streetArtworkModelCount,1);assert.ok(localFrame.labels.some(q=>q[0]==='街区模型'));assert.ok(!localFrame.labels.some(q=>q[0]==='模型投影'));
});


test('real authenticated street sample loses first-person visibility immediately on viewer scope change or actual original seal expiry',{skip:!FIXTURE,timeout:60000},async()=>{
 for(const condition of ['scope','expired']){
  const f=await scene(),{p,viewer,t}=f.chosen,s=harness(f,viewer,Math.atan2(p.y-viewer[1],p.x-viewer[0]));
  const first=s.frame(100,f.sample(...viewer,t));assert.ok(first.count>0);
  if(condition==='scope')f.setScope('foreign-viewer');
  const gone=f.sample(...viewer,condition==='scope'?t:f.packet.sealAsOfWorldMs+300001);
  assert.deepEqual(gone,[]);const cleared=s.frame(101,gone);assert.equal(cleared.count,0);assert.equal(cleared.figures.length,0);assert.ok(!cleared.labels.some(q=>q[0]==='模型投影'));
  assert.equal(f.calls(),1,'no replacement source read on scope loss or expiry');
 }
});

test('host uses one already-authorized projection sample and separate perspective model rows, with actual camera-specific visibility feedback',()=>{
 const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const start=src.indexOf('let perspectiveStreetModels=[]'),end=src.indexOf('canvas.dataset.formalLocalSceneCount=',start);assert.ok(start>0&&end>start);
 const section=src.slice(start,end);assert.equal((section.match(/population\.sample\(/g)||[]).length,1);
 assert.match(section,/validatedStreetIds\.add\(q\.id\);\s*if\(perspective\)\{perspectiveStreetModels\.push\(q\);continue;\}/);
 assert.doesNotMatch(section,/crowd\.push|interactivePeople\.push/);
 assert.match(section,/if\(!perspective\)\{population\.rendered\(painted\.length\)/);
 assert.match(src,/streetModels:perspectiveStreetModels,streetModelsHistorical:perspectiveStreetModelsHistorical/);
 assert.match(src,/Number\.isSafeInteger\(modelPaint\?\.sealedStreetCount\)[\s\S]*?rebuilt\.population\.rendered\(modelPaint\.sealedStreetCount\)/);
});

import { createRequire } from 'node:module';
import {preparePerspectiveStreetModels,queuePerspectiveStreetModels} from '../../site/city2d-perspective-model-layer.js';
import {heightFactor,groundPitch} from '../../site/city2d-projection.js';
import {metre} from '../../site/city2d-grid.js';
const require=createRequire(import.meta.url);
let native;try{native=require('@napi-rs/canvas')}catch{}

test('actual first-person panorama never counts completely clipped authenticated anonymous models as visible', {skip:!FIXTURE||!native,timeout:60000},async()=>{
 const f=await scene(),{p,viewer,t}=f.chosen,scope=preparePerspectiveStreetModels([p],'street'),w=390,h=844,lens=Math.min(w*.91,h*1.28),rise=heightFactor(groundPitch),eye=1.56*metre;
 assert.ok(f.sample(...viewer,t).some(q=>q.id===p.id));assert.equal(f.calls(),1);assert.ok(f.sight(...viewer,p.x,p.y));
 function frame(heading){
  const canvas=native.createCanvas(w,h),ctx=canvas.getContext('2d'),queue=[],c=Math.cos(heading),s=Math.sin(heading),[x,y]=viewer;
  const view=(u,v,z)=>[-s*(u-x)+c*(v-y),z-eye,c*(u-x)+s*(v-y)],project=([side,up,depth])=>[w*.5+side*lens/depth,h*.45-up*lens/depth];
  const drawn=queuePerspectiveStreetModels(scope,{view,project,canSee:(u,v)=>f.sight(x,y,u,v),figure:actualFigure,ctx,queue,w,h,lens,rise,heading,people:[],x,y});
  for(const q of queue)q.draw();
  const data=ctx.getImageData(0,0,w,h).data;let pixels=0;for(let i=3;i<data.length;i+=4)if(data[i])pixels++;
  return {base:project(view(p.x,p.y,0)),scale:lens/view(p.x,p.y,0)[2]/rise,pixels,drawn:drawn()};
 }
 const facing=Math.atan2(p.y-viewer[1],p.x-viewer[0]);let blank=null,partial=null;const examples=[];
 for(const offset of [0,.45,.50,.55,.6,.65,.70,.75,.78,-.45,-.50,-.55,-.6,-.65,-.70,-.75,-.78]){
  const r=frame(facing+offset);examples.push([offset,r]);if(r.pixels===0&&r.drawn>0)blank={offset,...r};if(r.pixels>0&&r.drawn===1&&(r.base[0]<0||r.base[0]>w))partial={offset,...r};
 }
 console.log(JSON.stringify({id:p.id,view:viewer,foot:[p.x,p.y],blank,partial,examples}));
 assert.ok(partial,'real same model must still render when partially visible at an edge');
 for(const offset of [-.55,.55]){const r=examples.find(([a])=>a===offset)[1];assert.ok(r.pixels>0&&r.drawn===1,'both genuine partial silhouette edges are preserved');}
 for(const offset of [-.6,.6]){const r=examples.find(([a])=>a===offset)[1];assert.equal(r.pixels,0);f.pop.rendered(r.drawn);assert.ok(f.pop.ambient(),'clipping every pixel cannot suppress legitimate local visual fallback');}
 f.pop.rendered(examples[0][1].drawn);assert.equal(f.pop.ambient(),false,'visible authorised sealed model still suppresses new local departures');
 assert.equal(blank,null,'no pixels painted must not suppress nearby local walking visual fallback');
});

import {camera,streetBearing} from '../../site/city2d-orbit.js';
import {upright as stand} from '../../site/city2d-projection.js';
test('actual overhead sealed model culls wholly offscreen artwork while preserving native CJK edge pixels', {skip:!FIXTURE||!native,timeout:60000}, async()=>{
 if(process.env.XILE_NATIVE_CJK_FONT)assert.ok(native.GlobalFonts.registerFromPath(process.env.XILE_NATIVE_CJK_FONT,'sans-serif'));
 const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');assert.match(src,/if\(!contact&&population\.artworkInViewport\?\.\(ctx,q,sx,w,scale,cam\.a,historical,sy,h\)===false\)continue;\s*painted\.push\(q\);/);
 const f=await scene(),{p,viewer,t}=f.chosen,w=390,h=844,[x,y]=viewer,base=Math.min(2.15,Math.max(w/840,h/560,.93));
 assert.ok(f.sample(...viewer,t).some(q=>q.id===p.id));assert.equal(f.calls(),1);
 function frame(index,zoom){
  const canvas=native.createCanvas(w,h),ctx=canvas.getContext('2d'),scale=Math.max(base*zoom,Math.max(w/1280,h/960)),angle=streetBearing(index),cam=camera(angle,x,y,w,h,scale,w/2-x*scale,h/2-y*scale,index===0);
  cam.apply(ctx);
  const sx=cam.sx+((p.x-x)*Math.cos(cam.a)-(p.y-y)*Math.sin(cam.a))*scale;
  const sy=cam.sy+((p.x-x)*Math.sin(cam.a)+(p.y-y)*Math.cos(cam.a))*scale*cam.pitch;
  const historical=false,contact=null;
  const counted=f.pop.inViewport(sx,sy,w,h,scale)&&(contact||f.pop.artworkInViewport?.(ctx,p,sx,w,scale,cam.a,historical,sy,h)!==false);
  // Always paint to measure whether the real original art/label would show.
  ctx.save();ctx.translate(x,y);stand(ctx);ctx.scale(1,groundPitch);ctx.rotate(cam.a);ctx.translate(-x,-y);actualFigure(ctx,p.x,p.y,p.color||'#4d8079',p.step||0,false,p.dir,p);
  ctx.translate(p.x,p.y);stand(ctx);ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#fff8e5';ctx.fillStyle='#195d52';
  const text=ctx.measureText(p.activity),labelOverlap=sx<0?sx+(text.actualBoundingBoxRight+1.5)*scale:w-sx+(text.actualBoundingBoxLeft+1.5)*scale;
  ctx.strokeText(p.activity,0,-47);ctx.fillText(p.activity,0,-47);ctx.restore();
  const data=ctx.getImageData(0,0,w,h).data;let pixels=0;for(let i=3;i<data.length;i+=4)if(data[i])pixels++;
  return {index,zoom,sx,sy,scale,counted,pixels,labelOverlap};
 }
 const frames=[];for(let i=0;i<16;i++)for(const z of [.68,1,1.2,1.35,1.45,1.55])frames.push(frame(i,z));
 const incorrect=frames.filter(r=>r.counted&&!r.pixels),partial=frames.filter(r=>r.pixels&&r.counted&&(r.sx<0||r.sx>w||r.sy<0||r.sy>h));
 console.log(JSON.stringify({id:p.id,viewer,foot:[p.x,p.y],total:frames.length,incorrect,partial:partial.slice(0,4),valid:frames.filter(r=>r.pixels).length}));
 assert.ok(partial.length,'real partially clipped but visible pixels remain');assert.deepEqual(frames.filter(r=>r.pixels&&!r.counted),[],'no actual visible sprite or label may be clipped');// Native/Skia nation-coordinate affine rounding can differ by 2.3 CSS
 // pixels at this exact label-only boundary. Preserve uncertain <=4 CSS px
 // stroke overlap rather than clipping glyphs that a different browser
 // may actually render. All unambiguously offscreen rows must be rejected.
 if(process.env.XILE_NATIVE_CJK_FONT){assert.ok(incorrect.length<=1);for(const r of incorrect)assert.ok(r.labelOverlap>=0&&r.labelOverlap<=4);}
 else assert.deepEqual(incorrect,[],'completely clipped native artwork and label must not be counted');
 for(const r of frames.filter(r=>!r.pixels&&!r.counted)){f.pop.rendered(0);assert.ok(f.pop.ambient());}
 f.pop.rendered(Number(frames[0].counted));assert.equal(f.pop.ambient(),false);
});

test('verified pedestrians below the portrait or landscape frame do not suppress local street departures', {skip:!FIXTURE||!native,timeout:60000},async()=>{
 const f=await scene(),{p,t}=f.chosen;
 // Positions on the measured sidewalk of the signed Yinxing district.
 // Each remains in the original owner viewport, with a clear sight line.
 for(const [w,h,dx,dy,k,zooms] of [[390,844,-336,288,6,[1.35,1]],[896,320,-336,0,3,[1.2,.8]]]){
  const pos=[p.x+dx,p.y+dy];
  assert.ok(f.world.at(...pos)?.rebuild?.onFootway(...pos)&&f.ground.clear(pos,pos)&&f.sight(...pos,p.x,p.y));
  assert.ok(f.sample(...pos,t).some(q=>q.id===p.id));
  for(const [n,zoom] of zooms.entries()){
   const scale=Math.max(Math.min(2.15,Math.max(w/840,h/560,.93))*zoom,Math.max(w/1280,h/960)),a=streetBearing(k);
   const c=native.createCanvas(w,h).getContext('2d'),cam=camera(a,...pos,w,h,scale,w/2-pos[0]*scale,h/2-pos[1]*scale);
   cam.apply(c);const sx=cam.sx+(-dx*Math.cos(a)+dy*Math.sin(a))*scale,sy=cam.sy+(-dx*Math.sin(a)-dy*Math.cos(a))*scale*cam.pitch;
   assert.ok(f.pop.inViewport(sx,sy,w,h,scale));
   const counted=f.pop.artworkInViewport(c,p,sx,w,scale,a,false,sy,h);
   actualFigure(c,p.x,p.y,p.color,p.step,false,p.dir,p);
   c.save();c.translate(p.x,p.y);stand(c);c.font='bold 10px sans-serif';c.textAlign='center';
   c.lineWidth=3;c.strokeText(p.activity,0,-47);c.fillText(p.activity,0,-47);c.restore();
   const bytes=c.getImageData(0,0,w,h).data,pixels=bytes.some((v,i)=>i%4===3&&v!==0);
   assert.equal(pixels,Boolean(n),'test includes both no pixels and a visible original sprite/label');
   assert.equal(counted,pixels,'only real artwork may suppress the existing local schedule');
   f.pop.rendered(+counted);assert.equal(f.pop.ambient(),!pixels);
  }
 }
 assert.equal(f.calls(),1);
});

test('old and new overhead host adapters tolerate an independently cached module', {skip:!FIXTURE||!native,timeout:60000},async()=>{
 const f=await scene(),{p,viewer,t}=f.chosen;assert.ok(f.sample(...viewer,t).some(q=>q.id===p.id));
 const c=native.createCanvas(390,844).getContext('2d'),w=390,h=844,scale=(h/560)*1.55,angle=streetBearing(4),[x,y]=viewer;
 const cam=camera(angle,x,y,w,h,scale,w/2-x*scale,h/2-y*scale);cam.apply(c);
 const sx=cam.sx+((p.x-x)*Math.cos(cam.a)-(p.y-y)*Math.sin(cam.a))*scale;
 const {artworkInViewport:omitted,...compat}=f.pop;
 let legacy=compat;
 if(process.env.XILE_R992_OLD_POPULATION){
  assert.equal(sha(readFileSync(new URL(process.env.XILE_R992_OLD_POPULATION))),'798fdc3fc38e8a33d5c6a4663422d4f37d864001d84ddb22ddb4a689176ea69a');
  const old=await import(process.env.XILE_R992_OLD_POPULATION);legacy=old.createStreetPopulation({}, {enabled:true});
  assert.equal(typeof legacy.artworkInViewport,'undefined');
 }
 const oldHost=adapter=>adapter.inViewport(sx,422,w,h,scale);
 const newHost=adapter=>adapter.inViewport(sx,422,w,h,scale)&&adapter.artworkInViewport?.(c,p,sx,w,scale,angle,false)!==false;
 assert.equal(oldHost(legacy),true);assert.equal(oldHost(f.pop),true);
 assert.equal(newHost(legacy),true,'new host cached against old helper retains old broad envelope without TypeError');
 assert.equal(newHost(f.pop),false,'fresh helper performs exact clipping');assert.equal(f.calls(),1);
});
