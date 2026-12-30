import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';import {gzipSync} from 'node:zlib';
const FIXTURE=process.env.XILE_ANON_STREET_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,target=1805046630409,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:1});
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
import {projectSealedShopThreshold} from '../../site/city2d-sealed-shop-threshold.js';
const qms=target+1000,scopeId='local-test';
function fixture(dir=FIXTURE,lotId='xlb-yd-xl-xlc-main-0001-10zz',clockMs=qms){
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root))),knownDistrict={
  '83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee':'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4',
  '306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27':'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7'};
 assert.equal(sha(bytes),knownDistrict[pin.manifestDigest],'exact known signed district only');
 const dm=openDistrict(JSON.parse(bytes)),lot=dm.locate(lotId),floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)};
 const subject={cid:'isolated-cid',generation:1,epochId,epochAt},actor={verified:true,scope:scopeId,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:clockMs,paused:false,rate:50},record:{scope:scopeId,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
 const view={pin,districtAt:()=>district,district:async()=>dm,locate:async id=>dm.locate(id)},archive=storage(fixtures(dir)),checks=[];
 let materialized=false;
 const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive.archive,WORLD63_NATIONAL_LIFE_INPUTS:archive.archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:materialized?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
 const call=(o=actor,next=o,b={mode:'live-v1'})=>readStreetProjection({env,context:{ownerScope:scopeId},body:b,owner:o,view,recheck:async()=>next});
 return {pin,dm,lot,floor,actor,view,call,env,archive,checks,materialize:()=>materialized=true};
}

