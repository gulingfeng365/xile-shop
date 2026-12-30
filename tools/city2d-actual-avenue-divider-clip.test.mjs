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
import {sweptDriveGround,clearDriveHull,driveSurface,driveWater} from '../site/city2d-drive-ground.js';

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
import {rail,section} from '../site/city2d-corridors.js';
import {onRoad} from '../site/city2d-streets.js';
const source=await readFile(new URL('../site/city2d-boulevard.js',import.meta.url),'utf8');
assert.match(source,/c\.rect\(road\.edge<0\?360:0,0,480,720\);c\.clip\(\)/,'actual painted divider/rail clip');
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v),kind:v.bus?'bus':'car'});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const t=world.at(x,y);return t&&!t.place?.bend&&!t.avenue&&!t.network?.tunnel&&!t.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});
for(const i of [9397,9468])for(const j of [11583,11596])test('actual '+i+'·'+j+' clipped avenue end keeps unpainted median physically clear but real full median solid',()=>{
 const tile=world.at(streetX(i),streetY(j)),road=tile.avenue;
 assert.ok(road&&road.edge===(i===9397?-1:1)&&!tile.rebuild);
 assert.equal(ground.lookup(i,j).changed,false);
 const mid=tile.y+rail.mid,cut=tile.x+(road.edge<0?360:480),x=tile.x+(road.edge<0?620:220);
 assert.equal(section(road,cut-tile.x).mix,1,'known exact paint seam');
 assert.equal(section(road,x-tile.x).mix,1);
 assert.equal(onRoad(tile,x,mid),false,'no ordinary route into the real reserved centre, beyond the legal side crossing');
 assert.equal(driveSurface(tile,x,mid),null,'full divider remains physical');
 const before=cut+road.edge*30;
 assert.ok(section(road,before-tile.x).mix<1);
 assert.equal(onRoad(tile,before,mid),false,'do not expand automatic road classification');
 assert.ok(driveSurface(tile,before,mid),'painted approach does not contain a fixed imaginary divider');
 const interior=tile.x+(road.edge<0?700:140);
 assert.equal(driveSurface(tile,interior,mid),null,'retained full-width rail/median still blocks');
 assert.equal(driveWater(tile,before,mid),false,'no wet-ground permission added');
});
test('actual westbound crane’s complete hull can clear the genuine unpainted taper after a real opposing obstruction is absent',()=>{
 const i=9397,j=11596,t=world.at(streetX(i),streetY(j)),x=t.x,y=streetY(j),
  tiles=[],route='a11596/0/0/-1';
 for(let u=i-2;u<=i+2;u++)for(let v=j-1;v<=j+1;v++)tiles.push(world.at(streetX(u),streetY(v)));
 const crossings=tiles.map(crossing).filter(Boolean),view={left:x-1400,right:x+1400,top:y-300,bottom:y+300};
 const visible=v=>v.x>view.left-120&&v.x<view.right+120&&v.y>view.top-120&&v.y<view.bottom+120;
 const move=createAmbientMotion(),mq=junctionTraffic(),clear=createRoadClearance();
 let car=null;
 for(let phase=0;phase<=5600;phase+=50){
  const rules=new Map(crossings.map(node=>[node.key,{node,...instruction(node,phase*50)}]));
  const nominal=tiles.flatMap(q=>flows(q,phase,null,null,world));
  const out=move(clear(mq(nominal,rules,phase,world,visible),[],phase,fp,null,world),phase,{world,footprint:fp,
   canAdvance:ordinaryApproachGuard(rules),resumeGround,viewport:view,isVisible:visible});
  const current=out.find(v=>v.route===route);if(current)car=current;
 }
 assert.ok(car&&car.shape==='v-crane'&&car.stopped,'actual existing blocked car from complete real traffic');
 assert.ok(Math.abs(car.x-x-70.60132083017379)<.01&&Math.abs(car.y-y+53.6523559615016)<.01,'same recorded real pose');
 const b=fp(car),px=b.x-(b.halfLength-5)*b.c+(b.halfWidth-6)*b.s,py=b.y-(b.halfLength-5)*b.s-(b.halfWidth-6)*b.c;
 assert.ok(Math.abs(px-x-171.4400009792298)<.01&&Math.abs(py-y+73.84048578701913)<.01,'actual rear inner hull vertex');
 const tile=world.at(px,py);
 assert.equal(onRoad(tile,px,py),false,'no fake automatic road');
 assert.ok(driveSurface(tile,px,py),'no painted or real divider on this clip');
 assert.ok(clearDriveHull(world,[b.halfLength,b.halfWidth],b.x,b.y,car.angle),'the real full hull no longer intersects imaginary track');
 // Seed a separate isolated replay of that existing exact observed pose
 // with the opposing actor absent; no live vehicle is moved or removed.
 const isolated=createAmbientMotion();let current=isolated([car],5600,{world,footprint:fp,resumeGround,viewport:view,isVisible:visible})[0];
 assert.ok(current);
 for(let n=1;n<=26;n++){
  const next=isolated([],5600+n*50,{world,footprint:fp,resumeGround,viewport:view,isVisible:visible})[0];assert.ok(next);
  assert.equal(next.route,route);assert.ok(next.x<=current.x+.001);
  assert.ok(Math.hypot(next.x-current.x,next.y-current.y)<=12.251);
  const q=fp(next);assert.ok(clearDriveHull(world,[q.halfLength,q.halfWidth],next.x,next.y,next.angle));current=next;
 }
 assert.ok(current.x<car.x-100,'existing body continues only when its real collision path is clear');
});
