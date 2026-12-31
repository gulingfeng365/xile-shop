// CITY_NATIONAL=1 XILE_LEGACY_COAST_PUBLIC_ROOT=/absolute/isolated-copy node --test tools/city2d-legacy-civilian-coast.test.mjs
// The root must contain the captured public /world63-assets civilian site modules
// under site/. The manifest pins the exact actually served original dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
assert.equal(process.env.CITY_NATIONAL,'1');
assert.ok(process.env.XILE_LEGACY_COAST_PUBLIC_ROOT,'provide the captured actually served legacy public dependency directory');
const root=resolve(process.env.XILE_LEGACY_COAST_PUBLIC_ROOT),path=n=>resolve(root,'site',n);
const sig=s=>createHash('sha256').update(s).digest('hex');
const m=JSON.parse(readFileSync(new URL('../development/world63-legacy-civilian-coast-packed-patch.json',import.meta.url),'utf8'));
for(const [p,h]of Object.entries(m.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(root,p))),h,'exact public original '+p);
const before=m.originalLegacyAmbient;
assert.equal(sig(before),m.variants[0].before);
let after=before;
for(const [a,b]of m.legacyAmbient){assert.equal(after.split(a).length,2);after=after.replace(a,()=>b);}
assert.equal(sig(after),m.variants[0].after);
let reverse=after;
for(const [a,b]of [...m.legacyAmbient].reverse()){assert.equal(reverse.split(b).length,2);reverse=reverse.replace(b,()=>a);}
assert.equal(reverse,before);
const local=async n=>import(pathToFileURL(path(n)).href);
const importAmbient=async source=>import('data:text/javascript;base64,'+Buffer.from(source.replace(/from '(\.\/[^']+)'/g,(_m,s)=>"from '"+new URL(s,pathToFileURL(path('city2d-ambient-motion.js'))).href+"'")).toString('base64'));
const {createAmbientMotion:oldMotion}=await importAmbient(before),{createAmbientMotion:newMotion}=await importAmbient(after);
const {region,simulate}=await local('city2d-region.js'),{expand}=await local('city2d-roam.js');
const {streetRow,streetTop,streetInset,coreI,coreJ}=await local('city2d-grid.js');
const {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance}=await local('city2d-traffic.js');
const {crossing,instruction}=await local('city2d-junction.js');
const {clearDriveHull,driveWater,sweptDriveGround,waterHullClear,waterSweepClear}=await local('city2d-drive-ground.js');
const {coastFerryStops,coastSea,coastDeck}=await local('city2d-coast-ferry.js');
const {models}=await local('city2d-vehicles.js');
const world=expand(region(simulate(0)),0,()=>{});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car',parked:!!(v.parked||v.selfParked),selfParked:!!v.selfParked,depotKey:v.depotKey});
const ordinary=v=>!v.parked&&!v.selfParked&&!v.depotKey&&/^(?:[hv][0-9]+\/-?[0-9]+|a[0-9]+\/-?[0-9]+\/[0-9]+)\/-?1$/.test(v.route)&&(!v.bus||(!v.vehicleId&&!v.line&&/^h[0-9]/.test(v.route)));
const dry=v=>{const b=fp(v);return waterHullClear(world,[b.halfLength,b.halfWidth],v.x,v.y,v.angle);};
const tilesAround=(x,y,r)=>{const i=Math.floor(x/840),j=streetRow(y),out=[],seen=new Set();
 for(let u=i-r;u<=i+r;u++)for(let v=j-r;v<=j+r;v++){const q=world.at(u*840+420,streetTop(v)+streetInset(v)+280);if(q&&!seen.has(q.key)){seen.add(q.key);out.push(q);}}
 return out;
};
function pipeline(create,tiles,visible){
 const move=create(),mq=junctionTraffic(),clear=createRoadClearance(),wide=new Set(tiles.filter(q=>q.fourLane).map(q=>q.key));
 const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)});
 return (t,filter=ordinary)=>{
  const rules=new Map(tiles.map(tile=>{const node=crossing(tile);return [tile,node&&{node,...instruction(node,t*50,[],[],t)}]}).filter(([,r])=>r));
  const nominal=tiles.flatMap(q=>flows(q,t,null,wide)).filter(filter);
  const resolveRule=node=>{const tile=world.at(node.x,node.y),current=tile&&crossing(tile);
   if(!current||current.key!==node.key||current.x!==node.x||current.y!==node.y||current.median!==node.median||
     current.bars.some((v,i)=>v!==node.bars[i])||current.widths.some((v,i)=>v!==node.widths[i]))return {invalidGeometry:true};
   return {...instruction(current,t*50,[],[],t),tile};
  };
  const scheduled=mq(nominal,rules,t,world,visible,resolveRule);
  const out=move(clear(scheduled,[],t,fp,null,world),t,{world,footprint:fp,canAdvance:ordinaryApproachGuard(rules),resumeGround,isVisible:visible});
  return {nominal,out};
 };
}
const witnesses=[{route:'v15912/2092/-1',t:2250,wet:4081,sea:3635,moveWet:6,dry:5996,moving:39},{route:'v15916/2092/-1',t:2450,wet:4443,sea:3490,moveWet:8,dry:6585,moving:46}];
for(const [idx,stop]of coastFerryStops.entries())test('actual old '+stop.name+' never cold-spawns or sweeps an ordinary chassis into real water; same visible physical body stops',t=>{
 const expect=witnesses[idx],tiles=tilesAround(stop.x,stop.landY,2);
 assert.equal(tiles.length,25);
 const view={left:stop.x-1500,right:stop.x+1500,top:stop.landY-1200,bottom:stop.landY+750};
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 function sample(create){
  const frame=pipeline(create,tiles,visible),last=new Map(),moving=new Set(),witness=new Map();
  let wet=0,sea=0,dryCount=0,nominalSea=0,moveWet=0,cold=0,hold=0;
  for(let ms=0;ms<=15000;ms+=50){
   const {nominal,out}=frame(ms),wetNominal=new Set(nominal.filter(v=>visible(v)&&!dry(v)).map(v=>v.route));
   nominalSea+=nominal.filter(v=>visible(v)&&coastSea(v.x,v.y)&&!coastDeck(v.x,v.y)).length;
   const seen=new Set();
   for(const v of out){if(!ordinary(v)||!visible(v))continue;assert.ok(!seen.has(v.route),'one body per ordinary route');seen.add(v.route);
    const failed=!dry(v),previous=last.get(v.route);
    if(failed){wet++;if(!previous)cold++;if(previous&&!previous.failed)moveWet++;if(coastSea(v.x,v.y)&&!coastDeck(v.x,v.y))sea++;}else dryCount++;
    const step=previous?Math.hypot(v.x-previous.x,v.y-previous.y):0;
    if(previous&&step>.1)moving.add(v.route);
    if(!failed&&previous&&!previous.failed&&previous.ms===ms-50&&wetNominal.has(v.route)&&(v.stopped||v.brake)&&step<=31)hold++;
    if(v.route===expect.route)witness.set(ms,{x:v.x,y:v.y,dry:!failed,brake:!!v.brake,stopped:!!v.stopped});
    last.set(v.route,{x:v.x,y:v.y,failed,ms});
   }
  }
  return {wet,sea,dryCount,nominalSea,moveWet,cold,hold,moving:moving.size,witness};
 }
 const old=sample(oldMotion),next=sample(newMotion);
 assert.ok(old.wet>1000&&old.sea>1000&&old.moveWet>0&&old.cold>0,'the real prior pipeline penetrates water both cold and during motion');
 assert.equal(next.nominalSea,old.nominalSea);assert.equal(next.wet,0);assert.equal(next.sea,0);assert.equal(next.moveWet,0);assert.equal(next.cold,0);
 assert.ok(next.dryCount>4000&&next.moving>20&&next.hold>20,'real dry traffic and witnessed physical held bodies remain');
 const oldPrev=old.witness.get(expect.t-50),oldAt=old.witness.get(expect.t),newPrev=next.witness.get(expect.t-50),newAt=next.witness.get(expect.t);
 assert.ok(oldPrev?.dry&&oldAt&&!oldAt.dry&&newAt?.dry&&(newAt.brake||newAt.stopped));
 assert.deepEqual([newPrev.x,newPrev.y],[oldPrev.x,oldPrev.y],'same existing driver and prior actual position');
 let p=newPrev;
 for(let ms=expect.t;ms<=expect.t+1000;ms+=50){const v=next.witness.get(ms);assert.ok(v?.dry,'same visible body may not disappear');assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=31,'no new teleport');p=v;}
 t.diagnostic(JSON.stringify({old:{wet:old.wet,sea:old.sea,moveWet:old.moveWet,cold:old.cold},new:{wet:next.wet,dry:next.dryCount,moving:next.moving,hold:next.hold},same:expect.route,t:expect.t,before:oldPrev,oldAt,newAt}));
});
for(const [name,x,y,minX,maxX,minY,maxY]of [['canal',8922480+420,7689600+44,339,501,0,97],['harbor',8195880+420,8473520+44,365,475,0,174]])test('real old native '+name+' deck remains traversable; no automatic water crossing is invented',t=>{
 const tile=world.at(x,y),tiles=tilesAround(x,y,1);
 assert.ok(name==='canal'?tile.place?.canal&&!tile.place.promenade:tile.harbor);
 assert.ok(waterHullClear(world,[35,15],tile.x+420,tile.y+44,Math.PI/2));
 const deck=()=>new Map(),hist=deck(),visible=v=>Math.abs(v.x-x)<900&&Math.abs(v.y-y)<850;
 const frame=pipeline(newMotion,tiles,visible);
 for(let ms=0;ms<=18000;ms+=50){
  const {out}=frame(ms,v=>v.axis===1&&/^v[0-9]/.test(v.route)&&!v.bus);
  for(const v of out){if(v.x<=tile.x+minX||v.x>=tile.x+maxX||v.y<=tile.y+minY||v.y>=tile.y+maxY)continue;
   assert.ok(dry(v),'original lawful bridge deck remains dry');
   const r=hist.get(v.route)??{start:v.y,end:v.y,d:v.d};r.end=v.y;hist.set(v.route,r);
  }
 }
 assert.ok([...hist.values()].some(r=>(r.end-r.start)*r.d>50),'an original actual ordinary lane body traverses this deck');
 t.diagnostic(JSON.stringify([...hist]));
});
test('old manual lake water and ordinary legal painted bridge remain exactly the existing ground rules',()=>{
 const lake=world.at((coreI+1)*840+10,streetTop(coreJ+1)+10);
 assert.ok(lake.lake);const [cx,cy,rx,ry]=lake.water;const x=lake.x+cx,y=lake.y+cy;
 assert.equal(driveWater(lake,x,y),true);assert.equal(waterHullClear(world,models.sedan,x,y,0),false);
 assert.equal(waterSweepClear(world,models.sedan,{x,y:y-ry-55,angle:Math.PI/2},{x,y:y+ry+55,angle:Math.PI/2}),false);
 assert.equal(waterHullClear(world,models.sedan,lake.x+35,lake.y+440,0),true);
 assert.ok(m.unchanged.some(p=>p.n==='city2d-drive-ground.js'&&p.before===m.publicLegacyDependencies['site/city2d-drive-ground.js']));
});

