import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {overlaps,contains,streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {streetRow} from '../site/city2d-grid.js';
import {onRoad} from '../site/city2d-streets.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {models} from '../site/city2d-vehicles.js';
import {installation} from '../site/city2d-junction.js';
import {ordinaryApproachGuard} from '../site/city2d-traffic.js';

const raw=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9468-native-avenue-lane-seams.json',import.meta.url)));
const blocks=raw.places.flatMap(p=>p.blocks.map(b=>readBlock(raw,p,b)));
const area={around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:raw.links??[],gates:new Map()},footways:raw.footways};
const base=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const ground=streetGround(area,base);
const rows=[11583,11596];
function proof(g,j,d){
 const p=[9468,j],q=[9469,j],from=d===1?p:q,to=d===1?q:p;
 const route=g.drive(from,to,{limit:128});
 assert.ok(route,'actual avenue and replacement street are physically connected');
 assert.equal(route.streets.length,1,'do not replace a legal direct seam by a long detour');
 let native=0,measured=0;
 for(let k=1;k<route.points.length;k++){
  const a=route.points[k-1],b=route.points[k],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));
  assert.ok((b[0]-a[0])*d>=-.001,'no synthetic backwards move');
  for(let i=0;i<=n;i++){
   const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n,
    cell=g.lookup(Math.floor(x/840),streetRow(y));
   if(cell.changed){measured++;continue}
   native++;
   assert.ok(onRoad(cell.tile,x,y),'route on unpaved native/median location '+x+','+y);
  }
 }
 assert.ok(native>20&&measured>20,'actual native and measured samples included');
 const first=route.points[0],last=route.points.at(-1);
 // The north/west lane remains north on entry to the measured street.
 const measuredEdge=d===1?last:first;assert.equal(measuredEdge[1],streetY(j)+d*36);
 return route
}
test('actual surveyed full YX source confirms both replacement edges, not a fabricated street',{skip:!process.env.XILE_ACTUAL_YX_DISTRICT},async()=>{
 const bytes=await readFile(process.env.XILE_ACTUAL_YX_DISTRICT);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),raw.sourceDigest);
 const g=streetGround(openDistrict(JSON.parse(bytes)),base);
 for(const j of rows){
  assert.equal(g.lookup(9468,j).changed,false);assert.equal(g.lookup(9469,j).changed,true);
  for(const d of [-1,1])proof(g,j,d)
 }
});
for(const [j,name] of [[11583,'文昌快速路'],[11596,'杏林大道']])for(const d of [-1,1])test(name+' actual '+(d===1?'east':'west')+' route follows its painted lane through the native→measured seam',()=>{
 assert.equal(ground.lookup(9468,j).changed,false);assert.equal(ground.lookup(9469,j).changed,true);
 assert.equal(ground.lookup(9468,j).tile.avenue.road,name);
 proof(ground,j,d)
});

test('both real native lane tapers support compact vehicle hulls and unchanged red/green approach guards',()=>{
 const tiles=new Map(),world=Object.assign(Object.create(base),{at(x,y){
  const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j),k=i+','+j;
  if(!q.changed)return q.tile;
  if(!tiles.has(k))tiles.set(k,measuredTile(ground,area,i,j));return tiles.get(k)
 }});
 for(const j of rows){
  const tile=ground.lookup(9468,j).tile,node=installation(tile),route=proof(ground,j,-1),samples=[];
  for(let k=1;k<route.points.length;k++){
   const a=route.points[k-1],b=route.points[k],angle=Math.atan2(b[1]-a[1],b[0]-a[0]),
    n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));
   for(let i=0;i<=n;i++){
    const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;
    assert.ok(clearDriveHull(world,models.compact,x,y,angle),'physical compact hull '+x+','+y);
    samples.push({x,y,c:Math.cos(angle),s:Math.sin(angle),halfLength:models.compact[0],halfWidth:models.compact[1],level:'surface'})
   }
  }
  const red=ordinaryApproachGuard(new Map([[tile,{node,lights:[0,2]}]]));
  const green=ordinaryApproachGuard(new Map([[tile,{node,lights:[2,0]}]]));
  const actor={route:'a'+j+'/0/0/-1',axis:0,d:-1};
  let stopped=false;
  for(let n=1;n<samples.length;n++){
   const a=samples[n-1],b=samples[n];
   if(!red(actor,a,b)){stopped=true;assert.ok(green(actor,a,b),'signal and lane geometry agree')}
  }
  assert.ok(stopped,'real red still denies approach before the junction');
 }
});
