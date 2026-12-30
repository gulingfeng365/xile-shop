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
import {streetX,streetY,contains,overlaps} from '../site/city2d-rebuild-block.js';
import {flows,roadVehicleFootprint,replayRoadLevel,ordinaryApproachGuard,junctionTraffic,createRoadClearance,stationaryRoadOverlap,responseTraffic,responseTrafficGuard} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {clearDriveHull,sweptDriveGround} from '../site/city2d-drive-ground.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {crossing,instruction} from '../site/city2d-junction.js';
import {rail,express} from '../site/city2d-corridors.js';

const host=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9402-11561-clock-target.json',import.meta.url)));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);
 assert.deepEqual(raw.footways,fixture.footways);
 for(const p of fixture.places){
  const actual=raw.places.find(q=>q.id===p.id);
  for(const b of p.blocks)assert.deepEqual(actual.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);
 }
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links,gates:new Map()},footways:fixture.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k)
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a)
});
const i=9402,j=11561,x=streetX(i),y=streetY(j),tiles=[];
for(let u=i-3;u<=i+3;u++)for(let v=j-2;v<=j+2;v++)tiles.push(world.at(streetX(u),streetY(v)));
const nodes=tiles.map(t=>[t,crossing(t)]).filter(([,n])=>n),view={left:x-2000,right:x+2000,top:y-800,bottom:y+800};
const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;

