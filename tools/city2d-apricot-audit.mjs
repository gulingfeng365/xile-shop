import {column,row} from '../site/city2d-region.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {installation,overLine,instruction} from '../site/city2d-junction.js';
import {stationaryRoadOverlap,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {surveyLine,cityRunAt,headway} from '../site/city2d-apricot-network.js';
import {apricotLines} from '../site/city2d-apricot-lines.js';
import {metre} from '../site/city2d-grid.js';
import assert from 'node:assert/strict';
const w=region(simulate(0));
w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
const cache=new Map(),tables=apricotLines.map(line=>{
 let work=surveyLine(w,line,cache),q;do q=work.next();while(!q.done);
 assert.ok(q.value,line.name);return q.value
});
const dt=Number(process.argv[2]??20);
assert.ok(Number.isSafeInteger(dt)&&dt>0&&dt<=40&&headway%dt===0);
const cacheTiles=new Map(),prior=[],boxes=new Map(),stats={entry:0,center:0,red:0,badCenter:0,contact:0,shared:0,motion:0};
const routeStats=tables.map(table=>[0,1].map(d=>{
 const visits=table.runs.filter(r=>r.dir===d);
 return {m:Math.round(visits.reduce((n,v)=>n+v.leg.length,0)/metre),s:Math.round((visits.at(-1).end-visits[0].board-9000)/1000)}
}));
console.log(JSON.stringify(routeStats));
const vehicles=tables.flatMap(table=>Array.from({length:table.policy.period/headway},(_,n)=>({...table,policy:{...table.policy,offset:table.policy.offset+n*headway}})));
for(let t=-dt;t<headway;t+=dt){
 const bodies=[],active=new Set();
 for(const [i,table] of vehicles.entries()){
  const b=roadVehicleFootprint(cityRunAt(table,t<0?table.policy.period+t:t)),last=prior[i];
  b.at=t*50;
  for(const [j,a] of bodies.entries()){
   if(Math.abs(a.x-b.x)>280||Math.abs(a.y-b.y)>280)continue;
   if(stationaryRoadOverlap(a,b)){
    if(stats.contact++<4)console.log('contact',t,j+1,i+1)
   }
  }
  bodies.push(b);
  if(last&&Math.hypot(b.x-last.x,b.y-last.y)>dt*.1801)stats.motion++;
  prior[i]=b;
  const coord=column(b.x)+row(b.y)*30000;
  const tile=cacheTiles.get(coord)??w.at(b.x,b.y);cacheTiles.set(coord,{key:tile.key});
  if(!boxes.has(tile.key)){
   const n=installation(tile);
   boxes.set(tile.key,n?.signal?{n,box:{x:n.x,y:n.y,c:1,s:0,halfLength:n.bars[0],halfWidth:n.bars[1]}}:null)
  }
  const data=boxes.get(tile.key);if(!data)continue;
  const {n,box}=data;
  if(last){
   const c=overLine(n,last,b);
   if(c){
    stats.center++;
    if(instruction(n,c.at).lights[c.axis]!==2)stats.badCenter++
   }
  }
  if(stationaryRoadOverlap(b,box)){
   b.inside=n.key;
   if(active.has(n.key))stats.shared++;
   active.add(n.key);
   if(last&&last.inside!==n.key){
    stats.entry++;
    if(instruction(n,t*50).lights[Math.abs(b.c)>Math.abs(b.s)?0:1]!==2)stats.red++
   }
  }
 }
}
console.log(JSON.stringify(stats));
assert.ok(stats.entry>0&&stats.entry===stats.center);
assert.equal(stats.red+stats.badCenter+stats.contact+stats.shared+stats.motion,0);
