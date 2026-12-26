import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {boulevard} from '../site/city2d-boulevard.js';
import {rail} from '../site/city2d-corridors.js';
import {clearDriveHull} from '../site/city2d-drive-ground.js';
import {boulevardDivider,boulevardZebraOffset,busApproachX,busTurnLaneY,pedestrianRoadPlace,roadCenter} from '../site/city2d-streets.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const tile=(tram,spine,bridge=false)=>({x:0,y:0,key:42,dy:160,boxes:[],place:{bend:17},
 avenue:{city:0,tram,station:tram,bridge},network:spine?{spine:{number:1}}:null});
test('the cross street is straight on an avenue and retains its bend on the neighbouring district street',()=>{
 const t=tile(true,false),plain={...t,avenue:null};
 assert.equal(roadCenter(plain,440),437);
 assert.equal(roadCenter(t,440),437,'the existing surveyed centre is not overwritten');
 for(let v=0;v<=720;v+=2){
  assert.equal(busApproachX(t,v),420);
  assert.equal(busApproachX(plain,v),roadCenter(plain,v));
 }
 for(const side of [-1,1]){
  assert.equal(busTurnLaneY(t,440,side),rail.mid+side*rail.outer);
  assert.equal(busTurnLaneY(plain,440,side),440+side*36);
  assert.equal(busTurnLaneY(tile(false,false),440,side),440+side*36);
 }
});

const integrated=readFileSync(new URL('../site/city2d-boulevard.js',import.meta.url),'utf8').includes('boulevardDivider(');
test('drawn islands end at the solid edge and a visible zebra stays outside it, including the wider spine',
 {skip:!integrated&&'apply tools/city2d-team3-boulevard.patch in a test copy'},()=>{
 for(const tram of [true,false])for(const spine of [true,false])for(const bridge of [true,false]){
  const t=tile(tram,spine,bridge),{gap,half}=boulevardDivider(t);
  const world={top:0,w:840,h:720,at:()=>t},paint=[];
  const c=new Proxy({roundRect(x,y,w,h){paint.push([this.fillStyle,x,y,w,h])}},
   {get:(obj,k)=>obj[k]??(()=>{})});
  boulevard(c,t,true);
  const rects=color=>paint.filter(r=>r[0]===color).map(r=>r.slice(1));
  const islands=rects(tram?'#96b475':'#efdbad');
  assert.deepEqual(islands,[[0,360-half,420-gap,2*half],[420+gap,360-half,420-gap,2*half]]);
  if(tram){
   const platforms=rects('#e8d9af');
   assert.equal(platforms.length,2);
   for(const [x,y,w] of platforms){
    assert.equal(x,420+gap);assert.equal(x+w,817);
    assert.ok(clearDriveHull(world,[3,3],x-5,y+8,0));
    assert.equal(clearDriveHull(world,[3,3],x+5,y+8,0),false);
   }
   if(!bridge)assert.ok(paint.findIndex(r=>r[0]==='#f4edd2')>paint.findIndex(r=>r[0]==='#b8aa87'));
  }
  const stripes=rects('#f4edd2');
  for(const d of [-1,1]){
   const x=420+d*boulevardZebraOffset(t);
   assert.ok(clearDriveHull(world,[3,3],420+d*(gap-5),360,0));
   assert.equal(clearDriveHull(world,[3,3],420+d*(gap+5),360,0),false);
   assert.equal(stripes.some(([u,,w])=>u===x-10&&w===20),!bridge);
   assert.equal(pedestrianRoadPlace(t,x,360)==='zebra',!bridge);
  }
 }
});
