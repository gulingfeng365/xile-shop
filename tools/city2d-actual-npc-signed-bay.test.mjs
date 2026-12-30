import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
process.env.CITY_NATIONAL='1';
const {sampleNpcStreetMobility}=await import('../site/city2d-npc-street-mobility.js');
const module=await import('../site/city2d-npc-street-mobility.js');
const {nativeProjection}=await import('../site/city2d-rebuild-native.js');
const {expand}=await import('../site/city2d-roam.js');
const {region,simulate}=await import('../site/city2d-region.js');
const {streetX,streetY}=await import('../site/city2d-rebuild-block.js');
const {parkingBays,throughLane,onRoad}=await import('../site/city2d-streets.js');
const {streetGround}=await import('../site/city2d-rebuild-ground.js');
const {openDistrict}=await import('../site/city2d-rebuild-district.js');
const {combineRebuildDistricts}=await import('../site/city2d-rebuild-world.js');
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{}));
const expectedDigest='8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4';
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes)assert.equal(createHash('sha256').update(bytes).digest('hex'),expectedDigest);
const signed=bytes?streetGround(combineRebuildDistricts([openDistrict(JSON.parse(bytes))]),native):null;
function actual(i,j,key,bays){
 const tile=native.at(streetX(i),streetY(j));
 assert.equal(tile.key,key);assert.equal(tile.rebuild,undefined);
 assert.deepEqual(parkingBays(tile),bays);
 if(signed){const q=signed.lookup(i,j);assert.equal(q.changed,false,'exact original retained native tile has no replacement');assert.equal(q.tile.key,key);assert.deepEqual(parkingBays(q.tile),bays)}
 return tile
}
const b=(x,y,length,dir)=>({x,y,length,dir});
const noBay=[
 [9402,11560,240802642],[9430,11564,240885986],[9432,11564,240885988]
];
for(const [i,j,key] of noBay)test('actual signed four-lane tile '+key+' has no real parking origin and cannot cold-spawn a counterfeit street car',()=>{
 const tile=actual(i,j,key,[]);assert.equal(tile.fourLane,true);
 for(const ms of [0,5000,10000,17000,23000,28000]){
  const scope={},mob=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,continuityScope:scope});
  assert.equal(mob.cars.length,0);assert.equal(mob.stats.carDrive,0);assert.equal(mob.stats.carBoard,0);assert.equal(mob.hidden.size,0);
 }
});
const example=[
 [9399,11565,240906784,[b(675,526,126,1),b(659,354,122,-1)],false],
 [9399,11569,240990100,[b(665,526,126,1),b(649,354,122,-1)],false],
 [9399,11573,241073416,[b(646,526,126,1),b(767.5,526,105,1),b(630,354,122,-1)],true],
 [9399,11577,241156732,[b(662,526,126,1),b(783.5,526,105,1),b(646,354,122,-1)],true],
 [9399,11581,241240048,[b(676,526,126,1),b(660,354,122,-1)],false],
 [9402,11568,240969274,[b(661,526,126,1),b(782.5,526,105,1),b(645,354,122,-1)],false],
 [9402,11569,240990103,[b(661,526,126,1),b(782.5,526,105,1),b(645,354,122,-1)],false],
 [9402,11575,241115077,[b(661,526,126,1),b(782.5,526,105,1),b(645,354,122,-1)],false]
];
function poses(q){
 const [i,j,key,bays]=q,tile=actual(i,j,key,bays),scope={};let last=null,first=null,moving=0,drive=0,wrong=0,stops=new Set();
 for(let ms=0;ms<=84000;ms+=100){
  const m=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,continuityScope:scope});
  assert.equal(m.cars.length,1);const c=m.cars[0];assert.equal(c.route,'npc-car-'+key);
  if(last){const delta=Math.hypot(c.x-last.x,c.y-last.y);assert.ok(delta<=14.0001,'same old body cannot teleport');if(delta>.01&&!c.selfParked)moving++}
  const d=Math.sign(Math.cos(c.heading));
  if(!c.selfParked&&Math.abs(c.y-(tile.y+throughLane(tile,c.x-tile.x,-d)))<2)wrong++;
  if(c.selfParked){assert.ok(bays.some(p=>tile.x+p.x===c.x&&tile.y+p.y===c.y&&p.dir===d),'not an invented parking bay');stops.add(c.x+','+c.y)}
  else assert.ok([-c.halfLength,0,c.halfLength].every(a=>[-c.halfWidth,0,c.halfWidth].every(b=>onRoad(tile,c.x+a,c.y+b))),'moving body must stay in actual lane/bay envelope');
  if(m.stats.carDrive)drive++;
  if(!first)first=c;last=c
 }
 return {first,last,moving,drive,wrong,stops:[...stops]}
}
for(const q of example)test('actual native bay geometry '+q[2]+' retains its own route, rejects any wrong lane and keeps only a real forward excursion',t=>{
 const r=poses(q);
 assert.equal(r.wrong,0);assert.equal(r.last.selfParked,true);
 if(q[4]){
  assert.ok(r.moving>90&&r.drive>90);assert.ok(r.last.x>r.first.x+90);assert.equal(r.last.heading,0)
 }else{
  assert.equal(r.moving,0);assert.equal(r.drive,0);assert.deepEqual([r.first.x,r.first.y],[r.last.x,r.last.y]);
 }
 t.diagnostic(JSON.stringify({key:q[2],moving:r.moving,driving:r.drive,stops:r.stops,wrong:r.wrong}));
});
test('an independently visible legitimate same-direction car remains at its last pose while a real destination is physically occupied',()=>{
 const q=example[2],tile=actual(...q.slice(0,4)),scope={};
 let before=null,held=null,at=null;
 for(let ms=0;ms<=30000;ms+=100){
  const m=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,continuityScope:scope});
  const c=m.cars[0];if(!c.selfParked&&before&&!before.selfParked&&c.x>before.x+.001){at=ms;before=c;break}before=c
 }
 assert.ok(at&&before&&!before.selfParked);
 const blocked={x:before.x+2,y:before.y,heading:before.heading,halfLength:before.halfLength,halfWidth:before.halfWidth};
 for(let ms=at+100;ms<=at+1000;ms+=100){
  const m=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms,continuityScope:scope,occupied:[blocked]});
  assert.equal(m.cars.length,1);held=m.cars[0];
  assert.equal(held.route,before.route);assert.deepEqual([held.x,held.y],[before.x,before.y]);assert.equal(held.yielding,true)
 }
 const resumed=sampleNpcStreetMobility({tiles:[tile],crowd:[],ms:at+1100,continuityScope:scope}).cars[0];
 assert.equal(resumed.route,before.route);assert.ok(Math.hypot(resumed.x-held.x,resumed.y-held.y)<=14.0001)
});
test('old/new host named imports remain available; this patch does not change real transport interfaces',()=>{
 for(const name of ['sampleNpcStreetMobility','hijackSeatPose','tramPose','sidewalkSafeFromTraffic','isSpecialStreetShape','npcCarFootprint','scheduledBusRiders'])assert.equal(typeof module[name],'function');
});
