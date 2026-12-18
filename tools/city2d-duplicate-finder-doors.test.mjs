import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {finderDoorDetails,searchDestinations}=await import('../site/city2d-destination-search.js');
const world=expand(region(simulate(0)),0,()=>{});
const from=[7894107,8347866],metres=u=>u/24;
const rows=[];
for(let i=9396;i<=9399;i++)for(let j=11592;j<=11596;j++){
 const tile=world.at(i*width,originY(j));
 for(const [id,p] of Object.entries(tile.stops))if(p?.[2]){
  const key='door:'+id;
  rows.push({key,name:p[2],near:p,measuredDoor:true,detail:tile.area,point:()=>tile.stops[id]});
 }
}
test('same real west-road mansion labels are distinguishable without changing either original door',()=>{
 assert.equal(blocker('street',...from,world,true),undefined);
 assert.notEqual(pedestrianRoadPlace(world.at(...from),...from),'road');
 const base=searchDestinations(rows,'杏花公馆',from),next=finderDoorDetails(base,from,metres);
 assert.deepEqual(next.map(({key})=>key),base.map(({key})=>key));
 assert.deepEqual(next.map(q=>q.point()),base.map(q=>q.point()));
 assert.ok(next.every((q,i)=>q.point===base[i].point&&q.name===base[i].name&&q.detail===base[i].detail));
 const shown=next.filter(r=>r.detail==='杏花商街 · 杏花西路');
 assert.deepEqual(shown.map(r=>[r.key,r.viewDetail]),[
  ['door:road-965959977','杏花商街 · 杏花西路 · 地图北向 · 直线 30 米'],
  ['door:road-966126609','杏花商街 · 杏花西路 · 地图南向 · 直线 30 米']
 ]);
});
test('north-road bookstore duplicates separate; unmeasured rows and unknown origins do not gain a direction',()=>{
 const base=searchDestinations(rows,'杏花书屋',from);
 const north=finderDoorDetails(base,from,metres).filter(r=>r.detail==='杏花商街 · 杏花北路');
 assert.equal(north.length,4);
 assert.equal(new Set(north.map(r=>r.viewDetail)).size,4);
 assert.equal(finderDoorDetails(base,null,metres),base);
 const stops=base.map(r=>({...r,measuredDoor:false}));
 assert.ok(finderDoorDetails(stops,from,metres).every((q,i)=>q===stops[i]));
});
