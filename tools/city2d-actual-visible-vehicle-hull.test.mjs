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

const fixture=JSON.parse(await readFile(new URL('./fixtures/YD-XL-XLC-YX-9555-terminal-turns.json',import.meta.url)));
const bytes=process.env.XILE_ACTUAL_YX_DISTRICT?await readFile(process.env.XILE_ACTUAL_YX_DISTRICT):null;
if(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),fixture.sourceDigest);
 const raw=JSON.parse(bytes);assert.deepEqual(raw.footways,fixture.footways);
 for(const p of fixture.places){const matching=raw.places.find(q=>q.id===p.id);for(const b of p.blocks)
  assert.deepEqual(matching.blocks.find(q=>q[0]===b[0]&&q[1]===b[1]),b);}
 for(const k of ['specs','legacy'])for(let i=0;i<fixture[k].length;i++)if(fixture[k][i]!=null)
  assert.deepEqual(fixture[k][i],raw[k][i]);
}
const blocks=fixture.places.flatMap(p=>p.blocks.map(b=>readBlock(fixture,p,b)));
const area=bytes?combineRebuildDistricts([openDistrict(JSON.parse(bytes))]):{district:fixture.district,
 around:r=>blocks.filter(b=>overlaps(b.envelope,r,.0001)),at:(x,y)=>blocks.find(b=>contains(b.envelope,x,y))??null,
 metro:{links:[],gates:new Map()},footways:fixture.footways};
const native=nativeProjection({isLegacy:()=>false}).streets(expand(region(simulate(0)),0,()=>{})),
 ground=streetGround(area,native),cache=new Map();
const world=Object.assign(Object.create(native),{at(x,y){
 const i=Math.floor(x/840),j=streetRow(y),k=i+','+j;
 if(!cache.has(k)){const q=ground.lookup(i,j);cache.set(k,q.changed?measuredTile(ground,area,i,j):q.tile)}
 return cache.get(k);
}});
const fp=v=>({...roadVehicleFootprint(v),route:v.route,level:replayRoadLevel(world,v)});
const resumeGround=(from,to,b)=>sweptDriveGround({...from,heading:from.angle},{...to,heading:to.angle},(x,y,a)=>{
 const tile=world.at(x,y);return tile&&!tile.place?.bend&&!tile.avenue&&!tile.network?.tunnel&&!tile.lake&&clearDriveHull(world,[b.halfLength,b.halfWidth],x,y,a);
});
const cases=[[9562,11582,0,'h11582/9562/1'],[9559,11578,12500,'v9559/11581/-1'],[9558,11575,14250,'h11575/9562/-1']];
function sample(row,offset=0){
 const [i,j,t,route]=row,tiles=[];
 for(let x=i-1;x<=i+1;x++)for(let y=j-1;y<=j+1;y++)tiles.push(world.at(streetX(x),streetY(y)));
 const v=tiles.flatMap(q=>flows(q,t+offset,null,null,world)).find(v=>v.route===route);
 assert.ok(v&&!v.bus&&v.shape==='v-coach'&&fp(v).halfLength===132,'real long ordinary fleet, not scheduled transit');
 assert.ok(clearDriveHull(world,[fp(v).halfLength,fp(v).halfWidth],v.x,v.y,v.angle));
 return v;
}
const ext=(v,a)=>a?Math.abs(fp(v).s)*fp(v).halfLength+Math.abs(fp(v).c)*fp(v).halfWidth:
 Math.abs(fp(v).c)*fp(v).halfLength+Math.abs(fp(v).s)*fp(v).halfWidth;
function visible(b,v){const e=ext(v,0),f=ext(v,1);return v.x+e>b.left&&v.x-e<b.right&&v.y+f>b.top&&v.y-f<b.bottom}
function view(v,alongLow,alongHigh){
 const perpendicular=v.axis?v.x:v.y;
 return v.axis?{left:perpendicular-80,right:perpendicular+80,top:alongLow,bottom:alongHigh}:
  {left:alongLow,right:alongHigh,top:perpendicular-80,bottom:perpendicular+80};
}
const position=v=>v.axis?v.y:v.x;
function hostVisible(v,r){return v.x>r.left-120&&v.x<r.right+120&&v.y>r.top-120&&v.y<r.bottom+120}
const args=r=>({world,footprint:fp,viewport:r,isVisible:v=>hostVisible(v,r),resumeGround});
for(const row of cases)test('actual long route '+row[3]+' cannot appear halfway into an already viewed vehicle nose',()=>{
 const v=sample(row),prior=sample(row,-50),p=position(v),r=v.d>0?view(v,p+20,p+500):view(v,p-500,p-20);
 assert.ok(visible(r,v)&&visible(r,prior),'actual metal would already be visible in both frames');
 const advance=createAmbientMotion();assert.equal(advance([prior],row[2]-50,{...args(r),solid:[fp(prior)]}).length,0);
 assert.equal(advance([v],row[2],args(r)).length,0,'no newly admitted partially visible body after a blocker clears');
});
for(const row of cases)test('actual long route '+row[3]+' enters from the exterior only when its real bumper crosses the edge',()=>{
 const v=sample(row),prior=sample(row,-50),p=position(v),q=position(prior),edge=(p+q)/2+v.d*ext(v,v.axis);
 assert.ok((p-q)*v.d>0,'nominal real car is moving');
 const r=v.d>0?view(v,edge,edge+500):view(v,edge-500,edge);
 assert.equal(visible(r,prior),false);assert.ok(visible(r,v));
 const advance=createAmbientMotion();assert.equal(advance([prior],row[2]-50,{...args(r),solid:[fp(prior)]}).length,0);
 const entered=advance([v],row[2],args(r));assert.equal(entered.length,1);assert.equal(entered[0].route,v.route);
});
test('actual camera reveal from a disjoint view still admits the real vehicle on its existing route',()=>{
 const v=sample(cases[0]),p=position(v),advance=createAmbientMotion(),outside=view(v,p+500,p+900),newView=view(v,p-120,p+120);
 assert.equal(advance([],cases[0][2]-50,args(outside)).length,0);
 assert.equal(advance([v],cases[0][2],args(newView))[0].route,v.route);
});
test('actual long civilian vehicle does not disappear until its rear clears the view after nominal samples stop',()=>{
 const row=cases[0],v=sample(row),p=position(v),r=view(v,p-600,p-115),advance=createAmbientMotion();
 let last=advance([v],row[2],args(r))[0],cleared=false;
 assert.ok(last&&visible(r,last));
 for(let n=1;n<=40;n++){
  const out=advance([],row[2]+n*50,args(r));
  if(!out.length){assert.equal(visible(r,last),false,'rear is still visibly on the actual street');cleared=true;break}
  assert.equal(out.length,1);assert.equal(out[0].route,v.route);
  assert.ok(out[0].x>=last.x&&out[0].x-last.x<=12.251);
  last=out[0];
 }
 assert.ok(cleared,'do not retain an already-cleared car forever');
});
test('lost authoritative clock retains the visible rear even with its center outside host 120-unit buffer',()=>{
 const row=cases[0],v=sample(row),p=position(v),r=view(v,p-600,p-125),advance=createAmbientMotion();
 assert.equal(hostVisible(v,r),false);assert.ok(visible(r,v));
 assert.equal(advance([v],row[2],args(r))[0].route,v.route);
 const frozen=advance([],null,args(r));assert.equal(frozen.length,1);assert.equal(frozen[0].x,v.x);assert.ok(frozen[0].stopped);
});
