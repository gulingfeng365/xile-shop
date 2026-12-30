import assert from 'node:assert/strict';
import test from 'node:test';
import {national,pixelsPerKm,streetTop} from '../site/city2d-grid.js';
import {seats,roads,routes} from '../site/city2d-nation-data.js';
import {nearestSeat,roadTier,travelKm,project,streetPoint} from '../site/city2d-nation.js';

test('actual first intercity request and all surveyed city pairs preserve original distance algorithm',()=>{
 const distances=seats.map((_,a)=>seats.map((_,b)=>a===b?0:Infinity));
 if(national){
  for(const [a,b,d] of roads)distances[a][b]=distances[b][a]=Math.min(d,distances[a][b]);
  for(const [k,via] of distances.entries())for(const row of distances)for(let i=0;i<row.length;i++)row[i]=Math.min(row[i],row[k]+via[i]);
 }
 let calls=0;
 function compare(a,b,shift){
  const [x,y]=streetPoint(...a.center).map((n,i)=>n+(i?-shift:shift)),[u,v]=streetPoint(...b.center);
  const a1=nearestSeat(x,y),b1=nearestSeat(u,v),direct=Math.hypot(x-u,y-v)/pixelsPerKm;
  const access=(n,X,Y)=>Math.hypot(X/pixelsPerKm-seats[n].center[0],Y/pixelsPerKm-seats[n].center[1]);
  const expected=!national||a1===b1?direct:distances[a1][b1]+access(a1,x,y)+access(b1,u,v);
  assert.equal(travelKm(x,y,{x:u,y:v}),expected);calls++;
 }
 // First use is an actual intercity route, not a prior warmed matrix.
 compare(seats[0],seats[62],37);
 for(const a of seats)for(const b of seats)for(const shift of [0,37])compare(a,b,shift);
 assert.equal(calls,7939);
});
test('actual original national road endpoints and surveyed midpoints retain exact existing road classes',()=>{
 const buckets=new Map();
 if(national)for(const [level,,path] of routes)for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],[u,v]=path[i],dx=u-a,dy=v-b,seg={level,a,b,dx,dy,d:dx*dx+dy*dy||1};
  for(let x=Math.floor((Math.min(a,u)-.06)/4);x<=(Math.max(a,u)+.06)/4;x++)
   for(let y=Math.floor((Math.min(b,v)-.06)/4);y<=(Math.max(b,v)+.06)/4;y++){
    const key=x*256+y;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(seg);
   }
 }
 function reference(x,y){let tier=-1;for(const{level,a,b,dx,dy,d}of buckets.get(Math.floor(x/4)*256+Math.floor(y/4))||[]){
  const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/d));
  if((x-a-dx*t)**2+(y-b-dy*t)**2<(.03+level*.008)**2)tier=Math.max(tier,level)
 }return tier}
 let calls=0;
 for(const[,,path]of routes)for(let i=1;i<path.length;i++){
  const[a,b]=path[i-1],[u,v]=path[i];
  for(const p of [[a,b],[(a+u)/2,(b+v)/2],[u,v],[(a+u)/2+.1,(b+v)/2-.1]]){assert.equal(roadTier(...p),reference(...p));calls++}
 }
 assert.equal(calls,33900);assert.deepEqual(project(...streetPoint(...seats[0].center)),seats[0].center);
});
