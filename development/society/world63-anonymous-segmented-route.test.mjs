import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {region,simulate,width,originY} from '../../site/city2d-region.js';import {expand} from '../../site/city2d-roam.js';
import {formalPopSceneAuthority,createAnonymousCurrentStreetGeometry,formalDistrictAtScene} from './world63-pop-formal-local-scene.mjs';
import {createCurrentAnonymousStreetReader,anonymousCurrentStreetAuthority as A,readAnonymousStreetOrdinalCandidates,filterMaterializedAnonymousStreet,ANON_STREET_CAPS} from './world63-current-anonymous-street-reader.mjs';
import {sampleAnonymousCurrentStreetPlan} from '../../site/city2d-anonymous-current-street-overlay.js';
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

import {openDistrict,readBlock} from '../../site/city2d-rebuild-district.js';
import {streetGeometry} from '../map-versioning/rebuild/population/geometry.mjs';
import {serviceFloor} from '../../site/city2d-rebuild-services.js';
import {projectSealedShopThreshold as interior} from '../../site/city2d-sealed-shop-threshold.js';
import {mapFormat} from '../../site/city2d-map-contract.js';

import {readBoundedModelRoute,verifiedModelRouteSegments} from '../../site/city2d-anonymous-route-segments.js';

test('canonical segment boundaries preserve the original route and reject oversized/missing/mismatched segmentation',()=>{
 const p=[[0,0],[900,0],[1800,0],[2700,0],[3600,0],[4500,0],[5400,0],[6300,0],[7200,0]];
 const s=verifiedModelRouteSegments(p);assert.deepEqual(s,[2,4,6,8]);assert.equal(readBoundedModelRoute(p,s).total,7200);
 for(const bad of [undefined,[],[1,4,6,8],[2,4,6,7],[8],[2,4,6,8,8]])assert.equal(readBoundedModelRoute(p,bad),null);
 assert.equal(verifiedModelRouteSegments([...p,[7201,0]]),null);
 assert.equal(verifiedModelRouteSegments([[0,0],[1801,0]]),null);
 assert.equal(readBoundedModelRoute([[0,0],[1800,0]]).total,1800);
 assert.equal(readBoundedModelRoute(null),null);
 assert.equal(verifiedModelRouteSegments([[0,0],[0,0]]),null);
});
test('same sealed model/map and bounded read budget produces verified additional segmented travel plans, never actors',{skip:!FIXTURE,timeout:60000},async()=>{
 const url=new URL('../map-versioning/rebuild/candidate/districts/YD-XL-XLC-YX.json',import.meta.url),bytes=readFileSync(process.env.REBUILD_DISTRICT??url);
 assert.equal(sha(bytes),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const f=fixtures(),stores=[storage(f),storage(f)],readers=[false,true].map((enableVerifiedRouteSegments,i)=>createCurrentAnonymousStreetReader({archive:stores[i].archive,input:stores[i].archive,enabled:()=>true,enableVerifiedRouteSegments}));
 const shard=JSON.parse(bytes),dm=openDistrict(shard),pl=shard.places.find(p=>p.id==='YD-XL-XLC/main/0001'),rows=[];
 for(let i=6940;i<=7300;i+=3){
  const block=readBlock(shard,pl,pl.blocks[i]),position=block.lots.find(l=>l.spec.use==='residential')?.point;if(!position)continue;
  const s=scope(target+1000),pair=[];
  for(const k of (i%2===0?[0,1]:[1,0])){
   const time=performance.now(),g=streetGeometry(dm,position),reads=stores[k].reads.length;
   const res=await readers[k].read({scope:s,mode:'live-v1',observer:{room:'street',city:0,position},geometry:g},A);
   for(const p of res.plans){
    const sample=sampleAnonymousCurrentStreetPlan(p,res,s.worldMs);assert.ok(sample&&g.sampleLegal([sample.x,sample.y]));
    assert.equal(p.formalPresence,false);assert.equal(p.interactable,false);assert.equal(p.solid,false);assert.equal(p.ordinal,undefined);
    if(p.routeSegments){assert.ok(k===1);assert.deepEqual(p.routeSegments,verifiedModelRouteSegments(p.pathPoints));assert.ok(readBoundedModelRoute(p.pathPoints,p.routeSegments).total>1800);
     assert.equal(sampleAnonymousCurrentStreetPlan({...p,routeSegments:undefined},res,s.worldMs),null);
     assert.equal(sampleAnonymousCurrentStreetPlan({...p,routeSegments:[p.pathPoints.length-1]},res,s.worldMs),null);
     assert.equal(sampleAnonymousCurrentStreetPlan(p,res,res.sealAsOfWorldMs+300001),null);
     const [end]=p.routeSegments,lens=readBoundedModelRoute(p.pathPoints,p.routeSegments),fraction=p.direction==='return'?1-lens.len[end]/lens.total:lens.len[end]/lens.total;
     const when=p.startWorldMs+Math.round(fraction*(p.endWorldMs-p.startWorldMs));
     // Isolated clock fixture ONLY for seam continuity: the actual geometry
     // and interval are unchanged; do not report this as another observed seal.
     const seam={...res,sealAsOfWorldMs:when-2},plan={...p,sealAsOfWorldMs:when-2};
     const a=sampleAnonymousCurrentStreetPlan(plan,seam,when-1),b=sampleAnonymousCurrentStreetPlan(plan,seam,when+1);
     assert.ok(a&&b&&a.id===b.id&&Math.hypot(a.x-b.x,a.y-b.y)<.1);
     // Return travels the exact reverse route and crosses the same joint.
     const reverseTime=p.startWorldMs+p.endWorldMs-when,reverseScene={...res,sealAsOfWorldMs:reverseTime-2},reversed={...p,direction:p.direction==='return'?'outbound':'return',sealAsOfWorldMs:reverseTime-2};
     const back0=sampleAnonymousCurrentStreetPlan(reversed,reverseScene,reverseTime-1),back1=sampleAnonymousCurrentStreetPlan(reversed,reverseScene,reverseTime+1);
     assert.ok(back0&&back1&&back0.id===back1.id&&Math.hypot(back0.x-back1.x,back0.y-back1.y)<.1);
     assert.ok(Math.hypot(back1.x-a.x,back1.y-a.y)<.1);
    }
   }
   if(res.available){assert.ok(res.plans.length<=8&&res.lanesRead<=3&&res.routeAttempts<=8);assert.equal(res.formalWrites,0);}
   pair[k]={available:res.available,visible:res.plans.length,reads:stores[k].reads.length-reads,attempts:res.routeAttempts,lanes:res.lanesRead,ms:performance.now()-time};
  }
  rows.push([i,...pair]);
 }
 assert.equal(rows.length,121);const comparables=rows.filter(([,a,b])=>a.available&&b.available);assert.equal(comparables.length,29);
 assert.equal(rows.filter(([,a,b])=>a.available!==b.available).length,0);
 const summaries=[1,2].map(k=>Object.fromEntries(['visible','reads','attempts','lanes','ms'].map(f=>[f,comparables.reduce((n,r)=>n+r[k][f],0)])));
 assert.equal(summaries[0].visible,2);assert.equal(summaries[1].visible,6);assert.equal(summaries[0].reads,summaries[1].reads);assert.ok(summaries[1].attempts<=summaries[0].attempts);
 assert.ok(comparables.every(([,a,b])=>b.visible>=a.visible));assert.deepEqual(comparables.filter(([,a,b])=>b.visible>a.visible).map(([i])=>i),[7045,7075,7264]);
 // These are available model-route render samples, not unique people, work,
 // shopping receipts or live operational readings. No paid queries were used.
 console.log(JSON.stringify({allViewports:rows.length,comparable:comparables.length,unavailable:rows.length-comparables.length,short: summaries[0],segmented:summaries[1]}));
});
