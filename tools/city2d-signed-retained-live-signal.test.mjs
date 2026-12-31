// CITY_NATIONAL=1 XILE_REAL_WINDOW_MAP=<signed rail-map> node --test this
// Actual signed map, route fleet and authority signal policy, isolated.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {expand} from '../site/city2d-roam.js';
import {region,simulate} from '../site/city2d-region.js';
import {streetX,streetY} from '../site/city2d-rebuild-block.js';
import {streetGround} from '../site/city2d-rebuild-ground.js';
import {openDistrict} from '../site/city2d-rebuild-district.js';
import {combineRebuildDistricts,measuredTile} from '../site/city2d-rebuild-world.js';
import {streetRow} from '../site/city2d-grid.js';
import {flows,junctionTraffic,roadVehicleFootprint,ordinaryApproachGuard,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {installation,instruction} from '../site/city2d-junction.js';
import {onRoad} from '../site/city2d-streets.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const dir=process.env.XILE_REAL_WINDOW_MAP??fileURLToPath(new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url));
const read=p=>fs.readFileSync(path.join(dir,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const pin=JSON.parse(read('pin.json')),manifest=JSON.parse(read('manifest.json')),bytes=read('districts/YD-XL-XLC-YX.json');
assert.equal(hash(bytes),manifest.districts.find(x=>x.id==='YD-XL-XLC-YX').digest);
const snapshot=await openMapSnapshot({pin,read,acceptCandidate:true});
const area=combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),base=nativeProjection(snapshot).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,base),cache=new Map();
const world=Object.assign(Object.create(base),{at(x,y){const i=Math.floor(x/840),j=streetRow(y),q=ground.lookup(i,j);if(!q.changed)return q.tile;
 const k=i+','+j;if(!cache.has(k))cache.set(k,measuredTile(ground,area,i,j));return cache.get(k)}});
const body=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
const progress=(v,n)=>v.d*(v[v.axis?'y':'x']-n[v.axis?'y':'x']);
const front=v=>{const b=body(v);return v.axis?Math.abs(b.s)*b.halfLength+Math.abs(b.c)*b.halfWidth:Math.abs(b.c)*b.halfLength+Math.abs(b.s)*b.halfWidth};
const picked=[];
for(const [i,j] of [[9406,11562],[9404,11561],[9404,11562],[9405,11558],[9407,11565],[9406,11559],[9405,11561]]){
 const tile=world.at(streetX(i),streetY(j)),node=installation(tile);
 if(!node?.signal||tile.network?.tunnel)continue;
 for(let t=500;t<10000;t+=20){
  const raw=flows(tile,t,null,new Set([tile.key]),world);
  const car=raw.find(v=>{const dist=progress(v,node),nose=dist+front(v);return !v.bus&&v.axis===picked.length%2&&nose<=-node.bars[v.axis]-5&&nose>=-node.bars[v.axis]-55&&Math.abs(v[v.axis?'x':'y']-node[v.axis?'x':'y'])<=node.widths[v.axis]+18});
  if(!car)continue;
  const order={key:node.key,at:t*50-1000,until:t*50+500000,mode:car.axis?'南北放行':'东西放行'},orders=[order];
  const start=instruction(node,t*50,orders,[],t);
  if(start.lights[car.axis]!==0)continue;
  let g=t+120;while(g<t+11000&&instruction(node,g*50,orders,[],g).lights[car.axis]!==2)g+=20;
  if(g>=t+11000)continue;
  const q=junctionTraffic(),rules=new Map([[tile,{...start,node}]]),track=()=>true;
  const a=q([car],rules,t,world,track).find(v=>v.route===car.route),b=q([],new Map(),t+20,world,track,()=>start).find(v=>v.route===car.route);
  if(!a||!b)continue;
  picked.push({i,j,tile,node,car,t,g,orders,start});break;
 }
 if(picked.length===2)break;
}
assert.equal(picked.length,2,'two distinct real signal/route pairs from signed native geometry');
const host=fs.readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const buildResolver=(f,phase,orders=f.orders,missing=false)=> {
 const start=host.indexOf('   const readRetainedRoadSignal=node=>{'),end=host.indexOf('   const scheduled=responseTraffic(manageQueues',start);
 if(start<0||end<=start)return node=>({...instruction(node,phase*50,orders,[],phase),tile:f.tile});
 const source=host.slice(start,end);
 return Function('world','installation','streetInstruction','streetEventsNow','roadTime',source+';return readRetainedRoadSignal;')(
 world,installation,(node,_events,motion)=>missing?{mode:'等待同步',lights:[0,0]}:instruction(node,motion*50,orders,[],motion),[],phase)
};
const rulesAt=(f,phase,orders=f.orders)=>new Map([[f.tile,{...instruction(f.node,phase*50,orders,[],phase),node:f.node}]]);
const seed=(q,f)=>{
 let a=q([f.car],rulesAt(f,f.t),f.t,world,()=>true).find(v=>v.route===f.car.route);
 // The original signalled queue is allowed to creep toward its real red
 // stop. Let the real manual clearing phase finish before panning.
 for(let t=f.t+20;t<f.g;t+=20)if(instruction(f.node,t*50,f.orders,[],t).lights[f.car.axis]===0)
  a=q([],rulesAt(f,t),t,world,()=>true).find(v=>v.route===f.car.route)??a;
 return a;
};
for(const f of picked)test('actual signed '+f.i+'/'+f.j+' '+f.car.route+' retained red releases under current green, next red guarded; reentry preserves exact identity',()=>{
 const q=junctionTraffic(),a=seed(q,f);assert.ok(a);const off=new Map(),green=instruction(f.node,f.g*50,f.orders,[],f.g);
 assert.equal(green.lights[f.car.axis],2);
 let k=0;
 const resolver=buildResolver(f,f.g),b=q([],off,f.g,world,()=>true,node=>{assert.equal(node.key,f.node.key);k++;return resolver(node)}).find(v=>v.route===f.car.route);
 assert.ok(b);assert.equal(b.route,a.route);assert.ok(progress(b,f.node)>progress(a,f.node)+.001,'same retained queue must actually start on green');
 assert.ok(Math.hypot(b.x-a.x,b.y-a.y)<=130,'no nominal teleport');assert.equal(k,1);assert.equal(off.get(f.tile).lights[f.car.axis],2);
 const t=f.g+50,order={key:f.node.key,at:t*50,until:t*50+500000,mode:f.car.axis?'东西放行':'南北放行'},red=instruction(f.node,t*50,[order],[],t);
 assert.deepEqual(red.lights,[0,0]);const offRed=new Map(),c=q([],offRed,t,world,()=>true,buildResolver(f,t,[order])).find(v=>v.route===a.route);
 assert.ok(c&&progress(c,f.node)>=progress(b,f.node)-.001);assert.equal(offRed.get(f.tile).lights[f.car.axis],0);
 const b0=body(a),u=a.axis?'y':'x',n=f.node,edge=n.bars[a.axis],lead=front(a),from={...b0,[u]:n[u]+a.d*(-edge-lead-8)},to={...from,[u]:from[u]+a.d*12};
 assert.equal(ordinaryApproachGuard(offRed)(a,from,to),false,'actual same current red stops a not-yet-entered body');
 assert.equal(ordinaryApproachGuard(off)(a,from,to),true,'actual green permits the same approach');
 const missing=new Map();q([],missing,t+50,world,()=>true,buildResolver(f,t+50,[],true));
 assert.deepEqual(missing.get(f.tile).lights,[0,0]);assert.equal(ordinaryApproachGuard(missing)(a,from,to),false);
 const visible=rulesAt(f,t+100,[order]),again=q([],visible,t+100,world,()=>true,buildResolver(f,t+100,[order])).filter(v=>v.route===a.route);
 assert.equal(again.length,1);assert.ok(progress(again[0],n)>=progress(c,n)-.001);assert.ok(Math.hypot(again[0].x-c.x,again[0].y-c.y)<=80);
 const movedWorld=Object.assign(Object.create(world),{at:world.at.bind(world)});
 assert.equal(q([],new Map(),t+150,movedWorld,()=>true,()=>green).some(v=>v.route===a.route),false,'actual new world scope cannot resurrect prior identity');
 console.log(JSON.stringify({pin:pin.revision,tile:[f.i,f.j],key:n.key,route:a.route,greenAdvance:progress(b,n)-progress(a,n),redGuard:true,missingAllRed:true,reentry:again[0].route}));
});
test('actual source callback refuses different or grade-separated node geometry, never adds an obsolete light',()=>{
 const f=picked[0],q=junctionTraffic();seed(q,f);
 const rules=new Map(),before=q([],rules,f.g+50,world,()=>true,()=>({invalidGeometry:true})).find(v=>v.route===f.car.route);
 assert.ok(before,'same body remains retained while geometry verification is unavailable');assert.equal(rules.size,0,'no stale geometry in active signal guard');
 const guard=ordinaryApproachGuard(new Map([[f.tile,{...f.start,node:f.node}]]));
 const b=body(f.car),u=f.car.axis?'y':'x',to={...b,[u]:b[u]+30*f.car.d,level:'underpass'};
 assert.equal(guard(f.car,{...b,level:'underpass'},to),true,'genuine underpass remains independent of surface red');
});
for(const f of picked)test('actual continuous road solver holds and then releases the same signed retained car '+f.car.route+' across paint reentry',()=>{
 const q=junctionTraffic(),a=seed(q,f),move=createAmbientMotion(),n=f.node;
 const args={world,footprint:body,isVisible:()=>true,resumeGround:()=>true};
 const initial=move([a],f.g-20,{...args,canAdvance:ordinaryApproachGuard(rulesAt(f,f.g-20))});
 let previous=initial.find(v=>v.route===a.route);assert.ok(previous,'real stopped body enters its legal scene');
 let passed=false,entered=false,maxStep=0,frames=0;
 for(let k=0;k<90;k++){
  const now=f.g+k*50,rules=k<35?new Map():rulesAt(f,now);
  const target=q([],rules,now,world,()=>true,buildResolver(f,now));
  const actual=move(target,now,{...args,canAdvance:ordinaryApproachGuard(rules)}).filter(v=>v.route===a.route);
  assert.equal(actual.length,1,'same visible identity must not disappear/duplicate, frame '+k);
  const car=actual[0],step=Math.hypot(car.x-previous.x,car.y-previous.y);maxStep=Math.max(maxStep,step);
  assert.ok(progress(car,n)>=progress(previous,n)-.001,'no backwards frame '+k);
  assert.ok(step<=35,'no physical jump '+step+' at '+k);
  assert.ok(onRoad(world.at(car.x,car.y),car.x,car.y),'same existing road ground');
  entered ||= progress(car,n)+front(car)>-n.bars[a.axis];
  passed ||= progress(car,n)-front(car)>n.bars[a.axis];
  previous=car;frames++;
 }
 assert.ok(entered&&passed,'the entire same car passes real junction on current green');
 console.log(JSON.stringify({tile:[f.i,f.j],route:a.route,frames,maxStep,entered,passed}));
});
