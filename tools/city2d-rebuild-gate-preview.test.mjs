import test from 'node:test';
import assert from 'node:assert/strict';
import {createGatePreview} from '../site/city2d-rebuild-guide.js';

function fixture(){
 const station={entry:{point:[800,0]},exitId:'verified-gate',station:{}};
 let solves=0,clears=0,area={metro:{gates:new Map([[station.exitId,station]])}};
 const world={area:()=>area,ground:()=>({clear:()=>{clears++;return true}})};
 const preview=createGatePreview({solve:(_,p)=>{solves++;return {gate:station,arrived:false,distanceM:(800-p[0])/24}}});
 // Match nearby(p)'s point/time and invalidation key, without browser state.
 let last='',route=null;
 function frame(t,p,walking=false){
   const {moving,revision}=preview.observe(world,p,null,walking,t);
   const key=Math.round(p[0]/12)+'/'+Math.round(p[1]/12)+'/'+walking+'/'+moving+'/'+revision;
   if(key!==last){last=key;route=walking?null:preview.nearest(world,p,null,moving)}
   return route;
 }
 return {station,frame,solves:()=>solves,clears:()=>clears,drive(){
   preview.reset();last='';route=null;
 },replace(){area={metro:{gates:new Map()}}}};
}
test('manual walking and running keep a verified station suggestion without per-half-metre synchronous solves',()=>{
 for(const speed of [32,88]){
   const f=fixture();assert.equal(f.frame(0,[0,0]).gate,f.station);
   const at=t=>[t/1000*speed,0];
   for(let t=20;t<=4000;t+=20){
     const p=f.frame(t,at(t));assert.equal(p.gate,f.station);assert.equal(p.preview,true);
   }
   assert.equal(f.solves(),1);
   // Last moved at 4000; stopped at the same coordinates, then settle.
   f.frame(4100,at(4000));assert.equal(f.solves(),1);
   const q=f.frame(4160,at(4000));assert.equal(q.gate,f.station);assert.equal(q.preview,undefined);
   assert.equal(f.solves(),2);
   f.frame(4180,at(4000));assert.equal(f.solves(),2);
 }
});
test('automatic navigation, natural stop, driving and map replacement retain original admission boundaries',()=>{
 const f=fixture();f.frame(0,[0,0]);
 for(let t=20;t<=1000;t+=20)assert.equal(f.frame(t,[t/24,0],true),null);
 assert.equal(f.solves(),1);f.frame(1120,[1000/24,0]);assert.equal(f.solves(),1);
 assert.equal(f.frame(1160,[1000/24,0]).gate,f.station);assert.equal(f.solves(),2);
 f.drive();
 assert.equal(f.frame(2000,[500,0]).gate,f.station);assert.equal(f.solves(),3);
 assert.equal(f.frame(2020,[502,0]).preview,true);
 f.replace();assert.equal(f.frame(2040,[504,0]),null);
 assert.equal(f.solves(),3); // no old gate survives the new area/window
});

test('a held suggestion is labeled only as verified arrival after current clearance, never old arrival',()=>{
 const gate={entry:{point:[100,0]},exitId:'g',station:{}},area={metro:{gates:new Map([['g',gate]])}};
 let clear=true,calls=0;
 const world={area:()=>area,ground:()=>({clear:()=>clear})};
 const preview=createGatePreview({solve:()=>{calls++;return {gate,arrived:true,distanceM:0}}});
 let m=preview.observe(world,[100,0],null,false,0);
 assert.ok(preview.nearest(world,[100,0],null,m.moving).arrived);
 m=preview.observe(world,[120,0],null,false,20);
 assert.equal(preview.nearest(world,[120,0],null,m.moving).arrived,false);
 clear=false;m=preview.observe(world,[108,0],null,false,40);
 assert.equal(preview.nearest(world,[108,0],null,m.moving).arrived,false);
 assert.equal(calls,1);
});
