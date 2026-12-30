import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict,readBlock} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {measuredTile,combineRebuildDistricts} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY,overlaps,contains} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {clearDriveHull,driveWater,sweptDriveGround,waterHullClear} from '../site/city2d-drive-ground.js';
import {coastFerryStops,coastSea,coastDeck} from '../site/city2d-coast-ferry.js';
import {settlementStreets} from '../site/city2d-rebuild-links.js';
const dir=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url);
const bytes=await readFile(new URL('districts/YD-CG-03-D01.json',dir));
assert.equal(createHash('sha256').update(bytes).digest('hex'),'d208de26f97208faf41e3e1ebb0b614918ee8ea70eee4a884dd8faba503a761a');
const pin=JSON.parse(await readFile(new URL('pin.json',dir)));
assert.equal(pin.revision,'xl-map-02-05f56dbbb7a3b6f9ac5af2f9');
const doors=new Set(JSON.parse(await readFile(new URL('directory.json',dir))).flatMap(d=>d.doors));
const native=nativeProjection({isLegacy:id=>doors.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
function sourceWorld(area){
 const ground=streetGround(area,native),cache=new Map();
 return Object.assign(Object.create(native),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
  if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}return cache.get(k)}})
}
// Reference uses the previous unfiltered contact allocation and the same
// current genuine road rules. This needs no old deployed file or service.
const sourceURL=new URL('../site/city2d-ambient-motion.js',import.meta.url);
let reference=await readFile(sourceURL,'utf8');
function once(a,b){assert.equal(reference.split(a).length,2,'exact comparison anchor');reference=reference.replace(a,b)}
once('const paddedObstacles=[];\n    for(const o of obstacles)if(mayContactSweep(entry.body,b,o))paddedObstacles.push(neighbor(b,o));','const paddedObstacles=obstacles.map(o=>neighbor(b,o));');
once('mayRelativePass(wantedBody,wantedBody,q)&&passing(wantedBody,wantedBody,q.from,neighbor(wantedBody,q.to))','passing(wantedBody,wantedBody,q.from,neighbor(wantedBody,q.to))');
once('mayRelativePass(entry.body,b,q)&&passing(entry.body,b,q.from,neighbor(b,q.to))','passing(entry.body,b,q.from,neighbor(b,q.to))');
const civil=" const a=b.route[0],z=q.route[0];\n const civil=(prefix,route)=>prefix==='h'||prefix==='v'||/^a[0-9]+\\/-?[0-9]+\\/[0-9]+\\/-?1$/.test(route);\n if(!civil(a,b.route)||!civil(z,q.route))return false;\n";
once(civil,'');once(' // Test the identical physical lane envelope before classifying route\n // strings. Most distant pairs cannot reach this predicate at all.\n',civil);
reference=reference.replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(new URL(p,sourceURL).href));
const {createAmbientMotion:unfiltered}=await import('data:text/javascript;base64,'+Buffer.from(reference).toString('base64'));
function compare(world,tiles,view,solid=[],ticks=12000){
 const crossings=tiles.map(crossing).filter(Boolean),fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
 const setup=create=>({move:create(),queue:junctionTraffic(),clear:createRoadClearance()});
 const a=setup(unfiltered),b=setup(createAmbientMotion);let actors=0,actorsTouched=0;
 for(let phase=0;phase<=ticks;phase+=50){
  const rules=new Map(crossings.map(node=>[node.key,{node,...instruction(node,phase*50)}]));const nominal=tiles.flatMap(q=>flows(q,phase,null,null,world));
  const run=p=>p.move(p.clear(p.queue(nominal,rules,phase,world,visible),solid,phase,fp,null,world),phase,{world,footprint:fp,solid,canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  const expected=run(a),actual=run(b);assert.deepEqual(actual,expected,'every original body/route/metadata stays exact at '+phase);actors+=actual.length;actorsTouched+=actual.filter(v=>v.brake).length;
 }
 assert.ok(actors>1000&&actorsTouched>0);return {actors,actorsTouched,frames:ticks/50+1};
}
const coast=sourceWorld(combineRebuildDistricts([openDistrict(JSON.parse(bytes))]));
for(const stop of coastFerryStops)test('actual '+stop.name+' current body contact and real terminal zebra fixture are exactly equivalent to unfiltered original',t=>{
 const i=Math.floor(stop.x/840),j=streetRow(stop.landY),tiles=[];
 for(let u=i-2;u<=i+2;u++)for(let v=j-2;v<=j+3;v++)tiles.push(coast.at(streetX(u),streetY(v)));
 const place=pedestrianRoadPlace(coast.at(stop.x,stop.landY),stop.x,stop.landY);assert.equal(place,'zebra');
 const foot={x:stop.x,y:stop.landY,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:place};
 t.diagnostic(JSON.stringify(compare(coast,tiles,{left:stop.x-1500,right:stop.x+1500,top:stop.landY-1200,bottom:stop.landY+1800},[foot])));
});
const actualYX=process.env.XILE_ACTUAL_YX_DISTRICT;
test('actual complete West Sand mixed signed map wide view is exactly equivalent to the same original contact solver',{skip:!actualYX},async t=>{
 const b=await readFile(actualYX);assert.equal(createHash('sha256').update(b).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const w=sourceWorld(combineRebuildDistricts([openDistrict(JSON.parse(b))])),i=9406,j=11561,x=streetX(i),y=streetY(j),tiles=[];
 for(let u=i-4;u<=i+4;u++)for(let v=j-3;v<=j+3;v++)tiles.push(w.at(streetX(u),streetY(v)));
 t.diagnostic(JSON.stringify(compare(w,tiles,{left:x-3150,right:x+3150,top:y-2100,bottom:y+2350}))); 
});