// Independently discovered actual legacy map: labels field/urban etc are
// not national land authority. These are original native road slots, not
// invented terrain, and all four must run the existing full older pipeline.
for(const [i,j]of [[10865,1296],[10906,1272],[10949,1247],[10622,1164]])test('actual unmarked national shoreline '+i+'/'+j+' cold and moving body remains dry',t=>{
 const x=i*840+420,y=streetTop(j)+streetInset(j)+280,tiles=tilesAround(x,y,1);
 const visible=v=>Math.abs(v.x-x)<900&&Math.abs(v.y-y)<850;
 const center=world.at(x,y),old=pipeline(oldMotion,tiles,visible),next=pipeline(newMotion,tiles,visible);
 let oldWet=0,newWet=0,nextDry=0,unmarkedWet=0,first=null;
 for(let ms=0;ms<=3000;ms+=100){
  const a=old(ms),b=next(ms);assert.deepEqual(a.nominal,b.nominal,'same ordinary original nominal source');
  for(const v of a.out){if(!ordinary(v)||!visible(v)||dry(v))continue;oldWet++;
   const q=world.at(v.x,v.y),marked=q.zone==='coast'||q.lake||q.water||q.place?.canal||q.harbor||q.portBasin||q.rebuild?.waterRects?.length;
   if(!marked){unmarkedWet++;if(!first)first={route:v.route,x:v.x,y:v.y,ms,zone:q.zone};}
  }
  for(const v of b.out){if(!ordinary(v)||!visible(v))continue;if(dry(v))nextDry++;else newWet++;}
 }
 assert.ok(oldWet>0&&unmarkedWet>0,'actual missing native wet marker is proven, not invented terrain');
 assert.equal(newWet,0,'whole national geometry is the authority, even outside coast-marked terrain');
 t.diagnostic(JSON.stringify({tile:[i,j],centerZone:center.zone,oldWet,unmarkedWet,first,nextWet:newWet,nextDry}));
});
test('isolated carry of exact prior wet legacy car retains same physical body and no origin rebound',async t=>{
 // Instrument only the isolated harness to capture and carry the true old
 // motion owner state; neither source candidate nor regular runtime exposes it.
 const observe='previous.clear();for(const [key,entry] of nextFrame)previous.set(key,entry);\n  return output;';
 assert.equal(before.split(observe).length,2);
 const {createAmbientMotion:trace}=await importAmbient(before.replace(observe,observe.replace('return output;','globalThis.__coastPrevious=previous; return output;')));
 const stop=coastFerryStops[0],tiles=tilesAround(stop.x,stop.landY,2),visible=v=>Math.abs(v.x-stop.x)<1700&&Math.abs(v.y-stop.landY)<1200;
 const f=pipeline(trace,tiles,visible),id='v15912/2092/-1';
 let oldState;
 for(let ms=0;ms<=2250;ms+=50){f(ms);if(ms===2250)oldState=globalThis.__coastPrevious.get(id);}
 assert.ok(oldState&&!dry(oldState.car),'old actual body already entered water, not a fabricated coordinate');
 globalThis.__coastSeed={state:new Map([[id,oldState]]),world,lastTime:2250};
 const start='const previous=new Map();\n let lastTime=null,scope=null;';
 assert.equal(after.split(start).length,2);
 const {createAmbientMotion:resume}=await importAmbient(after.replace(start,'const previous=new Map(globalThis.__coastSeed.state);\n let lastTime=globalThis.__coastSeed.lastTime,scope=globalThis.__coastSeed.world;'));
 const step=pipeline(resume,tiles,visible);let prev=oldState.car,held=0;
 for(let ms=2300;ms<=3250;ms+=50){
  const {out}=step(ms,v=>v.route===id);const q=out.find(v=>v.route===id);
  assert.ok(q,'the already visible prior body cannot vanish from the current frame');
  const dist=Math.hypot(q.x-prev.x,q.y-prev.y);assert.ok(dist<=31,'no rebasing or teleporting the old physical body');
  if(!dry(q)){assert.equal(dist,0);assert.ok(q.brake||q.stopped);held++;}
  prev=q;
 }
 assert.ok(held>0);t.diagnostic(JSON.stringify({route:id,old:[oldState.car.x,oldState.car.y],last:[prev.x,prev.y],held}));
 delete globalThis.__coastSeed;delete globalThis.__coastPrevious;
});
test('unrelated actual inland east-west express-junction identities and positions remain exactly unchanged by this legacy water candidate',t=>{
 const j=11583,coords=[9404,9405,9406,9407,9408],tiles=coords.map(i=>world.at(i*840+420,streetTop(j)+streetInset(j)+280));
 assert.ok(tiles.some(q=>q?.avenue&&q.network?.tunnel));
 const visible=v=>v.x>coords[0]*840&&v.x<(coords.at(-1)+1)*840&&Math.abs(v.y-(streetTop(j)+streetInset(j)+280))<480;
 const a=pipeline(oldMotion,tiles,visible),b=pipeline(newMotion,tiles,visible);let samples=0,ids=new Set();
 for(let ms=0;ms<=10000;ms+=50){const filter=v=>ordinary(v)&&/^a[0-9]/.test(v.route);
  const x=a(ms,filter),y=b(ms,filter);assert.deepEqual(y.out,x.out);for(const v of y.out){assert.ok(dry(v));samples++;ids.add(v.route);}
 }
 assert.ok(samples>100&&ids.size>4);t.diagnostic(JSON.stringify({samples,ids:ids.size}));
});
