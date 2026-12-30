import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetTop,blockKey} from '../site/city2d-grid.js';
import {streetX,streetY,overlaps} from '../site/city2d-rebuild-block.js';
import {layout} from '../site/city2d-streets.js';

// CITY_NATIONAL=1 XILE_SIGNED_MAP_ROOT=<the real signed map> node --test tools/city2d-mixed-walkway-transition.test.mjs
const dir=process.env.XILE_SIGNED_MAP_ROOT??fileURLToPath(new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url));
const read=p=>readFileSync(resolve(dir,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=read('manifest.json'),pin=JSON.parse(read('pin.json')),id='YD-XL-XLC-YX';
assert.equal(hash(manifest),'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
assert.equal(hash(manifest),pin.manifestDigest);
const bytes=read('districts/'+id+'.json'),record=JSON.parse(manifest).districts.find(x=>x.id===id);
assert.equal(hash(bytes),record.digest);
const raw=JSON.parse(bytes),legacy=new Set(raw.legacy.map(r=>r[0]));
const native=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
const area=combineRebuildDistricts([openDistrict(raw)]),ground=streetGround(area,native);
const node=(i,j,axis,side,sign)=>{
 const x=axis?side:sign,y=axis?sign:side,p=ground.footCorner(i,j,x,y);
 return p?{i,j,x,y,p,key:blockKey(i,j)*4+(x>0?1:0)+(y>0?2:0)}:null;
};
function edge(i,j,axis,side,sign){
 const a=node(i,j,axis,side,sign);
 return a?[...ground.neighbours(a)].find(r=>r.node.i===i+(axis?0:sign)&&r.node.j===j+(axis?sign:0)):null;
}
const tiles=new Map();
const measured=(i,j)=>{
 const k=blockKey(i,j);if(!tiles.has(k))tiles.set(k,measuredTile(ground,area,i,j));return tiles.get(k);
};
test('the real 196 mixed Yinxing pairs keep all 379 lawful old edge IDs, endpoints and both directions; no unmarked road receives a walkway',()=>{
 let pairs=0,edges=0,connectors=0,maxSlope=0,checks=0,kind=[0,0];
 for(let j=11550;j<=11578;j++)for(let i=9390;i<=9440;i++)for(const axis of [0,1]){
  const u=i+1-axis,v=j+axis,a=ground.lookup(i,j),b=ground.lookup(u,v);
  if(a.changed===b.changed)continue;
  const old=a.changed?b.tile:a.tile;
  if(!old||layout(old).rural||old.lake||old.harbor||old.avenue||old.water||
     old.network?.tunnel||old.network?.spine||old.place?.canal||old.place?.promenade)continue;
  pairs++;
  for(const side of [-1,1]){
   const e=edge(i,j,axis,side,1);if(!e)continue;edges++;
   const back=edge(u,v,axis,side,-1);assert.ok(back);assert.equal(back.id,e.id);
   assert.deepEqual(e.path[0],node(i,j,axis,side,1).p);
   assert.deepEqual(e.path.at(-1),node(u,v,axis,side,-1).p);
   assert.deepEqual(back.path,e.path.toReversed());assert.ok(e.path.every((p,k)=>!k||ground.clear(e.path[k-1],p)));
   const t=e.path.walkwayTransition;if(!t)continue;connectors++;kind[Number(!!old.fourLane)]++;
   const tile=a.changed?measured(i,j):measured(u,v),normal=1-axis;
   assert.ok(tile.rebuild.walkwayTransitions.some(r=>JSON.stringify(r)===JSON.stringify(t)));
   for(let k=1;k<t.points.length;k++){
    const p=t.points[k-1],q=t.points[k],slope=Math.abs((q[normal]-p[normal])/(q[axis]-p[axis]));
    maxSlope=Math.max(maxSlope,slope);assert.ok(slope<1.2);
    assert.ok(ground.clear(p,q,t.half));
    for(let f=0;f<=1;f+=.1){
     const xy=p.map((x,c)=>x+(q[c]-x)*f);assert.ok(tile.rebuild.onFootway(...xy));
     assert.equal(tile.rebuild.onRoad(...xy),false);checks++;
    }
   }
  }
 }
 assert.equal(pairs,196);assert.equal(edges,379);assert.equal(connectors,379);
 assert.deepEqual(kind,[11,368]);assert.equal(checks,25014);assert.ok(maxSlope<.865);
});
test('two previously visual cliff-like signed seams have a short smooth approach and still exactly the same street and corners',()=>{
 // Before: [7895999,8316284] -> [7896001,8316350.996099824],
 // 67 cross units over only 2 longitudinal units. The native seam stays
 // in its original painted strip; only the measured side gets the new join.
 for(const [i,j,axis,side] of [[9399,11550,0,-1],[9405,11555,1,-1],[9408,11555,1,1]]){
  const u=i+1-axis,v=j+axis,e=edge(i,j,axis,side,1);assert.ok(e?.path.walkwayTransition);
  const tr=e.path.walkwayTransition,mid=axis?streetTop(v):u*840,last=tr.points.at(-1);
  assert.equal(last[axis],mid);assert.ok(Math.abs(last[axis]-tr.points[0][axis])>=96);
  assert.ok(Math.abs(last[axis]-tr.points[0][axis])<=144);
  const direct=ground.walk(e.path[0],e.path.at(-1),{limit:120});
  assert.ok(direct);assert.deepEqual(direct.points[0],e.path[0]);assert.deepEqual(direct.points.at(-1),e.path.at(-1));
  assert.ok(direct.points.every((p,k)=>!k||ground.clear(direct.points[k-1],p)));
 }
});
test('exact real bay obstruction prevents only that visual connector; native missing, map edge and genuine signed wet bridge remain excluded',()=>{
 const i=9399,j=11550,rows=ground.walkwayTransitions(i,j),r=rows.find(q=>q.axis===0&&q.points.at(-1)[0]===7896000&&q.points[3][1]<8316440);
 assert.ok(r);
 const p=r.points[3],box=[p[0]-3,p[1]-3,6,6];
 // Controlled test injection on this actual clear approach: a parking
 // space is not a wall, but must not be covered by decorative paving.
 const bayOnly={...area,around(bounds){
  const a=area.around(bounds);
  return overlaps(bounds,box)?[...a,{lots:[{rect:[0,0,1,1],bays:[box]}],stations:[]}]:a;
 }};
 const guarded=streetGround(bayOnly,native);
 assert.ok(!guarded.walkwayTransitions(i,j).some(t=>JSON.stringify(t)===JSON.stringify(r)));
 assert.equal(guarded.walkwayTransitions(i,j).length,rows.length-1);
 assert.deepEqual(streetGround(area,null).walkwayTransitions(i,j),[]);
 const [u,v]=area.footways.bridges[0].edge;let wet=0;
 for(const [a,b] of [[u,v],[u+1,v]])if(ground.lookup(a,b).bridgeWet){wet++;assert.deepEqual(ground.walkwayTransitions(a,b),[])}
 assert.equal(wet,2);assert.deepEqual(ground.walkwayTransitions(-1,0),[]);
});