import {createFloorVisit} from '../../site/city2d-rebuild-floor.js';
import {createRetailModelVisitors} from '../../site/city2d-retail-model-visitors.js';
import {floorClear,clip} from '../../site/city2d-rebuild-physics.js';
import {metre} from '../../site/city2d-grid.js';
import * as T from '../../site/three-walk/vendor/three.module.min.js';
function harness(){
 const text=[],textures=[];
 function draw(...args){assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)))}
 const doc={defaultView:{devicePixelRatio:2},createElement(){
  const sheet={},c={canvas:sheet,scale:draw,save:draw,restore:draw,translate:draw,rotate:draw,
    beginPath:draw,rect:draw,roundRect:draw,clip:draw,fillRect:draw,fill:draw,ellipse:draw,
    fillText:(label,...args)=>{text.push(label);draw(...args)},createLinearGradient:()=>({addColorStop:draw})};
  sheet.getContext=()=>c;textures.push(sheet);return sheet
 }};
 const canvas={ownerDocument:doc,getBoundingClientRect:()=>({width:390,height:760}),addEventListener(){},removeEventListener(){},
  setPointerCapture(){},hasPointerCapture:()=>false,releasePointerCapture(){}};
 doc.fullscreenElement=canvas;
 const renderer={domElement:canvas,render(scene,camera){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);this.scene=scene;this.camera=camera},
  dispose:()=>assert.fail('host owns renderer')};
 return {doc,canvas,renderer,text,textures};
}
const settle=()=>new Promise(r=>setImmediate(r));
test('same genuine owner-read retail visitor stays at its verified public route footpoint in fullscreen, not a new resident',{skip:!FIXTURE,timeout:30000},async()=>{
 const f=fixture(),packet=await f.call();assert.ok(packet.retailStays.length);
 const visit=createFloorVisit({lot:f.lot}),pose=visit.pose(),s=harness();let mode='live-v1',room='floor',stamp=0,calls=0,activeVisit=visit;
 const session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},lot:()=>f.lot,scene:()=>room,floor:()=>activeVisit,population:async()=>{calls++;return packet}};
 const client=createRetailModelVisitors(session,{enabled:true,mode:()=>mode,now:()=>stamp}),sample=()=>client.sample({active:true,worldMs:qms,lot:f.lot,pose:activeVisit.pose()});
 assert.equal(sample().length,0);await settle();
 const models=sample(),ids=["anon-model-d005788167d202c3f267895e4ccd6c33a67d2abd9c1590a7ddde4068e51a05c2","anon-model-b6e20f9d33c4faced47a9097498cd87a10f24786171f3f743aa74cdda63fd792"];assert.deepEqual(models.map(q=>q.id),ids);const model=models[0];assert.ok(models.every(q=>q.formalPresence===false));
 activeVisit=createFloorVisit({lot:f.lot,point:[model.x-60,model.y]});assert.ok(activeVisit&&floorClear(pose.spec,pose.plan,[model.x-60,model.y],[model.x,model.y]));
 const eye=await activeVisit.first(s.canvas,{renderer:s.renderer,initial:0});
 assert.ok(eye.frame(models));let layer=s.renderer.scene.getObjectByName('sealed-retail-model-layer');
 assert.ok(layer,'fullscreen previously drops all genuine same-floor models despite valid source');
 assert.equal(eye.retailModelCount(),2);assert.deepEqual(layer.userData.modelIds,ids);assert.deepEqual(layer.userData.footpoints,models.map(q=>[q.x,q.y]));
 assert.ok(s.text.includes('非正式模型'),'explicit model label, never real customer');
 const scene=s.renderer.scene,body=layer.getObjectByName('sealed-retail-model-body'),head=layer.getObjectByName('sealed-retail-model-head'),foot=layer.getObjectByName('sealed-retail-model-foot');
 assert.ok(body&&head&&foot);assert.equal(body.count,2);assert.equal(foot.count,2);
 const matrix=new T.Matrix4(),pos=new T.Vector3();body.getMatrixAt(0,matrix);pos.setFromMatrixPosition(matrix);
 assert.ok(Math.abs(pos.x-model.x/metre)<1e-5&&Math.abs(pos.z-model.y/metre)<1e-5,'only native float32 matrix rounding');assert.ok(body.material.depthTest&&head.material.depthTest&&foot.material.depthTest);
 for(const sprite of layer.children.filter(v=>v.isSprite))assert.ok(sprite.material.depthTest);
 const center=new T.Vector3(model.x/metre,pos.y,model.y/metre),camera=s.renderer.camera.position.clone();
 const ray=new T.Raycaster(camera,center.clone().sub(camera).normalize(),0,camera.distanceTo(center)+.2);ray.camera=s.renderer.camera;const hits=ray.intersectObjects(scene.children,true);
 assert.ok(hits[0]?.object===body||hits[0]?.object===head,'actual clear foyer must expose the model to the first-person depth scene');
 for(let i=0;i<50;i++){stamp=i*10;assert.ok(eye.frame(sample()));assert.equal(s.renderer.scene,scene);assert.equal(s.renderer.scene.getObjectByName(layer.name),layer)}
 assert.equal(calls,1,'no extra request because of fullscreen or frame loop');
 const uploadVersion=body.instanceMatrix.version;eye.frame(sample());assert.equal(body.instanceMatrix.version,uploadVersion,'static same model does not rewrite instance data each frame');
 eye.frame([model,model]);assert.equal(layer.getObjectByName(body.name).count,1);assert.deepEqual(layer.userData.modelIds,[model.id]);
 eye.dispose();assert.equal(scene.children.length,0);assert.deepEqual(sample().map(q=>q.id),ids);assert.equal(calls,1,'return to overhead need not clear/re-read the same authorized actual packet');
 const nearVisit=createFloorVisit({lot:f.lot,point:[model.x,model.y]});assert.ok(nearVisit);activeVisit=nearVisit;
 const nearEye=await nearVisit.first(s.canvas,{renderer:s.renderer});assert.ok(nearEye.frame(sample()));
 const nearLayer=s.renderer.scene.getObjectByName(layer.name);assert.ok(nearLayer);assert.equal(nearLayer.getObjectByName(body.name).count,1);assert.equal(nearLayer.getObjectByName(foot.name).count,2);
 assert.deepEqual(nearLayer.userData.footpoints,models.map(q=>[q.x,q.y]));nearEye.dispose();assert.equal(calls,1);
 // The existing measured room geometry must remain nearer than a body
 // whose exact lawful foyer point is behind that wall/fixture.
 const roomPoint=pose.plan.rooms.map(r=>r.point).find(p=>floorClear(pose.spec,pose.plan,p)&&pose.plan.walls.some(w=>clip(w,p,[model.x,model.y])));
 assert.ok(roomPoint);const blockedVisit=createFloorVisit({lot:f.lot,point:roomPoint});assert.ok(blockedVisit);
 activeVisit=blockedVisit;const other=await blockedVisit.first(s.canvas,{renderer:s.renderer}),same=sample();assert.equal(same[0].id,model.id);assert.ok(other.frame(same));
 const scene2=s.renderer.scene,layer2=scene2.getObjectByName(layer.name),target=layer2.getObjectByName(body.name),cam2=s.renderer.camera.position.clone(),ray2=new T.Raycaster(cam2,center.clone().sub(cam2).normalize(),0,cam2.distanceTo(center)+.2);
 ray2.camera=s.renderer.camera;const blocked=ray2.intersectObjects(scene2.children,true);
 assert.ok(blocked.length&&blocked[0].object!==target&&!layer2.children.includes(blocked[0].object),'nearer measured wall occludes the visual-only model');
 const label=layer2.children.find(v=>v.isSprite&&v.visible),labelRay=new T.Raycaster(cam2,label.position.clone().sub(cam2).normalize(),0,cam2.distanceTo(label.position)+.2);labelRay.camera=s.renderer.camera;
 const labelHits=labelRay.intersectObjects(scene2.children,true);assert.ok(labelHits.length&&!layer2.children.includes(labelHits[0].object),'native opaque wall also occludes the explicit model label');

 assert.equal(calls,1);
 // Off/history immediately revoke the visual layer on same floor; no stale
 // resource, cached person ID, or incorrect public/private room injection.
 const resources=new Set();
 for(const child of layer2.children){if(child.isMesh&&child.geometry)resources.add(child.geometry);if(child.isInstancedMesh)resources.add(child);if(child.material){resources.add(child.material);if(child.material.map)resources.add(child.material.map)}}
 let disposed=0;for(const r of resources)r.addEventListener('dispose',()=>disposed++);
 mode='off';assert.equal(sample().length,0);other.clearRetailModels();assert.equal(scene2.getObjectByName(layer.name),undefined);assert.equal(other.retailModelCount(),0);assert.equal(disposed,resources.size);
 assert.ok(other.frame(sample()));assert.equal(disposed,resources.size);
 assert.ok(other.frame([{...model,venue:'wrong-shop'},{...model,formalPresence:true},{...model,x:model.x+100}]));
 assert.equal(scene2.getObjectByName(layer.name),undefined);
 // The same sampler may resume only on ordinary fresh valid read.
 mode='live-v1';assert.equal(sample().length,0);await settle();assert.deepEqual(sample().map(q=>q.id),ids);assert.equal(calls,2);
 room='street';assert.equal(sample().length,0);other.frame(sample());assert.equal(scene2.getObjectByName(layer.name),undefined);
 other.dispose();eye.dispose();
 console.log(JSON.stringify({genuineOwnerFloorModel:2,exactFootpoint:[model.x,model.y],threeDepthOccluded:true,sameSamplerReads:2,disposedResources:disposed,formalPresence:false}));
});

