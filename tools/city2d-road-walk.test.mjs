import test from 'node:test';
import assert from 'node:assert/strict';
import {national,coreI,coreJ,streetTop} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {wards} from '../site/city2d-atlas.js';
import {outsideCrowd} from '../site/city2d-crowd.js';
import {pedestrianRoadPlace,localFootwaySpan} from '../site/city2d-streets.js';
import {ordinaryApproachGuard} from '../site/city2d-traffic.js';

test('wait for cross traffic between the stop bar and the lane edge',()=>{
 const node={signal:true,x:0,y:0,bars:[190,190],widths:[144,144]};
 const go=ordinaryApproachGuard(new Map([[{}, {node,lights:[2,0]}]]));
 const actor={axis:0,d:1,route:'h12/23/1'};
 const from={x:-245,y:36,c:1,s:0,halfLength:43,halfWidth:18},to={...from,x:-220};
 const crossing={x:-36,y:-215,c:0,s:1,halfLength:43,halfWidth:18};
 assert.equal(go(actor,from,to,[crossing]),false);
 assert.equal(go(actor,from,to,[{...crossing,y:-242}]),true)
});
test('Mingde school and widened district footways across all city plans',{skip:!national},()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const sample=(i,j)=>w.at(i*840+420,streetTop(j)+280);
 const school=sample(coreI+1,coreJ-1);
 const check=(t,ms,hour)=>{
  const people=outsideCrowd(t,ms,hour,false,true);
  for(const p of people){
   assert.equal(pedestrianRoadPlace(t,p.x,p.y),null,p.id);
   const x=p.x-t.x,y=p.y-t.y;
   assert.ok(!t.boxes.some(([u,v,w,h])=>x>u-6&&x<u+w+6&&y>v-6&&y<v+h+6),p.id)
  }
  return people
 };
 const first=check(school,0,10);
 assert.ok(first.length>=10);
 for(const p of first.slice(0,8)){
  const span=localFootwaySpan(school,'horizontal',p.x-school.x,p.y-school.y<440?-1:1);
  assert.ok(span&&p.y-school.y>=span[0]&&p.y-school.y<=span[1],p.id)
 }
 for(let n=0;n<63;n++){
  const a=wards[n*30];let count=0;
  for(let k=0;k<50&&count<12;k++){
   const t=sample(a.i+k%10,a.j+Math.floor(k/10));
   if(!t?.fourLane)continue;
   count++;
   for(let ms=0;ms<=1680000;ms+=57000)check(t,ms,Math.floor((ms/72000+8)%24))
  }
  assert.equal(count,12)
 }
})
