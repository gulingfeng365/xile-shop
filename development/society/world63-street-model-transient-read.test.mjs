import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {region,simulate,width,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {formalPopSceneAuthority,createAnonymousCurrentStreetGeometry,formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {createCurrentAnonymousStreetReader,anonymousCurrentStreetAuthority as A} from './world63-current-anonymous-street-reader.mjs';
const FIXTURE=process.env.XILE_ANON_STREET_FIXTURE,epochId='national-initial-world.formal.v2',epochAt=1802479753842,target=1805046630409,district='YD-XL-XLC-YX',worldVersion=6644;
const sha=b=>createHash('sha256').update(b).digest('hex');
const scope=t=>({district,epochId,epochAt,worldVersion,worldMs:t,topologyRevision:1});
function fixtures(dir=FIXTURE){
 const meta=JSON.parse(readFileSync(join(dir,'index.json'),'utf8')),byName={},objects=new Map();for(const [k,v] of Object.entries(meta)){const data=readFileSync(join(dir,k+'.bin'));assert.equal(data.length,v.len);assert.equal(sha(data),v.sha);byName[k]={...v,data};objects.set(v.key,data)}
 return {meta,byName,objects}
}
const map=()=>expand(region(simulate(0)),0,()=>{});
function geometryAt(w,s,i=9403,j=11569,shift=0,samplingPolicy='public-only-v1'){
 const position=[i*width+420+shift,originY(j)+220],observer={room:'street',city:0,position},tiles=[];
 for(const [u,v] of [[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]){const t=w.at((i+u)*width+420,originY(j+v)+220);if(t&&!tiles.some(x=>x.key===t.key))tiles.push(t)}
 return {observer,geometry:createAnonymousCurrentStreetGeometry({map:w,observer,visibleTiles:tiles,scope:s,samplingPolicy},formalPopSceneAuthority)}
}
function storage(f,mutate){
 const reads=[];return {reads,archive:{async get(key){reads.push(key);const b=mutate?.(key)??f.objects.get(key);return b?{size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}:null}}}
}

import {createStreetPopulation} from '../../site/city2d-rebuild-population.js';
import {mapFormat} from '../../site/city2d-map-contract.js';
const settle=()=>new Promise(done=>setImmediate(done));
test('real archived model keeps moving during transient refresh loss only inside original authorization, route, time and TTL',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixtures(),db=storage(f),w=map(),pin={...mapFormat,revision:'test-pin',manifestDigest:'1'.repeat(64)},s={...scope(target+1000),topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)},g=geometryAt(w,s),
 reader=createCurrentAnonymousStreetReader({archive:db.archive,input:db.archive,enabled:()=>true});
 const scene=await reader.read({scope:s,mode:'live-v1',...g},A);assert.ok(scene.plans.length);
 const position=g.observer.position,packet={...scene,ok:true,pin,viewerScope:'isolated',worldMs:s.worldMs,rate:50,paused:false,viewport:position};
 let stamp=0,room='street',scopeNow='isolated',fail=false,deny=false,calls=0;
 const session={get scope(){return scopeNow},pin,map:{view:()=>({pin,districtAt:()=>district})},scene:()=>room,
  world:{ground:()=>({clear:()=>true})},population:async()=>{calls++;if(fail)throw Error('isolated network loss');if(deny)return {ok:false,reason:'viewer-changed'};return packet}};
 const pop=createStreetPopulation(session,{now:()=>stamp}),ctx={active:true,x:position[0],y:position[1],worldMs:s.worldMs};
 pop.sample(ctx);await settle();const initial=pop.sample(ctx);assert.ok(initial.length);
 stamp=4501;fail=true;pop.sample({...ctx,worldMs:s.worldMs+2500});await settle();
 const retained=pop.sample({...ctx,worldMs:s.worldMs+3000});assert.ok(retained.length);assert.equal(pop.snapshot().status,'retrying-verified');assert.ok(retained.some(v=>initial.some(w=>v.id===w.id&&Math.hypot(v.x-w.x,v.y-w.y)>0)));
 stamp=15001;assert.equal(pop.sample({...ctx,worldMs:s.worldMs+3000}).length,0,'wall TTL never extended');
 fail=false;stamp=30000;pop.sample({...ctx,worldMs:s.worldMs+3000});await settle();assert.ok(pop.sample({...ctx,worldMs:s.worldMs+3000}).length);
 stamp=34501;deny=true;pop.sample({...ctx,worldMs:s.worldMs+4000});await settle();assert.equal(pop.sample({...ctx,worldMs:s.worldMs+4000}).length,0,'denied owner check clears');
 deny=false;stamp=50000;pop.sample({...ctx,worldMs:s.worldMs+4000});await settle();assert.ok(pop.sample({...ctx,worldMs:s.worldMs+4000}).length);
 assert.equal(pop.sample({...ctx,worldMs:target+300001}).length,0,'game freshness never extended');
 stamp=70000;pop.sample(ctx);await settle();assert.equal(pop.sample(ctx).length,0);
 stamp=80000;scopeNow='other';assert.equal(pop.sample(ctx).length,0);pop.setMode('off');assert.equal(pop.sample(ctx).length,0);
 assert.ok(calls>=3);
});

test('genuine sealed walk resumes its same model route only after new owner read on return from floor',{skip:!FIXTURE,timeout:60000},async()=>{
 const f=fixtures(),db=storage(f),w=map(),pin={...mapFormat,revision:'test-pin',manifestDigest:'1'.repeat(64)},
 s={...scope(target+1000),topologyRevision:parseInt(pin.manifestDigest.slice(0,13),16)},g=geometryAt(w,s),
 reader=createCurrentAnonymousStreetReader({archive:db.archive,input:db.archive,enabled:()=>true});
 const scene=await reader.read({scope:s,mode:'live-v1',...g},A);assert.ok(scene.plans.length);
 const position=g.observer.position,packet={...scene,ok:true,pin,viewerScope:'isolated',worldMs:s.worldMs,rate:50,paused:false,viewport:position};
 let room='street',stamp=0,calls=0;
 const session={scope:'isolated',pin,map:{view:()=>({pin,districtAt:()=>district})},scene:()=>room,
  world:{ground:()=>({clear:()=>true})},population:async()=>{calls++;return packet}};
 const pop=createStreetPopulation(session,{now:()=>stamp}),ctx={active:true,x:position[0],y:position[1],worldMs:s.worldMs};
 pop.sample(ctx);await settle();const first=pop.sample(ctx);assert.ok(first.length);
 room='floor';pop.suspend();stamp+=1000;
 for(let i=0;i<90;i++)pop.suspend();
 assert.equal(calls,1);assert.equal(pop.snapshot().plans,0);
 room='street';const later={...ctx,worldMs:ctx.worldMs+2000};
 assert.equal(pop.sample(later).length,0);assert.equal(calls,2);await settle();
 const resumed=pop.sample(later);assert.ok(resumed.some(v=>first.some(q=>v.id===q.id&&Math.hypot(v.x-q.x,v.y-q.y)>0)));
 assert.equal(pop.sample({...later,worldMs:target+300001}).length,0);
});