const FULL=process.env.XILE_ANON_STREET_RETURN_FULL_FIXTURE;
test('same actual seq2 shopper walking back to its door updates exact native model matrices, then leaves room once',{skip:!FULL,timeout:30000},async()=>{
 const left=1805061073842,t1=left-20000,t2=left-10000,expected='anon-model-19d32cdbcc6afc7778cad994b43faca4fd110f057a23a53281cbb439721a085d';
 const f=fixture(FULL,'xlb-yd-xl-xlc-main-0001-12bh',t1),packet=await f.call();
 assert.ok(packet.retailStays.some(p=>p.modelId===expected&&p.retailWindow.leftWorldMs===left));
 const entry=f.floor.plan.entry,posePoint=[entry[0],entry[1]-96];
 const visit=createFloorVisit({lot:f.lot,point:posePoint}),s=harness();assert.ok(visit);let worldMs=t1,stamp=0,calls=0;
 const session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},lot:()=>f.lot,scene:()=> 'floor',floor:()=>visit,population:async()=>{calls++;return packet}};
 const client=createRetailModelVisitors(session,{enabled:true,mode:()=> 'live-v1',now:()=>stamp}),
 sample=()=>client.sample({active:true,worldMs,lot:f.lot,pose:visit.pose()});
 assert.deepEqual(sample(),[]);await settle();
 const eye=await visit.first(s.canvas,{renderer:s.renderer}),a=sample(),first=a.find(p=>p.id===expected);
 assert.ok(first&&first.phase==='leaving');assert.ok(eye.frame(a));
 const layer=s.renderer.scene.getObjectByName('sealed-retail-model-layer');assert.ok(layer);assert.ok(layer.userData.modelIds.includes(expected));
 worldMs=t2;stamp=200;const b=sample(),later=b.find(p=>p.id===expected);
 assert.ok(later&&later.phase==='leaving'&&later.y>first.y&&later.x===first.x);assert.ok(eye.frame(b));
 assert.equal(s.renderer.scene.getObjectByName(layer.name),layer);
 assert.ok(layer.userData.footpoints.some(p=>p[0]===later.x&&p[1]===later.y));assert.equal(calls,1);
 worldMs=left;stamp=400;const c=sample();assert.ok(!c.some(p=>p.id===expected));eye.frame(c);
 assert.ok(!s.renderer.scene.getObjectByName(layer.name)?.userData.modelIds.includes(expected));
 const oldLayer=s.renderer.scene.getObjectByName(layer.name);
 s.doc.fullscreenElement=null;assert.equal(eye.frame(c),false);assert.equal(oldLayer?.parent??null,null);
 eye.dispose();console.log(JSON.stringify({realLeavingSeq2:true,sameAnonModel:true,exactMovement:[first.x,first.y,later.x,later.y],leftGone:true,sameSamplerReads:calls,formalPresence:false}));
});

