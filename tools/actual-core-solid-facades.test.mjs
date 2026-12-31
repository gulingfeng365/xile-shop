import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const visual=process.env.XILE_CORE_VISUAL_SITE?pathToFileURL(process.env.XILE_CORE_VISUAL_SITE+'/'):new URL('../site/',import.meta.url);
const physical=process.env.XILE_CORE_PHYSICAL_SITE?pathToFileURL(process.env.XILE_CORE_PHYSICAL_SITE+'/'):visual;
const file=(dir,name)=>import(new URL(name,dir));
const [
 {homes,footprint,camera,rotate,streetscape,facadeHeight},{perspectiveView,buildingSolid},{groundPitch,heightFactor},
 {coreStops,streetFixtureBoxes,blocker},{coreX,coreY,metre,streetRow},
 {openMapSnapshot},{nativeProjection},{expand},{region,simulate},
 {streetGround},{districtWindow,combineRebuildDistricts,measuredTile}
]=await Promise.all([
 file(visual,'city2d-orbit.js'),file(visual,'city2d-perspective.js'),file(visual,'city2d-projection.js'),
 file(physical,'city2d-geometry.js'),file(physical,'city2d-grid.js'),file(physical,'city2d-map-reader.js'),
 file(physical,'city2d-rebuild-native.js'),file(physical,'city2d-roam.js'),file(physical,'city2d-region.js'),
 file(physical,'city2d-rebuild-ground.js'),file(physical,'city2d-rebuild-world.js')]);
