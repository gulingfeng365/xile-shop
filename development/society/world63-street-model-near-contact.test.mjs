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
import {measuredTile} from '../../site/city2d-rebuild-world.js';
import {blocker} from '../../site/city2d-geometry.js';
import {across,deep,streetRow} from '../../site/city2d-grid.js';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
import {createStreetPopulation,streetPopulationText} from '../../site/city2d-rebuild-population.js';
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function actualHostGuard(){
 const city=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const i=city.indexOf('  if(rebuilt?.population){'),j=city.indexOf('population.rendered(painted.length)',i),block=city.slice(i,j);
 assert.ok(i>=0&&j>i);
 // Test the exact host cull expression from the actual checked-in renderer,
 // with real measured tile and blocker. No alternative paint eligibility.
 const match=block.match(/if\((!world\.at[\s\S]*?)\)continue;/);
 assert.ok(match);
 const skip=Function('world','walkable','q','x','y','crowd','players','registeredScene','painted',
  'const close=p=>Math.hypot(p.x-q.x,p.y-q.y)<23;return ('+match[1]+');');
 return {skip,block};
}
async function realBody(){
 const f=fixture(),ground=streetGround(f.dm),base=f.actor;
 const streetAt=point=>({...base,record:{...base.record,ground:{pose:{pin:f.pin,scene:'street',district,point}}}});
 const initial=await f.call(streetAt(f.lot.sidewalk));assert.ok(initial.ok&&initial.available&&initial.plans.length);
 const p=initial.plans[0],q=sampleAnonymousCurrentStreetPlan(p,initial,qms),point=[q.x,q.y];
 assert.ok(q&&ground.clear(point,point)&&f.dm.at(...point));
 // Independent current owner read at this measured footpoint returns the
 // same verified model, not an extrapolated or unauthorized old position.
 const nearOwner=streetAt(point),near=await f.call(nearOwner),same=near.plans.find(r=>r.modelId===p.modelId);
 assert.ok(near.ok&&near.available&&same);const u=sampleAnonymousCurrentStreetPlan(same,near,qms);
 assert.deepEqual([u.x,u.y],[q.x,q.y]);assert.equal(u.formalPresence,false);
 const gates=new Map();
 for(const line of f.dm.metro?.lines??[])for(const station of line.stations)for(const entry of [station,...(station.exits??[])])
  gates.set(entry.id,{lineId:line.id,stationId:station.id});
 const area={around:rect=>f.dm.around(rect),metro:{gates}};
 const tile=measuredTile(ground,area,Math.floor(q.x/840),streetRow(q.y));
 const world={top:0,w:across*840,h:deep*720,at:()=>tile};
 const walkable=(x,y)=>!blocker('street',x,y,world,true);
 assert.ok(tile.rebuild&&walkable(...point));
 let reply=near,stamp=0;
 const pop=createStreetPopulation({scope:scopeId,pin:f.pin,map:{view:()=>f.view},scene:()=> 'street',
  world:{ground:()=>ground},population:async()=>reply},{now:()=>stamp});
 const ctx={active:true,x:point[0],y:point[1],worldMs:qms};
 assert.equal(pop.sample(ctx).length,0);await settle();
 const visible=pop.sample(ctx);
 assert.ok(visible.some(v=>v.id===q.id));
 return {f,ground,point,nearOwner,q:visible.find(v=>v.id===q.id),world,walkable,pop,ctx,reply:r=>reply=r,stamp:t=>stamp=t};
}
function paint(pop,contact,history=false){
 const labels=[],ellipses=[],lines=[];
 const ctx=new Proxy({globalAlpha:1,ellipse(x,y,rx,ry){ellipses.push([x,y,rx,ry])},
  moveTo(x,y){lines.push([x,y])},lineTo(x,y){lines.push([x,y])},
  fillText(text,x,y){labels.push({text,x,y,align:this.textAlign})}
 },{get(o,k){return k in o?o[k]:()=>{}}});
 pop.paintContact(ctx,contact,history);return {labels,ellipses,lines};
}
test('genuine sealed measured model stays represented at its exact lawful footpoint when viewer approaches',{skip:!FIXTURE,timeout:60000},async()=>{
 const {world,walkable,point,q,pop}=await realBody(),{skip,block}=actualHostGuard(),[x,y]=point;
 // Before fix this exact R939 guard skips a physically legal model even
 // though the new authenticated reader and client each returned its ID.
 assert.equal(skip(world,walkable,q,x,y,[],[],[],[]),false,'valid nearby model must not become rendered zero');
 const marker=pop.visualContact(q,{x,y},[[],[],[],[]],0);assert.ok(marker);
 const out=paint(pop,marker);assert.deepEqual(out.ellipses,[[0,0,5,3]]);
 assert.equal(out.labels[0].text,'模型投影');assert.ok(Math.abs(out.labels[0].x)>=30);
 assert.ok(out.lines.length>=2);
 assert.match(block,/if\(marker\)\{\s*ctx\.translate\(q\.x,q\.y\);stand\(ctx\);population\.paintContact/);
 pop.rendered(1);assert.equal(pop.snapshot().shown,1);assert.match(streetPopulationText(pop.snapshot()),/1 个模型/);
 console.log(JSON.stringify({sameAuthorizedModel:true,realMeasuredBlock:true,oldPhysicalGateClear:true,viewerDistance:0,rendered:1,unchangedFootpoint:point,formalPresence:false,formalWrites:0}));
});
test('near different visual/player actors use marker only, while exact duplicate or physical ineligibility still rejects',{skip:!FIXTURE,timeout:60000},async()=>{
 const {world,walkable,point,q,pop}=await realBody(),{skip}=actualHostGuard(),[x,y]=point;
 const viewer={x:x+60,y},peer={x:x+10,y,id:'registered-or-peer-test'};
 assert.equal(skip(world,walkable,q,viewer.x,viewer.y,[peer],[],[],[]),false);
 const marker=pop.visualContact(q,viewer,[[peer],[],[],[]],0);assert.equal(marker.side,-1);
 assert.equal(paint(pop,marker).labels[0].align,'right');
 const turned=pop.visualContact(q,viewer,[[peer],[],[],[]],Math.PI);assert.equal(turned.side,1);
 assert.equal(paint(pop,turned,true).labels[0].text,'历史快照');
 assert.equal(pop.visualContact(q,viewer,[[],[],[],[]],0),null,'no overlap retains existing full figure');
 assert.equal(pop.visualContact({...q,formalPresence:true},viewer,[[peer]],0),null);
 assert.equal(pop.visualContact({...q,source:'registered'},viewer,[[peer]],0),null);
 assert.equal(skip(world,walkable,q,x,y,[],[],[],[q]),true,'same ID never appears twice');
 assert.equal(skip(world,()=>false,q,x,y,[],[],[],[]),true,'physical blocker still excludes');
 assert.equal(skip({at:()=>null},walkable,q,x,y,[],[],[],[]),true,'unmeasured tile remains excluded');
});
test('actual same formal materialization removes anonymous model before paint; original 420/TTL/mode still apply',{skip:!FIXTURE,timeout:60000},async()=>{
 const r=await realBody();
 r.f.materialize();const omitted=await r.f.call(r.nearOwner);
 assert.ok(omitted.ok&&omitted.available);assert.equal(omitted.plans.length,0);
 r.reply(omitted);r.stamp(4501);r.pop.sample(r.ctx);await settle();
 assert.deepEqual(r.pop.sample(r.ctx),[],'owner materialized identity must never appear as anonymous model');
 const s=await realBody();assert.deepEqual(s.pop.sample({...s.ctx,x:s.ctx.x+421}),[]);
 const expired=await realBody();assert.deepEqual(expired.pop.sample({...expired.ctx,worldMs:target+300001}),[]);
 const off=await realBody();off.pop.setMode('off');assert.deepEqual(off.pop.sample(off.ctx),[]);
});

test('pure paint clustering preserves each original marker footpoint and counts unique IDs without overlapping labels',()=>{
 // Isolated renderer-only two unique visual labels, not actual population.
 const a={id:'model-a',x:100,y:100},b={id:'model-b',x:104,y:106};
 const pin={revision:'fixture',manifestDigest:'1'.repeat(64)};
 const pop=createStreetPopulation({scope:'fixture',pin,map:{view:()=>({pin})},scene:()=> 'street'},{enabled:false});
 const groups=[],contact={side:1};
 const first=pop.groupContact(a,contact,groups),second=pop.groupContact(b,contact,groups);
 assert.equal(first.first,true);assert.equal(second.first,false);assert.equal(first.group,second.group);
 pop.groupContact(b,contact,groups);assert.equal(first.group.members.length,2);
 const out=paint(pop,first.group);assert.deepEqual(out.ellipses,[[0,0,5,3],[4,6,5,3]]);
 assert.equal(out.labels.length,1);assert.equal(out.labels[0].text,'模型投影×2');
});