const closure={l:7896800,r:7897000,t:8324396-72,b:8324396+72};
const box={x:(closure.l+closure.r)/2,y:(closure.t+closure.b)/2,c:1,s:0,halfLength:(closure.r-closure.l)/2,halfWidth:(closure.b-closure.t)/2,level:'surface'};
const id='h11561/9399/1';
assert.equal(pedestrianRoadPlace(world.at(box.x,box.y),box.x,box.y),'road');
function replay(start,useGuard,withFoot=false){
 const move=createAmbientMotion(),queue=junctionTraffic(),clear=createRoadClearance(),trace=new Map();
 const foot={x:7896940,y:8324396,c:1,s:0,halfLength:8.25,halfWidth:8.25,kind:'pedestrian',level:'surface',roadPlace:'road'};
 const releasedAt=20000;
 let prior=new Map(),newEntries=0,hardOverlap=0,footContacts=0,penetrations=0;
 let initialCommitted=false,exitAt=null,seenBoth=new Set(),redCrossings=0;
 for(let t=0;t<=30000;t+=50){
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,t*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,t,null,null,world));
  const active=t>=start&&t<releasedAt?[closure]:[],solid=withFoot&&t<22500?[foot]:[];
  const wanted=responseTraffic(queue(nominal,rules,t,world,visible),[],active,world);
  const out=move(clear(wanted,solid,t,fp,null,world),t,{world,footprint:fp,solid,
   canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible,
   ...(useGuard?{closurePermit:responseTrafficGuard([],active,world)}:{})});
  const cur=new Map(out.map(v=>[v.route,v]));
  const car=cur.get(id),last=prior.get(id);if(car)trace.set(t,car);
  if(t===start&&last)initialCommitted=stationaryRoadOverlap(fp(last),box);
  if(car&&active.length){
   if(stationaryRoadOverlap(fp(car),box))penetrations++;
   else if(initialCommitted&&exitAt===null&&car.x-fp(car).halfLength>=closure.r)exitAt=t;
  }
  for(const v of out){
   const b=fp(v),p=prior.get(v.route),before=p&&fp(p);
   if(active.length&&stationaryRoadOverlap(b,box)&&(!before||!stationaryRoadOverlap(before,box)))newEntries++;
   if(active.length&&v.axis===0&&Math.abs(b.y-box.y)<=72&&Math.abs(b.x-box.x)<350&&v.brake&&v.stopped)seenBoth.add(v.d);
   if(solid.length&&stationaryRoadOverlap(b,foot))footContacts++;
   if(p&&useGuard){
    assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=31,'no teleport during closure/release');
    if(p.axis!==v.axis||p.d!==v.d||p.parkTurn||v.parkTurn||before.level==='underpass'||b.level==='underpass')continue;
    const u=v.axis?'y':'x',w=v.axis?'x':'y',extent=q=>v.axis?Math.abs(q.s)*q.halfLength+Math.abs(q.c)*q.halfWidth:Math.abs(q.c)*q.halfLength+Math.abs(q.s)*q.halfWidth;
    for(const {node,lights} of rules.values()){
     if(lights[v.axis]===2)continue;
     const a=(before[u]-node[u])*v.d+extent(before),z=(b[u]-node[u])*v.d+extent(b),side=(b[w]-node[w])*v.d*(v.axis?-1:1);
     if(side<Math.max(2,v.axis?2:node.median||0)||side>node.widths[v.axis]+2)continue;
     if(a<=-node.bars[v.axis]+1e-7&&z> -node.bars[v.axis]+1e-7)redCrossings++;
    }
   }
  }
  for(let k=0;k<out.length;k++)for(let n=k+1;n<out.length;n++)if(stationaryRoadOverlap(fp(out[k]),fp(out[n])))hardOverlap++;
  prior=cur;
 }
 return {trace,newEntries,penetrations,initialCommitted,exitAt,seenBoth,redCrossings,hardOverlap,footContacts}
}
test('the live ordinary traffic solver uses the same original closure rectangles for its nominal and actual body path',()=>{
 assert.ok(/trafficModule\.responseTrafficGuard\(scenes,closures,world\)/.test(host));
 assert.ok(/closurePermit:closureFrame\.permit/.test(host));
 assert.ok(/responseTraffic\(manageQueues\(traffic,rules,ambientTime\?\?streetTime,world,\s*world63OwnerPlay\?watchedRoadCar:undefined,readRetainedRoadSignal\),scenes,closures,world\)/.test(host));
 // Scheduled public services are still appended separately, not granted
 // a new arbitrary movement by the ordinary background closure guard.
 assert.ok(/moving\.push\(\.\.\.localBuses\)/.test(host));
});
test('actual road closure stops previously outside West Sand vehicle, unlike original target-only clipping; same ID resumes after expiry',t=>{
 const before=replay(4000,false),after=replay(4000,true);
 assert.equal(before.initialCommitted,false);assert.equal(after.initialCommitted,false);
 assert.ok(before.penetrations>=20&&before.newEntries>0,'original target clipping really crossed active closure');
 assert.equal(after.newEntries,0);assert.equal(after.penetrations,0);assert.equal(after.hardOverlap,0);assert.equal(after.redCrossings,0);
 assert.ok(after.seenBoth.has(1)&&after.seenBoth.has(-1),'both real directions can wait');
 const a=after.trace.get(19000),b=after.trace.get(24000);assert.ok(a&&b&&a.brake&&a.stopped);
 assert.ok(a.x+fp(a).halfLength<closure.l);assert.ok(b.x>closure.r);
 for(let time=4000;time<=24000;time+=50)assert.ok(after.trace.has(time),'same actual rendered ID remains present');
 t.diagnostic(JSON.stringify({oldPenetrations:before.penetrations,oldNewEntries:before.newEntries,newPenetrations:after.penetrations,newEntries:after.newEntries,waiting:a.x,afterExpiry:b.x,hardOverlap:after.hardOverlap,redCrossings:after.redCrossings}));
});
test('a genuinely already committed car may clear but an outside bumper cannot become committed by touching the boundary',t=>{
 const r=replay(6000,true);
 assert.ok(r.initialCommitted&&r.exitAt!==null&&r.exitAt<7500,'same ID clears actual active segment, not waits for expiry');
 assert.equal(r.newEntries,0);assert.equal(r.hardOverlap,0);assert.equal(r.redCrossings,0);
 const a=r.trace.get(5950),b=r.trace.get(r.exitAt);
 assert.ok(a&&b&&a.x<b.x&&b.x-fp(b).halfLength>=closure.r);
 for(let time=6000;time<=r.exitAt;time+=50){const p=r.trace.get(time-50),q=r.trace.get(time);assert.ok(p&&q&&q.x>=p.x-.001,'no reverse or missing ID');}
 const guard=responseTrafficGuard([],[closure],world),body=fp(a);
 assert.equal(guard(a,null,body),false,'a cold body is not committed');
 const touching={...body,x:closure.l-body.halfLength},enter={...touching,x:touching.x+2};
 assert.equal(guard(a,touching,enter),false,'edge contact is not entry authority');
 assert.equal(guard(a,body,{...body,x:body.x+10}),true,'real pre-existing overlap can clear');
 t.diagnostic(JSON.stringify({startedInside:true,exitAt:r.exitAt,newEntries:r.newEntries,redCrossings:r.redCrossings}));
});
test('original actual pedestrian stays protected when temporary closure expires and car waits for independent physical clearance',t=>{
 const r=replay(4000,true,true),a=r.trace.get(21500),b=r.trace.get(28000);
 assert.equal(r.newEntries,0);assert.equal(r.footContacts,0);assert.equal(r.hardOverlap,0);assert.equal(r.redCrossings,0);
 assert.ok(a&&b&&a.x<7896940&&b.x>7897000);
 t.diagnostic(JSON.stringify({waitingForFoot:a.x,cleared:b.x,footContacts:r.footContacts}));
});
test('three real grade-separated original spines and both directions retain the old other-deck exception and same-level closure',t=>{
 let checks=0;
 for(const [i,phase,upperId,lowerId] of [
 [9405,320,'a11583/8/1/-1','v9405/11583/1'],[9405,3320,'a11583/9/0/-1','v9405/11583/-1'],
 [9429,320,'a11583/32/1/-1','v9429/11583/1'],[9429,3320,'a11583/33/0/-1','v9429/11583/-1'],
 [9456,4440,'a11583/60/0/-1','v9456/11582/1'],[9456,7000,'a11583/61/1/-1','v9456/11584/-1']]){
  const tile=world.at(streetX(i),streetY(11583)),rows=flows(tile,phase,null,null,world),a=rows.find(v=>v.route===upperId),b=rows.find(v=>v.route===lowerId);
  assert.ok(tile.network.tunnel&&tile.network.spine&&!tile.rebuild);
  const f=fp(a),g=fp(b);assert.equal(f.level,'surface');assert.equal(g.level,'underpass');
  const top=tile.y+rail.mid-express.half,bottom=tile.y+rail.mid+express.half;
  // Both actual carrier centres project into this real upper-deck
  // rectangle; distinguish them by their verified lane/layer, not luck.
  const rect={l:Math.min(a.x,b.x)-90,r:Math.max(a.x,b.x)+90,t:Math.max(top,Math.min(a.y,b.y)-84),b:Math.min(bottom,Math.max(a.y,b.y)+84)};
  assert.ok(rect.t>=top&&rect.b<=bottom&&rect.t<g.y&&rect.b>g.y);
  const guard=responseTrafficGuard([],[rect],world);
  assert.equal(guard(a,null,f),false);assert.equal(guard(b,null,g),true);
  assert.equal(guard(b,g,{...g,y:g.y+b.d*5}),true);
  assert.equal(responseTrafficGuard([],[{...rect,level:'underpass'}],world)(b,null,g),false);
  checks++;
  const d=b.d,edge=d>0?bottom:top;
  let exit=null;
  for(let q=-4000;q<=12000&&!exit;q+=20)exit=flows(tile,q,null,null,world).find(v=>{
   if(v.axis!==1||v.d!==d||fp(v).level!=='underpass')return false;
   const lead=(edge-v.y)*d-fp(v).halfLength;return lead>4&&lead<18
  });
  assert.ok(exit,'actual vertical underpass route before its real surface exit');
  const src=fp(exit),target={...src,y:src.y+d*30},exitRect={l:exit.x-60,r:exit.x+60,t:d>0?edge-10:edge-60,b:d>0?edge+60:edge+10};
  assert.equal(responseTrafficGuard([],[exitRect],world)(exit,src,target),false,'actual adjacent surface approach still stops the complete entering body');
  checks++;
 }
 t.diagnostic(JSON.stringify({checks}));
});

test('an empty closure set preserves every ordinary vehicle field exactly on the same actual signed street',()=>{
 const setup=()=>({move:createAmbientMotion(),queue:junctionTraffic(),clear:createRoadClearance()}),a=setup(),b=setup();
 const noClosure=responseTrafficGuard([],[],world);assert.equal(noClosure.inside,undefined);
 let count=0;
 for(let t=0;t<=6000;t+=50){
  const rules=new Map(nodes.map(([tile,node])=>[tile,{node,...instruction(node,t*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,t,null,null,world));
  assert.equal(responseTraffic(nominal,[],[],world),nominal);
  const run=(s,useGuard)=>s.move(s.clear(s.queue(nominal,rules,t,world,visible),[],t,fp,null,world),t,{world,footprint:fp,
   canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible,...(useGuard?{closurePermit:noClosure}:{})});
  const expected=run(a,false),actual=run(b,true);assert.deepEqual(actual,expected);count+=actual.length
 }
 assert.ok(count>1000)
});
