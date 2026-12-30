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
import {streetX} from '../site/city2d-rebuild-block.js';
import {streetTop} from '../site/city2d-grid.js';
import {localFootwaySpan,onRoad} from '../site/city2d-streets.js';

const dir=process.env.XILE_SIGNED_MAP_ROOT??fileURLToPath(new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url));
const read=p=>readFileSync(resolve(dir,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=read('manifest.json'),pin=JSON.parse(read('pin.json')),id='YD-XL-XLC-YX';
assert.equal(hash(manifest),pin.manifestDigest);
const bytes=read('districts/'+id+'.json'),record=JSON.parse(manifest).districts.find(x=>x.id===id);
assert.equal(hash(bytes),record.digest);
const area=openDistrict(JSON.parse(bytes)),native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const ground=streetGround(area,native),mid=streetTop(11556);
function atY(points,y){
 for(let k=1;k<points.length;k++){
  const [a,b]=[points[k-1],points[k]];
  if(a[1]!==b[1]&&(a[1]-y)*(b[1]-y)<=0)return [a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]),y];
 }
 assert.fail('route never passes the measured street sample '+y);
}
function check(from,to,i,side){
 const r=ground.walk(from,to,{limit:128});
 assert.ok(r);assert.deepEqual(r.points[0],from);assert.deepEqual(r.points.at(-1),to);
 assert.equal(r.streets.length,1,'no detour via another road');
 assert.ok(r.points.every((p,k)=>!k||ground.clear(r.points[k-1],p)));
 const tile=ground.lookup(i,11556).tile;assert.equal(tile.fourLane,true);
 for(let dy=8;dy<=196;dy+=8){
  const p=atY(r.points,mid+dy),span=localFootwaySpan(tile,'vertical',dy,side),x=p[0]-tile.x;
  assert.ok(span&&x>=span[0]&&x<=span[1],i+' side '+side+' at '+dy+': '+x+' not on '+span);
  assert.equal(onRoad(tile,...p),false);
 }
}
test('real signed Yinxing measured→four-lane same-street walks follow both painted sidewalks in both directions',()=>{
 for(const i of [9405,9406,9407])for(const side of [-1,1]){
  assert.equal(ground.lookup(i,11555).changed,true);assert.equal(ground.lookup(i,11556).changed,false);
  const a=ground.footCorner(i,11555,side,1),b=ground.footCorner(i,11556,side,-1);
  check(a,b,i,side);check(b,a,i,side);
 }
});
test('partial same-street walks preserve the clicked endpoints without visiting either corner',()=>{
 for(const side of [-1,1]){
  const i=9405,a=ground.footCorner(i,11555,side,1),b=ground.footCorner(i,11556,side,-1);
  const p=[a[0],a[1]+50],q=[b[0]-side*4,b[1]-20];
  for(const [u,v] of [[p,q],[q,p]]){
   check(u,v,i,side);
   assert.ok(ground.walk(u,v).points.every(([,y])=>y>=p[1]&&y<=q[1]));
  }
 }
});
test('uncrossable native traffic lane stays unavailable; an ordinary measured-side path stays straight',()=>{
 const x=streetX(9405),center=[x,mid+76],far=ground.footCorner(9405,11556,-1,-1);
 assert.equal(ground.clear(center),false);assert.deepEqual(ground.anchors(center),[]);assert.equal(ground.walk(center,far),null);
 const a=ground.footCorner(9405,11555,-1,-1),b=ground.footCorner(9406,11555,-1,-1);
 const old=ground.walk(a,b,{limit:128});assert.ok(old.points.every(([,y])=>y===a[1]));
});