assert.equal(process.env.CITY_NATIONAL,'1');
const root=process.env.XILE_SIGNED_MAP_ROOT??new URL('../development/map-versioning/rebuild/rail-map',import.meta.url).pathname;
const read=k=>readFileSync(join(root,k)),pin=JSON.parse(read('pin.json'));
assert.equal(pin.manifestDigest,'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27');
const view=await openMapSnapshot({pin,read,acceptCandidate:true,limit:24});
const world=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
const tile=world.at(coreX+155,coreY+27);
const area=combineRebuildDistricts(await Promise.all(districtWindow(coreX+155,coreY+27).map(d=>view.district(d,pin))));
const ground=streetGround(area,world),i=Math.floor(coreX/840),j=streetRow(coreY+27);
assert.equal(tile.key,0);assert.equal(ground.lookup(i,j).changed,false);
assert.equal(measuredTile(ground,area,i,j),null);
const ids=['home','shop','school','bank'],oldPaint={
 home:[156,170,200,96],shop:[640,175,276,115],school:[190,491,294,220],bank:[640,491,264,164]
};
const worldRect=id=>{const [x,y,w,h]=coreStops[id][4];return [x+coreX,y+coreY,w,h]};
const near=(a,b)=>Math.abs(a-b)<1e-6;
const eqPoint=(a,b)=>a.length===b.length&&a.every((v,i)=>near(v,b[i]));
const eqPoly=(a,b)=>a.length===b.length&&a.every((v,i)=>eqPoint(v,b[i]));
function mockCanvas(draws){
 const c={width:1680,height:1120},state={};
 const ctx=new Proxy(state,{get(o,k){if(k in o)return o[k];return (...args)=>{
  if(k==='drawImage')draws.push(args);
  if(k==='measureText')return {width:10};
  if(k==='getTransform')return {a:1,b:0,c:0,d:1,e:0,f:0};
  if(k==='createLinearGradient'||k==='createRadialGradient')return {addColorStop(){}};
 }},set(o,k,v){o[k]=v;return true}});
 c.getContext=()=>ctx;return c;
}
const screen=[400,800],horizon=screen[1]*.45,lens=Math.min(screen[0]*.91,screen[1]*1.28);
globalThis.devicePixelRatio=1;
function firstPerson(p,heading){
 const polygons=[];let path=[],color;
 const ctx={
  set fillStyle(v){color=v},get fillStyle(){return color},
  createLinearGradient(){return {addColorStop(){}}},setTransform(){},fillRect(){},save(){},restore(){},translate(){},scale(){},arc(){},
  beginPath(){path=[]},closePath(){},lineTo(...p){path.push(p)},
  fill(){polygons.push({color,points:path.slice()})},stroke(){},
 };
 const canvas={getContext:()=>ctx,getBoundingClientRect:()=>({width:screen[0],height:screen[1]}),dataset:{}};
 perspectiveView(canvas,{initial:heading,figure(){},canSee:()=>true}).frame({x:p[0],y:p[1],room:'street',world,people:[],props:[],night:false,t:100});
 return polygons;
}
function wallPoints(rect,side,p,heading,height){
 const [x,y,w,h]=rect,corners=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 const a=corners[side],b=corners[(side+1)%4],c=Math.cos(heading),s=Math.sin(heading);
 const project=([u,v],z)=>{
  const depth=c*(u-p[0])+s*(v-p[1]);assert.ok(depth>0);
  return [screen[0]*.5+(-s*(u-p[0])+c*(v-p[1]))*lens/depth,horizon-(z-1.56*metre)*lens/depth];
 };
 return [project(a,0),project(b,0),project(b,height),project(a,height)];
}
test('physical retained core, four actual blocked hulls and former lookup entrances remain unchanged',()=>{
 assert.equal(ids.length,4);
 for(const id of ids){
  const lot=homes.find(x=>x.plotId===id),rect=coreStops[id][4],actual=worldRect(id),s=buildingSolid(tile,lot);
  assert.ok(streetFixtureBoxes(tile).some(x=>x.every((n,i)=>n===rect[i])));
  assert.equal(tile.stops[id],undefined);assert.deepEqual(tile.stops['former/'+id].slice(0,2),[coreX+coreStops[id][0],coreY+coreStops[id][1]]);
  assert.deepEqual([s.x,s.y,s.width,s.depth],actual,id+' exact physical footprint');
  assert.ok(near(s.height*heightFactor(groundPitch),facadeHeight(lot)));
  const [x,y,w,d]=actual;
  for(const p of [[x+w/2,y+2],[x+w/2,y+d-2],[x+1,y+d/2],[x+w-1,y+d/2]]){
   assert.equal(blocker('street',...p,world,false),'stone');assert.equal(ground.clear(p,p,0),false);
  }
  assert.ok(ground.clear(tile.stops['former/'+id].slice(0,2),tile.stops['former/'+id].slice(0,2),8),id+' unchanged former landmark reachable');
 }
 assert.equal(homes.find(x=>x.plotId==='bus').u,296);
 assert.equal(footprint(homes.find(x=>x.plotId==='bus')),32);
});
test('four actual retained structures project original physical corner walls in rotated view, preserving original artwork crops',t=>{
 const draws=[],saved=globalThis.document;
 globalThis.document={createElement:()=>mockCanvas(draws)};t.after(()=>globalThis.document=saved);
 const atlas={width:1680,height:1120},renderer=streetscape({original:atlas,treeStamp:atlas,frontStamp:()=>atlas,trees:[],fade:()=>false});
 const p=[coreX+420,coreY+280],W=1800,H=1800;
 for(const a of [.00000001,Math.PI/2,Math.PI,3*Math.PI/2]){
  const out=mockCanvas(draws),cam=camera(a,p[0],p[1],W,H,1,W/2-p[0],H/2-p[1],true);
  const hits=renderer(out.getContext(),[tile],cam,...p,false,W,H,[],0);
  for(const id of ids){
   const [x,y,w,d]=worldRect(id),lot=homes.find(q=>q.plotId===id);
   const corners=[[x,y+d],[x+w,y+d],[x+w,y],[x,y]];
   const base=corners.map(([u,v])=>{const k=rotate(u-p[0],v-p[1],a);return [k[0],k[1]*groundPitch]});
   const h=facadeHeight(lot);
   const cap=base.map(([u,v])=>[u,v-h]);
   let visible=0;
   for(let i=0;i<4;i++){const j=(i+1)%4;if(base[j][0]-base[i][0]<.001)continue;visible++;
    const poly=[base[i],base[j],cap[j],cap[i]];
    assert.equal(hits.filter(q=>q.id===id&&eqPoly(q.points,poly)).length,1,id+' actual wall in rotation '+a);
   }
   assert.ok(visible>0);
  }
 }
 for(const [id,[u,v,w,h]] of Object.entries(oldPaint)){
  const [left]=coreStops[id][4];
  const expected=[2*(u-w/2),2*(v-h),2*w,2*h,u-w/2-left,-h,w,h];
  assert.ok(draws.some(([src,...args])=>src===atlas&&eqPoint(args,expected)),id+' preserved artwork source and x alignment');
 }
});
test('first-person visible physical walls, at actual reachable street/yard viewpoints',()=>{
 for(const id of ids){
  const rect=worldRect(id),lot=homes.find(q=>q.plotId===id),[x,y,w,d]=rect;
  const height=facadeHeight(lot)/heightFactor(groundPitch);
  let visible=0;
  for(const [side,nx,ny,cx,cy] of [[0,0,-1,x+w/2,y],[1,1,0,x+w,y+d/2],[2,0,1,x+w/2,y+d],[3,-1,0,x,y+d/2]]){
   let witness;
   for(const off of [180,240,300,360,420]){
    const p=[cx+nx*off,cy+ny*off];if(!ground.clear(p,p,8))continue;
    const heading=Math.atan2(-ny,-nx),expected=wallPoints(rect,side,p,heading,height);
    if(expected.some(([a,b])=>!Number.isFinite(a)||!Number.isFinite(b)))continue;
    const polygons=firstPerson(p,heading);if(polygons.some(q=>eqPoly(q.points,expected))){witness=p;break;}
   }
   if(witness)visible++;
  }
  assert.ok(visible>=2,id+' at least two exact actual walls are rendered from clear ground, got '+visible);
 }
});
