import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetRow} from '../site/city2d-grid.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {rail,express} from '../site/city2d-corridors.js';
import {flows,roadVehicleFootprint,replayRoadLevel,responseTraffic,createRoadClearance,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const signed=process.env.XILE_ACTUAL_YX_DISTRICT;
let world=native;
if(signed){
 const bytes=await readFile(signed);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 const raw=JSON.parse(bytes),area=openDistrict(raw),ground=streetGround(area,native),tiles=new Map();
 assert.equal(raw.district,'YD-XL-XLC-YX');
 world=Object.assign(Object.create(native),{at(x,y){
  const i=Math.floor(x/840),j=streetRow(y),key=i+','+j;
  if(!tiles.has(key)){const q=ground.lookup(i,j);tiles.set(key,q.changed?measuredTile(ground,area,i,j):q.tile);}
  return tiles.get(key)
 }});
}
const src=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const expr=src.match(/const scheduled=responseTraffic\([\s\S]*?;/)?.[0];assert.ok(expr,'real live traffic pipeline');
const sampleHost=Function('responseTraffic','manageQueues','traffic','rules','ambientTime','streetTime','world','world63OwnerPlay','watchedRoadCar','scenes','closures',expr+'return scheduled;');
const scheduled=(traffic,closures,scenes=[],w=world)=>sampleHost(responseTraffic,cars=>cars,traffic,new Map(),0,0,w,true,()=>true,scenes,closures);
const row=11583,cols=[9405,9429,9456],tile=(i,j=row)=>world.at(streetX(i),streetY(j));
const sample=(t,phase)=>flows(t,phase,null,null,world);
const fp=v=>({...roadVehicleFootprint(v),level:replayRoadLevel(world,v),kind:'car',route:v.route});
const cases=[
 [9405,320,'a11583/8/1/-1','v9405/11583/1'],
 [9405,3320,'a11583/9/0/-1','v9405/11583/-1'],
 [9429,320,'a11583/32/1/-1','v9429/11583/1'],
 [9429,3320,'a11583/33/0/-1','v9429/11583/-1'],
 [9456,4440,'a11583/60/0/-1','v9456/11582/1'],
 [9456,7000,'a11583/61/1/-1','v9456/11584/-1']
];
const surfaceBox=v=>({l:v.x-90,r:v.x+90,t:v.y-84,b:v.y+84});
for(const [i,phase,upperId,lowerId] of cases)test('actual '+lowerId+' physically below a surface-only closure continues on its signed lane',()=>{
 const t=tile(i),routes=sample(t,phase),above=routes.find(v=>v.route===upperId),below=routes.find(v=>v.route===lowerId),box=surfaceBox(above);
 assert.ok(t.network.tunnel&&t.network.spine&&t.avenue.road==='文昌快速路'&&!t.rebuild);
 assert.equal(fp(above).level,'surface');assert.equal(fp(below).level,'underpass');
 const top=t.y+rail.mid-express.half,bottom=t.y+rail.mid+express.half;
 assert.ok(box.t>=top&&box.b<=bottom,'the controlled closure is wholly on the actual upper deck');
 // This is an isolated surface closure at the real upper carrier's actual
 // coordinate, not a fabricated underlying accident, police event or route.
 const result=scheduled([below,above],[box]),l=result.find(v=>v.route===lowerId),u=result.find(v=>v.route===upperId);
 assert.ok(l&&u,'do not discard another real car on the different deck');
 assert.equal(l,below,'surface box must not project the lower route backward');
 assert.equal(u.brake,true,'same surface closure still holds surface traffic');
 assert.deepEqual(u,responseTraffic([above],[],[box])[0],'upper reservation keeps its original boundary and brake');
 // From the old actual centre, the real swept solver continues forward.
 // No current body is teleported to the nominal queue position.
 const move=createAmbientMotion(),keep=createRoadClearance(),args={world,footprint:fp,isVisible:()=>true};
 assert.ok(move(keep([below],[],phase,fp,null,world),phase,args).length);
 const n=sample(t,phase+50).find(v=>v.route===lowerId);assert.ok(n);
 const next=move(keep(scheduled([n],[box]),[],phase+50,fp,null,world),phase+50,args)[0];
 assert.ok(next);assert.ok((next.y-below.y)*below.d>0);assert.ok(Math.hypot(next.x-below.x,next.y-below.y)<=245*.05+.001);
 assert.equal(fp(next).level,'underpass');
});
test('same-layer or unclassified routed response still holds the actual lower vehicle, never bypasses legitimate closure',()=>{
 const [i,phase,upperId,lowerId]=cases[0],t=tile(i),routes=sample(t,phase);
 const a=routes.find(v=>v.route===upperId),b=routes.find(v=>v.route===lowerId),box=surfaceBox(a);
 const own=scheduled([b],[{...box,level:'underpass'}])[0];assert.ok(own.brake);assert.notEqual(own.y,b.y);
 const unknown=scheduled([b],[],[{x:a.x,y:a.y,policeX:a.x,route:{},e:{stage:'investigation'}}])[0];
 assert.ok(unknown.brake);assert.notEqual(unknown.y,b.y);
 // Unverified current approach is not a tunnel-access authorization.
 const incomplete={at:(x,y)=>y<t.y?undefined:world.at(x,y)};
 const notProven=scheduled([b],[box],[],incomplete)[0];assert.ok(notProven.brake);assert.notEqual(notProven.y,b.y);
});
for(const i of cols)test('real upper-to-surface extension at both exits of '+i+' still stops before the actual surface closure',()=>{
 const t=tile(i),top=t.y+rail.mid-express.half,bottom=t.y+rail.mid+express.half;
 for(const d of [-1,1]){
  const edge=d>0?bottom:top;
  let v;
  for(let phase=-4000;phase<=12000&&!v;phase+=40)
   v=sample(t,phase).find(q=>q.axis===1&&q.d===d&&fp(q).level==='underpass'&&(edge-q.y)*d>4&&(edge-q.y)*d<40);
  assert.ok(v,'existing through route approaches actual portal');
  const box={l:v.x-50,r:v.x+50,t:d>0?edge-25:edge-65,b:d>0?edge+65:edge+25};
  const reach=Math.max(78,fp(v).halfLength+14);
  const held=scheduled([v],[box])[0];
  assert.ok(held.brake,'real exit remains a valid ground obstruction');
  assert.equal(held.y,edge-d*reach,'stop at the actual surface-side start, not the unrelated upper deck portion');
 }
});
test('ordinary non-tunnel road closure behavior is unchanged',()=>{
 const t=tile(9405,row-2);let car;
 for(let phase=0;phase<=8000&&!car;phase+=80)car=sample(t,phase).find(q=>q.axis===1);
 assert.ok(car&&!t.network.tunnel);
 const box=surfaceBox(car);
 assert.deepEqual(scheduled([car],[box]),responseTraffic([car],[],[box]));
});
