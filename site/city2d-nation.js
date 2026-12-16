import {national,west,pixelsPerKm} from './city2d-grid.js';
import {capitals} from './city2d-cities.js';
import {land,roads,seats,routes} from './city2d-nation-data.js';

// Ten saved street systems keep their original addresses. The national
// projection is in km east/south, never the storage offset of the new tiles.
export function project(x,y){
 if(x>=west*840)return [(x-west*840)/pixelsPerKm,y/pixelsPerKm];
 const city=nearestSeat(x,y),q=capitals[city],[u,v]=seats[city].center;
 return [u+(x-q.i*840-300)/pixelsPerKm,v+(y-q.j*720-200)/pixelsPerKm]
}
// Local inspection uses the legacy frame only where its forward projection
// really maps to this location. Never snap a neighbouring city's streets.
export function streetPoint(x,y){
 for(let city=0;city<10;city++){
  const [u,v]=seats[city].center,q=capitals[city];
  if(Math.abs(x-u)>8||Math.abs(y-v)>8)continue;
  const a=q.i*840+300+(x-u)*pixelsPerKm,b=q.j*720+200+(y-v)*pixelsPerKm;
  if(a>=0&&a<west*840&&nearestSeat(a,b)===city)return [a,b]
 }
 return [west*840+x*pixelsPerKm,y*pixelsPerKm]
}
export function nearestSeat(x,y){
 let best=Infinity,city=0;
 for(const q of capitals){
  const d=(x-q.i*840-300)**2+(y-q.j*720-200)**2;
  if(d<best){best=d;city=q.city}
 }
 return city
}
const distances=seats.map((_,a)=>seats.map((_,b)=>a===b?0:Infinity));
if(national){
 for(const [a,b,d] of roads)distances[a][b]=distances[b][a]=Math.min(d,distances[a][b]);
 for(const [k,via] of distances.entries())for(const row of distances)for(let i=0;i<row.length;i++)
  row[i]=Math.min(row[i],row[k]+via[i])
}
export function travelKm(x,y,target){
 const u=target.x??target.i*840+300,v=target.y??target.j*720+200+(target.j<=0?160:0);
 const direct=Math.hypot(x-u,y-v)/pixelsPerKm;
 if(!national)return direct;
 const a=nearestSeat(x,y),b=nearestSeat(u,v);
 if(a===b)return direct;
 const access=(n,X,Y)=>Math.hypot(X-capitals[n].i*840-300,Y-capitals[n].j*720-200)/pixelsPerKm;
 return distances[a][b]+access(a,x,y)+access(b,u,v)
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
