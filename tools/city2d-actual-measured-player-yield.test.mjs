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
import {flows,roadVehicleFootprint,replayRoadLevel,junctionTraffic,ordinaryApproachGuard,createRoadClearance,
 stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {instruction,crossing} from '../site/city2d-junction.js';
import {sweptDriveGround,clearDriveHull} from '../site/city2d-drive-ground.js';

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9468-native-avenue-lane-seams.json',import.meta.url)));
const signedFootways=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9555-terminal-turns.json',import.meta.url)));
assert.equal(signedFootways.sourceDigest,fixture.sourceDigest);
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);assert.deepEqual(raw.footways,signedFootways.footways);
 for(const p of fixture.places){const matching=raw.places.find(q=>q.id===p.id);for(const b of p.blocks)
  assert.deepEqual(matching.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);}
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)
  assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:fixture.links??[],gates:new Map()},footways:signedFootways.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),
 ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=world.at(x,y);return tile&&!tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});



const j=11561,i=9405,t=world.at(streetX(i),streetY(j)),mid=streetY(j);
function bodyMargin(v){const b=fp(v);return (v.y-mid)*v.d-Math.abs(b.s)*b.halfLength-Math.abs(b.c)*b.halfWidth}
function playerAhead(v){return{x:v.x+v.d*180,y:v.y,c:v.d,s:0,halfLength:42,halfWidth:19,level:'surface',kind:'car'}}
test('actual Xishajie 9404→9405 signed two-way seam ordinary mixer yields with its entire body in the correct road half',()=>{
 assert.ok(!ground.lookup(i-1,j).changed&&ground.lookup(i,j).changed&&t.rebuild.through(0,-1)&&t.rebuild.through(0,1));
 const phase=1500,normal=flows(t,phase,null,null,world).find(v=>v.route==='h11561/9405/-1');
 assert.ok(normal);assert.equal(normal.shape,'v-mixer');assert.equal(normal.y,8324324);assert.equal(normal.x,7900305);
 const player=playerAhead(normal),wanted=flows(t,phase,player,null,world).find(v=>v.route===normal.route);
 assert.ok(wanted&&bodyMargin(wanted)>=Math.min(2,bodyMargin(normal))-1e-8,'no opposing half overhang from avoidance');
 const move=createAmbientMotion(),visible=()=>true,view={left:normal.x-500,right:normal.x+500,top:normal.y-300,bottom:normal.y+300};
 const out=move([wanted],phase,{world,footprint:fp,solid:[player],viewport:view,isVisible:visible});
 assert.equal(out.length,1,'legitimate original actor still admitted');assert.equal(out[0].route,normal.route);
 assert.ok(bodyMargin(out[0])>=2-1e-8);assert.ok(!stationaryRoadOverlap(fp(out[0]),player),'original stopped player body remains solid');
 // Follow the original lane and the stationary obstacle over subsequent
 // phases. No backward displacement, sudden replacement or passage through
 // the obstacle occurs. The player here is only a local synthetic fixture.
 let last=out[0];
 for(let n=1;n<=20;n++){
  const phase2=phase+n*50,nominal=flows(t,phase2,player,null,world).filter(v=>v.route===normal.route);
  const [now]=move(nominal,phase2,{world,footprint:fp,solid:[player],viewport:view,isVisible:visible,resumeGround});
  assert.ok(now&&now.route===normal.route);assert.ok(bodyMargin(now)>=1.9);
  assert.ok(!stationaryRoadOverlap(fp(now),player));assert.ok(Math.hypot(last.x-now.x,last.y-now.y)<=31);last=now
 }
});
test('every actual checked measured opposing lane retains prior body clearance; ordinary absence and other lane rules unchanged',()=>{
 let counts=[0,0];
 for(const k of [9405,9406,9407,9408]){
  const tile=world.at(streetX(k),mid);if(!tile.rebuild?.through(0,-1)||!tile.rebuild.through(0,1))continue;
  for(const phase of [0,500,1500,2500,3500,4500])for(const normal of flows(tile,phase,null,null,world).filter(v=>v.axis===0&&!v.bus)){
   const player=playerAhead(normal),q=flows(tile,phase,player,null,world).find(v=>v.route===normal.route);
   assert.ok(q);assert.ok(bodyMargin(q)>=Math.min(2,bodyMargin(normal))-1e-8,normal.route);
   const far=flows(tile,phase,{x:player.x+normal.d*1000,y:player.y},null,world).find(v=>v.route===normal.route);assert.deepEqual(far,normal);
   counts[normal.d>0?1:0]++
  }
 }
 assert.ok(counts.every(x=>x>0));
 // The retained native four-lane block on the other side of this actual
 // seam has no measured two-way restriction shape: its original lateral
 // avoidance is not reclassified as illegal by this narrow fix.
 const legacy=world.at(streetX(i-1),mid);assert.ok(legacy.fourLane&&!legacy.rebuild);
 const normal=flows(legacy,1500,null,null,world).find(v=>v.axis===0&&!v.bus);assert.ok(normal);
 const obstacle=playerAhead(normal),q=flows(legacy,1500,obstacle,null,world).find(v=>v.route===normal.route),distance=Math.abs(obstacle.x-normal.x),f=Math.max(0,Math.min(1,(340-distance)/218)),mix=f*f*(3-2*f),shift=obstacle.y>=mid?-36:36;
 const expected=normal.d>0?Math.max(normal.y+mix*shift,mid+8):Math.min(normal.y+mix*shift,mid-8);
 assert.equal(q.y,expected);assert.equal(q.angle,normal.angle+normal.d*Math.sign(obstacle.x-normal.x)*shift/160*4*mix*(1-mix));
});

// The fixtures above inject a player directly. In the official renderer the
// moving player is a solid obstacle, never a request for lateral displacement.
test('official street traffic keeps player avoidance in the collision pipeline',async()=>{
 const source=await readFile(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(source,/flows\(\s*tile\s*,\s*ambientTargetTime\s*,\s*world63OwnerPlay\s*\?\s*undefined\s*:/);
 assert.match(source,/world63OwnerPlay\s*\?\s*moveAmbientTraffic\(\s*keepRoadClear\(\s*scheduled\s*,\s*closureFrame\.solid\b/);
});
