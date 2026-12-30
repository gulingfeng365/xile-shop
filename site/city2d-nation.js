import {national,pixelsPerKm,streetTop} from './city2d-grid.js';
import {capitals} from './city2d-cities.js';
import {land,roads,seats,routes} from './city2d-nation-data.js';

// XL-KM-SE-1 everywhere: east and south, measured from the NW origin.
export const project=(x,y)=>[x/pixelsPerKm,y/pixelsPerKm];
export const streetPoint=(x,y)=>[x*pixelsPerKm,y*pixelsPerKm];
export function nearestSeat(x,y){
 let best=Infinity,city=0;
 for(const q of capitals){
  const d=(x-q.i*840-300)**2+(y-q.j*720-200)**2;
  if(d<best){best=d;city=q.city}
 }
 return city
}
// Only actual intercity travel needs this immutable surveyed-distance table.
// Public coordinate/road queries (including Worker startup) need no matrix.
let distances;
function travelDistances(){
 if(distances)return distances;
 const rows=seats.map((_,a)=>seats.map((_,b)=>a===b?0:Infinity));
 if(national){
  for(const [a,b,d] of roads)rows[a][b]=rows[b][a]=Math.min(d,rows[a][b]);
  for(const [k,via] of rows.entries())for(const row of rows)for(let i=0;i<row.length;i++)
   row[i]=Math.min(row[i],row[k]+via[i])
 }
 return distances=rows;
}
// Browser retains the original eager table, avoiding a pause at the first route click.
// A Worker has no document; its non-consuming public geography path skips this table.
if(typeof document!=='undefined')travelDistances();
export function travelKm(x,y,target){
 const u=target.x??target.i*840+300,v=target.y??streetTop(target.j)+360;
 const direct=Math.hypot(x-u,y-v)/pixelsPerKm;
 if(!national)return direct;
 const a=nearestSeat(x,y),b=nearestSeat(u,v);
 if(a===b)return direct;
 const access=(n,X,Y)=>Math.hypot(X/pixelsPerKm-seats[n].center[0],Y/pixelsPerKm-seats[n].center[1]);
 return travelDistances()[a][b]+access(a,x,y)+access(b,u,v)
}
export function inland(x,y){
 return land.some(polygon=>polygon.reduce((inside,ring)=>{
  let last=ring.at(-1);
  for(const [u,v] of ring){
   const [a,b]=last;
   if((v>y)!==(b>y)&&x<(a-u)*(y-v)/(b-v)+u)inside=!inside;
   last=[u,v]
  }
  return inside
 },false))
}
export function countryside(i,j){
 const [x,y]=project(i*840+420,j*720+200);
 if(!inland(x,y))return {name:'境外水域',zone:'coast'};
 const tier=roadTier(x,y);
 if(tier>=0)return {name:['乡镇联络道','州内公路','市际公路','高速连接道'][tier],zone:'field',tier};
 return Math.sin(x/12)+Math.cos(y/9)>.25?{name:'山林公路',zone:'forest'}:{name:'乡间公路',zone:'field'}
}

// Index short surveyed segments, not every road tile in the country.
// A 4 km bucket bounds the work when the player enters a new block.
const buckets=new Map();
if(national)for(const [level,,path] of routes){
 for(let i=1;i<path.length;i++){
  const [a,b]=path[i-1],[u,v]=path[i],dx=u-a,dy=v-b;
  const segment={level,a,b,dx,dy,d:dx*dx+dy*dy||1};
  for(let x=Math.floor((Math.min(a,u)-.06)/4);x<=(Math.max(a,u)+.06)/4;x++)
   for(let y=Math.floor((Math.min(b,v)-.06)/4);y<=(Math.max(b,v)+.06)/4;y++){
    const key=x*256+y;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(segment)
   }
 }
}
export function roadTier(x,y){
 const key=Math.floor(x/4)*256+Math.floor(y/4);
 let tier=-1;
 for(const {level,a,b,dx,dy,d} of buckets.get(key)||[]){
  const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/d));
  if((x-a-dx*t)**2+(y-b-dy*t)**2<(.03+level*.008)**2)tier=Math.max(tier,level)
 }
 return tier
}

// Continuous infill across the edges of the hand-built precincts. Distances
// are in XL kilometres; the enclosing administrative population is irrelevant.
// The elongated radius follows the surveyed city axis. Normalise the angular
// terms by their RMS so the uncut envelope retains the planned built area.
const envelopes=seats.map(({area,center,axis},city)=>{
 const aspect=1.12+(city*11%9)*.045;
 const radius=Math.sqrt(area/Math.PI/(1+(.12**2+.06**2)/2));
 return {city,center,cos:Math.cos(axis),sin:Math.sin(axis),radius,aspect,reach:radius*aspect*1.18}
});
export function urbanFootprint(i,j){
 if(!national)return;
 const [x,y]=project(i*840+420,streetTop(j)+280);
 for(const {city,center,cos,sin,radius,aspect,reach} of envelopes){
  const dx=x-center[0],dy=y-center[1];
  if(Math.abs(dx)>reach||Math.abs(dy)>reach)continue;
  const u=(cos*dx+sin*dy)/aspect,v=(cos*dy-sin*dx)*aspect;
  const a=Math.atan2(v,u);
  const distance=Math.hypot(u,v)/(radius*(1+.12*Math.cos(3*a+city)+.06*Math.sin(5*a-city)));
  if(distance<=1&&inland(x,y))return {city,distance}
 }
}
