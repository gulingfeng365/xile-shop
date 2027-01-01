import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {portalSurfaceWorkerAnchors,portalSurfaceWorkerHashes,composePortalSurfaceMainWorker} from './world63-r943-portal-main-worker-compose.mjs';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {section,rail,express} from '../site/city2d-corridors.js';
import {spineHalf,onRamp,outerLane,rampRadius} from '../site/city2d-network.js';
const oldNames=['$4','c1'];
// These minimal prefixes are the only actual packed code included here.
// The complete old private production source was not persisted in Git.
const wrappers=portalSurfaceWorkerAnchors.map((pair,i)=>pair.map(s=>new Function('P4','S3','E4','Z1','q2','p9','F','n0','q','i2','b4','h2',
 s+'return "unchanged-tail";};return '+oldNames[i])(section,section,spineHalf,spineHalf,onRamp,onRamp,rail,rail,express,express,()=>({}),()=>({}))));
test('wrong complete worker digest refuses before any edit; both unique anchors are distinct',async()=>{
 await assert.rejects(composePortalSurfaceMainWorker('not-the-formal-worker'),/unexpected active main worker/);
 assert.equal(portalSurfaceWorkerAnchors.length,2);assert.notEqual(portalSurfaceWorkerHashes.old,portalSurfaceWorkerHashes.next);
 for(const [old,next] of portalSurfaceWorkerAnchors)assert.ok(old!==next&&old.includes('network?.tunnel')&&next.includes('network?.tunnel'));
});
test('same minimal two packed anchors classify actual signed upper express road, approaches/ramps and exclude median; non-tunnel enters identical old tail',{skip:!process.env.XILE_ACTUAL_YX_DISTRICT},async()=>{
 const bytes=await readFile(process.env.XILE_ACTUAL_YX_DISTRICT);assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const area=openDistrict(JSON.parse(bytes)),native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,native);
 const at=(x,y)=>{const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);return q.changed?measuredTile(ground,area,i,j):q.tile};
 for(const [x,y] of [[7900679.25,8340236],[7900562.25,8340076],[7920831.25,8340236],[7920721.75,8340076],[7943517.25,8340236],[7943417.75,8340076]]){
  const t=at(x,y);assert.ok(t.network.tunnel&&t.avenue.road==='文昌快速路');
  for(const [old,next] of wrappers){assert.equal(old(t,x,y),null);assert.equal(next(t,x,y),'road')}
 }
 for(const i of [9405,9429,9456]){
  const t=at(streetX(i),streetY(11583));
  for(const [old,next] of wrappers){
   assert.equal(next(t,t.x+420,t.y+rail.mid),null);
   for(const d of [-1,1]){
    assert.equal(next(t,t.x+200,t.y+rail.mid+d*(express.half-2)),'road');
    assert.equal(next(t,t.x+200,t.y+rail.mid+d*(express.half+19)),null);
    assert.equal(next(t,t.x+420+d*36,t.y+rail.mid+d*(express.half+60)),'road');
    const r=rampRadius(t.network);assert.equal(next(t,t.x+420+outerLane+r-r*Math.cos(Math.PI/4),t.y+rail.mid+d*(express.lanes[2]+r-r*Math.sin(Math.PI/4))),'road');
   }
   const n=[i-1,i+1].map(j=>at(streetX(j),streetY(11583))).find(q=>q?.avenue&&!q.network?.tunnel&&!q.rebuild);assert.ok(n);
   assert.equal(old(n,n.x+420,n.y+rail.mid),'unchanged-tail');assert.equal(next(n,n.x+420,n.y+rail.mid),'unchanged-tail');
  }
 }
});
