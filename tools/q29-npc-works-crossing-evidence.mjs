// Read-only geometry evidence on the actual generated map. No route/state update.
// Run with CITY_NATIONAL=1 node tools/q29-npc-works-crossing-evidence.mjs
import {region,simulate} from '../site/city2d-region.js';import {expand} from '../site/city2d-roam.js';import {blocker,streetStops} from '../site/city2d-geometry.js';import {pedestrianRoadPlace,localFootwaySpan,layout,streetZebraOffset} from '../site/city2d-streets.js';
const m=region(simulate(0));m.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(m,0,()=>{},true);
for(const [px,py] of [[7895508,8351070],[7895650,8350398]]){
 const t=m.at(px,py), {cx,cy,rural,walk}=layout(t),rows=[];
 for(const axis of ['vertical','horizontal'])for(const side of [-1,1]){
  const y=cy+(axis==='horizontal'?side*streetZebraOffset:0),x=cx+(axis==='vertical'?side*streetZebraOffset:0);
  const ends=[-1,1].map(s=>localFootwaySpan(t,axis==='vertical'?'horizontal':'vertical',axis==='vertical'?x:y,s));
  if(!ends.every(Boolean)){rows.push({axis,side,center:[t.x+x,t.y+y],edge:'no-local-footway'});continue}
  const [a,b]=ends.map(e=>(e[0]+e[1])/2);
  const tests=[],bad=[];for(let k=0;k<=Math.round(2*(b-a));k++){
   const f=a+k/2, u=t.x+(axis==='vertical'?x:f), v=t.y+(axis==='vertical'?f:y);
   const p=pedestrianRoadPlace(m.at(u,v),u,v)??'walkable-boundary';
   if(tests.at(-1)?.[0]!==p)tests.push([p,u,v]);
   if(blocker('street',u,v,m,true))bad.push([u,v]);
  }
  rows.push({axis,side,center:[t.x+x,t.y+y],ends,tests,blockCount:bad.length,firstBlock:bad[0]??null});
 }
 console.log(JSON.stringify({pos:[px,py],tile:t.key,local:[px-t.x,py-t.y],center:[t.x+cx,t.y+cy],features:{rural,walk,avenue:!!t.avenue,canal:!!t.place?.canal,tunnel:!!t.network?.tunnel,spine:!!t.network?.spine},rows}));
}
