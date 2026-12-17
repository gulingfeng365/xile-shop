import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {anchors}=await import('../site/city2d-grid.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {entranceFaces,lotDoorGeometry,surveyLotFrontage}=await import('../site/city2d-building-frontage.js');
const world=expand(region(simulate(0)),0,()=>{});
const get=(i,j,id)=>{
 const tile=world.at(i*width,originY(j)),lot=tile.lots.find(l=>l.plotId===id);
 assert.ok(lot?.use,id);
 return {tile,lot};
};

test('one real mapped block has consistent four cardinal wall/renderer mappings without moving its footprint',()=>{
 const {tile,lot}=get(9399,11593,'road-965959986');
 const x=lot.u,y=lot.v,d=lot.footprint,w=lot.w,stop=tile.stops[lot.plotId];
 const before=structuredClone({lot,stop,boxes:tile.boxes});
 const results=Object.fromEntries(Object.keys(entranceFaces).map(side=>[side,lotDoorGeometry(lot,side)]));
 assert.deepEqual(results,{
  south:{side:'south',wall:[x,y],apron:[x,y+30],orbitFace:0,eyeFace:2,span:w},
  east:{side:'east',wall:[x+w/2,y-d/2],apron:[x+w/2+30,y-d/2],orbitFace:1,eyeFace:1,span:d},
  north:{side:'north',wall:[x,y-d],apron:[x,y-d-30],orbitFace:2,eyeFace:0,span:w},
  west:{side:'west',wall:[x-w/2,y-d/2],apron:[x-w/2-30,y-d/2],orbitFace:3,eyeFace:3,span:d}
 });
 assert.deepEqual(stop.slice(0,2),[tile.x+x,tile.y+y+30]);
 assert.deepEqual({lot,stop,boxes:tile.boxes},before);
 assert.equal(lotDoorGeometry(lot,'constructor'),null)
});

test('real 杏花 and 云埠 east/west frontages reach a painted walk strip, but one north proposal is rejected',()=>{
 const east=get(9399,11593,'road-965959986'),west=get(10635,10691,'district-1-11');
 const south=get(9397,11593,'road-965959976');
 for(const [side,{tile,lot}] of [['east',east],['west',west],['south',south]]){
  const proof=surveyLotFrontage(world,tile,lot,side);
  assert.ok(proof,side);
  assert.ok(proof.clearDistance>=0&&proof.clearDistance<8,side);
  const {curb:[u,v],apron:[x,y]}=proof;
  assert.ok(!blocker('street',tile.x+u,tile.y+v,world,true));
  assert.ok(!blocker('street',tile.x+x,tile.y+y,world,true));
  assert.notDeepEqual(side==='south'?['existing-stop']:tile.stops[lot.plotId].slice(0,2),[tile.x+x,tile.y+y])
 }
 assert.equal(surveyLotFrontage(world,east.tile,east.lot,'north'),null);
 // Verified geography is intentionally not an entry switch on named houses or firms.
 assert.equal(world.venues.get(east.lot.plotId),east.lot);
 assert.equal(world.venues.get(west.lot.plotId),west.lot)
});

test('official center survey separates existing south entrances from hypothetical frontage geometry',()=>{
 const count={}, examined=new Set();
 for(const [i,j] of anchors){
  for(const [di,dj] of [[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]]){
   const tile=world.at((i+di)*width,originY(j+dj));
   if(!tile||examined.has(tile.key))continue;
   examined.add(tile.key);
   for(const lot of tile.lots){
    const stop=tile.stops[lot.plotId],south=lotDoorGeometry(lot);
    if(!lot.use||!stop||!south||lot.frontage)continue;
    assert.equal(stop[0],tile.x+south.wall[0],lot.plotId);
    assert.ok(stop[1]>tile.y+south.wall[1],lot.plotId);
    count[lot.use]=(count[lot.use]||0)+1
   }
  }
 }
 assert.ok(examined.size>=63*9-2);
 assert.deepEqual(Object.keys(count).sort(),['civic','education','healthcare','office','residential','retail']);
 const {i,j,id}=apartment(0),tile=world.at(i*width,originY(j)),home=tile.lots.find(l=>l.plotId===id);
 assert.equal(home.plotId+':1',id+':1');
 assert.equal(tile.stops[id][1],tile.y+home.v+30);
 for(const key of ['stop'+tile.key,id])assert.ok(tile.stops[key],key);
 assert.ok(wards[0].city===0);
 console.info(JSON.stringify({surveyTiles:examined.size,byUse:count,south:Object.values(count).reduce((a,b)=>a+b,0)}))
});


test('茶岭里 has a valid north door by one short turn to its existing sidewalk',()=>{
 const {tile,lot}=get(8347,10887,'road-907134681');
 const proof=surveyLotFrontage(world,tile,lot,'north');
 assert.ok(proof?.turn);
 assert.deepEqual(proof.wall,[607.5,90]);assert.deepEqual(proof.apron,[607.5,60]);
 assert.ok(Math.abs(proof.curb[0]-500.9607654385169)<1e-8);
 assert.equal(proof.curb[1],proof.apron[1]);
 assert.equal(proof.apron[1]<proof.wall[1],true);
 for(let step=0;step<=Math.ceil(proof.clearDistance);step++){
  const x=tile.x+Math.max(proof.curb[0],proof.apron[0]-step),y=tile.y+proof.apron[1];
  assert.ok(!blocker('street',x,y,world,true));assert.equal(pedestrianRoadPlace(tile,x,y),null)
 }
 assert.deepEqual(tile.stops[lot.plotId].slice(0,2),[7012087.5,7838988]);
 assert.equal(lot.plotId+':1','road-907134681:1')
});
