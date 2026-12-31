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
function fixture(){
 const root=new URL('../map-versioning/rebuild/candidate/',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??new URL('districts/YD-XL-XLC-YX.json',root));
 assert.equal(sha(bytes),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const pin=JSON.parse(readFileSync(process.env.REBUILD_PIN??new URL('pin.json',root))),dm=openDistrict(JSON.parse(bytes)),lot=dm.locate('xlb-yd-xl-xlc-main-0001-10zz'),floor={level:1,spec:lot.spec,plan:serviceFloor(lot.spec,1)};
 const subject={cid:'isolated-cid',generation:1,epochId,epochAt},actor={verified:true,scope:scopeId,version:1,worldVersion,subject,mobility:{},releaseDigest:'fixture',clock:{worldMs:qms,paused:false,rate:50},record:{scope:scopeId,subject,pin,ground:{pose:{pin,scene:'indoor',district,door:lot.id,level:1,point:floor.plan.entry}}}};
 const view={pin,districtAt:()=>district,district:async()=>dm,locate:async id=>dm.locate(id)},archive=storage(fixtures()),checks=[];
 let materialized=false;
 const env={WORLD63_ANONYMOUS_STREET_PROJECTION:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_READ:'owner-approved-read-v1',WORLD63_CURRENT_ACTIVITY_SCENE_LAYOUT:'wide-v1',XILE_CURRENT_LIFE_R2:archive.archive,WORLD63_NATIONAL_LIFE_INPUTS:archive.archive,XILE_DB:{prepare(sql){assert.match(sql,/^SELECT ordinal FROM society_pop_members/);return {bind(...args){checks.push(args);return {all:async()=>({success:true,results:materialized?args.slice(2).map(ordinal=>({ordinal})):[]})}}}}}};
 const call=(o=actor,next=o,b={mode:'live-v1'})=>readStreetProjection({env,context:{ownerScope:scopeId},body:b,owner:o,view,recheck:async()=>next});
 return {pin,dm,lot,floor,actor,view,call,env,archive,checks,materialize:()=>materialized=true};
}


import {streetGround} from '../../site/city2d-rebuild-ground.js';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';
import {npcSceneSample} from '../../site/city2d-routine.js';
import * as art from '../../site/city2d-art.js';
test('actual measured local visual walker has a distinct compact tag, never sealed or formal identities',{skip:!FIXTURE},async()=>{
 const f=fixture(),g=streetGround(f.dm),base=f.actor,pt=[7889016,8451248],door=f.dm.locate('xlb-yd-xl-xlc-main-0001-10v6'),slow=1.5/50;
 assert.deepEqual(pt,door.sidewalk);
 const blocks=f.dm.around([pt[0]-1800,pt[1]-1800,3600,3600]),sampler=createRebuildWalkers({ground:g}),clock=npcSceneSample(qms+4500);
 const local=blocks.flatMap(b=>sampler.sample({rebuild:{blocks:[b],bounds:b.envelope}},clock.artMs,clock.hour,slow)).find(p=>p.id==='xl-walk-244447706-0-13929029');
 assert.ok(local&&local.modelOnly&&!local.formalPresence&&local.originDoor===door.id);
 const actor={...base,clock:{...base.clock,rate:1.5},record:{...base.record,ground:{pose:{pin:f.pin,scene:'street',district,point:pt}}}},packet=await f.call(actor),sealed=sampleAnonymousCurrentStreetPlan(packet.plans[0],packet,qms);
 assert.ok(sealed&&sealed.formalPresence===false&&sealed.id!==local.id);
 assert.equal(typeof art.isLocalStreetArtworkModel,'function');
 assert.equal(art.isLocalStreetArtworkModel(local),true);
 assert.equal(art.isLocalStreetArtworkModel(sealed),false);
 for(const p of [{...local,formalPresence:true},{...local,activitySource:'formal-routine'},{...local,modelOnly:false},{id:'legacy'},{...local,actualDuty:true}])assert.equal(art.isLocalStreetArtworkModel(p),false);
 for(const angle of [0,Math.PI/2]){
  const events=[],ctx={orbit:angle,globalAlpha:1,save(){events.push(['save'])},restore(){events.push(['restore'])},
   translate(...a){events.push(['translate',...a])},rotate(...a){events.push(['rotate',...a])},scale(...a){events.push(['scale',...a])},
   strokeText(...a){events.push(['strokeText',...a])},fillText(...a){events.push(['fillText',...a])}};
  assert.equal(art.paintLocalStreetArtworkBadge(ctx,local.x,local.y,local),true);
  assert.deepEqual(events.filter(a=>a[0]==='translate'),[['translate',local.x,local.y]]);
  assert.deepEqual(events.filter(a=>a[0]==='fillText'),[['fillText','街区模型',0,-37]]);
  assert.match(ctx.font,/^bold 9px/);
  assert.equal(events.at(0)[0],'save');assert.equal(events.at(-1)[0],'restore');
  if(angle)assert.deepEqual(events.filter(a=>a[0]==='rotate'),[['rotate',-angle]]);
  const before=events.length;assert.equal(art.paintLocalStreetArtworkBadge(ctx,sealed.x,sealed.y,sealed),false);
  assert.equal(art.paintLocalStreetArtworkBadge(ctx,local.x,local.y,{...local,formalPresence:true}),false);assert.equal(events.length,before);
 }
 console.log(JSON.stringify({measuredDoor:door.id,localVisual:1,sealedVisual:1,localBadge:'街区模型',sealedUnchanged:true,formalPresence:false}));
});
test('host keeps original total visual and registered/sealed counters, adds a distinct local visual count only after frame culling',()=>{
 const src=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 assert.match(src,/let visiblePeople=0,visibleVisitors=0,visibleStreetArtwork=0;/);
 assert.match(src,/if\(screenX< -70\*scale\|\|screenX>w\+70\*scale\|\|screenY< -10\*scale\|\|screenY>h\+80\*scale\)continue;\s*visiblePeople\+\+;if\(p\.visitor\)visibleVisitors\+\+;\s*const localArtwork=isLocalStreetArtworkModel\(p\);\s*if\(localArtwork\)visibleStreetArtwork\+\+;/);
 assert.match(src,/if\(localArtwork\)paintLocalStreetArtworkBadge\(ctx,u,v,p\);/);
 assert.match(src,/canvas\.dataset\.people=visiblePeople;\s*canvas\.dataset\.streetArtworkModelCount=String\(visibleStreetArtwork\);/);
 assert.match(src,/canvas\.dataset\.sealedStreetCount=String\(painted\.length\);/);
 assert.match(src,/canvas\.dataset\.formalLocalSceneCount=String\(formalVisualCount\);/);
});


test('optional native pixel canvas at actual phone scale shows a compact local-only badge without moving the sprite',{skip:!FIXTURE||process.env.XILE_LOCAL_BADGE_CANVAS!=='1',timeout:30000},async()=>{
 const {createRequire}=await import('node:module'),{camera}=await import('../../site/city2d-orbit.js'),{createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 const f=fixture(),g=streetGround(f.dm),pt=[7889016,8451248],clock=npcSceneSample(qms+4500),sampler=createRebuildWalkers({ground:g}),blocks=f.dm.around([pt[0]-1800,pt[1]-1800,3600,3600]);
 const p=blocks.flatMap(b=>sampler.sample({rebuild:{blocks:[b],bounds:b.envelope}},clock.artMs,clock.hour,1.5/50)).find(p=>p.id==='xl-walk-244447706-0-13929029');
 assert.ok(p?.modelOnly&&!p.formalPresence);
 const cv=createCanvas(390,760),c=cv.getContext('2d'),w=cv.width,h=cv.height,scale=Math.min(2.15,Math.max(w/840,h/560,.93)),out=[];
 for(const yaw of [0,Math.PI/2]){
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#a4b691';c.fillRect(0,0,w,h);c.save();
  camera(yaw,p.x,p.y,w,h,scale,w/2-p.x*scale,h/2-p.y*scale,yaw===0).apply(c);
  art.figure(c,p.x,p.y,p.color,p.step,p.hat,p.dir,p);
  const base=c.getImageData(0,0,w,h).data;
  const made=art.paintLocalStreetArtworkBadge(c,p.x,p.y,p),after=c.getImageData(0,0,w,h).data;
  let left=w,top=h,right=-1,bottom=-1,count=0;
  for(let i=0;i<base.length;i+=4)if(base[i]!==after[i]||base[i+1]!==after[i+1]||base[i+2]!==after[i+2]||base[i+3]!==after[i+3]){
   const u=(i/4)%w,v=Math.floor(i/4/w);left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);count++;
  }
  const unchanged=art.paintLocalStreetArtworkBadge(c,p.x,p.y,{...p,formalPresence:true});
  const blocked=c.getImageData(0,0,w,h).data;out.push({yaw,made,unchanged,sameAfter:blocked.every((v,i)=>v===after[i]),left,right,top,bottom,count});c.restore();
 }
 console.log(JSON.stringify({nativePhoneCanvas:out,nonFormalOnly:true}));
 for(const r of out){assert.ok(r.made&&!r.unchanged&&r.sameAfter);assert.ok(r.count>60&&r.right-r.left>=24&&r.right-r.left<=64&&r.bottom-r.top<=20);assert.ok(r.top>300&&r.bottom<341);}
});
