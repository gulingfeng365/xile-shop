import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const [{simulate,region},{expand},{streetTop,coreI,coreJ},{wards},{landmarks},{schools},{terminals},{blocker},{findFootPath}]=await Promise.all([
 import('../site/city2d-region.js'),import('../site/city2d-roam.js'),import('../site/city2d-grid.js'),
 import('../site/city2d-atlas.js'),import('../site/city2d-institutions.js'),import('../site/city2d-schools.js'),
 import('../site/city2d-hubs.js'),import('../site/city2d-geometry.js'),import('../site/city2d-journey-guide.js')
]);

const world=expand(region(simulate(0)),0,()=>{});
const tileAt=(i,j)=>world.at(i*840+1,streetTop(j)+3);
const walkable=(x,y)=>!blocker('street',x,y,world,true);

let cachedTiles;
function wardTiles(){
 if(cachedTiles)return cachedTiles;
 const tiles=[],seen=new Set();
 for(const w of wards){
  for(let di=-6;di<6;di++)for(let dj=-6;dj<6;dj++){
   const tile=tileAt(w.i+di,w.j+dj);
   if(tile&&!seen.has(tile.key)){seen.add(tile.key);tiles.push(tile)}
  }
 }
 return cachedTiles=tiles
}

function doorFace(tile,lot){
 const stop=tile.stops[lot.plotId];
 const u=stop[0]-tile.x,v=stop[1]-tile.y,fp=lot.footprint||lot.h||0;
 if(Math.abs(u-lot.u)<10&&v>=lot.v-6)return 'S';
 if(Math.abs(u-lot.u)<10&&v<=lot.v-fp+6)return 'N';
 return u>lot.u?'E':'W'
}

function approach(tile,lot){
 const stop=tile.stops[lot.plotId];
 for(const [dx,dy] of [[0,0],[0,12],[0,-12],[12,0],[-12,0],[8,8],[-8,8],[8,-8],[-8,-8]]){
  if(walkable(stop[0]+dx,stop[1]+dy))return [stop[0]+dx,stop[1]+dy]
 }
 return null
}
function snapPoint(x,y){
 let best=null,bestD=Infinity;
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
  const a=Math.round(x/10)*10+i*10,b=Math.round(y/10)*10+j*10,d=(a-x)**2+(b-y)**2;
  if(d<bestD&&walkable(a,b)){best=[a,b];bestD=d}
 }
 return best
}
function reachable(tile,street,door){
 const from=snapPoint(...street)||street,to=snapPoint(...door);
 if(to){
  const path=findFootPath(from,to,{width:world.w,passable:walkable,maxNodes:1200});
  if(path?.length)return true
 }
 // Avenue south doors can sit on a thin walkable strip that the 10-unit
 // path grid never snaps to. Check the open mid-block gap and south strip.
 if(!walkable(...door)||!walkable(...street))return false;
 const waypoints=[[tile.x+420,tile.y+280+(tile.dy||0)],[tile.x+420,tile.y+680],[tile.x+420,door[1]],door];
 let [x,y]=street;
 for(const [tx,ty] of waypoints){
  const steps=Math.max(1,Math.ceil(Math.hypot(tx-x,ty-y)/6));
  for(let i=1;i<=steps;i++){
   const nx=x+(tx-x)*i/steps,ny=y+(ty-y)*i/steps;
   if(!walkable(nx,ny))return false
  }
  x=tx;y=ty
 }
 return true
}

function streetPoint(tile,lot){
 const face=doorFace(tile,lot),stop=tile.stops[lot.plotId];
 const cy=tile.y+280+(tile.dy||0),cx=tile.x+420+(tile.place?.bend||0);
 const guesses=[
  face==='N'?[stop[0],cy]:face==='S'?[stop[0],cy]:face==='E'?[cx,stop[1]]:[cx,stop[1]],
  [stop[0],cy],[stop[0],tile.y+280],[stop[0],tile.y+440],[cx,stop[1]],
  [stop[0],tile.y+40],[stop[0],tile.y+680],[tile.x+40,stop[1]],[tile.x+800,stop[1]]
 ];
 for(const guess of guesses)if(walkable(...guess))return guess;
 for(let d=16;d<=120;d+=8){
  for(const p of [[stop[0],stop[1]-d],[stop[0],stop[1]+d],[stop[0]+d,stop[1]],[stop[0]-d,stop[1]]])
   if(walkable(...p))return p
 }
 return null
}

test('ward lakes and ponds stay rare while dry blocks use varied scenery',()=>{
 const tiles=wardTiles();
 const water=tiles.filter(t=>t.water||t.lake);
 const kind2=tiles.filter(t=>t.place?.kind===2);
 const emptyLakeLots=tiles.filter(t=>t.place&&!t.place.pond&&t.lots?.[2]&&!t.lots[2].use&&!t.place.canal);
 const scenes=new Set(tiles.map(t=>t.scenery||t.place?.scenery).filter(Boolean));
 assert.equal(tiles.length,272160);
 assert.ok(water.length<=8,'repeated lake/water scenery must stay geographically scarce');
 assert.ok(kind2.length<=8,'lake-kind wards must not repeat across blocks');
 assert.ok(emptyLakeLots.length<=12,'former lake lots should be rebuilt unless a real pond remains');
 for(const name of ['plaza','pocket-park','courtyard','commercial-green','civic-square'])
  assert.ok(scenes.has(name),name);
 const lake=tileAt(coreI+1,coreJ+1);
 assert.ok(lake.lake&&lake.water&&lake.stops['湖心桥']);
});

test('building doors face north, east, west and south and stay reachable from the adjacent street',()=>{
 const tiles=wardTiles();
 const faces={N:0,E:0,S:0,W:0};
 let doors=0,reached=0;
 for(const tile of tiles){
  for(const lot of tile.lots||[]){
   if(!lot.use||!tile.stops[lot.plotId])continue;
   doors++;
   faces[doorFace(tile,lot)]++;
   const door=approach(tile,lot),street=streetPoint(tile,lot);
   assert.ok(door,lot.plotId+' door approach');
   assert.ok(street,lot.plotId+' adjacent street');
   assert.ok(reachable(tile,street,door),lot.plotId+' walk from street');
   reached++
  }
 }
 assert.ok(doors>100000);
 assert.equal(reached,doors);
 for(const face of ['N','E','S','W'])assert.ok(faces[face]>100,face+' '+faces[face]);
 assert.ok(faces.S<doors,'doors are no longer all south-facing');
});

test('landmark, school, station and palace entrances still resolve',()=>{
 for(const q of landmarks){
  const tile=tileAt(q.i,q.j),stop=tile.stops[q.id];
  assert.ok(stop,q.name);
  assert.equal(tile.lots.find(l=>l.plotId===q.id)?.facing||'S','S');
  assert.ok(approach(tile,tile.lots.find(l=>l.plotId===q.id)),q.name);
 }
 assert.deepEqual(tileAt(landmarks[1].i,landmarks[1].j).stops[landmarks[1].id].slice(0,2),[7890300,8343720]);
 const school=schools[0],schoolTile=tileAt(school.i,school.j);
 assert.ok(schoolTile.stops[school.id]);
 assert.ok(walkable(...schoolTile.stops[school.id].slice(0,2))||approach(schoolTile,schoolTile.lots.find(l=>l.plotId===school.id)));
 const terminal=terminals[0],station=tileAt(terminal.i,terminal.j);
 const gate=station.stops['metro-'+station.key];
 assert.ok(gate);
 assert.deepEqual(gate.slice(0,2),[7893290,8346600]);
});