test('fullscreen and overhead host share one existing authorized floor sampler invocation per frame',()=>{
 const src=readFileSync(new URL('../../site/city2d-rebuild-game.js',import.meta.url),'utf8'),
  body=src.slice(src.indexOf('function renderFloor('),src.indexOf('function nearby(',src.indexOf('function renderFloor('))>0?src.indexOf('function nearby(',src.indexOf('function renderFloor(')):src.indexOf('canvas.dataset.mapDoor=',src.indexOf('function renderFloor(')));
 assert.equal((body.match(/retailModels\.sample\(/g)||[]).length,1);
 assert.match(body,/const models=retailModels\.sample\([\s\S]*?if\(first\)\{const shown=first\.frame\(models\);canvas\.dataset\.sealedRetailModelCount=String\(shown\?\(first\.retailModelCount\?\.\(\)\?\?0\):0\)\}/);
 assert.doesNotMatch(body,/retailModels\.clear\(/);
 assert.match(src,/if\(document\.hidden\)\{population\.suspend\(\);retailModels\.clear\(\);first\?\.clearRetailModels\?\.\(\);/);
 assert.match(src,/if\(type==='scene'\)first\?\.clearRetailModels\?\.\(\);/);
});

// Actual original phase-1 arrival and phase-10 exit from two separately
// verified seals. Native render tests capture the leg poses, not merely a
// moving body/footpoint or mock animation timer.
import {paintRetailModelVisitors} from '../../site/city2d-retail-model-visitors.js';
function feet2d(p){
 const rows=[],ctx=new Proxy({globalAlpha:1,ellipse(x,y,rx,ry){if(rx===2.1&&ry===2.8)rows.push([x,y])}},
  {get:(o,k)=>k in o?o[k]:()=>{}});
 paintRetailModelVisitors(ctx,[p]);return rows;
}
test('actual model entering and leaving measured retail foyer has deterministic walking legs in both views, without changing any original identity/footpoint',{skip:!(FIXTURE&&FULL),timeout:60000},async()=>{
 const entered=target+103433,left=1805061073842;
 const examples=[
  {fixture:FIXTURE,lot:'xlb-yd-xl-xlc-main-0001-1197',id:'anon-model-a1efd7aed5c5da86604a0fcfa0f6793a02b15e86300a2196b678a1ca11b650f1',times:[entered+1000,entered+25000,entered+45000,entered+150000],phase:'entering'},
  {fixture:FULL,lot:'xlb-yd-xl-xlc-main-0001-12bh',id:'anon-model-19d32cdbcc6afc7778cad994b43faca4fd110f057a23a53281cbb439721a085d',times:[left-40000,left-25000,left-10000,left],phase:'leaving'}
 ];
 for(const example of examples){
  const [a,b,c,d]=example.times,f=fixture(example.fixture,example.lot,a),packet=await f.call();
  const actual=[...packet.plans,...packet.retailStays].find(p=>p.modelId===example.id);assert.ok(actual,'actual immutable phase from verified owner');
  const entry=f.floor.plan.entry,visit=createFloorVisit({lot:f.lot,point:[entry[0],entry[1]-96]}),s=harness();assert.ok(visit);
  let stamp=0,worldMs=a,calls=0;
  const session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},lot:()=>f.lot,scene:()=> 'floor',floor:()=>visit,population:async()=>{calls++;return packet}};
  const client=createRetailModelVisitors(session,{enabled:true,mode:()=> 'live-v1',now:()=>stamp}),
   sample=()=>client.sample({active:true,worldMs,lot:f.lot,pose:visit.pose()});
  sample();await settle();const eye=await visit.first(s.canvas,{renderer:s.renderer}),poses=[];
  for(const t of [a,b,c]){
   worldMs=t;stamp+=100;const rows=sample(),p=rows.find(q=>q.id===example.id);assert.ok(p&&p.phase===example.phase);
   assert.equal(p.x,entry[0]);assert.ok(p.formalPresence===false&&p.modelOnly===true&&p.confirmedVisit===false&&p.formalPurchase===false);
   const feet=feet2d(p);assert.equal(feet.length,2,'two actual overhead rendered feet, not a static sliding silhouette');
   assert.ok(eye.frame(rows));const layer=s.renderer.scene.getObjectByName('sealed-retail-model-layer'),legs=layer?.getObjectByName('sealed-retail-model-legs');
   assert.ok(legs&&legs.count>=2,'native first-person walking legs exist on already authorized model');
   assert.ok(layer.userData.footpoints.some(q=>q[0]===p.x&&q[1]===p.y));
   const l=new T.Matrix4(),r=new T.Matrix4();let anchor=false;
   for(let i=0;i<legs.count;i+=2){
    legs.getMatrixAt(i,l);legs.getMatrixAt(i+1,r);
    if(Math.abs((l.elements[12]+r.elements[12])/2-p.x/metre)<1e-5&&Math.abs((l.elements[14]+r.elements[14])/2-p.y/metre)<1e-5){anchor=true;break}
   }
   assert.ok(anchor,'the pair belongs to this exact model footpoint, not an unrelated stationary cluster');
   assert.ok(legs.material.depthTest);assert.ok(Math.abs(l.elements[6]+r.elements[6])<1e-6,'opposite gait rotation');
   poses.push({p,feet,rot:l.elements[6]});
  }
  assert.ok(poses[0].p.y!==poses[1].p.y&&poses[1].p.y!==poses[2].p.y);
  assert.ok(poses.some(q=>Math.abs(q.rot)>.02));assert.notDeepEqual(poses[0].feet,poses[1].feet);assert.notEqual(poses[0].rot,poses[1].rot);
  const original=poses.at(-1),repeat=sample().find(q=>q.id===example.id);assert.deepEqual(repeat,original.p);assert.deepEqual(feet2d(repeat),original.feet);
  worldMs=d;stamp+=100;const after=sample(),stay=after.find(q=>q.id===example.id);eye.frame(after);
  if(example.phase==='entering'){
   assert.ok(stay);assert.ok(floorClear(f.floor.spec,f.floor.plan,[stay.x,stay.y]));
   if(stay.phase==='in-foyer'){assert.equal(stay.y,entry[1]-2*metre);assert.deepEqual(feet2d(stay),[[-3.1,0],[3.1,0]]);}
   const layer=s.renderer.scene.getObjectByName('sealed-retail-model-layer'),legs=layer.getObjectByName('sealed-retail-model-legs'),matrix=new T.Matrix4();legs.getMatrixAt(0,matrix);if(stay.phase==='in-foyer')assert.equal(matrix.elements[6],0);
   const version=legs.instanceMatrix.version;eye.frame(sample());assert.equal(legs.instanceMatrix.version,version,'frozen in-foyer model has no wall-clock animation or upload');
  }else assert.ok(!stay,'exclusive original leaving boundary retires only the actual identified model');
  assert.equal(calls,1,'no additional source reads due to gait');
  eye.dispose();console.log(JSON.stringify({shop:f.lot.name,actualPhase:example.phase,sameModel:poses.every(q=>q.p.id===example.id),originalFootpoints:poses.map(q=>[q.p.x,q.p.y]),nativeLegRotations:poses.map(q=>q.rot),overheadFeet:poses.map(q=>q.feet),formalWrites:0,reads:calls}));
 }
});

test('same real retail model remains a legible anchored label when viewer approaches within body suppression range',{skip:!FIXTURE,timeout:30000},async()=>{
 const f=fixture(),packet=await f.call();assert.ok(packet.retailStays.length);let visit=createFloorVisit({lot:f.lot}),stamp=0,calls=0;
 const session={scope:scopeId,pin:f.pin,map:{view:()=>f.view},lot:()=>f.lot,scene:()=> 'floor',floor:()=>visit,population:async()=>{calls++;return packet}};
 const client=createRetailModelVisitors(session,{enabled:true,mode:()=> 'live-v1',now:()=>stamp}),sample=()=>client.sample({active:true,worldMs:qms,lot:f.lot,pose:visit.pose()});
 assert.deepEqual(sample(),[]);await settle();const all=sample(),p=all[0],rows=[p];assert.equal(all.length,2);assert.ok(all.every(q=>!q.formalPresence));
 visit=createFloorVisit({lot:f.lot,point:[p.x-60,p.y]});assert.ok(visit);
 const distances=[11,8,6,4,3,2],s=harness(),eye=await visit.first(s.canvas,{renderer:s.renderer,initial:0}),frames=[];
 assert.ok(eye.frame(rows));const farLayer=s.renderer.scene.getObjectByName('sealed-retail-model-layer'),farLabel=farLayer.children.find(v=>v.isSprite&&v.visible);
 assert.equal(farLabel.position.y,1.78);assert.equal(farLabel.scale.x,.72);assert.equal(farLabel.scale.y,.18);assert.ok(farLayer.getObjectByName('sealed-retail-model-body').count>0);
 const point=visit.pose();assert.equal(point.y,p.y);assert.ok(visit.move(p.x-distances[0]-point.x,0));
 let prior=distances[0],lastFootVersion=null,sameLabel=null;
 for(const dist of distances){
  if(dist!==prior)assert.ok(visit.move(prior-dist,0));prior=dist;stamp+=30;
  const pose=visit.pose();assert.ok(Math.abs(Math.hypot(pose.x-p.x,pose.y-p.y)-dist)<1e-7);assert.ok(floorClear(pose.spec,pose.plan,[pose.x,pose.y],[p.x,p.y]));
  const same=sample();assert.deepEqual(same.map(q=>q.id),all.map(q=>q.id));assert.ok(eye.frame(same.filter(q=>q.id===p.id)));
  const layer=s.renderer.scene.getObjectByName('sealed-retail-model-layer'),label=layer.children.find(v=>v.isSprite&&v.visible),body=layer.getObjectByName('sealed-retail-model-body');assert.ok(label);assert.equal(body.count,0,'preserve original near-body suppression');
  assert.equal(label.position.x,p.x/metre);assert.equal(label.position.z,p.y/metre);assert.ok(label.material.depthTest);
  const cam=s.renderer.camera,center=label.position.clone().project(cam),right=new T.Vector3(1,0,0).applyQuaternion(cam.quaternion).multiplyScalar(label.scale.x/2),a=label.position.clone().sub(right).project(cam),b=label.position.clone().add(right).project(cam);
  const width=Math.abs(b.x-a.x),ray=new T.Raycaster(cam.position.clone(),label.position.clone().sub(cam.position).normalize(),0,cam.position.distanceTo(label.position)+.05);ray.camera=cam;
  const hit=ray.intersectObjects(s.renderer.scene.children,true)[0];assert.ok(!hit||hit.object===label||layer.children.includes(hit.object),'true clear measured foyer; no artificial label through wall');
  const foot=layer.getObjectByName('sealed-retail-model-foot');assert.equal(foot.count,1);assert.deepEqual(layer.userData.footpoints,rows.map(q=>[q.x,q.y]));
  if(lastFootVersion!==null)assert.equal(foot.instanceMatrix.version,lastFootVersion,'moving the camera alone must not reupload a settled model');lastFootVersion=foot.instanceMatrix.version;
  if(sameLabel)assert.equal(label,sameLabel);sameLabel=label;
  frames.push({distance:dist,center:[center.x,center.y,center.z],ndcWidth:width,hit:hit?.object.name});
 }
 // At precisely the same xz there is no forward direction. The original
 // ground marker remains and the original anchored label reappears once
 // the viewer steps back; the camera cannot turn it into a moved body.
 assert.ok(visit.move(2,0));assert.ok(eye.frame(sample().filter(q=>q.id===p.id)));assert.equal(sameLabel.visible,false);assert.equal(farLayer.getObjectByName('sealed-retail-model-foot').count,1);
 assert.ok(visit.move(-2,0));assert.ok(eye.frame(sample().filter(q=>q.id===p.id)));assert.equal(sameLabel.visible,true);assert.equal(sameLabel.position.x,p.x/metre);assert.equal(sameLabel.position.z,p.y/metre);
 eye.turn(Math.PI);assert.ok(eye.frame(sample().filter(q=>q.id===p.id)));assert.ok(s.renderer.camera.worldToLocal(sameLabel.position.clone()).z>0,'the same depth-tested label is behind camera, not a HUD');
 eye.turn(-Math.PI);assert.ok(eye.frame(sample().filter(q=>q.id===p.id)));assert.ok(s.renderer.camera.worldToLocal(sameLabel.position.clone()).z<0);
 assert.equal(calls,1);eye.dispose();console.log(JSON.stringify({actualModel:p.id,foot:[p.x,p.y],frames,reads:calls}));
 assert.ok(frames.every(r=>Math.abs(r.center[0])<.9&&Math.abs(r.center[1])<.9&&r.center[2]>-1&&r.center[2]<1&&r.ndcWidth>.14&&r.ndcWidth<1.25),'original nonformal label must remain in view, not be giant clipped art or disappear at close distance');
});
