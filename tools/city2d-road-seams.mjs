// Exhaustive within the 72 x 60 planned district of each city. Include
// edges along the east and south boundary; exclude interrupted roads,
// avenues with dedicated schedules, water and transit courts.
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {wards} from '../site/city2d-atlas.js';
import {streetTop,national} from '../site/city2d-grid.js';
import {flows} from '../site/city2d-traffic.js';
import {onRoad} from '../site/city2d-streets.js';
if(!national)throw Error('Set CITY_NATIONAL=1');
const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const sample=(i,j)=>w.at(i*840+420,streetTop(j)+280);
const fps=Number(process.argv[2]||25),limit=Number(process.argv[3]||Infinity);
const dt=1000/fps, count=()=>({pairs:0,frames:0,cross:0,born:0,lost:0,duplicate:0,reverse:0,unpaved:0,jumps:0,incomplete:0});
const total=count(),examples=[];
function inspect(tiles,axis,r){
 const u=axis?'y':'x',v=axis?'x':'y',border=tiles[1][u],widths=new Set(tiles.filter(t=>t.fourLane).map(t=>t.key));
 let prev=new Map(),now=new Map(),forward=0,back=0;
 r.pairs++;
 for(let frame=0;frame<=32*fps;frame++){
  now.clear();
  r.frames++;
  for(const t of tiles)for(const c of flows(t,frame*dt,null,widths)){
   if(c.axis!==axis)continue;
   if(now.has(c.route))r.duplicate++;
   now.set(c.route,c);
   const p=prev.get(c.route);
   if(!onRoad(t,c.x,c.y))r.unpaved++;
   if(p){
    if((c[u]>=border)!==(p[u]>=border)){r.cross++;if(c.d>0)forward++;else back++}
    if((c[u]-p[u])*c.d<-.01)r.reverse++;
    if(Math.abs(c[u]-border)<100&&(Math.abs(c[v]-p[v])>dt*.62+1||Math.abs(c[u]-p[u])>dt*.85+1))r.jumps++;
   }else if(frame&&Math.abs(c[u]-border)<100)r.born++
  }
  for(const p of prev.values())if(!now.has(p.route)&&Math.abs(p[u]-border)<100)r.lost++;
  [prev,now]=[now,prev]
 }
 const expected=axis?4:7;
 if(forward!==expected||back!==expected)r.incomplete++
}
for(let city=Number(process.argv[4]||0);city<Number(process.argv[5]||63);city++){
 const a=wards[city*30],r=count(),counts=[0,0];
 for(let j=a.j-6;j<a.j+54;j++)for(let i=a.i-6;i<a.i+66;i++){
  const t=sample(i,j);
  for(const axis of [0,1]){
   if(counts[axis]>=limit)continue;
   const other=sample(i+1-axis,j+axis);
   if([t,other].some(b=>!b?.key||b.dy!==160||b.lake||b.avenue||b.network?.closed||b.busCourt||b.water||b.place?.promenade))continue;
   if(!!t.fourLane===!!other.fourLane)continue;
   const one=count();inspect([t,other],axis,one);counts[axis]++;
   for(const k in r)r[k]+=one[k];
   if(examples.length<10&&Object.keys(one).slice(3).some(k=>one[k]))examples.push({i,j,city,axis,...one})
  }
  if(counts.every(n=>n>=limit))break
 }
 for(const k in r)total[k]+=r[k];
 console.log(JSON.stringify({city,...r}))
}
console.log(JSON.stringify({total,examples}));
if(Object.keys(total).slice(3).some(k=>total[k]))process.exitCode=1;
